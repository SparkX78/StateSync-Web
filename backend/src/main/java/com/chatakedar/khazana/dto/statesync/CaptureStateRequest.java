package com.chatakedar.khazana.dto.statesync;

import jakarta.validation.constraints.NotNull;
import java.util.Map;

public class CaptureStateRequest {

    private String workspaceKey = "chatakedar-web";

    private Long expectedVersion;

    private String captureReason = "AUTO_CAPTURE";

    private boolean forceCheckpoint = false;

    private String sessionId;

    private String deviceLabel;

    @NotNull(message = "stateData is required")
    private Map<String, Object> stateData;

    public CaptureStateRequest() {
    }

    public String getWorkspaceKey() {
        return workspaceKey;
    }

    public void setWorkspaceKey(String workspaceKey) {
        this.workspaceKey = workspaceKey;
    }

    public Long getExpectedVersion() {
        return expectedVersion;
    }

    public void setExpectedVersion(Long expectedVersion) {
        this.expectedVersion = expectedVersion;
    }

    public String getCaptureReason() {
        return captureReason;
    }

    public void setCaptureReason(String captureReason) {
        this.captureReason = captureReason;
    }

    public boolean isForceCheckpoint() {
        return forceCheckpoint;
    }

    public void setForceCheckpoint(boolean forceCheckpoint) {
        this.forceCheckpoint = forceCheckpoint;
    }

    public Map<String, Object> getStateData() {
        return stateData;
    }

    public void setStateData(Map<String, Object> stateData) {
        this.stateData = stateData;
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
}
