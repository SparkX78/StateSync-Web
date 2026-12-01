package com.chatakedar.khazana.controller;

import com.chatakedar.khazana.dto.ApiResponse;
import com.chatakedar.khazana.dto.MenuItemDTO;
import com.chatakedar.khazana.service.MenuService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/menu")
public class MenuController {

    private final MenuService menuService;

    public MenuController(MenuService menuService) {
        this.menuService = menuService;
    }

    @GetMapping("/{restaurantId}")
    public ResponseEntity<ApiResponse<List<MenuItemDTO>>> getMenuItems(
            @PathVariable Long restaurantId,
            @RequestParam(required = false) String category) {
        List<MenuItemDTO> items = menuService.getMenuItemsByRestaurant(restaurantId, category);
        return ResponseEntity.ok(ApiResponse.success(items));
    }
}
