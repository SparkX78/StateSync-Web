package com.chatakedar.khazana.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;
import java.util.List;

@Entity
@Table(
    name = "recovery_history",
    indexes = {
        @Index(name = "idx_recovery_workspace_id", columnList = "workspace_id")
    }
)
public class RecoveryHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workspace_id", nullable = false)
    private WorkspaceState workspace;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "snapshot_id", nullable = false)
    private StateSnapshot snapshot;

    @Column(name = "recovered_version", nullable = false)
    private Long recoveredVersion;

    @Column(name = "recovery_status", nullable = false, length = 40)
    private String recoveryStatus;

    @Column(name = "recovery_reason", nullable = false, length = 150)
    private String recoveryReason;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "warnings", columnDefinition = "jsonb")
    private List<String> warnings;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
    }

    public RecoveryHistory() {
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

    public StateSnapshot getSnapshot() {
        return snapshot;
    }

    public void setSnapshot(StateSnapshot snapshot) {
        this.snapshot = snapshot;
    }

    public Long getRecoveredVersion() {
        return recoveredVersion;
    }

    public void setRecoveredVersion(Long recoveredVersion) {
        this.recoveredVersion = recoveredVersion;
    }

    public String getRecoveryStatus() {
        return recoveryStatus;
    }

    public void setRecoveryStatus(String recoveryStatus) {
        this.recoveryStatus = recoveryStatus;
    }

    public String getRecoveryReason() {
        return recoveryReason;
    }

    public void setRecoveryReason(String recoveryReason) {
        this.recoveryReason = recoveryReason;
    }

    public List<String> getWarnings() {
        return warnings;
    }

    public void setWarnings(List<String> warnings) {
        this.warnings = warnings;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }
}
