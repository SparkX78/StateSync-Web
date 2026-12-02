package com.chatakedar.khazana.dto.statesync;

import com.chatakedar.khazana.enums.SnapshotType;
import java.time.LocalDateTime;
import java.util.Map;

public class SnapshotDetailDTO {
    private Long id;
    private Long workspaceId;
    private Long version;
    private SnapshotType snapshotType;
    private String captureReason;
    private LocalDateTime createdAt;
    private Map<String, Object> reconstructedState;
    private Map<String, Object> deltaChanges;

    public SnapshotDetailDTO() {
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getWorkspaceId() {
        return workspaceId;
    }

    public void setWorkspaceId(Long workspaceId) {
        this.workspaceId = workspaceId;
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

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public Map<String, Object> getReconstructedState() {
        return reconstructedState;
    }

    public void setReconstructedState(Map<String, Object> reconstructedState) {
        this.reconstructedState = reconstructedState;
    }

    public Map<String, Object> getDeltaChanges() {
        return deltaChanges;
    }

    public void setDeltaChanges(Map<String, Object> deltaChanges) {
        this.deltaChanges = deltaChanges;
    }
}
