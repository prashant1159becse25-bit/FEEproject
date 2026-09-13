const { pool } = require('../config/db');
const {
  getUserFinancialContext,
  generateFinancialAssistantResponse,
  searchTransactionsByNaturalLanguage
} = require('../services/aiService');
const { successResponse, errorResponse } = require('../utils/response');

/**
 * Get AI Conversations for Logged-in User
 */
async function getConversations(req, res, next) {
  try {
    const userId = req.user.user_id;

    const [rows] = await pool.query(
      `SELECT c.conversation_id, c.title, c.created_at, c.updated_at,
              (SELECT content FROM ai_messages m WHERE m.conversation_id = c.conversation_id ORDER BY m.created_at DESC LIMIT 1) as last_message
       FROM ai_conversations c
       WHERE c.user_id = ?
       ORDER BY c.updated_at DESC`,
      [userId]
    );

    return successResponse(res, rows);
  } catch (error) {
    next(error);
  }
}

/**
 * Create New Conversation
 */
async function createConversation(req, res, next) {
  try {
    const userId = req.user.user_id;
    const { title = 'Financial Chat' } = req.body;

    const [result] = await pool.query(
      'INSERT INTO ai_conversations (user_id, title) VALUES (?, ?)',
      [userId, title]
    );

    return successResponse(res, {
      conversation_id: result.insertId,
      title,
      created_at: new Date().toISOString()
    }, 'Conversation created.', 201);
  } catch (error) {
    next(error);
  }
}

/**
 * Get Messages for a Conversation
 */
async function getMessages(req, res, next) {
  try {
    const userId = req.user.user_id;
    const { id } = req.params;

    // Verify conversation belongs to user
    const [convs] = await pool.query(
      'SELECT conversation_id, title FROM ai_conversations WHERE conversation_id = ? AND user_id = ?',
      [id, userId]
    );

    if (convs.length === 0) {
      return errorResponse(res, 'Conversation not found.', 404);
    }

    const [messages] = await pool.query(
      'SELECT message_id, role, content, created_at FROM ai_messages WHERE conversation_id = ? ORDER BY created_at ASC',
      [id]
    );

    return successResponse(res, {
      conversation: convs[0],
      messages
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Send Message to SmartPay AI
 */
async function sendMessage(req, res, next) {
  try {
    const userId = req.user.user_id;
    const { id } = req.params;
    const { prompt } = req.body;

    if (!prompt || !prompt.trim()) {
      return errorResponse(res, 'Prompt message is required.', 400);
    }

    // Verify conversation belongs to user
    const [convs] = await pool.query(
      'SELECT conversation_id, title FROM ai_conversations WHERE conversation_id = ? AND user_id = ?',
      [id, userId]
    );

    if (convs.length === 0) {
      return errorResponse(res, 'Conversation not found.', 404);
    }

    // 1. Insert User Message
    const [userMsgResult] = await pool.query(
      'INSERT INTO ai_messages (conversation_id, role, content) VALUES (?, ?, ?)',
      [id, 'user', prompt.trim()]
    );

    // 2. Fetch recent history for context
    const [recentMsgs] = await pool.query(
      'SELECT role, content FROM ai_messages WHERE conversation_id = ? ORDER BY created_at ASC LIMIT 10',
      [id]
    );

    // 3. Generate Grounded AI Response
    const aiResponseText = await generateFinancialAssistantResponse(userId, prompt.trim(), recentMsgs);

    // 4. Insert Assistant Message
    const [assistantMsgResult] = await pool.query(
      'INSERT INTO ai_messages (conversation_id, role, content) VALUES (?, ?, ?)',
      [id, 'assistant', aiResponseText]
    );

    // 5. Touch conversation updated_at
    await pool.query(
      'UPDATE ai_conversations SET updated_at = CURRENT_TIMESTAMP WHERE conversation_id = ?',
      [id]
    );

    return successResponse(res, {
      user_message: {
        message_id: userMsgResult.insertId,
        role: 'user',
        content: prompt.trim(),
        created_at: new Date().toISOString()
      },
      assistant_message: {
        message_id: assistantMsgResult.insertId,
        role: 'assistant',
        content: aiResponseText,
        created_at: new Date().toISOString()
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Delete Conversation
 */
async function deleteConversation(req, res, next) {
  try {
    const userId = req.user.user_id;
    const { id } = req.params;

    const [result] = await pool.query(
      'DELETE FROM ai_conversations WHERE conversation_id = ? AND user_id = ?',
      [id, userId]
    );

    if (result.affectedRows === 0) {
      return errorResponse(res, 'Conversation not found.', 404);
    }

    return successResponse(res, null, 'Conversation deleted successfully.');
  } catch (error) {
    next(error);
  }
}

/**
 * Natural Language Transaction Search
 */
async function searchTransactionsNL(req, res, next) {
  try {
    const userId = req.user.user_id;
    const { query } = req.query;

    if (!query || !query.trim()) {
      return errorResponse(res, 'Search query text is required.', 400);
    }

    const results = await searchTransactionsByNaturalLanguage(userId, query.trim());
    return successResponse(res, results);
  } catch (error) {
    next(error);
  }
}

/**
 * View Verified Financial Context (Debugging and Transparency for Evaluation)
 */
async function getContext(req, res, next) {
  try {
    const userId = req.user.user_id;
    const context = await getUserFinancialContext(userId);
    return successResponse(res, context);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getConversations,
  createConversation,
  getMessages,
  sendMessage,
  deleteConversation,
  searchTransactionsNL,
  getContext
};
