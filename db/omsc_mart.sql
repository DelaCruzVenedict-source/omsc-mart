-- ============================================================
--  OMSC DIGITAL MARKETPLACE — MySQL Database
--  Import this file via phpMyAdmin or MySQL CLI:
--    mysql -u root < omsc_mart.sql
-- ============================================================

CREATE DATABASE IF NOT EXISTS omsc_mart
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE omsc_mart;

-- --------------------------------------------------------
-- DEPARTMENT
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS department (
  department_id INT AUTO_INCREMENT PRIMARY KEY,
  department_name VARCHAR(50) NOT NULL,
  program        VARCHAR(100),
  campus         VARCHAR(50)
) ENGINE=InnoDB;

INSERT INTO department (department_name, program, campus) VALUES
  ('BSIT', 'Bachelor of Science in Information Technology', 'Main Campus'),
  ('BSBA', 'Bachelor of Science in Business Administration', 'Main Campus'),
  ('BEED', 'Bachelor of Elementary Education',              'Main Campus');

-- --------------------------------------------------------
-- PAYMENT METHOD
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS payment_method (
  pay_method_id  INT AUTO_INCREMENT PRIMARY KEY,
  payment_method VARCHAR(50) NOT NULL
) ENGINE=InnoDB;

INSERT INTO payment_method (payment_method) VALUES
  ('Cash on Delivery'),
  ('GCash'),
  ('Maya');

-- --------------------------------------------------------
-- USER
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS user (
  user_id       INT AUTO_INCREMENT PRIMARY KEY,
  department_id INT,
  password      VARCHAR(255) NOT NULL,
  email         VARCHAR(100) UNIQUE NOT NULL,
  phone_number  VARCHAR(13),
  user_type     ENUM('student','faculty','student_officer','marketing') NOT NULL,
  first_name    VARCHAR(50)  NOT NULL,
  last_name     VARCHAR(50)  NOT NULL,
  gender        VARCHAR(20),
  age           INT,
  created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (department_id) REFERENCES department(department_id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Default admin account  (password = admin123)
INSERT INTO user (department_id, password, email, phone_number, user_type, first_name, last_name, gender, age)
VALUES (NULL,
        '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lN.K',
        'marketing@omsc.edu.ph', '09000000000', 'marketing', 'Marketing', 'Admin', NULL, NULL);

-- --------------------------------------------------------
-- ITEMS
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS items (
  item_id       INT AUTO_INCREMENT PRIMARY KEY,
  item_name     VARCHAR(100) NOT NULL,
  price         DECIMAL(10,2) NOT NULL,
  department_id INT,
  stock         INT DEFAULT 0,
  item_type     ENUM('shirt','id_lace','general') DEFAULT 'general',
  description   TEXT,
  image_url     VARCHAR(255),
  posted_by     INT,
  created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (department_id) REFERENCES department(department_id) ON DELETE SET NULL,
  FOREIGN KEY (posted_by)     REFERENCES user(user_id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Seed items  (posted_by = 1 = marketing admin)
INSERT INTO items (item_name, price, department_id, stock, item_type, description, image_url, posted_by) VALUES
  ('OMSC General ID Lace',   150.00, NULL, 100, 'id_lace', 'Official OMSC ID Lace with university branding', '/images/lace.svg',  1),
  ('OMSC General Shirt',     350.00, NULL,  50, 'shirt',   'Official OMSC General Shirt',                   '/images/shirt.svg', 1),
  ('BSIT Department Shirt',  380.00, 1,     30, 'shirt',   'Official BSIT Department Shirt',                '/images/shirt.svg', 1),
  ('BSIT ID Lace',           160.00, 1,     50, 'id_lace', 'Official BSIT ID Lace',                        '/images/lace.svg',  1),
  ('BSBA Department Shirt',  380.00, 2,     30, 'shirt',   'Official BSBA Department Shirt',                '/images/shirt.svg', 1),
  ('BSBA ID Lace',           160.00, 2,     50, 'id_lace', 'Official BSBA ID Lace',                        '/images/lace.svg',  1),
  ('BEED Department Shirt',  380.00, 3,     30, 'shirt',   'Official BEED Department Shirt',                '/images/shirt.svg', 1),
  ('BEED ID Lace',           160.00, 3,     50, 'id_lace', 'Official BEED ID Lace',                        '/images/lace.svg',  1);

-- --------------------------------------------------------
-- ORDERS
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
  order_id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id          INT NOT NULL,
  status           ENUM('pending','confirmed','completed','cancelled') DEFAULT 'pending',
  quantity         INT NOT NULL,
  pay_method_id    INT,
  item_id          INT NOT NULL,
  size             VARCHAR(10),
  total_price      DECIMAL(10,2),
  created_at       DATETIME DEFAULT CURRENT_TIMESTAMP,
  expected_arrival DATE,
  FOREIGN KEY (user_id)       REFERENCES user(user_id)           ON DELETE CASCADE,
  FOREIGN KEY (pay_method_id) REFERENCES payment_method(pay_method_id) ON DELETE SET NULL,
  FOREIGN KEY (item_id)       REFERENCES items(item_id)          ON DELETE CASCADE
) ENGINE=InnoDB;

-- --------------------------------------------------------
-- HISTORY
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS history (
  history_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  order_id   INT NOT NULL,
  date_time  DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id)  REFERENCES user(user_id)   ON DELETE CASCADE,
  FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- --------------------------------------------------------
-- CART
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS cart (
  cart_id   INT AUTO_INCREMENT PRIMARY KEY,
  user_id   INT NOT NULL,
  item_id   INT NOT NULL,
  quantity  INT DEFAULT 1,
  size      VARCHAR(10),
  FOREIGN KEY (user_id) REFERENCES user(user_id)  ON DELETE CASCADE,
  FOREIGN KEY (item_id) REFERENCES items(item_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Default admin: marketing@omsc.edu.ph / admin123

