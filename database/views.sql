-- =====================================================================
-- SmartPay: Digital Payment Simulator & ACID Transaction Management System
-- SQL Views for Reporting, Ledger Auditing & Summary Queries
-- Compatible with MySQL 8.0+ (uses CREATE OR REPLACE VIEW)
-- Security Note: Excludes sensitive credentials (password_hash, upi_pin)
-- =====================================================================

USE `smartpay_db`;

-- ---------------------------------------------------------------------
-- 1. VIEW: vw_transaction_ledger
-- Purpose: Human-readable P2P ledger combining transaction rows with
--          sender/receiver identities and linked bank names.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW `vw_transaction_ledger` AS
SELECT
    t.transaction_id,
    t.txn_reference,
    t.sender_id,
    s.name AS sender_name,
    s.upi_id AS sender_upi_id,
    sa.bank_name AS sender_bank,
    t.receiver_id,
    r.name AS receiver_name,
    r.upi_id AS receiver_upi_id,
    ra.bank_name AS receiver_bank,
    t.amount,
    t.category,
    t.description,
    t.transaction_type,
    t.status,
    t.failure_reason,
    t.created_at
FROM `transactions` t
INNER JOIN `users` s ON t.sender_id = s.user_id
INNER JOIN `users` r ON t.receiver_id = r.user_id
INNER JOIN `bank_accounts` sa ON t.sender_account_id = sa.account_id
INNER JOIN `bank_accounts` ra ON t.receiver_account_id = ra.account_id;

-- ---------------------------------------------------------------------
-- 2. VIEW: vw_user_account_summary
-- Purpose: Consolidated non-sensitive overview of each user's profile,
--          masked primary bank account, current balance, transaction counts,
--          and claimed cashback rewards.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW `vw_user_account_summary` AS
SELECT
    u.user_id,
    u.name,
    u.email,
    u.phone,
    u.upi_id,
    u.role,
    b.account_id,
    b.bank_name,
    b.ifsc_code,
    CONCAT('XXXX', RIGHT(b.account_number, 4)) AS masked_account_number,
    COALESCE(b.balance, 0.00) AS current_balance,
    COALESCE((
        SELECT COUNT(*)
        FROM `transactions` ts
        WHERE ts.sender_id = u.user_id AND ts.status = 'SUCCESS'
    ), 0) AS total_sent_txns,
    COALESCE((
        SELECT SUM(ts.amount)
        FROM `transactions` ts
        WHERE ts.sender_id = u.user_id AND ts.status = 'SUCCESS'
    ), 0.00) AS total_amount_sent,
    COALESCE((
        SELECT COUNT(*)
        FROM `transactions` tr
        WHERE tr.receiver_id = u.user_id AND tr.status = 'SUCCESS'
    ), 0) AS total_received_txns,
    COALESCE((
        SELECT SUM(tr.amount)
        FROM `transactions` tr
        WHERE tr.receiver_id = u.user_id AND tr.status = 'SUCCESS'
    ), 0.00) AS total_amount_received,
    COALESCE((
        SELECT SUM(rw.amount)
        FROM `rewards` rw
        WHERE rw.user_id = u.user_id AND rw.is_scratched = TRUE
    ), 0.00) AS total_cashback_earned,
    u.created_at
FROM `users` u
LEFT JOIN `bank_accounts` b
    ON u.user_id = b.user_id AND b.is_primary = TRUE;

-- ---------------------------------------------------------------------
-- 3. VIEW: vw_bill_split_status
-- Purpose: Aggregated progress view of multi-party bill splits showing
--          creator info, paid vs. pending member counts, and collected amounts.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW `vw_bill_split_status` AS
SELECT
    s.split_id,
    s.title AS split_title,
    s.creator_id,
    u.name AS creator_name,
    u.upi_id AS creator_upi_id,
    s.total_amount,
    s.per_person_amount,
    s.status AS split_status,
    COUNT(m.member_id) AS total_members,
    COALESCE(SUM(CASE WHEN m.has_paid = TRUE THEN 1 ELSE 0 END), 0) AS paid_members_count,
    COALESCE(SUM(CASE WHEN m.has_paid = FALSE THEN 1 ELSE 0 END), 0) AS pending_members_count,
    COALESCE(SUM(CASE WHEN m.has_paid = TRUE THEN m.share_amount ELSE 0.00 END), 0.00) AS collected_amount,
    COALESCE(SUM(CASE WHEN m.has_paid = FALSE THEN m.share_amount ELSE 0.00 END), 0.00) AS pending_amount,
    ROUND(
        COALESCE(SUM(CASE WHEN m.has_paid = TRUE THEN 1 ELSE 0 END), 0) * 100.0
        / NULLIF(COUNT(m.member_id), 0),
        2
    ) AS completion_percentage,
    s.created_at
FROM `bill_splits` s
INNER JOIN `users` u ON s.creator_id = u.user_id
LEFT JOIN `bill_split_members` m ON s.split_id = m.split_id
GROUP BY
    s.split_id,
    s.title,
    s.creator_id,
    u.name,
    u.upi_id,
    s.total_amount,
    s.per_person_amount,
    s.status,
    s.created_at;

-- ---------------------------------------------------------------------
-- 4. VIEW: vw_category_spending_summary
-- Purpose: System-wide category spending summary across successful payments.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW `vw_category_spending_summary` AS
SELECT
    t.category,
    COUNT(t.transaction_id) AS total_transactions,
    COALESCE(SUM(t.amount), 0.00) AS total_spent,
    ROUND(COALESCE(AVG(t.amount), 0.00), 2) AS average_amount,
    COALESCE(MIN(t.amount), 0.00) AS min_amount,
    COALESCE(MAX(t.amount), 0.00) AS max_amount
FROM `transactions` t
WHERE t.status = 'SUCCESS'
GROUP BY t.category;

-- ---------------------------------------------------------------------
-- SAMPLE QUERIES TO INSPECT THE VIEWS:
-- SELECT * FROM vw_transaction_ledger ORDER BY created_at DESC LIMIT 10;
-- SELECT * FROM vw_user_account_summary ORDER BY user_id;
-- SELECT * FROM vw_bill_split_status ORDER BY split_id DESC;
-- SELECT * FROM vw_category_spending_summary ORDER BY total_spent DESC;
-- ---------------------------------------------------------------------
