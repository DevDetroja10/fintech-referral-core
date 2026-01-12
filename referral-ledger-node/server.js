require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const bodyParser = require('body-parser');

const app = express();
app.use(bodyParser.json());

// --- CONFIGURATION ---
// FORCE REPLICA SET FOR TRANSACTIONS
const MONGO_URI = "mongodb://127.0.0.1:27017/referral_ledger?replicaSet=rs0"; 
const PORT = 3000;

// --- DATABASE CONNECTION ---
mongoose.connect(MONGO_URI)
  .then(() => console.log("✅ MongoDB Connected"))
  .catch(err => console.error("❌ DB Connection Error:", err));

// --- DATA MODELS ---
const WalletSchema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true, index: true },
  currency: { type: String, default: 'INR' },
  createdAt: { type: Date, default: Date.now }
});

const LedgerEntrySchema = new mongoose.Schema({
  walletId: { type: mongoose.Schema.Types.ObjectId, ref: 'Wallet', required: true },
  transactionRef: { type: String, required: true, unique: true, index: true },
  amount: { type: mongoose.Types.Decimal128, required: true },
  type: { type: String, enum: ['REFERRAL_REWARD', 'REVERSAL', 'PAYOUT'], required: true },
  status: { type: String, enum: ['PENDING', 'CONFIRMED', 'FAILED'], default: 'CONFIRMED' },
  metadata: { type: Object, default: {} },
  createdAt: { type: Date, default: Date.now }
});

const Wallet = mongoose.model('Wallet', WalletSchema);
const LedgerEntry = mongoose.model('LedgerEntry', LedgerEntrySchema);

// Helper: Convert Decimal128 to String
const sanitizeEntry = (entry) => ({
  ...entry._doc,
  amount: entry.amount.toString()
});

// --- API ROUTES ---

// 1. Credit Wallet (Add Money)
app.post('/api/wallet/credit', async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    // FIX APPLIED HERE: Added 'status' to the destructured variables
    const { userId, amount, transactionRef, type, metadata, status } = req.body;

    const existing = await LedgerEntry.findOne({ transactionRef }).session(session);
    if (existing) {
      await session.abortTransaction();
      return res.status(200).json({ message: "Transaction already processed", data: sanitizeEntry(existing) });
    }

    let wallet = await Wallet.findOne({ userId }).session(session);
    if (!wallet) {
      wallet = new Wallet({ userId });
      await wallet.save({ session });
    }

    const newEntry = new LedgerEntry({
      walletId: wallet._id,
      transactionRef,
      amount: amount.toString(), 
      type: type || 'REFERRAL_REWARD',
      
      // FIX APPLIED HERE: Use the provided status, or default to CONFIRMED
      status: status || 'CONFIRMED', 
      
      metadata
    });

    await newEntry.save({ session });
    await session.commitTransaction();
    res.status(201).json({ status: "success", data: sanitizeEntry(newEntry) });

  } catch (error) {
    await session.abortTransaction();
    res.status(500).json({ error: error.message });
  } finally {
    session.endSession();
  }
});

// 2. Debit / Payout (Spend Money)
app.post('/api/wallet/debit', async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { userId, amount, transactionRef, metadata } = req.body;

    // Check Idempotency
    const existing = await LedgerEntry.findOne({ transactionRef }).session(session);
    if (existing) {
      await session.abortTransaction();
      return res.status(200).json({ message: "Transaction already processed", data: sanitizeEntry(existing) });
    }

    // Check Balance
    const wallet = await Wallet.findOne({ userId }).session(session);
    if (!wallet) throw new Error("User wallet not found");

    const history = await LedgerEntry.aggregate([
      { $match: { walletId: wallet._id } },
      { $group: { _id: null, total: { $sum: "$amount" } } }
    ]).session(session);

    const currentBalance = history.length > 0 ? parseFloat(history[0].total.toString()) : 0;
    const debitAmount = parseFloat(amount);

    if (currentBalance < debitAmount) {
      throw new Error(`Insufficient funds. Balance: ${currentBalance}, Required: ${debitAmount}`);
    }

    // Create Negative Entry
    const newEntry = new LedgerEntry({
      walletId: wallet._id,
      transactionRef,
      amount: (debitAmount * -1).toString(), // Negative!
      type: 'PAYOUT',
      status: 'CONFIRMED',
      metadata
    });

    await newEntry.save({ session });
    await session.commitTransaction();
    res.status(201).json({ status: "success", data: sanitizeEntry(newEntry) });

  } catch (error) {
    await session.abortTransaction();
    res.status(400).json({ error: error.message });
  } finally {
    session.endSession();
  }
});

// 3. Reverse Transaction
app.post('/api/wallet/reverse', async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { originalTransactionRef, reason } = req.body;

    const originalEntry = await LedgerEntry.findOne({ transactionRef: originalTransactionRef }).session(session);
    if (!originalEntry) throw new Error("Original transaction not found");

    const reversalRef = `REV-${originalTransactionRef}`;
    const existingReversal = await LedgerEntry.findOne({ transactionRef: reversalRef }).session(session);
    if (existingReversal) {
      await session.abortTransaction();
      return res.status(200).json({ message: "Already reversed", data: sanitizeEntry(existingReversal) });
    }

    const originalAmount = parseFloat(originalEntry.amount.toString());
    const reversalEntry = new LedgerEntry({
      walletId: originalEntry.walletId,
      transactionRef: reversalRef,
      amount: (originalAmount * -1).toString(),
      type: 'REVERSAL',
      metadata: { reason, linkedTxId: originalEntry._id, originalRef: originalTransactionRef }
    });

    await reversalEntry.save({ session });
    await session.commitTransaction();
    res.status(201).json({ status: "reversed", data: sanitizeEntry(reversalEntry) });

  } catch (error) {
    await session.abortTransaction();
    res.status(400).json({ error: error.message });
  } finally {
    session.endSession();
  }
});

// 4. Update Status (Pending -> Confirmed)
app.post('/api/transaction/status', async (req, res) => {
  try {
    const { transactionRef, newStatus } = req.body;
    
    if (!['CONFIRMED', 'FAILED'].includes(newStatus)) {
      return res.status(400).json({ error: "Invalid status" });
    }

    const entry = await LedgerEntry.findOne({ transactionRef });
    if (!entry) return res.status(404).json({ error: "Transaction not found" });

    // Only allow update if currently PENDING
    if (entry.status !== 'PENDING') {
      return res.status(400).json({ error: `Cannot update. Current status is ${entry.status}` });
    }

    entry.status = newStatus;
    await entry.save();
    res.json({ status: "updated", data: sanitizeEntry(entry) });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 5. Get Balance
app.get('/api/wallet/:userId/balance', async (req, res) => {
  try {
    const { userId } = req.params;
    const wallet = await Wallet.findOne({ userId });
    if (!wallet) return res.json({ userId, balance: "0.00" });

    const result = await LedgerEntry.aggregate([
      { $match: { walletId: wallet._id } },
      { $group: { _id: null, total: { $sum: "$amount" } } }
    ]);

    const balance = result.length > 0 ? result[0].total.toString() : "0.00";
    res.json({ userId, balance, currency: wallet.currency });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Ledger System running on http://localhost:${PORT}`);
});