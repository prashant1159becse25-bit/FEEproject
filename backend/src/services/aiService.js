const { pool } = require('../config/db');
const { GoogleGenerativeAI } = require('@google/generative-ai');

/**
 * Fetch Aggregated Financial Context for Authenticated User from MySQL
 */
async function getUserFinancialContext(userId) {
  // 1. Current balance and user details
  const [userRows] = await pool.query(
    `SELECT u.name, u.upi_id, b.balance, b.bank_name, b.account_number 
     FROM users u
     LEFT JOIN bank_accounts b ON u.user_id = b.user_id AND b.is_primary = TRUE
     WHERE u.user_id = ?`,
    [userId]
  );
  const user = userRows[0] || {};

  // 2. Spending by category
  const [categoryRows] = await pool.query(
    `SELECT category, COUNT(transaction_id) as count, COALESCE(SUM(amount), 0) as total_spent
     FROM transactions
     WHERE sender_id = ? AND status = 'SUCCESS'
     GROUP BY category
     ORDER BY total_spent DESC`,
    [userId]
  );

  // 3. Overall sent vs received totals
  const [summaryRows] = await pool.query(
    `SELECT 
       COALESCE(SUM(CASE WHEN sender_id = ? AND status = 'SUCCESS' THEN amount ELSE 0 END), 0) as total_spent,
       COALESCE(SUM(CASE WHEN receiver_id = ? AND status = 'SUCCESS' THEN amount ELSE 0 END), 0) as total_received,
       COUNT(CASE WHEN (sender_id = ? OR receiver_id = ?) AND status = 'SUCCESS' THEN 1 END) as total_transactions
     FROM transactions`,
    [userId, userId, userId, userId]
  );

  // 4. Current Month vs Last Month spending
  const [monthlyRows] = await pool.query(
    `SELECT 
       DATE_FORMAT(created_at, '%Y-%m') as month,
       COALESCE(SUM(amount), 0) as monthly_spent,
       COUNT(transaction_id) as transaction_count
     FROM transactions
     WHERE sender_id = ? AND status = 'SUCCESS'
     GROUP BY DATE_FORMAT(created_at, '%Y-%m')
     ORDER BY month DESC
     LIMIT 3`,
    [userId]
  );

  // 5. Highest single expense
  const [maxExpenseRows] = await pool.query(
    `SELECT t.amount, t.category, t.description, t.created_at, r.name as recipient_name
     FROM transactions t
     JOIN users r ON t.receiver_id = r.user_id
     WHERE t.sender_id = ? AND t.status = 'SUCCESS'
     ORDER BY t.amount DESC
     LIMIT 1`,
    [userId]
  );

  // 6. Recent 5 transactions
  const [recentRows] = await pool.query(
    `SELECT 
       t.txn_reference,
       t.amount,
       t.category,
       t.description,
       t.status,
       t.created_at,
       CASE WHEN t.sender_id = ? THEN 'SENT' ELSE 'RECEIVED' END as flow_direction,
       CASE WHEN t.sender_id = ? THEN r.name ELSE s.name END as counterparty_name
     FROM transactions t
     JOIN users s ON t.sender_id = s.user_id
     JOIN users r ON t.receiver_id = r.user_id
     WHERE (t.sender_id = ? OR t.receiver_id = ?) AND t.status = 'SUCCESS'
     ORDER BY t.created_at DESC
     LIMIT 5`,
    [userId, userId, userId, userId]
  );

  // 7. Spending per recipient
  const [recipientRows] = await pool.query(
    `SELECT r.name, COUNT(t.transaction_id) as txn_count, SUM(t.amount) as total_sent
     FROM transactions t
     JOIN users r ON t.receiver_id = r.user_id
     WHERE t.sender_id = ? AND t.status = 'SUCCESS'
     GROUP BY r.user_id, r.name
     ORDER BY total_sent DESC
     LIMIT 5`,
    [userId]
  );

  return {
    user: {
      name: user.name,
      upi_id: user.upi_id,
      bank: user.bank_name,
      balance: parseFloat(user.balance || 0)
    },
    totals: {
      spent: parseFloat(summaryRows[0]?.total_spent || 0),
      received: parseFloat(summaryRows[0]?.total_received || 0),
      transactionCount: parseInt(summaryRows[0]?.total_transactions || 0, 10)
    },
    categoryBreakdown: categoryRows.map(r => ({
      category: r.category,
      spent: parseFloat(r.total_spent),
      count: r.count
    })),
    monthlySpending: monthlyRows.map(r => ({
      month: r.month,
      spent: parseFloat(r.monthly_spent),
      count: r.count
    })),
    highestExpense: maxExpenseRows[0] ? {
      amount: parseFloat(maxExpenseRows[0].amount),
      category: maxExpenseRows[0].category,
      recipient: maxExpenseRows[0].recipient_name,
      description: maxExpenseRows[0].description,
      date: maxExpenseRows[0].created_at
    } : null,
    recentTransactions: recentRows,
    topRecipients: recipientRows.map(r => ({
      name: r.name,
      total_sent: parseFloat(r.total_sent),
      count: r.txn_count
    }))
  };
}

/**
 * Intelligent Local Data Synthesizer (Fallback when LLM API key is not configured)
 * Uses genuine MySQL data to answer common financial questions accurately.
 */
function synthesizeFinancialAnswer(prompt, context) {
  const query = prompt.toLowerCase();
  const { user, totals, categoryBreakdown, monthlySpending, highestExpense, topRecipients } = context;

  // 1. Food / Category Spending queries
  const matchedCategory = categoryBreakdown.find(c => query.includes(c.category.toLowerCase()));
  if (matchedCategory) {
    const pct = totals.spent > 0 ? ((matchedCategory.spent / totals.spent) * 100).toFixed(1) : 0;
    return `According to your live database records, you have spent a total of ₹${matchedCategory.spent.toFixed(2)} on **${matchedCategory.category}** across ${matchedCategory.count} transaction(s). This represents **${pct}%** of your total expenses.`;
  }

  // 2. Biggest / Highest expense
  if (query.includes('biggest') || query.includes('highest') || query.includes('largest') || query.includes('most expensive')) {
    if (highestExpense) {
      return `Your largest single expenditure on record was **₹${highestExpense.amount.toFixed(2)}** in the **${highestExpense.category}** category sent to **${highestExpense.recipient}**${highestExpense.description ? ` for "${highestExpense.description}"` : ''} on ${highestExpense.date.substring(0, 10)}.`;
    }
    return 'You have not made any expense transactions yet.';
  }

  // 3. Balance query
  if (query.includes('balance') || query.includes('how much money do i have')) {
    return `Your primary bank account (**${user.bank}**) current balance is **₹${user.balance.toFixed(2)}**.`;
  }

  // 4. Monthly spending
  if (query.includes('this month') || query.includes('monthly') || query.includes('compare')) {
    if (monthlySpending.length > 0) {
      const current = monthlySpending[0];
      const prev = monthlySpending[1];
      let msg = `In ${current.month}, your total spending is **₹${current.spent.toFixed(2)}** across ${current.count} transaction(s).`;
      if (prev) {
        const diff = current.spent - prev.spent;
        const trend = diff >= 0 ? `higher by ₹${diff.toFixed(2)}` : `lower by ₹${Math.abs(diff).toFixed(2)}`;
        msg += ` Compared to ${prev.month} (₹${prev.spent.toFixed(2)}), your spending is ${trend}.`;
      }
      return msg;
    }
    return `No monthly spending history available yet. Total spending to date is ₹${totals.spent.toFixed(2)}.`;
  }

  // 5. Total spending / received
  if (query.includes('total spend') || query.includes('how much did i spend')) {
    return `You have spent a total of **₹${totals.spent.toFixed(2)}** across your transactions. You have also received **₹${totals.received.toFixed(2)}**, leaving a net cashflow of **₹${(totals.received - totals.spent).toFixed(2)}**.`;
  }

  // 6. Recipient specific query (e.g., Rahul, Ayush, Pulkit, etc.)
  const matchedRecipient = topRecipients.find(r => query.includes(r.name.toLowerCase().split(' ')[0]));
  if (matchedRecipient) {
    return `You have transferred a total of **₹${matchedRecipient.total_sent.toFixed(2)}** to **${matchedRecipient.name}** across ${matchedRecipient.count} transaction(s).`;
  }

  // 7. Suggestions / budgeting advice
  if (query.includes('suggestion') || query.includes('advice') || query.includes('reduce') || query.includes('save')) {
    if (categoryBreakdown.length > 0) {
      const topCat = categoryBreakdown[0];
      return `Here are 3 tailored budgeting recommendations based on your actual spending:
1. **Manage your ${topCat.category} expenses**: Your highest spending category is **${topCat.category}** (₹${topCat.spent.toFixed(2)}), taking up ${(topCat.spent / totals.spent * 100).toFixed(0)}% of your expenses. Setting a weekly limit could save you ~15-20%.
2. **Track Discretionary Spending**: Maintain an emergency reserve of at least ₹10,000 in your ${user.bank} account (Current balance: ₹${user.balance.toFixed(2)}).
3. **Automate Savings**: Allocate 20% of received transfers directly into savings before everyday discretionary spending.`;
    }
    return 'Your transaction volume is low right now. To build a healthy financial habit, aim to follow the 50-30-20 budget rule: 50% for needs, 30% for wants, and 20% into savings.';
  }

  // Default summary overview
  return `Hello ${user.name}! Here is a summary of your live SmartPay finances:
* **Account Balance**: ₹${user.balance.toFixed(2)} (${user.bank})
* **Total Spent**: ₹${totals.spent.toFixed(2)}
* **Total Received**: ₹${totals.received.toFixed(2)}
* **Top Spending Category**: ${categoryBreakdown[0] ? `${categoryBreakdown[0].category} (₹${categoryBreakdown[0].spent.toFixed(2)})` : 'None'}

You can ask me specific questions like:
- *"How much did I spend on Food?"*
- *"What was my biggest expense?"*
- *"Compare my spending this month and last month"*
- *"Give me suggestions to reduce my spending"*`;
}

/**
 * Main AI Chat Processor
 * Combines live MySQL data with Gemini LLM (or fallback synthesizer)
 */
async function generateFinancialAssistantResponse(userId, prompt, history = []) {
  // 1. Gather live database facts for this user
  const context = await getUserFinancialContext(userId);

  const apiKey = process.env.AI_API_KEY || process.env.GEMINI_API_KEY;

  if (apiKey) {
    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

      const systemPrompt = `You are SmartPay AI, an intelligent personal financial advisor integrated into the SmartPay Digital Payment Simulator.
You have direct, real-time access to the user's verified database records.

VERIFIED USER FINANCIAL DATA (FROM MYSQL):
- User Name: ${context.user.name}
- Current Bank: ${context.user.bank}
- Current Balance: ₹${context.user.balance.toFixed(2)}
- Total Sent: ₹${context.totals.spent.toFixed(2)}
- Total Received: ₹${context.totals.received.toFixed(2)}
- Category Breakdown: ${JSON.stringify(context.categoryBreakdown)}
- Monthly Spending: ${JSON.stringify(context.monthlySpending)}
- Highest Expense: ${JSON.stringify(context.highestExpense)}
- Top Recipients: ${JSON.stringify(context.topRecipients)}
- Recent Transactions: ${JSON.stringify(context.recentTransactions)}

SECURITY & ACCURACY RULES:
1. ONLY use the verified financial data provided above. NEVER invent balances, payments, or names.
2. If asked about an amount or category, cite the exact numbers from the data.
3. Be helpful, concise, friendly, and professional (fintech style). Format currency with ₹ (e.g. ₹2,840.00).
4. Never perform or claim to perform payments or execute arbitrary SQL.`;

      const chat = model.startChat({
        history: history.slice(-6).map(m => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }]
        }))
      });

      const fullPrompt = `${systemPrompt}\n\nUser Question: ${prompt}`;
      const result = await chat.sendMessage(fullPrompt);
      const text = result.response.text();
      return text;
    } catch (llmError) {
      console.warn('[AI Service] LLM call failed, switching to live-data fallback engine:', llmError.message);
      return synthesizeFinancialAnswer(prompt, context);
    }
  }

  // If no API key configured, use live MySQL data synthesizer
  return synthesizeFinancialAnswer(prompt, context);
}

/**
 * Natural Language Transaction Filter Search
 * Safely parses natural phrases into parameterized MySQL queries
 */
async function searchTransactionsByNaturalLanguage(userId, queryText) {
  const query = queryText.toLowerCase();
  let whereClauses = ['(t.sender_id = ? OR t.receiver_id = ?)', "t.status = 'SUCCESS'"];
  let queryParams = [userId, userId];

  // 1. Amount filters (e.g. "above 1000", "over 500", "greater than 2000", "below 500")
  const aboveMatch = query.match(/(above|over|more than|greater than)\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)/i);
  if (aboveMatch) {
    whereClauses.push('t.amount >= ?');
    queryParams.push(parseFloat(aboveMatch[2]));
  }

  const belowMatch = query.match(/(below|under|less than)\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)/i);
  if (belowMatch) {
    whereClauses.push('t.amount <= ?');
    queryParams.push(parseFloat(belowMatch[2]));
  }

  // 2. Category filters
  const categories = ['Food', 'Shopping', 'Travel', 'Bills', 'Entertainment', 'Education', 'Healthcare', 'Other'];
  for (const cat of categories) {
    if (query.includes(cat.toLowerCase())) {
      whereClauses.push('t.category = ?');
      queryParams.push(cat);
      break;
    }
  }

  // 3. Sent vs Received filter
  if (query.includes('sent') || query.includes('spent')) {
    whereClauses.push('t.sender_id = ?');
    queryParams.push(userId);
  } else if (query.includes('received') || query.includes('income')) {
    whereClauses.push('t.receiver_id = ?');
    queryParams.push(userId);
  }

  // 4. Counterparty name matching (e.g. "with Rahul", "to Ayush", "from Kabir")
  const nameMatch = query.match(/(?:to|from|with)\s+([a-zA-Z]+)/i);
  if (nameMatch) {
    const personName = `%${nameMatch[1]}%`;
    whereClauses.push('(s.name LIKE ? OR r.name LIKE ?)');
    queryParams.push(personName, personName);
  }

  const sql = `
    SELECT 
      t.transaction_id,
      t.txn_reference,
      t.amount,
      t.category,
      t.description,
      t.status,
      t.created_at,
      s.name as sender_name,
      s.upi_id as sender_upi,
      r.name as receiver_name,
      r.upi_id as receiver_upi,
      CASE WHEN t.sender_id = ? THEN 'SEND' ELSE 'RECEIVE' END as flow_direction
    FROM transactions t
    JOIN users s ON t.sender_id = s.user_id
    JOIN users r ON t.receiver_id = r.user_id
    WHERE ${whereClauses.join(' AND ')}
    ORDER BY t.created_at DESC
    LIMIT 20
  `;

  // Prepend userId for the flow_direction CASE WHEN
  const finalParams = [userId, ...queryParams];
  const [rows] = await pool.query(sql, finalParams);
  return rows;
}

module.exports = {
  getUserFinancialContext,
  generateFinancialAssistantResponse,
  searchTransactionsByNaturalLanguage
};
