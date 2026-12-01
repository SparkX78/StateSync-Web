package com.chatakedar.khazana.service;

import com.chatakedar.khazana.dto.CreateOrderRequest;
import com.chatakedar.khazana.dto.OrderDTO;
import com.chatakedar.khazana.dto.OrderItemDTO;
import com.chatakedar.khazana.entity.*;
import com.chatakedar.khazana.enums.OrderStatus;
import com.chatakedar.khazana.exception.BadRequestException;
import com.chatakedar.khazana.exception.ResourceNotFoundException;
import com.chatakedar.khazana.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.stream.Collectors;

@Service
public class OrderService {

    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final CartRepository cartRepository;
    private final CartItemRepository cartItemRepository;
    private final UserRepository userRepository;
    private final AddressRepository addressRepository;

    private final Random random = new Random();

    public OrderService(OrderRepository orderRepository,
                        OrderItemRepository orderItemRepository,
                        CartRepository cartRepository,
                        CartItemRepository cartItemRepository,
                        UserRepository userRepository,
                        AddressRepository addressRepository) {
        this.orderRepository = orderRepository;
        this.orderItemRepository = orderItemRepository;
        this.cartRepository = cartRepository;
        this.cartItemRepository = cartItemRepository;
        this.userRepository = userRepository;
        this.addressRepository = addressRepository;
    }

    private String generateOrderCode() {
        int randomDigits = 100000 + random.nextInt(900000);
        return "#CK" + randomDigits;
    }

    @Transactional
    public OrderDTO createOrder(String email, CreateOrderRequest request) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with email: " + email));

        Cart cart = cartRepository.findByUserId(user.getId())
                .orElseThrow(() -> new BadRequestException("Your cart is empty. Please add items to checkout."));

        if (cart.getItems().isEmpty() || cart.getRestaurant() == null) {
            throw new BadRequestException("Your cart is empty. Please add items to checkout.");
        }

        Address address = null;
        String formattedDeliveryAddress = request.getDeliveryAddress();

        if (request.getAddressId() != null) {
            address = addressRepository.findByIdAndUserId(request.getAddressId(), user.getId())
                    .orElse(null);
            if (address != null && (formattedDeliveryAddress == null || formattedDeliveryAddress.isBlank())) {
                formattedDeliveryAddress = address.getFormattedAddress();
            }
        }

        if (formattedDeliveryAddress == null || formattedDeliveryAddress.isBlank()) {
            throw new BadRequestException("Delivery address is required");
        }

        Restaurant restaurant = cart.getRestaurant();
        BigDecimal itemTotal = BigDecimal.ZERO;

        for (CartItem item : cart.getItems()) {
            BigDecimal subtotal = item.getItemPrice().multiply(BigDecimal.valueOf(item.getQuantity()));
            itemTotal = itemTotal.add(subtotal);
        }

        BigDecimal deliveryFee = restaurant.getDeliveryFee();
        BigDecimal grandTotal = itemTotal.add(deliveryFee);

        Order order = new Order();
        order.setOrderCode(generateOrderCode());
        order.setUser(user);
        order.setRestaurant(restaurant);
        order.setAddress(address);
        order.setDeliveryAddress(formattedDeliveryAddress);
        order.setTotalAmount(itemTotal);
        order.setDeliveryFee(deliveryFee);
        order.setStatus(OrderStatus.PLACED);
        order.setPaymentMethod(request.getPaymentMethod() != null ? request.getPaymentMethod() : "Cash on Delivery (COD)");
        order.setEstimatedDeliveryTime(restaurant.getDeliveryTime());

        Order savedOrder = orderRepository.save(order);

        List<OrderItem> orderItems = new ArrayList<>();
        for (CartItem item : cart.getItems()) {
            OrderItem orderItem = new OrderItem(
                    savedOrder,
                    item.getMenuItem().getId(),
                    item.getMenuItem().getName(),
                    item.getMenuItem().getImageUrl(),
                    item.getQuantity(),
                    item.getItemPrice()
            );
            orderItems.add(orderItemRepository.save(orderItem));
        }

        savedOrder.setItems(orderItems);

        // Empty user's cart
        cartItemRepository.deleteByCartId(cart.getId());
        cart.getItems().clear();
        cart.setRestaurant(null);
        cartRepository.save(cart);

        return mapToDTO(savedOrder);
    }

    public List<OrderDTO> getUserOrders(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with email: " + email));

        List<Order> orders = orderRepository.findByUserIdOrderByCreatedAtDesc(user.getId());
        return orders.stream().map(this::mapToDTO).collect(Collectors.toList());
    }

    public OrderDTO getOrderById(String email, Long id) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with email: " + email));

        Order order = orderRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + id));

        return mapToDTO(order);
    }

    public OrderDTO mapToDTO(Order order) {
        OrderDTO dto = new OrderDTO();
        dto.setId(order.getId());
        dto.setOrderCode(order.getOrderCode());
        dto.setRestaurantId(order.getRestaurant().getId());
        dto.setRestaurantName(order.getRestaurant().getName());
        dto.setRestaurantImageUrl(order.getRestaurant().getImageUrl());
        dto.setRestaurantCuisine(order.getRestaurant().getCuisineType());
        dto.setDeliveryAddress(order.getDeliveryAddress());
        dto.setTotalAmount(order.getTotalAmount());
        dto.setDeliveryFee(order.getDeliveryFee());
        dto.setGrandTotal(order.getTotalAmount().add(order.getDeliveryFee()));
        dto.setStatus(order.getStatus());
        dto.setPaymentMethod(order.getPaymentMethod());
        dto.setEstimatedDeliveryTime(order.getEstimatedDeliveryTime());
        dto.setCreatedAt(order.getCreatedAt());

        List<OrderItemDTO> itemDTOs = new ArrayList<>();
        int totalItems = 0;
        for (OrderItem item : order.getItems()) {
            BigDecimal subtotal = item.getPrice().multiply(BigDecimal.valueOf(item.getQuantity()));
            totalItems += item.getQuantity();
            itemDTOs.add(new OrderItemDTO(
                    item.getId(),
                    item.getMenuItemId(),
                    item.getItemName(),
                    item.getImageUrl(),
                    item.getQuantity(),
                    item.getPrice(),
                    subtotal
            ));
        }

        dto.setItems(itemDTOs);
        dto.setTotalItems(totalItems);

        return dto;
    }
}
