package com.chatakedar.khazana.dto.statesync;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

public class WorkspaceConflictDTO {
    private Long id;
    private Long workspaceId;
    private String workspaceKey;
    private String sourceSessionId;
    private String sourceDeviceLabel;
    private String conflictType;
    private String status;
    private Long localVersion;
    private Long serverVersion;
    private Map<String, Object> localState;
    private Map<String, Object> serverState;
    private List<Map<String, Object>> conflictingFields;
    private List<String> availableStrategies;
    private String resolutionStrategy;
    private Long resolvedVersion;
    private String resolutionNotes;
    private LocalDateTime localUpdatedAt;
    private LocalDateTime serverUpdatedAt;
    private LocalDateTime createdAt;
    private LocalDateTime resolvedAt;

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

    public String getWorkspaceKey() {
        return workspaceKey;
    }

    public void setWorkspaceKey(String workspaceKey) {
        this.workspaceKey = workspaceKey;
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

    public String getConflictType() {
        return conflictType;
    }

    public void setConflictType(String conflictType) {
        this.conflictType = conflictType;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public Long getLocalVersion() {
        return localVersion;
    }

    public void setLocalVersion(Long localVersion) {
        this.localVersion = localVersion;
    }

    public Long getServerVersion() {
        return serverVersion;
    }

    public void setServerVersion(Long serverVersion) {
        this.serverVersion = serverVersion;
    }

    public Map<String, Object> getLocalState() {
        return localState;
    }

    public void setLocalState(Map<String, Object> localState) {
        this.localState = localState;
    }

    public Map<String, Object> getServerState() {
        return serverState;
    }

    public void setServerState(Map<String, Object> serverState) {
        this.serverState = serverState;
    }

    public List<Map<String, Object>> getConflictingFields() {
        return conflictingFields;
    }

    public void setConflictingFields(List<Map<String, Object>> conflictingFields) {
        this.conflictingFields = conflictingFields;
    }

    public List<String> getAvailableStrategies() {
        return availableStrategies;
    }

    public void setAvailableStrategies(List<String> availableStrategies) {
        this.availableStrategies = availableStrategies;
    }

    public String getResolutionStrategy() {
        return resolutionStrategy;
    }

    public void setResolutionStrategy(String resolutionStrategy) {
        this.resolutionStrategy = resolutionStrategy;
    }

    public Long getResolvedVersion() {
        return resolvedVersion;
    }

    public void setResolvedVersion(Long resolvedVersion) {
        this.resolvedVersion = resolvedVersion;
    }

    public String getResolutionNotes() {
        return resolutionNotes;
    }

    public void setResolutionNotes(String resolutionNotes) {
        this.resolutionNotes = resolutionNotes;
    }

    public LocalDateTime getLocalUpdatedAt() {
        return localUpdatedAt;
    }

    public void setLocalUpdatedAt(LocalDateTime localUpdatedAt) {
        this.localUpdatedAt = localUpdatedAt;
    }

    public LocalDateTime getServerUpdatedAt() {
        return serverUpdatedAt;
    }

    public void setServerUpdatedAt(LocalDateTime serverUpdatedAt) {
        this.serverUpdatedAt = serverUpdatedAt;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public LocalDateTime getResolvedAt() {
        return resolvedAt;
    }

    public void setResolvedAt(LocalDateTime resolvedAt) {
        this.resolvedAt = resolvedAt;
    }
}
