# SmartPay: System Architecture & Design Philosophy

SmartPay is designed as a robust, layered educational financial system demonstrating modern Full-Stack Engineering, Relational Database Management Systems (DBMS), ACID transaction principles, and grounded AI integration.

---

## 1. Architectural Layers

```
┌─────────────────────────────────────────────────────────────┐
│                    Presentation Layer                       │
│  - React 18 (Vite Bundler, Tailwind CSS, Lucide Icons)      │
│  - Single Page Application (SPA) with React Router          │
│  - Recharts for Interactive Financial Visualization         │
│  - QR Code Generation (QRCodeSVG) & Receipt Snapshot Export │
└──────────────────────────────┬──────────────────────────────┘
                               │ REST APIs (JSON / Bearer Token)
┌──────────────────────────────▼──────────────────────────────┐
│                    Application Layer                        │
│  - Node.js & Express.js REST API Server                     │
│  - JWT Authentication & Role-Based Authorization Guard      │
│  - Rate Limiter & Input Sanitization Middleware             │
│  - Payment ACID Transaction Orchestration Service           │
│  - MySQL Grounding Engine & AI Context Synthesizer          │
└──────────────────────────────┬──────────────────────────────┘
                               │ mysql2/promise Connection Pool
┌──────────────────────────────▼──────────────────────────────┐
│                      Database Layer                         │
│  - MySQL 8.0 Server                                         │
│  - InnoDB Engine supporting ACID & Pessimistic Row Locking  │
│  - Relational Schema normalized to 3NF                      │
│  - Constraints: CHECK (balance >= 0), CHECK (amount > 0)    │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. The Critical ACID Payment Transaction Flow

The core transfer operation in SmartPay (`src/services/paymentService.js`) enforces strict ACID guarantees:

1. **Atomicity**: Either all balance updates, transaction insertions, and dual notifications succeed together, or the entire operation is rolled back with zero modifications.
2. **Consistency**: Database invariants (`balance >= 0`, `amount > 0`) are guaranteed before, during, and after the transaction.
3. **Isolation**: Uses `SELECT ... FOR UPDATE` (Pessimistic Row Locking) on the sender's and receiver's bank accounts. This prevents concurrent read-modify-write race conditions and eliminates double-spending risks.
4. **Durability**: Once `connection.commit()` is confirmed by InnoDB, the transaction is written to the redolog and permanently preserved.

```mermaid
sequenceDiagram
    autonumber
    actor User as Sender (Prince)
    participant Client as React Frontend
    participant API as Express API
    participant DB as MySQL (InnoDB)

    User->>Client: Enters ₹500 to Ayush & confirms
    Client->>API: POST /api/transactions {receiver, amount: 500, category}
    API->>DB: BEGIN TRANSACTION
    API->>DB: SELECT balance FROM bank_accounts WHERE user_id = sender FOR UPDATE
    DB-->>API: Returns sender balance (₹25,000)
    Note over API: Checks balance (25000 >= 500)
    API->>DB: SELECT balance FROM bank_accounts WHERE user_id = receiver FOR UPDATE
    DB-->>API: Returns receiver balance (₹18,500)
    API->>DB: UPDATE bank_accounts SET balance = balance - 500 WHERE account_id = senderAcc
    API->>DB: UPDATE bank_accounts SET balance = balance + 500 WHERE account_id = receiverAcc
    API->>DB: INSERT INTO transactions (status = 'SUCCESS', amount = 500, ...)
    API->>DB: INSERT INTO notifications (sender & receiver alerts)
    API->>DB: COMMIT
    DB-->>API: Transaction Committed Successfully
    API-->>Client: 201 Created { txn_reference, status: 'SUCCESS', ... }
    Client-->>User: Displays Digital Receipt & confetti
```

---

## 3. AI Grounding & Zero-Arbitrary-SQL Security Boundary

### Problem in Naive AI Financial Systems:
Allowing an LLM to generate and execute arbitrary SQL against a production database presents severe vulnerabilities:
- SQL Injection & Prompt Injection
- Data tampering / unauthorized updates
- Privacy breaches across other users' records

### SmartPay Solution:
SmartPay uses a **Grounded Parameterized Architecture**:
1. **Authenticated Context Retrieval**: When a user queries SmartPay AI, the backend identifies the user via their verified JWT token.
2. **Aggregated Facts Collection**: The backend executes strictly scoped, pre-authored SQL aggregation queries (`SUM`, `COUNT`, `GROUP BY`) for *only* that user.
3. **Grounding Injection**: The aggregated summary (account balance, category totals, monthly expenses, top recipients) is injected into the AI system prompt as verified facts.
4. **Dual Engine Execution**:
   - If an LLM API key (`GEMINI_API_KEY`) is configured, Gemini answers in natural conversational language strictly citing verified numbers.
   - If no API key is provided, the built-in Intelligent Financial Synthesizer extracts query intents and answers accurately using the live MySQL calculations.
5. **Natural Language Search**: Queries like *"payments over 1000"* or *"food expenses"* are parsed via regex into predefined parameterized WHERE clauses, guaranteeing safe execution.
