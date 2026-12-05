package com.chatakedar.khazana.dto.statesync;

import java.time.LocalDateTime;
import java.util.List;

public class HeartbeatResponse {
    private String sessionId;
    private Long workspaceId;
    private Long serverVersion;
    private long openConflictCount;
    private List<DeviceSessionDTO> activeDevices;
    private LocalDateTime serverTime;

    public String getSessionId() {
        return sessionId;
    }

    public void setSessionId(String sessionId) {
        this.sessionId = sessionId;
    }

    public Long getWorkspaceId() {
        return workspaceId;
    }

    public void setWorkspaceId(Long workspaceId) {
        this.workspaceId = workspaceId;
    }

    public Long getServerVersion() {
        return serverVersion;
    }

    public void setServerVersion(Long serverVersion) {
        this.serverVersion = serverVersion;
    }

    public long getOpenConflictCount() {
        return openConflictCount;
    }

    public void setOpenConflictCount(long openConflictCount) {
        this.openConflictCount = openConflictCount;
    }

    public List<DeviceSessionDTO> getActiveDevices() {
        return activeDevices;
    }

    public void setActiveDevices(List<DeviceSessionDTO> activeDevices) {
        this.activeDevices = activeDevices;
    }

    public LocalDateTime getServerTime() {
        return serverTime;
    }

    public void setServerTime(LocalDateTime serverTime) {
        this.serverTime = serverTime;
    }
}
