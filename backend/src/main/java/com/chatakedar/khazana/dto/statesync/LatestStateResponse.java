package com.chatakedar.khazana.dto.statesync;

import com.chatakedar.khazana.enums.SnapshotType;
import java.time.LocalDateTime;
import java.util.Map;

public class LatestStateResponse {
    private boolean hasState;
    private Long workspaceId;
    private String workspaceKey;
    private Long currentVersion;
    private Long latestSnapshotId;
    private SnapshotType snapshotType;
    private String captureReason;
    private LocalDateTime lastUpdatedAt;
    private long totalSnapshots;
    private Map<String, Object> stateData;

    public LatestStateResponse() {
    }

    public static LatestStateResponse empty(String workspaceKey) {
        LatestStateResponse res = new LatestStateResponse();
        res.setHasState(false);
        res.setWorkspaceKey(workspaceKey);
        res.setCurrentVersion(0L);
        res.setTotalSnapshots(0L);
        return res;
    }

    public boolean isHasState() {
        return hasState;
    }

    public void setHasState(boolean hasState) {
        this.hasState = hasState;
    }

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

    public Long getCurrentVersion() {
        return currentVersion;
    }

    public void setCurrentVersion(Long currentVersion) {
        this.currentVersion = currentVersion;
    }

    public Long getLatestSnapshotId() {
        return latestSnapshotId;
    }

    public void setLatestSnapshotId(Long latestSnapshotId) {
        this.latestSnapshotId = latestSnapshotId;
    }

    public SnapshotType getSnapshotType() {
        return snapshotType;
    }

    public void setSnapshotType(SnapshotType snapshotType) {
        this.snapshotType = snapshotType;
    }

    public String getCaptureReason() {
        return captureReason;
    }

    public void setCaptureReason(String captureReason) {
        this.captureReason = captureReason;
    }

    public LocalDateTime getLastUpdatedAt() {
        return lastUpdatedAt;
    }

    public void setLastUpdatedAt(LocalDateTime lastUpdatedAt) {
        this.lastUpdatedAt = lastUpdatedAt;
    }

    public long getTotalSnapshots() {
        return totalSnapshots;
    }

    public void setTotalSnapshots(long totalSnapshots) {
        this.totalSnapshots = totalSnapshots;
    }

    public Map<String, Object> getStateData() {
        return stateData;
    }

    public void setStateData(Map<String, Object> stateData) {
        this.stateData = stateData;
    }
}
