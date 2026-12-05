package com.chatakedar.khazana.dto.statesync;

import jakarta.validation.constraints.NotBlank;

public class ResolveConflictRequest {

    @NotBlank(message = "strategy is required")
    private String strategy; // KEEP_SERVER, KEEP_LOCAL, MERGE_COMPATIBLE

    private String sessionId;
    private String notes;

    public String getStrategy() {
        return strategy;
    }

    public void setStrategy(String strategy) {
        this.strategy = strategy;
    }

    public String getSessionId() {
        return sessionId;
    }

    public void setSessionId(String sessionId) {
        this.sessionId = sessionId;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }
}
