-- =====================================================================
-- SmartPay: Digital Payment Simulator & ACID Transaction Management System
-- Stored Functions for Read-Only Balance, Cashflow & Activity Calculations
-- Compatible with MySQL 8.0+
-- Security Note: Read-only (READS SQL DATA); excludes password_hash & upi_pin
-- =====================================================================

USE `smartpay_db`;

-- Drop existing functions cleanly if re-running this script
DROP FUNCTION IF EXISTS `fn_get_user_balance`;
DROP FUNCTION IF EXISTS `fn_calculate_net_cashflow`;
DROP FUNCTION IF EXISTS `fn_get_user_transaction_count`;

DELIMITER //

-- ---------------------------------------------------------------------
-- 1. STORED FUNCTION: fn_get_user_balance
-- Purpose: Return the total simulated bank balance across all bank
--          accounts owned by a given user.
-- ---------------------------------------------------------------------
CREATE FUNCTION `fn_get_user_balance`(
    p_user_id INT
)
RETURNS DECIMAL(12, 2)
READS SQL DATA
BEGIN
    DECLARE v_total_balance DECIMAL(12, 2) DEFAULT 0.00;

    SELECT COALESCE(SUM(balance), 0.00)
    INTO v_total_balance
    FROM `bank_accounts`
    WHERE user_id = p_user_id;

    RETURN v_total_balance;
END //

-- ---------------------------------------------------------------------
-- 2. STORED FUNCTION: fn_calculate_net_cashflow
-- Purpose: Return net cashflow (total successful received minus total
--          successful sent) for a given user. Returns 0.00 when there
--          are no matching transactions.
-- ---------------------------------------------------------------------
CREATE FUNCTION `fn_calculate_net_cashflow`(
    p_user_id INT
)
RETURNS DECIMAL(12, 2)
READS SQL DATA
BEGIN
    DECLARE v_net_cashflow DECIMAL(12, 2) DEFAULT 0.00;

    SELECT
        COALESCE(SUM(CASE WHEN receiver_id = p_user_id THEN amount ELSE 0.00 END), 0.00)
        - COALESCE(SUM(CASE WHEN sender_id = p_user_id THEN amount ELSE 0.00 END), 0.00)
    INTO v_net_cashflow
    FROM `transactions`
    WHERE (sender_id = p_user_id OR receiver_id = p_user_id)
      AND status = 'SUCCESS';

    RETURN v_net_cashflow;
END //

-- ---------------------------------------------------------------------
-- 3. STORED FUNCTION: fn_get_user_transaction_count
-- Purpose: Return total count of successful transactions involving a
--          given user (both sent and received) without double-counting.
-- ---------------------------------------------------------------------
CREATE FUNCTION `fn_get_user_transaction_count`(
    p_user_id INT
)
RETURNS INT
READS SQL DATA
BEGIN
    DECLARE v_txn_count INT DEFAULT 0;

    SELECT COUNT(DISTINCT transaction_id)
    INTO v_txn_count
    FROM `transactions`
    WHERE (sender_id = p_user_id OR receiver_id = p_user_id)
      AND status = 'SUCCESS';

    RETURN COALESCE(v_txn_count, 0);
END //

DELIMITER ;

-- ---------------------------------------------------------------------
-- SAMPLE TESTING SELECT STATEMENTS (Read-Only):
-- SELECT fn_get_user_balance(1) AS user_1_balance;
-- SELECT fn_calculate_net_cashflow(1) AS user_1_net_cashflow;
-- SELECT fn_get_user_transaction_count(1) AS user_1_txn_count;
-- ---------------------------------------------------------------------
