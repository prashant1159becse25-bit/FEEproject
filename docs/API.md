# SmartPay REST API Specification

Base URL: `http://localhost:5000/api`

All protected endpoints require an `Authorization: Bearer <jwt_token>` header.

---

## 1. Authentication Endpoints

### `POST /auth/register`
Creates a new user and automatically allocates a primary bank account with ₹10,000.00 initial simulated deposit.

* **Payload**:
```json
{
  "name": "Rohan Gupta",
  "email": "rohan@smartpay.demo",
  "phone": "9876500001",
  "upi_id": "rohan@smartpay",
  "password": "Demo@1234"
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
      "user_id": 7,
      "name": "Rohan Gupta",
      "email": "rohan@smartpay.demo",
      "phone": "9876500001",
      "upi_id": "rohan@smartpay",
      "role": "user",
      "balance": 10000
    }
  }
}
```

### `POST /auth/login`
Authenticates a user via email, phone, or UPI ID.

* **Payload**:
```json
{
  "identifier": "prince@smartpay.demo",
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
      "balance": 24500,
      "bank_name": "HDFC Bank"
    }
  }
}
```

### `GET /auth/me` *(Protected)*
Returns currently authenticated user profile and live balance from MySQL.

---

## 2. Bank Accounts & Balance

### `GET /accounts/balance` *(Protected)*
Returns real-time account balance from MySQL `bank_accounts` table.

### `POST /accounts/deposit-demo` *(Protected)*
Deposits simulated demo funds into the account.
* **Payload**: `{ "amount": 5000 }`

---

## 3. Transactions

### `POST /transactions` *(Protected)*
Executes the atomic simulated payment transaction.
* **Payload**:
```json
{
  "receiver": "ayush@smartpay",
  "amount": 500,
  "category": "Food",
  "description": "Lunch with Ayush"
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
    "sender": { "user_id": 1, "remaining_balance": 24000 },
    "receiver": { "user_id": 2, "name": "Ayush Joshi" }
  }
}
```

### `GET /transactions` *(Protected)*
Returns paginated list of transactions with optional filtering.
* **Query Parameters**:
  * `type`: `ALL` | `SENT` | `RECEIVED`
  * `category`: `Food`, `Shopping`, `Travel`, `Bills`, etc.
  * `search`: search substring matching note or counterparty
  * `sortBy`: `newest` | `oldest` | `amount_high` | `amount_low`
  * `page`: integer page (default 1)
  * `limit`: records per page (default 20)

### `GET /transactions/:id` *(Protected)*
Retrieves single transaction receipt details.

### `POST /transactions/:id/feedback` *(Protected)*
Submits 1-5 star user feedback.
* **Payload**: `{ "rating": 5, "comment": "Seamless payment!" }`

---

## 4. Analytics

### `GET /analytics/summary` *(Protected)*
Returns overall financial KPIs:
- `current_balance`
- `total_spent`
- `total_received`
- `net_cashflow`
- `total_transactions`
- `largest_expense`

### `GET /analytics/categories` *(Protected)*
Returns spending grouped by category with percentages.

### `GET /analytics/monthly` *(Protected)*
Returns month-over-month trend of sent and received funds.

---

## 5. SmartPay AI Assistant

### `GET /ai/conversations` *(Protected)*
Lists chat threads for the authenticated user.

### `POST /ai/conversations` *(Protected)*
Creates a new conversation thread.

### `POST /ai/conversations/:id/messages` *(Protected)*
Sends question to SmartPay AI, returning grounded natural language answer.
* **Payload**: `{ "prompt": "How much did I spend on Food this month?" }`

### `GET /ai/search-nl` *(Protected)*
Executes safe natural-language search query across user transactions.
* **Query Parameter**: `query=payments above 1000`

### `GET /ai/context` *(Protected)*
Returns verified MySQL grounding context passed to the AI engine.

---

## 6. Contacts & Notifications

### `GET /contacts` *(Protected)*
Returns saved contacts.

### `POST /contacts` *(Protected)*
Saves a contact by identifier (UPI, email, phone).

### `GET /notifications` *(Protected)*
Returns notification feed and unread counter.

### `PATCH /notifications/:id/read` *(Protected)*
Marks individual notification as read.

### `PATCH /notifications/read-all` *(Protected)*
Marks all user notifications as read.

---

## 7. Administrative Oversight *(Admin Only)*

### `GET /admin/statistics`
Returns system-wide aggregated metrics (total volume transferred, success rates, category popularity).

### `GET /admin/users`
Returns list of registered users and balances (strictly hiding password hashes and tokens).
