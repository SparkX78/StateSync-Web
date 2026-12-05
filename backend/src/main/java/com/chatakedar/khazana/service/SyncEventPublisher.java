package com.chatakedar.khazana.service;

import com.chatakedar.khazana.dto.CartDTO;
import com.chatakedar.khazana.dto.statesync.SyncEventMessage;
import com.chatakedar.khazana.dto.statesync.WorkspaceConflictDTO;
import com.chatakedar.khazana.entity.User;
import com.chatakedar.khazana.entity.WorkspaceState;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.Map;

@Service
public class SyncEventPublisher {

    private final SimpMessagingTemplate messagingTemplate;
    private final StateDiffEngine stateDiffEngine;

    public SyncEventPublisher(SimpMessagingTemplate messagingTemplate,
                              StateDiffEngine stateDiffEngine) {
        this.messagingTemplate = messagingTemplate;
        this.stateDiffEngine = stateDiffEngine;
    }

    public void publishWorkspaceUpdated(User user,
                                        WorkspaceState workspace,
                                        Map<String, Object> stateData,
                                        CartDTO liveCart,
                                        String sourceSessionId,
                                        String sourceDeviceLabel,
                                        String captureReason) {
        if (user == null || workspace == null) return;

        SyncEventMessage msg = new SyncEventMessage();
        msg.setEventType("WORKSPACE_UPDATED");
        msg.setWorkspaceId(workspace.getId());
        msg.setWorkspaceKey(workspace.getWorkspaceKey());
        msg.setVersion(workspace.getCurrentVersion());
        msg.setSourceSessionId(sourceSessionId);
        msg.setSourceDeviceLabel(sourceDeviceLabel);
        msg.setCaptureReason(captureReason);
        msg.setStateData(stateDiffEngine.sanitizeAndCopy(stateData));
        msg.setLiveCart(liveCart);
        msg.setTimestamp(LocalDateTime.now());

        messagingTemplate.convertAndSend("/topic/workspace/" + workspace.getId(), msg);
    }

    public void publishConflictDetected(User user,
                                        WorkspaceState workspace,
                                        WorkspaceConflictDTO conflict,
                                        String targetMessage) {
        if (user == null || workspace == null) return;

        SyncEventMessage msg = new SyncEventMessage();
        msg.setEventType("CONFLICT_DETECTED");
        msg.setWorkspaceId(workspace.getId());
        msg.setWorkspaceKey(workspace.getWorkspaceKey());
        msg.setVersion(workspace.getCurrentVersion());
        msg.setSourceSessionId(conflict != null ? conflict.getSourceSessionId() : null);
        msg.setSourceDeviceLabel(conflict != null ? conflict.getSourceDeviceLabel() : null);
        msg.setConflict(conflict);
        msg.setMessage(targetMessage != null ? targetMessage : "Synchronization conflict detected");
        msg.setTimestamp(LocalDateTime.now());

        messagingTemplate.convertAndSendToUser(user.getEmail(), "/queue/sync", msg);
    }

    public void publishConflictResolved(User user,
                                        WorkspaceState workspace,
                                        Map<String, Object> resolvedState,
                                        CartDTO liveCart,
                                        WorkspaceConflictDTO conflict,
                                        String sourceSessionId) {
        if (user == null || workspace == null) return;

        SyncEventMessage msg = new SyncEventMessage();
        msg.setEventType("CONFLICT_RESOLVED");
        msg.setWorkspaceId(workspace.getId());
        msg.setWorkspaceKey(workspace.getWorkspaceKey());
        msg.setVersion(workspace.getCurrentVersion());
        msg.setSourceSessionId(sourceSessionId);
        msg.setCaptureReason("CONFLICT_RESOLVED_" + (conflict != null ? conflict.getResolutionStrategy() : ""));
        msg.setStateData(stateDiffEngine.sanitizeAndCopy(resolvedState));
        msg.setLiveCart(liveCart);
        msg.setConflict(conflict);
        msg.setMessage("Conflict resolved — workspace converged to v" + workspace.getCurrentVersion());
        msg.setTimestamp(LocalDateTime.now());

        messagingTemplate.convertAndSend("/topic/workspace/" + workspace.getId(), msg);
        messagingTemplate.convertAndSendToUser(user.getEmail(), "/queue/sync", msg);
    }

    public void publishUserError(String userEmail, Long workspaceId, String errorMsg) {
        if (userEmail == null) return;

        SyncEventMessage msg = new SyncEventMessage();
        msg.setEventType("ERROR");
        msg.setWorkspaceId(workspaceId);
        msg.setMessage(errorMsg);
        msg.setTimestamp(LocalDateTime.now());

        messagingTemplate.convertAndSendToUser(userEmail, "/queue/sync", msg);
    }
}
