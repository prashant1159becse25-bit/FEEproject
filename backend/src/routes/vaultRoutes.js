const express = require('express');
const router = express.Router();
const {
  getVaultOverview,
  createVaultGoal,
  depositToVaultGoal,
  withdrawFromVaultGoal,
  deleteVaultGoal
} = require('../controllers/vaultController');
const { authenticateToken } = require('../middleware/auth');

router.use(authenticateToken);

router.get('/', getVaultOverview);
router.post('/goals', createVaultGoal);
router.post('/goals/:id/deposit', depositToVaultGoal);
router.post('/goals/:id/withdraw', withdrawFromVaultGoal);
router.delete('/goals/:id', deleteVaultGoal);

module.exports = router;
