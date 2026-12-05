package com.chatakedar.khazana.service;

import com.chatakedar.khazana.dto.CartDTO;
import com.chatakedar.khazana.dto.CartItemDTO;
import com.chatakedar.khazana.dto.statesync.*;
import com.chatakedar.khazana.entity.*;
import com.chatakedar.khazana.enums.ConflictStatus;
import com.chatakedar.khazana.enums.SnapshotType;
import com.chatakedar.khazana.exception.ForbiddenException;
import com.chatakedar.khazana.repository.*;
import com.chatakedar.khazana.security.CustomUserDetailsService;
import com.chatakedar.khazana.security.JwtUtil;
import com.chatakedar.khazana.security.WebSocketAuthInterceptor;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.messaging.Message;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.test.util.ReflectionTestUtils;

import java.lang.reflect.Proxy;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.atomic.AtomicLong;

import static org.junit.jupiter.api.Assertions.*;

class CrossDeviceSyncTest {

    private StateDiffEngine diffEngine;
    private StateSyncService stateSyncService;
    private ConflictDetectionService conflictDetectionService;
    private ConflictResolutionService conflictResolutionService;
    private ActiveDeviceSessionService activeDeviceSessionService;
    private WebSocketAuthInterceptor webSocketAuthInterceptor;
    private JwtUtil jwtUtil;

    private Map<Long, WorkspaceState> workspaces;
    private Map<Long, StateSnapshot> snapshots;
    private List<StateChange> changes;
    private Map<Long, WorkspaceConflict> conflicts;
    private Map<String, ActiveDeviceSession> sessions;
    private List<SyncOperationRecord> syncOps;
    private List<String> publishedDestinations;

    private User userAlice;
    private User userBob;
    private CartDTO liveCartStub;

    @BeforeEach
    void setUp() {
        diffEngine = new StateDiffEngine(new ObjectMapper());
        workspaces = new LinkedHashMap<>();
        snapshots = new LinkedHashMap<>();
        changes = new ArrayList<>();
        conflicts = new LinkedHashMap<>();
        sessions = new LinkedHashMap<>();
        syncOps = new ArrayList<>();
        publishedDestinations = new ArrayList<>();

        AtomicLong wsSeq = new AtomicLong(1);
        AtomicLong snapSeq = new AtomicLong(1);
        AtomicLong changeSeq = new AtomicLong(1);
        AtomicLong conflictSeq = new AtomicLong(1);
        AtomicLong sessSeq = new AtomicLong(1);
        AtomicLong syncOpSeq = new AtomicLong(1);

        userAlice = new User("Alice", "alice@example.com", "hash", null);
        userAlice.setId(1L);
        userAlice.setEmailVerified(true);

        userBob = new User("Bob", "bob@example.com", "hash", null);
        userBob.setId(2L);
        userBob.setEmailVerified(true);

        Map<String, User> usersByEmail = Map.of(
                "alice@example.com", userAlice,
                "bob@example.com", userBob
        );

        liveCartStub = new CartDTO();
        liveCartStub.setId(10L);
        liveCartStub.setRestaurantId(1L);
        liveCartStub.setItems(new ArrayList<>());

        UserRepository userRepo = (UserRepository) Proxy.newProxyInstance(
                UserRepository.class.getClassLoader(),
                new Class[]{UserRepository.class},
                (p, m, args) -> switch (m.getName()) {
                    case "findByEmail" -> Optional.ofNullable(usersByEmail.get(String.valueOf(args[0]).toLowerCase(Locale.ROOT)));
                    default -> throw new UnsupportedOperationException(m.getName());
                }
        );

        WorkspaceStateRepository wsRepo = (WorkspaceStateRepository) Proxy.newProxyInstance(
                WorkspaceStateRepository.class.getClassLoader(),
                new Class[]{WorkspaceStateRepository.class},
                (p, m, args) -> switch (m.getName()) {
                    case "findByUserIdAndWorkspaceKey" -> workspaces.values().stream()
                            .filter(w -> w.getUser().getId().equals(args[0]) && w.getWorkspaceKey().equals(args[1]))
                            .findFirst();
                    case "findById", "findByIdWithUser" -> Optional.ofNullable(workspaces.get(args[0]));
                    case "save" -> {
                        WorkspaceState w = (WorkspaceState) args[0];
                        if (w.getId() == null) {
                            w.setId(wsSeq.getAndIncrement());
                            w.setCreatedAt(LocalDateTime.now());
                        }
                        w.setUpdatedAt(LocalDateTime.now());
                        workspaces.put(w.getId(), w);
                        yield w;
                    }
                    default -> throw new UnsupportedOperationException(m.getName());
                }
        );

        StateSnapshotRepository snapRepo = (StateSnapshotRepository) Proxy.newProxyInstance(
                StateSnapshotRepository.class.getClassLoader(),
                new Class[]{StateSnapshotRepository.class},
                (p, m, args) -> switch (m.getName()) {
                    case "save" -> {
                        StateSnapshot s = (StateSnapshot) args[0];
                        if (s.getId() == null) {
                            s.setId(snapSeq.getAndIncrement());
                            s.setCreatedAt(LocalDateTime.now());
                        }
                        snapshots.put(s.getId(), s);
                        yield s;
                    }
                    case "findById" -> Optional.ofNullable(snapshots.get(args[0]));
                    case "findByWorkspaceIdAndVersion" -> snapshots.values().stream()
                            .filter(s -> s.getWorkspace().getId().equals(args[0]) && s.getVersion().equals(args[1]))
                            .findFirst();
                    case "findTopByWorkspaceIdOrderByVersionDesc" -> snapshots.values().stream()
                            .filter(s -> s.getWorkspace().getId().equals(args[0]))
                            .max(Comparator.comparingLong(StateSnapshot::getVersion));
                    case "findTopByWorkspaceIdAndSnapshotTypeAndVersionLessThanEqualOrderByVersionDesc" -> snapshots.values().stream()
                            .filter(s -> s.getWorkspace().getId().equals(args[0])
                                    && s.getSnapshotType() == args[1]
                                    && s.getVersion() <= (Long) args[2])
                            .max(Comparator.comparingLong(StateSnapshot::getVersion));
                    case "findByWorkspaceIdOrderByVersionDesc" -> {
                        List<StateSnapshot> list = snapshots.values().stream()
                                .filter(s -> s.getWorkspace().getId().equals(args[0]))
                                .sorted(Comparator.comparingLong(StateSnapshot::getVersion).reversed())
                                .toList();
                        yield new PageImpl<>(list, (Pageable) args[1], list.size());
                    }
                    case "countByWorkspaceId" -> snapshots.values().stream()
                            .filter(s -> s.getWorkspace().getId().equals(args[0]))
                            .count();
                    default -> throw new UnsupportedOperationException(m.getName());
                }
        );

        StateChangeRepository changeRepo = (StateChangeRepository) Proxy.newProxyInstance(
                StateChangeRepository.class.getClassLoader(),
                new Class[]{StateChangeRepository.class},
                (p, m, args) -> switch (m.getName()) {
                    case "save" -> {
                        StateChange c = (StateChange) args[0];
                        if (c.getId() == null) c.setId(changeSeq.getAndIncrement());
                        changes.add(c);
                        yield c;
                    }
                    case "findByWorkspaceIdAndToVersionGreaterThanAndToVersionLessThanEqualOrderByToVersionAsc" ->
                            changes.stream()
                                    .filter(c -> c.getWorkspace().getId().equals(args[0])
                                            && c.getToVersion() > (Long) args[1]
                                            && c.getToVersion() <= (Long) args[2])
                                    .sorted(Comparator.comparingLong(StateChange::getToVersion))
                                    .toList();
                    default -> throw new UnsupportedOperationException(m.getName());
                }
        );

        WorkspaceConflictRepository conflictRepo = (WorkspaceConflictRepository) Proxy.newProxyInstance(
                WorkspaceConflictRepository.class.getClassLoader(),
                new Class[]{WorkspaceConflictRepository.class},
                (p, m, args) -> switch (m.getName()) {
                    case "save" -> {
                        WorkspaceConflict c = (WorkspaceConflict) args[0];
                        if (c.getId() == null) {
                            c.setId(conflictSeq.getAndIncrement());
                            c.setCreatedAt(LocalDateTime.now());
                        }
                        conflicts.put(c.getId(), c);
                        yield c;
                    }
                    case "findById" -> Optional.ofNullable(conflicts.get(args[0]));
                    case "findByUserIdAndStatusOrderByCreatedAtDesc" -> conflicts.values().stream()
                            .filter(c -> c.getUser().getId().equals(args[0]) && c.getStatus() == args[1])
                            .toList();
                    case "findByUserIdOrderByCreatedAtDesc" -> conflicts.values().stream()
                            .filter(c -> c.getUser().getId().equals(args[0]))
                            .toList();
                    case "countByUserIdAndStatus" -> conflicts.values().stream()
                            .filter(c -> c.getUser().getId().equals(args[0]) && c.getStatus() == args[1])
                            .count();
                    case "findByWorkspaceIdAndStatus" -> conflicts.values().stream()
                            .filter(c -> c.getWorkspace().getId().equals(args[0]) && c.getStatus() == args[1])
                            .toList();
                    default -> throw new UnsupportedOperationException(m.getName());
                }
        );

        ActiveDeviceSessionRepository sessionRepo = (ActiveDeviceSessionRepository) Proxy.newProxyInstance(
                ActiveDeviceSessionRepository.class.getClassLoader(),
                new Class[]{ActiveDeviceSessionRepository.class},
                (p, m, args) -> switch (m.getName()) {
                    case "findBySessionId" -> Optional.ofNullable(sessions.get(args[0]));
                    case "findByUserIdOrderByLastActivityAtDesc" -> sessions.values().stream()
                            .filter(s -> s.getUser().getId().equals(args[0]))
                            .sorted(Comparator.comparing(ActiveDeviceSession::getLastActivityAt).reversed())
                            .toList();
                    case "save" -> {
                        ActiveDeviceSession s = (ActiveDeviceSession) args[0];
                        if (s.getId() == null) {
                            s.setId(sessSeq.getAndIncrement());
                            s.setCreatedAt(LocalDateTime.now());
                        }
                        sessions.put(s.getSessionId(), s);
                        yield s;
                    }
                    default -> throw new UnsupportedOperationException(m.getName());
                }
        );

        SyncOperationRepository syncOpRepo = (SyncOperationRepository) Proxy.newProxyInstance(
                SyncOperationRepository.class.getClassLoader(),
                new Class[]{SyncOperationRepository.class},
                (p, m, args) -> switch (m.getName()) {
                    case "save" -> {
                        SyncOperationRecord r = (SyncOperationRecord) args[0];
                        if (r.getId() == null) {
                            r.setId(syncOpSeq.getAndIncrement());
                            r.setCreatedAt(LocalDateTime.now());
                        }
                        syncOps.add(r);
                        yield r;
                    }
                    default -> throw new UnsupportedOperationException(m.getName());
                }
        );

        MenuItem menuItem1 = new MenuItem();
        menuItem1.setId(1L);
        menuItem1.setName("Paneer Tikka");

        MenuItemRepository menuRepo = (MenuItemRepository) Proxy.newProxyInstance(
                MenuItemRepository.class.getClassLoader(),
                new Class[]{MenuItemRepository.class},
                (p, m, args) -> switch (m.getName()) {
                    case "findById" -> args[0].equals(1L) ? Optional.of(menuItem1) : Optional.empty();
                    default -> throw new UnsupportedOperationException(m.getName());
                }
        );

        RecoveryHistoryRepository recRepo = (RecoveryHistoryRepository) Proxy.newProxyInstance(
                RecoveryHistoryRepository.class.getClassLoader(),
                new Class[]{RecoveryHistoryRepository.class},
                (p, m, args) -> null
        );
        RestaurantRepository restRepo = (RestaurantRepository) Proxy.newProxyInstance(
                RestaurantRepository.class.getClassLoader(),
                new Class[]{RestaurantRepository.class},
                (p, m, args) -> Optional.empty()
        );
        AddressRepository addrRepo = (AddressRepository) Proxy.newProxyInstance(
                AddressRepository.class.getClassLoader(),
                new Class[]{AddressRepository.class},
                (p, m, args) -> Optional.empty()
        );

        CartService cartServiceStub = new CartService(null, null, null, null) {
            @Override
            public CartDTO getCartForUser(String email) {
                return liveCartStub;
            }

            @Override
            public CartDTO reconcileCartFromQuantities(String email, Long targetRestaurantId, Map<Long, Integer> targetQuantities) {
                liveCartStub.setRestaurantId(targetRestaurantId);
                List<CartItemDTO> items = new ArrayList<>();
                int total = 0;
                for (Map.Entry<Long, Integer> e : targetQuantities.entrySet()) {
                    items.add(new CartItemDTO(100L + e.getKey(), e.getKey(), "Item " + e.getKey(), "", new BigDecimal("200"), e.getValue(), new BigDecimal("200")));
                    total += e.getValue();
                }
                liveCartStub.setItems(items);
                liveCartStub.setTotalItems(total);
                return liveCartStub;
            }
        };

        SimpMessagingTemplate messagingStub = new SimpMessagingTemplate((message, timeout) -> true) {
            @Override
            public void convertAndSend(String destination, Object payload) {
                publishedDestinations.add(destination);
            }

            @Override
            public void convertAndSendToUser(String user, String destination, Object payload) {
                publishedDestinations.add("/user/" + user + destination);
            }
        };

        SyncEventPublisher publisher = new SyncEventPublisher(messagingStub, diffEngine);
        activeDeviceSessionService = new ActiveDeviceSessionService(sessionRepo, userRepo, wsRepo, conflictRepo);

        stateSyncService = new StateSyncService(
                wsRepo, snapRepo, changeRepo, recRepo, userRepo, restRepo, addrRepo, cartServiceStub, diffEngine
        );
        stateSyncService.setSyncEventPublisher(publisher);
        stateSyncService.setActiveDeviceSessionService(activeDeviceSessionService);
        ReflectionTestUtils.setField(stateSyncService, "checkpointInterval", 5);

        conflictDetectionService = new ConflictDetectionService(
                wsRepo, conflictRepo, userRepo, menuRepo, stateSyncService, diffEngine, publisher
        );
        conflictResolutionService = new ConflictResolutionService(
                conflictRepo, wsRepo, userRepo, addrRepo, syncOpRepo, cartServiceStub,
                stateSyncService, diffEngine, conflictDetectionService, publisher
        );

        jwtUtil = new JwtUtil();
        ReflectionTestUtils.setField(jwtUtil, "secret", "404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970");
        ReflectionTestUtils.setField(jwtUtil, "expiration", 3600000L);

        CustomUserDetailsService uds = new CustomUserDetailsService(userRepo);
        webSocketAuthInterceptor = new WebSocketAuthInterceptor(jwtUtil, uds, wsRepo, activeDeviceSessionService);
    }

    private Map<String, Object> buildState(String route, Long restId, String cat, Map<String, Integer> qtyMap, String search) {
        Map<String, Object> nav = new LinkedHashMap<>();
        nav.put("currentRoute", route);
        nav.put("selectedRestaurantId", restId);
        nav.put("activeCategory", cat);

        Map<String, Object> ord = new LinkedHashMap<>();
        ord.put("selectedRestaurantId", restId);
        ord.put("itemQuantities", new LinkedHashMap<>(qtyMap));
        ord.put("currentStage", "/checkout".equals(route) ? "CHECKOUT" : "MENU");

        Map<String, Object> chk = new LinkedHashMap<>();
        chk.put("step", "ADDRESS");
        chk.put("selectedAddressId", null);
        chk.put("completed", false);

        Map<String, Object> ui = new LinkedHashMap<>();
        ui.put("searchQuery", search);

        Map<String, Object> root = new LinkedHashMap<>();
        root.put("schemaVersion", 1);
        root.put("navigation", nav);
        root.put("ordering", ord);
        root.put("checkout", chk);
        root.put("ui", ui);
        return root;
    }

    @Test
    void detectsCartConflictAndResolvesDeterministicallyWithBroadcast() {
        // v1 baseline: Alice has item 1 qty=1
        CaptureStateRequest r1 = new CaptureStateRequest();
        r1.setExpectedVersion(0L);
        r1.setSessionId("sess_A");
        r1.setStateData(buildState("/checkout", 1L, "All", Map.of("1", 1), ""));
        CaptureStateResponse c1 = stateSyncService.captureState("alice@example.com", r1);
        assertEquals(1L, c1.getVersion());

        // Device A updates item 1 qty -> 4 (creates v2)
        CaptureStateRequest r2 = new CaptureStateRequest();
        r2.setExpectedVersion(1L);
        r2.setSessionId("sess_A");
        r2.setStateData(buildState("/checkout", 1L, "All", Map.of("1", 4), ""));
        CaptureStateResponse c2 = stateSyncService.captureState("alice@example.com", r2);
        assertEquals(2L, c2.getVersion());

        // Device B attempts stale update from v1 with item 1 qty -> 2 and item 2 qty -> 1
        CaptureStateRequest staleReq = new CaptureStateRequest();
        staleReq.setExpectedVersion(1L);
        staleReq.setSessionId("sess_B");
        staleReq.setDeviceLabel("Edge on Windows");
        staleReq.setStateData(buildState("/checkout", 1L, "All", Map.of("1", 2, "2", 1), ""));

        ConflictDetectionService.EvaluationResult eval =
                conflictDetectionService.evaluateStaleCapture("alice@example.com", staleReq);
        assertEquals(ConflictDetectionService.EvaluationResult.Outcome.CONFLICT_CREATED, eval.getOutcome());
        assertNotNull(eval.getConflict());
        assertEquals(1L, eval.getConflict().getLocalVersion());
        assertEquals(2L, eval.getConflict().getServerVersion());
        assertTrue(eval.getConflict().getAvailableStrategies().contains("MERGE_COMPATIBLE"));

        // Bob cannot access or resolve Alice's conflict
        assertThrows(ForbiddenException.class, () ->
                conflictResolutionService.getConflictById("bob@example.com", eval.getConflict().getId())
        );

        // Alice resolves via MERGE_COMPATIBLE: item 1 takes max(4, 2) = 4, item 2 preserved = 1
        ResolveConflictRequest resReq = new ResolveConflictRequest();
        resReq.setStrategy("MERGE_COMPATIBLE");
        resReq.setSessionId("sess_A");
        ResolveConflictResponse resolved = conflictResolutionService.resolveConflict(
                "alice@example.com", eval.getConflict().getId(), resReq
        );

        assertEquals("RESOLVED", resolved.getStatus());
        assertEquals(3L, resolved.getResolvedVersion());
        assertEquals(5, resolved.getLiveCart().getTotalItems()); // 4 + 1 = 5
        assertEquals(false, ((Map<?, ?>) resolved.getResolvedState().get("checkout")).get("completed"));
        assertTrue(publishedDestinations.stream().anyMatch(d -> d.contains("/topic/workspace/1")));
        assertEquals(1, syncOps.size());
        assertEquals("CONFLICT_RESOLVED", syncOps.get(0).getOperationType());
    }

    @Test
    void autoMergesIndependentNonConflictingChanges() {
        CaptureStateRequest r1 = new CaptureStateRequest();
        r1.setExpectedVersion(0L);
        r1.setStateData(buildState("/", null, "All", Collections.emptyMap(), ""));
        stateSyncService.captureState("alice@example.com", r1);

        // Device A changes searchQuery -> "Biryani" (v2)
        CaptureStateRequest r2 = new CaptureStateRequest();
        r2.setExpectedVersion(1L);
        r2.setStateData(buildState("/", null, "All", Collections.emptyMap(), "Biryani"));
        stateSyncService.captureState("alice@example.com", r2);

        // Device B from v1 only changes navigation.activeCategory -> "Starters" (no overlap!)
        CaptureStateRequest rB = new CaptureStateRequest();
        rB.setExpectedVersion(1L);
        rB.setStateData(buildState("/", null, "Starters", Collections.emptyMap(), ""));

        ConflictDetectionService.EvaluationResult eval =
                conflictDetectionService.evaluateStaleCapture("alice@example.com", rB);
        assertEquals(ConflictDetectionService.EvaluationResult.Outcome.AUTO_MERGED, eval.getOutcome());
        assertEquals(3L, eval.getCaptureResponse().getVersion());

        LatestStateResponse latest = stateSyncService.getLatestState("alice@example.com", "chatakedar-web");
        assertEquals("Starters", ((Map<?, ?>) latest.getStateData().get("navigation")).get("activeCategory"));
        assertEquals("Biryani", ((Map<?, ?>) latest.getStateData().get("ui")).get("searchQuery"));
    }

    @Test
    void webSocketAuthInterceptorEnforcesJwtAndWorkspaceOwnership() {
        // Create workspace #1 owned by Alice
        CaptureStateRequest r1 = new CaptureStateRequest();
        r1.setExpectedVersion(0L);
        r1.setStateData(buildState("/", null, "All", Collections.emptyMap(), ""));
        stateSyncService.captureState("alice@example.com", r1);

        // 1. Unauthenticated CONNECT rejected
        StompHeaderAccessor unauthAcc = StompHeaderAccessor.create(StompCommand.CONNECT);
        unauthAcc.setLeaveMutable(true);
        Message<byte[]> unauthMsg = MessageBuilder.createMessage(new byte[0], unauthAcc.getMessageHeaders());
        assertThrows(AccessDeniedException.class, () -> webSocketAuthInterceptor.preSend(unauthMsg, null));

        // 2. Valid JWT CONNECT succeeds for Bob
        String bobToken = jwtUtil.generateToken("bob@example.com");
        StompHeaderAccessor bobConnAcc = StompHeaderAccessor.create(StompCommand.CONNECT);
        bobConnAcc.setNativeHeader("Authorization", "Bearer " + bobToken);
        bobConnAcc.setSessionAttributes(new HashMap<>());
        bobConnAcc.setLeaveMutable(true);
        webSocketAuthInterceptor.preSend(MessageBuilder.createMessage(new byte[0], bobConnAcc.getMessageHeaders()), null);
        assertNotNull(bobConnAcc.getUser());
        assertEquals("bob@example.com", bobConnAcc.getUser().getName());

        // 3. Bob CANNOT subscribe to Alice's workspace #1
        StompHeaderAccessor bobSubAcc = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        bobSubAcc.setUser(bobConnAcc.getUser());
        bobSubAcc.setDestination("/topic/workspace/1");
        bobSubAcc.setLeaveMutable(true);
        Message<byte[]> bobSubMsg = MessageBuilder.createMessage(new byte[0], bobSubAcc.getMessageHeaders());
        assertThrows(AccessDeniedException.class, () -> webSocketAuthInterceptor.preSend(bobSubMsg, null));

        // 4. Alice CAN subscribe to her own workspace #1 and /user/queue/sync
        String aliceToken = jwtUtil.generateToken("alice@example.com");
        StompHeaderAccessor aliceConnAcc = StompHeaderAccessor.create(StompCommand.CONNECT);
        aliceConnAcc.setNativeHeader("Authorization", "Bearer " + aliceToken);
        aliceConnAcc.setSessionAttributes(new HashMap<>());
        aliceConnAcc.setLeaveMutable(true);
        webSocketAuthInterceptor.preSend(MessageBuilder.createMessage(new byte[0], aliceConnAcc.getMessageHeaders()), null);

        StompHeaderAccessor aliceSubWs = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        aliceSubWs.setUser(aliceConnAcc.getUser());
        aliceSubWs.setDestination("/topic/workspace/1");
        assertDoesNotThrow(() -> webSocketAuthInterceptor.preSend(
                MessageBuilder.createMessage(new byte[0], aliceSubWs.getMessageHeaders()), null));

        StompHeaderAccessor aliceSubUser = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        aliceSubUser.setUser(aliceConnAcc.getUser());
        aliceSubUser.setDestination("/user/queue/sync");
        assertDoesNotThrow(() -> webSocketAuthInterceptor.preSend(
                MessageBuilder.createMessage(new byte[0], aliceSubUser.getMessageHeaders()), null));
    }

    @Test
    void activeDeviceSessionTracksMultipleDevicesAndPreventsHijack() {
        HeartbeatRequest hb1 = new HeartbeatRequest();
        hb1.setSessionId("sess_laptop_1");
        hb1.setDeviceLabel("Chrome on Windows");
        hb1.setLastRoute("/checkout");
        hb1.setLastKnownVersion(2L);
        hb1.setWebsocketConnected(true);

        HeartbeatResponse res1 = activeDeviceSessionService.recordHeartbeat("alice@example.com", hb1);
        assertEquals(1, res1.getActiveDevices().size());
        assertTrue(res1.getActiveDevices().get(0).isCurrentDevice());

        HeartbeatRequest hb2 = new HeartbeatRequest();
        hb2.setSessionId("sess_phone_2");
        hb2.setDeviceLabel("Edge on Android");
        hb2.setLastRoute("/cart");
        hb2.setLastKnownVersion(2L);
        HeartbeatResponse res2 = activeDeviceSessionService.recordHeartbeat("alice@example.com", hb2);
        assertEquals(2, res2.getActiveDevices().size());

        // Bob cannot reuse Alice's sessionId
        HeartbeatRequest hijack = new HeartbeatRequest();
        hijack.setSessionId("sess_laptop_1");
        assertThrows(ForbiddenException.class, () ->
                activeDeviceSessionService.recordHeartbeat("bob@example.com", hijack));
    }
}
