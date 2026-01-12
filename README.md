# Referral Management System

This repository contains a complete implementation of a **Referral Management System**, divided into a Financial Ledger Backend (Part 1) and a Rule-Based Flow Visualizer (Part 2).

## 📂 Project Structure
```text
/referral-system-assignment
  ├── /referral-ledger-node   # Part 1: Backend API (Node.js + MongoDB)
  │     ├── server.js         # Core Ledger Logic & API
  │     ├── ruleEngine.js     # Rule Evaluation Logic (Script)
  │     └── package.json
  │
  ├── /referral-ui            # Part 2: Frontend (React + React Flow)
  │     ├── src/App.jsx       # Visualizer Component
  │     └── vite.config.js
  │
  └── README.md               # Documentation
```

## 🚀 Part 1: Financial Ledger System (Backend)

**Goal:** Build a robust, audit-friendly financial backend that prevents fraud and 
double-spending.

### 🛠 Tech Stack

- **Runtime:** Node.js
- **Framework:** Express.js
- **Database:** MongoDB (Running as a Replica Set)
- **ORM:** Mongoose

### 💡 Key Architectural Decisions (System Thinking)

**Immutable Ledger (Event Sourcing):**

I rejected the naive approach of updating a simple balance column, as it destroys 
history and is prone to race conditions. Instead, the system uses an Append-Only 
Ledger. The user's balance is calculated by aggregating (summing) their transaction 
history. Reversals do not delete rows; they create a new counter-entry (negative 
amount) to preserve the audit trail.

**ACID Compliance in NoSQL:**

Financial systems require Atomicity. I utilized MongoDB Multi-Document Transactions 
(session.startTransaction()). Money is only credited if both the Wallet creation and 
the Ledger Entry succeed together.

**Precision Math:**

Floating-point math in JavaScript (IEEE 754) is dangerous for money (e.g., 
0.1 + 0.2 != 0.3). I used MongoDB's Decimal128 type to ensure 100% financial 
accuracy.

**Idempotency:**

To prevent double-spending during network retries, every transaction requires a 
unique transactionRef. Duplicate requests return the existing receipt instead of 
creating a new transaction.

### 🔌 API Endpoints Implemented

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/wallet/credit | Credits a user. Supports status: "PENDING" or "CONFIRMED". Idempotent. |
| POST | /api/wallet/debit | Debits (Payout) a user. Checks sufficient balance before processing. |
| POST | /api/wallet/reverse | Reverses a previous transaction safely by creating a negative entry. |
| POST | /api/transaction/status | Transitions a transaction from PENDING → CONFIRMED. |
| GET | /api/wallet/:id/balance | Calculates live balance by aggregating ledger history. |

## 🧩 Part 2: Rule-Based Flow Builder (Frontend)

**Goal:** A visual tool to separate business logic (Rules) from code execution.

### 🛠 Tech Stack

- **Framework:** React (Vite)
- **Library:** React Flow
- **Styling:** Custom Dark Mode CSS

### 💡 Solution Design

**JSON DSL (Domain Specific Language):**

Rules are decoupled from the code and stored as JSON. Example: 
`{ "field": "referrer.isPaid", "operator": "EQUALS", "value": true }`

**Visualizer:**

The frontend parses this JSON and renders it as a flowchart. Logical Separation: 
Triggers (Orange), Conditions (Blue), and Actions (Green) are visually distinct. 
Explicit Logic: Connections are labeled ("CHECK", "TRUE") to clearly show the 
execution flow.

**UI/UX:** Includes a "Toolbox" sidebar and dark-themed controls for better 
usability.

## ⚙️ Setup & Running Instructions

### Prerequisites

- Node.js installed.
- MongoDB installed locally.

### Step 1: Start the Backend (Ledger)

**Configure MongoDB:**

Note: Transactions require a Replica Set.

- Start Mongo: `mongod --replSet rs0 --dbpath ./your-data-path`
- Initialize (once): Run `rs.initiate()` in the mongosh shell.

**Install & Run:**
```bash
cd referral-ledger-node
npm install
node server.js
```

Server runs on http://localhost:3000

### Step 2: Start the Frontend (Visualizer)

**Install & Run:**
```bash
cd referral-ui
npm install
npm run dev
```

Open the browser (usually http://localhost:5173) to view the Rule Builder.

## 🔮 Future Improvements

**Concurrency Locking:** Implement Redis Locks (Redlock) on the walletId during 
transactions. This ensures that in a distributed system with multiple server 
instances, two requests cannot modify the same wallet simultaneously.

**Interactive Builder:** Upgrade the React UI to allow dragging nodes from the 
sidebar to create new JSON rules, rather than just visualizing existing ones.

**AI Rule Generation:** Integrate OpenAI's API. A user could type "Give 500 if user 
is from India" and the backend would auto-generate the JSON DSL for the engine.