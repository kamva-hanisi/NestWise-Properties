-- NestWise PostgreSQL schema.

CREATE TABLE IF NOT EXISTS users (
  id BIGINT NOT NULL,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  phone VARCHAR(40) NOT NULL DEFAULT '',
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(10) NOT NULL CHECK (role IN ('admin', 'client')) DEFAULT 'client',
  email_updates BOOLEAN NOT NULL DEFAULT TRUE,
  sms_updates BOOLEAN NOT NULL DEFAULT FALSE,
  preferred_market VARCHAR(40) NOT NULL DEFAULT 'buy',
  preferred_province VARCHAR(120) NOT NULL DEFAULT '',
  last_seen_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT users_email_unique UNIQUE (email)
);

CREATE TABLE IF NOT EXISTS properties (
  id BIGINT NOT NULL,
  title VARCHAR(180) NOT NULL,
  location VARCHAR(180) NOT NULL,
  city VARCHAR(120) NOT NULL,
  province VARCHAR(120) NOT NULL,
  type VARCHAR(80) NOT NULL,
  status VARCHAR(80) NOT NULL,
  price DECIMAL(12, 2) NOT NULL,
  beds INTEGER NOT NULL DEFAULT 0,
  baths INTEGER NOT NULL DEFAULT 0,
  size VARCHAR(60) NOT NULL DEFAULT '',
  area VARCHAR(60) NOT NULL DEFAULT '',
  image VARCHAR(255) NOT NULL DEFAULT '',
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS agents (
  id BIGINT NOT NULL,
  name VARCHAR(120) NOT NULL,
  role VARCHAR(120) NOT NULL,
  image VARCHAR(255) NOT NULL DEFAULT '',
  PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS inquiries (
  id BIGINT NOT NULL,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  phone VARCHAR(40) NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  property_id BIGINT NULL,
  status VARCHAR(80) NOT NULL DEFAULT 'New',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT inquiries_property_id_fk
    FOREIGN KEY (property_id) REFERENCES properties (id)
    ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS owner_posts (
  id BIGINT NOT NULL,
  user_id BIGINT NOT NULL,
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT owner_posts_user_id_fk
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS bookings (
  id BIGINT NOT NULL,
  user_id BIGINT NOT NULL,
  property_id BIGINT NOT NULL,
  action VARCHAR(10) NOT NULL CHECK (action IN ('buy', 'rent', 'viewing')),
  viewing_date VARCHAR(40) NOT NULL DEFAULT '',
  viewing_details JSONB NOT NULL DEFAULT '{}'::jsonb,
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT bookings_user_id_fk
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE,
  CONSTRAINT bookings_property_id_fk
    FOREIGN KEY (property_id) REFERENCES properties (id)
    ON DELETE CASCADE
);


CREATE TABLE IF NOT EXISTS property_catalog (
  property_id BIGINT PRIMARY KEY REFERENCES properties (id) ON DELETE CASCADE,
  owner_post_id BIGINT UNIQUE,
  state VARCHAR(16) NOT NULL,
  description TEXT NOT NULL,
  amenities JSONB NOT NULL,
  photos JSONB NOT NULL,
  revision INTEGER NOT NULL CHECK (revision >= 0)
);

CREATE TABLE IF NOT EXISTS property_photos (
  id VARCHAR(36) PRIMARY KEY,
  property_id BIGINT NOT NULL REFERENCES properties (id) ON DELETE CASCADE,
  mime VARCHAR(20) NOT NULL,
  content BYTEA NOT NULL
);

ALTER TABLE owner_posts ADD COLUMN IF NOT EXISTS review_note TEXT NOT NULL DEFAULT '';
ALTER TABLE owner_posts ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS properties_location_index ON properties (location);
CREATE INDEX IF NOT EXISTS properties_type_status_index ON properties (type, status);
CREATE INDEX IF NOT EXISTS properties_price_index ON properties (price);
CREATE INDEX IF NOT EXISTS inquiries_email_index ON inquiries (email);
CREATE INDEX IF NOT EXISTS inquiries_property_id_index ON inquiries (property_id);
CREATE INDEX IF NOT EXISTS owner_posts_user_id_index ON owner_posts (user_id);
CREATE INDEX IF NOT EXISTS bookings_user_id_index ON bookings (user_id);
CREATE INDEX IF NOT EXISTS bookings_property_id_index ON bookings (property_id);
CREATE INDEX IF NOT EXISTS bookings_action_status_index ON bookings (action, status);
CREATE INDEX IF NOT EXISTS property_photos_property_index ON property_photos (property_id);
