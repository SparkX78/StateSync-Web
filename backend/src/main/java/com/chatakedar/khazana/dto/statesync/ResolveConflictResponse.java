package com.chatakedar.khazana.dto.statesync;

import com.chatakedar.khazana.dto.CartDTO;
import java.time.LocalDateTime;
import java.util.Map;

public class ResolveConflictResponse {
    private Long conflictId;
    private String status;
    private String strategy;
    private Long workspaceId;
    private Long resolvedVersion;
    private Map<String, Object> resolvedState;
    private CartDTO liveCart;
    private String message;
    private LocalDateTime resolvedAt;

    public Long getConflictId() {
        return conflictId;
    }

    public void setConflictId(Long conflictId) {
        this.conflictId = conflictId;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getStrategy() {
        return strategy;
    }

    public void setStrategy(String strategy) {
        this.strategy = strategy;
    }

    public Long getWorkspaceId() {
        return workspaceId;
    }

    public void setWorkspaceId(Long workspaceId) {
        this.workspaceId = workspaceId;
    }

    public Long getResolvedVersion() {
        return resolvedVersion;
    }

    public void setResolvedVersion(Long resolvedVersion) {
        this.resolvedVersion = resolvedVersion;
    }

    public Map<String, Object> getResolvedState() {
        return resolvedState;
    }

    public void setResolvedState(Map<String, Object> resolvedState) {
        this.resolvedState = resolvedState;
    }

    public CartDTO getLiveCart() {
        return liveCart;
    }

    public void setLiveCart(CartDTO liveCart) {
        this.liveCart = liveCart;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }

    public LocalDateTime getResolvedAt() {
        return resolvedAt;
    }

    public void setResolvedAt(LocalDateTime resolvedAt) {
        this.resolvedAt = resolvedAt;
    }
}
