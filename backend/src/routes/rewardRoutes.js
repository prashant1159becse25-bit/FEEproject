const express = require('express');
const router = express.Router();
const { getRewards, scratchReward } = require('../controllers/rewardController');
const { authenticateToken } = require('../middleware/auth');

router.use(authenticateToken);

router.get('/', getRewards);
router.post('/:id/scratch', scratchReward);

module.exports = router;
