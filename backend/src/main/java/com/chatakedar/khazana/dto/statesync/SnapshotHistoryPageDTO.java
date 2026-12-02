package com.chatakedar.khazana.dto.statesync;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

public class SnapshotHistoryPageDTO {
    private Long workspaceId;
    private Long currentVersion;
    private LocalDateTime latestSnapshotAt;
    private long totalSnapshots;
    private int page;
    private int size;
    private int totalPages;
    private List<SnapshotHistoryItemDTO> snapshots = new ArrayList<>();

    public SnapshotHistoryPageDTO() {
    }

    public Long getWorkspaceId() {
        return workspaceId;
    }

    public void setWorkspaceId(Long workspaceId) {
        this.workspaceId = workspaceId;
    }

    public Long getCurrentVersion() {
        return currentVersion;
    }

    public void setCurrentVersion(Long currentVersion) {
        this.currentVersion = currentVersion;
    }

    public LocalDateTime getLatestSnapshotAt() {
        return latestSnapshotAt;
    }

    public void setLatestSnapshotAt(LocalDateTime latestSnapshotAt) {
        this.latestSnapshotAt = latestSnapshotAt;
    }

    public long getTotalSnapshots() {
        return totalSnapshots;
    }

    public void setTotalSnapshots(long totalSnapshots) {
        this.totalSnapshots = totalSnapshots;
    }

    public int getPage() {
        return page;
    }

    public void setPage(int page) {
        this.page = page;
    }

    public int getSize() {
        return size;
    }

    public void setSize(int size) {
        this.size = size;
    }

    public int getTotalPages() {
        return totalPages;
    }

    public void setTotalPages(int totalPages) {
        this.totalPages = totalPages;
    }

    public List<SnapshotHistoryItemDTO> getSnapshots() {
        return snapshots;
    }

    public void setSnapshots(List<SnapshotHistoryItemDTO> snapshots) {
        this.snapshots = snapshots;
    }
}
