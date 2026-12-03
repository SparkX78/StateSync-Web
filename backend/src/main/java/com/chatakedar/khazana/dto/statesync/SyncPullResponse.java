package com.chatakedar.khazana.dto.statesync;

import com.chatakedar.khazana.dto.AddressDTO;
import com.chatakedar.khazana.dto.CartDTO;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

public class SyncPullResponse {

    private Long workspaceId;
    private String workspaceKey;
    private Long serverVersion;
    private boolean hasState;
    private boolean hasChanges;
    private Long latestSnapshotId;
    private LocalDateTime lastUpdatedAt;
    private LocalDateTime lastSyncedAt;
    private Map<String, Object> stateData;
    private CartDTO liveCart;
    private List<AddressDTO> addresses;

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

    public boolean isHasState() {
        return hasState;
    }

    public void setHasState(boolean hasState) {
        this.hasState = hasState;
    }

    public boolean isHasChanges() {
        return hasChanges;
    }

    public void setHasChanges(boolean hasChanges) {
        this.hasChanges = hasChanges;
    }

    public Long getLatestSnapshotId() {
        return latestSnapshotId;
    }

    public void setLatestSnapshotId(Long latestSnapshotId) {
        this.latestSnapshotId = latestSnapshotId;
    }

    public LocalDateTime getLastUpdatedAt() {
        return lastUpdatedAt;
    }

    public void setLastUpdatedAt(LocalDateTime lastUpdatedAt) {
        this.lastUpdatedAt = lastUpdatedAt;
    }

    public LocalDateTime getLastSyncedAt() {
        return lastSyncedAt;
    }

    public void setLastSyncedAt(LocalDateTime lastSyncedAt) {
        this.lastSyncedAt = lastSyncedAt;
    }

    public Map<String, Object> getStateData() {
        return stateData;
    }

    public void setStateData(Map<String, Object> stateData) {
        this.stateData = stateData;
    }

    public CartDTO getLiveCart() {
        return liveCart;
    }

    public void setLiveCart(CartDTO liveCart) {
        this.liveCart = liveCart;
    }

    public List<AddressDTO> getAddresses() {
        return addresses;
    }

    public void setAddresses(List<AddressDTO> addresses) {
        this.addresses = addresses;
    }
}
