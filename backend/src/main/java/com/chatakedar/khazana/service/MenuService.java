package com.chatakedar.khazana.service;

import com.chatakedar.khazana.dto.MenuItemDTO;
import com.chatakedar.khazana.entity.MenuItem;
import com.chatakedar.khazana.repository.MenuItemRepository;
import com.chatakedar.khazana.repository.RestaurantRepository;
import com.chatakedar.khazana.exception.ResourceNotFoundException;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class MenuService {

    private final MenuItemRepository menuItemRepository;
    private final RestaurantRepository restaurantRepository;

    public MenuService(MenuItemRepository menuItemRepository, RestaurantRepository restaurantRepository) {
        this.menuItemRepository = menuItemRepository;
        this.restaurantRepository = restaurantRepository;
    }

    public List<MenuItemDTO> getMenuItemsByRestaurant(Long restaurantId, String category) {
        if (!restaurantRepository.existsById(restaurantId)) {
            throw new ResourceNotFoundException("Restaurant not found with id: " + restaurantId);
        }

        List<MenuItem> items;
        if (category != null && !category.trim().isEmpty() && !category.equalsIgnoreCase("All")) {
            items = menuItemRepository.findByRestaurantIdAndCategoryIgnoreCase(restaurantId, category.trim());
        } else {
            items = menuItemRepository.findByRestaurantId(restaurantId);
        }

        return items.stream()
                .map(this::mapToDTO)
                .collect(Collectors.toList());
    }

    public MenuItemDTO mapToDTO(MenuItem item) {
        return new MenuItemDTO(
                item.getId(),
                item.getRestaurant().getId(),
                item.getName(),
                item.getDescription(),
                item.getPrice(),
                item.getImageUrl(),
                item.getCategory(),
                item.getIsAvailable(),
                item.getIsVeg()
        );
    }
}
