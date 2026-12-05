package com.chatakedar.khazana.entity;

import com.chatakedar.khazana.enums.ConflictStatus;
import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Entity
@Table(
    name = "workspace_conflicts",
    indexes = {
        @Index(name = "idx_conflict_user_status", columnList = "user_id, status"),
        @Index(name = "idx_conflict_workspace", columnList = "workspace_id, status")
    }
)
public class WorkspaceConflict {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workspace_id", nullable = false)
    private WorkspaceState workspace;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "source_session_id", length = 120)
    private String sourceSessionId;

    @Column(name = "source_device_label", length = 120)
    private String sourceDeviceLabel;

    @Column(name = "conflict_type", nullable = false, length = 60)
    private String conflictType;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ConflictStatus status = ConflictStatus.OPEN;

    @Column(name = "local_version", nullable = false)
    private Long localVersion;

    @Column(name = "server_version", nullable = false)
    private Long serverVersion;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "local_state", columnDefinition = "jsonb", nullable = false)
    private Map<String, Object> localState;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "server_state", columnDefinition = "jsonb", nullable = false)
    private Map<String, Object> serverState;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "base_state", columnDefinition = "jsonb")
    private Map<String, Object> baseState;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "conflicting_fields", columnDefinition = "jsonb", nullable = false)
    private List<Map<String, Object>> conflictingFields;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "available_strategies", columnDefinition = "jsonb", nullable = false)
    private List<String> availableStrategies;

    @Column(name = "resolution_strategy", length = 40)
    private String resolutionStrategy;

    @Column(name = "resolved_version")
    private Long resolvedVersion;

    @Column(name = "resolved_by_session_id", length = 120)
    private String resolvedBySessionId;

    @Column(name = "resolution_notes", length = 500)
    private String resolutionNotes;

    @Column(name = "local_updated_at")
    private LocalDateTime localUpdatedAt;

    @Column(name = "server_updated_at")
    private LocalDateTime serverUpdatedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "resolved_at")
    private LocalDateTime resolvedAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
    }

    public WorkspaceConflict() {
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public WorkspaceState getWorkspace() {
        return workspace;
    }

    public void setWorkspace(WorkspaceState workspace) {
        this.workspace = workspace;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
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

    public ConflictStatus getStatus() {
        return status;
    }

    public void setStatus(ConflictStatus status) {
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

    public Map<String, Object> getBaseState() {
        return baseState;
    }

    public void setBaseState(Map<String, Object> baseState) {
        this.baseState = baseState;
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

    public String getResolvedBySessionId() {
        return resolvedBySessionId;
    }

    public void setResolvedBySessionId(String resolvedBySessionId) {
        this.resolvedBySessionId = resolvedBySessionId;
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
