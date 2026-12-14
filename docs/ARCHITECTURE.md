# SmartPay: System Architecture & Design Philosophy

SmartPay is designed as a layered educational digital payment and banking simulator demonstrating Full-Stack Frontend Engineering, Relational Database Management Systems (DBMS), and ACID transaction guarantees in MySQL.

> **Educational Simulation Notice**: SmartPay operates strictly with simulated balances in a local MySQL database. It does **not** connect to real banks, real UPI networks, or real money.

---

## 1. Architectural Layers

```text
┌─────────────────────────────────────────────────────────────┐
│                    Presentation Layer                       │
│  - React 19 (Vite Bundler, Tailwind CSS, Lucide Icons)      │
│  - Single Page Application with React Router & Lazy Routes  │
│  - Context API (AuthContext & ToastContext)                 │
│  - Recharts Visualizations, QR Pay, Vault & Receipt Export  │
└──────────────────────────────┬──────────────────────────────┘
                               │ REST APIs (JSON / Bearer Token)
┌──────────────────────────────▼──────────────────────────────┐
│                    Application Layer                        │
│  - Node.js & Express.js REST API Server                     │
│  - JWT Authentication, 4-Digit UPI PIN & Admin Auth Guards  │
│  - Rate Limiter & Input Validation                          │
│  - ACID Payment Service (Deterministic Lock Ordering)       │
│  - Bank Accounts, Vault, Splits, Rewards & Analytics        │
└──────────────────────────────┬──────────────────────────────┘
                               │ mysql2/promise Connection Pool
┌──────────────────────────────▼──────────────────────────────┐
│                      Database Layer                         │
│  - MySQL 8.0 Server                                         │
│  - InnoDB Engine supporting ACID & Pessimistic Row Locking  │
│  - 3NF Relational Schema with CHECK & UNIQUE Constraints    │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. The Critical ACID Payment Flow & Deadlock Prevention

The core transfer engine in `backend/src/services/paymentService.js` enforces strict ACID guarantees and deadlock avoidance:

1. **Atomicity**: Balance debit, balance credit, `transactions` insertion, dual `notifications`, contact upsert, and simulated scratch card reward creation all occur inside a single `connection.beginTransaction()` block. Any validation failure, PIN mismatch, or SQL error triggers `connection.rollback()`.
2. **Consistency**: Database constraints enforce `CHECK (balance >= 0.00)` and `CHECK (amount > 0.00)`, preventing negative balances or invalid transfer amounts.
3. **Isolation & Deadlock Prevention**:
   - First, unlocked lookups resolve `senderAccountId` and `receiverAccountId` for the primary accounts.
   - Next, `paymentService.js` determines a canonical ascending lock order:
     - `firstAccountId = Math.min(senderAccountId, receiverAccountId)`
     - `secondAccountId = Math.max(senderAccountId, receiverAccountId)`
   - Both `bank_accounts` rows are then locked with `SELECT ... FOR UPDATE` in ascending `account_id` order. Because every concurrent transfer acquires locks in the exact same global order (e.g., account 2 before account 5), circular wait conditions between simultaneous reciprocal transfers (`A -> B` and `B -> A`) are eliminated.
4. **Durability**: Once `connection.commit()` succeeds, InnoDB persists all ledger and balance updates atomically.

```mermaid
sequenceDiagram
    autonumber
    actor User as Sender (prince@smartpay)
    participant Client as React Frontend
    participant API as Express API
    participant DB as MySQL (InnoDB)

    User->>Client: Enters ₹500 to ayush@smartpay + 4-digit UPI PIN
    Client->>API: POST /api/transactions {receiver, amount: 500, category, pin}
    API->>DB: BEGIN TRANSACTION
    API->>DB: Unlocked lookup of senderAccountId & receiverAccountId
    Note over API: Orders locks ascending: min(accA, accB) then max(accA, accB)
    API->>DB: SELECT ... FROM bank_accounts WHERE account_id = firstAccountId FOR UPDATE
    API->>DB: SELECT ... FROM bank_accounts WHERE account_id = secondAccountId FOR UPDATE
    Note over API: Verifies bcrypt UPI PIN & checks balance (balance >= 500)
    API->>DB: UPDATE bank_accounts SET balance = balance - 500 WHERE account_id = senderAcc
    API->>DB: UPDATE bank_accounts SET balance = balance + 500 WHERE account_id = receiverAcc
    API->>DB: INSERT INTO transactions (status = 'SUCCESS', amount = 500, ...)
    API->>DB: INSERT INTO notifications (sender & receiver alerts)
    API->>DB: Optional INSERT INTO rewards (₹1, ₹2, ₹3, or ₹5 simulated card)
    API->>DB: COMMIT
    DB-->>API: Transaction Committed Successfully
    API-->>Client: 201 Created { txn_reference, status: 'SUCCESS', reward, ... }
    Client-->>User: Displays Digital Receipt & Celebration Modal
```

---

## 3. Core Subsystem Workflows

### SmartPay Vault (Locked Simulated Savings)
- Implemented in `backend/src/controllers/vaultController.js` (`vault_goals` and `vault_transactions`) and `frontend/src/pages/Vault.jsx`.
- Depositing into a goal executes within a MySQL transaction that locks both the user's primary `bank_accounts` row and the target `vault_goals` row using `SELECT ... FOR UPDATE`.
- Deposited amounts are deducted from `bank_accounts.balance`, ensuring Vault funds cannot be spent through normal payment or bill-split flows while locked. Withdrawing returns funds atomically to the primary account, and goals can only be deleted when `saved_amount === 0`.

### Simulated Scratch Card Rewards (₹1–₹5 Cap)
- Reward amounts are drawn strictly from `SIMULATED_REWARD_AMOUNTS = [1, 2, 3, 5]` in `backend/src/utils/rewardPool.js`, with a hard ₹5 maximum (`MAX_SIMULATED_REWARD = 5`) also enforced in `rewardController.js`.
- Claiming (`POST /api/rewards/:id/scratch`) acquires a `FOR UPDATE` row lock on `rewards` and rejects already-scratched cards (`is_scratched = TRUE`), ensuring each simulated reward is credited once to both `bank_accounts.balance` and `transactions` (`RECEIVE` / `SUCCESS`).

### Simulated Multi-Bank Accounts (Add Bank)
- Implemented in `backend/src/controllers/accountController.js`, `frontend/src/components/AddBankModal.jsx`, and `frontend/src/pages/Profile.jsx`.
- Account numbers are masked (`•••• •••• XXXX`) in API responses and UI cards. Deletion enforces ownership, blocks removing primary or sole accounts, requires `balance === 0`, and verifies no `transactions` foreign-key references exist.

### QR Scan-to-Pay
- Built with `frontend/src/utils/qrPayload.js`, `QRPayModal.jsx`, `ReceiveMoney.jsx`, and `SendMoney.jsx`.
- Supports `upi://pay` and `smartpay://pay` URIs as well as direct `@smartpay` handles. Camera scanning (`navigator.mediaDevices.getUserMedia`) and QR image upload decoding rely on the browser's native `BarcodeDetector` API where available, with paste and quick-scan fallbacks in unsupported environments. Recipient existence is verified via `GET /api/contacts/search` before opening `SendMoney` to run the standard UPI PIN-protected ACID payment workflow.
