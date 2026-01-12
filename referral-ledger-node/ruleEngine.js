// ruleEngine.js (Revised)

const referralRules = [
  {
    id: "rule_101",
    name: "Paid User Referral Bonus",
    conditions: {
      operator: "AND",
      clauses: [
        // 1. The Referrer must be a "Paid User"
        { field: "referrer.isPaid", operator: "EQUALS", value: true },
        // 2. The event must be a "Subscription"
        { field: "event.type", operator: "EQUALS", value: "SUBSCRIPTION" }
      ]
    },
    action: {
      type: "ISSUE_VOUCHER",
      params: {
        amount: 500,
        currency: "INR"
      }
    }
  }
];

// ... (Keep the evaluateRule functions exactly the same) ...

// --- REVISED TEST SCENARIOS ---

console.log("--- TEST RUN ---");

// Scenario A: Referrer is a FREE user (Should FAIL)
const scenarioA = {
  referrer: { id: "user_1", isPaid: false }, 
  event: { type: "SUBSCRIPTION" }
};
console.log("Testing Scenario A (Free User):");
const resultA = evaluateRule(referralRules[0], scenarioA);
console.log(resultA ? "✅ MATCHED!" : "❌ Rule Failed (Correct)");

// Scenario B: Referrer is PAID user (Should PASS)
const scenarioB = {
  referrer: { id: "user_2", isPaid: true },
  event: { type: "SUBSCRIPTION" }
};

console.log("\nTesting Scenario B (Paid User):");
const resultB = evaluateRule(referralRules[0], scenarioB);
if (resultB) {
  console.log("✅ MATCHED! Executing Action:", referralRules[0].action);
} else {
  console.log("❌ Rule Failed");
}