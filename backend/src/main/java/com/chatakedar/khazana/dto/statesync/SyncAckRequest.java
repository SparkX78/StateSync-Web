package com.chatakedar.khazana.dto.statesync;

import jakarta.validation.constraints.NotEmpty;
import java.util.List;

public class SyncAckRequest {

    private String workspaceKey;

    @NotEmpty(message = "operationIds list cannot be empty")
    private List<String> operationIds;

    public String getWorkspaceKey() {
        return workspaceKey;
    }

    public void setWorkspaceKey(String workspaceKey) {
        this.workspaceKey = workspaceKey;
    }

    public List<String> getOperationIds() {
        return operationIds;
    }

    public void setOperationIds(List<String> operationIds) {
        this.operationIds = operationIds;
    }
}
