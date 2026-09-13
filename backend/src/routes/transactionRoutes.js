const express = require('express');
const router = express.Router();
const {
  sendMoney,
  getTransactions,
  getTransactionById,
  submitFeedback
} = require('../controllers/transactionController');
const { authenticateToken } = require('../middleware/auth');

router.use(authenticateToken);

router.post('/', sendMoney);
router.get('/', getTransactions);
router.get('/:id', getTransactionById);
router.post('/:id/feedback', submitFeedback);

module.exports = router;
