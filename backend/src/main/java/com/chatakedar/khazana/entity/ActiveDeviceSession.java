package com.chatakedar.khazana.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "active_device_sessions",
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_active_session_id", columnNames = {"session_id"})
    },
    indexes = {
        @Index(name = "idx_active_session_user", columnList = "user_id, last_activity_at")
    }
)
public class ActiveDeviceSession {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workspace_id")
    private WorkspaceState workspace;

    @Column(name = "session_id", nullable = false, length = 120)
    private String sessionId;

    @Column(name = "device_label", nullable = false, length = 120)
    private String deviceLabel = "Web Browser";

    @Column(name = "connection_status", nullable = false, length = 30)
    private String connectionStatus = "ONLINE";

    @Column(name = "websocket_connected", nullable = false)
    private boolean websocketConnected = false;

    @Column(name = "last_route", length = 200)
    private String lastRoute;

    @Column(name = "last_known_version", nullable = false)
    private Long lastKnownVersion = 0L;

    @Column(name = "last_activity_at", nullable = false)
    private LocalDateTime lastActivityAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        this.createdAt = now;
        if (this.lastActivityAt == null) {
            this.lastActivityAt = now;
        }
        if (this.expiresAt == null) {
            this.expiresAt = now.plusMinutes(2);
        }
    }

    public ActiveDeviceSession() {
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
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

    public String getSessionId() {
        return sessionId;
    }

    public void setSessionId(String sessionId) {
        this.sessionId = sessionId;
    }

    public String getDeviceLabel() {
        return deviceLabel;
    }

    public void setDeviceLabel(String deviceLabel) {
        this.deviceLabel = deviceLabel;
    }

    public String getConnectionStatus() {
        return connectionStatus;
    }

    public void setConnectionStatus(String connectionStatus) {
        this.connectionStatus = connectionStatus;
    }

    public boolean isWebsocketConnected() {
        return websocketConnected;
    }

    public void setWebsocketConnected(boolean websocketConnected) {
        this.websocketConnected = websocketConnected;
    }

    public String getLastRoute() {
        return lastRoute;
    }

    public void setLastRoute(String lastRoute) {
        this.lastRoute = lastRoute;
    }

    public Long getLastKnownVersion() {
        return lastKnownVersion;
    }

    public void setLastKnownVersion(Long lastKnownVersion) {
        this.lastKnownVersion = lastKnownVersion;
    }

    public LocalDateTime getLastActivityAt() {
        return lastActivityAt;
    }

    public void setLastActivityAt(LocalDateTime lastActivityAt) {
        this.lastActivityAt = lastActivityAt;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public LocalDateTime getExpiresAt() {
        return expiresAt;
    }

    public void setExpiresAt(LocalDateTime expiresAt) {
        this.expiresAt = expiresAt;
    }
}
