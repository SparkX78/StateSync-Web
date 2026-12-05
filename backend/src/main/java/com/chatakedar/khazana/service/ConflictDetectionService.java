package com.chatakedar.khazana.service;

import com.chatakedar.khazana.dto.statesync.CaptureStateRequest;
import com.chatakedar.khazana.dto.statesync.CaptureStateResponse;
import com.chatakedar.khazana.dto.statesync.WorkspaceConflictDTO;
import com.chatakedar.khazana.entity.MenuItem;
import com.chatakedar.khazana.entity.User;
import com.chatakedar.khazana.entity.WorkspaceConflict;
import com.chatakedar.khazana.entity.WorkspaceState;
import com.chatakedar.khazana.enums.ConflictStatus;
import com.chatakedar.khazana.repository.MenuItemRepository;
import com.chatakedar.khazana.repository.UserRepository;
import com.chatakedar.khazana.repository.WorkspaceConflictRepository;
import com.chatakedar.khazana.repository.WorkspaceStateRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;

@Service
public class ConflictDetectionService {

    public static class EvaluationResult {
        public enum Outcome {
            NO_CONFLICT_ALREADY_SYNCED,
            AUTO_MERGED,
            CONFLICT_CREATED
        }

        private final Outcome outcome;
        private final CaptureStateResponse captureResponse;
        private final WorkspaceConflictDTO conflict;

        private EvaluationResult(Outcome outcome, CaptureStateResponse captureResponse, WorkspaceConflictDTO conflict) {
            this.outcome = outcome;
            this.captureResponse = captureResponse;
            this.conflict = conflict;
        }

        public static EvaluationResult alreadySynced(CaptureStateResponse res) {
            return new EvaluationResult(Outcome.NO_CONFLICT_ALREADY_SYNCED, res, null);
        }

        public static EvaluationResult autoMerged(CaptureStateResponse res) {
            return new EvaluationResult(Outcome.AUTO_MERGED, res, null);
        }

        public static EvaluationResult conflict(WorkspaceConflictDTO conflict) {
            return new EvaluationResult(Outcome.CONFLICT_CREATED, null, conflict);
        }

        public Outcome getOutcome() {
            return outcome;
        }

        public CaptureStateResponse getCaptureResponse() {
            return captureResponse;
        }

        public WorkspaceConflictDTO getConflict() {
            return conflict;
        }
    }

    private final WorkspaceStateRepository workspaceStateRepository;
    private final WorkspaceConflictRepository conflictRepository;
    private final UserRepository userRepository;
    private final MenuItemRepository menuItemRepository;
    private final StateSyncService stateSyncService;
    private final StateDiffEngine stateDiffEngine;
    private final SyncEventPublisher syncEventPublisher;

    @Value("${statesync.default-workspace-key:chatakedar-web}")
    private String defaultWorkspaceKey = "chatakedar-web";

    public ConflictDetectionService(WorkspaceStateRepository workspaceStateRepository,
                                    WorkspaceConflictRepository conflictRepository,
                                    UserRepository userRepository,
                                    MenuItemRepository menuItemRepository,
                                    StateSyncService stateSyncService,
                                    StateDiffEngine stateDiffEngine,
                                    SyncEventPublisher syncEventPublisher) {
        this.workspaceStateRepository = workspaceStateRepository;
        this.conflictRepository = conflictRepository;
        this.userRepository = userRepository;
        this.menuItemRepository = menuItemRepository;
        this.stateSyncService = stateSyncService;
        this.stateDiffEngine = stateDiffEngine;
        this.syncEventPublisher = syncEventPublisher;
    }

    @Transactional
    public EvaluationResult evaluateStaleCapture(String email, CaptureStateRequest request) {
        String normalizedEmail = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
        User user = userRepository.findByEmail(normalizedEmail).orElseThrow();
        String wsKey = (request.getWorkspaceKey() != null && !request.getWorkspaceKey().isBlank())
                ? request.getWorkspaceKey().trim()
                : defaultWorkspaceKey;

        WorkspaceState workspace = workspaceStateRepository.findByUserIdAndWorkspaceKey(user.getId(), wsKey)
                .orElseThrow();

        long serverVersion = workspace.getCurrentVersion();
        long localBaseVersion = request.getExpectedVersion() != null ? request.getExpectedVersion() : 0L;

        Map<String, Object> serverState = stateSyncService.reconstructStateAtVersion(workspace.getId(), serverVersion);
        Map<String, Object> localState = stateDiffEngine.sanitizeAndCopy(request.getStateData());
        enforceOrderSafety(localState);

        // If client's desired core state already matches server, no conflict exists
        if (stateDiffEngine.areMeaningfullyEqual(serverState, localState)) {
            CaptureStateResponse already = new CaptureStateResponse();
            already.setWorkspaceId(workspace.getId());
            already.setSnapshotId(workspace.getLatestSnapshotId());
            already.setVersion(serverVersion);
            already.setChanged(false);
            already.setChangeCount(0);
            already.setCreatedAt(workspace.getUpdatedAt());
            return EvaluationResult.alreadySynced(already);
        }

        Map<String, Object> baseState = reconstructSafeBase(workspace.getId(), localBaseVersion, serverVersion);

        // Attempt safe auto-merge ONLY when there are no ordering/cart/checkout/overlapping conflicts
        Map<String, Object> autoMerged = tryAutoMergeIndependentChanges(baseState, serverState, localState);
        if (autoMerged != null) {
            CaptureStateRequest mergeReq = new CaptureStateRequest();
            mergeReq.setWorkspaceKey(wsKey);
            mergeReq.setExpectedVersion(serverVersion);
            mergeReq.setCaptureReason("AUTO_MERGED_INDEPENDENT_CHANGES");
            mergeReq.setForceCheckpoint(false);
            mergeReq.setSessionId(request.getSessionId());
            mergeReq.setDeviceLabel(request.getDeviceLabel());
            mergeReq.setStateData(autoMerged);
            CaptureStateResponse mergedRes = stateSyncService.captureState(email, mergeReq);
            return EvaluationResult.autoMerged(mergedRes);
        }

        // Otherwise record a persistent conflict for user resolution
        WorkspaceConflict saved = createAndPublishConflict(
                user,
                workspace,
                localBaseVersion,
                serverVersion,
                baseState,
                localState,
                serverState,
                request.getSessionId(),
                request.getDeviceLabel()
        );
        return EvaluationResult.conflict(toDTO(saved));
    }

    @Transactional
    public WorkspaceConflictDTO createConflictFromExternalPayload(
            String email,
            String workspaceKeyParam,
            Long localBaseVersion,
            Map<String, Object> localStateRaw,
            String sessionId,
            String deviceLabel) {
        String normalizedEmail = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
        User user = userRepository.findByEmail(normalizedEmail).orElseThrow();
        String wsKey = (workspaceKeyParam != null && !workspaceKeyParam.isBlank())
                ? workspaceKeyParam.trim()
                : defaultWorkspaceKey;

        WorkspaceState workspace = workspaceStateRepository.findByUserIdAndWorkspaceKey(user.getId(), wsKey)
                .orElseGet(() -> workspaceStateRepository.save(new WorkspaceState(user, wsKey)));

        long serverVersion = workspace.getCurrentVersion();
        Map<String, Object> serverState = serverVersion > 0
                ? stateSyncService.reconstructStateAtVersion(workspace.getId(), serverVersion)
                : new LinkedHashMap<>();
        Map<String, Object> localState = stateDiffEngine.sanitizeAndCopy(localStateRaw);
        enforceOrderSafety(localState);

        long baseVer = localBaseVersion != null ? localBaseVersion : 0L;
        Map<String, Object> baseState = reconstructSafeBase(workspace.getId(), baseVer, serverVersion);

        WorkspaceConflict saved = createAndPublishConflict(
                user,
                workspace,
                baseVer,
                serverVersion,
                baseState,
                localState,
                serverState,
                sessionId,
                deviceLabel
        );
        return toDTO(saved);
    }

    private Map<String, Object> reconstructSafeBase(Long workspaceId, long baseVersion, long serverVersion) {
        if (baseVersion <= 0 || baseVersion > serverVersion) {
            return Collections.emptyMap();
        }
        try {
            return stateSyncService.reconstructStateAtVersion(workspaceId, baseVersion);
        } catch (Exception ignored) {
            return Collections.emptyMap();
        }
    }

    private Map<String, Object> tryAutoMergeIndependentChanges(
            Map<String, Object> baseState,
            Map<String, Object> serverState,
            Map<String, Object> localState) {
        if (baseState == null || baseState.isEmpty()) {
            return null;
        }

        // Ordering/cart or restaurant differences always require explicit handling/conflict review
        Long srvRest = extractRestaurantId(serverState);
        Long locRest = extractRestaurantId(localState);
        if (!Objects.equals(srvRest, locRest)) {
            return null;
        }

        Map<Long, Integer> srvQty = extractQuantities(serverState);
        Map<Long, Integer> locQty = extractQuantities(localState);
        if (!Objects.equals(srvQty, locQty)) {
            return null;
        }

        // Checkout differences require explicit review if both modified checkout
        Map<String, Object> baseChk = subMap(baseState, "checkout");
        Map<String, Object> srvChk = subMap(serverState, "checkout");
        Map<String, Object> locChk = subMap(localState, "checkout");
        if (!Objects.equals(srvChk.get("selectedAddressId"), locChk.get("selectedAddressId"))
                && !Objects.equals(baseChk.get("selectedAddressId"), srvChk.get("selectedAddressId"))
                && !Objects.equals(baseChk.get("selectedAddressId"), locChk.get("selectedAddressId"))) {
            return null;
        }

        // Compute field-level diffs from base -> server and base -> local
        List<Map<String, Object>> serverDiffs = stateDiffEngine.computeDiff(stripMetadata(baseState), stripMetadata(serverState));
        List<Map<String, Object>> localDiffs = stateDiffEngine.computeDiff(stripMetadata(baseState), stripMetadata(localState));

        Set<String> serverPaths = new HashSet<>();
        for (Map<String, Object> d : serverDiffs) {
            String p = String.valueOf(d.get("path"));
            if (!p.startsWith("ui.scrollPosition")) {
                serverPaths.add(p);
            }
        }

        List<Map<String, Object>> nonConflictingLocalDiffs = new ArrayList<>();
        for (Map<String, Object> d : localDiffs) {
            String p = String.valueOf(d.get("path"));
            if (p.startsWith("ui.scrollPosition")) continue;
            if (serverPaths.contains(p)) {
                // Overlapping field edited differently on both sides -> conflict
                return null;
            }
            // Never interrupt active checkout on server if local only changed browsing/UI
            String srvRoute = String.valueOf(subMap(serverState, "navigation").getOrDefault("currentRoute", "/"));
            if ("/checkout".equals(srvRoute) && (p.equals("navigation.currentRoute") || p.equals("navigation.currentPage"))) {
                continue;
            }
            nonConflictingLocalDiffs.add(d);
        }

        if (nonConflictingLocalDiffs.isEmpty()) {
            return null;
        }

        Map<String, Object> merged = stateDiffEngine.applyDiff(serverState, nonConflictingLocalDiffs);
        enforceOrderSafety(merged);
        return merged;
    }

    private WorkspaceConflict createAndPublishConflict(
            User user,
            WorkspaceState workspace,
            long localVersion,
            long serverVersion,
            Map<String, Object> baseState,
            Map<String, Object> localState,
            Map<String, Object> serverState,
            String sessionId,
            String deviceLabel) {

        List<Map<String, Object>> conflictingFields = buildConflictingFields(baseState, localState, serverState);

        Long srvRest = extractRestaurantId(serverState);
        Long locRest = extractRestaurantId(localState);
        boolean restaurantConflict = srvRest != null && locRest != null && !srvRest.equals(locRest);

        List<String> strategies = new ArrayList<>();
        strategies.add("KEEP_SERVER");
        strategies.add("KEEP_LOCAL");
        if (!restaurantConflict) {
            strategies.add("MERGE_COMPATIBLE");
        }

        String conflictType = determineConflictType(restaurantConflict, conflictingFields);

        WorkspaceConflict conflict = new WorkspaceConflict();
        conflict.setWorkspace(workspace);
        conflict.setUser(user);
        conflict.setSourceSessionId(sessionId);
        conflict.setSourceDeviceLabel(deviceLabel != null && !deviceLabel.isBlank() ? deviceLabel : "Web Browser");
        conflict.setConflictType(conflictType);
        conflict.setStatus(ConflictStatus.OPEN);
        conflict.setLocalVersion(localVersion);
        conflict.setServerVersion(serverVersion);
        conflict.setBaseState(baseState);
        conflict.setLocalState(localState);
        conflict.setServerState(serverState);
        conflict.setConflictingFields(conflictingFields);
        conflict.setAvailableStrategies(strategies);
        conflict.setLocalUpdatedAt(LocalDateTime.now());
        conflict.setServerUpdatedAt(workspace.getUpdatedAt());

        WorkspaceConflict saved = conflictRepository.save(conflict);
        WorkspaceConflictDTO dto = toDTO(saved);

        if (syncEventPublisher != null) {
            syncEventPublisher.publishConflictDetected(
                    user,
                    workspace,
                    dto,
                    "Sync conflict detected between your local changes (v" + localVersion + ") and server (v" + serverVersion + ")"
            );
        }
        return saved;
    }

    private List<Map<String, Object>> buildConflictingFields(
            Map<String, Object> baseState,
            Map<String, Object> localState,
            Map<String, Object> serverState) {
        List<Map<String, Object>> fields = new ArrayList<>();

        Long baseRest = extractRestaurantId(baseState);
        Long locRest = extractRestaurantId(localState);
        Long srvRest = extractRestaurantId(serverState);
        if (!Objects.equals(locRest, srvRest)) {
            fields.add(fieldEntry("ordering.selectedRestaurantId", "Selected Restaurant", "ORDERING",
                    baseRest, locRest, srvRest, srvRest == null || locRest == null));
        }

        Map<Long, Integer> baseQty = extractQuantities(baseState);
        Map<Long, Integer> locQty = extractQuantities(localState);
        Map<Long, Integer> srvQty = extractQuantities(serverState);
        Set<Long> allItemIds = new LinkedHashSet<>();
        allItemIds.addAll(locQty.keySet());
        allItemIds.addAll(srvQty.keySet());
        for (Long itemId : allItemIds) {
            Integer lq = locQty.getOrDefault(itemId, 0);
            Integer sq = srvQty.getOrDefault(itemId, 0);
            if (!Objects.equals(lq, sq)) {
                String itemName = menuItemRepository.findById(itemId)
                        .map(MenuItem::getName)
                        .orElse("Menu Item #" + itemId);
                fields.add(fieldEntry("ordering.itemQuantities." + itemId,
                        "Cart Quantity — " + itemName,
                        "CART",
                        baseQty.getOrDefault(itemId, 0),
                        lq,
                        sq,
                        Objects.equals(locRest, srvRest) || locRest == null || srvRest == null));
            }
        }

        Map<String, Object> baseChk = subMap(baseState, "checkout");
        Map<String, Object> locChk = subMap(localState, "checkout");
        Map<String, Object> srvChk = subMap(serverState, "checkout");

        if (!Objects.equals(locChk.get("selectedAddressId"), srvChk.get("selectedAddressId"))) {
            fields.add(fieldEntry("checkout.selectedAddressId", "Delivery Address", "CHECKOUT",
                    baseChk.get("selectedAddressId"), locChk.get("selectedAddressId"), srvChk.get("selectedAddressId"), true));
        }
        if (!Objects.equals(locChk.get("step"), srvChk.get("step"))) {
            fields.add(fieldEntry("checkout.step", "Checkout Step", "CHECKOUT",
                    baseChk.get("step"), locChk.get("step"), srvChk.get("step"), true));
        }

        Map<String, Object> baseNav = subMap(baseState, "navigation");
        Map<String, Object> locNav = subMap(localState, "navigation");
        Map<String, Object> srvNav = subMap(serverState, "navigation");
        if (!Objects.equals(locNav.get("currentRoute"), srvNav.get("currentRoute"))) {
            fields.add(fieldEntry("navigation.currentRoute", "Active Screen / Route", "NAVIGATION",
                    baseNav.get("currentRoute"), locNav.get("currentRoute"), srvNav.get("currentRoute"), true));
        }
        if (!Objects.equals(locNav.get("activeCategory"), srvNav.get("activeCategory"))) {
            fields.add(fieldEntry("navigation.activeCategory", "Menu Category", "NAVIGATION",
                    baseNav.get("activeCategory"), locNav.get("activeCategory"), srvNav.get("activeCategory"), true));
        }

        Map<String, Object> baseUi = subMap(baseState, "ui");
        Map<String, Object> locUi = subMap(localState, "ui");
        Map<String, Object> srvUi = subMap(serverState, "ui");
        if (!Objects.equals(locUi.get("searchQuery"), srvUi.get("searchQuery"))) {
            fields.add(fieldEntry("ui.searchQuery", "Search Query", "UI",
                    baseUi.get("searchQuery"), locUi.get("searchQuery"), srvUi.get("searchQuery"), true));
        }

        if (fields.isEmpty()) {
            fields.add(fieldEntry("workspace.version", "Workspace State Version", "WORKSPACE",
                    null, localState.get("navigation"), serverState.get("navigation"), true));
        }
        return fields;
    }

    private String determineConflictType(boolean restaurantConflict, List<Map<String, Object>> fields) {
        if (restaurantConflict) return "RESTAURANT_CONFLICT";
        boolean hasCart = fields.stream().anyMatch(f -> "CART".equals(f.get("category")));
        if (hasCart) return "CART_QUANTITY_CONFLICT";
        boolean hasCheckout = fields.stream().anyMatch(f -> "CHECKOUT".equals(f.get("category")));
        if (hasCheckout) return "CHECKOUT_CONFLICT";
        return "CONCURRENT_STATE_CONFLICT";
    }

    private Map<String, Object> fieldEntry(String path, String label, String category,
                                           Object baseVal, Object localVal, Object serverVal, boolean safeToMerge) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("path", path);
        m.put("label", label);
        m.put("category", category);
        m.put("baseValue", baseVal);
        m.put("localValue", localVal);
        m.put("serverValue", serverVal);
        m.put("safeToMerge", safeToMerge);
        return m;
    }

    public WorkspaceConflictDTO toDTO(WorkspaceConflict c) {
        WorkspaceConflictDTO dto = new WorkspaceConflictDTO();
        dto.setId(c.getId());
        dto.setWorkspaceId(c.getWorkspace().getId());
        dto.setWorkspaceKey(c.getWorkspace().getWorkspaceKey());
        dto.setSourceSessionId(c.getSourceSessionId());
        dto.setSourceDeviceLabel(c.getSourceDeviceLabel());
        dto.setConflictType(c.getConflictType());
        dto.setStatus(c.getStatus().name());
        dto.setLocalVersion(c.getLocalVersion());
        dto.setServerVersion(c.getServerVersion());
        dto.setLocalState(c.getLocalState());
        dto.setServerState(c.getServerState());
        dto.setConflictingFields(c.getConflictingFields());
        dto.setAvailableStrategies(c.getAvailableStrategies());
        dto.setResolutionStrategy(c.getResolutionStrategy());
        dto.setResolvedVersion(c.getResolvedVersion());
        dto.setResolutionNotes(c.getResolutionNotes());
        dto.setLocalUpdatedAt(c.getLocalUpdatedAt());
        dto.setServerUpdatedAt(c.getServerUpdatedAt());
        dto.setCreatedAt(c.getCreatedAt());
        dto.setResolvedAt(c.getResolvedAt());
        return dto;
    }

    private Map<String, Object> stripMetadata(Map<String, Object> state) {
        if (state == null) return Collections.emptyMap();
        Map<String, Object> copy = new LinkedHashMap<>(state);
        copy.remove("metadata");
        return copy;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> subMap(Map<String, Object> root, String key) {
        if (root == null) return Collections.emptyMap();
        Object v = root.get(key);
        if (v instanceof Map<?, ?> m) {
            Map<String, Object> res = new LinkedHashMap<>();
            m.forEach((k, val) -> res.put(String.valueOf(k), val));
            return res;
        }
        return Collections.emptyMap();
    }

    @SuppressWarnings("unchecked")
    private void enforceOrderSafety(Map<String, Object> state) {
        if (state != null && state.get("checkout") instanceof Map<?, ?> raw) {
            ((Map<String, Object>) raw).put("completed", false);
        }
    }

    private Long extractRestaurantId(Map<String, Object> state) {
        Map<String, Object> ord = subMap(state, "ordering");
        Long r = parseLong(ord.get("selectedRestaurantId"));
        if (r != null) return r;
        Map<String, Object> nav = subMap(state, "navigation");
        return parseLong(nav.get("selectedRestaurantId"));
    }

    private Map<Long, Integer> extractQuantities(Map<String, Object> state) {
        Map<String, Object> ord = subMap(state, "ordering");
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
