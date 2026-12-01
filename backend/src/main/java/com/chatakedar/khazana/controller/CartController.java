package com.chatakedar.khazana.controller;

import com.chatakedar.khazana.dto.AddToCartRequest;
import com.chatakedar.khazana.dto.ApiResponse;
import com.chatakedar.khazana.dto.CartDTO;
import com.chatakedar.khazana.dto.UpdateCartItemRequest;
import com.chatakedar.khazana.service.CartService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/cart")
public class CartController {

    private final CartService cartService;

    public CartController(CartService cartService) {
        this.cartService = cartService;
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
            @RequestParam(defaultValue = "false") boolean replaceIfConflict) {
        CartDTO cart = cartService.addItemToCart(userDetails.getUsername(), request, replaceIfConflict);
        return ResponseEntity.ok(ApiResponse.success("Item added to cart", cart));
    }

    @PutMapping("/items/{id}")
    public ResponseEntity<ApiResponse<CartDTO>> updateItemQuantity(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long id,
            @Valid @RequestBody UpdateCartItemRequest request) {
        CartDTO cart = cartService.updateItemQuantity(userDetails.getUsername(), id, request);
        return ResponseEntity.ok(ApiResponse.success("Cart updated", cart));
    }

    @DeleteMapping("/items/{id}")
    public ResponseEntity<ApiResponse<CartDTO>> removeItemFromCart(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long id) {
        CartDTO cart = cartService.removeItemFromCart(userDetails.getUsername(), id);
        return ResponseEntity.ok(ApiResponse.success("Item removed from cart", cart));
    }

    @DeleteMapping
    public ResponseEntity<ApiResponse<CartDTO>> clearCart(@AuthenticationPrincipal UserDetails userDetails) {
        CartDTO cart = cartService.clearCart(userDetails.getUsername());
        return ResponseEntity.ok(ApiResponse.success("Cart cleared", cart));
    }
}
