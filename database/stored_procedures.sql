-- =====================================================================
-- SmartPay: Digital Payment Simulator & ACID Transaction Management System
-- Stored Procedures for Reporting & Statement Retrieval
-- Compatible with MySQL 8.0+
-- Security Note: Excludes sensitive credentials (password_hash, upi_pin)
-- =====================================================================

USE `smartpay_db`;

-- Drop existing procedures cleanly if re-running this script
DROP PROCEDURE IF EXISTS `sp_user_monthly_statement`;
DROP PROCEDURE IF EXISTS `sp_get_user_account_summary`;
DROP PROCEDURE IF EXISTS `sp_get_bill_split_details`;

DELIMITER //

-- ---------------------------------------------------------------------
-- 1. STORED PROCEDURE: sp_user_monthly_statement
-- Purpose: Retrieve all successful sent and received transactions for a
--          given user in a specific year and month.
-- ---------------------------------------------------------------------
CREATE PROCEDURE `sp_user_monthly_statement`(
    IN p_user_id INT,
    IN p_year INT,
    IN p_month INT
)
BEGIN
    SELECT
        t.transaction_id,
        t.txn_reference,
        s.name AS sender_name,
        s.upi_id AS sender_upi_id,
        r.name AS receiver_name,
        r.upi_id AS receiver_upi_id,
        CASE
            WHEN t.sender_id = p_user_id THEN 'SENT'
            ELSE 'RECEIVED'
        END AS flow_direction,
        t.amount,
        t.category,
        t.description,
        t.status,
        t.created_at AS transaction_date
    FROM `transactions` t
    INNER JOIN `users` s ON t.sender_id = s.user_id
    INNER JOIN `users` r ON t.receiver_id = r.user_id
    WHERE (t.sender_id = p_user_id OR t.receiver_id = p_user_id)
      AND t.status = 'SUCCESS'
      AND YEAR(t.created_at) = p_year
      AND MONTH(t.created_at) = p_month
    ORDER BY t.created_at DESC;
END //

-- ---------------------------------------------------------------------
-- 2. STORED PROCEDURE: sp_get_user_account_summary
-- Purpose: Retrieve non-sensitive account balance, transaction totals,
--          and earned cashback summary for a given user by reusing
--          the existing vw_user_account_summary view.
-- ---------------------------------------------------------------------
CREATE PROCEDURE `sp_get_user_account_summary`(
    IN p_user_id INT
)
BEGIN
    SELECT
        user_id,
        name,
        email,
        phone,
        upi_id,
        role,
        account_id,
        bank_name,
        ifsc_code,
        masked_account_number,
        current_balance,
        total_sent_txns,
        total_amount_sent,
        total_received_txns,
        total_amount_received,
        total_cashback_earned,
        created_at
    FROM `vw_user_account_summary`
    WHERE user_id = p_user_id;
END //

-- ---------------------------------------------------------------------
-- 3. STORED PROCEDURE: sp_get_bill_split_details
-- Purpose: Display bill split header details and the breakdown of all
--          members including share amount, payment status, and payment date.
-- ---------------------------------------------------------------------
CREATE PROCEDURE `sp_get_bill_split_details`(
    IN p_split_id INT
)
BEGIN
    -- Result Set 1: Bill Split Header Information
    SELECT
        s.split_id,
        s.title AS split_title,
        u.name AS creator_name,
        u.upi_id AS creator_upi_id,
        s.total_amount,
        s.per_person_amount,
        s.status AS split_status,
        s.created_at
    FROM `bill_splits` s
    INNER JOIN `users` u ON s.creator_id = u.user_id
    WHERE s.split_id = p_split_id;

    -- Result Set 2: Individual Member Shares & Payment Status
    SELECT
        m.member_id,
        m.split_id,
        m.user_id,
        u.name AS member_name,
        u.upi_id AS member_upi_id,
        m.share_amount,
        CASE
            WHEN m.has_paid = TRUE THEN 'PAID'
            ELSE 'PENDING'
        END AS payment_status,
        m.paid_at AS payment_date,
        m.txn_reference
    FROM `bill_split_members` m
    INNER JOIN `users` u ON m.user_id = u.user_id
    INNER JOIN `bill_splits` s ON m.split_id = s.split_id
    WHERE m.split_id = p_split_id
    ORDER BY (m.user_id = s.creator_id) DESC, m.member_id ASC;
END //

DELIMITER ;

-- ---------------------------------------------------------------------
-- SAMPLE TESTING CALL STATEMENTS (Read-Only):
-- CALL sp_user_monthly_statement(1, 2026, 8);
-- CALL sp_get_user_account_summary(1);
-- CALL sp_get_bill_split_details(1);
-- ---------------------------------------------------------------------
