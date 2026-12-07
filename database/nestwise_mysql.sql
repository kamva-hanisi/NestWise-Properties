-- Base tables and sample catalog for local setup.
CREATE DATABASE IF NOT EXISTS nestwise_properties
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE nestwise_properties;




CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  phone VARCHAR(40) NOT NULL DEFAULT '',
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'client') NOT NULL DEFAULT 'client',
  email_updates BOOLEAN NOT NULL DEFAULT TRUE,
  sms_updates BOOLEAN NOT NULL DEFAULT FALSE,
  preferred_market VARCHAR(40) NOT NULL DEFAULT 'buy',
  preferred_province VARCHAR(120) NOT NULL DEFAULT '',
  last_seen_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY users_email_unique (email)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS properties (
  id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(180) NOT NULL,
  location VARCHAR(180) NOT NULL,
  city VARCHAR(120) NOT NULL,
  province VARCHAR(120) NOT NULL,
  type VARCHAR(80) NOT NULL,
  status VARCHAR(80) NOT NULL,
  price DECIMAL(12, 2) NOT NULL,
  beds INT UNSIGNED NOT NULL DEFAULT 0,
  baths INT UNSIGNED NOT NULL DEFAULT 0,
  size VARCHAR(60) NOT NULL DEFAULT '',
  area VARCHAR(60) NOT NULL DEFAULT '',
  image VARCHAR(255) NOT NULL DEFAULT '',
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY properties_location_index (location),
  KEY properties_type_status_index (type, status),
  KEY properties_price_index (price)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS agents (
  id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  role VARCHAR(120) NOT NULL,
  image VARCHAR(255) NOT NULL DEFAULT '',
  PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS inquiries (
  id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  phone VARCHAR(40) NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  property_id BIGINT UNSIGNED NULL,
  status VARCHAR(80) NOT NULL DEFAULT 'New',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY inquiries_email_index (email),
  KEY inquiries_property_id_index (property_id),
  CONSTRAINT inquiries_property_id_fk
    FOREIGN KEY (property_id) REFERENCES properties (id)
    ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS owner_posts (
  id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  listing_goal VARCHAR(40) NOT NULL,
  property_type VARCHAR(80) NOT NULL,
  title VARCHAR(180) NOT NULL,
  location VARCHAR(180) NOT NULL,
  expected_price DECIMAL(12, 2) NOT NULL,
  bedrooms VARCHAR(20) NOT NULL DEFAULT '',
  bathrooms VARCHAR(20) NOT NULL DEFAULT '',
  owner_notes TEXT NULL,
  contact_preference VARCHAR(40) NOT NULL DEFAULT 'phone',
  status VARCHAR(80) NOT NULL DEFAULT 'New owner request',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY owner_posts_user_id_index (user_id),
  CONSTRAINT owner_posts_user_id_fk
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bookings (
  id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  property_id BIGINT UNSIGNED NOT NULL,
  action ENUM('buy', 'rent', 'viewing') NOT NULL,
  viewing_date VARCHAR(40) NOT NULL DEFAULT '',
  message TEXT NULL,
  personal_full_name VARCHAR(120) NOT NULL DEFAULT '',
  personal_email VARCHAR(190) NOT NULL DEFAULT '',
  personal_phone VARCHAR(40) NOT NULL DEFAULT '',
  personal_id_number VARCHAR(80) NOT NULL DEFAULT '',
  occupation VARCHAR(120) NOT NULL DEFAULT '',
  employer VARCHAR(120) NOT NULL DEFAULT '',
  monthly_income VARCHAR(80) NOT NULL DEFAULT '',
  current_address TEXT NULL,
  move_in_date VARCHAR(40) NOT NULL DEFAULT '',
  household_size VARCHAR(40) NOT NULL DEFAULT '',
  personal_notes TEXT NULL,
  financing_method VARCHAR(80) NOT NULL DEFAULT '',
  deposit_ready BOOLEAN NOT NULL DEFAULT FALSE,
  pre_approved BOOLEAN NOT NULL DEFAULT FALSE,
  emergency_name VARCHAR(120) NOT NULL DEFAULT '',
  emergency_phone VARCHAR(40) NOT NULL DEFAULT '',
  emergency_relationship VARCHAR(80) NOT NULL DEFAULT '',
  status VARCHAR(80) NOT NULL DEFAULT 'Pending agent review',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY bookings_user_id_index (user_id),
  KEY bookings_property_id_index (property_id),
  KEY bookings_action_status_index (action, status),
  CONSTRAINT bookings_user_id_fk
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE,
  CONSTRAINT bookings_property_id_fk
    FOREIGN KEY (property_id) REFERENCES properties (id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

INSERT IGNORE INTO properties (
  id, title, location, city, province, type, status, price,
  beds, baths, size, area, image, featured
) VALUES
  (1, 'Family Home in King William''s Town', 'Eastern Cape, King William''s Town', 'King William''s Town', 'Eastern Cape', 'House', 'For Sale', 500000, 4, 2, '10x10m', '20 000m2', '/images/house1.png', TRUE),
  (2, 'Sunny Suburban Residence', 'Eastern Cape, Bhisho', 'Bhisho', 'Eastern Cape', 'House', 'For Sale', 650000, 4, 2, '12x10m', '18 500m2', '/images/house 2.jpg', TRUE),
  (3, 'Modern Starter Home', 'Eastern Cape, East London', 'East London', 'Eastern Cape', 'Townhouse', 'For Rent', 8200, 3, 2, '9x8m', '720m2', '/images/house 3.jpg', TRUE),
  (4, 'Quiet Garden Property', 'Eastern Cape, Mthatha', 'Mthatha', 'Eastern Cape', 'House', 'For Sale', 780000, 5, 3, '15x11m', '25 000m2', '/images/house 4.jpg', FALSE),
  (5, 'Compact City Apartment', 'Western Cape, Cape Town', 'Cape Town', 'Western Cape', 'Apartment', 'For Rent', 12500, 2, 1, '7x8m', '68m2', '/images/house 5.jpg', FALSE),
  (6, 'Premium Estate Home', 'Gauteng, Sandton', 'Sandton', 'Gauteng', 'House', 'For Sale', 1850000, 4, 3, '16x14m', '1 250m2', '/images/house 6.jpg', TRUE),
  (7, 'Canal View Apartment', 'Netherlands, Amsterdam', 'Amsterdam', 'North Holland', 'Apartment', 'For Rent', 28000, 2, 2, '8x9m', '92m2', '/images/house 2.jpg', TRUE),
  (8, 'Garden Villa in Nairobi', 'Kenya, Nairobi', 'Nairobi', 'Nairobi County', 'House', 'For Sale', 2100000, 5, 4, '18x14m', '1 600m2', '/images/house 4.jpg', FALSE),
  (9, 'Coastal Family Home', 'Australia, Sydney', 'Sydney', 'New South Wales', 'House', 'For Sale', 3200000, 4, 3, '16x12m', '940m2', '/images/house 5.jpg', TRUE),
  (10, 'Downtown Loft', 'United States, New York', 'New York', 'New York', 'Apartment', 'For Rent', 42000, 1, 1, '7x7m', '74m2', '/images/house 6.jpg', FALSE),
  (11, 'Minimalist Townhouse', 'Japan, Tokyo', 'Tokyo', 'Tokyo', 'Townhouse', 'For Rent', 36000, 3, 2, '9x10m', '110m2', '/images/house 3.jpg', FALSE),
  (12, 'Mountain View Residence', 'Canada, Vancouver', 'Vancouver', 'British Columbia', 'House', 'For Sale', 2750000, 4, 3, '15x13m', '1 100m2', '/images/house1.png', TRUE),
  (13, 'Cityline Apartment for Sale', 'United Arab Emirates, Dubai', 'Dubai', 'Dubai', 'Apartment', 'For Sale', 1450000, 2, 2, '8x10m', '96m2', '/images/house 5.jpg', TRUE),
  (14, 'Quiet Rental House', 'United Kingdom, London', 'London', 'Greater London', 'House', 'For Rent', 31000, 3, 2, '11x10m', '180m2', '/images/house 4.jpg', FALSE);

INSERT IGNORE INTO agents (id, name, role, image) VALUES
  (1, 'Rollins Jali', 'CEO', '/images/about/person.jpg'),
  (2, 'Jennifer Sibanyoni', 'Senior Agent', '/images/about/khanyi.jpg');
