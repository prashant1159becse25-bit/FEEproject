-- =====================================================================
-- SmartPay: AI-Powered Digital Payment Simulator
-- Relational Database Schema (MySQL 8.0+)
-- Features: 3NF Normalization, Referential Integrity, Foreign Keys,
--           CHECK Constraints, Unique Indexes, and Performance Indexes
-- =====================================================================

CREATE DATABASE IF NOT EXISTS `smartpay_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `smartpay_db`;

-- Drop tables in reverse dependency order for clean re-runs
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS `vault_transactions`;
DROP TABLE IF EXISTS `vault_goals`;
DROP TABLE IF EXISTS `bill_split_members`;
DROP TABLE IF EXISTS `bill_splits`;
DROP TABLE IF EXISTS `rewards`;
DROP TABLE IF EXISTS `feedback`;
DROP TABLE IF EXISTS `ai_messages`;
DROP TABLE IF EXISTS `ai_conversations`;
DROP TABLE IF EXISTS `notifications`;
DROP TABLE IF EXISTS `contacts`;
DROP TABLE IF EXISTS `transactions`;
DROP TABLE IF EXISTS `bank_accounts`;
DROP TABLE IF EXISTS `users`;
SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------
-- Table: USERS
-- Description: Core user entity storing authentication and profile data
-- ---------------------------------------------------------------------
CREATE TABLE `users` (
  `user_id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL,
  `email` VARCHAR(100) NOT NULL,
  `phone` VARCHAR(20) NOT NULL,
  `upi_id` VARCHAR(100) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `profile_image` VARCHAR(255) NULL,
  `role` ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  CONSTRAINT `uq_users_email` UNIQUE (`email`),
  CONSTRAINT `uq_users_phone` UNIQUE (`phone`),
  CONSTRAINT `uq_users_upi_id` UNIQUE (`upi_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Table: BANK_ACCOUNTS
-- Description: Simulated bank accounts holding demo balances
-- Constraint: Non-negative balance enforced at database level
-- ---------------------------------------------------------------------
CREATE TABLE `bank_accounts` (
  `account_id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `bank_name` VARCHAR(100) NOT NULL DEFAULT 'SmartPay Federal Bank',
  `account_holder_name` VARCHAR(100) NULL,
  `account_number` VARCHAR(30) NOT NULL,
  `ifsc_code` VARCHAR(20) NOT NULL DEFAULT 'SMPY0001001',
  `balance` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `is_primary` BOOLEAN NOT NULL DEFAULT TRUE,
  `upi_pin` VARCHAR(255) NOT NULL, -- Stored as bcrypt hash
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  CONSTRAINT `uq_bank_account_number` UNIQUE (`account_number`),
  CONSTRAINT `fk_bank_accounts_user` FOREIGN KEY (`user_id`)
    REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_balance_non_negative` CHECK (`balance` >= 0.00)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Table: TRANSACTIONS
-- Description: Records of all simulated peer-to-peer payments
-- ---------------------------------------------------------------------
CREATE TABLE `transactions` (
  `transaction_id` INT AUTO_INCREMENT PRIMARY KEY,
  `txn_reference` VARCHAR(64) NOT NULL,
  `sender_id` INT NOT NULL,
  `receiver_id` INT NOT NULL,
  `sender_account_id` INT NOT NULL,
  `receiver_account_id` INT NOT NULL,
  `amount` DECIMAL(12, 2) NOT NULL,
  `category` ENUM(
    'Food',
    'Shopping',
    'Travel',
    'Bills',
    'Entertainment',
    'Education',
    'Healthcare',
    'Other'
  ) NOT NULL DEFAULT 'Other',
  `description` VARCHAR(255) NULL,
  `transaction_type` ENUM('SEND', 'RECEIVE') NOT NULL DEFAULT 'SEND',
  `status` ENUM('SUCCESS', 'FAILED', 'PENDING') NOT NULL DEFAULT 'SUCCESS',
  `failure_reason` VARCHAR(255) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  
  CONSTRAINT `uq_txn_reference` UNIQUE (`txn_reference`),
  CONSTRAINT `fk_transactions_sender` FOREIGN KEY (`sender_id`)
    REFERENCES `users` (`user_id`) ON UPDATE CASCADE,
  CONSTRAINT `fk_transactions_receiver` FOREIGN KEY (`receiver_id`)
    REFERENCES `users` (`user_id`) ON UPDATE CASCADE,
  CONSTRAINT `fk_transactions_sender_acc` FOREIGN KEY (`sender_account_id`)
    REFERENCES `bank_accounts` (`account_id`) ON UPDATE CASCADE,
  CONSTRAINT `fk_transactions_receiver_acc` FOREIGN KEY (`receiver_account_id`)
    REFERENCES `bank_accounts` (`account_id`) ON UPDATE CASCADE,
  CONSTRAINT `chk_amount_positive` CHECK (`amount` > 0.00)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Table: CONTACTS
-- Description: Saved recipient connections for quick payments
-- ---------------------------------------------------------------------
CREATE TABLE `contacts` (
  `contact_id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `contact_user_id` INT NOT NULL,
  `nickname` VARCHAR(100) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  
  CONSTRAINT `uq_user_contact` UNIQUE (`user_id`, `contact_user_id`),
  CONSTRAINT `fk_contacts_user` FOREIGN KEY (`user_id`)
    REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_contacts_contact_user` FOREIGN KEY (`contact_user_id`)
    REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Table: NOTIFICATIONS
-- Description: Alerts for payment events, receipts, and system notices
-- ---------------------------------------------------------------------
CREATE TABLE `notifications` (
  `notification_id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `title` VARCHAR(150) NOT NULL,
  `message` TEXT NOT NULL,
  `type` ENUM('PAYMENT_SENT', 'PAYMENT_RECEIVED', 'PAYMENT_FAILED', 'SECURITY', 'SYSTEM') NOT NULL DEFAULT 'SYSTEM',
  `is_read` BOOLEAN NOT NULL DEFAULT FALSE,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  
  CONSTRAINT `fk_notifications_user` FOREIGN KEY (`user_id`)
    REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Table: AI_CONVERSATIONS
-- Description: Tracks chat sessions with SmartPay AI Financial Assistant
-- ---------------------------------------------------------------------
CREATE TABLE `ai_conversations` (
  `conversation_id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `title` VARCHAR(200) NOT NULL DEFAULT 'Financial Insights',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  CONSTRAINT `fk_ai_conversations_user` FOREIGN KEY (`user_id`)
    REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Table: AI_MESSAGES
-- Description: Individual messages exchanged in an AI conversation
-- ---------------------------------------------------------------------
CREATE TABLE `ai_messages` (
  `message_id` INT AUTO_INCREMENT PRIMARY KEY,
  `conversation_id` INT NOT NULL,
  `role` ENUM('user', 'assistant') NOT NULL,
  `content` TEXT NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  
  CONSTRAINT `fk_ai_messages_conv` FOREIGN KEY (`conversation_id`)
    REFERENCES `ai_conversations` (`conversation_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Table: FEEDBACK
-- Description: User rating and feedback for payments / experience
-- ---------------------------------------------------------------------
CREATE TABLE `feedback` (
  `feedback_id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `transaction_id` INT NULL,
  `rating` INT NOT NULL,
  `comment` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  
  CONSTRAINT `uq_feedback_user_txn` UNIQUE (`user_id`, `transaction_id`),
  CONSTRAINT `chk_rating_range` CHECK (`rating` BETWEEN 1 AND 5),
  CONSTRAINT `fk_feedback_user` FOREIGN KEY (`user_id`)
    REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_feedback_txn` FOREIGN KEY (`transaction_id`)
    REFERENCES `transactions` (`transaction_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Table: REWARDS
-- Description: Google Pay-style scratch cards and cashback rewards
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `rewards` (
  `reward_id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `title` VARCHAR(100) NOT NULL DEFAULT 'SmartPay Scratch Card',
  `amount` DECIMAL(10, 2) NOT NULL,
  `is_scratched` BOOLEAN NOT NULL DEFAULT FALSE,
  `scratched_at` TIMESTAMP NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  
  CONSTRAINT `fk_rewards_user` FOREIGN KEY (`user_id`)
    REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Table: BILL_SPLITS
-- Description: Group bill splitting sessions with friends
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `bill_splits` (
  `split_id` INT AUTO_INCREMENT PRIMARY KEY,
  `creator_id` INT NOT NULL,
  `title` VARCHAR(150) NOT NULL,
  `total_amount` DECIMAL(12, 2) NOT NULL,
  `per_person_amount` DECIMAL(12, 2) NOT NULL,
  `status` ENUM('ACTIVE', 'SETTLED') NOT NULL DEFAULT 'ACTIVE',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  CONSTRAINT `fk_bill_splits_creator` FOREIGN KEY (`creator_id`)
    REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Table: BILL_SPLIT_MEMBERS
-- Description: Individual participant shares and settlement status
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `bill_split_members` (
  `member_id` INT AUTO_INCREMENT PRIMARY KEY,
  `split_id` INT NOT NULL,
  `user_id` INT NOT NULL,
  `share_amount` DECIMAL(12, 2) NOT NULL,
  `has_paid` BOOLEAN NOT NULL DEFAULT FALSE,
  `paid_at` TIMESTAMP NULL,
  `txn_reference` VARCHAR(64) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  
  CONSTRAINT `uq_split_member` UNIQUE (`split_id`, `user_id`),
  CONSTRAINT `fk_split_members_split` FOREIGN KEY (`split_id`)
    REFERENCES `bill_splits` (`split_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_split_members_user` FOREIGN KEY (`user_id`)
    REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Table: VAULT_GOALS & VAULT_TRANSACTIONS
-- Description: SmartPay Vault simulated savings goals & audit ledger
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `vault_goals` (
  `goal_id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `goal_name` VARCHAR(120) NOT NULL,
  `target_amount` DECIMAL(12, 2) NOT NULL,
  `saved_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `target_date` DATE NULL,
  `status` ENUM('ACTIVE', 'COMPLETED', 'WITHDRAWN') NOT NULL DEFAULT 'ACTIVE',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT `chk_vault_target_positive` CHECK (`target_amount` > 0.00),
  CONSTRAINT `chk_vault_saved_non_negative` CHECK (`saved_amount` >= 0.00),
  CONSTRAINT `fk_vault_goals_user` FOREIGN KEY (`user_id`)
    REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `vault_transactions` (
  `vault_txn_id` INT AUTO_INCREMENT PRIMARY KEY,
  `goal_id` INT NOT NULL,
  `user_id` INT NOT NULL,
  `txn_type` ENUM('DEPOSIT', 'WITHDRAW') NOT NULL,
  `amount` DECIMAL(12, 2) NOT NULL,
  `balance_after` DECIMAL(12, 2) NOT NULL,
  `goal_saved_after` DECIMAL(12, 2) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT `chk_vault_txn_amount_positive` CHECK (`amount` > 0.00),
  CONSTRAINT `fk_vault_txns_goal` FOREIGN KEY (`goal_id`)
    REFERENCES `vault_goals` (`goal_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_vault_txns_user` FOREIGN KEY (`user_id`)
    REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- INDEXES FOR OPTIMAL QUERY PERFORMANCE
-- ---------------------------------------------------------------------
CREATE INDEX `idx_vault_goals_user` ON `vault_goals` (`user_id`, `created_at`);
CREATE INDEX `idx_vault_txns_user` ON `vault_transactions` (`user_id`, `created_at`);
CREATE INDEX `idx_users_lookup` ON `users` (`phone`, `upi_id`, `email`);
CREATE INDEX `idx_transactions_sender` ON `transactions` (`sender_id`, `created_at`);
CREATE INDEX `idx_transactions_receiver` ON `transactions` (`receiver_id`, `created_at`);
CREATE INDEX `idx_transactions_category` ON `transactions` (`category`);
CREATE INDEX `idx_transactions_created` ON `transactions` (`created_at`);
CREATE INDEX `idx_notifications_user_read` ON `notifications` (`user_id`, `is_read`);
CREATE INDEX `idx_ai_messages_conv` ON `ai_messages` (`conversation_id`, `created_at`);
