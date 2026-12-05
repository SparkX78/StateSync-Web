package com.chatakedar.khazana.dto.statesync;

import com.chatakedar.khazana.dto.CartDTO;
import java.time.LocalDateTime;
import java.util.List;

public class SyncPushResponse {

    private Long workspaceId;
    private String workspaceKey;
    private Long serverVersion;
    private String overallStatus; // SUCCESS, PARTIAL_SUCCESS, CONFLICT, FAILED
    private int processedCount;
    private int alreadyProcessedCount;
    private int failedCount;
    private int conflictCount;
    private LocalDateTime syncedAt;
    private List<SyncOperationResultDTO> results;
    private CartDTO liveCart;
    private WorkspaceConflictDTO conflict;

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

    public String getOverallStatus() {
        return overallStatus;
    }

    public void setOverallStatus(String overallStatus) {
        this.overallStatus = overallStatus;
    }

    public int getProcessedCount() {
        return processedCount;
    }

    public void setProcessedCount(int processedCount) {
        this.processedCount = processedCount;
    }

    public int getAlreadyProcessedCount() {
        return alreadyProcessedCount;
    }

    public void setAlreadyProcessedCount(int alreadyProcessedCount) {
        this.alreadyProcessedCount = alreadyProcessedCount;
    }

    public int getFailedCount() {
        return failedCount;
    }

    public void setFailedCount(int failedCount) {
        this.failedCount = failedCount;
    }

    public int getConflictCount() {
        return conflictCount;
    }

    public void setConflictCount(int conflictCount) {
        this.conflictCount = conflictCount;
    }

    public LocalDateTime getSyncedAt() {
        return syncedAt;
    }

    public void setSyncedAt(LocalDateTime syncedAt) {
        this.syncedAt = syncedAt;
    }

    public List<SyncOperationResultDTO> getResults() {
        return results;
    }

    public void setResults(List<SyncOperationResultDTO> results) {
        this.results = results;
    }

    public CartDTO getLiveCart() {
        return liveCart;
    }

    public void setLiveCart(CartDTO liveCart) {
        this.liveCart = liveCart;
    }

    public WorkspaceConflictDTO getConflict() {
        return conflict;
    }

    public void setConflict(WorkspaceConflictDTO conflict) {
        this.conflict = conflict;
    }
}
