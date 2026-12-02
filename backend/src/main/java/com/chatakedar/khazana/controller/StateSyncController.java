package com.chatakedar.khazana.controller;

import com.chatakedar.khazana.dto.ApiResponse;
import com.chatakedar.khazana.dto.statesync.*;
import com.chatakedar.khazana.service.StateSyncService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/state")
public class StateSyncController {

    private final StateSyncService stateSyncService;

    public StateSyncController(StateSyncService stateSyncService) {
        this.stateSyncService = stateSyncService;
    }

    @PostMapping("/capture")
    public ResponseEntity<ApiResponse<CaptureStateResponse>> captureState(
            @AuthenticationPrincipal UserDetails userDetails,
            @Valid @RequestBody CaptureStateRequest request) {
        CaptureStateResponse response = stateSyncService.captureState(userDetails.getUsername(), request);
        HttpStatus status = response.isChanged() ? HttpStatus.CREATED : HttpStatus.OK;
        String msg = response.isChanged() ? "Working state captured" : "No meaningful state changes detected";
        return ResponseEntity.status(status).body(ApiResponse.success(msg, response));
    }

    @GetMapping("/latest")
    public ResponseEntity<ApiResponse<LatestStateResponse>> getLatestState(
            @AuthenticationPrincipal UserDetails userDetails,
            @RequestParam(required = false) String workspaceKey) {
        LatestStateResponse response = stateSyncService.getLatestState(userDetails.getUsername(), workspaceKey);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/history")
    public ResponseEntity<ApiResponse<SnapshotHistoryPageDTO>> getHistory(
            @AuthenticationPrincipal UserDetails userDetails,
            @RequestParam(required = false) String workspaceKey,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        SnapshotHistoryPageDTO response = stateSyncService.getHistory(userDetails.getUsername(), workspaceKey, page, size);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<SnapshotDetailDTO>> getSnapshotById(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long id) {
        SnapshotDetailDTO response = stateSyncService.getSnapshotById(userDetails.getUsername(), id);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/recover/{id}")
    public ResponseEntity<ApiResponse<RecoverStateResponse>> recoverSnapshot(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long id,
            @RequestBody(required = false) RecoverStateRequest request) {
        RecoverStateResponse response = stateSyncService.recoverSnapshot(userDetails.getUsername(), id, request);
        return ResponseEntity.ok(ApiResponse.success("Working state recovered successfully", response));
    }
}
