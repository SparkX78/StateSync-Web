package com.chatakedar.khazana.controller;

import com.chatakedar.khazana.dto.AddToCartRequest;
import com.chatakedar.khazana.dto.ApiResponse;
import com.chatakedar.khazana.dto.CartDTO;
import com.chatakedar.khazana.dto.UpdateCartItemRequest;
import com.chatakedar.khazana.dto.statesync.WorkspaceConflictDTO;
import com.chatakedar.khazana.entity.CartItem;
import com.chatakedar.khazana.entity.User;
import com.chatakedar.khazana.entity.WorkspaceState;
import com.chatakedar.khazana.exception.ConflictException;
import com.chatakedar.khazana.repository.CartItemRepository;
import com.chatakedar.khazana.repository.UserRepository;
import com.chatakedar.khazana.repository.WorkspaceStateRepository;
import com.chatakedar.khazana.service.CartService;
import com.chatakedar.khazana.service.ConflictDetectionService;
import com.chatakedar.khazana.service.StateDiffEngine;
import com.chatakedar.khazana.service.StateSyncService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/cart")
public class CartController {

    private final CartService cartService;
    private UserRepository userRepository;
    private WorkspaceStateRepository workspaceStateRepository;
    private CartItemRepository cartItemRepository;
    private StateSyncService stateSyncService;
    private StateDiffEngine stateDiffEngine;
    private ConflictDetectionService conflictDetectionService;

    public CartController(CartService cartService) {
        this.cartService = cartService;
    }

    @Autowired(required = false)
    public void setCrossDeviceDependencies(UserRepository userRepository,
                                           WorkspaceStateRepository workspaceStateRepository,
                                           CartItemRepository cartItemRepository,
                                           StateSyncService stateSyncService,
                                           StateDiffEngine stateDiffEngine,
                                           ConflictDetectionService conflictDetectionService) {
        this.userRepository = userRepository;
        this.workspaceStateRepository = workspaceStateRepository;
        this.cartItemRepository = cartItemRepository;
        this.stateSyncService = stateSyncService;
        this.stateDiffEngine = stateDiffEngine;
        this.conflictDetectionService = conflictDetectionService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<CartDTO>> getCart(@AuthenticationPrincipal UserDetails userDetails) {
        CartDTO cart = cartService.getCartForUser(userDetails.getUsername());
        return ResponseEntity.ok(ApiResponse.success(cart));
    }

    @PostMapping("/items")
    public ResponseEntity<ApiResponse<CartDTO>> addItemToCart(
            @AuthenticationPrincipal UserDetails userDetails,
            @Valid @RequestBody AddToCartRequest request,
            @RequestParam(defaultValue = "false") boolean replaceIfConflict,
            @RequestHeader(value = "X-Workspace-Base-Version", required = false) Long baseVersion,
            @RequestHeader(value = "X-Device-Session-Id", required = false) String sessionId,
            @RequestHeader(value = "X-Device-Label", required = false) String deviceLabel) {
        checkStaleCartWrite(userDetails.getUsername(), baseVersion, sessionId, deviceLabel,
                "ADD", request.getMenuItemId(), null, request.getQuantity());
        CartDTO cart = cartService.addItemToCart(userDetails.getUsername(), request, replaceIfConflict);
        return ResponseEntity.ok(ApiResponse.success("Item added to cart", cart));
    }

    @PutMapping("/items/{id}")
    public ResponseEntity<ApiResponse<CartDTO>> updateItemQuantity(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long id,
            @Valid @RequestBody UpdateCartItemRequest request,
            @RequestHeader(value = "X-Workspace-Base-Version", required = false) Long baseVersion,
            @RequestHeader(value = "X-Device-Session-Id", required = false) String sessionId,
            @RequestHeader(value = "X-Device-Label", required = false) String deviceLabel) {
        checkStaleCartWrite(userDetails.getUsername(), baseVersion, sessionId, deviceLabel,
                "UPDATE", null, id, request.getQuantity());
        CartDTO cart = cartService.updateItemQuantity(userDetails.getUsername(), id, request);
        return ResponseEntity.ok(ApiResponse.success("Cart updated", cart));
    }

    @DeleteMapping("/items/{id}")
    public ResponseEntity<ApiResponse<CartDTO>> removeItemFromCart(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long id,
            @RequestHeader(value = "X-Workspace-Base-Version", required = false) Long baseVersion,
            @RequestHeader(value = "X-Device-Session-Id", required = false) String sessionId,
            @RequestHeader(value = "X-Device-Label", required = false) String deviceLabel) {
        checkStaleCartWrite(userDetails.getUsername(), baseVersion, sessionId, deviceLabel,
                "REMOVE", null, id, 0);
        CartDTO cart = cartService.removeItemFromCart(userDetails.getUsername(), id);
        return ResponseEntity.ok(ApiResponse.success("Item removed from cart", cart));
    }

    @DeleteMapping
    public ResponseEntity<ApiResponse<CartDTO>> clearCart(
            @AuthenticationPrincipal UserDetails userDetails,
            @RequestHeader(value = "X-Workspace-Base-Version", required = false) Long baseVersion,
            @RequestHeader(value = "X-Device-Session-Id", required = false) String sessionId,
            @RequestHeader(value = "X-Device-Label", required = false) String deviceLabel) {
        checkStaleCartWrite(userDetails.getUsername(), baseVersion, sessionId, deviceLabel,
                "CLEAR", null, null, 0);
        CartDTO cart = cartService.clearCart(userDetails.getUsername());
        return ResponseEntity.ok(ApiResponse.success("Cart cleared", cart));
    }

    @SuppressWarnings("unchecked")
    private void checkStaleCartWrite(String email, Long baseVersion, String sessionId, String deviceLabel,
                                     String action, Long menuItemId, Long cartItemId, Integer quantity) {
        if (baseVersion == null || baseVersion <= 0 || userRepository == null || workspaceStateRepository == null
                || stateSyncService == null || conflictDetectionService == null || stateDiffEngine == null) {
            return;
        }
        User user = userRepository.findByEmail(email.trim().toLowerCase(Locale.ROOT)).orElse(null);
        if (user == null) return;

        Optional<WorkspaceState> wsOpt = workspaceStateRepository.findByUserIdAndWorkspaceKey(user.getId(), "chatakedar-web");
        if (wsOpt.isEmpty()) return;

        WorkspaceState ws = wsOpt.get();
        if (ws.getCurrentVersion() <= baseVersion) {
            return;
        }

        // Server is ahead of client's base version! Synthesize intended state and record conflict without overwriting DB cart
        Map<String, Object> baseState;
        try {
            baseState = stateSyncService.reconstructStateAtVersion(ws.getId(), baseVersion);
        } catch (Exception ignored) {
            baseState = stateSyncService.reconstructStateAtVersion(ws.getId(), ws.getCurrentVersion());
        }
        Map<String, Object> localState = stateDiffEngine.sanitizeAndCopy(baseState);
        Map<String, Object> ord = localState.get("ordering") instanceof Map<?, ?> rawOrd
                ? (Map<String, Object>) rawOrd
                : new LinkedHashMap<>();
        localState.put("ordering", ord);
        Map<String, Object> qtyMap = ord.get("itemQuantities") instanceof Map<?, ?> rawQty
                ? new LinkedHashMap<>((Map<String, Object>) rawQty)
                : new LinkedHashMap<>();
        ord.put("itemQuantities", qtyMap);

        Long resolvedMenuItemId = menuItemId;
        if (resolvedMenuItemId == null && cartItemId != null && cartItemRepository != null) {
            resolvedMenuItemId = cartItemRepository.findById(cartItemId)
                    .map(CartItem::getMenuItem)
                    .map(mi -> mi.getId())
                    .orElse(null);
        }

        if ("CLEAR".equals(action)) {
            qtyMap.clear();
        } else if (resolvedMenuItemId != null) {
            String key = String.valueOf(resolvedMenuItemId);
            if ("ADD".equals(action) && quantity != null) {
                Object existingObj = qtyMap.get(key);
                int existing = existingObj instanceof Number n ? n.intValue() : 0;
                qtyMap.put(key, existing + quantity);
            } else if ("UPDATE".equals(action) && quantity != null) {
                if (quantity <= 0) qtyMap.remove(key);
                else qtyMap.put(key, quantity);
            } else if ("REMOVE".equals(action)) {
                qtyMap.remove(key);
            }
        }

        WorkspaceConflictDTO conflictDTO = conflictDetectionService.createConflictFromExternalPayload(
                email,
                "chatakedar-web",
                baseVersion,
                localState,
                sessionId,
                deviceLabel
        );
        throw new ConflictException(
                "Your cart was modified on another device (server v" + ws.getCurrentVersion() +
                        " vs your v" + baseVersion + "). Please review and resolve the conflict.",
                ws.getCurrentVersion(),
                conflictDTO
        );
    }
}
