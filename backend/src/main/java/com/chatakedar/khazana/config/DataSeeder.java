package com.chatakedar.khazana.config;

import com.chatakedar.khazana.entity.MenuItem;
import com.chatakedar.khazana.entity.OrderItem;
import com.chatakedar.khazana.entity.Restaurant;
import com.chatakedar.khazana.repository.MenuItemRepository;
import com.chatakedar.khazana.repository.OrderItemRepository;
import com.chatakedar.khazana.repository.RestaurantRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Component
public class DataSeeder implements CommandLineRunner {

    private final RestaurantRepository restaurantRepository;
    private final MenuItemRepository menuItemRepository;
    private OrderItemRepository orderItemRepository;

    private static final Map<String, String> RESTAURANT_IMAGE_MAP = new LinkedHashMap<>();
    private static final Map<String, String> MENU_IMAGE_MAP = new LinkedHashMap<>();

    static {
        RESTAURANT_IMAGE_MAP.put("Spice Villa", "/images/food/rest-spice-villa.jpg");
        RESTAURANT_IMAGE_MAP.put("Dosa Corner", "/images/food/rest-dosa-corner.jpg");
        RESTAURANT_IMAGE_MAP.put("Chaat Bazaar", "/images/food/rest-chaat-bazaar.jpg");
        RESTAURANT_IMAGE_MAP.put("Pind Da Dhaba", "/images/food/rest-pind-da-dhaba.jpg");
        RESTAURANT_IMAGE_MAP.put("Royal Awadh Darbar", "/images/food/rest-royal-awadh.jpg");
        RESTAURANT_IMAGE_MAP.put("Saffron Sweets & Mithai", "/images/food/rest-saffron-sweets.jpg");
        RESTAURANT_IMAGE_MAP.put("Chai Shai & Samosa", "/images/food/rest-chai-shai.jpg");
        RESTAURANT_IMAGE_MAP.put("Dakshin Delights", "/images/food/rest-dakshin-delights.jpg");

        // Spice Villa
        MENU_IMAGE_MAP.put("Paneer Tikka", "/images/food/paneer-tikka.jpg");
        MENU_IMAGE_MAP.put("Hara Bhara Kebab", "/images/food/hara-bhara-kebab.jpg");
        MENU_IMAGE_MAP.put("Butter Paneer Masala", "/images/food/butter-paneer-masala.jpg");
        MENU_IMAGE_MAP.put("Dal Makhani", "/images/food/dal-makhani.jpg");
        MENU_IMAGE_MAP.put("Dum Handi Dum Biryani", "/images/food/dum-handi-biryani.jpg");
        MENU_IMAGE_MAP.put("North Indian Thali Combo", "/images/food/north-indian-thali.jpg");
        MENU_IMAGE_MAP.put("Gulab Jamun (2 Pcs)", "/images/food/gulab-jamun.jpg");
        MENU_IMAGE_MAP.put("Sweet Punjabi Lassi", "/images/food/sweet-lassi.jpg");

        // Dosa Corner
        MENU_IMAGE_MAP.put("Masala Dosa", "/images/food/masala-dosa.jpg");
        MENU_IMAGE_MAP.put("Mysore Butter Masala Dosa", "/images/food/mysore-masala-dosa.jpg");
        MENU_IMAGE_MAP.put("Steamed Idli Sambar (2 Pcs)", "/images/food/idli-sambar.jpg");
        MENU_IMAGE_MAP.put("Medu Vada (2 Pcs)", "/images/food/medu-vada.jpg");
        MENU_IMAGE_MAP.put("South Indian Filter Coffee", "/images/food/filter-coffee.jpg");
        MENU_IMAGE_MAP.put("Kesari Bath", "/images/food/kesari-bath.jpg");

        // Chaat Bazaar
        MENU_IMAGE_MAP.put("Pani Puri (8 Pcs)", "/images/food/pani-puri.jpg");
        MENU_IMAGE_MAP.put("Dahi Papdi Chaat", "/images/food/dahi-papdi-chaat.jpg");
        MENU_IMAGE_MAP.put("Aloo Tikki Chaat", "/images/food/aloo-tikki-chaat.jpg");
        MENU_IMAGE_MAP.put("Pav Bhaji", "/images/food/pav-bhaji.jpg");
        MENU_IMAGE_MAP.put("Samosa (2 Pcs) with Chutney", "/images/food/samosa-chutney.jpg");

        // Pind Da Dhaba
        MENU_IMAGE_MAP.put("Amritsari Kulcha with Chole", "/images/food/amritsari-kulcha.jpg");
        MENU_IMAGE_MAP.put("Paneer Butter Masala", "/images/food/paneer-butter-masala.jpg");
        MENU_IMAGE_MAP.put("Tandoori Malai Chaap", "/images/food/malai-chaap.jpg");
        MENU_IMAGE_MAP.put("Garlic Butter Naan", "/images/food/garlic-naan.jpg");
        MENU_IMAGE_MAP.put("Kadhai Paneer", "/images/food/kadhai-paneer.jpg");

        // Royal Awadh Darbar
        MENU_IMAGE_MAP.put("Lucknowi Dum Biryani", "/images/food/lucknowi-biryani.jpg");
        MENU_IMAGE_MAP.put("Shahi Paneer Korma", "/images/food/shahi-paneer.jpg");
        MENU_IMAGE_MAP.put("Veg Galouti Kebab (4 Pcs)", "/images/food/galouti-kebab.jpg");
        MENU_IMAGE_MAP.put("Sheermal", "/images/food/sheermal.jpg");
        MENU_IMAGE_MAP.put("Phirni in Clay Pot", "/images/food/phirni.jpg");

        // Saffron Sweets & Mithai
        MENU_IMAGE_MAP.put("Kesar Rasmalai (2 Pcs)", "/images/food/rasmalai.jpg");
        MENU_IMAGE_MAP.put("Hot Desi Ghee Jalebi (250g)", "/images/food/jalebi.jpg");
        MENU_IMAGE_MAP.put("Kaju Katli (250g)", "/images/food/kaju-katli.jpg");
        MENU_IMAGE_MAP.put("Pista Dhokla (Plate)", "/images/food/dhokla.jpg");
        MENU_IMAGE_MAP.put("Kachori with Aloo Sabzi", "/images/food/kachori-aloo.jpg");

        // Chai Shai & Samosa
        MENU_IMAGE_MAP.put("Kulhad Masala Chai", "/images/food/kulhad-chai.jpg");
        MENU_IMAGE_MAP.put("Bun Maska with Jam", "/images/food/bun-maska.jpg");
        MENU_IMAGE_MAP.put("Cheese Corn Samosa (2 Pcs)", "/images/food/cheese-samosa.jpg");
        MENU_IMAGE_MAP.put("Cold Coffee with Vanilla Ice Cream", "/images/food/cold-coffee.jpg");
        MENU_IMAGE_MAP.put("Paneer Bread Pakora", "/images/food/bread-pakora.jpg");

        // Dakshin Delights
        MENU_IMAGE_MAP.put("Malabar Parotta with Veg Kurma", "/images/food/malabar-parotta.jpg");
        MENU_IMAGE_MAP.put("Ghee Roast Dosa", "/images/food/ghee-roast-dosa.jpg");
        MENU_IMAGE_MAP.put("Chettinad Mushroom Curry", "/images/food/chettinad-mushroom.jpg");
        MENU_IMAGE_MAP.put("Appam with Coconut Stew (3 Pcs)", "/images/food/appam-stew.jpg");
        MENU_IMAGE_MAP.put("Payasam", "/images/food/payasam.jpg");
    }

    public DataSeeder(RestaurantRepository restaurantRepository,
                      MenuItemRepository menuItemRepository) {
        this.restaurantRepository = restaurantRepository;
        this.menuItemRepository = menuItemRepository;
    }

    @Autowired(required = false)
    public void setOrderItemRepository(OrderItemRepository orderItemRepository) {
        this.orderItemRepository = orderItemRepository;
    }

    @Override
    @Transactional
    public void run(String... args) throws Exception {
        if (restaurantRepository.count() > 0) {
            repairExistingSeedImages();
            return;
        }

        // 1. Create Restaurants
        Restaurant spiceVilla = createRestaurant(
                "Spice Villa",
                "Authentic North Indian curries, aromatic royal biryanis, and succulent tandoor grilled kebabs.",
                RESTAURANT_IMAGE_MAP.get("Spice Villa"),
                "North Indian • Mughlai • Biryani",
                4.5, 2300, "30-40 min", new BigDecimal("40.00"), "₹₹"
        );

        Restaurant dosaCorner = createRestaurant(
                "Dosa Corner",
                "Crispy golden dosas, fluffy steamed idlis, and authentic South Indian filter coffee with flavorful chutneys.",
                RESTAURANT_IMAGE_MAP.get("Dosa Corner"),
                "South Indian",
                4.4, 1850, "20-30 min", new BigDecimal("30.00"), "₹"
        );

        Restaurant chaatBazaar = createRestaurant(
                "Chaat Bazaar",
                "Mouth-watering tangy street food, spicy pani puris, crispy samosas, and royal dahi bhallas.",
                RESTAURANT_IMAGE_MAP.get("Chaat Bazaar"),
                "Street Food",
                4.6, 3100, "15-25 min", new BigDecimal("20.00"), "₹"
        );

        Restaurant pindDaDhaba = createRestaurant(
                "Pind Da Dhaba",
                "Rustic Highway Punjabi Dhaba flavor with rich butter chicken, dal makhani, and hot tandoori rotis.",
                RESTAURANT_IMAGE_MAP.get("Pind Da Dhaba"),
                "North Indian • Punjabi",
                4.7, 4200, "35-45 min", new BigDecimal("45.00"), "₹₹"
        );

        Restaurant royalAwadh = createRestaurant(
                "Royal Awadh Darbar",
                "Nawabi Lucknowi delicacies, dum pukht biryanis, melting galouti kebabs, and rich shahi korma.",
                RESTAURANT_IMAGE_MAP.get("Royal Awadh Darbar"),
                "Mughlai • Awadhi • Biryani",
                4.8, 1920, "40-50 min", new BigDecimal("50.00"), "₹₹₹"
        );

        Restaurant saffronSweets = createRestaurant(
                "Saffron Sweets & Mithai",
                "Pure desi ghee traditional Indian sweets, hot gulab jamuns, rasmalai, and premium savories.",
                RESTAURANT_IMAGE_MAP.get("Saffron Sweets & Mithai"),
                "Desserts • Mithai • Snacks",
                4.6, 2400, "20-30 min", new BigDecimal("25.00"), "₹"
        );

        Restaurant chaiShai = createRestaurant(
                "Chai Shai & Samosa",
                "Adrak Elaichi kulhad chai, piping hot crispy samosas, bun maska, and evening snacks.",
                RESTAURANT_IMAGE_MAP.get("Chai Shai & Samosa"),
                "Snacks • Beverages • Street Food",
                4.3, 1600, "15-20 min", new BigDecimal("20.00"), "₹"
        );

        Restaurant dakshinDelights = createRestaurant(
                "Dakshin Delights",
                "Traditional Kerala & Chettinad regional curries, Malabar parottas, and coastal spices.",
                RESTAURANT_IMAGE_MAP.get("Dakshin Delights"),
                "South Indian • Chettinad",
                4.5, 1400, "25-35 min", new BigDecimal("35.00"), "₹₹"
        );

        // 2. Menu Items for Spice Villa
        createMenuItem(spiceVilla, "Paneer Tikka", "Smoky grilled paneer cubes marinated in yogurt and spices", new BigDecimal("249.00"),
                MENU_IMAGE_MAP.get("Paneer Tikka"), "Starters", true, true);
        createMenuItem(spiceVilla, "Hara Bhara Kebab", "Crispy spiced spinach, green peas and potato patties with mint chutney", new BigDecimal("199.00"),
                MENU_IMAGE_MAP.get("Hara Bhara Kebab"), "Starters", true, true);
        createMenuItem(spiceVilla, "Butter Paneer Masala", "Rich, creamy cottage cheese curry cooked in fragrant tomato butter gravy", new BigDecimal("299.00"),
                MENU_IMAGE_MAP.get("Butter Paneer Masala"), "Main Course", true, true);
        createMenuItem(spiceVilla, "Dal Makhani", "Slow-cooked black lentils simmered overnight with butter and fresh cream", new BigDecimal("229.00"),
                MENU_IMAGE_MAP.get("Dal Makhani"), "Main Course", true, true);
        createMenuItem(spiceVilla, "Dum Handi Dum Biryani", "Fragrant long-grain basmati rice layered with spiced paneer and caramelized onions", new BigDecimal("319.00"),
                MENU_IMAGE_MAP.get("Dum Handi Dum Biryani"), "Biryani", true, true);
        createMenuItem(spiceVilla, "North Indian Thali Combo", "Butter paneer, dal makhani, 2 butter naans, jeera rice, gulab jamun", new BigDecimal("349.00"),
                MENU_IMAGE_MAP.get("North Indian Thali Combo"), "Combos", true, true);
        createMenuItem(spiceVilla, "Gulab Jamun (2 Pcs)", "Soft golden milk dumplings soaked in cardamom sugar syrup", new BigDecimal("99.00"),
                MENU_IMAGE_MAP.get("Gulab Jamun (2 Pcs)"), "Desserts", true, true);
        createMenuItem(spiceVilla, "Sweet Punjabi Lassi", "Thick chilled yogurt drink blended with cardamom and malai", new BigDecimal("89.00"),
                MENU_IMAGE_MAP.get("Sweet Punjabi Lassi"), "Beverages", true, true);

        // 3. Menu Items for Dosa Corner
        createMenuItem(dosaCorner, "Masala Dosa", "Crispy fermented crepe stuffed with spiced potato mash served with sambar and coconut chutney", new BigDecimal("149.00"),
                MENU_IMAGE_MAP.get("Masala Dosa"), "Main Course", true, true);
        createMenuItem(dosaCorner, "Mysore Butter Masala Dosa", "Crisp dosa smeared with spicy red garlic chutney and butter potato filling", new BigDecimal("179.00"),
                MENU_IMAGE_MAP.get("Mysore Butter Masala Dosa"), "Main Course", true, true);
        createMenuItem(dosaCorner, "Steamed Idli Sambar (2 Pcs)", "Soft fluffy steamed rice cakes dipped in piping hot aromatic sambar", new BigDecimal("99.00"),
                MENU_IMAGE_MAP.get("Steamed Idli Sambar (2 Pcs)"), "Starters", true, true);
        createMenuItem(dosaCorner, "Medu Vada (2 Pcs)", "Crispy golden lentil fritters with crushed black pepper and ginger", new BigDecimal("109.00"),
                MENU_IMAGE_MAP.get("Medu Vada (2 Pcs)"), "Starters", true, true);
        createMenuItem(dosaCorner, "South Indian Filter Coffee", "Freshly brewed frothy chicory coffee in brass dabarah", new BigDecimal("59.00"),
                MENU_IMAGE_MAP.get("South Indian Filter Coffee"), "Beverages", true, true);
        createMenuItem(dosaCorner, "Kesari Bath", "Sweet semolina pudding infused with saffron, ghee, and roasted cashews", new BigDecimal("89.00"),
                MENU_IMAGE_MAP.get("Kesari Bath"), "Desserts", true, true);

        // 4. Menu Items for Chaat Bazaar
        createMenuItem(chaatBazaar, "Pani Puri (8 Pcs)", "Crispy hollow puris filled with spiced potato, boondi, and tangy mint water", new BigDecimal("79.00"),
                MENU_IMAGE_MAP.get("Pani Puri (8 Pcs)"), "Street Food", true, true);
        createMenuItem(chaatBazaar, "Dahi Papdi Chaat", "Crispy wheat crackers topped with spiced potatoes, whipped yogurt, and sweet tamarind", new BigDecimal("119.00"),
                MENU_IMAGE_MAP.get("Dahi Papdi Chaat"), "Street Food", true, true);
        createMenuItem(chaatBazaar, "Aloo Tikki Chaat", "Pan-fried crisp potato patties served with warm chole, curd, and chutneys", new BigDecimal("129.00"),
                MENU_IMAGE_MAP.get("Aloo Tikki Chaat"), "Street Food", true, true);
        createMenuItem(chaatBazaar, "Pav Bhaji", "Spiced mashed vegetable curry garnished with butter and coriander, served with 2 toasted pavs", new BigDecimal("159.00"),
                MENU_IMAGE_MAP.get("Pav Bhaji"), "Main Course", true, true);
        createMenuItem(chaatBazaar, "Samosa (2 Pcs) with Chutney", "Flaky crust pastries packed with savory spiced potato and green peas", new BigDecimal("59.00"),
                MENU_IMAGE_MAP.get("Samosa (2 Pcs) with Chutney"), "Snacks", true, true);

        // 5. Menu Items for Pind Da Dhaba
        createMenuItem(pindDaDhaba, "Amritsari Kulcha with Chole", "Stuffed crisp tandoori flatbread served with spicy Punjabi chickpea curry", new BigDecimal("219.00"),
                MENU_IMAGE_MAP.get("Amritsari Kulcha with Chole"), "Main Course", true, true);
        createMenuItem(pindDaDhaba, "Paneer Butter Masala", "Cottage cheese cubes bathed in velvety spiced tomato and cashew gravy", new BigDecimal("289.00"),
                MENU_IMAGE_MAP.get("Paneer Butter Masala"), "Main Course", true, true);
        createMenuItem(pindDaDhaba, "Tandoori Malai Chaap", "Soya chaap marinated in rich cream, cashew paste, and aromatic green cardamom", new BigDecimal("239.00"),
                MENU_IMAGE_MAP.get("Tandoori Malai Chaap"), "Starters", true, true);
        createMenuItem(pindDaDhaba, "Garlic Butter Naan", "Clay oven baked leavened bread brushed with melted butter and fresh garlic", new BigDecimal("59.00"),
                MENU_IMAGE_MAP.get("Garlic Butter Naan"), "Main Course", true, true);
        createMenuItem(pindDaDhaba, "Kadhai Paneer", "Paneer stir-fried with bell peppers, tomatoes, and freshly pounded coriander seeds", new BigDecimal("279.00"),
                MENU_IMAGE_MAP.get("Kadhai Paneer"), "Main Course", true, true);

        // 6. Menu Items for Royal Awadh Darbar
        createMenuItem(royalAwadh, "Lucknowi Dum Biryani", "Aromatic aged basmati rice cooked on dum with tender vegetables and kewra water", new BigDecimal("349.00"),
                MENU_IMAGE_MAP.get("Lucknowi Dum Biryani"), "Biryani", true, true);
        createMenuItem(royalAwadh, "Shahi Paneer Korma", "Royal Mughal recipe of paneer in a delicate white gravy flavored with saffron and mace", new BigDecimal("329.00"),
                MENU_IMAGE_MAP.get("Shahi Paneer Korma"), "Main Course", true, true);
        createMenuItem(royalAwadh, "Veg Galouti Kebab (4 Pcs)", "Mouth-melting smoked kebabs served on mini ulte tawe ke parathe", new BigDecimal("269.00"),
                MENU_IMAGE_MAP.get("Veg Galouti Kebab (4 Pcs)"), "Starters", true, true);
        createMenuItem(royalAwadh, "Sheermal", "Traditional saffron-flavored mildly sweet traditional Awadhi leavened bread", new BigDecimal("79.00"),
                MENU_IMAGE_MAP.get("Sheermal"), "Main Course", true, true);
        createMenuItem(royalAwadh, "Phirni in Clay Pot", "Slow cooked ground rice pudding scented with kewra and garnished with pistachios", new BigDecimal("119.00"),
                MENU_IMAGE_MAP.get("Phirni in Clay Pot"), "Desserts", true, true);

        // 7. Menu Items for Saffron Sweets
        createMenuItem(saffronSweets, "Kesar Rasmalai (2 Pcs)", "Spongy cottage cheese patties immersed in chilled saffron infused clotted milk", new BigDecimal("129.00"),
                MENU_IMAGE_MAP.get("Kesar Rasmalai (2 Pcs)"), "Desserts", true, true);
        createMenuItem(saffronSweets, "Hot Desi Ghee Jalebi (250g)", "Crispy swirls deep-fried in pure ghee and bathed in saffron sugar nectar", new BigDecimal("149.00"),
                MENU_IMAGE_MAP.get("Hot Desi Ghee Jalebi (250g)"), "Desserts", true, true);
        createMenuItem(saffronSweets, "Kaju Katli (250g)", "Diamond cut cashew nut fudge crafted with silver vark", new BigDecimal("280.00"),
                MENU_IMAGE_MAP.get("Kaju Katli (250g)"), "Desserts", true, true);
        createMenuItem(saffronSweets, "Pista Dhokla (Plate)", "Steamed savory fermented gram flour cakes seasoned with mustard seeds and curry leaves", new BigDecimal("89.00"),
                MENU_IMAGE_MAP.get("Pista Dhokla (Plate)"), "Snacks", true, true);
        createMenuItem(saffronSweets, "Kachori with Aloo Sabzi", "Flaky crust kachoris filled with spiced urad dal served with tangy potato gravy", new BigDecimal("99.00"),
                MENU_IMAGE_MAP.get("Kachori with Aloo Sabzi"), "Snacks", true, true);

        // 8. Menu Items for Chai Shai & Samosa
        createMenuItem(chaiShai, "Kulhad Masala Chai", "Slow boiled milk tea spiced with crushed ginger, green cardamom and cloves", new BigDecimal("49.00"),
                MENU_IMAGE_MAP.get("Kulhad Masala Chai"), "Beverages", true, true);
        createMenuItem(chaiShai, "Bun Maska with Jam", "Soft warm bakery bun slathered with salted butter and mixed fruit jam", new BigDecimal("69.00"),
                MENU_IMAGE_MAP.get("Bun Maska with Jam"), "Snacks", true, true);
        createMenuItem(chaiShai, "Cheese Corn Samosa (2 Pcs)", "Modern crispy samosas stuffed with molten cheese, sweet corn, and herbs", new BigDecimal("89.00"),
                MENU_IMAGE_MAP.get("Cheese Corn Samosa (2 Pcs)"), "Snacks", true, true);
        createMenuItem(chaiShai, "Cold Coffee with Vanilla Ice Cream", "Creamy blended cold brew coffee topped with a rich scoop of vanilla", new BigDecimal("119.00"),
                MENU_IMAGE_MAP.get("Cold Coffee with Vanilla Ice Cream"), "Beverages", true, true);
        createMenuItem(chaiShai, "Paneer Bread Pakora", "Double triangle sandwich stuffed with cottage cheese slice, coated in besan batter and fried crisp", new BigDecimal("69.00"),
                MENU_IMAGE_MAP.get("Paneer Bread Pakora"), "Snacks", true, true);

        // 9. Menu Items for Dakshin Delights
        createMenuItem(dakshinDelights, "Malabar Parotta with Veg Kurma", "Flaky layered spiral parottas served with rich coconut and poppy seed vegetable kurma", new BigDecimal("189.00"),
                MENU_IMAGE_MAP.get("Malabar Parotta with Veg Kurma"), "Main Course", true, true);
        createMenuItem(dakshinDelights, "Ghee Roast Dosa", "Golden cone dosa roasted in fragrant desi ghee served with trio of chutneys", new BigDecimal("169.00"),
                MENU_IMAGE_MAP.get("Ghee Roast Dosa"), "Main Course", true, true);
        createMenuItem(dakshinDelights, "Chettinad Mushroom Curry", "Fiery and aromatic gravy made with roasted whole spices, shallots, and button mushrooms", new BigDecimal("249.00"),
                MENU_IMAGE_MAP.get("Chettinad Mushroom Curry"), "Main Course", true, true);
        createMenuItem(dakshinDelights, "Appam with Coconut Stew (3 Pcs)", "Lacy fermented rice pancakes with soft spongy center, served with fragrant vegetable stew", new BigDecimal("179.00"),
                MENU_IMAGE_MAP.get("Appam with Coconut Stew (3 Pcs)"), "Main Course", true, true);
        createMenuItem(dakshinDelights, "Payasam", "Creamy vermicelli milk dessert with cardamom, golden raisins, and roasted cashews", new BigDecimal("99.00"),
                MENU_IMAGE_MAP.get("Payasam"), "Desserts", true, true);
    }

    private void repairExistingSeedImages() {
        List<Restaurant> restaurants = restaurantRepository.findAll();
        for (Restaurant r : restaurants) {
            String mapped = RESTAURANT_IMAGE_MAP.get(r.getName());
            if (mapped != null && !mapped.equals(r.getImageUrl())) {
                r.setImageUrl(mapped);
                restaurantRepository.save(r);
            }
        }

        List<MenuItem> items = menuItemRepository.findAll();
        for (MenuItem m : items) {
            String mapped = MENU_IMAGE_MAP.get(m.getName());
            if (mapped != null && !mapped.equals(m.getImageUrl())) {
                m.setImageUrl(mapped);
                menuItemRepository.save(m);
            }
        }

        if (orderItemRepository != null) {
            List<OrderItem> orderItems = orderItemRepository.findAll();
            for (OrderItem oi : orderItems) {
                String mapped = MENU_IMAGE_MAP.get(oi.getItemName());
                if (mapped != null && (oi.getImageUrl() == null || oi.getImageUrl().startsWith("https://images.unsplash.com/"))) {
                    oi.setImageUrl(mapped);
                    orderItemRepository.save(oi);
                }
            }
        }
    }

    private Restaurant createRestaurant(String name, String desc, String img, String cuisine,
                                        Double rating, Integer reviews, String time, BigDecimal fee, String priceRange) {
        Restaurant r = new Restaurant();
        r.setName(name);
        r.setDescription(desc);
        r.setImageUrl(img);
        r.setCuisineType(cuisine);
        r.setRating(rating);
        r.setReviewCount(reviews);
        r.setDeliveryTime(time);
        r.setDeliveryFee(fee);
        r.setPriceRange(priceRange);
        r.setIsOpen(true);
        return restaurantRepository.save(r);
    }

    private MenuItem createMenuItem(Restaurant r, String name, String desc, BigDecimal price, String img, String cat, Boolean avail, Boolean veg) {
        MenuItem m = new MenuItem();
        m.setRestaurant(r);
        m.setName(name);
        m.setDescription(desc);
        m.setPrice(price);
        m.setImageUrl(img);
        m.setCategory(cat);
        m.setIsAvailable(avail);
        m.setIsVeg(veg);
        return menuItemRepository.save(m);
    }
}
