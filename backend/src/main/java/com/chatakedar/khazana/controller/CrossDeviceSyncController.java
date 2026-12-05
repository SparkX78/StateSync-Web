package com.chatakedar.khazana.controller;

import com.chatakedar.khazana.dto.AddressDTO;
import com.chatakedar.khazana.dto.ApiResponse;
import com.chatakedar.khazana.dto.CartDTO;
import com.chatakedar.khazana.dto.statesync.*;
import com.chatakedar.khazana.entity.User;
import com.chatakedar.khazana.entity.WorkspaceState;
import com.chatakedar.khazana.enums.ConflictStatus;
import com.chatakedar.khazana.exception.ForbiddenException;
import com.chatakedar.khazana.exception.ResourceNotFoundException;
import com.chatakedar.khazana.repository.UserRepository;
import com.chatakedar.khazana.repository.WorkspaceConflictRepository;
import com.chatakedar.khazana.repository.WorkspaceStateRepository;
import com.chatakedar.khazana.service.*;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@RestController
@RequestMapping("/api/sync")
public class CrossDeviceSyncController {

    private final ActiveDeviceSessionService activeDeviceSessionService;
    private final ConflictResolutionService conflictResolutionService;
    private final WorkspaceStateRepository workspaceStateRepository;
    private final WorkspaceConflictRepository conflictRepository;
    private final UserRepository userRepository;
    private final StateSyncService stateSyncService;
    private final CartService cartService;
    private final AddressService addressService;

    public CrossDeviceSyncController(ActiveDeviceSessionService activeDeviceSessionService,
                                     ConflictResolutionService conflictResolutionService,
                                     WorkspaceStateRepository workspaceStateRepository,
                                     WorkspaceConflictRepository conflictRepository,
                                     UserRepository userRepository,
                                     StateSyncService stateSyncService,
                                     CartService cartService,
                                     AddressService addressService) {
        this.activeDeviceSessionService = activeDeviceSessionService;
        this.conflictResolutionService = conflictResolutionService;
        this.workspaceStateRepository = workspaceStateRepository;
        this.conflictRepository = conflictRepository;
        this.userRepository = userRepository;
        this.stateSyncService = stateSyncService;
        this.cartService = cartService;
        this.addressService = addressService;
    }

    @GetMapping("/devices")
    public ResponseEntity<ApiResponse<List<DeviceSessionDTO>>> getActiveDevices(
            @AuthenticationPrincipal UserDetails userDetails,
            @RequestHeader(value = "X-Device-Session-Id", required = false) String headerSessionId,
            @RequestParam(required = false) String sessionId) {
        String effectiveSession = (sessionId != null && !sessionId.isBlank()) ? sessionId : headerSessionId;
        List<DeviceSessionDTO> devices = activeDeviceSessionService.getActiveSessions(
                userDetails.getUsername(), effectiveSession
        );
        return ResponseEntity.ok(ApiResponse.success(devices));
    }

    @PostMapping("/heartbeat")
    public ResponseEntity<ApiResponse<HeartbeatResponse>> heartbeat(
            @AuthenticationPrincipal UserDetails userDetails,
            @Valid @RequestBody HeartbeatRequest request) {
        HeartbeatResponse response = activeDeviceSessionService.recordHeartbeat(userDetails.getUsername(), request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/conflicts")
    public ResponseEntity<ApiResponse<List<WorkspaceConflictDTO>>> getConflicts(
            @AuthenticationPrincipal UserDetails userDetails,
            @RequestParam(defaultValue = "false") boolean includeResolved) {
        List<WorkspaceConflictDTO> conflicts = conflictResolutionService.getConflicts(
                userDetails.getUsername(), includeResolved
        );
        return ResponseEntity.ok(ApiResponse.success(conflicts));
    }

    @GetMapping("/conflicts/{id}")
    public ResponseEntity<ApiResponse<WorkspaceConflictDTO>> getConflictById(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long id) {
        WorkspaceConflictDTO conflict = conflictResolutionService.getConflictById(userDetails.getUsername(), id);
        return ResponseEntity.ok(ApiResponse.success(conflict));
    }

    @PostMapping("/conflicts/{id}/resolve")
    public ResponseEntity<ApiResponse<ResolveConflictResponse>> resolveConflict(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long id,
            @Valid @RequestBody ResolveConflictRequest request) {
        ResolveConflictResponse response = conflictResolutionService.resolveConflict(
                userDetails.getUsername(), id, request
        );
        return ResponseEntity.ok(ApiResponse.success(response.getMessage(), response));
    }

    @GetMapping("/workspace/{workspaceId}")
    public ResponseEntity<ApiResponse<WorkspaceSyncSnapshotDTO>> getAuthorizedWorkspace(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long workspaceId,
            @RequestHeader(value = "X-Device-Session-Id", required = false) String sessionId) {
        String email = userDetails.getUsername().trim().toLowerCase(Locale.ROOT);
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        WorkspaceState workspace = workspaceStateRepository.findById(workspaceId)
                .orElseThrow(() -> new ResourceNotFoundException("Workspace not found with id: " + workspaceId));

        if (!workspace.getUser().getId().equals(user.getId())) {
            throw new ForbiddenException("You do not have permission to access workspace #" + workspaceId);
        }

        Map<String, Object> stateData = workspace.getCurrentVersion() > 0
                ? stateSyncService.reconstructStateAtVersion(workspace.getId(), workspace.getCurrentVersion())
                : Collections.emptyMap();
        CartDTO liveCart = cartService.getCartForUser(user.getEmail());
        List<AddressDTO> addresses = addressService.getUserAddresses(user.getEmail());
        long openConflicts = conflictRepository.countByUserIdAndStatus(user.getId(), ConflictStatus.OPEN);
        List<DeviceSessionDTO> devices = activeDeviceSessionService.getActiveSessions(user.getEmail(), sessionId);

        WorkspaceSyncSnapshotDTO dto = new WorkspaceSyncSnapshotDTO();
        dto.setWorkspaceId(workspace.getId());
        dto.setWorkspaceKey(workspace.getWorkspaceKey());
        dto.setCurrentVersion(workspace.getCurrentVersion());
        dto.setLastUpdatedAt(workspace.getUpdatedAt());
        dto.setLastSyncedAt(workspace.getLastSyncedAt());
        dto.setStateData(stateData);
        dto.setLiveCart(liveCart);
        dto.setAddresses(addresses);
        dto.setOpenConflictCount(openConflicts);
        dto.setActiveDevices(devices);

        return ResponseEntity.ok(ApiResponse.success(dto));
    }
}
