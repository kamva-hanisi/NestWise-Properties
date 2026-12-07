-- Sample listings and agents for local development.
INSERT INTO properties (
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
  (14, 'Quiet Rental House', 'United Kingdom, London', 'London', 'Greater London', 'House', 'For Rent', 31000, 3, 2, '11x10m', '180m2', '/images/house 4.jpg', FALSE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO agents (id, name, role, image) VALUES
  (1, 'Rollins Jali', 'CEO', '/images/about/person.jpg'),
  (2, 'Jennifer Sibanyoni', 'Senior Agent', '/images/about/khanyi.jpg')
ON CONFLICT (id) DO NOTHING;
