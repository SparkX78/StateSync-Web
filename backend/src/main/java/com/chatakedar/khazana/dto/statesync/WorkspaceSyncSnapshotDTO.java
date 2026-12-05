package com.chatakedar.khazana.dto.statesync;

import com.chatakedar.khazana.dto.AddressDTO;
import com.chatakedar.khazana.dto.CartDTO;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

public class WorkspaceSyncSnapshotDTO {
    private Long workspaceId;
    private String workspaceKey;
    private Long currentVersion;
    private LocalDateTime lastUpdatedAt;
    private LocalDateTime lastSyncedAt;
    private Map<String, Object> stateData;
    private CartDTO liveCart;
    private List<AddressDTO> addresses;
    private long openConflictCount;
    private List<DeviceSessionDTO> activeDevices;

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
}
