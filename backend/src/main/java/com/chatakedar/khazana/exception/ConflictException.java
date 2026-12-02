package com.chatakedar.khazana.exception;

public class ConflictException extends RuntimeException {
    private final Long currentVersion;

    public ConflictException(String message) {
        super(message);
        this.currentVersion = null;
    }

    public ConflictException(String message, Long currentVersion) {
        super(message);
        this.currentVersion = currentVersion;
    }

    public Long getCurrentVersion() {
        return currentVersion;
    }
}
