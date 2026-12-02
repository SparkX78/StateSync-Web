package com.chatakedar.khazana.dto.statesync;

public class RecoverStateRequest {
    private String recoveryReason = "USER_RESTORE_SESSION";

    public RecoverStateRequest() {
    }

    public RecoverStateRequest(String recoveryReason) {
        this.recoveryReason = recoveryReason;
    }

    public String getRecoveryReason() {
        return recoveryReason;
    }

    public void setRecoveryReason(String recoveryReason) {
        this.recoveryReason = recoveryReason;
    }
}
