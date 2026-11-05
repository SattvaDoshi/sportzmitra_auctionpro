module.exports = {
  up: async (pool) => {
    console.log("Migration 020: Updating SPs to auto-calculate team remaining purse from ground truth...");

    // 1. Update sp_place_bid
    await pool.query("DROP PROCEDURE IF EXISTS sp_place_bid");
    const spPlaceBid = `
      CREATE PROCEDURE sp_place_bid(
        IN p_auction_id BIGINT,
        IN p_player_id BIGINT,
        IN p_team_id BIGINT,
        IN p_bid_amount DECIMAL(12,2),
        IN p_user_id BIGINT
      )
      BEGIN
        DECLARE v_current_player_id BIGINT DEFAULT NULL;
        DECLARE v_base_price DECIMAL(12,2) DEFAULT 0;
        DECLARE v_remaining_purse DECIMAL(12,2) DEFAULT 0;
        DECLARE v_player_status VARCHAR(30) DEFAULT NULL;
        DECLARE v_team_player_count INT DEFAULT 0;
        DECLARE v_team_player_limit INT DEFAULT NULL;
        DECLARE v_auction_player_limit INT DEFAULT 0;

        -- Get current player from state
        SELECT current_player_id INTO v_current_player_id
        FROM auction_state
        WHERE auction_id = p_auction_id;

        IF v_current_player_id IS NULL OR v_current_player_id <> p_player_id THEN
          SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Player is not the current active player';
        END IF;

        -- Get player base price and status
        SELECT base_price, status INTO v_base_price, v_player_status
        FROM players
        WHERE id = p_player_id AND auction_id = p_auction_id;

        IF v_player_status NOT IN ('IN_AUCTION', 'AVAILABLE') THEN
          SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Player is not available for bidding';
        END IF;

        IF p_bid_amount < COALESCE(v_base_price, 0) THEN
          SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Bid cannot be below base price';
        END IF;

        -- Get team remaining purse (auto-calculated from total_purse - sum(sold_price)) and player limit
        SELECT 
          GREATEST(0, COALESCE(
            NULLIF(t.total_purse, 0),
            NULLIF(a.total_purse_per_team, 0),
            NULLIF(a.default_purse_per_team, 0),
            0
          ) - COALESCE((SELECT SUM(sold_price) FROM players WHERE sold_team_id = t.id AND status = 'SOLD' AND COALESCE(is_deleted, 0) = 0), 0)),
          t.player_limit
        INTO v_remaining_purse, v_team_player_limit
        FROM teams t
        JOIN auctions a ON a.id = t.auction_id
        WHERE t.id = p_team_id AND t.auction_id = p_auction_id AND t.status = 'ACTIVE';

        IF v_remaining_purse IS NULL THEN
          SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Team not found or inactive';
        END IF;

        IF p_bid_amount > v_remaining_purse THEN
          SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Bid exceeds team remaining purse';
        END IF;

        -- Get team current players count
        SELECT COUNT(id) INTO v_team_player_count
        FROM players
        WHERE sold_team_id = p_team_id AND auction_id = p_auction_id AND status = 'SOLD' AND COALESCE(is_deleted, 0) = 0;

        -- Get auction default player limit
        SELECT players_per_team INTO v_auction_player_limit
        FROM auctions
        WHERE id = p_auction_id;

        IF v_team_player_count >= COALESCE(v_team_player_limit, v_auction_player_limit, 999) AND COALESCE(v_team_player_limit, v_auction_player_limit, 0) > 0 THEN
          SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Team has reached its maximum player limit';
        END IF;

        -- Update auction state
        UPDATE auction_state
        SET current_bid = p_bid_amount,
            highest_team_id = p_team_id,
            updated_by_user_id = p_user_id,
            updated_at = NOW()
        WHERE auction_id = p_auction_id;

        -- Log bid
        INSERT INTO auction_action_logs
          (auction_id, player_id, team_id, action_type, new_data, performed_by_user_id, reason)
        VALUES
          (p_auction_id, p_player_id, p_team_id, 'BID_PLACED',
           JSON_OBJECT('bid_amount', p_bid_amount), p_user_id, 'Bid placed');

        -- Return full snapshot
        CALL sp_get_public_auction_snapshot(p_auction_id);
      END;
    `;
    await pool.query(spPlaceBid);
    console.log("sp_place_bid updated.");

    // 2. Update sp_mark_player_sold
    await pool.query("DROP PROCEDURE IF EXISTS sp_mark_player_sold");
    const spMarkSold = `
      CREATE PROCEDURE sp_mark_player_sold(
        IN p_auction_id BIGINT,
        IN p_user_id BIGINT
      )
      BEGIN
        DECLARE v_player_id BIGINT DEFAULT NULL;
        DECLARE v_team_id BIGINT DEFAULT NULL;
        DECLARE v_bid_amount DECIMAL(12,2) DEFAULT 0;
        DECLARE v_player_name VARCHAR(150) DEFAULT NULL;
        DECLARE v_team_name VARCHAR(150) DEFAULT NULL;
        DECLARE v_unsold_count INT DEFAULT 0;
        DECLARE v_remaining_purse DECIMAL(12,2) DEFAULT 0;
        DECLARE v_team_player_count INT DEFAULT 0;
        DECLARE v_team_player_limit INT DEFAULT NULL;
        DECLARE v_auction_player_limit INT DEFAULT 0;

        -- Get current state
        SELECT current_player_id, highest_team_id, current_bid
        INTO v_player_id, v_team_id, v_bid_amount
        FROM auction_state
        WHERE auction_id = p_auction_id;

        IF v_player_id IS NULL THEN
          SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'No active player to mark as sold';
        END IF;

        IF v_team_id IS NULL THEN
          SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'No team has placed a bid yet';
        END IF;

        -- Get player details
        SELECT player_name, COALESCE(unsold_count, 0) INTO v_player_name, v_unsold_count
        FROM players WHERE id = v_player_id;

        -- Get team details (name, purse auto-calculated from total_purse - sum(sold_price), limit)
        SELECT 
          t.team_name, 
          GREATEST(0, COALESCE(
            NULLIF(t.total_purse, 0),
            NULLIF(a.total_purse_per_team, 0),
            NULLIF(a.default_purse_per_team, 0),
            0
          ) - COALESCE((SELECT SUM(sold_price) FROM players WHERE sold_team_id = t.id AND status = 'SOLD' AND COALESCE(is_deleted, 0) = 0), 0)),
          t.player_limit
        INTO v_team_name, v_remaining_purse, v_team_player_limit
        FROM teams t
        JOIN auctions a ON a.id = t.auction_id
        WHERE t.id = v_team_id AND t.auction_id = p_auction_id;

        IF v_bid_amount > v_remaining_purse THEN
          SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Bid exceeds team remaining purse';
        END IF;

        -- Check roster limit
        SELECT COUNT(id) INTO v_team_player_count
        FROM players
        WHERE sold_team_id = v_team_id AND auction_id = p_auction_id AND status = 'SOLD' AND COALESCE(is_deleted, 0) = 0;

        SELECT players_per_team INTO v_auction_player_limit
        FROM auctions
        WHERE id = p_auction_id;

        IF v_team_player_count >= COALESCE(v_team_player_limit, v_auction_player_limit, 999) AND COALESCE(v_team_player_limit, v_auction_player_limit, 0) > 0 THEN
          SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Team has reached its maximum player limit';
        END IF;

        -- Mark player as SOLD
        UPDATE players
        SET status = 'SOLD',
            sold_team_id = v_team_id,
            sold_price = v_bid_amount,
            sold_amount = v_bid_amount,
            sold_at = NOW()
        WHERE id = v_player_id AND auction_id = p_auction_id;

        -- Auto calculate and sync team purse
        UPDATE teams t
        JOIN auctions a ON a.id = t.auction_id
        SET t.remaining_purse = GREATEST(0, COALESCE(
              NULLIF(t.total_purse, 0),
              NULLIF(a.total_purse_per_team, 0),
              NULLIF(a.default_purse_per_team, 0),
              0
            ) - (
              SELECT COALESCE(SUM(sold_price), 0)
              FROM players
              WHERE sold_team_id = t.id AND status = 'SOLD' AND COALESCE(is_deleted, 0) = 0
            )),
            t.balance_purse = t.remaining_purse
        WHERE t.id = v_team_id AND t.auction_id = p_auction_id;

        -- Update auction state to SOLD
        UPDATE auction_state
        SET state = 'SOLD',
            updated_by_user_id = p_user_id,
            updated_at = NOW()
        WHERE auction_id = p_auction_id;

        -- Log the sale
        INSERT INTO auction_action_logs
          (auction_id, player_id, team_id, action_type, new_data, performed_by_user_id, reason)
        VALUES
          (p_auction_id, v_player_id, v_team_id, 'PLAYER_SOLD',
           JSON_OBJECT('player_id', v_player_id, 'player_name', v_player_name,
                       'team_id', v_team_id, 'team_name', v_team_name,
                       'sold_amount', v_bid_amount),
           p_user_id, 'Player sold');

        -- Log attempt
        INSERT INTO player_auction_attempts
          (auction_id, player_id, team_id, attempt_type, attempt_no, result, bid_amount, created_by_user_id, reason)
        VALUES
          (p_auction_id, v_player_id, v_team_id, 'SOLD', COALESCE(v_unsold_count, 0) + 1, 'SOLD',
           v_bid_amount, p_user_id, 'Player sold in auction');

        -- Return full snapshot
        CALL sp_get_public_auction_snapshot(p_auction_id);
      END;
    `;
    await pool.query(spMarkSold);
    console.log("sp_mark_player_sold updated.");

    // 3. Update sp_get_public_auction_snapshot
    await pool.query("DROP PROCEDURE IF EXISTS sp_get_public_auction_snapshot");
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

        -- 2. Teams (auto-calculated from ground truth of sold players)
        SELECT 
          t.id, 
          t.team_name, 
          t.owner_name, 
          t.logo_url, 
          COALESCE(
            NULLIF(t.total_purse, 0),
            NULLIF(a.total_purse_per_team, 0),
            NULLIF(a.default_purse_per_team, 0),
            0
          ) AS total_purse, 
          GREATEST(0, COALESCE(
            NULLIF(t.total_purse, 0),
            NULLIF(a.total_purse_per_team, 0),
            NULLIF(a.default_purse_per_team, 0),
            0
          ) - COALESCE((SELECT SUM(sold_price) FROM players WHERE sold_team_id = t.id AND status = 'SOLD' AND COALESCE(is_deleted, 0) = 0), 0)) AS remaining_purse, 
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

        -- 5. Pending Players (AVAILABLE, IN_AUCTION)
        SELECT p.* FROM players p WHERE p.auction_id = p_auction_id AND p.status IN ('AVAILABLE', 'IN_AUCTION') AND COALESCE(p.is_deleted, 0) = 0;

        -- 6. Category Summary ordered by display_order
        SELECT p.category, COUNT(*) as total, SUM(p.status='SOLD') as sold, SUM(p.status='UNSOLD') as unsold, SUM(p.status IN ('AVAILABLE', 'IN_AUCTION')) as pending 
        FROM players p
        LEFT JOIN auction_categories ac ON ac.auction_id = p_auction_id AND ac.category_name = p.category
        WHERE p.auction_id = p_auction_id AND COALESCE(p.is_deleted, 0) = 0 
        GROUP BY p.category, ac.display_order
        ORDER BY COALESCE(ac.display_order, 999) ASC, p.category ASC;

        -- 7. Dashboard Summary (total_balance calculated from dynamic remaining purse)
        SELECT 
          (SELECT COUNT(*) FROM teams WHERE auction_id = p_auction_id AND COALESCE(is_deleted, 0) = 0) as total_teams,
          (SELECT COUNT(*) FROM players WHERE auction_id = p_auction_id AND COALESCE(is_deleted, 0) = 0) as total_players,
          (SELECT COALESCE(SUM(status='SOLD'), 0) FROM players WHERE auction_id = p_auction_id AND COALESCE(is_deleted, 0) = 0) as sold_players,
          (SELECT COALESCE(SUM(status='UNSOLD' OR status='FINAL_UNSOLD'), 0) FROM players WHERE auction_id = p_auction_id AND COALESCE(is_deleted, 0) = 0) as unsold_players,
          (SELECT COALESCE(SUM(status IN ('AVAILABLE', 'IN_AUCTION')), 0) FROM players WHERE auction_id = p_auction_id AND COALESCE(is_deleted, 0) = 0) as pending_players,
          (SELECT COALESCE(SUM(
            GREATEST(0, COALESCE(
              NULLIF(t.total_purse, 0),
              NULLIF(a.total_purse_per_team, 0),
              NULLIF(a.default_purse_per_team, 0),
              0
            ) - COALESCE((SELECT SUM(sold_price) FROM players WHERE sold_team_id = t.id AND status = 'SOLD' AND COALESCE(is_deleted, 0) = 0), 0))
          ), 0) FROM teams t JOIN auctions a ON a.id = t.auction_id WHERE t.auction_id = p_auction_id AND COALESCE(t.is_deleted, 0) = 0) as total_balance,
          (SELECT COALESCE(MAX(sold_price), 0) FROM players WHERE auction_id = p_auction_id AND COALESCE(is_deleted, 0) = 0 AND status='SOLD') as highest_bid;
      END;
    `;
    await pool.query(spSnapshot);
    console.log("sp_get_public_auction_snapshot updated.");

    // 4. Data fix: synchronize total_purse and remaining_purse across all existing teams
    await pool.query(`
      UPDATE teams t
      JOIN auctions a ON a.id = t.auction_id
      SET t.total_purse = COALESCE(
            NULLIF(t.total_purse, 0),
            NULLIF(a.total_purse_per_team, 0),
            NULLIF(a.default_purse_per_team, 0),
            t.remaining_purse,
            0
          ),
          t.remaining_purse = GREATEST(0, COALESCE(
            NULLIF(t.total_purse, 0),
            NULLIF(a.total_purse_per_team, 0),
            NULLIF(a.default_purse_per_team, 0),
            t.remaining_purse,
            0
          ) - COALESCE((
            SELECT SUM(sold_price)
            FROM players p
            WHERE p.sold_team_id = t.id AND p.status = 'SOLD' AND COALESCE(p.is_deleted, 0) = 0
          ), 0)),
          t.balance_purse = t.remaining_purse
      WHERE COALESCE(t.is_deleted, 0) = 0;
    `);
    console.log("Existing teams synchronized with ground truth.");
  },
  down: async (pool) => {}
};

