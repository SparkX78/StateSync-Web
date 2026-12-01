package com.chatakedar.khazana.dto;

public class OtpResponse {
    private String email;
    private boolean requiresVerification;

    public OtpResponse() {
    }

    public OtpResponse(String email, boolean requiresVerification) {
        this.email = email;
        this.requiresVerification = requiresVerification;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public boolean isRequiresVerification() {
        return requiresVerification;
    }

    public void setRequiresVerification(boolean requiresVerification) {
        this.requiresVerification = requiresVerification;
    }
}
