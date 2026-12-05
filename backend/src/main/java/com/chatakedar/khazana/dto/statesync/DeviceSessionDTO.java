package com.chatakedar.khazana.dto.statesync;

import java.time.LocalDateTime;

public class DeviceSessionDTO {
    private String sessionId;
    private String deviceLabel;
    private String connectionStatus;
    private boolean websocketConnected;
    private String lastRoute;
    private Long lastKnownVersion;
    private LocalDateTime lastActivityAt;
    private LocalDateTime expiresAt;
    private boolean currentDevice;

    public DeviceSessionDTO() {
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

    public String getConnectionStatus() {
        return connectionStatus;
    }

    public void setConnectionStatus(String connectionStatus) {
        this.connectionStatus = connectionStatus;
    }

    public boolean isWebsocketConnected() {
        return websocketConnected;
    }

    public void setWebsocketConnected(boolean websocketConnected) {
        this.websocketConnected = websocketConnected;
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

    public LocalDateTime getLastActivityAt() {
        return lastActivityAt;
    }

    public void setLastActivityAt(LocalDateTime lastActivityAt) {
        this.lastActivityAt = lastActivityAt;
    }

    public LocalDateTime getExpiresAt() {
        return expiresAt;
    }

    public void setExpiresAt(LocalDateTime expiresAt) {
        this.expiresAt = expiresAt;
    }

    public boolean isCurrentDevice() {
        return currentDevice;
    }

    public void setCurrentDevice(boolean currentDevice) {
        this.currentDevice = currentDevice;
    }
}
