export async function ensureSchema(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS property_catalog (
      property_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
      owner_post_id BIGINT UNSIGNED NULL UNIQUE,
      state VARCHAR(16) NOT NULL,
      description TEXT NOT NULL,
      amenities TEXT NOT NULL,
      photos TEXT NOT NULL,
      revision INT UNSIGNED NOT NULL,
      CONSTRAINT property_catalog_property_fk
        FOREIGN KEY (property_id) REFERENCES properties (id) ON DELETE CASCADE
    ) ENGINE=InnoDB
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS property_photos (
      id CHAR(36) NOT NULL PRIMARY KEY,
      property_id BIGINT UNSIGNED NOT NULL,
      mime VARCHAR(20) NOT NULL,
      content MEDIUMBLOB NOT NULL,
      KEY property_photos_property_index (property_id),
      CONSTRAINT property_photos_property_fk
        FOREIGN KEY (property_id) REFERENCES properties (id) ON DELETE CASCADE
    ) ENGINE=InnoDB
  `);

  const [[column]] = await pool.query(
    "SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bookings' AND COLUMN_NAME = 'viewing_details'"
  );
  if (!column) {
    try {
      await pool.query("ALTER TABLE bookings ADD COLUMN viewing_details TEXT NULL");
    } catch (error) {
      if (error.code !== "ER_DUP_FIELDNAME") throw error;
    }
  }
}
