const express = require('express');
const router = express.Router();
const { getSummary, getCategoryBreakdown, getMonthlyTrends } = require('../controllers/analyticsController');
const { authenticateToken } = require('../middleware/auth');

router.use(authenticateToken);

router.get('/summary', getSummary);
router.get('/categories', getCategoryBreakdown);
router.get('/monthly', getMonthlyTrends);

module.exports = router;
