package com.chatakedar.khazana.dto.statesync;

import com.chatakedar.khazana.enums.SnapshotType;
import java.time.LocalDateTime;

public class CaptureStateResponse {
    private Long workspaceId;
    private Long snapshotId;
    private Long version;
    private SnapshotType snapshotType;
    private String captureReason;
    private boolean changed;
    private int changeCount;
    private LocalDateTime createdAt;

    public CaptureStateResponse() {
    }

    public CaptureStateResponse(Long workspaceId, Long snapshotId, Long version, SnapshotType snapshotType,
                                String captureReason, boolean changed, int changeCount, LocalDateTime createdAt) {
        this.workspaceId = workspaceId;
        this.snapshotId = snapshotId;
        this.version = version;
        this.snapshotType = snapshotType;
        this.captureReason = captureReason;
        this.changed = changed;
        this.changeCount = changeCount;
        this.createdAt = createdAt;
    }

    public Long getWorkspaceId() {
        return workspaceId;
    }

    public void setWorkspaceId(Long workspaceId) {
        this.workspaceId = workspaceId;
    }

    public Long getSnapshotId() {
        return snapshotId;
    }

    public void setSnapshotId(Long snapshotId) {
        this.snapshotId = snapshotId;
    }

    public Long getVersion() {
        return version;
    }

    public void setVersion(Long version) {
        this.version = version;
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

    public boolean isChanged() {
        return changed;
    }

    public void setChanged(boolean changed) {
        this.changed = changed;
    }

    public int getChangeCount() {
        return changeCount;
    }

    public void setChangeCount(int changeCount) {
        this.changeCount = changeCount;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }
}
