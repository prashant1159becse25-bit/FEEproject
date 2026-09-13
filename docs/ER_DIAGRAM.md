# SmartPay: Entity-Relationship (ER) Diagram & Database Architecture

SmartPay implements a normalized relational database design adhering to **Third Normal Form (3NF)** in MySQL 8.0. The schema enforces referential integrity, foreign key constraints, `CHECK` constraints for balance and amounts, unique keys, and composite indexes.

---

## 1. High-Level Entity-Relationship Structure

```text
       ┌───────────────┐
       │     USERS     │
       └───────┬───────┘
               │ 1
               │
    ┌──────────┼──────────────────────┬──────────────────────┬──────────────────────┐
    │ 1..*     │ 1..*                 │ 1..*                 │ 1..*                 │ 1..*
┌───▼──────────┴───┐ ┌────────────────▼┐ ┌───────────────────▼──┐ ┌───────────────────▼──┐ ┌───────────────────▼──┐
│  BANK_ACCOUNTS   │ │   TRANSACTIONS  │ │     CONTACTS         │ │   NOTIFICATIONS     │ │  AI_CONVERSATIONS │
└──────────────────┘ └────────┬────────┘ └──────────────────────┘ └─────────────────────┘ └─────────┬─────────┘
                              │ 0..1                                                                │ 1
                              │                                                                     │
                     ┌────────▼────────┐                                                   ┌────────▼─────────┐
                     │    FEEDBACK     │                                                   │   AI_MESSAGES    │
                     └─────────────────┘                                                   └──────────────────┘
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
    USERS ||--o{ AI_CONVERSATIONS : "initiates (1:N)"
    USERS ||--o{ FEEDBACK : "submits (1:N)"
    TRANSACTIONS ||--o| FEEDBACK : "rated in (1:1)"
    AI_CONVERSATIONS ||--o{ AI_MESSAGES : "contains (1:N)"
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
        varchar account_number UK "UNIQUE, NOT NULL"
        varchar ifsc_code "NOT NULL"
        decimal balance "CHECK (balance >= 0)"
        boolean is_primary "DEFAULT TRUE"
        timestamp created_at "DEFAULT CURRENT_TIMESTAMP"
    }

    TRANSACTIONS {
        int transaction_id PK "AUTO_INCREMENT"
        varchar txn_reference UK "UNIQUE, NOT NULL"
        int sender_id FK "REFERENCES users(user_id)"
        int receiver_id FK "REFERENCES users(user_id)"
        int sender_account_id FK "REFERENCES bank_accounts(account_id)"
        int receiver_account_id FK "REFERENCES bank_accounts(account_id)"
        decimal amount "CHECK (amount > 0)"
        enum category "Food, Shopping, Travel, Bills, etc."
        varchar description "NULL"
        enum transaction_type "SEND, RECEIVE"
        enum status "SUCCESS, FAILED, PENDING"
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
        enum type "PAYMENT_SENT, PAYMENT_RECEIVED, SYSTEM"
        boolean is_read "DEFAULT FALSE"
        timestamp created_at "DEFAULT CURRENT_TIMESTAMP"
    }

    AI_CONVERSATIONS {
        int conversation_id PK "AUTO_INCREMENT"
        int user_id FK "REFERENCES users(user_id)"
        varchar title "NOT NULL"
        timestamp created_at "DEFAULT CURRENT_TIMESTAMP"
        timestamp updated_at "ON UPDATE CURRENT_TIMESTAMP"
    }

    AI_MESSAGES {
        int message_id PK "AUTO_INCREMENT"
        int conversation_id FK "REFERENCES ai_conversations(conversation_id)"
        enum role "user, assistant"
        text content "NOT NULL"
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
```

---

## 3. Entity Definitions & Attributes

### 3.1 `USERS`
* **Primary Key**: `user_id` (Integer, Auto Increment).
* **Unique Constraints**: `email`, `phone`, `upi_id` to guarantee single identification across identity handles.
* **Security Attribute**: `password_hash` stores 60-character bcrypt salted hashes. Plaintext passwords are never stored.
* **Role**: `user` or `admin`.

### 3.2 `BANK_ACCOUNTS`
* **Primary Key**: `account_id`.
* **Foreign Key**: `user_id` referencing `USERS(user_id)` with `ON DELETE CASCADE`.
* **Integrity Constraint**: `CHECK (balance >= 0.00)` ensures an account balance can never drop below zero under any concurrency condition.
* **Cardinality**: 1 User to N Bank Accounts (`1:N`).

### 3.3 `TRANSACTIONS`
* **Primary Key**: `transaction_id`.
* **Unique Constraint**: `txn_reference` (e.g., `TXN260913...`).
* **Foreign Keys**:
  * `sender_id` referencing `USERS(user_id)`.
  * `receiver_id` referencing `USERS(user_id)`.
  * `sender_account_id` referencing `BANK_ACCOUNTS(account_id)`.
  * `receiver_account_id` referencing `BANK_ACCOUNTS(account_id)`.
* **Integrity Constraint**: `CHECK (amount > 0.00)`.
* **Cardinality**: Double foreign key relationship to Users (`sender_id` and `receiver_id`).

### 3.4 `CONTACTS`
* **Primary Key**: `contact_id`.
* **Foreign Keys**: `user_id` and `contact_user_id` both referencing `USERS(user_id)`.
* **Unique Constraint**: `UNIQUE KEY (user_id, contact_user_id)` ensures a user cannot duplicate a contact entry.

### 3.5 `NOTIFICATIONS`
* **Primary Key**: `notification_id`.
* **Foreign Key**: `user_id` referencing `USERS(user_id)`.
* **Purpose**: Tracks transactional and security alerts for each user independently.

### 3.6 `AI_CONVERSATIONS` & `AI_MESSAGES`
* **Cardinality**: 1 User to N Conversations (`1:N`), and 1 Conversation to N Messages (`1:N`).
* **Foreign Key**: `conversation_id` in `AI_MESSAGES` references `AI_CONVERSATIONS(conversation_id)` with `ON DELETE CASCADE`.

### 3.7 `FEEDBACK`
* **Primary Key**: `feedback_id`.
* **Foreign Keys**: `user_id` referencing `USERS`, `transaction_id` referencing `TRANSACTIONS`.
* **Integrity Constraint**: `CHECK (rating BETWEEN 1 AND 5)`.

---

## 4. Normalization Justification (1NF, 2NF, 3NF)

1. **First Normal Form (1NF)**:
   * Every attribute contains atomic values (no repeating groups or comma-separated lists).
   * Each record is uniquely identified by an integer surrogate primary key.

2. **Second Normal Form (2NF)**:
   * Meets 1NF.
   * All non-key attributes are fully functionally dependent on the entire primary key (no partial dependencies on composite keys).

3. **Third Normal Form (3NF)**:
   * Meets 2NF.
   * There are no transitive dependencies ($X \to Y \to Z$). Bank accounts are factored into `BANK_ACCOUNTS`, isolating account balances from user credentials. Transaction details reference account IDs and user IDs directly.
