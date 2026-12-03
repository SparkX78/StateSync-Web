package com.chatakedar.khazana.controller;

import com.chatakedar.khazana.dto.ApiResponse;
import com.chatakedar.khazana.dto.statesync.*;
import com.chatakedar.khazana.service.SyncService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/sync")
public class SyncController {

    private final SyncService syncService;

    public SyncController(SyncService syncService) {
        this.syncService = syncService;
    }

    @PostMapping("/push")
    public ResponseEntity<ApiResponse<SyncPushResponse>> pushOperations(
            @AuthenticationPrincipal UserDetails userDetails,
            @Valid @RequestBody SyncPushRequest request) {
        SyncPushResponse response = syncService.pushOperations(userDetails.getUsername(), request);

        HttpStatus status = switch (response.getOverallStatus()) {
            case "PARTIAL_SUCCESS" -> HttpStatus.MULTI_STATUS;
            case "CONFLICT" -> HttpStatus.CONFLICT;
            case "FAILED" -> HttpStatus.BAD_REQUEST;
            default -> HttpStatus.OK;
        };

        boolean ok = "SUCCESS".equals(response.getOverallStatus()) || "PARTIAL_SUCCESS".equals(response.getOverallStatus());
        String msg = switch (response.getOverallStatus()) {
            case "PARTIAL_SUCCESS" -> "Pending operations partially synchronized";
            case "CONFLICT" -> "Synchronization conflict detected; server version is ahead";
            case "FAILED" -> "Synchronization failed for pending operations";
            default -> "Pending operations synchronized successfully";
        };

        return ResponseEntity.status(status).body(new ApiResponse<>(ok, msg, response));
    }

    @GetMapping("/pull")
    public ResponseEntity<ApiResponse<SyncPullResponse>> pullChanges(
            @AuthenticationPrincipal UserDetails userDetails,
            @RequestParam(required = false) String workspaceKey,
            @RequestParam(required = false, defaultValue = "0") Long sinceVersion) {
        SyncPullResponse response = syncService.pullChanges(userDetails.getUsername(), workspaceKey, sinceVersion);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/status")
    public ResponseEntity<ApiResponse<SyncStatusResponse>> getSyncStatus(
            @AuthenticationPrincipal UserDetails userDetails,
            @RequestParam(required = false) String workspaceKey) {
        SyncStatusResponse response = syncService.getSyncStatus(userDetails.getUsername(), workspaceKey);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/ack")
    public ResponseEntity<ApiResponse<SyncAckResponse>> acknowledgeOperations(
            @AuthenticationPrincipal UserDetails userDetails,
            @Valid @RequestBody SyncAckRequest request) {
        SyncAckResponse response = syncService.acknowledgeOperations(userDetails.getUsername(), request);
        return ResponseEntity.ok(ApiResponse.success("Operations acknowledged", response));
    }
}
