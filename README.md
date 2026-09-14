# SmartPay — AI-Powered Digital Payment Simulator

[![Status: Fully Functional](https://img.shields.io/badge/Status-Fully%20Functional-emerald.svg)](https://github.com/)
[![Stack: React + Node.js + MySQL](https://img.shields.io/badge/Stack-React%20%7C%20Node.js%20%7C%20MySQL-blue.svg)](https://github.com/)
[![Database: ACID Transactions](https://img.shields.io/badge/Database-ACID%20Row%20Locking-purple.svg)](https://github.com/)
[![AI: Grounded LLM Assistant](https://img.shields.io/badge/AI-Grounded%20Financial%20Assistant-amber.svg)](https://github.com/)

SmartPay is a **Google Pay–inspired educational digital payment simulator** featuring an integrated AI financial assistant. Built as a comprehensive full-stack college capstone and viva demonstration, it bridges **Frontend Engineering (FEE)**, **Database Management Systems (DBMS)**, **REST APIs**, **Relational Database Design**, **ACID Transactions with Row Locking**, and **Secure Data-Grounded AI**.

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
9. [AI Assistant Grounding & Configuration](#9-ai-assistant-grounding--configuration)
10. [End-to-End Evaluation Walkthrough](#10-end-to-end-evaluation-walkthrough)
11. [Security Architecture](#11-security-architecture)
12. [Project Directory Structure](#12-project-directory-structure)

---

## 1. Project Overview & Key Features

* **Google Pay–Inspired Fintech UI**: Card-based layouts, live balance pill, recent contact avatars, category badges, and responsive design for desktop, tablet, and mobile.
* **ACID Payment Transaction Engine**: Real transactional balance deduction and credit executed via MySQL `BEGIN TRANSACTION`, `SELECT ... FOR UPDATE` (pessimistic row locking), `COMMIT`, and automatic `ROLLBACK` on errors.
* **Dynamic QR Code Payments**: Generate standards-compliant UPI QR codes, simulate scanning recipient QR codes, and trigger transfers.
* **Printable & Downloadable Digital Receipts**: High-polish receipt modal with transaction reference, status checkmark, timestamps, counterparty bank details, and image export (`html2canvas`).
* **Financial Analytics Dashboard**: Aggregate calculations from MySQL (`SUM`, `COUNT`, `GROUP BY`, `DATE_FORMAT`) visualized using Recharts (category doughnut, monthly trend bars, and net flow KPIs).
* **SmartPay AI Financial Assistant**: Conversational advisor grounded in live MySQL data that accurately answers questions (e.g., *"How much did I spend on Food?"*, *"What was my biggest expense?"*). Features an automated fallback engine so it works out of the box even without an external API key.
* **Natural-Language Transaction Search**: Translates user phrases (e.g., *"payments above ₹1,000"*, *"food expenses to Ayush"*) into safe, parameterized SQL queries.
* **Notification System**: Instant credit/debit alerts, unread counter badges, and mark-as-read actions.
* **Admin Oversight Panel**: System-wide KPIs, total money moved, success/failure rates, and safe account monitoring.
* **1-Click Demo User Switcher**: Easily switch between demo identities (`Prince`, `Ayush`, `Pulkit`, `Prashant`, `Kabir`, `Admin`) for seamless viva evaluations.

---

## 2. Demonstrated Academic Concepts

### Frontend Engineering (FEE)
* Component-driven React 18 architecture with custom React Hooks.
* Context API (`AuthContext`) for centralized state management and session synchronization.
* Responsive Tailwind CSS styling with mobile navigation drawers and smooth animations.
* Interactive data visualization using Recharts.
* Error boundaries, toast messages, and optimistic UI updates.

### Database Management Systems (DBMS)
* **3NF Relational Normalization**: Distinct entities for `users`, `bank_accounts`, `transactions`, `contacts`, `notifications`, `ai_conversations`, and `feedback`.
* **Data Integrity Constraints**: `CHECK (balance >= 0)`, `CHECK (amount > 0)`, `UNIQUE` constraints on email, phone, UPI ID, and account numbers.
* **ACID Transactions**: Dual account row locking via `SELECT ... FOR UPDATE` ensuring serializability and eliminating race conditions.
* **Aggregations & Joins**: Multi-table `INNER JOIN` and `LEFT JOIN` queries, `SUM`, `AVG`, `COUNT`, `GROUP BY`, and `DATE_FORMAT`.
* **Indexing Strategy**: B-Tree indexes on lookup attributes (`phone`, `upi_id`, `email`, `created_at`).

### Software Engineering & AI Integration
* RESTful API design with clean controller-service-route separation.
* Password security via salted bcrypt hashing (10 salt rounds).
* Stateless JWT authentication with Bearer token interceptors and expiration handling.
* Zero-Arbitrary-SQL security boundary: AI prompts are grounded with verified aggregated metrics rather than executing direct SQL commands.

---

## 3. Technology Stack

* **Frontend**: React 18, Vite, Tailwind CSS, Lucide React, Recharts, Axios, QRCode.react, html2canvas.
* **Backend**: Node.js, Express.js, `mysql2/promise`, `bcryptjs`, `jsonwebtoken`, `cors`, `express-rate-limit`, `@google/generative-ai`.
* **Database**: MySQL 8.0 (InnoDB Storage Engine).
* **AI Integration**: Google Gemini 1.5 Flash API + Built-in Grounded Fallback Synthesizer.

---

## 4. System Architecture

```text
┌─────────────────────────────────────────────────────────────┐
│                    Presentation Layer                       │
│  - React 18 (Vite Bundler, Tailwind CSS, Lucide Icons)      │
│  - Recharts for Interactive Financial Visualization         │
│  - QR Code Generation & Digital Receipt Snapshot Export     │
└──────────────────────────────┬──────────────────────────────┘
                               │ REST APIs (JSON / Bearer Token)
┌──────────────────────────────▼──────────────────────────────┐
│                    Application Layer                        │
│  - Node.js & Express.js REST API Server                     │
│  - JWT Authentication & Role-Based Authorization Guard      │
│  - Payment ACID Transaction Orchestration Service           │
│  - MySQL Grounding Engine & AI Context Synthesizer          │
└──────────────────────────────┬──────────────────────────────┘
                               │ mysql2/promise Connection Pool
┌──────────────────────────────▼──────────────────────────────┐
│                      Database Layer                         │
│  - MySQL 8.0 Server (InnoDB Engine)                         │
│  - Row Locking: SELECT ... FOR UPDATE                       │
│  - Atomic Balance Decrement & Increment                     │
└─────────────────────────────────────────────────────────────┘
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
    USERS ||--o{ AI_CONVERSATIONS : "initiates (1:N)"
    AI_CONVERSATIONS ||--o{ AI_MESSAGES : "contains (1:N)"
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

---

## 8. Running Automated Tests

SmartPay includes a comprehensive automated integration test suite verifying authentication, atomic transactions, row locking, rollback, AI grounding, and security:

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

[Test Group 5: Analytics & AI Integration]
  ✅ PASS: Analytics summary returns real DB aggregates
  ✅ PASS: SmartPay AI returns response referencing Food category

[Test Group 6: Security & Role-based Authorization]
  ✅ PASS: Normal user blocked from admin endpoint (403 Forbidden)
  ✅ PASS: Admin successfully retrieved system stats

====================================================
📊 TEST RESULTS: 16 PASSED, 0 FAILED
====================================================
```

---

## 9. AI Assistant Grounding & Configuration

SmartPay features a **Zero-Arbitrary-SQL** architecture. The AI operates on verified facts fetched via secure parameterized SQL queries from the authenticated user's records.

### Optional: Google Gemini API Key
To enable Gemini 1.5 Flash conversational responses, add your API key to `backend/.env`:
```env
GEMINI_API_KEY=your_gemini_api_key_here
```

### Out-of-the-Box Fallback
If no API key is provided, SmartPay's **Intelligent Financial Synthesizer** automatically answers all questions using exact calculations from MySQL (Food expenses, biggest expense, monthly trends, balance checks). The application will never crash due to a missing AI key.

---

## 10. End-to-End Evaluation Walkthrough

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
6. **Query SmartPay AI**:
   * Navigate to **SmartPay AI**.
   * Click the prompt: *"How much did I spend on Food?"*
   * Observe the AI citing the exact amount from the database.
   * Click **Inspect Live MySQL Context** to view the raw JSON grounding facts.
7. **Test Insufficient Balance (Rollback Verification)**:
   * Try sending `₹99,999.00` to any user.
   * Notice the immediate rejection: *"Insufficient balance"*.
   * Verify that both accounts remain unaltered (demonstrating atomicity and rollback).
8. **Admin Panel**:
   * Switch to the **Admin User**.
   * Open **Admin Panel** to view platform-wide volume, success rates, and the registered user directory.

---

## 11. Security Architecture

1. **Password Hashing**: Salted bcrypt hashing with 10 rounds. Plaintext passwords and hashes are never exposed via APIs.
2. **SQL Injection Prevention**: Parameterized queries via `mysql2/promise` with prepared statements.
3. **Row Locking (`FOR UPDATE`)**: Prevents race conditions and duplicate debits under concurrent requests.
4. **Zero Client Secrets**: All database passwords, JWT secrets, and AI API keys reside solely in `backend/.env`.
5. **Rate Limiting**: `express-rate-limit` protects authentication and payment endpoints against brute-force attempts.

---

## 12. Project Directory Structure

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
│   │   │   ├── aiController.js
│   │   │   ├── notificationController.js
│   │   │   └── adminController.js
│   │   ├── middleware/
│   │   │   ├── auth.js               # JWT verification & admin guard
│   │   │   └── errorHandler.js       # Centralized error handler
│   │   ├── routes/                   # Express route definitions
│   │   ├── services/
│   │   │   ├── paymentService.js     # ACID Transaction engine (BEGIN / COMMIT / ROLLBACK)
│   │   │   └── aiService.js          # Grounded AI context builder & Gemini service
│   │   ├── scripts/
│   │   │   └── seedDatabase.js       # Programmatic MySQL database seeder
│   │   └── server.js                 # Express server entry point
│   ├── tests/
│   │   └── test_api.js               # Comprehensive 16-test integration suite
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Navbar.jsx            # Top navbar with live balance & demo switcher
│   │   │   ├── Sidebar.jsx           # Navigation drawer
│   │   │   ├── TransactionReceiptModal.jsx # Printable receipt modal
│   │   │   ├── QRPayModal.jsx        # Simulated QR scanner
│   │   │   └── DepositModal.jsx      # Demo funds top-up modal
│   │   ├── context/
│   │   │   └── AuthContext.jsx       # Global authentication & user state
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx         # Google Pay-inspired home screen
│   │   │   ├── SendMoney.jsx         # 3-step payment flow
│   │   │   ├── ReceiveMoney.jsx      # Dynamic QR code & incoming simulator
│   │   │   ├── TransactionHistory.jsx# Searchable, filterable statement
│   │   │   ├── Analytics.jsx         # Recharts spending visualizations
│   │   │   ├── SmartPayAI.jsx        # Grounded conversational AI assistant
│   │   │   ├── Contacts.jsx          # Address book
│   │   │   ├── Notifications.jsx     # Alert center
│   │   │   ├── Profile.jsx           # User & bank account profile
│   │   │   ├── AdminDashboard.jsx    # System oversight metrics
│   │   │   ├── Login.jsx             # Login with 1-click presets
│   │   │   └── Register.jsx          # Registration with instant demo funds
│   │   ├── services/
│   │   │   └── api.js                # Axios client with interceptors
│   │   ├── App.jsx                   # Router & layout setup
│   │   ├── index.css                 # Tailwind CSS base styles
│   │   └── main.jsx
│   ├── index.html
│   ├── tailwind.config.js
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
