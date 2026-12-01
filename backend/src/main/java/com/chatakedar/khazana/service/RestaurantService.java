package com.chatakedar.khazana.service;

import com.chatakedar.khazana.dto.RestaurantDTO;
import com.chatakedar.khazana.entity.Restaurant;
import com.chatakedar.khazana.exception.ResourceNotFoundException;
import com.chatakedar.khazana.repository.RestaurantRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class RestaurantService {

    private final RestaurantRepository restaurantRepository;

    public RestaurantService(RestaurantRepository restaurantRepository) {
        this.restaurantRepository = restaurantRepository;
    }

    public List<RestaurantDTO> getAllRestaurants(String search, String cuisine) {
        List<Restaurant> restaurants;
        if (search != null && !search.trim().isEmpty()) {
            restaurants = restaurantRepository.searchRestaurants(search.trim());
        } else if (cuisine != null && !cuisine.trim().isEmpty() && !cuisine.equalsIgnoreCase("All")) {
            restaurants = restaurantRepository.findByCuisineTypeContainingIgnoreCase(cuisine.trim());
        } else {
            restaurants = restaurantRepository.findAll();
        }

        return restaurants.stream()
                .map(this::mapToDTO)
                .collect(Collectors.toList());
    }

    public RestaurantDTO getRestaurantById(Long id) {
        Restaurant restaurant = restaurantRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Restaurant not found with id: " + id));
        return mapToDTO(restaurant);
    }

    public RestaurantDTO mapToDTO(Restaurant restaurant) {
        return new RestaurantDTO(
                restaurant.getId(),
                restaurant.getName(),
                restaurant.getDescription(),
                restaurant.getImageUrl(),
                restaurant.getCuisineType(),
                restaurant.getRating(),
                restaurant.getReviewCount(),
                restaurant.getDeliveryTime(),
                restaurant.getDeliveryFee(),
                restaurant.getPriceRange(),
                restaurant.getIsOpen()
        );
    }
}
