const express = require('express');
const router = express.Router();
const { createSplit, getSplits, settleShare } = require('../controllers/splitController');
const { authenticateToken } = require('../middleware/auth');

router.use(authenticateToken);

router.post('/', createSplit);
router.get('/', getSplits);
router.post('/:id/settle', settleShare);

module.exports = router;
