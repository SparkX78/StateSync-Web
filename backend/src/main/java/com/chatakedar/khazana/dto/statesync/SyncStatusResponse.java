package com.chatakedar.khazana.dto.statesync;

import java.time.LocalDateTime;
import java.util.List;

public class SyncStatusResponse {

    private Long workspaceId;
    private String workspaceKey;
    private Long serverVersion;
    private Long latestSnapshotId;
    private LocalDateTime lastSuccessfulSync;
    private LocalDateTime lastUpdatedAt;
    private String syncStatus; // SYNCED, PENDING_ACK, HAS_FAILURES, NEVER_SYNCED
    private long totalSnapshots;
    private long processedOperationsCount;
    private long acknowledgedOperationsCount;
    private long failedOperationsCount;
    private List<SyncOperationSummaryDTO> recentOperations;

    public Long getWorkspaceId() {
        return workspaceId;
    }

    public void setWorkspaceId(Long workspaceId) {
        this.workspaceId = workspaceId;
    }

    public String getWorkspaceKey() {
        return workspaceKey;
    }

    public void setWorkspaceKey(String workspaceKey) {
        this.workspaceKey = workspaceKey;
    }

    public Long getServerVersion() {
        return serverVersion;
    }

    public void setServerVersion(Long serverVersion) {
        this.serverVersion = serverVersion;
    }

    public Long getLatestSnapshotId() {
        return latestSnapshotId;
    }

    public void setLatestSnapshotId(Long latestSnapshotId) {
        this.latestSnapshotId = latestSnapshotId;
    }

    public LocalDateTime getLastSuccessfulSync() {
        return lastSuccessfulSync;
    }

    public void setLastSuccessfulSync(LocalDateTime lastSuccessfulSync) {
        this.lastSuccessfulSync = lastSuccessfulSync;
    }

    public LocalDateTime getLastUpdatedAt() {
        return lastUpdatedAt;
    }

    public void setLastUpdatedAt(LocalDateTime lastUpdatedAt) {
        this.lastUpdatedAt = lastUpdatedAt;
    }

    public String getSyncStatus() {
        return syncStatus;
    }

    public void setSyncStatus(String syncStatus) {
        this.syncStatus = syncStatus;
    }

    public long getTotalSnapshots() {
        return totalSnapshots;
    }

    public void setTotalSnapshots(long totalSnapshots) {
        this.totalSnapshots = totalSnapshots;
    }

    public long getProcessedOperationsCount() {
        return processedOperationsCount;
    }

    public void setProcessedOperationsCount(long processedOperationsCount) {
        this.processedOperationsCount = processedOperationsCount;
    }

    public long getAcknowledgedOperationsCount() {
        return acknowledgedOperationsCount;
    }

    public void setAcknowledgedOperationsCount(long acknowledgedOperationsCount) {
        this.acknowledgedOperationsCount = acknowledgedOperationsCount;
    }

    public long getFailedOperationsCount() {
        return failedOperationsCount;
    }

    public void setFailedOperationsCount(long failedOperationsCount) {
        this.failedOperationsCount = failedOperationsCount;
    }

    public List<SyncOperationSummaryDTO> getRecentOperations() {
        return recentOperations;
    }

    public void setRecentOperations(List<SyncOperationSummaryDTO> recentOperations) {
        this.recentOperations = recentOperations;
    }
}
