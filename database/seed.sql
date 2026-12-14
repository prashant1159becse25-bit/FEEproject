-- =====================================================================
-- SmartPay: AI-Powered Digital Payment Simulator
-- Seed Data: Sample Demo Users, Accounts, Transactions, and Contacts
-- Default Password for all demo accounts: Demo@1234
-- =====================================================================

USE `smartpay_db`;

-- ---------------------------------------------------------------------
-- 1. SEED USERS
-- Password hash for 'Demo@1234': $2a$10$dYnihGnKfxETg3Yb56o6..BthrpZW.PVYcUai7hHNOVy4UvVD3h7u
-- ---------------------------------------------------------------------
INSERT INTO `users` (`user_id`, `name`, `email`, `phone`, `upi_id`, `password_hash`, `profile_image`, `role`, `created_at`) VALUES
(1, 'Prince Sharma', 'prince@smartpay.demo', '9876543210', 'prince@smartpay', '$2a$10$dYnihGnKfxETg3Yb56o6..BthrpZW.PVYcUai7hHNOVy4UvVD3h7u', 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150', 'user', '2026-08-01 10:00:00'),
(2, 'Ayush Joshi', 'ayush@smartpay.demo', '9876543211', 'ayush@smartpay', '$2a$10$dYnihGnKfxETg3Yb56o6..BthrpZW.PVYcUai7hHNOVy4UvVD3h7u', 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=150', 'user', '2026-08-02 11:30:00'),
(3, 'Pulkit Mittal', 'pulkit@smartpay.demo', '9876543212', 'pulkit@smartpay', '$2a$10$dYnihGnKfxETg3Yb56o6..BthrpZW.PVYcUai7hHNOVy4UvVD3h7u', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150', 'user', '2026-08-03 09:15:00'),
(4, 'Prashant Thakur', 'prashant@smartpay.demo', '9876543213', 'prashant@smartpay', '$2a$10$dYnihGnKfxETg3Yb56o6..BthrpZW.PVYcUai7hHNOVy4UvVD3h7u', 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150', 'user', '2026-08-04 14:20:00'),
(5, 'Kabir Singh', 'kabir@smartpay.demo', '9876543214', 'kabir@smartpay', '$2a$10$dYnihGnKfxETg3Yb56o6..BthrpZW.PVYcUai7hHNOVy4UvVD3h7u', 'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=150', 'user', '2026-08-05 16:45:00'),
(6, 'Admin User', 'admin@smartpay.demo', '9876543299', 'admin@smartpay', '$2a$10$dYnihGnKfxETg3Yb56o6..BthrpZW.PVYcUai7hHNOVy4UvVD3h7u', 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150', 'admin', '2026-08-01 08:00:00'),
(7, 'SmartPay BillDesk & Utilities', 'billdesk@smartpay.demo', '9876543298', 'bills@smartpay', '$2a$10$dYnihGnKfxETg3Yb56o6..BthrpZW.PVYcUai7hHNOVy4UvVD3h7u', 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=150', 'user', '2026-08-01 08:00:00')
ON DUPLICATE KEY UPDATE `name`=VALUES(`name`);

-- ---------------------------------------------------------------------
-- 2. SEED BANK ACCOUNTS
-- Bcrypt hash for demo UPI PIN '1234': $2a$10$iQc.Pjore79fjwE9u1cy6e.nKMlbZFZ9/FZx5ftAV04IxRQSkIsIa
-- ---------------------------------------------------------------------
INSERT INTO `bank_accounts` (`account_id`, `user_id`, `bank_name`, `account_number`, `ifsc_code`, `balance`, `is_primary`, `upi_pin`) VALUES
(1, 1, 'HDFC Bank', '50100412345678', 'HDFC0000240', 25000.00, 1, '$2a$10$iQc.Pjore79fjwE9u1cy6e.nKMlbZFZ9/FZx5ftAV04IxRQSkIsIa'),
(2, 2, 'State Bank of India', '30998877665544', 'SBIN0001122', 18500.00, 1, '$2a$10$iQc.Pjore79fjwE9u1cy6e.nKMlbZFZ9/FZx5ftAV04IxRQSkIsIa'),
(3, 3, 'ICICI Bank', '00040156789012', 'ICIC0000004', 12000.00, 1, '$2a$10$iQc.Pjore79fjwE9u1cy6e.nKMlbZFZ9/FZx5ftAV04IxRQSkIsIa'),
(4, 4, 'Axis Bank', '91901002345678', 'UTIB0000010', 35000.00, 1, '$2a$10$iQc.Pjore79fjwE9u1cy6e.nKMlbZFZ9/FZx5ftAV04IxRQSkIsIa'),
(5, 5, 'Kotak Mahindra Bank', '60123456789011', 'KKBK0000958', 15000.00, 1, '$2a$10$iQc.Pjore79fjwE9u1cy6e.nKMlbZFZ9/FZx5ftAV04IxRQSkIsIa'),
(6, 6, 'SmartPay Reserve Bank', '11112222333344', 'SMPY0000001', 50000.00, 1, '$2a$10$iQc.Pjore79fjwE9u1cy6e.nKMlbZFZ9/FZx5ftAV04IxRQSkIsIa'),
(7, 7, 'SmartPay Utility Clearing Bank', '99990000111122', 'SMPY0000002', 100000.00, 1, '$2a$10$iQc.Pjore79fjwE9u1cy6e.nKMlbZFZ9/FZx5ftAV04IxRQSkIsIa')
ON DUPLICATE KEY UPDATE `balance`=VALUES(`balance`), `upi_pin`=VALUES(`upi_pin`);

-- ---------------------------------------------------------------------
-- 3. SEED CONTACTS
-- ---------------------------------------------------------------------
INSERT INTO `contacts` (`user_id`, `contact_user_id`, `nickname`) VALUES
(1, 2, 'Ayush (College)'),
(1, 3, 'Pulkit (Roommate)'),
(1, 4, 'Prashant (Study Group)'),
(1, 5, 'Kabir (Project Lead)'),
(2, 1, 'Prince'),
(2, 3, 'Pulkit'),
(3, 1, 'Prince Sharma'),
(4, 1, 'Prince S.')
ON DUPLICATE KEY UPDATE `nickname`=VALUES(`nickname`);

-- ---------------------------------------------------------------------
-- 4. SEED HISTORICAL TRANSACTIONS
-- Provides rich analytics for charts and natural language AI query tests
-- ---------------------------------------------------------------------
INSERT INTO `transactions` (`transaction_id`, `txn_reference`, `sender_id`, `receiver_id`, `sender_account_id`, `receiver_account_id`, `amount`, `category`, `description`, `transaction_type`, `status`, `created_at`) VALUES
(1, 'TXN260801101501', 1, 2, 1, 2, 450.00, 'Food', 'Pizza party dinner', 'SEND', 'SUCCESS', '2026-08-05 19:30:00'),
(2, 'TXN260802112002', 1, 3, 1, 3, 1200.00, 'Shopping', 'Semester textbooks', 'SEND', 'SUCCESS', '2026-08-08 14:15:00'),
(3, 'TXN260803124503', 1, 4, 1, 4, 350.00, 'Travel', 'Cab share to hackathon', 'SEND', 'SUCCESS', '2026-08-12 09:00:00'),
(4, 'TXN260804153004', 2, 1, 2, 1, 800.00, 'Other', 'Reimbursement for tickets', 'RECEIVE', 'SUCCESS', '2026-08-15 16:40:00'),
(5, 'TXN260805180005', 1, 5, 1, 5, 2400.00, 'Bills', 'WiFi & electricity share', 'SEND', 'SUCCESS', '2026-08-20 11:10:00'),
(6, 'TXN260806201506', 1, 2, 1, 2, 280.00, 'Food', 'Cafeteria lunch & coffee', 'SEND', 'SUCCESS', '2026-08-25 13:25:00'),
(7, 'TXN260807214507', 3, 1, 3, 1, 1500.00, 'Entertainment', 'Movie tickets & snacks', 'RECEIVE', 'SUCCESS', '2026-08-28 21:00:00'),
(8, 'TXN260901103008', 1, 4, 1, 4, 650.00, 'Food', 'Swiggy dinner order', 'SEND', 'SUCCESS', '2026-09-02 20:10:00'),
(9, 'TXN260902120009', 1, 3, 1, 3, 3200.00, 'Shopping', 'Wireless headphones', 'SEND', 'SUCCESS', '2026-09-05 17:30:00'),
(10, 'TXN260903141510', 1, 2, 1, 2, 1460.00, 'Food', 'Hostel birthday celebration', 'SEND', 'SUCCESS', '2026-09-08 21:45:00'),
(11, 'TXN260904163011', 4, 1, 4, 1, 2500.00, 'Education', 'Cloud certification course share', 'RECEIVE', 'SUCCESS', '2026-09-10 10:00:00'),
(12, 'TXN260905184512', 1, 5, 1, 5, 550.00, 'Healthcare', 'Medical pharmacy bill', 'SEND', 'SUCCESS', '2026-09-11 15:30:00')
ON DUPLICATE KEY UPDATE `amount`=VALUES(`amount`);

-- ---------------------------------------------------------------------
-- 5. SEED NOTIFICATIONS
-- ---------------------------------------------------------------------
INSERT INTO `notifications` (`user_id`, `title`, `message`, `type`, `is_read`, `created_at`) VALUES
(1, 'Payment Sent', '₹550.00 sent successfully to Kabir Singh for Healthcare.', 'PAYMENT_SENT', 0, '2026-09-11 15:30:00'),
(1, 'Money Received', '₹2,500.00 received from Prashant Thakur for Education.', 'PAYMENT_RECEIVED', 0, '2026-09-10 10:00:00'),
(1, 'Welcome to SmartPay', 'Your demo wallet is activated with ₹25,000.00 simulated funds!', 'SYSTEM', 1, '2026-08-01 10:00:00'),
(2, 'Money Received', '₹1,460.00 received from Prince Sharma for Food.', 'PAYMENT_RECEIVED', 0, '2026-09-08 21:45:00')
ON DUPLICATE KEY UPDATE `title`=VALUES(`title`);

-- ---------------------------------------------------------------------
-- 6. SEED AI INITIAL CONVERSATION
-- ---------------------------------------------------------------------
INSERT INTO `ai_conversations` (`conversation_id`, `user_id`, `title`, `created_at`) VALUES
(1, 1, 'August Spending Summary', '2026-08-30 18:00:00')
ON DUPLICATE KEY UPDATE `title`=VALUES(`title`);

INSERT INTO `ai_messages` (`conversation_id`, `role`, `content`, `created_at`) VALUES
(1, 'user', 'What was my highest expense in August?', '2026-08-30 18:00:05'),
(1, 'assistant', 'In August 2026, your highest single expense was ₹2,400.00 sent to Kabir Singh on August 20th under the Bills category for "WiFi & electricity share".', '2026-08-30 18:00:08')
ON DUPLICATE KEY UPDATE `content`=VALUES(`content`);
