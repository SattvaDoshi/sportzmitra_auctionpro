module.exports = {
  up: async (pool) => {
    console.log("Migration 021: Setting up player profiles, roles, and registration schema...");

    // 1. Expand user_roles role enum to include 'PLAYER'
    try {
      await pool.query(
        "ALTER TABLE user_roles MODIFY COLUMN role ENUM('SUPER_ADMIN','AUCTION_ADMIN','PLAYER') NOT NULL"
      );
      console.log("Updated user_roles enum to include PLAYER");
    } catch (err) {
      console.warn("Notice updating user_roles enum:", err.message);
    }

    // 2. Create player_profiles table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS player_profiles (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        user_id BIGINT NULL,
        player_name VARCHAR(150) NOT NULL,
        mobile VARCHAR(20) NOT NULL,
        normalized_mobile VARCHAR(20) NOT NULL,
        email VARCHAR(150) NULL,
        photo_url VARCHAR(500) NULL,
        original_photo_url VARCHAR(500) NULL,
        category VARCHAR(100) NULL,
        player_role VARCHAR(100) NULL,
        batting_style VARCHAR(100) NULL,
        bowling_style VARCHAR(100) NULL,
        base_price DECIMAL(12,2) DEFAULT 0,
        tshirt_size VARCHAR(20) NULL,
        age INT NULL,
        area VARCHAR(150) NULL,
        previous_team VARCHAR(150) NULL,
        extra_data JSON NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_normalized_mobile (normalized_mobile),
        INDEX idx_user_id (user_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    console.log("Created/verified player_profiles table");

    // 3. Add user_id to players table if it doesn't already exist
    try {
      const [cols] = await pool.query(
        "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'players' AND COLUMN_NAME = 'user_id'"
      );
      if (cols.length === 0) {
        await pool.query(
          "ALTER TABLE players ADD COLUMN user_id BIGINT NULL AFTER organization_id, ADD INDEX idx_player_user_id (user_id)"
        );
        console.log("Added user_id column to players table");
      }
    } catch (err) {
      console.warn("Notice checking/adding user_id on players:", err.message);
    }

    console.log("Migration 021 completed successfully.");
  },
};

