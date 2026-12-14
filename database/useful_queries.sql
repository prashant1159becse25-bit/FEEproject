-- =====================================================================
-- SmartPay: AI-Powered Digital Payment Simulator
-- Useful Demonstration SQL Queries for DBMS Evaluation & Viva
-- =====================================================================

USE `smartpay_db`;

-- ---------------------------------------------------------------------
-- 1. USER SPENDING AGGREGATION (SUM, WHERE)
-- Purpose: Calculate total expenditure by an individual user (e.g., user_id = 1)
-- ---------------------------------------------------------------------
SELECT 
    u.user_id,
    u.name AS sender_name,
    COUNT(t.transaction_id) AS total_transactions_sent,
    COALESCE(SUM(t.amount), 0.00) AS total_money_sent
FROM users u
LEFT JOIN transactions t 
    ON u.user_id = t.sender_id AND t.status = 'SUCCESS'
WHERE u.user_id = 1
GROUP BY u.user_id, u.name;

-- ---------------------------------------------------------------------
-- 2. CATEGORY-WISE SPENDING BREAKDOWN (GROUP BY, SUM, ROUND, ORDER BY)
-- Purpose: Analyze how a user's funds are distributed across expense categories
-- ---------------------------------------------------------------------
SELECT 
    t.category,
    COUNT(t.transaction_id) AS transaction_count,
    SUM(t.amount) AS total_spent,
    ROUND(SUM(t.amount) * 100.0 / (
        SELECT SUM(amount) 
        FROM transactions 
        WHERE sender_id = 1 AND status = 'SUCCESS'
    ), 2) AS percentage_of_total
FROM transactions t
WHERE t.sender_id = 1 
  AND t.status = 'SUCCESS'
GROUP BY t.category
ORDER BY total_spent DESC;

-- ---------------------------------------------------------------------
-- 3. DETAILED TRANSACTION AUDIT WITH DUAL JOINS (INNER JOIN, ALIASING)
-- Purpose: Retrieve human-readable transaction statement showing both sender & receiver
-- ---------------------------------------------------------------------
SELECT 
    t.transaction_id,
    t.txn_reference,
    s.name AS sender_name,
    s.upi_id AS sender_upi,
    r.name AS receiver_name,
    r.upi_id AS receiver_upi,
    t.amount,
    t.category,
    t.description,
    t.status,
    DATE_FORMAT(t.created_at, '%Y-%m-%d %H:%i:%s') AS transaction_time
FROM transactions t
INNER JOIN users s ON t.sender_id = s.user_id
INNER JOIN users r ON t.receiver_id = r.user_id
ORDER BY t.created_at DESC
LIMIT 20;

-- ---------------------------------------------------------------------
-- 4. MONTHLY EXPENDITURE TREND ANALYSIS (DATE_FORMAT, GROUP BY, ORDER BY)
-- Purpose: Track month-over-month spending trend for financial analytics
-- ---------------------------------------------------------------------
SELECT 
    DATE_FORMAT(created_at, '%Y-%m') AS transaction_month,
    COUNT(transaction_id) AS total_transactions,
    SUM(amount) AS total_monthly_spent,
    ROUND(AVG(amount), 2) AS average_transaction_value
FROM transactions
WHERE sender_id = 1 AND status = 'SUCCESS'
GROUP BY DATE_FORMAT(created_at, '%Y-%m')
ORDER BY transaction_month ASC;

-- ---------------------------------------------------------------------
-- 5. LARGEST TRANSACTIONS IDENTIFICATION (ORDER BY, LIMIT)
-- Purpose: Detect top outlier high-value transactions
-- ---------------------------------------------------------------------
SELECT 
    t.txn_reference,
    t.amount,
    t.category,
    r.name AS recipient,
    t.created_at
FROM transactions t
JOIN users r ON t.receiver_id = r.user_id
WHERE t.sender_id = 1 AND t.status = 'SUCCESS'
ORDER BY t.amount DESC
LIMIT 5;

-- ---------------------------------------------------------------------
-- 6. SYSTEM-WIDE FINANCIAL VOLUME SUMMARY (ADMIN AGGREGATION)
-- Purpose: Aggregated KPIs for administrative and risk oversight
-- ---------------------------------------------------------------------
SELECT 
    (SELECT COUNT(*) FROM users) AS total_registered_users,
    COUNT(t.transaction_id) AS total_transactions_count,
    SUM(CASE WHEN t.status = 'SUCCESS' THEN 1 ELSE 0 END) AS successful_transactions,
    SUM(CASE WHEN t.status = 'FAILED' THEN 1 ELSE 0 END) AS failed_transactions,
    COALESCE(SUM(CASE WHEN t.status = 'SUCCESS' THEN t.amount ELSE 0 END), 0.00) AS total_volume_transferred
FROM transactions t;

-- ---------------------------------------------------------------------
-- 7. PESSIMISTIC ROW LOCKING DEMONSTRATION (CRITICAL FOR ACID COMPLIANCE)
-- Explanation: Used inside BEGIN ... COMMIT transaction blocks to prevent
-- race conditions and double-spending by locking the row until commit/rollback.
-- ---------------------------------------------------------------------
-- START TRANSACTION;
-- SELECT balance FROM bank_accounts WHERE user_id = 1 FOR UPDATE;
-- -- Perform verification & updates
-- UPDATE bank_accounts SET balance = balance - 500 WHERE user_id = 1;
-- UPDATE bank_accounts SET balance = balance + 500 WHERE user_id = 2;
-- COMMIT;

-- ---------------------------------------------------------------------
-- 8. HIGH-SPENDING USERS (GROUP BY, HAVING, SUM)
-- Purpose: Find users whose total successful sent payments exceed ₹2,000.00
-- ---------------------------------------------------------------------
SELECT 
    u.user_id,
    u.name AS sender_name,
    u.upi_id,
    COUNT(t.transaction_id) AS successful_sent_count,
    SUM(t.amount) AS total_sent_amount
FROM users u
INNER JOIN transactions t ON u.user_id = t.sender_id
WHERE t.status = 'SUCCESS'
GROUP BY u.user_id, u.name, u.upi_id
HAVING SUM(t.amount) > 2000.00
ORDER BY total_sent_amount DESC;

-- ---------------------------------------------------------------------
-- 9. HIGH-EXPENDITURE CATEGORIES (GROUP BY, HAVING, SUM, AVG)
-- Purpose: Find expense categories whose total successful spending exceeds ₹2,000.00
-- ---------------------------------------------------------------------
SELECT 
    t.category,
    COUNT(t.transaction_id) AS transaction_count,
    SUM(t.amount) AS total_category_spent,
    ROUND(AVG(t.amount), 2) AS avg_transaction_amount
FROM transactions t
WHERE t.status = 'SUCCESS'
GROUP BY t.category
HAVING SUM(t.amount) > 2000.00
ORDER BY total_category_spent DESC;

-- ---------------------------------------------------------------------
-- 10. FREQUENT PAYERS BY TRANSACTION COUNT (GROUP BY, HAVING, COUNT)
-- Purpose: Find users who have made more than 2 successful outgoing transactions
-- ---------------------------------------------------------------------
SELECT 
    u.user_id,
    u.name AS sender_name,
    u.upi_id,
    COUNT(t.transaction_id) AS total_successful_txns,
    COALESCE(SUM(t.amount), 0.00) AS total_sent_amount
FROM users u
INNER JOIN transactions t ON u.user_id = t.sender_id
WHERE t.status = 'SUCCESS'
GROUP BY u.user_id, u.name, u.upi_id
HAVING COUNT(t.transaction_id) > 2
ORDER BY total_successful_txns DESC, total_sent_amount DESC;

-- ---------------------------------------------------------------------
-- 11. ACTIVE BILL SPLITS WITH PENDING MEMBERS (GROUP BY, HAVING)
-- Purpose: Find active bill splits that still have at least 1 unpaid participant
-- ---------------------------------------------------------------------
SELECT 
    s.split_id,
    s.title AS split_title,
    s.total_amount,
    COUNT(m.member_id) AS total_members,
    SUM(CASE WHEN m.has_paid = FALSE THEN 1 ELSE 0 END) AS unpaid_members
FROM bill_splits s
INNER JOIN bill_split_members m ON s.split_id = m.split_id
WHERE s.status = 'ACTIVE'
GROUP BY s.split_id, s.title, s.total_amount
HAVING SUM(CASE WHEN m.has_paid = FALSE THEN 1 ELSE 0 END) >= 1
ORDER BY s.split_id DESC;
