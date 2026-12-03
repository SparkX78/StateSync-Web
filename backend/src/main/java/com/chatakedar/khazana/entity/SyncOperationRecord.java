package com.chatakedar.khazana.entity;

import com.chatakedar.khazana.enums.SyncOperationStatus;
import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;
import java.util.Map;

@Entity
@Table(
    name = "sync_operations",
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_sync_operation_id", columnNames = {"operation_id"})
    },
    indexes = {
        @Index(name = "idx_sync_op_workspace", columnList = "workspace_id, created_at"),
        @Index(name = "idx_sync_op_user", columnList = "user_id, status")
    }
)
public class SyncOperationRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "operation_id", nullable = false, length = 128)
    private String operationId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workspace_id", nullable = false)
    private WorkspaceState workspace;

    @Column(name = "operation_type", nullable = false, length = 64)
    private String operationType;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "operation_payload", columnDefinition = "jsonb", nullable = false)
    private Map<String, Object> operationPayload;

    @Column(name = "base_version", nullable = false)
    private Long baseVersion;

    @Column(name = "resulting_version")
    private Long resultingVersion;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 30)
    private SyncOperationStatus status;

    @Column(name = "error_message", length = 500)
    private String errorMessage;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "processed_at")
    private LocalDateTime processedAt;

    @Column(name = "acknowledged_at")
    private LocalDateTime acknowledgedAt;

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
    }

    public SyncOperationRecord() {
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getOperationId() {
        return operationId;
    }

    public void setOperationId(String operationId) {
        this.operationId = operationId;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public WorkspaceState getWorkspace() {
        return workspace;
    }

    public void setWorkspace(WorkspaceState workspace) {
        this.workspace = workspace;
    }

    public String getOperationType() {
        return operationType;
    }

    public void setOperationType(String operationType) {
        this.operationType = operationType;
    }

    public Map<String, Object> getOperationPayload() {
        return operationPayload;
    }

    public void setOperationPayload(Map<String, Object> operationPayload) {
        this.operationPayload = operationPayload;
    }

    public Long getBaseVersion() {
        return baseVersion;
    }

    public void setBaseVersion(Long baseVersion) {
        this.baseVersion = baseVersion;
    }

    public Long getResultingVersion() {
        return resultingVersion;
    }

    public void setResultingVersion(Long resultingVersion) {
        this.resultingVersion = resultingVersion;
    }

    public SyncOperationStatus getStatus() {
        return status;
    }

    public void setStatus(SyncOperationStatus status) {
        this.status = status;
    }

    public String getErrorMessage() {
        return errorMessage;
    }

    public void setErrorMessage(String errorMessage) {
        this.errorMessage = errorMessage;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public LocalDateTime getProcessedAt() {
        return processedAt;
    }

    public void setProcessedAt(LocalDateTime processedAt) {
        this.processedAt = processedAt;
    }

    public LocalDateTime getAcknowledgedAt() {
        return acknowledgedAt;
    }

    public void setAcknowledgedAt(LocalDateTime acknowledgedAt) {
        this.acknowledgedAt = acknowledgedAt;
    }
}
