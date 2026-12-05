package com.chatakedar.khazana.dto.statesync;

import jakarta.validation.constraints.NotBlank;

public class HeartbeatRequest {

    @NotBlank(message = "sessionId is required")
    private String sessionId;

    private String workspaceKey = "chatakedar-web";
    private String deviceLabel;
    private String lastRoute;
    private Long lastKnownVersion;
    private Boolean websocketConnected;

    public String getSessionId() {
        return sessionId;
    }

    public void setSessionId(String sessionId) {
        this.sessionId = sessionId;
    }

    public String getWorkspaceKey() {
        return workspaceKey;
    }

    public void setWorkspaceKey(String workspaceKey) {
        this.workspaceKey = workspaceKey;
    }

    public String getDeviceLabel() {
        return deviceLabel;
    }

    public void setDeviceLabel(String deviceLabel) {
        this.deviceLabel = deviceLabel;
    }

    public String getLastRoute() {
        return lastRoute;
    }

    public void setLastRoute(String lastRoute) {
        this.lastRoute = lastRoute;
    }

    public Long getLastKnownVersion() {
        return lastKnownVersion;
    }

    public void setLastKnownVersion(Long lastKnownVersion) {
        this.lastKnownVersion = lastKnownVersion;
    }

    public Boolean getWebsocketConnected() {
        return websocketConnected;
    }

    public void setWebsocketConnected(Boolean websocketConnected) {
        this.websocketConnected = websocketConnected;
    }
}
