const express = require('express');
const router = express.Router();
const { register, login, getMe, updateProfile } = require('../controllers/authController');
const { authenticateToken } = require('../middleware/auth');
const { createAuthLimiter } = require('../middleware/rateLimiters');

const authLimiter = createAuthLimiter();

router.post('/register', authLimiter, register);
router.post('/login', authLimiter, login);
router.get('/me', authenticateToken, getMe);
router.patch('/profile', authenticateToken, updateProfile);

module.exports = router;
