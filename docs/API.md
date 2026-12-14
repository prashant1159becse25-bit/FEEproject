# SmartPay REST API Specification

Base URL: `http://localhost:5000/api`

All protected endpoints require an `Authorization: Bearer <jwt_token>` header.

> **Educational Simulation Notice**: SmartPay is a simulated payment and banking environment using local MySQL persistence. It does not integrate with real banking networks, NPCI UPI rails, or real money.

---

## 1. Health & Authentication

### `GET /health`
Returns server and MySQL database connectivity status (`200 OK` when connected, `503` if database is unreachable).

### `POST /auth/register`
Creates a new user and automatically allocates a primary simulated bank account with an initial simulated balance and hashed 4-digit UPI PIN.

* **Payload**:
```json
{
  "name": "Rohan Gupta",
  "email": "rohan@example.com",
  "phone": "9876500001",
  "upi_id": "rohan@smartpay",
  "password": "Demo@1234",
  "upi_pin": "1234"
}
```
* **Response `201 Created`**:
```json
{
  "success": true,
  "message": "User registered successfully!",
  "data": {
    "token": "eyJhbGciOi...",
    "user": {
      "user_id": 8,
      "name": "Rohan Gupta",
      "email": "rohan@example.com",
      "phone": "9876500001",
      "upi_id": "rohan@smartpay",
      "role": "user",
      "balance": 10000
    }
  }
}
```

### `POST /auth/login`
Authenticates a user via SmartPay ID (`upi_id`), phone, or email.

* **Payload**:
```json
{
  "identifier": "prince@smartpay",
  "password": "Demo@1234"
}
```
* **Response `200 OK`**:
```json
{
  "success": true,
  "message": "Logged in successfully!",
  "data": {
    "token": "eyJhbGciOi...",
    "user": {
      "user_id": 1,
      "name": "Prince Sharma",
      "email": "prince@smartpay.demo",
      "upi_id": "prince@smartpay",
      "balance": 25000,
      "bank_name": "SmartPay Federal Bank"
    }
  }
}
```

### `GET /auth/me` *(Protected)*
Returns the currently authenticated user profile and live primary account balance from MySQL.

### `PATCH /auth/profile` *(Protected)*
Updates the authenticated user's profile fields (e.g., display name or profile details).

---

## 2. Simulated Bank Accounts & Balance

### `GET /accounts` *(Protected)*
Lists all simulated bank accounts belonging to the authenticated user with masked account numbers (`•••• •••• XXXX`) and `last4` digits.

### `POST /accounts` *(Protected)*
Links a new simulated bank account for the authenticated user. Validates bank name, account holder name, 9–18 digit numeric account number, and 11-character IFSC code (`^[A-Z]{4}0[A-Z0-9]{6}$`).

* **Payload**:
```json
{
  "bank_name": "HDFC Bank",
  "account_holder_name": "Prince Sharma",
  "account_number": "123456789012",
  "ifsc_code": "HDFC0001234",
  "is_primary": false
}
```

### `PATCH /accounts/:id/primary` *(Protected)*
Sets the specified user-owned bank account as the primary account for transfers and deposits.

### `DELETE /accounts/:id` *(Protected)*
Safely removes a simulated bank account only when owned by the user, it is not the primary or sole account, its balance is `₹0.00`, and it has no historical `transactions` foreign-key references.

### `GET /accounts/balance` *(Protected)*
Returns the live balance and masked account details of the primary bank account.

---

## 3. Transactions (ACID Simulation)

### `POST /transactions` *(Protected)*
Executes an atomic simulated transfer using MySQL row locking (`SELECT ... FOR UPDATE`) in deterministic ascending `account_id` order, verifies the 4-digit UPI PIN, and issues an optional simulated scratch card reward (₹1, ₹2, ₹3, or ₹5) for transfers `>= ₹1`.

* **Payload**:
```json
{
  "receiver": "ayush@smartpay",
  "amount": 500,
  "category": "Food",
  "description": "Lunch with Ayush",
  "pin": "1234"
}
```
* **Response `201 Created`**:
```json
{
  "success": true,
  "message": "Payment completed successfully!",
  "data": {
    "transaction_id": 13,
    "txn_reference": "TXN2609131230AB12",
    "amount": 500,
    "category": "Food",
    "status": "SUCCESS",
    "sender": { "user_id": 1, "remaining_balance": 24500 },
    "receiver": { "user_id": 2, "name": "Ayush Joshi" }
  }
}
```

### `GET /transactions` *(Protected)*
Returns paginated transactions for the authenticated user with filtering and sorting.
* **Query Parameters**:
  * `type`: `ALL` | `SENT` | `RECEIVED`
  * `category`: `Food`, `Shopping`, `Travel`, `Bills`, `Entertainment`, `Education`, `Healthcare`, `Other`
  * `search`: substring matching note or counterparty name/UPI ID
  * `sortBy`: `newest` | `oldest` | `amount_high` | `amount_low`
  * `page`: integer page (default `1`)
  * `limit`: records per page

### `GET /transactions/:id` *(Protected)*
Retrieves full receipt details for a transaction belonging to the authenticated user (as sender or receiver).

### `POST /transactions/:id/feedback` *(Protected)*
Submits 1–5 star feedback for a user transaction.
* **Payload**: `{ "rating": 5, "comment": "Seamless simulated payment!" }`

---

## 4. Analytics & Deterministic Search

### `GET /analytics/summary` *(Protected)*
Returns MySQL-aggregated financial KPIs (`current_balance`, `total_spent`, `total_received`, `net_cashflow`, `total_transactions`, `sent_count`, `received_count`, `largest_expense`).

### `GET /analytics/categories` *(Protected)*
Returns outgoing spending grouped by category (`GROUP BY category`) with percentages.

### `GET /analytics/monthly` *(Protected)*
Returns month-over-month trends (`DATE_FORMAT`) of sent and received amounts.

---

## 5. Simulated Scratch Card Rewards (₹1–₹5)

### `GET /rewards` *(Protected)*
Lists all scratch cards for the authenticated user along with `total_cashback` and `unscratched_count`. Any unscratched card amount is capped at ₹5.

### `POST /rewards/:id/scratch` *(Protected)*
Atomically claims an unscratched reward card (`[1, 2, 3, 5]`, capped at ₹5), enforces single-claim locking via `FOR UPDATE`, credits the user's primary bank account, logs a `RECEIVE`/`SUCCESS` (`RWD...`) entry in `transactions`, and creates a notification.

---

## 6. Bill Splits

### `POST /splits` *(Protected)*
Creates a split bill among selected participants (verifying creator UPI PIN) and optionally awards a simulated scratch card reward (₹1–₹5).

### `GET /splits` *(Protected)*
Lists active and settled bill splits involving the authenticated user.

### `POST /splits/:id/settle` *(Protected)*
Settles the authenticated member's share to the split creator via the ACID `paymentService` transfer flow (requires UPI PIN).

---

## 7. SmartPay Vault

### `GET /vault` *(Protected)*
Returns the user's available primary balance, total locked vault savings, all `vault_goals`, and recent `vault_transactions` history.

### `POST /vault/goals` *(Protected)*
Creates a new simulated savings goal (`goal_name`, `target_amount`, optional `target_date`).

### `POST /vault/goals/:id/deposit` *(Protected)*
Atomically locks rows (`FOR UPDATE`) on primary `bank_accounts` and `vault_goals`, deducts funds from spendable balance, adds them to `saved_amount`, and logs a `DEPOSIT` row in `vault_transactions`.

### `POST /vault/goals/:id/withdraw` *(Protected)*
Atomically withdraws simulated savings from `vault_goals` back into the user's primary `bank_accounts.balance` and logs a `WITHDRAW` row in `vault_transactions`.

### `DELETE /vault/goals/:id` *(Protected)*
Deletes a savings goal only when `saved_amount` equals `₹0.00`.

---

## 8. Contacts & Notifications

### `GET /contacts` *(Protected)*
Returns saved contacts for the authenticated user.

### `POST /contacts` *(Protected)*
Saves a contact by SmartPay ID, email, or phone.

### `DELETE /contacts/:id` *(Protected)*
Removes a saved contact entry.

### `GET /contacts/search` *(Protected)*
Searches users by name, SmartPay ID, phone, or email (used by Send Money autocomplete and QR Scan-to-Pay recipient validation).

### `GET /notifications` *(Protected)*
Returns the notification feed and unread count.

### `PATCH /notifications/:id/read` *(Protected)*
Marks an individual notification as read.

### `PATCH /notifications/read-all` *(Protected)*
Marks all notifications for the user as read.

---

## 9. Administrative Oversight *(Admin Only)*

### `GET /admin/statistics`
Returns system-wide aggregated metrics (total users, transaction volume, success/failure counts, category breakdown).

### `GET /admin/users`
Returns registered users and primary balances (password hashes and tokens are never exposed).
