package com.chatakedar.khazana.service;

import com.chatakedar.khazana.dto.statesync.DeviceSessionDTO;
import com.chatakedar.khazana.dto.statesync.HeartbeatRequest;
import com.chatakedar.khazana.dto.statesync.HeartbeatResponse;
import com.chatakedar.khazana.entity.ActiveDeviceSession;
import com.chatakedar.khazana.entity.User;
import com.chatakedar.khazana.entity.WorkspaceState;
import com.chatakedar.khazana.enums.ConflictStatus;
import com.chatakedar.khazana.exception.ForbiddenException;
import com.chatakedar.khazana.exception.ResourceNotFoundException;
import com.chatakedar.khazana.repository.ActiveDeviceSessionRepository;
import com.chatakedar.khazana.repository.UserRepository;
import com.chatakedar.khazana.repository.WorkspaceConflictRepository;
import com.chatakedar.khazana.repository.WorkspaceStateRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;

@Service
public class ActiveDeviceSessionService {

    private static final long SESSION_TTL_SECONDS = 120;

    private final ActiveDeviceSessionRepository sessionRepository;
    private final UserRepository userRepository;
    private final WorkspaceStateRepository workspaceStateRepository;
    private final WorkspaceConflictRepository conflictRepository;
    private final TransactionTemplate txTemplate;
    private final ConcurrentHashMap<String, Object> sessionLocks = new ConcurrentHashMap<>();

    @Value("${statesync.default-workspace-key:chatakedar-web}")
    private String defaultWorkspaceKey = "chatakedar-web";

    @Autowired
    public ActiveDeviceSessionService(ActiveDeviceSessionRepository sessionRepository,
                                      UserRepository userRepository,
                                      WorkspaceStateRepository workspaceStateRepository,
                                      WorkspaceConflictRepository conflictRepository,
                                      PlatformTransactionManager transactionManager) {
        this.sessionRepository = sessionRepository;
        this.userRepository = userRepository;
        this.workspaceStateRepository = workspaceStateRepository;
        this.conflictRepository = conflictRepository;
        if (transactionManager != null) {
            this.txTemplate = new TransactionTemplate(transactionManager);
            this.txTemplate.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        } else {
            this.txTemplate = null;
        }
    }

    // Package-private constructor for unit testing
    ActiveDeviceSessionService(ActiveDeviceSessionRepository sessionRepository,
                               UserRepository userRepository,
                               WorkspaceStateRepository workspaceStateRepository,
                               WorkspaceConflictRepository conflictRepository) {
        this(sessionRepository, userRepository, workspaceStateRepository, conflictRepository, null);
    }

    private <T> T runLockedInTx(String sessionId, Supplier<T> action) {
        Object lock = sessionLocks.computeIfAbsent(sessionId, k -> new Object());
        synchronized (lock) {
            if (txTemplate != null) {
                return txTemplate.execute(status -> action.get());
            }
            return action.get();
        }
    }

    private User getUserByEmail(String email) {
        String normalized = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
        return userRepository.findByEmail(normalized)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    private String sanitizeDeviceLabel(String raw) {
        if (raw == null || raw.isBlank()) {
            return "Web Browser";
        }
        String cleaned = raw.replaceAll("[\\r\\n\\t]", " ").trim();
        return cleaned.length() > 80 ? cleaned.substring(0, 80) : cleaned;
    }

    private String sanitizeRoute(String raw) {
        if (raw == null || raw.isBlank()) {
            return "/";
        }
        String cleaned = raw.trim();
        return cleaned.length() > 180 ? cleaned.substring(0, 180) : cleaned;
    }

    public HeartbeatResponse recordHeartbeat(String email, HeartbeatRequest request) {
        String sessionId = request.getSessionId().trim();
        return runLockedInTx(sessionId, () -> {
            User user = getUserByEmail(email);
            String workspaceKey = (request.getWorkspaceKey() != null && !request.getWorkspaceKey().isBlank())
                    ? request.getWorkspaceKey().trim()
                    : defaultWorkspaceKey;

            WorkspaceState workspace = workspaceStateRepository
                    .findByUserIdAndWorkspaceKey(user.getId(), workspaceKey)
                    .orElseGet(() -> workspaceStateRepository.save(new WorkspaceState(user, workspaceKey)));

            ActiveDeviceSession session = sessionRepository.findBySessionId(sessionId)
                    .orElseGet(ActiveDeviceSession::new);

            if (session.getId() != null && !session.getUser().getId().equals(user.getId())) {
                throw new ForbiddenException("Session identifier belongs to another account");
            }

            LocalDateTime now = LocalDateTime.now();
            boolean wsConnected = Boolean.TRUE.equals(request.getWebsocketConnected()) || session.isWebsocketConnected();

            session.setUser(user);
            session.setWorkspace(workspace);
            session.setSessionId(sessionId);
            if (request.getDeviceLabel() != null && !request.getDeviceLabel().isBlank()) {
                session.setDeviceLabel(sanitizeDeviceLabel(request.getDeviceLabel()));
            } else if (session.getDeviceLabel() == null) {
                session.setDeviceLabel("Web Browser");
            }
            session.setWebsocketConnected(wsConnected);
            session.setConnectionStatus(wsConnected ? "CONNECTED" : "ONLINE");
            if (request.getLastRoute() != null) {
                session.setLastRoute(sanitizeRoute(request.getLastRoute()));
            }
            if (request.getLastKnownVersion() != null) {
                session.setLastKnownVersion(request.getLastKnownVersion());
            } else if (session.getLastKnownVersion() == null) {
                session.setLastKnownVersion(workspace.getCurrentVersion());
            }
            session.setLastActivityAt(now);
            session.setExpiresAt(now.plusSeconds(SESSION_TTL_SECONDS));
            sessionRepository.save(session);

            List<DeviceSessionDTO> devices = expireAndListSessions(user.getId(), sessionId);
            long openConflicts = conflictRepository.countByUserIdAndStatus(user.getId(), ConflictStatus.OPEN);

            HeartbeatResponse response = new HeartbeatResponse();
            response.setSessionId(sessionId);
            response.setWorkspaceId(workspace.getId());
            response.setServerVersion(workspace.getCurrentVersion());
            response.setOpenConflictCount(openConflicts);
            response.setActiveDevices(devices);
            response.setServerTime(now);
            return response;
        });
    }

    public void markWebSocketConnected(String email, String sessionId, String deviceLabel) {
        if (email == null || sessionId == null || sessionId.isBlank()) return;
        String trimmedId = sessionId.trim();
        runLockedInTx(trimmedId, () -> {
            User user = userRepository.findByEmail(email.trim().toLowerCase(Locale.ROOT)).orElse(null);
            if (user == null) return null;

            Optional<ActiveDeviceSession> existingOpt = sessionRepository.findBySessionId(trimmedId);
            if (existingOpt.isPresent() && !existingOpt.get().getUser().getId().equals(user.getId())) {
                return null;
            }

            ActiveDeviceSession session = existingOpt.orElseGet(ActiveDeviceSession::new);
            WorkspaceState workspace = workspaceStateRepository
                    .findByUserIdAndWorkspaceKey(user.getId(), defaultWorkspaceKey)
                    .orElse(null);

            LocalDateTime now = LocalDateTime.now();
            session.setUser(user);
            if (workspace != null) {
                session.setWorkspace(workspace);
                if (session.getLastKnownVersion() == null || session.getLastKnownVersion() == 0L) {
                    session.setLastKnownVersion(workspace.getCurrentVersion());
                }
            }
            session.setSessionId(trimmedId);
            session.setDeviceLabel(sanitizeDeviceLabel(deviceLabel));
            session.setWebsocketConnected(true);
            session.setConnectionStatus("CONNECTED");
            session.setLastActivityAt(now);
            session.setExpiresAt(now.plusSeconds(SESSION_TTL_SECONDS));
            sessionRepository.save(session);
            return null;
        });
    }

    public void markWebSocketDisconnected(String email, String sessionId) {
        if (sessionId == null || sessionId.isBlank()) return;
        String trimmedId = sessionId.trim();
        runLockedInTx(trimmedId, () -> {
            Optional<ActiveDeviceSession> existingOpt = sessionRepository.findBySessionId(trimmedId);
            if (existingOpt.isEmpty()) return null;

            ActiveDeviceSession session = existingOpt.get();
            if (email != null && !session.getUser().getEmail().equalsIgnoreCase(email.trim())) {
                return null;
            }
            session.setWebsocketConnected(false);
            session.setConnectionStatus("DISCONNECTED");
            session.setLastActivityAt(LocalDateTime.now());
            sessionRepository.save(session);
            return null;
        });
    }

    @Transactional
    public List<DeviceSessionDTO> getActiveSessions(String email, String currentSessionId) {
        User user = getUserByEmail(email);
        return expireAndListSessions(user.getId(), currentSessionId);
    }

    public void touchSessionFromStateUpdate(User user, WorkspaceState workspace, String sessionId, String deviceLabel, String route, Long version) {
        if (user == null || sessionId == null || sessionId.isBlank()) return;
        String trimmedId = sessionId.trim();
        runLockedInTx(trimmedId, () -> {
            Optional<ActiveDeviceSession> existingOpt = sessionRepository.findBySessionId(trimmedId);
            if (existingOpt.isPresent() && !existingOpt.get().getUser().getId().equals(user.getId())) {
                return null;
            }
            LocalDateTime now = LocalDateTime.now();
            ActiveDeviceSession session = existingOpt.orElseGet(ActiveDeviceSession::new);
            session.setUser(user);
            session.setWorkspace(workspace);
            session.setSessionId(trimmedId);
            if (deviceLabel != null && !deviceLabel.isBlank()) {
                session.setDeviceLabel(sanitizeDeviceLabel(deviceLabel));
            } else if (session.getDeviceLabel() == null) {
                session.setDeviceLabel("Web Browser");
            }
            if (route != null) {
                session.setLastRoute(sanitizeRoute(route));
            }
            if (version != null) {
                session.setLastKnownVersion(version);
            }
            if (!"CONNECTED".equals(session.getConnectionStatus())) {
                session.setConnectionStatus(session.isWebsocketConnected() ? "CONNECTED" : "ONLINE");
            }
            session.setLastActivityAt(now);
            session.setExpiresAt(now.plusSeconds(SESSION_TTL_SECONDS));
            sessionRepository.save(session);
            return null;
        });
    }

    private List<DeviceSessionDTO> expireAndListSessions(Long userId, String currentSessionId) {
        LocalDateTime now = LocalDateTime.now();
        List<ActiveDeviceSession> all = sessionRepository.findByUserIdOrderByLastActivityAtDesc(userId);
        List<DeviceSessionDTO> result = new ArrayList<>();

        for (ActiveDeviceSession s : all) {
            if (s.getExpiresAt() != null && s.getExpiresAt().isBefore(now) && !"EXPIRED".equals(s.getConnectionStatus())) {
                s.setConnectionStatus("EXPIRED");
                s.setWebsocketConnected(false);
                sessionRepository.save(s);
            }

            // Include active sessions and recently disconnected sessions (last 15 minutes)
            boolean isExpiredLongAgo = "EXPIRED".equals(s.getConnectionStatus())
                    && s.getLastActivityAt() != null
                    && s.getLastActivityAt().isBefore(now.minusMinutes(15));
            if (isExpiredLongAgo) {
                continue;
            }

            DeviceSessionDTO dto = new DeviceSessionDTO();
            dto.setSessionId(maskOrTruncateSessionId(s.getSessionId(), currentSessionId));
            dto.setDeviceLabel(s.getDeviceLabel());
            dto.setConnectionStatus(s.getConnectionStatus());
            dto.setWebsocketConnected(s.isWebsocketConnected());
            dto.setLastRoute(s.getLastRoute());
            dto.setLastKnownVersion(s.getLastKnownVersion());
            dto.setLastActivityAt(s.getLastActivityAt());
            dto.setExpiresAt(s.getExpiresAt());
            dto.setCurrentDevice(currentSessionId != null && currentSessionId.equals(s.getSessionId()));
            result.add(dto);
        }
        return result;
    }

    private String maskOrTruncateSessionId(String sessionId, String currentSessionId) {
        if (sessionId == null) return "unknown";
        if (currentSessionId != null && currentSessionId.equals(sessionId)) {
            return sessionId;
        }
        // Keep a short readable suffix so users can distinguish other sessions without exposing full internal tokens
        if (sessionId.length() > 14) {
            return sessionId.substring(0, 8) + "..." + sessionId.substring(sessionId.length() - 4);
        }
        return sessionId;
    }
}
