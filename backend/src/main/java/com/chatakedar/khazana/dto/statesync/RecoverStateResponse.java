package com.chatakedar.khazana.dto.statesync;

import com.chatakedar.khazana.dto.CartDTO;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class RecoverStateResponse {
    private Long recoveryHistoryId;
    private Long snapshotId;
    private Long recoveredVersion;
    private String recoveryStatus;
    private String recoveryReason;
    private LocalDateTime recoveredAt;
    private List<String> warnings = new ArrayList<>();
    private Map<String, Object> validation = new HashMap<>();
    private Map<String, Object> reconstructedState;
    private CartDTO liveCart;

    public RecoverStateResponse() {
    }

    public Long getRecoveryHistoryId() {
        return recoveryHistoryId;
    }

    public void setRecoveryHistoryId(Long recoveryHistoryId) {
        this.recoveryHistoryId = recoveryHistoryId;
    }

    public Long getSnapshotId() {
        return snapshotId;
    }

    public void setSnapshotId(Long snapshotId) {
        this.snapshotId = snapshotId;
    }

    public Long getRecoveredVersion() {
        return recoveredVersion;
    }

    public void setRecoveredVersion(Long recoveredVersion) {
        this.recoveredVersion = recoveredVersion;
    }

    public String getRecoveryStatus() {
        return recoveryStatus;
    }

    public void setRecoveryStatus(String recoveryStatus) {
        this.recoveryStatus = recoveryStatus;
    }

    public String getRecoveryReason() {
        return recoveryReason;
    }

    public void setRecoveryReason(String recoveryReason) {
        this.recoveryReason = recoveryReason;
    }

    public LocalDateTime getRecoveredAt() {
        return recoveredAt;
    }

    public void setRecoveredAt(LocalDateTime recoveredAt) {
        this.recoveredAt = recoveredAt;
    }

    public List<String> getWarnings() {
        return warnings;
    }

    public void setWarnings(List<String> warnings) {
        this.warnings = warnings;
    }

    public Map<String, Object> getValidation() {
        return validation;
    }

    public void setValidation(Map<String, Object> validation) {
        this.validation = validation;
    }

    public Map<String, Object> getReconstructedState() {
        return reconstructedState;
    }

    public void setReconstructedState(Map<String, Object> reconstructedState) {
        this.reconstructedState = reconstructedState;
    }

    public CartDTO getLiveCart() {
        return liveCart;
    }

    public void setLiveCart(CartDTO liveCart) {
        this.liveCart = liveCart;
    }
}
