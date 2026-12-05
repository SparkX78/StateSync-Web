package com.chatakedar.khazana.exception;

import com.chatakedar.khazana.dto.statesync.WorkspaceConflictDTO;

public class ConflictException extends RuntimeException {
    private final Long currentVersion;
    private final Long conflictId;
    private final WorkspaceConflictDTO conflict;

    public ConflictException(String message) {
        super(message);
        this.currentVersion = null;
        this.conflictId = null;
        this.conflict = null;
    }

    public ConflictException(String message, Long currentVersion) {
        super(message);
        this.currentVersion = currentVersion;
        this.conflictId = null;
        this.conflict = null;
    }

    public ConflictException(String message, Long currentVersion, WorkspaceConflictDTO conflict) {
        super(message);
        this.currentVersion = currentVersion;
        this.conflictId = conflict != null ? conflict.getId() : null;
        this.conflict = conflict;
    }

    public Long getCurrentVersion() {
        return currentVersion;
    }

    public Long getConflictId() {
        return conflictId;
    }

    public WorkspaceConflictDTO getConflict() {
        return conflict;
    }
}
