package com.chatakedar.khazana.dto.statesync;

import jakarta.validation.constraints.NotBlank;
import java.util.Map;

public class SyncOperationItemRequest {

    @NotBlank(message = "operationId is required")
    private String operationId;

    @NotBlank(message = "operationType is required")
    private String operationType;

    private Map<String, Object> operationPayload;

    private Long baseVersion;

    private Long serverBaseVersion;

    private String createdAt;

    public String getOperationId() {
        return operationId;
    }

    public void setOperationId(String operationId) {
        this.operationId = operationId;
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

    public Long getServerBaseVersion() {
        return serverBaseVersion;
    }

    public void setServerBaseVersion(Long serverBaseVersion) {
        this.serverBaseVersion = serverBaseVersion;
    }

    public String getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(String createdAt) {
        this.createdAt = createdAt;
    }
}
