package com.chatakedar.khazana.controller;

import com.chatakedar.khazana.dto.statesync.CaptureStateRequest;
import com.chatakedar.khazana.dto.statesync.WsStateUpdateRequest;
import com.chatakedar.khazana.exception.ConflictException;
import com.chatakedar.khazana.service.ConflictDetectionService;
import com.chatakedar.khazana.service.StateSyncService;
import com.chatakedar.khazana.service.SyncEventPublisher;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.stereotype.Controller;

import java.security.Principal;
import java.util.Map;

@Controller
public class WebSocketSyncController {

    private final StateSyncService stateSyncService;
    private final ConflictDetectionService conflictDetectionService;
    private final SyncEventPublisher syncEventPublisher;

    public WebSocketSyncController(StateSyncService stateSyncService,
                                   ConflictDetectionService conflictDetectionService,
                                   SyncEventPublisher syncEventPublisher) {
        this.stateSyncService = stateSyncService;
        this.conflictDetectionService = conflictDetectionService;
        this.syncEventPublisher = syncEventPublisher;
    }

    @MessageMapping("/state/update")
    public void handleStateUpdate(@Payload WsStateUpdateRequest payload,
                                  Principal principal,
                                  SimpMessageHeaderAccessor headerAccessor) {
        if (principal == null || principal.getName() == null) {
            return;
        }
        String email = principal.getName();

        if (payload == null || payload.getStateData() == null || payload.getStateData().isEmpty()) {
            syncEventPublisher.publishUserError(email, null, "WebSocket state update rejected: stateData is required");
            return;
        }

        // Order safety: never execute orders or mark checkout completed via WebSocket sync
        if (payload.getStateData().get("checkout") instanceof Map<?, ?> rawChk) {
            @SuppressWarnings("unchecked")
            Map<String, Object> chk = (Map<String, Object>) rawChk;
            chk.put("completed", false);
        }

        String sessionId = payload.getSessionId();
        if ((sessionId == null || sessionId.isBlank()) && headerAccessor != null && headerAccessor.getSessionAttributes() != null) {
            Object attr = headerAccessor.getSessionAttributes().get("deviceSessionId");
            if (attr != null) sessionId = String.valueOf(attr);
        }

        CaptureStateRequest captureReq = new CaptureStateRequest();
        captureReq.setWorkspaceKey(payload.getWorkspaceKey() != null ? payload.getWorkspaceKey() : "chatakedar-web");
        captureReq.setExpectedVersion(payload.getExpectedVersion());
        captureReq.setCaptureReason(payload.getCaptureReason() != null ? payload.getCaptureReason() : "WS_STATE_UPDATE");
        captureReq.setForceCheckpoint(payload.isForceCheckpoint());
        captureReq.setSessionId(sessionId);
        captureReq.setDeviceLabel(payload.getDeviceLabel());
        captureReq.setStateData(payload.getStateData());

        try {
            stateSyncService.captureState(email, captureReq);
        } catch (ConflictException ex) {
            conflictDetectionService.evaluateStaleCapture(email, captureReq);
        } catch (Exception ex) {
            syncEventPublisher.publishUserError(email, null, "WebSocket sync error: " + ex.getMessage());
        }
    }
}
