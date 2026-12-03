package com.chatakedar.khazana.dto.statesync;

public class SyncOperationResultDTO {

    private String operationId;
    private String operationType;
    private String status; // PROCESSED, ALREADY_PROCESSED, FAILED, CONFLICT
    private boolean duplicatePrevented;
    private Long resultingVersion;
    private String errorMessage;

    public SyncOperationResultDTO() {
    }

    public SyncOperationResultDTO(String operationId, String operationType, String status,
                                  boolean duplicatePrevented, Long resultingVersion, String errorMessage) {
        this.operationId = operationId;
        this.operationType = operationType;
        this.status = status;
        this.duplicatePrevented = duplicatePrevented;
        this.resultingVersion = resultingVersion;
        this.errorMessage = errorMessage;
    }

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

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public boolean isDuplicatePrevented() {
        return duplicatePrevented;
    }

    public void setDuplicatePrevented(boolean duplicatePrevented) {
        this.duplicatePrevented = duplicatePrevented;
    }

    public Long getResultingVersion() {
        return resultingVersion;
    }

    public void setResultingVersion(Long resultingVersion) {
        this.resultingVersion = resultingVersion;
    }

    public String getErrorMessage() {
        return errorMessage;
    }

    public void setErrorMessage(String errorMessage) {
        this.errorMessage = errorMessage;
    }
}
