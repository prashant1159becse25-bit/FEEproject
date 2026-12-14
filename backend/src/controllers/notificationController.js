const { pool } = require('../config/db');
const { parsePositiveInt, MAX_PAGE_LIMIT } = require('../utils/pagination');
const { successResponse, errorResponse } = require('../utils/response');

/**
 * Get Notifications for Logged-in User
 */
async function getNotifications(req, res, next) {
  try {
    const userId = req.user.user_id;
    const { limit = 30, unreadOnly = false } = req.query;
    const safeLimit = parsePositiveInt(limit, 30, MAX_PAGE_LIMIT);

    let query = 'SELECT notification_id, title, message, type, is_read, created_at FROM notifications WHERE user_id = ?';
    const params = [userId];

    if (unreadOnly === 'true' || unreadOnly === true) {
      query += ' AND is_read = 0';
    }

    query += ' ORDER BY created_at DESC LIMIT ?';
    params.push(safeLimit);

    const [rows] = await pool.query(query, params);

    const [countRows] = await pool.query(
      'SELECT COUNT(*) as unread_count FROM notifications WHERE user_id = ? AND is_read = 0',
      [userId]
    );

    return successResponse(res, {
      notifications: rows,
      unread_count: countRows[0]?.unread_count || 0
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Mark Single Notification as Read
 */
async function markAsRead(req, res, next) {
  try {
    const userId = req.user.user_id;
    const { id } = req.params;

    const [result] = await pool.query(
      'UPDATE notifications SET is_read = 1 WHERE notification_id = ? AND user_id = ?',
      [id, userId]
    );

    if (result.affectedRows === 0) {
      return errorResponse(res, 'Notification not found.', 404);
    }

    return successResponse(res, null, 'Notification marked as read.');
  } catch (error) {
    next(error);
  }
}

/**
 * Mark All Notifications as Read
 */
async function markAllAsRead(req, res, next) {
  try {
    const userId = req.user.user_id;

    await pool.query(
      'UPDATE notifications SET is_read = 1 WHERE user_id = ?',
      [userId]
    );

    return successResponse(res, null, 'All notifications marked as read.');
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getNotifications,
  markAsRead,
  markAllAsRead
};
