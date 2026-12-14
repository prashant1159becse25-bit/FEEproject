const SIMULATED_REWARD_AMOUNTS = [1, 2, 3, 5];
const MAX_SIMULATED_REWARD = 5;

/**
 * Pick a simulated SmartPay scratch card cashback amount from the approved pool (₹1, ₹2, ₹3, ₹5).
 */
function pickSimulatedRewardAmount() {
  const idx = Math.floor(Math.random() * SIMULATED_REWARD_AMOUNTS.length);
  return Math.min(SIMULATED_REWARD_AMOUNTS[idx], MAX_SIMULATED_REWARD);
}

/**
 * Enforce the ₹5 maximum cap on simulated scratch card rewards.
 */
function capSimulatedRewardAmount(amount) {
  const parsed = Number(amount);
  if (!Number.isFinite(parsed) || parsed <= 0) return SIMULATED_REWARD_AMOUNTS[0];
  return Math.min(parsed, MAX_SIMULATED_REWARD);
}

module.exports = {
  SIMULATED_REWARD_AMOUNTS,
  MAX_SIMULATED_REWARD,
  pickSimulatedRewardAmount,
  capSimulatedRewardAmount
};
