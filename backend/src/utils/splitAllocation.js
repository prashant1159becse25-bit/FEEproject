/**
 * Allocate an even split amount across `totalPeople` in integer paise
 * so sum(shares) === totalAmount down to ₹0.01.
 * Index 0 represents the split creator; indices 1..N-1 represent invited friends.
 * Any remainder paise (0 <= r < totalPeople) is allocated 1 paisa at a time
 * starting with the creator so friends pay equal base shares whenever r <= 1.
 */
function allocateSplitShares(totalAmount, totalPeople) {
  const numTotal = Number(totalAmount);
  const count = Number(totalPeople);

  if (!Number.isFinite(numTotal) || numTotal <= 0 || !Number.isInteger(count) || count <= 0) {
    throw new Error('Invalid totalAmount or totalPeople for split allocation.');
  }

  const totalPaise = Math.round(numTotal * 100);
  const basePaise = Math.floor(totalPaise / count);
  const remainderPaise = totalPaise - basePaise * count;

  const sharesPaise = [];
  for (let i = 0; i < count; i += 1) {
    const extraPaisas = i < remainderPaise ? 1 : 0;
    sharesPaise.push(basePaise + extraPaisas);
  }

  const shares = sharesPaise.map((p) => parseFloat((p / 100).toFixed(2)));
  const allocatedTotal = parseFloat(
    (sharesPaise.reduce((sum, p) => sum + p, 0) / 100).toFixed(2)
  );

  return {
    baseShare: parseFloat((basePaise / 100).toFixed(2)),
    creatorShare: shares[0],
    friendShares: shares.slice(1),
    remainderAmount: parseFloat((remainderPaise / 100).toFixed(2)),
    allocatedTotal,
    shares
  };
}

module.exports = {
  allocateSplitShares
};
