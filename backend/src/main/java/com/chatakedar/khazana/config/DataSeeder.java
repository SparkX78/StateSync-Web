package com.chatakedar.khazana.config;

import com.chatakedar.khazana.entity.MenuItem;
import com.chatakedar.khazana.entity.Restaurant;
import com.chatakedar.khazana.repository.MenuItemRepository;
import com.chatakedar.khazana.repository.RestaurantRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;

@Component
public class DataSeeder implements CommandLineRunner {

    private final RestaurantRepository restaurantRepository;
    private final MenuItemRepository menuItemRepository;

    public DataSeeder(RestaurantRepository restaurantRepository,
                      MenuItemRepository menuItemRepository) {
        this.restaurantRepository = restaurantRepository;
        this.menuItemRepository = menuItemRepository;
    }

    @Override
    public void run(String... args) throws Exception {
        if (restaurantRepository.count() > 0) {
            return; // Seed data already exists
        }

        // 1. Create Restaurants
        Restaurant spiceVilla = createRestaurant(
                "Spice Villa",
                "Authentic North Indian curries, aromatic royal biryanis, and succulent tandoor grilled kebabs.",
                "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80",
                "North Indian • Mughlai • Biryani",
                4.5, 2300, "30-40 min", new BigDecimal("40.00"), "₹₹"
        );

        Restaurant dosaCorner = createRestaurant(
                "Dosa Corner",
                "Crispy golden dosas, fluffy steamed idlis, and authentic South Indian filter coffee with flavorful chutneys.",
                "https://images.unsplash.com/photo-1610192244261-3f33de3f55e4?auto=format&fit=crop&w=1200&q=80",
                "South Indian",
                4.4, 1850, "20-30 min", new BigDecimal("30.00"), "₹"
        );

        Restaurant chaatBazaar = createRestaurant(
                "Chaat Bazaar",
                "Mouth-watering tangy street food, spicy pani puris, crispy samosas, and royal dahi bhallas.",
                "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=1200&q=80",
                "Street Food",
                4.6, 3100, "15-25 min", new BigDecimal("20.00"), "₹"
        );

        Restaurant pindDaDhaba = createRestaurant(
                "Pind Da Dhaba",
                "Rustic Highway Punjabi Dhaba flavor with rich butter chicken, dal makhani, and hot tandoori rotis.",
                "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=1200&q=80",
                "North Indian • Punjabi",
                4.7, 4200, "35-45 min", new BigDecimal("45.00"), "₹₹"
        );

        Restaurant royalAwadh = createRestaurant(
                "Royal Awadh Darbar",
                "Nawabi Lucknowi delicacies, dum pukht biryanis, melting galouti kebabs, and rich shahi korma.",
                "https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=1200&q=80",
                "Mughlai • Awadhi • Biryani",
                4.8, 1920, "40-50 min", new BigDecimal("50.00"), "₹₹₹"
        );

        Restaurant saffronSweets = createRestaurant(
                "Saffron Sweets & Mithai",
                "Pure desi ghee traditional Indian sweets, hot gulab jamuns, rasmalai, and premium savories.",
                "https://images.unsplash.com/photo-1599488615731-7e5c2823ff28?auto=format&fit=crop&w=1200&q=80",
                "Desserts • Mithai • Snacks",
                4.6, 2400, "20-30 min", new BigDecimal("25.00"), "₹"
        );

        Restaurant chaiShai = createRestaurant(
                "Chai Shai & Samosa",
                "Adrak Elaichi kulhad chai, piping hot crispy samosas, bun maska, and evening snacks.",
                "https://images.unsplash.com/photo-1571934811356-5cc506b3a3ab?auto=format&fit=crop&w=1200&q=80",
                "Snacks • Beverages • Street Food",
                4.3, 1600, "15-20 min", new BigDecimal("20.00"), "₹"
        );

        Restaurant dakshinDelights = createRestaurant(
                "Dakshin Delights",
                "Traditional Kerala & Chettinad regional curries, Malabar parottas, and coastal spices.",
                "https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?auto=format&fit=crop&w=1200&q=80",
                "South Indian • Chettinad",
                4.5, 1400, "25-35 min", new BigDecimal("35.00"), "₹₹"
        );

        // 2. Menu Items for Spice Villa
        createMenuItem(spiceVilla, "Paneer Tikka", "Smoky grilled paneer cubes marinated in yogurt and spices", new BigDecimal("249.00"),
                "https://images.unsplash.com/photo-1567184109191-3783b3218038?auto=format&fit=crop&w=800&q=80", "Starters", true, true);

        createMenuItem(spiceVilla, "Hara Bhara Kebab", "Crispy spiced spinach, green peas and potato patties with mint chutney", new BigDecimal("199.00"),
                "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=80", "Starters", true, true);

        createMenuItem(spiceVilla, "Butter Paneer Masala", "Rich, creamy cottage cheese curry cooked in fragrant tomato butter gravy", new BigDecimal("299.00"),
                "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=800&q=80", "Main Course", true, true);

        createMenuItem(spiceVilla, "Dal Makhani", "Slow-cooked black lentils simmered overnight with butter and fresh cream", new BigDecimal("229.00"),
                "https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80", "Main Course", true, true);

        createMenuItem(spiceVilla, "Dum Handi Dum Biryani", "Fragrant long-grain basmati rice layered with spiced paneer and caramelized onions", new BigDecimal("319.00"),
                "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80", "Biryani", true, true);

        createMenuItem(spiceVilla, "North Indian Thali Combo", "Butter paneer, dal makhani, 2 butter naans, jeera rice, gulab jamun", new BigDecimal("349.00"),
                "https://images.unsplash.com/photo-1610057099443-fde8c4d50f91?auto=format&fit=crop&w=800&q=80", "Combos", true, true);

        createMenuItem(spiceVilla, "Gulab Jamun (2 Pcs)", "Soft golden milk dumplings soaked in cardamom sugar syrup", new BigDecimal("99.00"),
                "https://images.unsplash.com/photo-1599488615731-7e5c2823ff28?auto=format&fit=crop&w=800&q=80", "Desserts", true, true);

        createMenuItem(spiceVilla, "Sweet Punjabi Lassi", "Thick chilled yogurt drink blended with cardamom and malai", new BigDecimal("89.00"),
                "https://images.unsplash.com/photo-1571934811356-5cc506b3a3ab?auto=format&fit=crop&w=800&q=80", "Beverages", true, true);

        // 3. Menu Items for Dosa Corner
        createMenuItem(dosaCorner, "Masala Dosa", "Crispy fermented crepe stuffed with spiced potato mash served with sambar and coconut chutney", new BigDecimal("149.00"),
                "https://images.unsplash.com/photo-1610192244261-3f33de3f55e4?auto=format&fit=crop&w=800&q=80", "Main Course", true, true);

        createMenuItem(dosaCorner, "Mysore Butter Masala Dosa", "Crisp dosa smeared with spicy red garlic chutney and butter potato filling", new BigDecimal("179.00"),
                "https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=800&q=80", "Main Course", true, true);

        createMenuItem(dosaCorner, "Steamed Idli Sambar (2 Pcs)", "Soft fluffy steamed rice cakes dipped in piping hot aromatic sambar", new BigDecimal("99.00"),
                "https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=800&q=80", "Starters", true, true);

        createMenuItem(dosaCorner, "Medu Vada (2 Pcs)", "Crispy golden lentil fritters with crushed black pepper and ginger", new BigDecimal("109.00"),
                "https://images.unsplash.com/photo-1610192244261-3f33de3f55e4?auto=format&fit=crop&w=800&q=80", "Starters", true, true);

        createMenuItem(dosaCorner, "South Indian Filter Coffee", "Freshly brewed frothy chicory coffee in brass dabarah", new BigDecimal("59.00"),
                "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=800&q=80", "Beverages", true, true);

        createMenuItem(dosaCorner, "Kesari Bath", "Sweet semolina pudding infused with saffron, ghee, and roasted cashews", new BigDecimal("89.00"),
                "https://images.unsplash.com/photo-1599488615731-7e5c2823ff28?auto=format&fit=crop&w=800&q=80", "Desserts", true, true);

        // 4. Menu Items for Chaat Bazaar
        createMenuItem(chaatBazaar, "Pani Puri (8 Pcs)", "Crispy hollow puris filled with spiced potato, boondi, and tangy mint water", new BigDecimal("79.00"),
                "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=80", "Street Food", true, true);

        createMenuItem(chaatBazaar, "Dahi Papdi Chaat", "Crispy wheat crackers topped with spiced potatoes, whipped yogurt, and sweet tamarind", new BigDecimal("119.00"),
                "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=80", "Street Food", true, true);

        createMenuItem(chaatBazaar, "Aloo Tikki Chaat", "Pan-fried crisp potato patties served with warm chole, curd, and chutneys", new BigDecimal("129.00"),
                "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=80", "Street Food", true, true);

        createMenuItem(chaatBazaar, "Pav Bhaji", "Spiced mashed vegetable curry garnished with butter and coriander, served with 2 toasted pavs", new BigDecimal("159.00"),
                "https://images.unsplash.com/photo-1606491956689-2ea866880c84?auto=format&fit=crop&w=800&q=80", "Main Course", true, true);

        createMenuItem(chaatBazaar, "Samosa (2 Pcs) with Chutney", "Flaky crust pastries packed with savory spiced potato and green peas", new BigDecimal("59.00"),
                "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=80", "Snacks", true, true);

        // 5. Menu Items for Pind Da Dhaba
        createMenuItem(pindDaDhaba, "Amritsari Kulcha with Chole", "Stuffed crisp tandoori flatbread served with spicy Punjabi chickpea curry", new BigDecimal("219.00"),
                "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=800&q=80", "Main Course", true, true);

        createMenuItem(pindDaDhaba, "Paneer Butter Masala", "Cottage cheese cubes bathed in velvety spiced tomato and cashew gravy", new BigDecimal("289.00"),
                "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=800&q=80", "Main Course", true, true);

        createMenuItem(pindDaDhaba, "Tandoori Malai Chaap", "Soya chaap marinated in rich cream, cashew paste, and aromatic green cardamom", new BigDecimal("239.00"),
                "https://images.unsplash.com/photo-1567184109191-3783b3218038?auto=format&fit=crop&w=800&q=80", "Starters", true, true);

        createMenuItem(pindDaDhaba, "Garlic Butter Naan", "Clay oven baked leavened bread brushed with melted butter and fresh garlic", new BigDecimal("59.00"),
                "https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?auto=format&fit=crop&w=800&q=80", "Main Course", true, true);

        createMenuItem(pindDaDhaba, "Kadhai Paneer", "Paneer stir-fried with bell peppers, tomatoes, and freshly pounded coriander seeds", new BigDecimal("279.00"),
                "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=800&q=80", "Main Course", true, true);

        // 6. Menu Items for Royal Awadh Darbar
        createMenuItem(royalAwadh, "Lucknowi Dum Biryani", "Aromatic aged basmati rice cooked on dum with tender vegetables and kewra water", new BigDecimal("349.00"),
                "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80", "Biryani", true, true);

        createMenuItem(royalAwadh, "Shahi Paneer Korma", "Royal Mughal recipe of paneer in a delicate white gravy flavored with saffron and mace", new BigDecimal("329.00"),
                "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=800&q=80", "Main Course", true, true);

        createMenuItem(royalAwadh, "Veg Galouti Kebab (4 Pcs)", "Mouth-melting smoked kebabs served on mini ulte tawe ke parathe", new BigDecimal("269.00"),
                "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=80", "Starters", true, true);

        createMenuItem(royalAwadh, "Sheermal", "Traditional saffron-flavored mildly sweet traditional Awadhi leavened bread", new BigDecimal("79.00"),
                "https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?auto=format&fit=crop&w=800&q=80", "Main Course", true, true);

        createMenuItem(royalAwadh, "Phirni in Clay Pot", "Slow cooked ground rice pudding scented with kewra and garnished with pistachios", new BigDecimal("119.00"),
                "https://images.unsplash.com/photo-1599488615731-7e5c2823ff28?auto=format&fit=crop&w=800&q=80", "Desserts", true, true);

        // 7. Menu Items for Saffron Sweets
        createMenuItem(saffronSweets, "Kesar Rasmalai (2 Pcs)", "Spongy cottage cheese patties immersed in chilled saffron infused clotted milk", new BigDecimal("129.00"),
                "https://images.unsplash.com/photo-1599488615731-7e5c2823ff28?auto=format&fit=crop&w=800&q=80", "Desserts", true, true);

        createMenuItem(saffronSweets, "Hot Desi Ghee Jalebi (250g)", "Crispy swirls deep-fried in pure ghee and bathed in saffron sugar nectar", new BigDecimal("149.00"),
                "https://images.unsplash.com/photo-1599488615731-7e5c2823ff28?auto=format&fit=crop&w=800&q=80", "Desserts", true, true);

        createMenuItem(saffronSweets, "Kaju Katli (250g)", "Diamond cut cashew nut fudge crafted with silver vark", new BigDecimal("280.00"),
                "https://images.unsplash.com/photo-1599488615731-7e5c2823ff28?auto=format&fit=crop&w=800&q=80", "Desserts", true, true);

        createMenuItem(saffronSweets, "Pista Dhokla (Plate)", "Steamed savory fermented gram flour cakes seasoned with mustard seeds and curry leaves", new BigDecimal("89.00"),
                "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=80", "Snacks", true, true);

        createMenuItem(saffronSweets, "Kachori with Aloo Sabzi", "Flaky crust kachoris filled with spiced urad dal served with tangy potato gravy", new BigDecimal("99.00"),
                "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=80", "Snacks", true, true);

        // 8. Menu Items for Chai Shai & Samosa
        createMenuItem(chaiShai, "Kulhad Masala Chai", "Slow boiled milk tea spiced with crushed ginger, green cardamom and cloves", new BigDecimal("49.00"),
                "https://images.unsplash.com/photo-1571934811356-5cc506b3a3ab?auto=format&fit=crop&w=800&q=80", "Beverages", true, true);

        createMenuItem(chaiShai, "Bun Maska with Jam", "Soft warm bakery bun slathered with salted butter and mixed fruit jam", new BigDecimal("69.00"),
                "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80", "Snacks", true, true);

        createMenuItem(chaiShai, "Cheese Corn Samosa (2 Pcs)", "Modern crispy samosas stuffed with molten cheese, sweet corn, and herbs", new BigDecimal("89.00"),
                "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=80", "Snacks", true, true);

        createMenuItem(chaiShai, "Cold Coffee with Vanilla Ice Cream", "Creamy blended cold brew coffee topped with a rich scoop of vanilla", new BigDecimal("119.00"),
                "https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?auto=format&fit=crop&w=800&q=80", "Beverages", true, true);

        createMenuItem(chaiShai, "Paneer Bread Pakora", "Double triangle sandwich stuffed with cottage cheese slice, coated in besan batter and fried crisp", new BigDecimal("69.00"),
                "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=80", "Snacks", true, true);

        // 9. Menu Items for Dakshin Delights
        createMenuItem(dakshinDelights, "Malabar Parotta with Veg Kurma", "Flaky layered spiral parottas served with rich coconut and poppy seed vegetable kurma", new BigDecimal("189.00"),
                "https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?auto=format&fit=crop&w=800&q=80", "Main Course", true, true);

        createMenuItem(dakshinDelights, "Ghee Roast Dosa", "Golden cone dosa roasted in fragrant desi ghee served with trio of chutneys", new BigDecimal("169.00"),
                "https://images.unsplash.com/photo-1610192244261-3f33de3f55e4?auto=format&fit=crop&w=800&q=80", "Main Course", true, true);

        createMenuItem(dakshinDelights, "Chettinad Mushroom Curry", "Fiery and aromatic gravy made with roasted whole spices, shallots, and button mushrooms", new BigDecimal("249.00"),
                "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=800&q=80", "Main Course", true, true);

        createMenuItem(dakshinDelights, "Appam with Coconut Stew (3 Pcs)", "Lacy fermented rice pancakes with soft spongy center, served with fragrant vegetable stew", new BigDecimal("179.00"),
                "https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=800&q=80", "Main Course", true, true);

        createMenuItem(dakshinDelights, "Payasam", "Creamy vermicelli milk dessert with cardamom, golden raisins, and roasted cashews", new BigDecimal("99.00"),
                "https://images.unsplash.com/photo-1599488615731-7e5c2823ff28?auto=format&fit=crop&w=800&q=80", "Desserts", true, true);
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
