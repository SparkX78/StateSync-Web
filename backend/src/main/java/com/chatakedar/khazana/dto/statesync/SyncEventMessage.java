package com.chatakedar.khazana.dto.statesync;

import com.chatakedar.khazana.dto.CartDTO;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

public class SyncEventMessage {
    private String eventType; // WORKSPACE_UPDATED, CART_UPDATED, CONFLICT_DETECTED, CONFLICT_RESOLVED, SESSION_PRESENCE_UPDATED, ERROR
    private Long workspaceId;
    private String workspaceKey;
    private Long version;
    private String sourceSessionId;
    private String sourceDeviceLabel;
    private String captureReason;
    private Map<String, Object> stateData;
    private CartDTO liveCart;
    private WorkspaceConflictDTO conflict;
    private List<DeviceSessionDTO> activeDevices;
    private String message;
    private LocalDateTime timestamp = LocalDateTime.now();

    public String getEventType() {
        return eventType;
    }

    public void setEventType(String eventType) {
        this.eventType = eventType;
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

    public Long getVersion() {
        return version;
    }

    public void setVersion(Long version) {
        this.version = version;
    }

    public String getSourceSessionId() {
        return sourceSessionId;
    }

    public void setSourceSessionId(String sourceSessionId) {
        this.sourceSessionId = sourceSessionId;
    }

    public String getSourceDeviceLabel() {
        return sourceDeviceLabel;
    }

    public void setSourceDeviceLabel(String sourceDeviceLabel) {
        this.sourceDeviceLabel = sourceDeviceLabel;
    }

    public String getCaptureReason() {
        return captureReason;
    }

    public void setCaptureReason(String captureReason) {
        this.captureReason = captureReason;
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

    public WorkspaceConflictDTO getConflict() {
        return conflict;
    }

    public void setConflict(WorkspaceConflictDTO conflict) {
        this.conflict = conflict;
    }

    public List<DeviceSessionDTO> getActiveDevices() {
        return activeDevices;
    }

    public void setActiveDevices(List<DeviceSessionDTO> activeDevices) {
        this.activeDevices = activeDevices;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }

    public LocalDateTime getTimestamp() {
        return timestamp;
    }

    public void setTimestamp(LocalDateTime timestamp) {
        this.timestamp = timestamp;
    }
}
