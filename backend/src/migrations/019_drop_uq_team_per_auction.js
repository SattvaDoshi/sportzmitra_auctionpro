module.exports = {
  up: async (pool) => {
    // 1. Check if uq_team_per_auction constraint exists and drop it
    const [indexes] = await pool.query(`
      SHOW INDEX FROM teams WHERE Key_name = 'uq_team_per_auction'
    `);

    if (indexes.length > 0) {
      await pool.query(`
        ALTER TABLE teams DROP INDEX uq_team_per_auction
      `);
      console.log("Dropped uq_team_per_auction constraint from teams table");
    }

    // 2. Add an index on (auction_id, team_name) for fast lookups if not exists
    const [lookupIndex] = await pool.query(`
      SHOW INDEX FROM teams WHERE Key_name = 'idx_teams_auction_team_name'
    `);

    if (lookupIndex.length === 0) {
      await pool.query(`
        ALTER TABLE teams ADD KEY idx_teams_auction_team_name (auction_id, team_name)
      `);
      console.log("Added idx_teams_auction_team_name index on teams table");
    }
  },

  down: async (pool) => {
    // Re-add unique key if rolled back
    const [indexes] = await pool.query(`
      SHOW INDEX FROM teams WHERE Key_name = 'uq_team_per_auction'
    `);

    if (indexes.length === 0) {
      await pool.query(`
        ALTER TABLE teams ADD UNIQUE KEY uq_team_per_auction (auction_id, team_name)
      `);
    }
  }
};

