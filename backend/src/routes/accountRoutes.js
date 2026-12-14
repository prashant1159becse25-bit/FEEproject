const express = require('express');
const router = express.Router();
const {
  getAccounts,
  addBankAccount,
  setPrimaryAccount,
  deleteBankAccount,
  getBalance
} = require('../controllers/accountController');
const { authenticateToken } = require('../middleware/auth');

router.use(authenticateToken);

router.get('/', getAccounts);
router.post('/', addBankAccount);
router.patch('/:id/primary', setPrimaryAccount);
router.delete('/:id', deleteBankAccount);
router.get('/balance', getBalance);

module.exports = router;
