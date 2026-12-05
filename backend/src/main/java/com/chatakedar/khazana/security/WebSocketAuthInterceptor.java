package com.chatakedar.khazana.security;

import com.chatakedar.khazana.entity.WorkspaceState;
import com.chatakedar.khazana.repository.WorkspaceStateRepository;
import com.chatakedar.khazana.service.ActiveDeviceSessionService;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Component;

import java.security.Principal;
import java.util.List;
import java.util.Map;

@Component
public class WebSocketAuthInterceptor implements ChannelInterceptor {

    private final JwtUtil jwtUtil;
    private final CustomUserDetailsService userDetailsService;
    private final WorkspaceStateRepository workspaceStateRepository;
    private final ActiveDeviceSessionService activeDeviceSessionService;

    public WebSocketAuthInterceptor(JwtUtil jwtUtil,
                                    CustomUserDetailsService userDetailsService,
                                    WorkspaceStateRepository workspaceStateRepository,
                                    ActiveDeviceSessionService activeDeviceSessionService) {
        this.jwtUtil = jwtUtil;
        this.userDetailsService = userDetailsService;
        this.workspaceStateRepository = workspaceStateRepository;
        this.activeDeviceSessionService = activeDeviceSessionService;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null || accessor.getCommand() == null) {
            return message;
        }

        StompCommand command = accessor.getCommand();

        if (StompCommand.CONNECT.equals(command)) {
            String authHeader = firstNativeHeader(accessor, "Authorization");
            if (authHeader == null) {
                authHeader = firstNativeHeader(accessor, "authorization");
            }
            if (authHeader == null || !authHeader.startsWith("Bearer ")) {
                throw new AccessDeniedException("Missing or invalid WebSocket Authorization header");
            }

            String token = authHeader.substring(7).trim();
            String username;
            try {
                username = jwtUtil.extractUsername(token);
            } catch (Exception ex) {
                throw new AccessDeniedException("Invalid or expired JWT token");
            }

            UserDetails userDetails = userDetailsService.loadUserByUsername(username);
            if (!jwtUtil.validateToken(token, userDetails.getUsername())) {
                throw new AccessDeniedException("JWT token validation failed");
            }

            UsernamePasswordAuthenticationToken authentication =
                    new UsernamePasswordAuthenticationToken(userDetails, null, userDetails.getAuthorities());
            accessor.setUser(authentication);

            String sessionId = firstNativeHeader(accessor, "X-Device-Session-Id");
            String deviceLabel = firstNativeHeader(accessor, "X-Device-Label");
            Map<String, Object> sessionAttrs = accessor.getSessionAttributes();
            if (sessionAttrs != null) {
                sessionAttrs.put("userEmail", userDetails.getUsername());
                if (sessionId != null && !sessionId.isBlank()) {
                    sessionAttrs.put("deviceSessionId", sessionId.trim());
                }
            }
            if (sessionId != null && !sessionId.isBlank()) {
                activeDeviceSessionService.markWebSocketConnected(userDetails.getUsername(), sessionId, deviceLabel);
            }
        } else if (StompCommand.SUBSCRIBE.equals(command)) {
            Principal user = accessor.getUser();
            if (user == null) {
                throw new AccessDeniedException("Unauthenticated WebSocket subscription rejected");
            }
            String destination = accessor.getDestination();
            if (destination == null || destination.isBlank()) {
                throw new AccessDeniedException("Subscription destination is required");
            }

            if (destination.equals("/user/queue/sync") || destination.startsWith("/user/queue/")) {
                return message;
            }

            if (destination.startsWith("/topic/workspace/")) {
                String idPart = destination.substring("/topic/workspace/".length()).trim();
                Long workspaceId;
                try {
                    workspaceId = Long.parseLong(idPart);
                } catch (NumberFormatException ex) {
                    throw new AccessDeniedException("Invalid workspace subscription identifier");
                }

                WorkspaceState workspace = workspaceStateRepository.findByIdWithUser(workspaceId)
                        .orElseThrow(() -> new AccessDeniedException("Workspace not found"));

                if (!workspace.getUser().getEmail().equalsIgnoreCase(user.getName())) {
                    throw new AccessDeniedException("Forbidden: cannot subscribe to another user's workspace");
                }
                return message;
            }

            throw new AccessDeniedException("Unauthorized subscription destination: " + destination);
        } else if (StompCommand.SEND.equals(command)) {
            if (accessor.getUser() == null) {
                throw new AccessDeniedException("Unauthenticated WebSocket message rejected");
            }
        }

        return message;
    }

    private String firstNativeHeader(StompHeaderAccessor accessor, String headerName) {
        List<String> values = accessor.getNativeHeader(headerName);
        if (values == null || values.isEmpty()) {
            return null;
        }
        return values.get(0);
    }
}
