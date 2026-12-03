package com.chatakedar.khazana.dto.statesync;

import java.time.LocalDateTime;
import java.util.List;

public class SyncAckResponse {

    private Long workspaceId;
    private Long serverVersion;
    private List<String> acknowledgedIds;
    private List<String> skippedIds;
    private LocalDateTime acknowledgedAt;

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

    public List<String> getAcknowledgedIds() {
        return acknowledgedIds;
    }

    public void setAcknowledgedIds(List<String> acknowledgedIds) {
        this.acknowledgedIds = acknowledgedIds;
    }

    public List<String> getSkippedIds() {
        return skippedIds;
    }

    public void setSkippedIds(List<String> skippedIds) {
        this.skippedIds = skippedIds;
    }

    public LocalDateTime getAcknowledgedAt() {
        return acknowledgedAt;
    }

    public void setAcknowledgedAt(LocalDateTime acknowledgedAt) {
        this.acknowledgedAt = acknowledgedAt;
    }
}
