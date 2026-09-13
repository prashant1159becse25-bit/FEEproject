const express = require('express');
const router = express.Router();
const { getSystemStatistics, getAllUsers } = require('../controllers/adminController');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

router.use(authenticateToken);
router.use(requireAdmin);

router.get('/statistics', getSystemStatistics);
router.get('/users', getAllUsers);

module.exports = router;
