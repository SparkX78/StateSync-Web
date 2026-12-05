package com.chatakedar.khazana.service;

import com.chatakedar.khazana.dto.AddToCartRequest;
import com.chatakedar.khazana.dto.CartDTO;
import com.chatakedar.khazana.dto.CartItemDTO;
import com.chatakedar.khazana.dto.UpdateCartItemRequest;
import com.chatakedar.khazana.entity.Cart;
import com.chatakedar.khazana.entity.CartItem;
import com.chatakedar.khazana.entity.MenuItem;
import com.chatakedar.khazana.entity.Restaurant;
import com.chatakedar.khazana.entity.User;
import com.chatakedar.khazana.exception.BadRequestException;
import com.chatakedar.khazana.exception.ResourceNotFoundException;
import com.chatakedar.khazana.repository.CartItemRepository;
import com.chatakedar.khazana.repository.CartRepository;
import com.chatakedar.khazana.repository.MenuItemRepository;
import com.chatakedar.khazana.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class CartService {

    private final CartRepository cartRepository;
    private final CartItemRepository cartItemRepository;
    private final MenuItemRepository menuItemRepository;
    private final UserRepository userRepository;

    public CartService(CartRepository cartRepository,
                       CartItemRepository cartItemRepository,
                       MenuItemRepository menuItemRepository,
                       UserRepository userRepository) {
        this.cartRepository = cartRepository;
        this.cartItemRepository = cartItemRepository;
        this.menuItemRepository = menuItemRepository;
        this.userRepository = userRepository;
    }

    private Cart getOrCreateUserCart(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with email: " + email));

        return cartRepository.findByUserId(user.getId())
                .orElseGet(() -> {
                    Cart newCart = new Cart(user);
                    return cartRepository.save(newCart);
                });
    }

    public CartDTO getCartForUser(String email) {
        Cart cart = getOrCreateUserCart(email);
        return mapToDTO(cart);
    }

    @Transactional
    public CartDTO addItemToCart(String email, AddToCartRequest request, boolean replaceIfConflict) {
        Cart cart = getOrCreateUserCart(email);
        MenuItem menuItem = menuItemRepository.findById(request.getMenuItemId())
                .orElseThrow(() -> new ResourceNotFoundException("Menu item not found with id: " + request.getMenuItemId()));

        if (!menuItem.getIsAvailable()) {
            throw new BadRequestException("Menu item is currently unavailable");
        }

        // Restaurant check
        if (cart.getRestaurant() != null && !cart.getItems().isEmpty()) {
            if (!cart.getRestaurant().getId().equals(menuItem.getRestaurant().getId())) {
                if (replaceIfConflict) {
                    cartItemRepository.deleteByCartId(cart.getId());
                    cart.getItems().clear();
                    cart.setRestaurant(menuItem.getRestaurant());
                } else {
                    throw new BadRequestException("CONFLICT_RESTAURANT: Your cart contains items from " +
                            cart.getRestaurant().getName() + ". Clear cart to order from " + menuItem.getRestaurant().getName());
                }
            }
        } else {
            cart.setRestaurant(menuItem.getRestaurant());
        }

        Optional<CartItem> existingItemOpt = cartItemRepository.findByCartIdAndMenuItemId(cart.getId(), menuItem.getId());
        if (existingItemOpt.isPresent()) {
            CartItem existingItem = existingItemOpt.get();
            existingItem.setQuantity(existingItem.getQuantity() + request.getQuantity());
            cartItemRepository.save(existingItem);
        } else {
            CartItem newItem = new CartItem(cart, menuItem, request.getQuantity(), menuItem.getPrice());
            cart.getItems().add(newItem);
            cartItemRepository.save(newItem);
        }

        cartRepository.save(cart);
        return mapToDTO(cart);
    }

    @Transactional
    public CartDTO updateItemQuantity(String email, Long cartItemId, UpdateCartItemRequest request) {
        Cart cart = getOrCreateUserCart(email);
        CartItem cartItem = cartItemRepository.findById(cartItemId)
                .orElseThrow(() -> new ResourceNotFoundException("Cart item not found with id: " + cartItemId));

        if (!cartItem.getCart().getId().equals(cart.getId())) {
            throw new BadRequestException("Cart item does not belong to user's cart");
        }

        if (request.getQuantity() <= 0) {
            cart.getItems().remove(cartItem);
            cartItemRepository.delete(cartItem);
        } else {
            cartItem.setQuantity(request.getQuantity());
            cartItemRepository.save(cartItem);
        }

        if (cart.getItems().isEmpty()) {
            cart.setRestaurant(null);
        }

        cartRepository.save(cart);
        return mapToDTO(cart);
    }

    @Transactional
    public CartDTO removeItemFromCart(String email, Long cartItemId) {
        Cart cart = getOrCreateUserCart(email);
        CartItem cartItem = cartItemRepository.findById(cartItemId)
                .orElseThrow(() -> new ResourceNotFoundException("Cart item not found with id: " + cartItemId));

        if (!cartItem.getCart().getId().equals(cart.getId())) {
            throw new BadRequestException("Cart item does not belong to user's cart");
        }

        cart.getItems().remove(cartItem);
        cartItemRepository.delete(cartItem);

        if (cart.getItems().isEmpty()) {
            cart.setRestaurant(null);
        }

        cartRepository.save(cart);
        return mapToDTO(cart);
    }

    @Transactional
    public CartDTO clearCart(String email) {
        Cart cart = getOrCreateUserCart(email);
        cartItemRepository.deleteByCartId(cart.getId());
        cart.getItems().clear();
        cart.setRestaurant(null);
        cartRepository.save(cart);
        return mapToDTO(cart);
    }

    /**
     * Resolves a cart item by cartItemId or menuItemId for offline synchronization,
     * since offline-created items may not yet know their server-assigned cartItemId.
     */
    @Transactional
    public CartDTO updateItemQuantityForSync(String email, Long cartItemId, Long menuItemId, int quantity) {
        Cart cart = getOrCreateUserCart(email);
        CartItem cartItem = resolveCartItemForSync(cart, cartItemId, menuItemId);
        if (cartItem == null) {
            if (quantity <= 0) {
                return mapToDTO(cart);
            }
            if (menuItemId != null) {
                AddToCartRequest addReq = new AddToCartRequest();
                addReq.setMenuItemId(menuItemId);
                addReq.setQuantity(quantity);
                return addItemToCart(email, addReq, false);
            }
            throw new ResourceNotFoundException("Cart item not found for quantity update");
        }

        if (quantity <= 0) {
            cart.getItems().remove(cartItem);
            cartItemRepository.delete(cartItem);
        } else {
            cartItem.setQuantity(quantity);
            cartItemRepository.save(cartItem);
        }

        if (cart.getItems().isEmpty()) {
            cart.setRestaurant(null);
        }

        cartRepository.save(cart);
        return mapToDTO(cart);
    }

    @Transactional
    public CartDTO removeItemForSync(String email, Long cartItemId, Long menuItemId) {
        Cart cart = getOrCreateUserCart(email);
        CartItem cartItem = resolveCartItemForSync(cart, cartItemId, menuItemId);
        if (cartItem == null) {
            // Item already removed; idempotent no-op
            return mapToDTO(cart);
        }

        cart.getItems().remove(cartItem);
        cartItemRepository.delete(cartItem);

        if (cart.getItems().isEmpty()) {
            cart.setRestaurant(null);
        }

        cartRepository.save(cart);
        return mapToDTO(cart);
    }

    /**
     * Reconciles PostgreSQL cart items to match an authoritative resolved state
     * (used during conflict resolution; never places orders or executes payments).
     */
    @Transactional
    public CartDTO reconcileCartFromQuantities(String email, Long targetRestaurantId, Map<Long, Integer> targetQuantities) {
        Cart cart = getOrCreateUserCart(email);
        cartItemRepository.deleteByCartId(cart.getId());
        cart.getItems().clear();

        if (targetQuantities == null || targetQuantities.isEmpty()) {
            cart.setRestaurant(null);
            cartRepository.save(cart);
            return mapToDTO(cart);
        }

        Restaurant resolvedRestaurant = null;
        for (Map.Entry<Long, Integer> entry : targetQuantities.entrySet()) {
            Long menuItemId = entry.getKey();
            Integer qty = entry.getValue();
            if (menuItemId == null || qty == null || qty <= 0) {
                continue;
            }
            Optional<MenuItem> itemOpt = menuItemRepository.findById(menuItemId);
            if (itemOpt.isEmpty() || Boolean.FALSE.equals(itemOpt.get().getIsAvailable())) {
                continue;
            }
            MenuItem menuItem = itemOpt.get();
            if (targetRestaurantId != null && !menuItem.getRestaurant().getId().equals(targetRestaurantId)) {
                continue;
            }
            if (resolvedRestaurant == null) {
                resolvedRestaurant = menuItem.getRestaurant();
            } else if (!resolvedRestaurant.getId().equals(menuItem.getRestaurant().getId())) {
                continue;
            }
            CartItem cartItem = new CartItem(cart, menuItem, qty, menuItem.getPrice());
            cart.getItems().add(cartItem);
            cartItemRepository.save(cartItem);
        }

        cart.setRestaurant(cart.getItems().isEmpty() ? null : resolvedRestaurant);
        cartRepository.save(cart);
        return mapToDTO(cart);
    }

    private CartItem resolveCartItemForSync(Cart cart, Long cartItemId, Long menuItemId) {
        if (cartItemId != null && cartItemId > 0) {
            Optional<CartItem> byId = cartItemRepository.findById(cartItemId);
            if (byId.isPresent() && byId.get().getCart().getId().equals(cart.getId())) {
                return byId.get();
            }
        }
        if (menuItemId != null && menuItemId > 0) {
            return cartItemRepository.findByCartIdAndMenuItemId(cart.getId(), menuItemId).orElse(null);
        }
        return null;
    }

    public CartDTO mapToDTO(Cart cart) {
        CartDTO dto = new CartDTO();
        dto.setId(cart.getId());

        if (cart.getRestaurant() != null) {
            dto.setRestaurantId(cart.getRestaurant().getId());
            dto.setRestaurantName(cart.getRestaurant().getName());
            dto.setRestaurantCuisine(cart.getRestaurant().getCuisineType());
            dto.setRestaurantImageUrl(cart.getRestaurant().getImageUrl());
            dto.setDeliveryFee(cart.getRestaurant().getDeliveryFee());
        } else {
            dto.setDeliveryFee(BigDecimal.ZERO);
        }

        List<CartItemDTO> itemDTOs = new ArrayList<>();
        BigDecimal itemTotal = BigDecimal.ZERO;
        int totalQuantity = 0;

        for (CartItem item : cart.getItems()) {
            BigDecimal subtotal = item.getItemPrice().multiply(BigDecimal.valueOf(item.getQuantity()));
            itemTotal = itemTotal.add(subtotal);
            totalQuantity += item.getQuantity();

            itemDTOs.add(new CartItemDTO(
                    item.getId(),
                    item.getMenuItem().getId(),
                    item.getMenuItem().getName(),
                    item.getMenuItem().getImageUrl(),
                    item.getItemPrice(),
                    item.getQuantity(),
                    subtotal
            ));
        }

        dto.setItems(itemDTOs);
        dto.setItemTotal(itemTotal);
        dto.setTotalItems(totalQuantity);

        if (!itemDTOs.isEmpty() && cart.getRestaurant() != null) {
            dto.setGrandTotal(itemTotal.add(cart.getRestaurant().getDeliveryFee()));
        } else {
            dto.setDeliveryFee(BigDecimal.ZERO);
            dto.setGrandTotal(BigDecimal.ZERO);
        }

        return dto;
    }
}
