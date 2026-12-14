# SmartPay — Digital Payment Simulator & ACID Transaction System

[![Status: Fully Functional](https://img.shields.io/badge/Status-Fully%20Functional-emerald.svg)](https://github.com/)
[![Stack: React + Node.js + MySQL](https://img.shields.io/badge/Stack-React%20%7C%20Node.js%20%7C%20MySQL-blue.svg)](https://github.com/)
[![Database: ACID Transactions](https://img.shields.io/badge/Database-ACID%20Row%20Locking-purple.svg)](https://github.com/)

SmartPay is a **Google Pay–inspired educational digital payment and banking simulator**. Built as a comprehensive full-stack college capstone and viva demonstration, it bridges **Frontend Engineering (FEE)**, **Database Management Systems (DBMS)**, **REST APIs**, **Relational Database Design**, and **ACID Transactions with Row Locking**.

> [!IMPORTANT]
> **Educational Simulation Notice**: SmartPay is strictly an educational simulator. It operates on simulated digital funds stored in a local MySQL relational database. It does **NOT** connect to real bank accounts, real UPI networks, payment gateways, or real money.

---

## Table of Contents

1. [Project Overview & Key Features](#1-project-overview--key-features)
2. [Demonstrated Academic Concepts](#2-demonstrated-academic-concepts)
3. [Technology Stack](#3-technology-stack)
4. [System Architecture](#4-system-architecture)
5. [Database Design & ER Diagram](#5-database-design--er-diagram)
6. [Demo Accounts & Credentials](#6-demo-accounts--credentials)
7. [Installation & Setup Guide](#7-installation--setup-guide)
8. [Running Automated Tests](#8-running-automated-tests)
9. [End-to-End Evaluation Walkthrough](#9-end-to-end-evaluation-walkthrough)
10. [Security Architecture](#10-security-architecture)
11. [Project Directory Structure](#11-project-directory-structure)

---

## 1. Project Overview & Key Features

* **Google Pay–Inspired Fintech UI**: Card-based layouts, live balance pill, recent contact avatars, category badges, and responsive design for desktop, tablet, and mobile.
* **ACID Payment Transaction Engine**: Simulated transactional balance deduction and credit executed via MySQL `BEGIN TRANSACTION`, deterministic ascending `account_id` row locking (`SELECT ... FOR UPDATE`) for deadlock prevention, `COMMIT`, and automatic `ROLLBACK` on errors, protected by 4-digit UPI PIN authorization.
* **QR Scan-to-Pay**: Generate `upi://pay` / `smartpay://pay` QR payloads with optional requested amounts, scan/decode via camera or uploaded QR image (Chromium `BarcodeDetector` API where supported) or paste/quick-scan payloads, verify recipients against the backend, and complete PIN-authorized simulated transfers.
* **Simulated Multi-Bank Account Management (Add Bank)**: Link multiple simulated bank accounts (bank name, holder name, 9–18 digit account number, 11-character IFSC), view masked account numbers (`•••• •••• XXXX`), switch primary accounts, and safely remove eligible non-primary zero-balance accounts.
* **SmartPay Vault (*Save Today. Achieve Tomorrow.*)**: Create simulated savings goals with target amounts and optional target dates, lock funds from your available bank balance using MySQL `FOR UPDATE` row locks (making locked savings unspendable in normal transfers), withdraw funds back safely, track vault audit transactions, and celebrate completed goals.
* **Simulated Scratch Card Rewards (₹1–₹5)**: Earn and scratch digital cashback cards worth ₹1, ₹2, ₹3, or ₹5 (capped at ₹5) with single-claim ACID crediting to bank balance and transaction history.
* **Bill Splitting**: Create group split bills and settle individual shares atomically with UPI PIN verification.
* **Printable & Downloadable Digital Receipts**: High-polish receipt modal with transaction reference, status checkmark, timestamps, counterparty bank details, print stylesheet, and PNG export (`html2canvas`).
* **Financial Analytics**: Aggregate calculations from MySQL (`SUM`, `COUNT`, `GROUP BY`, `DATE_FORMAT`) visualized using Recharts (category pie chart, monthly trend bars, net cashflow KPIs).
* **Notification System**: Instant credit/debit/security alerts, unread counter badges, and mark-as-read actions.
* **Admin Oversight Panel**: System-wide KPIs, total volume moved, success/failure rates, and masked user balance monitoring.
* **1-Click Demo User Switcher**: Switch between `@smartpay` demo identities (`Prince`, `Ayush`, `Pulkit`, `Prashant`, `Kabir`, `Admin`) for seamless viva evaluations.

---

## 2. Demonstrated Academic Concepts

### Frontend Engineering (FEE)
* Component-driven React 19 architecture with custom React Hooks and route-level lazy loading (`React.lazy` / `Suspense`).
* Context API (`AuthContext` and `ToastContext`) for centralized authentication synchronization and accessible toast notifications.
* Responsive Tailwind CSS styling with mobile navigation drawers, modal accessibility (`Escape` key / `role="dialog"`), and print styles.
* Interactive data visualization using Recharts.
* Automated component and workflow unit tests with Vitest and React Testing Library.

### Database Management Systems (DBMS)
* **3NF Relational Normalization**: Distinct entities for `users`, `bank_accounts`, `transactions`, `contacts`, `notifications`, `feedback`, `rewards`, `bill_splits`, `bill_split_members`, `vault_goals`, and `vault_transactions`.
* **Data Integrity Constraints**: `CHECK (balance >= 0)`, `CHECK (amount > 0)`, `CHECK (target_amount > 0)`, `UNIQUE` constraints on email, phone, UPI ID, and account numbers.
* **ACID Transactions & Deadlock Prevention**: Multi-row pessimistic locking via `SELECT ... FOR UPDATE` ordered deterministically by ascending `account_id` to prevent deadlocks and double-spending race conditions.
* **Aggregations & Joins**: Multi-table `INNER JOIN` and `LEFT JOIN` queries, `SUM`, `AVG`, `COUNT`, `GROUP BY`, and `DATE_FORMAT`.
* **Indexing Strategy**: B-Tree indexes on lookup attributes (`phone`, `upi_id`, `email`, `created_at`, `vault_goals`, `vault_transactions`).

### Software Engineering & Security
* RESTful API design with clean controller-service-route separation.
* Password security via salted bcrypt hashing (10 salt rounds).
* Stateless JWT authentication with Bearer token interceptors and expiration handling.
* Parameterized SQL queries across all endpoints.

---

## 3. Technology Stack

* **Frontend**: React 19, Vite, Tailwind CSS, Lucide React, Recharts, Axios, QRCode.react, html2canvas.
* **Backend**: Node.js, Express.js, `mysql2/promise`, `bcryptjs`, `jsonwebtoken`, `cors`, `express-rate-limit`.
* **Database**: MySQL 8.0 (InnoDB Storage Engine).

---

## 4. System Architecture

```text
┌─────────────────────────────────────────────────────────────┐
│                    Presentation Layer                       │
│  - React 19 (Vite Bundler, Tailwind CSS, Lucide Icons)      │
│  - Recharts Visualizations, QR Pay, Vault & Receipt Export  │
└──────────────────────────────┬──────────────────────────────┘
                               │ REST APIs (JSON / Bearer Token)
┌──────────────────────────────▼──────────────────────────────┐
│                    Application Layer                        │
│  - Node.js & Express.js REST API Server                     │
│  - JWT Authentication, UPI PIN & Role-Based Auth Guards     │
│  - Payment ACID Transaction Engine (Ordered FOR UPDATE)     │
│  - Vault, Bank Accounts, Bill Splits & Rewards Controllers  │
└──────────────────────────────┬──────────────────────────────┘
                               │ mysql2/promise Connection Pool
┌──────────────────────────────▼──────────────────────────────┐
│                      Database Layer                         │
│  - MySQL 8.0 Server (InnoDB Engine)                         │
│  - Deadlock-Safe Row Locking: SELECT ... FOR UPDATE         │
│  - Atomic Balance Decrement & Increment                     │
└──────────────────────────────┬──────────────────────────────┘
```

---

## 5. Database Design & ER Diagram

```mermaid
erDiagram
    USERS ||--o{ BANK_ACCOUNTS : "owns (1:N)"
    USERS ||--o{ TRANSACTIONS : "sends (1:N)"
    USERS ||--o{ TRANSACTIONS : "receives (1:N)"
    USERS ||--o{ CONTACTS : "has (1:N)"
    USERS ||--o{ NOTIFICATIONS : "receives (1:N)"
    USERS ||--o{ REWARDS : "earns (1:N)"
    USERS ||--o{ BILL_SPLITS : "creates (1:N)"
    USERS ||--o{ VAULT_GOALS : "saves in (1:N)"
    VAULT_GOALS ||--o{ VAULT_TRANSACTIONS : "logs (1:N)"
```

See [docs/ER_DIAGRAM.md](docs/ER_DIAGRAM.md) for full schema details, attribute types, and normalization analysis.

---

## 6. Demo Accounts & Credentials

All demo accounts share the same default password:

```text
Password: Demo@1234
```

| User Name | Email | Phone | UPI ID | Demo Balance | Role | Description |
|---|---|---|---|---|---|---|
| **Prince Sharma** | `prince@smartpay.demo` | `9876543210` | `prince@smartpay` | ₹25,000.00 | User | Primary Demo User |
| **Ayush Joshi** | `ayush@smartpay.demo` | `9876543211` | `ayush@smartpay` | ₹18,500.00 | User | Demo Recipient / Friend |
| **Pulkit Mittal** | `pulkit@smartpay.demo` | `9876543212` | `pulkit@smartpay` | ₹12,000.00 | User | Demo Contact |
| **Prashant Thakur**| `prashant@smartpay.demo` | `9876543213` | `prashant@smartpay` | ₹35,000.00 | User | High Balance Account |
| **Kabir Singh** | `kabir@smartpay.demo` | `9876543214` | `kabir@smartpay` | ₹15,000.00 | User | College Project Lead |
| **Admin User** | `admin@smartpay.demo` | `9876543299` | `admin@smartpay` | ₹50,000.00 | Admin | Full System Oversight |

---

## 7. Installation & Setup Guide

### Prerequisites
* **Node.js**: v18 or higher (tested on v22.23.1)
* **MySQL**: 8.0 or higher running on port 3306

### Step 1: Database Setup
1. Verify that your MySQL server is running.
2. In the `backend/.env` file, configure your MySQL password:
```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=YourMySQLPasswordHere
DB_NAME=smartpay_db
```
3. Run the automated database seeder:
```bash
cd backend
npm run seed
```
*(This automatically creates `smartpay_db`, applies `schema.sql`, and populates `seed.sql` with users and rich historical transactions).*

### Step 2: Start Backend Server
```bash
cd backend
npm run dev
```
The API server will launch at `http://localhost:5000`. You can verify health at `http://localhost:5000/api/health`.

### Step 3: Start Frontend Client
In a separate terminal:
```bash
cd frontend
npm run dev
```
Open `http://localhost:5173` in your browser.

*(Optional)* To override the API base URL, copy `frontend/.env.example` to `frontend/.env.local` and set `VITE_API_URL`. When unset in local development, SmartPay defaults to `/api` and uses Vite's dev proxy (`http://localhost:5000`).

### Step 4: Frontend Production Build & Deployment Notes
```bash
cd frontend
npm run lint
npm run build
```
* **SPA Hosting (Vercel)**: `frontend/vercel.json` configures Vite production builds (`dist/`) and SPA rewrites so React Router routes resolve cleanly on refresh. Set the Vercel project root directory to `frontend`.
* **Backend Dependency Limitation**: The Vite `/api` proxy in `frontend/vite.config.js` only applies during local development (`npm run dev`). For live production hosting, the Express + MySQL backend must be deployed separately, `VITE_API_URL` must point to that hosted backend `/api` URL, and the backend CORS allowlist in `backend/src/server.js` must allow your frontend domain.

---

## 8. Running Automated Tests

### Frontend Unit & Component Tests (Vitest + React Testing Library)
Frontend tests mock API calls so they run offline without a live MySQL database:
```bash
cd frontend
npm test
```

### Backend Integration Tests
SmartPay also includes a backend integration test suite verifying authentication, atomic transactions, row locking, rollback, analytics deterministic search, and security:

```bash
cd backend
npm test
```

Expected output:
```text
====================================================
🧪 RUNNING SMARTPAY BACKEND INTEGRATION TEST SUITE
====================================================

[Test Group 1: Server & Database Health]
  ✅ PASS: Health check returns status 200 UP

[Test Group 2: Authentication]
  ✅ PASS: Demo user Prince logs in successfully
  ✅ PASS: Invalid password is rejected with status 401
  ✅ PASS: New user registered with initial ₹10,000 balance
  ✅ PASS: Duplicate user registration rejected with status 409
  ✅ PASS: Get /api/auth/me returns authenticated profile

[Test Group 3: Payment Transaction (ACID Simulation)]
  ✅ PASS: Payment of ₹500 processed successfully
  ✅ PASS: Sender balance decreased by ₹500 (from ₹25000 to ₹24500)
  ✅ PASS: Receiver balance increased by ₹500 (from ₹18500 to ₹19000)

[Test Group 4: Rollback & Integrity Protection]
  ✅ PASS: Excessive payment rejected due to insufficient balance
  ✅ PASS: Sender balance remained intact (Rollback verified)
  ✅ PASS: Self-transfer attempt rejected

[Test Group 5: Analytics]
  ✅ PASS: Analytics summary returns real DB aggregates

[Test Group 6: Security & Role-based Authorization]
  ✅ PASS: Normal user blocked from admin endpoint (403 Forbidden)
  ✅ PASS: Admin successfully retrieved system stats

====================================================
📊 TEST RESULTS: 17 PASSED, 0 FAILED
====================================================
```

---

## 9. End-to-End Evaluation Walkthrough

Follow this step-by-step sequence during a live viva presentation:

1. **Sign In**: Navigate to `http://localhost:5173`. Click the **Prince** quick-fill button, then click **Sign In**.
2. **Verify Live Balance**: Notice the balance of ₹25,000.00. Click the balance pill to see it refresh directly from MySQL.
3. **Send Money**:
   * Click **Send Money**.
   * Select **Ayush Joshi** (`ayush@smartpay`).
   * Enter amount: `₹1,500.00`.
   * Select category: **Food & Dining**.
   * Enter note: `Team Lunch Share`.
   * Confirm payment.
   * View the animated success screen and digital receipt with transaction reference.
4. **Verify Balance Deduction**: Return to the dashboard. Prince's balance is now ₹23,500.00.
5. **Verify Receiver Balance (1-Click Switch)**:
   * Click the **Demo User: Prince** dropdown in the top navigation bar.
   * Select **Ayush Joshi**.
   * Verify that Ayush's balance increased from ₹18,500.00 to ₹20,000.00.
   * Check the **Notifications** bell icon to see the "Money Received: ₹1,500.00 from Prince Sharma" alert.
6. **Analytics**:
   * Navigate to **Analytics**.
   * Inspect category/monthly Recharts visualizations and spending breakdowns.
7. **Test Insufficient Balance (Rollback Verification)**:
   * Try sending `₹99,999.00` to any user.
   * Notice the immediate rejection: *"Insufficient balance"*.
   * Verify that both accounts remain unaltered (demonstrating atomicity and rollback).
8. **Admin Panel**:
   * Switch to the **Admin User**.
   * Open **Admin Panel** to view platform-wide volume, success rates, and the registered user directory.

---

## 10. Security Architecture

1. **Password Hashing**: Salted bcrypt hashing with 10 rounds. Plaintext passwords and hashes are never exposed via APIs.
2. **SQL Injection Prevention**: Parameterized queries via `mysql2/promise` with prepared statements.
3. **Row Locking (`FOR UPDATE`)**: Prevents race conditions and duplicate debits under concurrent requests.
4. **Zero Client Secrets**: All database passwords and JWT secrets reside solely in `backend/.env`.
5. **Rate Limiting**: `express-rate-limit` protects authentication and payment endpoints against brute-force attempts.

---

## 11. Project Directory Structure

```text
smartpay/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── db.js                 # MySQL connection pool configuration
│   │   ├── controllers/              # REST API controllers
│   │   │   ├── authController.js
│   │   │   ├── accountController.js
│   │   │   ├── transactionController.js
│   │   │   ├── contactController.js
│   │   │   ├── analyticsController.js
│   │   │   ├── notificationController.js
│   │   │   ├── rewardController.js
│   │   │   ├── splitController.js
│   │   │   ├── vaultController.js
│   │   │   └── adminController.js
│   │   ├── middleware/
│   │   │   ├── auth.js               # JWT verification & admin guard
│   │   │   └── errorHandler.js       # Centralized error handler
│   │   ├── routes/                   # Express route definitions
│   │   ├── services/
│   │   │   └── paymentService.js     # ACID Transaction engine (ordered FOR UPDATE locks)
│   │   ├── utils/
│   │   │   ├── rewardPool.js         # Simulated reward pool (₹1, ₹2, ₹3, ₹5)
│   │   │   ├── response.js
│   │   │   └── upiPin.js
│   │   ├── scripts/
│   │   │   └── seedDatabase.js       # Programmatic MySQL database seeder
│   │   └── server.js                 # Express server entry point
│   ├── tests/
│   │   ├── test_api.js               # 17-test API integration suite
│   │   └── test_new_features.js      # Rewards & bill split verification script
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Navbar.jsx            # Top navbar with live balance & @smartpay switcher
│   │   │   ├── Sidebar.jsx           # Navigation drawer
│   │   │   ├── AddBankModal.jsx      # Add simulated bank account modal
│   │   │   ├── BillPaymentModal.jsx  # Simulated bill payment flow
│   │   │   ├── ConfirmModal.jsx      # Accessible confirmation dialog
│   │   │   ├── PaymentCelebrationModal.jsx
│   │   │   ├── QRPayModal.jsx        # QR scanner, PNG upload & paste decoder
│   │   │   ├── ScratchCardModal.jsx  # Interactive canvas scratch card (₹1–₹5)
│   │   │   ├── SplitBillModal.jsx    # Group bill splitting modal
│   │   │   └── TransactionReceiptModal.jsx # Printable & PNG receipt modal
│   │   ├── context/
│   │   │   ├── AuthContext.jsx       # Global authentication & user state
│   │   │   └── ToastContext.jsx      # Reusable notification toast context
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx         # Google Pay-inspired home screen
│   │   │   ├── SendMoney.jsx         # 3-step PIN-protected payment flow
│   │   │   ├── ReceiveMoney.jsx      # Dynamic SmartPay QR generator
│   │   │   ├── TransactionHistory.jsx# Searchable, filterable, paginated statement
│   │   │   ├── Analytics.jsx         # Recharts charts & deterministic transaction search
│   │   │   ├── Vault.jsx             # SmartPay Vault savings goals
│   │   │   ├── Contacts.jsx          # Address book
│   │   │   ├── Notifications.jsx     # Alert center
│   │   │   ├── Profile.jsx           # Profile & simulated bank accounts manager
│   │   │   ├── AdminDashboard.jsx    # System oversight metrics
│   │   │   ├── Login.jsx             # Login with 1-click @smartpay presets
│   │   │   └── Register.jsx          # Validated registration with demo funds
│   │   ├── services/
│   │   │   └── api.js                # Axios client with interceptors
│   │   ├── utils/
│   │   │   └── qrPayload.js          # SmartPay QR payload builder & validator
│   │   ├── test/                     # Vitest + React Testing Library suites
│   │   ├── App.jsx                   # Lazy-loaded router & layout setup
│   │   ├── index.css                 # Tailwind CSS & print styles
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── tailwind.config.js
│   ├── vercel.json
│   ├── vite.config.js
│   └── package.json
│
├── database/
│   ├── schema.sql                    # 3NF relational schema with constraints & indexes
│   ├── seed.sql                      # Pre-populated demo users, accounts, and transactions
│   └── useful_queries.sql            # Key DBMS demonstration queries for viva
│
├── docs/
│   ├── ER_DIAGRAM.md                 # Mermaid ER diagram & relational analysis
│   ├── ARCHITECTURE.md              # System design & ACID sequence diagrams
│   └── API.md                       # REST API endpoint documentation
│
└── README.md
```
