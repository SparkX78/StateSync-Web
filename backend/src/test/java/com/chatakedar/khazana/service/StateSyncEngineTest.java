package com.chatakedar.khazana.service;

import com.chatakedar.khazana.dto.CartDTO;
import com.chatakedar.khazana.dto.statesync.*;
import com.chatakedar.khazana.entity.*;
import com.chatakedar.khazana.enums.SnapshotType;
import com.chatakedar.khazana.exception.BadRequestException;
import com.chatakedar.khazana.exception.ConflictException;
import com.chatakedar.khazana.exception.ForbiddenException;
import com.chatakedar.khazana.repository.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.test.util.ReflectionTestUtils;

import java.lang.reflect.Proxy;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.atomic.AtomicLong;

import static org.junit.jupiter.api.Assertions.*;

class StateSyncEngineTest {

    private StateDiffEngine diffEngine;
    private StateSyncService stateSyncService;

    private Map<Long, User> usersById;
    private Map<String, User> usersByEmail;
    private Map<Long, WorkspaceState> workspaces;
    private Map<Long, StateSnapshot> snapshots;
    private List<StateChange> changes;
    private List<RecoveryHistory> recoveries;
    private Map<Long, Restaurant> restaurants;
    private Map<Long, Address> addresses;
    private CartDTO liveCartStub;

    private AtomicLong wsSeq;
    private AtomicLong snapSeq;
    private AtomicLong changeSeq;
    private AtomicLong recSeq;

    private User userAlice;
    private User userBob;

    @BeforeEach
    void setUp() {
        diffEngine = new StateDiffEngine(new ObjectMapper());
        usersById = new HashMap<>();
        usersByEmail = new HashMap<>();
        workspaces = new HashMap<>();
        snapshots = new LinkedHashMap<>();
        changes = new ArrayList<>();
        recoveries = new ArrayList<>();
        restaurants = new HashMap<>();
        addresses = new HashMap<>();

        wsSeq = new AtomicLong(1);
        snapSeq = new AtomicLong(1);
        changeSeq = new AtomicLong(1);
        recSeq = new AtomicLong(1);

        userAlice = new User("Alice", "alice@example.com", "hash", null);
        userAlice.setId(1L);
        userAlice.setEmailVerified(true);
        usersById.put(1L, userAlice);
        usersByEmail.put("alice@example.com", userAlice);

        userBob = new User("Bob", "bob@example.com", "hash", null);
        userBob.setId(2L);
        userBob.setEmailVerified(true);
        usersById.put(2L, userBob);
        usersByEmail.put("bob@example.com", userBob);

        Restaurant r1 = new Restaurant();
        r1.setId(3L);
        r1.setName("Spice Villa");
        r1.setIsOpen(true);
        r1.setDeliveryFee(new BigDecimal("40.00"));
        restaurants.put(3L, r1);

        Address addr5 = new Address();
        addr5.setId(5L);
        addr5.setUser(userAlice);
        addresses.put(5L, addr5);

        liveCartStub = new CartDTO();
        liveCartStub.setId(12L);
        liveCartStub.setRestaurantId(3L);
        liveCartStub.setTotalItems(0);

        UserRepository userRepo = (UserRepository) Proxy.newProxyInstance(
                UserRepository.class.getClassLoader(),
                new Class[]{UserRepository.class},
                (p, m, args) -> switch (m.getName()) {
                    case "findByEmail" -> Optional.ofNullable(usersByEmail.get(args[0]));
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

        RecoveryHistoryRepository recRepo = (RecoveryHistoryRepository) Proxy.newProxyInstance(
                RecoveryHistoryRepository.class.getClassLoader(),
                new Class[]{RecoveryHistoryRepository.class},
                (p, m, args) -> switch (m.getName()) {
                    case "save" -> {
                        RecoveryHistory rh = (RecoveryHistory) args[0];
                        if (rh.getId() == null) {
                            rh.setId(recSeq.getAndIncrement());
                            rh.setCreatedAt(LocalDateTime.now());
                        }
                        recoveries.add(rh);
                        yield rh;
                    }
                    default -> throw new UnsupportedOperationException(m.getName());
                }
        );

        RestaurantRepository restRepo = (RestaurantRepository) Proxy.newProxyInstance(
                RestaurantRepository.class.getClassLoader(),
                new Class[]{RestaurantRepository.class},
                (p, m, args) -> switch (m.getName()) {
                    case "findById" -> Optional.ofNullable(restaurants.get(args[0]));
                    default -> throw new UnsupportedOperationException(m.getName());
                }
        );

        AddressRepository addrRepo = (AddressRepository) Proxy.newProxyInstance(
                AddressRepository.class.getClassLoader(),
                new Class[]{AddressRepository.class},
                (p, m, args) -> switch (m.getName()) {
                    case "findByIdAndUserId" -> Optional.ofNullable(addresses.get(args[0]))
                            .filter(a -> a.getUser().getId().equals(args[1]));
                    default -> throw new UnsupportedOperationException(m.getName());
                }
        );

        CartService cartServiceStub = new CartService(null, null, null, null) {
            @Override
            public CartDTO getCartForUser(String email) {
                return liveCartStub;
            }
        };

        stateSyncService = new StateSyncService(
                wsRepo, snapRepo, changeRepo, recRepo, userRepo, restRepo, addrRepo, cartServiceStub, diffEngine
        );
        ReflectionTestUtils.setField(stateSyncService, "checkpointInterval", 5);
    }

    private Map<String, Object> buildState(String route, Long restId, String cat, List<Long> cartItems, Long addrId) {
        Map<String, Object> nav = new LinkedHashMap<>();
        nav.put("currentRoute", route);
        nav.put("selectedRestaurantId", restId);
        nav.put("activeCategory", cat);

        Map<String, Object> ord = new LinkedHashMap<>();
        ord.put("selectedRestaurantId", restId);
        ord.put("cartId", 12L);
        ord.put("cartItemIds", cartItems);
        ord.put("currentStage", route.equals("/checkout") ? "CHECKOUT" : "MENU");

        Map<String, Object> chk = new LinkedHashMap<>();
        chk.put("step", addrId != null ? "PAYMENT" : "ADDRESS");
        chk.put("selectedAddressId", addrId);
        chk.put("paymentMethod", "CASH_ON_DELIVERY");
        chk.put("completed", false);

        Map<String, Object> ui = new LinkedHashMap<>();
        ui.put("searchQuery", "");
        ui.put("scrollPosition", 100);

        Map<String, Object> root = new LinkedHashMap<>();
        root.put("schemaVersion", 1);
        root.put("navigation", nav);
        root.put("ordering", ord);
        root.put("checkout", chk);
        root.put("ui", ui);
        return root;
    }

    @Test
    void diffEngineComputesAppliesAndSanitizesSecrets() {
        Map<String, Object> prev = buildState("/restaurants/3", 3L, "Starters", List.of(21L), null);
        prev.put("password", "shouldBeStripped");
        Map<String, Object> sanitizedPrev = diffEngine.sanitizeAndCopy(prev);
        assertFalse(sanitizedPrev.containsKey("password"));

        Map<String, Object> curr = buildState("/checkout", 3L, "Main Course", List.of(21L, 22L), 5L);
        List<Map<String, Object>> diff = diffEngine.computeDiff(sanitizedPrev, curr);
        assertFalse(diff.isEmpty());

        Map<String, Object> reconstructed = diffEngine.applyDiff(sanitizedPrev, diff);
        assertTrue(diffEngine.areMeaningfullyEqual(curr, reconstructed));
    }

    @Test
    void captureCreatesInitialFullDeltasPeriodicCheckpointAndReconstructsHistory() {
        // v1 -> FULL
        CaptureStateRequest r1 = new CaptureStateRequest();
        r1.setCaptureReason("OPEN_HOME");
        r1.setStateData(buildState("/", null, "All", List.of(), null));
        CaptureStateResponse res1 = stateSyncService.captureState("alice@example.com", r1);
        assertEquals(1L, res1.getVersion());
        assertEquals(SnapshotType.FULL, res1.getSnapshotType());

        // Redundant identical capture -> skipped (still v1)
        CaptureStateRequest r1Dup = new CaptureStateRequest();
        r1Dup.setExpectedVersion(1L);
        r1Dup.setStateData(buildState("/", null, "All", List.of(), null));
        CaptureStateResponse resDup = stateSyncService.captureState("alice@example.com", r1Dup);
        assertFalse(resDup.isChanged());
        assertEquals(1L, resDup.getVersion());

        // v2..v5 -> DELTA
        CaptureStateResponse res2 = captureStep(1L, "/restaurants/3", 3L, "Starters", List.of(), null, "OPEN_RESTAURANT");
        assertEquals(SnapshotType.DELTA, res2.getSnapshotType());
        CaptureStateResponse res3 = captureStep(2L, "/restaurants/3", 3L, "Main Course", List.of(21L), null, "ADD_ITEM");
        assertEquals(SnapshotType.DELTA, res3.getSnapshotType());
        CaptureStateResponse res4 = captureStep(3L, "/cart", 3L, "Main Course", List.of(21L, 22L), null, "OPEN_CART");
        assertEquals(SnapshotType.DELTA, res4.getSnapshotType());
        CaptureStateResponse res5 = captureStep(4L, "/checkout", 3L, "Main Course", List.of(21L, 22L), null, "OPEN_CHECKOUT");
        assertEquals(SnapshotType.DELTA, res5.getSnapshotType());

        // v6 -> periodic FULL checkpoint (interval = 5: 6 - 1 >= 5)
        CaptureStateResponse res6 = captureStep(5L, "/checkout", 3L, "Main Course", List.of(21L, 22L), 5L, "SELECT_ADDRESS");
        assertEquals(6L, res6.getVersion());
        assertEquals(SnapshotType.FULL, res6.getSnapshotType());

        // Historical reconstruction for DELTA v3
        SnapshotDetailDTO v3Detail = stateSyncService.getSnapshotById("alice@example.com", res3.getSnapshotId());
        assertEquals(3L, v3Detail.getVersion());
        @SuppressWarnings("unchecked")
        Map<String, Object> v3Nav = (Map<String, Object>) v3Detail.getReconstructedState().get("navigation");
        assertEquals("/restaurants/3", v3Nav.get("currentRoute"));
        assertEquals("Main Course", v3Nav.get("activeCategory"));

        // Stale version conflict rejected
        assertThrows(ConflictException.class,
                () -> captureStep(2L, "/cart", 3L, "All", List.of(), null, "STALE_WRITE"));

        // Unsupported schemaVersion rejected
        CaptureStateRequest invalidReq = new CaptureStateRequest();
        invalidReq.setStateData(Map.of("schemaVersion", 99));
        assertThrows(BadRequestException.class, () -> stateSyncService.captureState("alice@example.com", invalidReq));

        // Cross-user access rejected
        assertThrows(ForbiddenException.class, () -> stateSyncService.getSnapshotById("bob@example.com", res6.getSnapshotId()));
        assertThrows(ForbiddenException.class, () -> stateSyncService.recoverSnapshot("bob@example.com", res6.getSnapshotId(), null));
    }

    @Test
    void recoveryHandlesDeletedAddressAndEmptyCartGracefully() {
        CaptureStateResponse res1 = captureStep(null, "/checkout", 3L, "Main Course", List.of(21L), 5L, "CHECKOUT_ADDRESS");
        // Delete address #5 and leave live cart empty
        addresses.remove(5L);
        liveCartStub.setTotalItems(0);

        RecoverStateResponse recovered = stateSyncService.recoverSnapshot(
                "alice@example.com", res1.getSnapshotId(), new RecoverStateRequest("TEST_RECOVERY")
        );
        assertEquals("PARTIAL_SUCCESS", recovered.getRecoveryStatus());
        assertFalse(recovered.getWarnings().isEmpty());
        assertEquals(1, recoveries.size());

        @SuppressWarnings("unchecked")
        Map<String, Object> chk = (Map<String, Object>) recovered.getReconstructedState().get("checkout");
        assertNull(chk.get("selectedAddressId"));
        assertEquals(false, chk.get("completed"));
    }

    private CaptureStateResponse captureStep(Long expectedVersion, String route, Long restId, String cat,
                                             List<Long> items, Long addrId, String reason) {
        CaptureStateRequest req = new CaptureStateRequest();
        req.setExpectedVersion(expectedVersion);
        req.setCaptureReason(reason);
        req.setStateData(buildState(route, restId, cat, items, addrId));
        return stateSyncService.captureState("alice@example.com", req);
    }
}
