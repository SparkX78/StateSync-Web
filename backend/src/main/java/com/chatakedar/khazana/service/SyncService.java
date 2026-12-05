package com.chatakedar.khazana.service;

import com.chatakedar.khazana.dto.AddToCartRequest;
import com.chatakedar.khazana.dto.AddressDTO;
import com.chatakedar.khazana.dto.CartDTO;
import com.chatakedar.khazana.dto.statesync.*;
import com.chatakedar.khazana.entity.SyncOperationRecord;
import com.chatakedar.khazana.entity.User;
import com.chatakedar.khazana.entity.WorkspaceState;
import com.chatakedar.khazana.enums.SyncOperationStatus;
import com.chatakedar.khazana.exception.BadRequestException;
import com.chatakedar.khazana.exception.ConflictException;
import com.chatakedar.khazana.exception.ResourceNotFoundException;
import com.chatakedar.khazana.repository.StateSnapshotRepository;
import com.chatakedar.khazana.repository.SyncOperationRepository;
import com.chatakedar.khazana.repository.UserRepository;
import com.chatakedar.khazana.repository.WorkspaceStateRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDateTime;
import java.util.*;

@Service
public class SyncService {

    private static final Set<String> FORBIDDEN_OFFLINE_OPS = Set.of(
            "CREATE_ORDER", "PLACE_ORDER", "EXECUTE_PAYMENT", "PAYMENT_EXECUTION", "COMPLETE_ORDER"
    );

    private final WorkspaceStateRepository workspaceStateRepository;
    private final StateSnapshotRepository stateSnapshotRepository;
    private final SyncOperationRepository syncOperationRepository;
    private final UserRepository userRepository;
    private final CartService cartService;
    private final AddressService addressService;
    private final StateSyncService stateSyncService;
    private final StateDiffEngine stateDiffEngine;
    private final TransactionTemplate requiresNewTxTemplate;

    @Value("${statesync.default-workspace-key:chatakedar-web}")
    private String defaultWorkspaceKey = "chatakedar-web";

    private ConflictDetectionService conflictDetectionService;
    private SyncEventPublisher syncEventPublisher;

    @Autowired(required = false)
    public void setConflictDetectionService(ConflictDetectionService conflictDetectionService) {
        this.conflictDetectionService = conflictDetectionService;
    }

    @Autowired(required = false)
    public void setSyncEventPublisher(SyncEventPublisher syncEventPublisher) {
        this.syncEventPublisher = syncEventPublisher;
    }

    @Autowired
    public SyncService(WorkspaceStateRepository workspaceStateRepository,
                       StateSnapshotRepository stateSnapshotRepository,
                       SyncOperationRepository syncOperationRepository,
                       UserRepository userRepository,
                       CartService cartService,
                       AddressService addressService,
                       StateSyncService stateSyncService,
                       StateDiffEngine stateDiffEngine,
                       PlatformTransactionManager transactionManager) {
        this.workspaceStateRepository = workspaceStateRepository;
        this.stateSnapshotRepository = stateSnapshotRepository;
        this.syncOperationRepository = syncOperationRepository;
        this.userRepository = userRepository;
        this.cartService = cartService;
        this.addressService = addressService;
        this.stateSyncService = stateSyncService;
        this.stateDiffEngine = stateDiffEngine;
        if (transactionManager != null) {
            this.requiresNewTxTemplate = new TransactionTemplate(transactionManager);
            this.requiresNewTxTemplate.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        } else {
            this.requiresNewTxTemplate = null;
        }
    }

    // Package-private constructor for unit testing without Spring TransactionManager
    SyncService(WorkspaceStateRepository workspaceStateRepository,
                StateSnapshotRepository stateSnapshotRepository,
                SyncOperationRepository syncOperationRepository,
                UserRepository userRepository,
                CartService cartService,
                AddressService addressService,
                StateSyncService stateSyncService,
                StateDiffEngine stateDiffEngine) {
        this(workspaceStateRepository, stateSnapshotRepository, syncOperationRepository,
                userRepository, cartService, addressService, stateSyncService, stateDiffEngine, null);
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

    private WorkspaceState getOrCreateWorkspace(User user, String workspaceKey) {
        return workspaceStateRepository.findByUserIdAndWorkspaceKey(user.getId(), workspaceKey)
                .orElseGet(() -> workspaceStateRepository.save(new WorkspaceState(user, workspaceKey)));
    }

    public SyncPushResponse pushOperations(String email, SyncPushRequest request) {
        User user = getAuthenticatedUser(email);
        String workspaceKey = resolveWorkspaceKey(request.getWorkspaceKey());
        WorkspaceState workspace = getOrCreateWorkspace(user, workspaceKey);
        long initialServerVersion = workspace.getCurrentVersion();

        List<SyncOperationResultDTO> results = new ArrayList<>();
        int processedCount = 0;
        int alreadyProcessedCount = 0;
        int failedCount = 0;
        int conflictCount = 0;

        boolean batchServerVersionConflict = request.getLastKnownServerVersion() != null
                && !request.getLastKnownServerVersion().equals(initialServerVersion);

        for (SyncOperationItemRequest opReq : request.getOperations()) {
            String opId = opReq.getOperationId().trim();
            String opType = opReq.getOperationType().trim().toUpperCase(Locale.ROOT);

            // 1. Idempotency & ownership check
            Optional<SyncOperationRecord> existingOpt = syncOperationRepository.findByOperationId(opId);
            if (existingOpt.isPresent()) {
                SyncOperationRecord existing = existingOpt.get();
                if (!existing.getUser().getId().equals(user.getId())) {
                    failedCount++;
                    results.add(new SyncOperationResultDTO(
                            opId, opType, "FAILED", false, null,
                            "Operation ID belongs to a different user"
                    ));
                    continue;
                }
                if (existing.getStatus() == SyncOperationStatus.PROCESSED
                        || existing.getStatus() == SyncOperationStatus.ACKNOWLEDGED) {
                    alreadyProcessedCount++;
                    results.add(new SyncOperationResultDTO(
                            opId, opType, "ALREADY_PROCESSED", true,
                            existing.getResultingVersion(), null
                    ));
                    continue;
                }
            }

            // 2. Order safety rule: never process order placement or payment execution from offline sync
            if (FORBIDDEN_OFFLINE_OPS.contains(opType)) {
                String msg = "Offline order creation or payment execution is not allowed; place orders online with server validation.";
                saveOutcomeRecord(user, workspace, opId, opType, opReq, SyncOperationStatus.FAILED, null, msg);
                failedCount++;
                results.add(new SyncOperationResultDTO(opId, opType, "FAILED", false, null, msg));
                continue;
            }

            // 3. Stale version validation
            if (batchServerVersionConflict) {
                String msg = "Stale workspace version: client lastKnownServerVersion="
                        + request.getLastKnownServerVersion() + ", serverVersion=" + initialServerVersion;
                saveOutcomeRecord(user, workspace, opId, opType, opReq, SyncOperationStatus.CONFLICT, initialServerVersion, msg);
                conflictCount++;
                results.add(new SyncOperationResultDTO(opId, opType, "CONFLICT", false, initialServerVersion, msg));
                continue;
            }

            if (request.getLastKnownServerVersion() == null
                    && opReq.getBaseVersion() != null
                    && opReq.getBaseVersion() < initialServerVersion) {
                String msg = "Stale operation baseVersion=" + opReq.getBaseVersion()
                        + ", serverVersion=" + initialServerVersion;
                saveOutcomeRecord(user, workspace, opId, opType, opReq, SyncOperationStatus.CONFLICT, initialServerVersion, msg);
                conflictCount++;
                results.add(new SyncOperationResultDTO(opId, opType, "CONFLICT", false, initialServerVersion, msg));
                continue;
            }

            // 4. Execute single operation in its own isolated transaction for partial-success safety
            SyncOperationResultDTO opResult = executeSingleOperationIsolated(user, workspace, workspaceKey, opReq, opId, opType);
            results.add(opResult);
            switch (opResult.getStatus()) {
                case "PROCESSED" -> processedCount++;
                case "ALREADY_PROCESSED" -> alreadyProcessedCount++;
                case "CONFLICT" -> conflictCount++;
                default -> failedCount++;
            }
        }

        // Refresh workspace after operations
        WorkspaceState refreshedWorkspace = workspaceStateRepository.findById(workspace.getId()).orElse(workspace);
        LocalDateTime now = LocalDateTime.now();
        if (processedCount > 0 || alreadyProcessedCount > 0) {
            refreshedWorkspace.setLastSyncedAt(now);
            refreshedWorkspace.setLastSyncStatus(failedCount == 0 && conflictCount == 0 ? "SYNCED" : "PARTIAL_SUCCESS");
            workspaceStateRepository.save(refreshedWorkspace);
        } else if (failedCount > 0 || conflictCount > 0) {
            refreshedWorkspace.setLastSyncStatus("FAILED");
            workspaceStateRepository.save(refreshedWorkspace);
        }

        String overallStatus;
        if (failedCount == 0 && conflictCount == 0) {
            overallStatus = "SUCCESS";
        } else if (processedCount > 0 || alreadyProcessedCount > 0) {
            overallStatus = "PARTIAL_SUCCESS";
        } else if (conflictCount > 0 && failedCount == 0) {
            overallStatus = "CONFLICT";
        } else {
            overallStatus = "FAILED";
        }

        SyncPushResponse response = new SyncPushResponse();
        response.setWorkspaceId(refreshedWorkspace.getId());
        response.setWorkspaceKey(workspaceKey);
        response.setServerVersion(refreshedWorkspace.getCurrentVersion());
        response.setOverallStatus(overallStatus);
        response.setProcessedCount(processedCount);
        response.setAlreadyProcessedCount(alreadyProcessedCount);
        response.setFailedCount(failedCount);
        response.setConflictCount(conflictCount);
        response.setSyncedAt(now);
        response.setResults(results);
        CartDTO liveCart = cartService.getCartForUser(user.getEmail());
        response.setLiveCart(liveCart);

        if (conflictCount > 0 && conflictDetectionService != null) {
            Map<String, Object> localSnapshot = request.getLocalState();
            if (localSnapshot == null) {
                Map<String, Object> baseForSynth = Collections.emptyMap();
                if (request.getLastKnownServerVersion() != null && request.getLastKnownServerVersion() > 0) {
                    try {
                        baseForSynth = stateSyncService.reconstructStateAtVersion(
                                refreshedWorkspace.getId(), request.getLastKnownServerVersion()
                        );
                    } catch (Exception ignored) {
                        baseForSynth = Collections.emptyMap();
                    }
                }
                if (baseForSynth.isEmpty() && refreshedWorkspace.getCurrentVersion() > 0) {
                    baseForSynth = stateSyncService.reconstructStateAtVersion(
                            refreshedWorkspace.getId(), refreshedWorkspace.getCurrentVersion()
                    );
                }
                localSnapshot = extractLocalStateFromOps(request.getOperations(), baseForSynth);
            }
            if (localSnapshot != null && !localSnapshot.isEmpty()) {
                WorkspaceConflictDTO conflictDTO = conflictDetectionService.createConflictFromExternalPayload(
                        user.getEmail(),
                        workspaceKey,
                        request.getLastKnownServerVersion(),
                        localSnapshot,
                        request.getSessionId(),
                        request.getDeviceLabel()
                );
                response.setConflict(conflictDTO);
            }
        } else if (processedCount > 0 && syncEventPublisher != null && refreshedWorkspace.getCurrentVersion() > 0) {
            try {
                Map<String, Object> latestState = stateSyncService.reconstructStateAtVersion(
                        refreshedWorkspace.getId(), refreshedWorkspace.getCurrentVersion()
                );
                syncEventPublisher.publishWorkspaceUpdated(
                        user,
                        refreshedWorkspace,
                        latestState,
                        liveCart,
                        request.getSessionId(),
                        request.getDeviceLabel(),
                        "OFFLINE_OPS_SYNCHRONIZED"
                );
            } catch (Exception ignored) {
                // Non-fatal if snapshot was not yet created
            }
        }

        return response;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> extractLocalStateFromOps(List<SyncOperationItemRequest> ops, Map<String, Object> fallbackBase) {
        if (ops == null) return fallbackBase;
        for (int i = ops.size() - 1; i >= 0; i--) {
            SyncOperationItemRequest op = ops.get(i);
            if (op.getOperationPayload() != null && op.getOperationPayload().get("stateData") instanceof Map<?, ?> raw) {
                return stateDiffEngine.sanitizeAndCopy((Map<String, Object>) raw);
            }
        }
        Map<String, Object> synthesized = stateDiffEngine.sanitizeAndCopy(fallbackBase);
        Map<String, Object> ord = synthesized.get("ordering") instanceof Map<?, ?> rawOrd
                ? (Map<String, Object>) rawOrd
                : new LinkedHashMap<>();
        synthesized.put("ordering", ord);
        Map<String, Object> qtyMap = ord.get("itemQuantities") instanceof Map<?, ?> rawQty
                ? new LinkedHashMap<>((Map<String, Object>) rawQty)
                : new LinkedHashMap<>();
        ord.put("itemQuantities", qtyMap);

        for (SyncOperationItemRequest op : ops) {
            String type = op.getOperationType() != null ? op.getOperationType().toUpperCase(Locale.ROOT) : "";
            Map<String, Object> payload = op.getOperationPayload() != null ? op.getOperationPayload() : Collections.emptyMap();
            Long menuItemId = extractLong(payload.get("menuItemId"));
            Integer qty = extractInt(payload.get("quantity"));
            switch (type) {
                case "ADD_CART_ITEM" -> {
                    if (menuItemId != null && qty != null && qty > 0) {
                        int existing = extractInt(qtyMap.get(String.valueOf(menuItemId))) != null
                                ? extractInt(qtyMap.get(String.valueOf(menuItemId))) : 0;
                        qtyMap.put(String.valueOf(menuItemId), existing + qty);
                    }
                }
                case "UPDATE_CART_ITEM" -> {
                    if (menuItemId != null && qty != null) {
                        if (qty <= 0) qtyMap.remove(String.valueOf(menuItemId));
                        else qtyMap.put(String.valueOf(menuItemId), qty);
                    }
                }
                case "REMOVE_CART_ITEM" -> {
                    if (menuItemId != null) qtyMap.remove(String.valueOf(menuItemId));
                }
                case "CLEAR_CART" -> qtyMap.clear();
                default -> { }
            }
        }
        return synthesized;
    }

    private SyncOperationResultDTO executeSingleOperationIsolated(
            User user,
            WorkspaceState workspace,
            String workspaceKey,
            SyncOperationItemRequest opReq,
            String opId,
            String opType) {
        try {
            if (requiresNewTxTemplate != null) {
                return requiresNewTxTemplate.execute(status -> {
                    try {
                        return applyOperationAndRecord(user, workspace, workspaceKey, opReq, opId, opType);
                    } catch (RuntimeException ex) {
                        status.setRollbackOnly();
                        throw ex;
                    }
                });
            }
            return applyOperationAndRecord(user, workspace, workspaceKey, opReq, opId, opType);
        } catch (ConflictException ex) {
            Long currentVer = ex.getCurrentVersion() != null ? ex.getCurrentVersion() : workspace.getCurrentVersion();
            saveOutcomeRecord(user, workspace, opId, opType, opReq, SyncOperationStatus.CONFLICT, currentVer, ex.getMessage());
            return new SyncOperationResultDTO(opId, opType, "CONFLICT", false, currentVer, ex.getMessage());
        } catch (RuntimeException ex) {
            String msg = ex.getMessage() != null ? ex.getMessage() : "Operation failed during sync";
            saveOutcomeRecord(user, workspace, opId, opType, opReq, SyncOperationStatus.FAILED, null, msg);
            return new SyncOperationResultDTO(opId, opType, "FAILED", false, null, msg);
        }
    }

    private SyncOperationResultDTO applyOperationAndRecord(
            User user,
            WorkspaceState workspace,
            String workspaceKey,
            SyncOperationItemRequest opReq,
            String opId,
            String opType) {
        Map<String, Object> payload = opReq.getOperationPayload() != null
                ? stateDiffEngine.sanitizeAndCopy(opReq.getOperationPayload())
                : Collections.emptyMap();

        WorkspaceState latestWs = workspaceStateRepository.findById(workspace.getId()).orElse(workspace);
        Long resultingVersion = latestWs.getCurrentVersion();

        switch (opType) {
            case "ADD_CART_ITEM" -> {
                Long menuItemId = extractLong(payload.get("menuItemId"));
                Integer qty = extractInt(payload.get("quantity"));
                boolean replaceIfConflict = Boolean.TRUE.equals(payload.get("replaceIfConflict"));
                if (menuItemId == null || qty == null || qty < 1) {
                    throw new BadRequestException("ADD_CART_ITEM requires valid menuItemId and quantity >= 1");
                }
                AddToCartRequest addReq = new AddToCartRequest();
                addReq.setMenuItemId(menuItemId);
                addReq.setQuantity(qty);
                cartService.addItemToCart(user.getEmail(), addReq, replaceIfConflict);
            }
            case "UPDATE_CART_ITEM" -> {
                Long cartItemId = extractLong(payload.get("cartItemId"));
                Long menuItemId = extractLong(payload.get("menuItemId"));
                Integer qty = extractInt(payload.get("quantity"));
                if ((cartItemId == null && menuItemId == null) || qty == null) {
                    throw new BadRequestException("UPDATE_CART_ITEM requires menuItemId or cartItemId and quantity");
                }
                cartService.updateItemQuantityForSync(user.getEmail(), cartItemId, menuItemId, qty);
            }
            case "REMOVE_CART_ITEM" -> {
                Long cartItemId = extractLong(payload.get("cartItemId"));
                Long menuItemId = extractLong(payload.get("menuItemId"));
                if (cartItemId == null && menuItemId == null) {
                    throw new BadRequestException("REMOVE_CART_ITEM requires menuItemId or cartItemId");
                }
                cartService.removeItemForSync(user.getEmail(), cartItemId, menuItemId);
            }
            case "CLEAR_CART" -> cartService.clearCart(user.getEmail());
            case "UPDATE_WORKSPACE_STATE", "UPDATE_CHECKOUT_CONTEXT" -> {
                Map<String, Object> stateData = extractMap(payload.get("stateData"));
                if (stateData == null || stateData.isEmpty()) {
                    throw new BadRequestException(opType + " requires stateData payload");
                }
                // Enforce order safety: offline sync may never mark checkout as completed
                if (stateData.get("checkout") instanceof Map<?, ?> chkRaw) {
                    @SuppressWarnings("unchecked")
                    Map<String, Object> chk = (Map<String, Object>) chkRaw;
                    chk.put("completed", false);
                }
                CaptureStateRequest captureReq = new CaptureStateRequest();
                captureReq.setWorkspaceKey(workspaceKey);
                captureReq.setExpectedVersion(latestWs.getCurrentVersion());
                captureReq.setCaptureReason(
                        payload.get("captureReason") != null
                                ? String.valueOf(payload.get("captureReason"))
                                : "OFFLINE_SYNC_" + opType
                );
                captureReq.setStateData(stateData);
                CaptureStateResponse capRes = stateSyncService.captureState(user.getEmail(), captureReq);
                resultingVersion = capRes.getVersion();
            }
            default -> throw new BadRequestException("Unsupported sync operationType: " + opType);
        }

        SyncOperationRecord record = syncOperationRepository.findByOperationId(opId).orElseGet(SyncOperationRecord::new);
        record.setOperationId(opId);
        record.setUser(user);
        record.setWorkspace(latestWs);
        record.setOperationType(opType);
        record.setOperationPayload(payload);
        record.setBaseVersion(opReq.getBaseVersion() != null ? opReq.getBaseVersion() : latestWs.getCurrentVersion());
        record.setResultingVersion(resultingVersion);
        record.setStatus(SyncOperationStatus.PROCESSED);
        record.setErrorMessage(null);
        record.setProcessedAt(LocalDateTime.now());
        syncOperationRepository.save(record);

        return new SyncOperationResultDTO(opId, opType, "PROCESSED", false, resultingVersion, null);
    }

    private void saveOutcomeRecord(
            User user,
            WorkspaceState workspace,
            String opId,
            String opType,
            SyncOperationItemRequest opReq,
            SyncOperationStatus status,
            Long resultingVersion,
            String errorMessage) {
        Runnable task = () -> {
            SyncOperationRecord record = syncOperationRepository.findByOperationId(opId).orElseGet(SyncOperationRecord::new);
            record.setOperationId(opId);
            record.setUser(user);
            record.setWorkspace(workspace);
            record.setOperationType(opType);
            Map<String, Object> payload = opReq.getOperationPayload() != null
                    ? stateDiffEngine.sanitizeAndCopy(opReq.getOperationPayload())
                    : Collections.emptyMap();
            record.setOperationPayload(payload);
            record.setBaseVersion(opReq.getBaseVersion() != null ? opReq.getBaseVersion() : workspace.getCurrentVersion());
            record.setResultingVersion(resultingVersion);
            record.setStatus(status);
            record.setErrorMessage(errorMessage != null && errorMessage.length() > 490
                    ? errorMessage.substring(0, 490)
                    : errorMessage);
            record.setProcessedAt(LocalDateTime.now());
            syncOperationRepository.save(record);
        };

        if (requiresNewTxTemplate != null) {
            requiresNewTxTemplate.executeWithoutResult(s -> task.run());
        } else {
            task.run();
        }
    }

    @Transactional(readOnly = true)
    public SyncPullResponse pullChanges(String email, String workspaceKeyParam, Long sinceVersion) {
        User user = getAuthenticatedUser(email);
        String workspaceKey = resolveWorkspaceKey(workspaceKeyParam);
        LatestStateResponse latest = stateSyncService.getLatestState(user.getEmail(), workspaceKey);
        CartDTO liveCart = cartService.getCartForUser(user.getEmail());
        List<AddressDTO> addresses = addressService.getUserAddresses(user.getEmail());

        Optional<WorkspaceState> wsOpt = workspaceStateRepository.findByUserIdAndWorkspaceKey(user.getId(), workspaceKey);
        long serverVersion = latest.getCurrentVersion() != null ? latest.getCurrentVersion() : 0L;
        long knownVersion = sinceVersion != null ? sinceVersion : 0L;

        SyncPullResponse response = new SyncPullResponse();
        response.setWorkspaceId(latest.getWorkspaceId());
        response.setWorkspaceKey(workspaceKey);
        response.setServerVersion(serverVersion);
        response.setHasState(latest.isHasState());
        response.setHasChanges(serverVersion > knownVersion);
        response.setLatestSnapshotId(latest.getLatestSnapshotId());
        response.setLastUpdatedAt(latest.getLastUpdatedAt());
        response.setLastSyncedAt(wsOpt.map(WorkspaceState::getLastSyncedAt).orElse(null));
        response.setStateData(latest.getStateData());
        response.setLiveCart(liveCart);
        response.setAddresses(addresses);
        return response;
    }

    @Transactional(readOnly = true)
    public SyncStatusResponse getSyncStatus(String email, String workspaceKeyParam) {
        User user = getAuthenticatedUser(email);
        String workspaceKey = resolveWorkspaceKey(workspaceKeyParam);

        Optional<WorkspaceState> wsOpt = workspaceStateRepository.findByUserIdAndWorkspaceKey(user.getId(), workspaceKey);
        SyncStatusResponse response = new SyncStatusResponse();
        response.setWorkspaceKey(workspaceKey);

        if (wsOpt.isEmpty()) {
            response.setServerVersion(0L);
            response.setSyncStatus("NEVER_SYNCED");
            response.setTotalSnapshots(0L);
            response.setProcessedOperationsCount(0L);
            response.setAcknowledgedOperationsCount(0L);
            response.setFailedOperationsCount(0L);
            response.setRecentOperations(Collections.emptyList());
            return response;
        }

        WorkspaceState ws = wsOpt.get();
        long totalSnapshots = stateSnapshotRepository.countByWorkspaceId(ws.getId());
        long processedCount = syncOperationRepository.countByWorkspaceIdAndStatus(ws.getId(), SyncOperationStatus.PROCESSED);
        long ackCount = syncOperationRepository.countByWorkspaceIdAndStatus(ws.getId(), SyncOperationStatus.ACKNOWLEDGED);
        long failedCount = syncOperationRepository.countByWorkspaceIdAndStatus(ws.getId(), SyncOperationStatus.FAILED)
                + syncOperationRepository.countByWorkspaceIdAndStatus(ws.getId(), SyncOperationStatus.CONFLICT);

        String status;
        if (failedCount > 0) {
            status = "HAS_FAILURES";
        } else if (processedCount > 0) {
            status = "PENDING_ACK";
        } else if (ws.getLastSyncedAt() != null || ws.getCurrentVersion() > 0) {
            status = "SYNCED";
        } else {
            status = "NEVER_SYNCED";
        }

        List<SyncOperationRecord> recent = syncOperationRepository.findByWorkspaceIdOrderByCreatedAtDesc(
                ws.getId(), PageRequest.of(0, 15)
        );
        List<SyncOperationSummaryDTO> recentDTOs = recent.stream().map(op -> {
            SyncOperationSummaryDTO dto = new SyncOperationSummaryDTO();
            dto.setOperationId(op.getOperationId());
            dto.setOperationType(op.getOperationType());
            dto.setStatus(op.getStatus().name());
            dto.setBaseVersion(op.getBaseVersion());
            dto.setResultingVersion(op.getResultingVersion());
            dto.setErrorMessage(op.getErrorMessage());
            dto.setCreatedAt(op.getCreatedAt());
            dto.setProcessedAt(op.getProcessedAt());
            dto.setAcknowledgedAt(op.getAcknowledgedAt());
            return dto;
        }).toList();

        response.setWorkspaceId(ws.getId());
        response.setServerVersion(ws.getCurrentVersion());
        response.setLatestSnapshotId(ws.getLatestSnapshotId());
        response.setLastSuccessfulSync(ws.getLastSyncedAt());
        response.setLastUpdatedAt(ws.getUpdatedAt());
        response.setSyncStatus(status);
        response.setTotalSnapshots(totalSnapshots);
        response.setProcessedOperationsCount(processedCount);
        response.setAcknowledgedOperationsCount(ackCount);
        response.setFailedOperationsCount(failedCount);
        response.setRecentOperations(recentDTOs);
        return response;
    }

    @Transactional
    public SyncAckResponse acknowledgeOperations(String email, SyncAckRequest request) {
        User user = getAuthenticatedUser(email);
        String workspaceKey = resolveWorkspaceKey(request.getWorkspaceKey());
        WorkspaceState workspace = getOrCreateWorkspace(user, workspaceKey);

        LocalDateTime now = LocalDateTime.now();
        List<String> acknowledgedIds = new ArrayList<>();
        List<String> skippedIds = new ArrayList<>();

        for (String opId : request.getOperationIds()) {
            if (opId == null || opId.isBlank()) continue;
            Optional<SyncOperationRecord> opOpt = syncOperationRepository.findByOperationId(opId.trim());
            if (opOpt.isEmpty()) {
                skippedIds.add(opId);
                continue;
            }
            SyncOperationRecord record = opOpt.get();
            if (!record.getUser().getId().equals(user.getId())) {
                skippedIds.add(opId);
                continue;
            }
            if (record.getStatus() == SyncOperationStatus.PROCESSED) {
                record.setStatus(SyncOperationStatus.ACKNOWLEDGED);
                record.setAcknowledgedAt(now);
                syncOperationRepository.save(record);
                acknowledgedIds.add(record.getOperationId());
            } else if (record.getStatus() == SyncOperationStatus.ACKNOWLEDGED) {
                acknowledgedIds.add(record.getOperationId());
            } else {
                skippedIds.add(record.getOperationId());
            }
        }

        if (!acknowledgedIds.isEmpty()) {
            workspace.setLastSyncedAt(now);
            workspace.setLastSyncStatus("SYNCED");
            workspaceStateRepository.save(workspace);
        }

        SyncAckResponse response = new SyncAckResponse();
        response.setWorkspaceId(workspace.getId());
        response.setServerVersion(workspace.getCurrentVersion());
        response.setAcknowledgedIds(acknowledgedIds);
        response.setSkippedIds(skippedIds);
        response.setAcknowledgedAt(now);
        return response;
    }

    private Long extractLong(Object val) {
        if (val instanceof Number n) return n.longValue();
        if (val instanceof String s && !s.isBlank()) {
            try {
                return Long.parseLong(s.trim());
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    private Integer extractInt(Object val) {
        if (val instanceof Number n) return n.intValue();
        if (val instanceof String s && !s.isBlank()) {
            try {
                return Integer.parseInt(s.trim());
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> extractMap(Object val) {
        if (val instanceof Map<?, ?> raw) {
            Map<String, Object> copy = new LinkedHashMap<>();
            raw.forEach((k, v) -> copy.put(String.valueOf(k), v));
            return copy;
        }
        return null;
    }
}
