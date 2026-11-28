"use strict";

const pool = require("../config/db");

async function up() {
  const conn = await pool.getConnection();
  try {
    console.log("Running migration 023: Add top_up_amount to teams...");

    // 1. Add top_up_amount to teams if it doesn't exist
    const [cols] = await conn.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'teams' AND COLUMN_NAME = 'top_up_amount'`
    );

    if (cols.length === 0) {
      await conn.query(
        `ALTER TABLE teams ADD COLUMN top_up_amount DECIMAL(14,2) NOT NULL DEFAULT 0.00 AFTER total_purse`
      );
      console.log("Added column top_up_amount to teams table.");
    } else {
      console.log("Column top_up_amount already exists in teams table.");
    }

    // 2. Update sp_get_public_auction_snapshot to include top_up_amount
    await conn.query("DROP PROCEDURE IF EXISTS sp_get_public_auction_snapshot");
    const spSnapshot = `
      CREATE PROCEDURE sp_get_public_auction_snapshot(IN p_auction_id BIGINT)
      BEGIN
        -- 0. Auction details
        SELECT a.*, o.organization_name 
        FROM auctions a 
        LEFT JOIN organizations o ON a.organization_id = o.id 
        WHERE a.id = p_auction_id;
        
        -- 1. State details (with current player and highest bidder team info)
        SELECT s.*, 
               p.player_name, p.category, p.player_role, p.base_price, p.photo_url, p.age, p.area, p.batting_style, p.bowling_style, p.player_info, p.serial_number,
               t.team_name AS highest_team_name
        FROM auction_state s
        LEFT JOIN players p ON s.current_player_id = p.id
        LEFT JOIN teams t ON s.highest_team_id = t.id
        WHERE s.auction_id = p_auction_id;

        -- 2. Teams (auto-calculated including top_up_amount and ground truth of sold players)
        SELECT 
          t.id, 
          t.team_name, 
          t.owner_name, 
          t.logo_url, 
          COALESCE(t.top_up_amount, 0) AS top_up_amount,
          (COALESCE(
            NULLIF(t.total_purse, 0),
            NULLIF(a.total_purse_per_team, 0),
            NULLIF(a.default_purse_per_team, 0),
            0
          ) + COALESCE(t.top_up_amount, 0)) AS total_purse, 
          GREATEST(0, (COALESCE(
            NULLIF(t.total_purse, 0),
            NULLIF(a.total_purse_per_team, 0),
            NULLIF(a.default_purse_per_team, 0),
            0
          ) + COALESCE(t.top_up_amount, 0)) - COALESCE((SELECT SUM(sold_price) FROM players WHERE sold_team_id = t.id AND status = 'SOLD' AND COALESCE(is_deleted, 0) = 0), 0)) AS remaining_purse, 
          COALESCE((SELECT SUM(sold_price) FROM players WHERE sold_team_id = t.id AND status = 'SOLD' AND COALESCE(is_deleted, 0) = 0), 0) AS used_amount 
        FROM teams t
        JOIN auctions a ON a.id = t.auction_id
        WHERE t.auction_id = p_auction_id AND COALESCE(t.is_deleted, 0) = 0;

        -- 3. Sold Players
        SELECT p.*, t.team_name as sold_team_name 
        FROM players p 
        LEFT JOIN teams t ON p.sold_team_id = t.id 
        WHERE p.auction_id = p_auction_id AND p.status = 'SOLD' AND COALESCE(p.is_deleted, 0) = 0;

        -- 4. Unsold Players
        SELECT p.* FROM players p WHERE p.auction_id = p_auction_id AND p.status = 'UNSOLD' AND COALESCE(p.is_deleted, 0) = 0;

        -- 5. Categories
        SELECT * FROM auction_categories WHERE auction_id = p_auction_id ORDER BY display_order ASC;

        -- 6. Recent Logs
        SELECT * FROM auction_logs WHERE auction_id = p_auction_id ORDER BY id DESC LIMIT 50;
      END;
    `;
    await conn.query(spSnapshot);
    console.log("Updated stored procedure sp_get_public_auction_snapshot with top_up_amount support.");

    console.log("Migration 023 completed successfully.");
  } catch (error) {
    console.error("Migration 023 failed:", error);
    throw error;
  } finally {
    conn.release();
  }
}

if (require.main === module) {
  up()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

module.exports = { up };
