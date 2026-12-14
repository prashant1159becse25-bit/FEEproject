# SmartPay: Comprehensive College Viva & Technical Examination Guide

This guide prepares students to explain and defend the architectural, database, frontend, and security decisions implemented in **SmartPay**.

---

## 1. Database Management Systems (DBMS)

### Q1: Why did you use MySQL instead of MongoDB or another NoSQL database for this project?
**Answer**:
Financial ledgers require strict transactional consistency and ACID properties. Moving simulated funds from Person A to Person B, locking savings into SmartPay Vault, or claiming a reward requires atomic multi-table updates. MySQL (InnoDB) provides native row-level pessimistic locking (`SELECT ... FOR UPDATE`), atomic transactions (`BEGIN`, `COMMIT`, `ROLLBACK`), foreign key constraints, and `CHECK` constraints (`balance >= 0.00`) that prevent double-spending and data corruption.

### Q2: How does SmartPay guarantee ACID compliance during a payment?
**Answer**:
In `backend/src/services/paymentService.js`:
* **Atomicity**: Balance debit, balance credit, `transactions` insertion, dual notifications, contact upsert, and optional reward creation run inside a single `connection.beginTransaction()` block. If any step fails, `connection.rollback()` restores both accounts to their pre-transaction state.
* **Consistency**: Database constraints enforce `CHECK (balance >= 0.00)` and `CHECK (amount > 0.00)`, refusing negative balances or non-positive transfers.
* **Isolation**: Both `bank_accounts` rows are locked with `SELECT ... FOR UPDATE` before verifying the PIN, checking balance, and updating balances, preventing concurrent read-modify-write race conditions.
* **Durability**: Once `connection.commit()` completes, InnoDB flushes changes to the redo log and disk.

### Q3: How does SmartPay prevent deadlocks during concurrent transfers?
**Answer**:
If User A sends money to User B at the exact same moment User B sends money to User A, locking `sender` then `receiver` in arbitrary order could cause a circular wait (deadlock). To prevent this, `paymentService.js` first resolves both primary `account_id`s with unlocked reads, sorts them deterministically:
```js
const firstAccountId = Math.min(senderAccountId, receiverAccountId);
const secondAccountId = Math.max(senderAccountId, receiverAccountId);
```
and locks both rows with `SELECT ... FOR UPDATE` strictly in ascending `account_id` order. Because every transaction locks accounts in the same canonical order, circular wait cannot occur.

### Q4: What is Pessimistic Row Locking (`FOR UPDATE`), and why is it necessary?
**Answer**:
Without row locking, two concurrent ₹800 transfer requests on a ₹1,000 balance could both read ₹1,000 and both pass validation (**Lost Update / Double-Spending**). With `SELECT ... FOR UPDATE`, Transaction 1 locks the row; Transaction 2 blocks until Transaction 1 commits (leaving ₹200) and then fails the balance sufficiency check (`200 < 800`), rolling back safely.

### Q5: Explain the 3NF Normalization and Vault/Rewards tables in SmartPay.
**Answer**:
* **1NF**: All attributes are atomic; every table uses an integer surrogate primary key.
* **2NF**: All non-key columns depend on the whole primary key.
* **3NF**: No transitive dependencies exist. `bank_accounts`, `transactions`, `rewards`, `bill_splits`, `bill_split_members`, `vault_goals`, and `vault_transactions` isolate separate business concepts cleanly via foreign keys.

### Q6: What indexes did you create and why?
**Answer**:
* `idx_users_lookup` on `(phone, upi_id, email)`: Accelerates $O(\log N)$ B-Tree lookups during login and recipient search.
* `idx_transactions_sender` and `idx_transactions_receiver` on `(<user_id>, created_at)`: Optimizes paginated transaction history queries.
* `idx_transactions_category` on `(category)`: Speeds up `GROUP BY category` analytics aggregations.
* `idx_vault_goals_user` & `idx_vault_txns_user`: Optimizes loading Vault goals and audit history per user.

---

## 2. Frontend Engineering (FEE)

### Q7: Why did you choose React 19 and Vite over vanilla JavaScript or SSR frameworks?
**Answer**:
* **Vite** provides fast Hot Module Replacement (HMR) and Rollup code-split production bundles (`React.lazy()` + `Suspense`).
* **React 19** enables reusable declarative components across Dashboard, Send Money, Vault, Analytics, and Profile.
* An SPA fits an authenticated simulator well, with `AuthContext` and `ToastContext` keeping balances, notifications, and feedback synchronized without full-page reloads.

### Q8: How is state synchronized across the app after a payment, Vault transfer, or reward claim?
**Answer**:
`AuthContext` exposes `refreshUser()`, which queries `GET /api/auth/me` to fetch the updated primary balance from MySQL. After completing a payment (`SendMoney.jsx`), Vault deposit/withdrawal (`Vault.jsx`), or scratch card claim (`ScratchCardModal.jsx`), the UI invokes `refreshUser()` so the navbar balance pill and page KPIs always reflect committed database state.

### Q9: How did you implement responsive design and accessibility?
**Answer**:
* Mobile-first Tailwind CSS utilities (`sm:`, `md:`, `lg:`) transform the navigation sidebar from a slide-over drawer on mobile to a fixed sidebar on desktop, while dashboard grids and Recharts `ResponsiveContainer` adapt seamlessly.
* Modals implement `role="dialog"`, `aria-modal="true"`, accessible labels, `useEscapeKey` dismissal (disabled while critical requests are in flight), and dedicated print CSS (`index.css`) for receipts.

---

## 3. Full-Stack Security, Features & Analytics

### Q10: How are authentication, UPI PINs, and bank accounts secured?
**Answer**:
* Passwords and 4-digit UPI PINs are hashed with **bcrypt** and never returned by API endpoints.
* Protected routes require verified JWTs (`authenticateToken`), and all queries scope data using `req.user.user_id` from the token—never trusting client-supplied user IDs.
* Simulated bank account numbers (`Add Bank`) are masked (`•••• •••• XXXX`) in API responses and UI views, and accounts can only be deleted when owned by the user, non-primary, zero-balance, and free of transaction FK references.

### Q11: How does SmartPay Vault keep locked savings safe from normal spending?
**Answer**:
In `vaultController.js`, depositing funds locks both the user's primary `bank_accounts` row and the `vault_goals` row with `SELECT ... FOR UPDATE`, deducts the amount from `bank_accounts.balance`, and adds it to `vault_goals.saved_amount` alongside a `vault_transactions` record. Because normal transfers check `bank_accounts.balance`, locked Vault savings cannot be spent until explicitly withdrawn back to the bank account.

### Q12: How do QR Scan-to-Pay and Scratch Card Rewards work?
**Answer**:
* **QR Scan-to-Pay**: `qrPayload.js` validates `upi://pay` / `smartpay://pay` URIs and `@smartpay` handles. `QRPayModal.jsx` supports camera (`getUserMedia`) and PNG decoding via Chromium's native `BarcodeDetector` API where available (with paste/quick-scan fallback), validates the recipient via `GET /api/contacts/search`, and routes to `SendMoney` to run the real backend PIN-authorized ACID transfer.
* **Scratch Cards**: Rewards are picked strictly from `[1, 2, 3, 5]` (`rewardPool.js`) and capped at ₹5 (`rewardController.js`). Claiming acquires a `FOR UPDATE` row lock, blocks duplicate claims (`is_scratched`), credits `bank_accounts.balance`, and logs a `RECEIVE`/`SUCCESS` transaction row.
