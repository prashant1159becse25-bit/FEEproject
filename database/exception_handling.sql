-- =====================================================================
-- SmartPay: Digital Payment Simulator & ACID Transaction Management System
-- SQL Exception Handling Demonstration
-- Compatible with MySQL 8.0+
-- Security & Safety: Read-only; excludes password_hash & upi_pin
-- =====================================================================

USE `smartpay_db`;

DROP PROCEDURE IF EXISTS `sp_demo_exception_handling`;

DELIMITER //

-- ---------------------------------------------------------------------
-- STORED PROCEDURE: sp_demo_exception_handling
-- Purpose: Safely validate a user_id, raise a custom SQLSTATE '45000'
--          exception for invalid or missing users, and catch it cleanly
--          using DECLARE EXIT HANDLER FOR SQLEXCEPTION.
-- ---------------------------------------------------------------------
CREATE PROCEDURE `sp_demo_exception_handling`(
    IN p_user_id INT
)
BEGIN
    DECLARE v_user_exists INT DEFAULT 0;
    DECLARE v_sql_state CHAR(5) DEFAULT '00000';
    DECLARE v_error_message TEXT DEFAULT '';

    -- 1. Exception Handler: Catches any SQLEXCEPTION (including custom SIGNAL '45000')
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1
            v_sql_state = RETURNED_SQLSTATE,
            v_error_message = MESSAGE_TEXT;

        SELECT
            'ERROR_HANDLED' AS execution_status,
            v_sql_state AS sql_state,
            v_error_message AS error_message,
            p_user_id AS requested_user_id;
    END;

    -- 2. Validate input parameter before querying
    IF p_user_id IS NULL OR p_user_id <= 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Invalid input: p_user_id must be a positive integer.';
    END IF;

    -- 3. Check whether the user exists in the users table
    SELECT COUNT(*)
    INTO v_user_exists
    FROM `users`
    WHERE user_id = p_user_id;

    IF v_user_exists = 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'User not found: No SmartPay user exists with the given user_id.';
    END IF;

    -- 4. Return safe user & primary account details (no password_hash or upi_pin)
    SELECT
        'SUCCESS' AS execution_status,
        u.user_id,
        u.name,
        u.email,
        u.phone,
        u.upi_id,
        u.role,
        b.bank_name,
        CONCAT('XXXX', RIGHT(b.account_number, 4)) AS masked_account_number,
        COALESCE(b.balance, 0.00) AS current_balance,
        u.created_at
    FROM `users` u
    LEFT JOIN `bank_accounts` b
        ON u.user_id = b.user_id AND b.is_primary = TRUE
    WHERE u.user_id = p_user_id;
END //

DELIMITER ;

-- ---------------------------------------------------------------------
-- SAMPLE CALL STATEMENTS:
-- 1. Existing user:
-- CALL sp_demo_exception_handling(1);
--
-- 2. Non-existent user (triggers custom SIGNAL '45000' caught by EXIT HANDLER):
-- CALL sp_demo_exception_handling(99999);
--
-- 3. Invalid input (NULL or <= 0, caught by EXIT HANDLER):
-- CALL sp_demo_exception_handling(-5);
-- CALL sp_demo_exception_handling(NULL);
-- ---------------------------------------------------------------------
