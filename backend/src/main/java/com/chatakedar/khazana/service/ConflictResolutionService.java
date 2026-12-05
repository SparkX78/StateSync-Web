package com.chatakedar.khazana.service;

import com.chatakedar.khazana.dto.CartDTO;
import com.chatakedar.khazana.dto.CartItemDTO;
import com.chatakedar.khazana.dto.statesync.*;
import com.chatakedar.khazana.entity.*;
import com.chatakedar.khazana.enums.ConflictStatus;
import com.chatakedar.khazana.enums.SyncOperationStatus;
import com.chatakedar.khazana.exception.BadRequestException;
import com.chatakedar.khazana.exception.ForbiddenException;
import com.chatakedar.khazana.exception.ResourceNotFoundException;
import com.chatakedar.khazana.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;

@Service
public class ConflictResolutionService {

    private static final List<String> CHECKOUT_STEP_ORDER = List.of("ADDRESS", "PAYMENT", "REVIEW");

    private final WorkspaceConflictRepository conflictRepository;
    private final WorkspaceStateRepository workspaceStateRepository;
    private final UserRepository userRepository;
    private final AddressRepository addressRepository;
    private final SyncOperationRepository syncOperationRepository;
    private final CartService cartService;
    private final StateSyncService stateSyncService;
    private final StateDiffEngine stateDiffEngine;
    private final ConflictDetectionService conflictDetectionService;
    private final SyncEventPublisher syncEventPublisher;

    public ConflictResolutionService(WorkspaceConflictRepository conflictRepository,
                                     WorkspaceStateRepository workspaceStateRepository,
                                     UserRepository userRepository,
                                     AddressRepository addressRepository,
                                     SyncOperationRepository syncOperationRepository,
                                     CartService cartService,
                                     StateSyncService stateSyncService,
                                     StateDiffEngine stateDiffEngine,
                                     ConflictDetectionService conflictDetectionService,
                                     SyncEventPublisher syncEventPublisher) {
        this.conflictRepository = conflictRepository;
        this.workspaceStateRepository = workspaceStateRepository;
        this.userRepository = userRepository;
        this.addressRepository = addressRepository;
        this.syncOperationRepository = syncOperationRepository;
        this.cartService = cartService;
        this.stateSyncService = stateSyncService;
        this.stateDiffEngine = stateDiffEngine;
        this.conflictDetectionService = conflictDetectionService;
        this.syncEventPublisher = syncEventPublisher;
    }

    private User getAuthenticatedUser(String email) {
        String normalized = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
        return userRepository.findByEmail(normalized)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    @Transactional(readOnly = true)
    public List<WorkspaceConflictDTO> getConflicts(String email, boolean includeResolved) {
        User user = getAuthenticatedUser(email);
        List<WorkspaceConflict> list = includeResolved
                ? conflictRepository.findByUserIdOrderByCreatedAtDesc(user.getId())
                : conflictRepository.findByUserIdAndStatusOrderByCreatedAtDesc(user.getId(), ConflictStatus.OPEN);
        return list.stream().map(conflictDetectionService::toDTO).toList();
    }

    @Transactional(readOnly = true)
    public WorkspaceConflictDTO getConflictById(String email, Long conflictId) {
        User user = getAuthenticatedUser(email);
        WorkspaceConflict conflict = getOwnedConflict(user.getId(), conflictId);
        return conflictDetectionService.toDTO(conflict);
    }

    @Transactional
    public ResolveConflictResponse resolveConflict(String email, Long conflictId, ResolveConflictRequest request) {
        User user = getAuthenticatedUser(email);
        WorkspaceConflict conflict = getOwnedConflict(user.getId(), conflictId);

        if (conflict.getStatus() != ConflictStatus.OPEN) {
            throw new BadRequestException("Conflict #" + conflictId + " is already " + conflict.getStatus());
        }

        String strategy = request.getStrategy() == null ? "" : request.getStrategy().trim().toUpperCase(Locale.ROOT);
        if (conflict.getAvailableStrategies() == null || !conflict.getAvailableStrategies().contains(strategy)) {
            throw new BadRequestException("Resolution strategy '" + strategy + "' is not safe or allowed for this conflict");
        }

        WorkspaceState workspace = workspaceStateRepository.findById(conflict.getWorkspace().getId())
                .orElse(conflict.getWorkspace());
        long currentServerVersion = workspace.getCurrentVersion();
        Map<String, Object> latestServerState = currentServerVersion > 0
                ? stateSyncService.reconstructStateAtVersion(workspace.getId(), currentServerVersion)
                : stateDiffEngine.sanitizeAndCopy(conflict.getServerState());
        Map<String, Object> localState = stateDiffEngine.sanitizeAndCopy(conflict.getLocalState());
        Map<String, Object> baseState = conflict.getBaseState() != null
                ? stateDiffEngine.sanitizeAndCopy(conflict.getBaseState())
                : Collections.emptyMap();

        Map<String, Object> resolvedState;
        switch (strategy) {
            case "KEEP_SERVER" -> resolvedState = stateDiffEngine.sanitizeAndCopy(latestServerState);
            case "KEEP_LOCAL" -> resolvedState = stateDiffEngine.sanitizeAndCopy(localState);
            case "MERGE_COMPATIBLE" -> resolvedState = mergeCompatibleStates(user.getId(), baseState, latestServerState, localState);
            default -> throw new BadRequestException("Unsupported resolution strategy: " + strategy);
        }

        // Order safety: never execute orders or mark checkout completed during conflict resolution
        Map<String, Object> checkoutMap = getOrCreateSubMap(resolvedState, "checkout");
        checkoutMap.put("completed", false);

        // Validate selectedAddressId still belongs to user
        Long addrId = parseLong(checkoutMap.get("selectedAddressId"));
        if (addrId != null && addressRepository.findByIdAndUserId(addrId, user.getId()).isEmpty()) {
            checkoutMap.put("selectedAddressId", null);
        }

        // Reconcile PostgreSQL cart authoritatively to match chosen/merged quantities
        Map<String, Object> orderingMap = getOrCreateSubMap(resolvedState, "ordering");
        Map<String, Object> navMap = getOrCreateSubMap(resolvedState, "navigation");

        CartDTO liveCart;
        if ("KEEP_SERVER".equals(strategy)) {
            // Reconcile server cart to match latestServerState quantities (in case a stale write touched DB or server cart matches)
            Map<Long, Integer> srvQty = extractQuantities(latestServerState);
            Long srvRest = extractRestaurantId(latestServerState);
            liveCart = cartService.reconcileCartFromQuantities(user.getEmail(), srvRest, srvQty);
        } else {
            Map<Long, Integer> targetQty = extractQuantities(resolvedState);
            Long targetRest = extractRestaurantId(resolvedState);
            liveCart = cartService.reconcileCartFromQuantities(user.getEmail(), targetRest, targetQty);
        }

        // Align ordering section in resolvedState with live authoritative PostgreSQL cart
        syncOrderingFromCart(orderingMap, navMap, liveCart);

        // Persist new workspace version checkpoint
        CaptureStateRequest captureReq = new CaptureStateRequest();
        captureReq.setWorkspaceKey(workspace.getWorkspaceKey());
        captureReq.setExpectedVersion(currentServerVersion);
        captureReq.setCaptureReason("CONFLICT_RESOLVED_" + strategy);
        captureReq.setForceCheckpoint(true);
        captureReq.setSessionId(request.getSessionId());
        captureReq.setStateData(resolvedState);

        CaptureStateResponse captureRes = stateSyncService.captureState(user.getEmail(), captureReq);
        Long resolvedVersion = captureRes.getVersion();

        // Update conflict record
        LocalDateTime now = LocalDateTime.now();
        conflict.setStatus(ConflictStatus.RESOLVED);
        conflict.setResolutionStrategy(strategy);
        conflict.setResolvedVersion(resolvedVersion);
        conflict.setResolvedBySessionId(request.getSessionId());
        conflict.setResolutionNotes(request.getNotes());
        conflict.setResolvedAt(now);
        WorkspaceConflict savedConflict = conflictRepository.save(conflict);

        // Record resolution in synchronization history (sync_operations)
        SyncOperationRecord historyRecord = new SyncOperationRecord();
        historyRecord.setOperationId("conflict_res_" + savedConflict.getId() + "_" + System.currentTimeMillis());
        historyRecord.setUser(user);
        historyRecord.setWorkspace(workspace);
        historyRecord.setOperationType("CONFLICT_RESOLVED");
        Map<String, Object> opPayload = new LinkedHashMap<>();
        opPayload.put("conflictId", savedConflict.getId());
        opPayload.put("strategy", strategy);
        opPayload.put("localVersion", savedConflict.getLocalVersion());
        opPayload.put("serverVersion", savedConflict.getServerVersion());
        opPayload.put("resolvedVersion", resolvedVersion);
        historyRecord.setOperationPayload(opPayload);
        historyRecord.setBaseVersion(currentServerVersion);
        historyRecord.setResultingVersion(resolvedVersion);
        historyRecord.setStatus(SyncOperationStatus.ACKNOWLEDGED);
        historyRecord.setProcessedAt(now);
        historyRecord.setAcknowledgedAt(now);
        syncOperationRepository.save(historyRecord);

        // Mark any other obsolete OPEN conflicts on older versions of this workspace as RESOLVED if superseded
        List<WorkspaceConflict> otherOpen = conflictRepository.findByWorkspaceIdAndStatus(workspace.getId(), ConflictStatus.OPEN);
        for (WorkspaceConflict other : otherOpen) {
            if (!other.getId().equals(savedConflict.getId()) && other.getServerVersion() <= currentServerVersion) {
                other.setStatus(ConflictStatus.DISMISSED);
                other.setResolutionNotes("Superseded by conflict #" + savedConflict.getId() + " resolution (v" + resolvedVersion + ")");
                other.setResolvedAt(now);
                conflictRepository.save(other);
            }
        }

        // Update workspace sync timestamp
        WorkspaceState refreshedWs = workspaceStateRepository.findById(workspace.getId()).orElse(workspace);
        refreshedWs.setLastSyncedAt(now);
        refreshedWs.setLastSyncStatus("SYNCED");
        workspaceStateRepository.save(refreshedWs);

        // Broadcast resolved version to all connected devices of this user
        WorkspaceConflictDTO conflictDTO = conflictDetectionService.toDTO(savedConflict);
        syncEventPublisher.publishConflictResolved(
                user,
                refreshedWs,
                resolvedState,
                liveCart,
                conflictDTO,
                request.getSessionId()
        );

        ResolveConflictResponse response = new ResolveConflictResponse();
        response.setConflictId(savedConflict.getId());
        response.setStatus(savedConflict.getStatus().name());
        response.setStrategy(strategy);
        response.setWorkspaceId(refreshedWs.getId());
        response.setResolvedVersion(resolvedVersion);
        response.setResolvedState(resolvedState);
        response.setLiveCart(liveCart);
        response.setMessage("Conflict resolved using " + strategy + " (workspace v" + resolvedVersion + ")");
        response.setResolvedAt(now);
        return response;
    }

    /**
     * Deterministic merge strategy:
     * - Cart quantities (same restaurant): preserves independent additions; when both sides edited the same item,
     *   takes Math.max(serverQty, localQty) so neither device's added quantity is silently lost.
     * - Checkout: preserves further valid step and valid address; never sets completed=true.
     * - Navigation/UI: never unexpectedly interrupts active /checkout when cart has items.
     */
    private Map<String, Object> mergeCompatibleStates(
            Long userId,
            Map<String, Object> baseState,
            Map<String, Object> serverState,
            Map<String, Object> localState) {

        Map<String, Object> merged = stateDiffEngine.sanitizeAndCopy(serverState);

        // 1. Deterministic cart quantity merge
        Map<Long, Integer> baseQty = extractQuantities(baseState);
        Map<Long, Integer> srvQty = extractQuantities(serverState);
        Map<Long, Integer> locQty = extractQuantities(localState);

        Map<Long, Integer> mergedQty = new LinkedHashMap<>();
        Set<Long> allItemIds = new LinkedHashSet<>();
        allItemIds.addAll(srvQty.keySet());
        allItemIds.addAll(locQty.keySet());

        for (Long itemId : allItemIds) {
            Integer bq = baseQty.get(itemId);
            Integer sq = srvQty.get(itemId);
            Integer lq = locQty.get(itemId);

            if (sq != null && lq != null) {
                if (Objects.equals(sq, bq) && !Objects.equals(lq, bq)) {
                    mergedQty.put(itemId, lq);
                } else if (Objects.equals(lq, bq) && !Objects.equals(sq, bq)) {
                    mergedQty.put(itemId, sq);
                } else {
                    mergedQty.put(itemId, Math.max(sq, lq));
                }
            } else if (sq != null) {
                if (bq != null && bq > 0 && Objects.equals(sq, bq)) {
                    // Local explicitly removed item while server hadn't changed it -> honor removal
                } else {
                    mergedQty.put(itemId, sq);
                }
            } else if (lq != null) {
                if (bq != null && bq > 0 && Objects.equals(lq, bq)) {
                    // Server explicitly removed item while local hadn't changed it -> honor removal
                } else {
                    mergedQty.put(itemId, lq);
                }
            }
        }

        Map<String, Object> ord = getOrCreateSubMap(merged, "ordering");
        Long mergedRestId = extractRestaurantId(serverState);
        if (mergedRestId == null) {
            mergedRestId = extractRestaurantId(localState);
        }
        ord.put("selectedRestaurantId", mergedRestId);
        Map<String, Integer> qtyAsStringKeys = new LinkedHashMap<>();
        mergedQty.forEach((k, v) -> qtyAsStringKeys.put(String.valueOf(k), v));
        ord.put("itemQuantities", qtyAsStringKeys);
        ord.put("foodItemIds", new ArrayList<>(mergedQty.keySet()));

        // 2. Checkout merge
        Map<String, Object> baseChk = getOrCreateSubMap(baseState, "checkout");
        Map<String, Object> srvChk = getOrCreateSubMap(serverState, "checkout");
        Map<String, Object> locChk = getOrCreateSubMap(localState, "checkout");
        Map<String, Object> mergedChk = getOrCreateSubMap(merged, "checkout");

        Long srvAddr = parseLong(srvChk.get("selectedAddressId"));
        Long locAddr = parseLong(locChk.get("selectedAddressId"));
        Long baseAddr = parseLong(baseChk.get("selectedAddressId"));
        if (srvAddr == null && locAddr != null) {
            mergedChk.put("selectedAddressId", locAddr);
        } else if (locAddr != null && Objects.equals(srvAddr, baseAddr) && !Objects.equals(locAddr, baseAddr)) {
            if (addressRepository.findByIdAndUserId(locAddr, userId).isPresent()) {
                mergedChk.put("selectedAddressId", locAddr);
            }
        }

        String srvStep = String.valueOf(srvChk.getOrDefault("step", "ADDRESS"));
        String locStep = String.valueOf(locChk.getOrDefault("step", "ADDRESS"));
        int srvIdx = CHECKOUT_STEP_ORDER.indexOf(srvStep);
        int locIdx = CHECKOUT_STEP_ORDER.indexOf(locStep);
        mergedChk.put("step", locIdx > srvIdx ? locStep : srvStep);
        mergedChk.put("completed", false);

        // 3. Navigation & UI merge (never interrupt active checkout if cart non-empty)
        Map<String, Object> srvNav = getOrCreateSubMap(serverState, "navigation");
        Map<String, Object> locNav = getOrCreateSubMap(localState, "navigation");
        Map<String, Object> mergedNav = getOrCreateSubMap(merged, "navigation");

        String srvRoute = String.valueOf(srvNav.getOrDefault("currentRoute", "/"));
        String locRoute = String.valueOf(locNav.getOrDefault("currentRoute", "/"));
        if (!mergedQty.isEmpty() && ("/checkout".equals(srvRoute) || "/checkout".equals(locRoute))) {
            mergedNav.put("currentRoute", "/checkout");
            mergedNav.put("currentPage", "CHECKOUT");
        }

        Map<String, Object> baseUi = getOrCreateSubMap(baseState, "ui");
        Map<String, Object> srvUi = getOrCreateSubMap(serverState, "ui");
        Map<String, Object> locUi = getOrCreateSubMap(localState, "ui");
        Map<String, Object> mergedUi = getOrCreateSubMap(merged, "ui");

        if (Objects.equals(srvUi.get("searchQuery"), baseUi.get("searchQuery"))
                && !Objects.equals(locUi.get("searchQuery"), baseUi.get("searchQuery"))) {
            mergedUi.put("searchQuery", locUi.get("searchQuery"));
        }
        if (Objects.equals(srvUi.get("selectedCategoryFilter"), baseUi.get("selectedCategoryFilter"))
                && !Objects.equals(locUi.get("selectedCategoryFilter"), baseUi.get("selectedCategoryFilter"))) {
            mergedUi.put("selectedCategoryFilter", locUi.get("selectedCategoryFilter"));
        }

        return merged;
    }

    private void syncOrderingFromCart(Map<String, Object> orderingMap, Map<String, Object> navMap, CartDTO liveCart) {
        if (liveCart == null || liveCart.getItems() == null || liveCart.getItems().isEmpty()) {
            orderingMap.put("cartId", liveCart != null ? liveCart.getId() : null);
            orderingMap.put("cartItemIds", Collections.emptyList());
            orderingMap.put("foodItemIds", Collections.emptyList());
            orderingMap.put("itemQuantities", Collections.emptyMap());
            if ("/checkout".equals(navMap.get("currentRoute")) || "/cart".equals(navMap.get("currentRoute"))) {
                orderingMap.put("currentStage", "BROWSING");
                navMap.put("currentRoute", "/");
                navMap.put("currentPage", "HOME");
            }
            return;
        }

        List<Long> cartItemIds = new ArrayList<>();
        List<Long> foodIds = new ArrayList<>();
        Map<String, Integer> qtyMap = new LinkedHashMap<>();
        for (CartItemDTO item : liveCart.getItems()) {
            cartItemIds.add(item.getId());
            foodIds.add(item.getMenuItemId());
            qtyMap.put(String.valueOf(item.getMenuItemId()), item.getQuantity());
        }
        orderingMap.put("cartId", liveCart.getId());
        orderingMap.put("selectedRestaurantId", liveCart.getRestaurantId());
        orderingMap.put("cartItemIds", cartItemIds);
        orderingMap.put("foodItemIds", foodIds);
        orderingMap.put("itemQuantities", qtyMap);
        if (navMap.get("selectedRestaurantId") == null) {
            navMap.put("selectedRestaurantId", liveCart.getRestaurantId());
        }
    }

    private WorkspaceConflict getOwnedConflict(Long userId, Long conflictId) {
        WorkspaceConflict conflict = conflictRepository.findById(conflictId)
                .orElseThrow(() -> new ResourceNotFoundException("Conflict not found with id: " + conflictId));
        if (!conflict.getUser().getId().equals(userId)) {
            throw new ForbiddenException("You do not have permission to access this conflict");
        }
        return conflict;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> getOrCreateSubMap(Map<String, Object> root, String key) {
        if (root == null) return new LinkedHashMap<>();
        Object val = root.get(key);
        if (val instanceof Map<?, ?> raw) {
            return (Map<String, Object>) raw;
        }
        Map<String, Object> created = new LinkedHashMap<>();
        root.put(key, created);
        return created;
    }

    private Long extractRestaurantId(Map<String, Object> state) {
        Map<String, Object> ord = getOrCreateSubMap(state, "ordering");
        Long r = parseLong(ord.get("selectedRestaurantId"));
        if (r != null) return r;
        Map<String, Object> nav = getOrCreateSubMap(state, "navigation");
        return parseLong(nav.get("selectedRestaurantId"));
    }

    private Map<Long, Integer> extractQuantities(Map<String, Object> state) {
        Map<String, Object> ord = getOrCreateSubMap(state, "ordering");
        Object rawQty = ord.get("itemQuantities");
        Map<Long, Integer> result = new LinkedHashMap<>();
        if (rawQty instanceof Map<?, ?> m) {
            for (Map.Entry<?, ?> entry : m.entrySet()) {
                Long itemId = parseLong(entry.getKey());
                Integer qty = parseInt(entry.getValue());
                if (itemId != null && qty != null && qty > 0) {
                    result.put(itemId, qty);
                }
            }
        }
        return result;
    }

    private Long parseLong(Object v) {
        if (v instanceof Number n) return n.longValue();
        if (v instanceof String s && !s.isBlank()) {
            try { return Long.parseLong(s.trim()); } catch (NumberFormatException ignored) { return null; }
        }
        return null;
    }

    private Integer parseInt(Object v) {
        if (v instanceof Number n) return n.intValue();
        if (v instanceof String s && !s.isBlank()) {
            try { return Integer.parseInt(s.trim()); } catch (NumberFormatException ignored) { return null; }
        }
        return null;
    }
}
