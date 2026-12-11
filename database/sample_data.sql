USE hotel_qr_system;

INSERT INTO menu_category (name) VALUES ('Starters'), ('Main Course'), ('Beverages'), ('Desserts');

SET @starters = (SELECT cat_id FROM menu_category WHERE name = 'Starters');
SET @main     = (SELECT cat_id FROM menu_category WHERE name = 'Main Course');
SET @bev      = (SELECT cat_id FROM menu_category WHERE name = 'Beverages');
SET @dessert  = (SELECT cat_id FROM menu_category WHERE name = 'Desserts');

INSERT INTO menu_item (cat_id, name, price) VALUES
(@starters, 'Paneer Tikka', 220),
(@starters, 'Veg Spring Rolls', 120),
(@starters, 'Hara Bhara Kabab', 150),
(@starters, 'Chilli Paneer', 180),
(@main, 'Dal Makhani', 220),
(@main, 'Shahi Paneer', 260),
(@main, 'Veg Biryani', 200),
(@main, 'Butter Naan', 40),
(@main, 'Chef''s Special Paneer', 280),
(@bev, 'Masala Chai', 30),
(@bev, 'Cold Coffee', 90),
(@bev, 'Fresh Lime Soda', 60),
(@dessert, 'Gulab Jamun', 60),
(@dessert, 'Ice Cream', 80);