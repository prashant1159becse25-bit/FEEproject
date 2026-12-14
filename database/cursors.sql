-- =====================================================================
-- SmartPay: Digital Payment Simulator & ACID Transaction Management System
-- Cursor Demonstration: Row-by-Row Transaction Passbook & Audit
-- Compatible with MySQL 8.0+
-- Security & Safety: Read-only on permanent tables; uses a session-scoped
--                    TEMPORARY TABLE and excludes password_hash & upi_pin.
-- =====================================================================

USE `smartpay_db`;

DROP PROCEDURE IF EXISTS `sp_cursor_user_passbook`;

DELIMITER //

-- ---------------------------------------------------------------------
-- STORED PROCEDURE: sp_cursor_user_passbook
-- Purpose: Use a MySQL CURSOR to iterate chronologically over a user's
--          successful transactions, compute a running net cashflow row
--          by row, and return both the running passbook and a summary.
-- ---------------------------------------------------------------------
CREATE PROCEDURE `sp_cursor_user_passbook`(
    IN p_user_id INT
)
BEGIN
    -- 1. Declare scalar variables to hold each fetched row & running totals
    DECLARE v_done BOOLEAN DEFAULT FALSE;
    DECLARE v_txn_id INT;
    DECLARE v_txn_ref VARCHAR(64);
    DECLARE v_sender_id INT;
    DECLARE v_receiver_id INT;
    DECLARE v_counterparty_name VARCHAR(100);
    DECLARE v_counterparty_upi VARCHAR(100);
    DECLARE v_amount DECIMAL(12, 2);
    DECLARE v_category VARCHAR(30);
    DECLARE v_txn_date TIMESTAMP;

    DECLARE v_direction VARCHAR(10);
    DECLARE v_running_net DECIMAL(12, 2) DEFAULT 0.00;
    DECLARE v_total_sent DECIMAL(12, 2) DEFAULT 0.00;
    DECLARE v_total_received DECIMAL(12, 2) DEFAULT 0.00;
    DECLARE v_sent_count INT DEFAULT 0;
    DECLARE v_received_count INT DEFAULT 0;
    DECLARE v_seq INT DEFAULT 0;

    -- 2. DECLARE CURSOR: Select successful transactions for the given user
    --    ordered chronologically so running cashflow is calculated in order.
    DECLARE cur_user_txns CURSOR FOR
        SELECT
            t.transaction_id,
            t.txn_reference,
            t.sender_id,
            t.receiver_id,
            CASE
                WHEN t.sender_id = p_user_id THEN r.name
                ELSE s.name
            END AS counterparty_name,
            CASE
                WHEN t.sender_id = p_user_id THEN r.upi_id
                ELSE s.upi_id
            END AS counterparty_upi,
            t.amount,
            t.category,
            t.created_at
        FROM `transactions` t
        INNER JOIN `users` s ON t.sender_id = s.user_id
        INNER JOIN `users` r ON t.receiver_id = r.user_id
        WHERE (t.sender_id = p_user_id OR t.receiver_id = p_user_id)
          AND t.status = 'SUCCESS'
        ORDER BY t.created_at ASC, t.transaction_id ASC;

    -- 3. DECLARE NOT FOUND HANDLER: Signals end of cursor rows when FETCH
    --    reaches the end of the result set.
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done = TRUE;

    -- Session-only temporary table to store processed rows (no permanent table created)
    DROP TEMPORARY TABLE IF EXISTS `tmp_user_passbook`;
    CREATE TEMPORARY TABLE `tmp_user_passbook` (
        `seq_no` INT NOT NULL,
        `transaction_id` INT NOT NULL,
        `txn_reference` VARCHAR(64) NOT NULL,
        `direction` VARCHAR(10) NOT NULL,
        `counterparty_name` VARCHAR(100) NOT NULL,
        `counterparty_upi` VARCHAR(100) NOT NULL,
        `category` VARCHAR(30) NOT NULL,
        `amount` DECIMAL(12, 2) NOT NULL,
        `running_net_cashflow` DECIMAL(12, 2) NOT NULL,
        `txn_date` TIMESTAMP NOT NULL
    );

    -- 4. OPEN CURSOR: Executes the cursor query and prepares rows for fetching
    OPEN cur_user_txns;

    -- 5. LOOP + FETCH: Process each transaction row one by one
    read_loop: LOOP
        FETCH cur_user_txns INTO
            v_txn_id,
            v_txn_ref,
            v_sender_id,
            v_receiver_id,
            v_counterparty_name,
            v_counterparty_upi,
            v_amount,
            v_category,
            v_txn_date;

        -- Exit loop cleanly when no more rows remain
        IF v_done THEN
            LEAVE read_loop;
        END IF;

        SET v_seq = v_seq + 1;

        IF v_sender_id = p_user_id THEN
            SET v_direction = 'SENT';
            SET v_total_sent = v_total_sent + v_amount;
            SET v_sent_count = v_sent_count + 1;
            SET v_running_net = v_running_net - v_amount;
        ELSE
            SET v_direction = 'RECEIVED';
            SET v_total_received = v_total_received + v_amount;
            SET v_received_count = v_received_count + 1;
            SET v_running_net = v_running_net + v_amount;
        END IF;

        INSERT INTO `tmp_user_passbook` (
            seq_no,
            transaction_id,
            txn_reference,
            direction,
            counterparty_name,
            counterparty_upi,
            category,
            amount,
            running_net_cashflow,
            txn_date
        ) VALUES (
            v_seq,
            v_txn_id,
            v_txn_ref,
            v_direction,
            v_counterparty_name,
            v_counterparty_upi,
            v_category,
            v_amount,
            v_running_net,
            v_txn_date
        );
    END LOOP read_loop;

    -- 6. CLOSE CURSOR: Release cursor memory and server resources
    CLOSE cur_user_txns;

    -- Result Set 1: Chronological row-by-row passbook with running cashflow
    SELECT
        seq_no,
        transaction_id,
        txn_reference,
        direction,
        counterparty_name,
        counterparty_upi,
        category,
        amount,
        running_net_cashflow,
        txn_date
    FROM `tmp_user_passbook`
    ORDER BY seq_no ASC;

    -- Result Set 2: Summary totals computed during cursor iteration
    SELECT
        p_user_id AS user_id,
        v_seq AS total_transactions_processed,
        v_sent_count AS sent_count,
        v_received_count AS received_count,
        v_total_sent AS total_sent,
        v_total_received AS total_received,
        v_running_net AS final_net_cashflow;

    -- Clean up temporary table at end of procedure execution
    DROP TEMPORARY TABLE IF EXISTS `tmp_user_passbook`;
END //

DELIMITER ;

-- ---------------------------------------------------------------------
-- SAMPLE CALL STATEMENTS & EXPECTED OUTPUT FORMAT:
--
-- CALL sp_cursor_user_passbook(1);
--
-- Expected Result Set 1 (Row-by-row running passbook):
--   seq_no | transaction_id | txn_reference   | direction | counterparty_name | counterparty_upi | category | amount  | running_net_cashflow | txn_date
--   1      | 1              | TXN260801101501 | SENT      | Ayush Joshi       | ayush@smartpay   | Food     | 450.00  | -450.00              | 2026-08-05 19:30:00
--   2      | 2              | TXN260802112002 | SENT      | Pulkit Mittal     | pulkit@smartpay  | Shopping | 1200.00 | -1650.00             | 2026-08-08 14:15:00
--   ...
--
-- Expected Result Set 2 (Cursor totals summary):
--   user_id | total_transactions_processed | sent_count | received_count | total_sent | total_received | final_net_cashflow
--   1       | 41                           | 32         | 9              | 20436.00   | 6600.00        | -13836.00
--
-- Test user with zero transactions:
-- CALL sp_cursor_user_passbook(6);
--   Result Set 1: Empty set (0 rows)
--   Result Set 2: user_id=6, total_transactions_processed=0, sent_count=0, received_count=0, total_sent=0.00, total_received=0.00, final_net_cashflow=0.00
-- ---------------------------------------------------------------------
