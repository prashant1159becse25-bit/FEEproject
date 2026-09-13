const express = require('express');
const router = express.Router();
const { getAccounts, getBalance, addDemoFunds } = require('../controllers/accountController');
const { authenticateToken } = require('../middleware/auth');

router.use(authenticateToken);

router.get('/', getAccounts);
router.get('/balance', getBalance);
router.post('/deposit-demo', addDemoFunds);

module.exports = router;
