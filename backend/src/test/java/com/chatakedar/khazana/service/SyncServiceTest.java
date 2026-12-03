package com.chatakedar.khazana.service;

import com.chatakedar.khazana.dto.AddToCartRequest;
import com.chatakedar.khazana.dto.AddressDTO;
import com.chatakedar.khazana.dto.CartDTO;
import com.chatakedar.khazana.dto.CartItemDTO;
import com.chatakedar.khazana.dto.statesync.*;
import com.chatakedar.khazana.entity.*;
import com.chatakedar.khazana.enums.SnapshotType;
import com.chatakedar.khazana.enums.SyncOperationStatus;
import com.chatakedar.khazana.exception.BadRequestException;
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

class SyncServiceTest {

    private SyncService syncService;
    private StateSyncService stateSyncService;

    private Map<String, User> usersByEmail;
    private Map<Long, WorkspaceState> workspaces;
    private Map<Long, StateSnapshot> snapshots;
    private List<StateChange> changes;
    private Map<String, SyncOperationRecord> syncOpsByOpId;
    private CartDTO liveCartStub;

    private AtomicLong wsSeq;
    private AtomicLong snapSeq;
    private AtomicLong changeSeq;
    private AtomicLong syncOpSeq;

    private User userAlice;
    private User userBob;

    @BeforeEach
    void setUp() {
        StateDiffEngine diffEngine = new StateDiffEngine(new ObjectMapper());
        usersByEmail = new HashMap<>();
        workspaces = new HashMap<>();
        snapshots = new LinkedHashMap<>();
        changes = new ArrayList<>();
        syncOpsByOpId = new LinkedHashMap<>();

        wsSeq = new AtomicLong(1);
        snapSeq = new AtomicLong(1);
        changeSeq = new AtomicLong(1);
        syncOpSeq = new AtomicLong(1);

        userAlice = new User("Alice", "alice@example.com", "hash", null);
        userAlice.setId(1L);
        usersByEmail.put("alice@example.com", userAlice);

        userBob = new User("Bob", "bob@example.com", "hash", null);
        userBob.setId(2L);
        usersByEmail.put("bob@example.com", userBob);

        liveCartStub = new CartDTO();
        liveCartStub.setId(10L);
        liveCartStub.setItems(new ArrayList<>());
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
                    case "findById" -> Optional.ofNullable(workspaces.get(args[0]));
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

        SyncOperationRepository syncOpRepo = (SyncOperationRepository) Proxy.newProxyInstance(
                SyncOperationRepository.class.getClassLoader(),
                new Class[]{SyncOperationRepository.class},
                (p, m, args) -> switch (m.getName()) {
                    case "findByOperationId" -> Optional.ofNullable(syncOpsByOpId.get(args[0]));
                    case "save" -> {
                        SyncOperationRecord r = (SyncOperationRecord) args[0];
                        if (r.getId() == null) {
                            r.setId(syncOpSeq.getAndIncrement());
                            r.setCreatedAt(LocalDateTime.now());
                        }
                        syncOpsByOpId.put(r.getOperationId(), r);
                        yield r;
                    }
                    case "countByWorkspaceIdAndStatus" -> syncOpsByOpId.values().stream()
                            .filter(r -> r.getWorkspace().getId().equals(args[0]) && r.getStatus() == args[1])
                            .count();
                    case "findByWorkspaceIdOrderByCreatedAtDesc" -> syncOpsByOpId.values().stream()
                            .filter(r -> r.getWorkspace().getId().equals(args[0]))
                            .sorted(Comparator.comparing(SyncOperationRecord::getCreatedAt).reversed())
                            .toList();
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
            public CartDTO addItemToCart(String email, AddToCartRequest request, boolean replaceIfConflict) {
                if (request.getMenuItemId() == 999L) {
                    throw new BadRequestException("Menu item not found");
                }
                CartItemDTO item = new CartItemDTO(
                        100L + request.getMenuItemId(),
                        request.getMenuItemId(),
                        "Item " + request.getMenuItemId(),
                        "",
                        new BigDecimal("150"),
                        request.getQuantity(),
                        new BigDecimal("150").multiply(BigDecimal.valueOf(request.getQuantity()))
                );
                liveCartStub.getItems().add(item);
                liveCartStub.setTotalItems(liveCartStub.getTotalItems() + request.getQuantity());
                return liveCartStub;
            }

            @Override
            public CartDTO updateItemQuantityForSync(String email, Long cartItemId, Long menuItemId, int quantity) {
                liveCartStub.getItems().stream()
                        .filter(i -> i.getMenuItemId().equals(menuItemId))
                        .findFirst()
                        .ifPresent(i -> i.setQuantity(quantity));
                return liveCartStub;
            }
        };

        AddressService addressServiceStub = new AddressService(null, null) {
            @Override
            public List<AddressDTO> getUserAddresses(String email) {
                return Collections.emptyList();
            }
        };

        stateSyncService = new StateSyncService(
                wsRepo, snapRepo, changeRepo, recRepo, userRepo, restRepo, addrRepo, cartServiceStub, diffEngine
        );
        ReflectionTestUtils.setField(stateSyncService, "checkpointInterval", 5);

        syncService = new SyncService(
                wsRepo, snapRepo, syncOpRepo, userRepo, cartServiceStub, addressServiceStub, stateSyncService, diffEngine
        );
    }

    @Test
    void pushSupportsIdempotencyPartialSuccessAndOrderBlocking() {
        SyncOperationItemRequest addOp = new SyncOperationItemRequest();
        addOp.setOperationId("op-1");
        addOp.setOperationType("ADD_CART_ITEM");
        addOp.setBaseVersion(0L);
        addOp.setOperationPayload(Map.of("menuItemId", 21, "quantity", 2));

        SyncOperationItemRequest blockedOrderOp = new SyncOperationItemRequest();
        blockedOrderOp.setOperationId("op-order-block");
        blockedOrderOp.setOperationType("CREATE_ORDER");
        blockedOrderOp.setBaseVersion(0L);
        blockedOrderOp.setOperationPayload(Map.of("addressId", 5));

        SyncOperationItemRequest stateOp = new SyncOperationItemRequest();
        stateOp.setOperationId("op-state-1");
        stateOp.setOperationType("UPDATE_WORKSPACE_STATE");
        stateOp.setBaseVersion(0L);
        stateOp.setOperationPayload(Map.of(
                "captureReason", "OFFLINE_CART_AND_CHECKOUT",
                "stateData", Map.of(
                        "schemaVersion", 1,
                        "navigation", Map.of("currentRoute", "/checkout", "selectedRestaurantId", 3),
                        "checkout", Map.of("step", "PAYMENT", "selectedAddressId", 5, "completed", true)
                )
        ));

        SyncPushRequest pushReq = new SyncPushRequest();
        pushReq.setWorkspaceKey("chatakedar-web");
        pushReq.setLastKnownServerVersion(0L);
        pushReq.setOperations(List.of(addOp, blockedOrderOp, stateOp));

        SyncPushResponse res = syncService.pushOperations("alice@example.com", pushReq);
        assertEquals("PARTIAL_SUCCESS", res.getOverallStatus());
        assertEquals(2, res.getProcessedCount());
        assertEquals(1, res.getFailedCount());
        assertEquals(1L, res.getServerVersion());
        assertEquals("PROCESSED", res.getResults().get(0).getStatus());
        assertEquals("FAILED", res.getResults().get(1).getStatus());
        assertEquals("PROCESSED", res.getResults().get(2).getStatus());

        // Verify checkout.completed was forced to false on server
        SyncPullResponse pull = syncService.pullChanges("alice@example.com", "chatakedar-web", 0L);
        @SuppressWarnings("unchecked")
        Map<String, Object> chk = (Map<String, Object>) pull.getStateData().get("checkout");
        assertEquals(false, chk.get("completed"));

        // Re-pushing op-1 must prevent duplicate execution
        SyncPushRequest dupReq = new SyncPushRequest();
        dupReq.setWorkspaceKey("chatakedar-web");
        dupReq.setLastKnownServerVersion(1L);
        dupReq.setOperations(List.of(addOp));
        SyncPushResponse dupRes = syncService.pushOperations("alice@example.com", dupReq);
        assertEquals("SUCCESS", dupRes.getOverallStatus());
        assertEquals(1, dupRes.getAlreadyProcessedCount());
        assertTrue(dupRes.getResults().get(0).isDuplicatePrevented());
        assertEquals(2, liveCartStub.getTotalItems()); // Not incremented to 4!

        // Acknowledge operations
        SyncAckRequest ackReq = new SyncAckRequest();
        ackReq.setWorkspaceKey("chatakedar-web");
        ackReq.setOperationIds(List.of("op-1", "op-state-1"));
        SyncAckResponse ackRes = syncService.acknowledgeOperations("alice@example.com", ackReq);
        assertEquals(2, ackRes.getAcknowledgedIds().size());

        SyncStatusResponse status = syncService.getSyncStatus("alice@example.com", "chatakedar-web");
        assertEquals("HAS_FAILURES", status.getSyncStatus());
        assertEquals(2L, status.getAcknowledgedOperationsCount());
        assertEquals(1L, status.getFailedOperationsCount());
    }

    @Test
    void pushRejectsStaleVersionAndCrossUserOperationId() {
        // Create initial server version v1
        SyncOperationItemRequest initOp = new SyncOperationItemRequest();
        initOp.setOperationId("op-init-1");
        initOp.setOperationType("UPDATE_WORKSPACE_STATE");
        initOp.setBaseVersion(0L);
        initOp.setOperationPayload(Map.of(
                "stateData", Map.of(
                        "schemaVersion", 1,
                        "navigation", Map.of("currentRoute", "/cart")
                )
        ));
        SyncPushRequest initPush = new SyncPushRequest();
        initPush.setLastKnownServerVersion(0L);
        initPush.setOperations(List.of(initOp));
        SyncPushResponse initRes = syncService.pushOperations("alice@example.com", initPush);
        assertEquals(1L, initRes.getServerVersion());

        // Stale push claiming lastKnownServerVersion = 0 when server is at 1 -> CONFLICT
        SyncOperationItemRequest staleOp = new SyncOperationItemRequest();
        staleOp.setOperationId("op-stale-1");
        staleOp.setOperationType("ADD_CART_ITEM");
        staleOp.setBaseVersion(0L);
        staleOp.setOperationPayload(Map.of("menuItemId", 22, "quantity", 1));
        SyncPushRequest stalePush = new SyncPushRequest();
        stalePush.setLastKnownServerVersion(0L);
        stalePush.setOperations(List.of(staleOp));
        SyncPushResponse staleRes = syncService.pushOperations("alice@example.com", stalePush);
        assertEquals("CONFLICT", staleRes.getOverallStatus());
        assertEquals(1, staleRes.getConflictCount());

        // Bob tries to push using Alice's operationId -> FAILED ownership check
        SyncPushRequest bobPush = new SyncPushRequest();
        bobPush.setLastKnownServerVersion(0L);
        bobPush.setOperations(List.of(initOp));
        SyncPushResponse bobRes = syncService.pushOperations("bob@example.com", bobPush);
        assertEquals("FAILED", bobRes.getOverallStatus());
        assertEquals("Operation ID belongs to a different user", bobRes.getResults().get(0).getErrorMessage());
    }
}
