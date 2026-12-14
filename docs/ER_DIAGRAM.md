# SmartPay: Entity-Relationship (ER) Diagram & Database Architecture

SmartPay implements a normalized relational database design adhering to **Third Normal Form (3NF)** in MySQL 8.0 (`database/schema.sql`). The schema enforces referential integrity, foreign key constraints, `CHECK` constraints for balances, amounts, and vault targets, unique keys, and B-Tree performance indexes.

---

## 1. High-Level Entity-Relationship Structure

```text
                                 ┌───────────────┐
                                 │     USERS     │
                                 └───────┬───────┘
                                         │ 1
       ┌────────────────┬────────────────┼────────────────┬────────────────┬────────────────┐
       │ 1..*           │ 1..*           │ 1..*           │ 1..*           │ 1..*           │ 1..*
┌──────▼──────┐  ┌──────▼──────┐  ┌──────▼──────┐  ┌──────▼──────┐  ┌──────▼──────┐  ┌──────▼──────┐
│BANK_ACCOUNTS│  │TRANSACTIONS │  │  CONTACTS   │  │NOTIFICATIONS│  │   REWARDS   │  │ VAULT_GOALS │
└─────────────┘  └──────┬──────┘  └─────────────┘  └─────────────┘  └─────────────┘  └──────┬──────┘
                        │ 0..1                                                               │ 1
                 ┌──────▼──────┐                                                      ┌──────▼───────────┐
                 │  FEEDBACK   │                                                      │VAULT_TRANSACTIONS│
                 └─────────────┘                                                      └──────────────────┘
                 
USERS 1 ──< 1..* BILL_SPLITS 1 ──< 1..* BILL_SPLIT_MEMBERS >── 1 USERS
```

---

## 2. Mermaid Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ BANK_ACCOUNTS : "owns (1:N)"
    USERS ||--o{ TRANSACTIONS : "sends (1:N)"
    USERS ||--o{ TRANSACTIONS : "receives (1:N)"
    USERS ||--o{ CONTACTS : "has (1:N)"
    USERS ||--o{ NOTIFICATIONS : "receives (1:N)"
    USERS ||--o{ FEEDBACK : "submits (1:N)"
    USERS ||--o{ REWARDS : "earns (1:N)"
    USERS ||--o{ BILL_SPLITS : "creates (1:N)"
    USERS ||--o{ BILL_SPLIT_MEMBERS : "participates in (1:N)"
    USERS ||--o{ VAULT_GOALS : "creates (1:N)"
    USERS ||--o{ VAULT_TRANSACTIONS : "logs (1:N)"
    TRANSACTIONS ||--o| FEEDBACK : "rated in (1:1)"
    BILL_SPLITS ||--o{ BILL_SPLIT_MEMBERS : "includes (1:N)"
    VAULT_GOALS ||--o{ VAULT_TRANSACTIONS : "records (1:N)"
    BANK_ACCOUNTS ||--o{ TRANSACTIONS : "debited from"
    BANK_ACCOUNTS ||--o{ TRANSACTIONS : "credited to"

    USERS {
        int user_id PK "AUTO_INCREMENT"
        varchar name "NOT NULL"
        varchar email UK "UNIQUE, NOT NULL"
        varchar phone UK "UNIQUE, NOT NULL"
        varchar upi_id UK "UNIQUE, NOT NULL"
        varchar password_hash "NOT NULL, bcrypt"
        varchar profile_image "NULL"
        enum role "user, admin"
        timestamp created_at "DEFAULT CURRENT_TIMESTAMP"
        timestamp updated_at "ON UPDATE CURRENT_TIMESTAMP"
    }

    BANK_ACCOUNTS {
        int account_id PK "AUTO_INCREMENT"
        int user_id FK "REFERENCES users(user_id)"
        varchar bank_name "NOT NULL"
        varchar account_holder_name "NULL"
        varchar account_number UK "UNIQUE, NOT NULL"
        varchar ifsc_code "NOT NULL"
        decimal balance "CHECK (balance >= 0.00)"
        boolean is_primary "DEFAULT TRUE"
        varchar upi_pin "NOT NULL, bcrypt hash"
        timestamp created_at "DEFAULT CURRENT_TIMESTAMP"
        timestamp updated_at "ON UPDATE CURRENT_TIMESTAMP"
    }

    TRANSACTIONS {
        int transaction_id PK "AUTO_INCREMENT"
        varchar txn_reference UK "UNIQUE, NOT NULL"
        int sender_id FK "REFERENCES users(user_id)"
        int receiver_id FK "REFERENCES users(user_id)"
        int sender_account_id FK "REFERENCES bank_accounts(account_id)"
        int receiver_account_id FK "REFERENCES bank_accounts(account_id)"
        decimal amount "CHECK (amount > 0.00)"
        enum category "Food, Shopping, Travel, Bills, Entertainment, Education, Healthcare, Other"
        varchar description "NULL"
        enum transaction_type "SEND, RECEIVE"
        enum status "SUCCESS, FAILED, PENDING"
        varchar failure_reason "NULL"
        timestamp created_at "DEFAULT CURRENT_TIMESTAMP"
    }

    CONTACTS {
        int contact_id PK "AUTO_INCREMENT"
        int user_id FK "REFERENCES users(user_id)"
        int contact_user_id FK "REFERENCES users(user_id)"
        varchar nickname "NULL"
        timestamp created_at "DEFAULT CURRENT_TIMESTAMP"
    }

    NOTIFICATIONS {
        int notification_id PK "AUTO_INCREMENT"
        int user_id FK "REFERENCES users(user_id)"
        varchar title "NOT NULL"
        text message "NOT NULL"
        enum type "PAYMENT_SENT, PAYMENT_RECEIVED, PAYMENT_FAILED, SECURITY, SYSTEM"
        boolean is_read "DEFAULT FALSE"
        timestamp created_at "DEFAULT CURRENT_TIMESTAMP"
    }

    FEEDBACK {
        int feedback_id PK "AUTO_INCREMENT"
        int user_id FK "REFERENCES users(user_id)"
        int transaction_id FK "REFERENCES transactions(transaction_id)"
        int rating "CHECK (rating BETWEEN 1 AND 5)"
        text comment "NULL"
        timestamp created_at "DEFAULT CURRENT_TIMESTAMP"
    }

    REWARDS {
        int reward_id PK "AUTO_INCREMENT"
        int user_id FK "REFERENCES users(user_id)"
        varchar title "NOT NULL"
        decimal amount "NOT NULL (₹1, ₹2, ₹3, ₹5)"
        boolean is_scratched "DEFAULT FALSE"
        timestamp scratched_at "NULL"
        timestamp created_at "DEFAULT CURRENT_TIMESTAMP"
    }

    BILL_SPLITS {
        int split_id PK "AUTO_INCREMENT"
        int creator_id FK "REFERENCES users(user_id)"
        varchar title "NOT NULL"
        decimal total_amount "NOT NULL"
        decimal per_person_amount "NOT NULL"
        enum status "ACTIVE, SETTLED"
        timestamp created_at "DEFAULT CURRENT_TIMESTAMP"
        timestamp updated_at "ON UPDATE CURRENT_TIMESTAMP"
    }

    BILL_SPLIT_MEMBERS {
        int member_id PK "AUTO_INCREMENT"
        int split_id FK "REFERENCES bill_splits(split_id)"
        int user_id FK "REFERENCES users(user_id)"
        decimal share_amount "NOT NULL"
        boolean has_paid "DEFAULT FALSE"
        timestamp paid_at "NULL"
        varchar txn_reference "NULL"
        timestamp created_at "DEFAULT CURRENT_TIMESTAMP"
    }

    VAULT_GOALS {
        int goal_id PK "AUTO_INCREMENT"
        int user_id FK "REFERENCES users(user_id)"
        varchar goal_name "NOT NULL"
        decimal target_amount "CHECK (target_amount > 0.00)"
        decimal saved_amount "CHECK (saved_amount >= 0.00)"
        date target_date "NULL"
        enum status "ACTIVE, COMPLETED, WITHDRAWN"
        timestamp created_at "DEFAULT CURRENT_TIMESTAMP"
        timestamp updated_at "ON UPDATE CURRENT_TIMESTAMP"
    }

    VAULT_TRANSACTIONS {
        int vault_txn_id PK "AUTO_INCREMENT"
        int goal_id FK "REFERENCES vault_goals(goal_id)"
        int user_id FK "REFERENCES users(user_id)"
        enum txn_type "DEPOSIT, WITHDRAW"
        decimal amount "CHECK (amount > 0.00)"
        decimal balance_after "NOT NULL"
        decimal goal_saved_after "NOT NULL"
        timestamp created_at "DEFAULT CURRENT_TIMESTAMP"
    }
```

---

## 3. Entity Definitions & Attributes

### 3.1 `USERS`
* **Primary Key**: `user_id` (Integer, Auto Increment).
* **Unique Constraints**: `email`, `phone`, `upi_id` to guarantee single identification across identity handles.
* **Security Attribute**: `password_hash` stores bcrypt salted hashes. Plaintext passwords are never stored.
* **Role**: `user` or `admin`.

### 3.2 `BANK_ACCOUNTS`
* **Primary Key**: `account_id`.
* **Foreign Key**: `user_id` referencing `USERS(user_id)` with `ON DELETE CASCADE`.
* **Attributes**: `bank_name`, `account_holder_name` (nullable), `account_number` (`UNIQUE`), `ifsc_code`, `balance`, `is_primary`, `upi_pin` (bcrypt hash).
* **Integrity Constraint**: `CHECK (balance >= 0.00)` ensures simulated account balances can never drop below zero under concurrency.
* **Cardinality**: 1 User to N Bank Accounts (`1:N`).

### 3.3 `TRANSACTIONS`
* **Primary Key**: `transaction_id`.
* **Unique Constraint**: `txn_reference` (e.g., `TXN...` or `RWD...`).
* **Foreign Keys**:
  * `sender_id` referencing `USERS(user_id)`.
  * `receiver_id` referencing `USERS(user_id)`.
  * `sender_account_id` referencing `BANK_ACCOUNTS(account_id)`.
  * `receiver_account_id` referencing `BANK_ACCOUNTS(account_id)`.
* **Integrity Constraint**: `CHECK (amount > 0.00)`.
* **Cardinality**: Double foreign key relationship to Users and Bank Accounts.

### 3.4 `CONTACTS`
* **Primary Key**: `contact_id`.
* **Foreign Keys**: `user_id` and `contact_user_id` both referencing `USERS(user_id)`.
* **Unique Constraint**: `UNIQUE KEY (user_id, contact_user_id)` prevents duplicate contact entries.

### 3.5 `NOTIFICATIONS`
* **Primary Key**: `notification_id`.
* **Foreign Key**: `user_id` referencing `USERS(user_id)`.
* **Purpose**: Tracks transactional, failure, and security alerts per user.

### 3.6 `FEEDBACK`
* **Primary Key**: `feedback_id`.
* **Foreign Keys**: `user_id` referencing `USERS(user_id)`, `transaction_id` referencing `TRANSACTIONS(transaction_id)`.
* **Constraints**: `UNIQUE KEY (user_id, transaction_id)` and `CHECK (rating BETWEEN 1 AND 5)`.

### 3.7 `REWARDS`
* **Primary Key**: `reward_id`.
* **Foreign Key**: `user_id` referencing `USERS(user_id)`.
* **Purpose**: Stores simulated scratch card rewards (`is_scratched`, `scratched_at`) awarded in the `₹1, ₹2, ₹3, ₹5` range (capped at ₹5).

### 3.8 `BILL_SPLITS` & `BILL_SPLIT_MEMBERS`
* **Primary Keys**: `split_id`, `member_id`.
* **Foreign Keys**: `creator_id` -> `USERS(user_id)`; `split_id` -> `BILL_SPLITS(split_id)`; `user_id` -> `USERS(user_id)`.
* **Unique Constraint**: `UNIQUE KEY (split_id, user_id)` prevents duplicate participant shares in a split.

### 3.9 `VAULT_GOALS` & `VAULT_TRANSACTIONS`
* **Primary Keys**: `goal_id`, `vault_txn_id`.
* **Foreign Keys**: `user_id` -> `USERS(user_id)`; `goal_id` -> `VAULT_GOALS(goal_id)`.
* **Integrity Constraints**: `CHECK (target_amount > 0.00)`, `CHECK (saved_amount >= 0.00)`, `CHECK (amount > 0.00)`.
* **Purpose**: Isolates simulated savings goals and maintains a full audit log (`DEPOSIT` / `WITHDRAW`) with post-operation `balance_after` and `goal_saved_after` snapshots.

*(Note: `database/schema.sql` also retains unused `ai_conversations` and `ai_messages` table DDL for schema backward compatibility; these tables are inactive and not queried by any application endpoint.)*

---

## 4. Normalization Justification (1NF, 2NF, 3NF)

1. **First Normal Form (1NF)**:
   * Every attribute contains atomic values (no repeating groups or comma-separated lists).
   * Each record is uniquely identified by an integer surrogate primary key.

2. **Second Normal Form (2NF)**:
   * Meets 1NF.
   * All non-key attributes are fully functionally dependent on the entire primary key.

3. **Third Normal Form (3NF)**:
   * Meets 2NF.
   * There are no transitive dependencies ($X \to Y \to Z$). Bank accounts, Vault goals, rewards, and split participants are normalized into dedicated tables referencing `user_id` and parent IDs directly rather than duplicating balances or details across `transactions`.
