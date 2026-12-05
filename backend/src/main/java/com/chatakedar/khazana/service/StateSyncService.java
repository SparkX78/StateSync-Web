package com.chatakedar.khazana.service;

import com.chatakedar.khazana.dto.CartDTO;
import com.chatakedar.khazana.dto.statesync.*;
import com.chatakedar.khazana.entity.*;
import com.chatakedar.khazana.enums.SnapshotType;
import com.chatakedar.khazana.exception.BadRequestException;
import com.chatakedar.khazana.exception.ConflictException;
import com.chatakedar.khazana.exception.ForbiddenException;
import com.chatakedar.khazana.exception.ResourceNotFoundException;
import com.chatakedar.khazana.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;

@Service
public class StateSyncService {

    private static final int SUPPORTED_SCHEMA_VERSION = 1;

    private final WorkspaceStateRepository workspaceStateRepository;
    private final StateSnapshotRepository stateSnapshotRepository;
    private final StateChangeRepository stateChangeRepository;
    private final RecoveryHistoryRepository recoveryHistoryRepository;
    private final UserRepository userRepository;
    private final RestaurantRepository restaurantRepository;
    private final AddressRepository addressRepository;
    private final CartService cartService;
    private final StateDiffEngine stateDiffEngine;

    @Value("${statesync.checkpoint.interval:5}")
    private int checkpointInterval = 5;

    @Value("${statesync.default-workspace-key:chatakedar-web}")
    private String defaultWorkspaceKey = "chatakedar-web";

    private SyncEventPublisher syncEventPublisher;
    private ActiveDeviceSessionService activeDeviceSessionService;

    @Autowired
    public StateSyncService(WorkspaceStateRepository workspaceStateRepository,
                            StateSnapshotRepository stateSnapshotRepository,
                            StateChangeRepository stateChangeRepository,
                            RecoveryHistoryRepository recoveryHistoryRepository,
                            UserRepository userRepository,
                            RestaurantRepository restaurantRepository,
                            AddressRepository addressRepository,
                            CartService cartService,
                            StateDiffEngine stateDiffEngine) {
        this.workspaceStateRepository = workspaceStateRepository;
        this.stateSnapshotRepository = stateSnapshotRepository;
        this.stateChangeRepository = stateChangeRepository;
        this.recoveryHistoryRepository = recoveryHistoryRepository;
        this.userRepository = userRepository;
        this.restaurantRepository = restaurantRepository;
        this.addressRepository = addressRepository;
        this.cartService = cartService;
        this.stateDiffEngine = stateDiffEngine;
    }

    @Autowired(required = false)
    public void setSyncEventPublisher(SyncEventPublisher syncEventPublisher) {
        this.syncEventPublisher = syncEventPublisher;
    }

    @Autowired(required = false)
    public void setActiveDeviceSessionService(ActiveDeviceSessionService activeDeviceSessionService) {
        this.activeDeviceSessionService = activeDeviceSessionService;
    }

    private User getAuthenticatedUser(String email) {
        String normalized = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
        return userRepository.findByEmail(normalized)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with email: " + email));
    }

    private String resolveWorkspaceKey(String workspaceKey) {
        if (workspaceKey == null || workspaceKey.isBlank()) {
            return defaultWorkspaceKey;
        }
        return workspaceKey.trim();
    }

    private void validateStateStructure(Map<String, Object> stateData) {
        if (stateData == null || stateData.isEmpty()) {
            throw new BadRequestException("Working state payload cannot be empty");
        }
        Object schemaObj = stateData.get("schemaVersion");
        if (!(schemaObj instanceof Number schemaNum) || schemaNum.intValue() != SUPPORTED_SCHEMA_VERSION) {
            throw new BadRequestException("Unsupported or missing schemaVersion. Supported version: " + SUPPORTED_SCHEMA_VERSION);
        }
        if (!(stateData.get("navigation") instanceof Map<?, ?>)) {
            throw new BadRequestException("State payload must include a valid 'navigation' object");
        }
    }

    @Transactional
    public CaptureStateResponse captureState(String email, CaptureStateRequest request) {
        validateStateStructure(request.getStateData());

        User user = getAuthenticatedUser(email);
        String workspaceKey = resolveWorkspaceKey(request.getWorkspaceKey());

        WorkspaceState workspace = workspaceStateRepository.findByUserIdAndWorkspaceKey(user.getId(), workspaceKey)
                .orElseGet(() -> workspaceStateRepository.save(new WorkspaceState(user, workspaceKey)));

        Long currentVersion = workspace.getCurrentVersion();
        if (request.getExpectedVersion() != null && !request.getExpectedVersion().equals(currentVersion)) {
            throw new ConflictException(
                    "Stale workspace version: expected " + request.getExpectedVersion() +
                    ", but latest version is " + currentVersion,
                    currentVersion
            );
        }

        Map<String, Object> sanitizedState = stateDiffEngine.sanitizeAndCopy(request.getStateData());
        String captureReason = (request.getCaptureReason() != null && !request.getCaptureReason().isBlank())
                ? request.getCaptureReason().trim()
                : "AUTO_CAPTURE";

        // Skip redundant snapshot if meaningful working context has not changed
        Map<String, Object> previousState = null;
        if (currentVersion > 0) {
            previousState = reconstructStateAtVersion(workspace.getId(), currentVersion);
            if (!request.isForceCheckpoint() && stateDiffEngine.areMeaningfullyEqual(previousState, sanitizedState)) {
                StateSnapshot latest = stateSnapshotRepository.findByWorkspaceIdAndVersion(workspace.getId(), currentVersion)
                        .orElseThrow(() -> new ResourceNotFoundException("Latest snapshot not found"));
                return new CaptureStateResponse(
                        workspace.getId(),
                        latest.getId(),
                        latest.getVersion(),
                        latest.getSnapshotType(),
                        latest.getCaptureReason(),
                        false,
                        0,
                        latest.getCreatedAt()
                );
            }
        }

        long nextVersion = currentVersion + 1;
        Optional<StateSnapshot> lastFullOpt = stateSnapshotRepository
                .findTopByWorkspaceIdAndSnapshotTypeAndVersionLessThanEqualOrderByVersionDesc(
                        workspace.getId(), SnapshotType.FULL, currentVersion
                );

        boolean shouldCreateFullCheckpoint = (currentVersion == 0)
                || request.isForceCheckpoint()
                || lastFullOpt.isEmpty()
                || (nextVersion - lastFullOpt.get().getVersion() >= Math.max(1, checkpointInterval));

        int changeCount = 0;
        List<Map<String, Object>> diffChanges = Collections.emptyList();
        if (previousState != null) {
            diffChanges = stateDiffEngine.computeDiff(previousState, sanitizedState);
            changeCount = diffChanges.size();
        }

        StateSnapshot snapshot = new StateSnapshot();
        snapshot.setWorkspace(workspace);
        snapshot.setVersion(nextVersion);
        snapshot.setCaptureReason(captureReason);

        if (shouldCreateFullCheckpoint) {
            snapshot.setSnapshotType(SnapshotType.FULL);
            snapshot.setStateData(sanitizedState);
        } else {
            snapshot.setSnapshotType(SnapshotType.DELTA);
            Map<String, Object> deltaMeta = new LinkedHashMap<>();
            deltaMeta.put("_deltaRef", true);
            deltaMeta.put("baseCheckpointVersion", lastFullOpt.get().getVersion());
            deltaMeta.put("changeCount", changeCount);
            deltaMeta.put("summary", extractSummary(sanitizedState));
            snapshot.setStateData(deltaMeta);
        }

        StateSnapshot savedSnapshot = stateSnapshotRepository.save(snapshot);

        if (previousState != null && !diffChanges.isEmpty()) {
            StateChange stateChange = new StateChange();
            stateChange.setWorkspace(workspace);
            stateChange.setFromVersion(currentVersion);
            stateChange.setToVersion(nextVersion);
            stateChange.setChangeType(shouldCreateFullCheckpoint ? "CHECKPOINT_DELTA" : "DELTA");
            Map<String, Object> changePayload = new LinkedHashMap<>();
            changePayload.put("changes", diffChanges);
            stateChange.setChangeData(changePayload);
            stateChangeRepository.save(stateChange);
        }

        workspace.setCurrentVersion(nextVersion);
        workspace.setLatestSnapshotId(savedSnapshot.getId());
        workspaceStateRepository.save(workspace);

        if (activeDeviceSessionService != null && request.getSessionId() != null) {
            String route = null;
            if (sanitizedState.get("navigation") instanceof Map<?, ?> nav) {
                Object r = nav.get("currentRoute");
                if (r != null) route = String.valueOf(r);
            }
            activeDeviceSessionService.touchSessionFromStateUpdate(
                    user, workspace, request.getSessionId(), request.getDeviceLabel(), route, nextVersion
            );
        }

        if (syncEventPublisher != null) {
            CartDTO liveCart = null;
            try {
                liveCart = cartService.getCartForUser(user.getEmail());
            } catch (Exception ignored) {
                // ignore if stub or unavailable
            }
            syncEventPublisher.publishWorkspaceUpdated(
                    user,
                    workspace,
                    sanitizedState,
                    liveCart,
                    request.getSessionId(),
                    request.getDeviceLabel(),
                    captureReason
            );
        }

        return new CaptureStateResponse(
                workspace.getId(),
                savedSnapshot.getId(),
                savedSnapshot.getVersion(),
                savedSnapshot.getSnapshotType(),
                savedSnapshot.getCaptureReason(),
                true,
                changeCount,
                savedSnapshot.getCreatedAt()
        );
    }

    @Transactional(readOnly = true)
    public LatestStateResponse getLatestState(String email, String workspaceKeyParam) {
        User user = getAuthenticatedUser(email);
        String workspaceKey = resolveWorkspaceKey(workspaceKeyParam);

        Optional<WorkspaceState> workspaceOpt = workspaceStateRepository.findByUserIdAndWorkspaceKey(user.getId(), workspaceKey);
        if (workspaceOpt.isEmpty() || workspaceOpt.get().getCurrentVersion() == 0) {
            return LatestStateResponse.empty(workspaceKey);
        }

        WorkspaceState workspace = workspaceOpt.get();
        StateSnapshot latest = stateSnapshotRepository.findTopByWorkspaceIdOrderByVersionDesc(workspace.getId())
                .orElse(null);

        if (latest == null) {
            return LatestStateResponse.empty(workspaceKey);
        }

        Map<String, Object> reconstructed = reconstructStateAtVersion(workspace.getId(), latest.getVersion());
        long totalSnapshots = stateSnapshotRepository.countByWorkspaceId(workspace.getId());

        LatestStateResponse response = new LatestStateResponse();
        response.setHasState(true);
        response.setWorkspaceId(workspace.getId());
        response.setWorkspaceKey(workspace.getWorkspaceKey());
        response.setCurrentVersion(workspace.getCurrentVersion());
        response.setLatestSnapshotId(latest.getId());
        response.setSnapshotType(latest.getSnapshotType());
        response.setCaptureReason(latest.getCaptureReason());
        response.setLastUpdatedAt(latest.getCreatedAt());
        response.setTotalSnapshots(totalSnapshots);
        response.setStateData(reconstructed);
        return response;
    }

    @Transactional(readOnly = true)
    public SnapshotHistoryPageDTO getHistory(String email, String workspaceKeyParam, int page, int size) {
        User user = getAuthenticatedUser(email);
        String workspaceKey = resolveWorkspaceKey(workspaceKeyParam);

        Optional<WorkspaceState> workspaceOpt = workspaceStateRepository.findByUserIdAndWorkspaceKey(user.getId(), workspaceKey);
        SnapshotHistoryPageDTO dto = new SnapshotHistoryPageDTO();
        dto.setPage(page);
        dto.setSize(size);

        if (workspaceOpt.isEmpty()) {
            dto.setCurrentVersion(0L);
            dto.setTotalSnapshots(0L);
            dto.setTotalPages(0);
            return dto;
        }

        WorkspaceState workspace = workspaceOpt.get();
        Page<StateSnapshot> snapshotPage = stateSnapshotRepository.findByWorkspaceIdOrderByVersionDesc(
                workspace.getId(), PageRequest.of(Math.max(0, page), Math.min(100, Math.max(1, size)))
        );

        dto.setWorkspaceId(workspace.getId());
        dto.setCurrentVersion(workspace.getCurrentVersion());
        dto.setTotalSnapshots(snapshotPage.getTotalElements());
        dto.setTotalPages(snapshotPage.getTotalPages());

        if (!snapshotPage.isEmpty()) {
            dto.setLatestSnapshotAt(snapshotPage.getContent().get(0).getCreatedAt());
        }

        List<SnapshotHistoryItemDTO> items = new ArrayList<>();
        for (StateSnapshot snap : snapshotPage.getContent()) {
            SnapshotHistoryItemDTO item = new SnapshotHistoryItemDTO();
            item.setId(snap.getId());
            item.setWorkspaceId(workspace.getId());
            item.setVersion(snap.getVersion());
            item.setSnapshotType(snap.getSnapshotType());
            item.setCaptureReason(snap.getCaptureReason());
            item.setCreatedAt(snap.getCreatedAt());

            if (snap.getSnapshotType() == SnapshotType.FULL) {
                item.setSummary(extractSummary(snap.getStateData()));
                item.setChangeCount(0);
            } else {
                Map<String, Object> meta = snap.getStateData();
                Object countObj = meta != null ? meta.get("changeCount") : null;
                item.setChangeCount(countObj instanceof Number n ? n.intValue() : 0);
                Object summaryObj = meta != null ? meta.get("summary") : null;
                if (summaryObj instanceof Map<?, ?> summaryMap) {
                    Map<String, Object> converted = new LinkedHashMap<>();
                    summaryMap.forEach((k, v) -> converted.put(String.valueOf(k), v));
                    item.setSummary(converted);
                } else {
                    item.setSummary(Collections.emptyMap());
                }
            }
            items.add(item);
        }

        dto.setSnapshots(items);
        return dto;
    }

    @Transactional(readOnly = true)
    public SnapshotDetailDTO getSnapshotById(String email, Long snapshotId) {
        User user = getAuthenticatedUser(email);
        StateSnapshot snapshot = getOwnedSnapshot(user.getId(), snapshotId);

        Map<String, Object> reconstructed = reconstructStateAtVersion(
                snapshot.getWorkspace().getId(),
                snapshot.getVersion()
        );

        SnapshotDetailDTO detail = new SnapshotDetailDTO();
        detail.setId(snapshot.getId());
        detail.setWorkspaceId(snapshot.getWorkspace().getId());
        detail.setVersion(snapshot.getVersion());
        detail.setSnapshotType(snapshot.getSnapshotType());
        detail.setCaptureReason(snapshot.getCaptureReason());
        detail.setCreatedAt(snapshot.getCreatedAt());
        detail.setReconstructedState(reconstructed);

        if (snapshot.getVersion() > 1) {
            List<StateChange> changes = stateChangeRepository
                    .findByWorkspaceIdAndToVersionGreaterThanAndToVersionLessThanEqualOrderByToVersionAsc(
                            snapshot.getWorkspace().getId(),
                            snapshot.getVersion() - 1,
                            snapshot.getVersion()
                    );
            if (!changes.isEmpty()) {
                detail.setDeltaChanges(changes.get(0).getChangeData());
            }
        }

        return detail;
    }

    @Transactional
    public RecoverStateResponse recoverSnapshot(String email, Long snapshotId, RecoverStateRequest request) {
        User user = getAuthenticatedUser(email);
        StateSnapshot snapshot = getOwnedSnapshot(user.getId(), snapshotId);
        WorkspaceState workspace = snapshot.getWorkspace();

        Map<String, Object> reconstructed = reconstructStateAtVersion(workspace.getId(), snapshot.getVersion());
        List<String> warnings = new ArrayList<>();

        Map<String, Object> nav = getOrCreateSubMap(reconstructed, "navigation");
        Map<String, Object> ordering = getOrCreateSubMap(reconstructed, "ordering");
        Map<String, Object> checkout = getOrCreateSubMap(reconstructed, "checkout");

        // 1. Validate referenced restaurant
        boolean restaurantValid = true;
        Long restaurantId = extractLong(nav.get("selectedRestaurantId"));
        if (restaurantId == null) {
            restaurantId = extractLong(ordering.get("selectedRestaurantId"));
        }
        if (restaurantId != null) {
            Optional<Restaurant> restOpt = restaurantRepository.findById(restaurantId);
            if (restOpt.isEmpty() || Boolean.FALSE.equals(restOpt.get().getIsOpen())) {
                restaurantValid = false;
                warnings.add("Referenced restaurant (#" + restaurantId + ") is no longer available.");
                nav.put("selectedRestaurantId", null);
                ordering.put("selectedRestaurantId", null);
                if (String.valueOf(nav.getOrDefault("currentRoute", "")).startsWith("/restaurants/")) {
                    nav.put("currentRoute", "/");
                    nav.put("currentPage", "HOME");
                }
            }
        }

        // 2. Validate referenced delivery address ownership & existence
        boolean addressValid = true;
        Long selectedAddressId = extractLong(checkout.get("selectedAddressId"));
        if (selectedAddressId != null) {
            Optional<Address> addrOpt = addressRepository.findByIdAndUserId(selectedAddressId, user.getId());
            if (addrOpt.isEmpty()) {
                addressValid = false;
                warnings.add("Previously selected delivery address is no longer saved; please pick or add an address.");
                checkout.put("selectedAddressId", null);
            }
        }

        // 3. Reconcile against authoritative live cart (never duplicate cart items or place orders)
        CartDTO liveCart = cartService.getCartForUser(user.getEmail());
        boolean cartValid = true;
        boolean liveCartHasItems = liveCart != null && liveCart.getItems() != null && !liveCart.getItems().isEmpty();
        List<Long> snapshotCartItemIds = extractLongList(ordering.get("cartItemIds"));

        if (!liveCartHasItems && !snapshotCartItemIds.isEmpty()) {
            cartValid = false;
            warnings.add("Your cart has changed or been cleared since this snapshot was saved.");
            ordering.put("cartItemIds", Collections.emptyList());
            ordering.put("foodItemIds", Collections.emptyList());
            ordering.put("itemQuantities", Collections.emptyMap());
            String route = String.valueOf(nav.getOrDefault("currentRoute", "/"));
            if ("/checkout".equals(route) || "/cart".equals(route)) {
                ordering.put("currentStage", "BROWSING");
                if (restaurantValid && restaurantId != null) {
                    nav.put("currentRoute", "/restaurants/" + restaurantId);
                    nav.put("currentPage", "RESTAURANT_DETAILS");
                } else {
                    nav.put("currentRoute", "/");
                    nav.put("currentPage", "HOME");
                }
            }
        } else if (liveCartHasItems) {
            List<Long> liveCartItemIds = new ArrayList<>();
            List<Long> liveFoodIds = new ArrayList<>();
            Map<String, Integer> liveQuantities = new LinkedHashMap<>();
            liveCart.getItems().forEach(item -> {
                liveCartItemIds.add(item.getId());
                liveFoodIds.add(item.getMenuItemId());
                liveQuantities.put(String.valueOf(item.getMenuItemId()), item.getQuantity());
            });
            ordering.put("cartId", liveCart.getId());
            ordering.put("cartItemIds", liveCartItemIds);
            ordering.put("foodItemIds", liveFoodIds);
            ordering.put("itemQuantities", liveQuantities);
            ordering.put("selectedRestaurantId", liveCart.getRestaurantId());

            if (!snapshotCartItemIds.isEmpty() && !new HashSet<>(snapshotCartItemIds).equals(new HashSet<>(liveCartItemIds))) {
                warnings.add("Cart contents changed since snapshot; synced with your latest saved cart.");
            }
        }

        // Safety: Never allow restoration to auto-complete an order or payment
        checkout.put("completed", false);

        // A historical restore is a new auditable version. The source snapshot and
        // intervening history remain intact; captureState enforces optimistic versioning.
        CaptureStateRequest restoreCapture = new CaptureStateRequest();
        restoreCapture.setWorkspaceKey(workspace.getWorkspaceKey());
        restoreCapture.setExpectedVersion(workspace.getCurrentVersion());
        restoreCapture.setCaptureReason("HISTORICAL_RESTORE_FROM_V" + snapshot.getVersion());
        restoreCapture.setForceCheckpoint(true);
        restoreCapture.setStateData(reconstructed);
        CaptureStateResponse restoredVersion = captureState(email, restoreCapture);

        String recoveryStatus = warnings.isEmpty() ? "SUCCESS" : "PARTIAL_SUCCESS";
        String recoveryReason = (request != null && request.getRecoveryReason() != null && !request.getRecoveryReason().isBlank())
                ? request.getRecoveryReason().trim()
                : "USER_RESTORE_SESSION";

        RecoveryHistory history = new RecoveryHistory();
        history.setWorkspace(workspace);
        history.setSnapshot(snapshot);
        history.setRecoveredVersion(restoredVersion.getVersion());
        history.setRecoveryStatus(recoveryStatus);
        history.setRecoveryReason(recoveryReason);
        history.setWarnings(warnings);
        RecoveryHistory savedHistory = recoveryHistoryRepository.save(history);

        Map<String, Object> validation = new LinkedHashMap<>();
        validation.put("restaurantValid", restaurantValid);
        validation.put("addressValid", addressValid);
        validation.put("cartValid", cartValid);
        validation.put("liveCartItemCount", liveCart != null ? liveCart.getTotalItems() : 0);

        RecoverStateResponse response = new RecoverStateResponse();
        response.setRecoveryHistoryId(savedHistory.getId());
        response.setSnapshotId(snapshot.getId());
        response.setRecoveredVersion(restoredVersion.getVersion());
        response.setRecoveryStatus(recoveryStatus);
        response.setRecoveryReason(recoveryReason);
        response.setRecoveredAt(savedHistory.getCreatedAt() != null ? savedHistory.getCreatedAt() : LocalDateTime.now());
        response.setWarnings(warnings);
        response.setValidation(validation);
        response.setReconstructedState(reconstructed);
        response.setLiveCart(liveCart);
        return response;
    }

    private StateSnapshot getOwnedSnapshot(Long userId, Long snapshotId) {
        StateSnapshot snapshot = stateSnapshotRepository.findById(snapshotId)
                .orElseThrow(() -> new ResourceNotFoundException("Snapshot not found with id: " + snapshotId));
        if (!snapshot.getWorkspace().getUser().getId().equals(userId)) {
            throw new ForbiddenException("You do not have permission to access this snapshot");
        }
        return snapshot;
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> reconstructStateAtVersion(Long workspaceId, Long targetVersion) {
        StateSnapshot baseFull = stateSnapshotRepository
                .findTopByWorkspaceIdAndSnapshotTypeAndVersionLessThanEqualOrderByVersionDesc(
                        workspaceId, SnapshotType.FULL, targetVersion
                )
                .orElseThrow(() -> new BadRequestException(
                        "Historical state cannot be reconstructed for version " + targetVersion + ": base checkpoint missing"
                ));

        Map<String, Object> current = stateDiffEngine.sanitizeAndCopy(baseFull.getStateData());
        if (baseFull.getVersion().equals(targetVersion)) {
            return current;
        }

        List<StateChange> deltas = stateChangeRepository
                .findByWorkspaceIdAndToVersionGreaterThanAndToVersionLessThanEqualOrderByToVersionAsc(
                        workspaceId, baseFull.getVersion(), targetVersion
                );

        long expectedNext = baseFull.getVersion() + 1;
        for (StateChange delta : deltas) {
            if (!delta.getToVersion().equals(expectedNext)) {
                throw new BadRequestException(
                        "Historical state chain broken at version " + expectedNext + " while reconstructing version " + targetVersion
                );
            }
            Object rawChanges = delta.getChangeData() != null ? delta.getChangeData().get("changes") : null;
            if (rawChanges instanceof List<?> changeList) {
                List<Map<String, Object>> typedChanges = new ArrayList<>();
                for (Object item : changeList) {
                    if (item instanceof Map<?, ?> m) {
                        Map<String, Object> entry = new LinkedHashMap<>();
                        m.forEach((k, v) -> entry.put(String.valueOf(k), v));
                        typedChanges.add(entry);
                    }
                }
                current = stateDiffEngine.applyDiff(current, typedChanges);
            }
            expectedNext++;
        }

        if (expectedNext - 1 != targetVersion) {
            throw new BadRequestException(
                    "Unable to reconstruct complete state up to version " + targetVersion
            );
        }

        return current;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> extractSummary(Map<String, Object> stateData) {
        Map<String, Object> summary = new LinkedHashMap<>();
        if (stateData == null) return summary;
        if (stateData.get("navigation") instanceof Map<?, ?> nav) {
            summary.put("currentRoute", nav.get("currentRoute"));
            summary.put("selectedRestaurantId", nav.get("selectedRestaurantId"));
            summary.put("activeCategory", nav.get("activeCategory"));
        }
        if (stateData.get("ordering") instanceof Map<?, ?> ord) {
            summary.put("currentStage", ord.get("currentStage"));
            if (ord.get("cartItemIds") instanceof List<?> ids) {
                summary.put("cartItemCount", ids.size());
            }
        }
        if (stateData.get("checkout") instanceof Map<?, ?> chk) {
            summary.put("checkoutStep", chk.get("step"));
            summary.put("selectedAddressId", chk.get("selectedAddressId"));
        }
        return summary;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> getOrCreateSubMap(Map<String, Object> root, String key) {
        Object val = root.get(key);
        if (val instanceof Map<?, ?> raw) {
            Map<String, Object> map = (Map<String, Object>) raw;
            return map;
        }
        Map<String, Object> created = new LinkedHashMap<>();
        root.put(key, created);
        return created;
    }

    private Long extractLong(Object val) {
        if (val instanceof Number n) {
            return n.longValue();
        }
        if (val instanceof String s && !s.isBlank()) {
            try {
                return Long.parseLong(s.trim());
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    private List<Long> extractLongList(Object val) {
        if (!(val instanceof List<?> rawList)) return Collections.emptyList();
        List<Long> result = new ArrayList<>();
        for (Object item : rawList) {
            Long parsed = extractLong(item);
            if (parsed != null) result.add(parsed);
        }
        return result;
    }
}
