const { pool } = require('../config/db');
const { successResponse, errorResponse } = require('../utils/response');

/**
 * Get Saved Contacts for Logged-in User
 */
async function getContacts(req, res, next) {
  try {
    const userId = req.user.user_id;

    const [contacts] = await pool.query(
      `SELECT 
        c.contact_id,
        c.contact_user_id,
        u.user_id,
        c.nickname,
        c.created_at,
        u.name,
        u.email,
        u.phone,
        u.upi_id,
        u.profile_image
       FROM contacts c
       JOIN users u ON c.contact_user_id = u.user_id
       WHERE c.user_id = ?
       ORDER BY c.created_at DESC`,
      [userId]
    );

    return successResponse(res, contacts);
  } catch (error) {
    next(error);
  }
}

/**
 * Add New Contact
 */
async function addContact(req, res, next) {
  try {
    const userId = req.user.user_id;
    const { contact_identifier, nickname } = req.body;

    if (!contact_identifier) {
      return errorResponse(res, 'Contact identifier (UPI ID, Phone, or Email) is required.', 400);
    }

    const clean = contact_identifier.trim().toLowerCase();

    // Find recipient user
    const [matches] = await pool.query(
      'SELECT user_id, name, upi_id FROM users WHERE LOWER(email) = ? OR phone = ? OR LOWER(upi_id) = ?',
      [clean, contact_identifier.trim(), clean]
    );

    if (matches.length === 0) {
      return errorResponse(res, 'No registered user found with that identifier.', 404);
    }

    const contactUser = matches[0];

    if (contactUser.user_id === userId) {
      return errorResponse(res, 'You cannot add yourself as a contact.', 400);
    }

    const finalNickname = (nickname && nickname.trim()) ? nickname.trim() : contactUser.name;

    await pool.query(
      `INSERT INTO contacts (user_id, contact_user_id, nickname) 
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE nickname = VALUES(nickname)`,
      [userId, contactUser.user_id, finalNickname]
    );

    return successResponse(res, {
      contact_user_id: contactUser.user_id,
      name: contactUser.name,
      upi_id: contactUser.upi_id,
      nickname: finalNickname
    }, 'Contact added successfully.', 201);
  } catch (error) {
    next(error);
  }
}

/**
 * Remove Saved Contact
 */
async function deleteContact(req, res, next) {
  try {
    const userId = req.user.user_id;
    const { id } = req.params;

    const [result] = await pool.query(
      'DELETE FROM contacts WHERE (contact_id = ? OR contact_user_id = ?) AND user_id = ?',
      [id, id, userId]
    );

    if (result.affectedRows === 0) {
      return errorResponse(res, 'Contact not found.', 404);
    }

    return successResponse(res, null, 'Contact removed successfully.');
  } catch (error) {
    next(error);
  }
}

/**
 * Search Registered Users (for Send Money recipient picker)
 */
async function searchUsers(req, res, next) {
  try {
    const userId = req.user.user_id;
    const { q } = req.query;

    if (!q || q.trim().length < 1) {
      // Return suggested demo users (excluding current user)
      const [allUsers] = await pool.query(
        'SELECT user_id, name, upi_id, phone, profile_image FROM users WHERE user_id != ? LIMIT 10',
        [userId]
      );
      return successResponse(res, allUsers);
    }

    const queryTerm = `%${q.trim()}%`;
    const [users] = await pool.query(
      `SELECT user_id, name, upi_id, phone, profile_image 
       FROM users 
       WHERE user_id != ? AND (name LIKE ? OR upi_id LIKE ? OR phone LIKE ?)
       LIMIT 10`,
      [userId, queryTerm, queryTerm, queryTerm]
    );

    return successResponse(res, users);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getContacts,
  addContact,
  deleteContact,
  searchUsers
};
