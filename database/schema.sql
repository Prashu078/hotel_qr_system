CREATE DATABASE IF NOT EXISTS hotel_qr_system;
USE hotel_qr_system;

CREATE TABLE IF NOT EXISTS tables_master (
  table_id INT AUTO_INCREMENT PRIMARY KEY,
  table_no VARCHAR(10) NOT NULL,
  qr_token VARCHAR(100) UNIQUE NOT NULL,
  status VARCHAR(20) DEFAULT 'available'
);

CREATE TABLE IF NOT EXISTS menu_category (
  cat_id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL
);

CREATE TABLE IF NOT EXISTS menu_item (
  item_id INT AUTO_INCREMENT PRIMARY KEY,
  cat_id INT,
  name VARCHAR(100) NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  image VARCHAR(255),
  is_available BOOLEAN DEFAULT TRUE,
  FOREIGN KEY (cat_id) REFERENCES menu_category(cat_id)
);

CREATE TABLE IF NOT EXISTS orders (
  order_id INT AUTO_INCREMENT PRIMARY KEY,
  table_id INT,
  status VARCHAR(20) DEFAULT 'pending',
  total DECIMAL(10,2) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (table_id) REFERENCES tables_master(table_id)
);

CREATE TABLE IF NOT EXISTS order_item (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT,
  item_id INT,
  quantity INT NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(order_id),
  FOREIGN KEY (item_id) REFERENCES menu_item(item_id)
);

CREATE TABLE IF NOT EXISTS service_request (
  req_id INT AUTO_INCREMENT PRIMARY KEY,
  table_id INT,
  type VARCHAR(30),
  status VARCHAR(20) DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (table_id) REFERENCES tables_master(table_id)
);