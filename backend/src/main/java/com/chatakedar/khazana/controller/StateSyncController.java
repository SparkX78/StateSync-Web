package com.chatakedar.khazana.controller;

import com.chatakedar.khazana.dto.ApiResponse;
import com.chatakedar.khazana.dto.statesync.*;
import com.chatakedar.khazana.exception.ConflictException;
import com.chatakedar.khazana.service.ConflictDetectionService;
import com.chatakedar.khazana.service.StateSyncService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/state")
public class StateSyncController {

    private final StateSyncService stateSyncService;
    private ConflictDetectionService conflictDetectionService;

    public StateSyncController(StateSyncService stateSyncService) {
        this.stateSyncService = stateSyncService;
    }

    @Autowired(required = false)
    public void setConflictDetectionService(ConflictDetectionService conflictDetectionService) {
        this.conflictDetectionService = conflictDetectionService;
    }

    @PostMapping("/capture")
    public ResponseEntity<ApiResponse<CaptureStateResponse>> captureState(
            @AuthenticationPrincipal UserDetails userDetails,
            @Valid @RequestBody CaptureStateRequest request) {
        try {
            CaptureStateResponse response = stateSyncService.captureState(userDetails.getUsername(), request);
            HttpStatus status = response.isChanged() ? HttpStatus.CREATED : HttpStatus.OK;
            String msg = response.isChanged() ? "Working state captured" : "No meaningful state changes detected";
            return ResponseEntity.status(status).body(ApiResponse.success(msg, response));
        } catch (ConflictException ex) {
            if (conflictDetectionService != null && request.getExpectedVersion() != null) {
                ConflictDetectionService.EvaluationResult eval =
                        conflictDetectionService.evaluateStaleCapture(userDetails.getUsername(), request);
                if (eval.getOutcome() == ConflictDetectionService.EvaluationResult.Outcome.NO_CONFLICT_ALREADY_SYNCED) {
                    return ResponseEntity.ok(ApiResponse.success("State already synchronized with latest version", eval.getCaptureResponse()));
                }
                if (eval.getOutcome() == ConflictDetectionService.EvaluationResult.Outcome.AUTO_MERGED) {
                    return ResponseEntity.status(HttpStatus.CREATED)
                            .body(ApiResponse.success("Independent changes merged safely", eval.getCaptureResponse()));
                }
                if (eval.getConflict() != null) {
                    throw new ConflictException(ex.getMessage(), ex.getCurrentVersion(), eval.getConflict());
                }
            }
            throw ex;
        }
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
