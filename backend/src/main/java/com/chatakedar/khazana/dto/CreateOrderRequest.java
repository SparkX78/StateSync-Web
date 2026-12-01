package com.chatakedar.khazana.dto;

import jakarta.validation.constraints.NotNull;

public class CreateOrderRequest {

    private Long addressId;
    private String deliveryAddress;
    private String paymentMethod = "Cash on Delivery (COD)";

    public CreateOrderRequest() {
    }

    public CreateOrderRequest(Long addressId, String deliveryAddress, String paymentMethod) {
        this.addressId = addressId;
        this.deliveryAddress = deliveryAddress;
        this.paymentMethod = paymentMethod;
    }

    public Long getAddressId() {
        return addressId;
    }

    public void setAddressId(Long addressId) {
        this.addressId = addressId;
    }

    public String getDeliveryAddress() {
        return deliveryAddress;
    }

    public void setDeliveryAddress(String deliveryAddress) {
        this.deliveryAddress = deliveryAddress;
    }

    public String getPaymentMethod() {
        return paymentMethod;
    }

    public void setPaymentMethod(String paymentMethod) {
        this.paymentMethod = paymentMethod;
    }
}
