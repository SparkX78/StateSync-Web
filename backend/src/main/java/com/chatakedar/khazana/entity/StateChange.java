package com.chatakedar.khazana.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;
import java.util.Map;

@Entity
@Table(
    name = "state_changes",
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_change_workspace_versions", columnNames = {"workspace_id", "from_version", "to_version"})
    },
    indexes = {
        @Index(name = "idx_change_workspace_to_version", columnList = "workspace_id, to_version")
    }
)
public class StateChange {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workspace_id", nullable = false)
    private WorkspaceState workspace;

    @Column(name = "from_version", nullable = false)
    private Long fromVersion;

    @Column(name = "to_version", nullable = false)
    private Long toVersion;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "change_data", columnDefinition = "jsonb", nullable = false)
    private Map<String, Object> changeData;

    @Column(name = "change_type", nullable = false, length = 50)
    private String changeType = "DELTA";

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
    }

    public StateChange() {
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

    public Long getFromVersion() {
        return fromVersion;
    }

    public void setFromVersion(Long fromVersion) {
        this.fromVersion = fromVersion;
    }

    public Long getToVersion() {
        return toVersion;
    }

    public void setToVersion(Long toVersion) {
        this.toVersion = toVersion;
    }

    public Map<String, Object> getChangeData() {
        return changeData;
    }

    public void setChangeData(Map<String, Object> changeData) {
        this.changeData = changeData;
    }

    public String getChangeType() {
        return changeType;
    }

    public void setChangeType(String changeType) {
        this.changeType = changeType;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }
}
