package com.chatakedar.khazana.config;

import com.chatakedar.khazana.service.ActiveDeviceSessionService;
import org.springframework.context.ApplicationListener;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

import java.security.Principal;
import java.util.Map;

@Component
public class WebSocketSessionEventListener implements ApplicationListener<SessionDisconnectEvent> {

    private final ActiveDeviceSessionService activeDeviceSessionService;

    public WebSocketSessionEventListener(ActiveDeviceSessionService activeDeviceSessionService) {
        this.activeDeviceSessionService = activeDeviceSessionService;
    }

    @Override
    public void onApplicationEvent(SessionDisconnectEvent event) {
        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(event.getMessage());
        Map<String, Object> attrs = accessor.getSessionAttributes();
        Principal user = accessor.getUser();
        String email = user != null ? user.getName() : (attrs != null ? (String) attrs.get("userEmail") : null);
        String deviceSessionId = attrs != null ? (String) attrs.get("deviceSessionId") : null;
        if (deviceSessionId != null) {
            activeDeviceSessionService.markWebSocketDisconnected(email, deviceSessionId);
        }
    }
}
