package com.chatakedar.khazana.dto.statesync;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import java.util.List;
import java.util.Map;

public class SyncPushRequest {

    private String workspaceKey;

    private Long lastKnownServerVersion;

    private String sessionId;

    private String deviceLabel;

    private Map<String, Object> localState;

    @NotEmpty(message = "operations list cannot be empty")
    @Valid
    private List<SyncOperationItemRequest> operations;

    public String getWorkspaceKey() {
        return workspaceKey;
    }

    public void setWorkspaceKey(String workspaceKey) {
        this.workspaceKey = workspaceKey;
    }

    public Long getLastKnownServerVersion() {
        return lastKnownServerVersion;
    }

    public void setLastKnownServerVersion(Long lastKnownServerVersion) {
        this.lastKnownServerVersion = lastKnownServerVersion;
    }

    public String getSessionId() {
        return sessionId;
    }

    public void setSessionId(String sessionId) {
        this.sessionId = sessionId;
    }

    public String getDeviceLabel() {
        return deviceLabel;
    }

    public void setDeviceLabel(String deviceLabel) {
        this.deviceLabel = deviceLabel;
    }

    public Map<String, Object> getLocalState() {
        return localState;
    }

    public void setLocalState(Map<String, Object> localState) {
        this.localState = localState;
    }

    public List<SyncOperationItemRequest> getOperations() {
        return operations;
    }

    public void setOperations(List<SyncOperationItemRequest> operations) {
        this.operations = operations;
    }
}
