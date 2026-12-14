import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TransactionHistory from '../pages/TransactionHistory';
import { ToastProvider } from '../context/ToastContext';
import api from '../services/api';

vi.mock('../services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn()
  }
}));

function renderHistory() {
  return render(
    <ToastProvider>
      <TransactionHistory />
    </ToastProvider>
  );
}

describe('TransactionHistory Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders transaction list and supports category filtering and debounced search', async () => {
    const user = userEvent.setup();
    api.get.mockResolvedValue({
      success: true,
      data: {
        transactions: [
          {
            transaction_id: 1,
            txn_reference: 'TXN_TEST_1',
            flow_direction: 'SEND',
            sender_name: 'Mock Sender',
            receiver_name: 'Mock Cafe',
            receiver_upi: 'cafe@mock',
            category: 'Food',
            amount: 250,
            description: 'Lunch',
            status: 'SUCCESS',
            created_at: '2026-10-10T10:00:00.000Z'
          }
        ],
        pagination: { page: 1, totalPages: 1, total: 1 }
      }
    });

    renderHistory();

    expect(await screen.findByText('Mock Cafe')).toBeInTheDocument();
    expect(screen.getByText('TXN_TEST_1')).toBeInTheDocument();

    // Filter by category
    const selects = screen.getAllByRole('combobox');
    await user.selectOptions(selects[0], 'Food');

    await waitFor(() => {
      expect(api.get).toHaveBeenLastCalledWith(
        expect.stringContaining('category=Food'),
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      );
    });

    // Debounced keyword search
    const searchInput = screen.getByPlaceholderText(/search by note/i);
    await user.type(searchInput, 'Lunch');

    await waitFor(() => {
      expect(api.get).toHaveBeenLastCalledWith(
        expect.stringContaining('search=Lunch'),
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      );
    });
  });

  it('renders empty state when no transactions exist', async () => {
    api.get.mockResolvedValueOnce({
      success: true,
      data: {
        transactions: [],
        pagination: { page: 1, totalPages: 1, total: 0 }
      }
    });

    renderHistory();

    expect(await screen.findByText('No transactions found')).toBeInTheDocument();
  });

  it('handles pagination controls cleanly', async () => {
    const user = userEvent.setup();
    api.get
      .mockResolvedValueOnce({
        success: true,
        data: {
          transactions: [
            {
              transaction_id: 10,
              txn_reference: 'TXN_PAGE_1',
              flow_direction: 'RECEIVE',
              sender_name: 'Mock Friend',
              sender_upi: 'friend@mock',
              receiver_name: 'Mock User',
              category: 'Other',
              amount: 400,
              status: 'SUCCESS',
              created_at: '2026-10-10T10:00:00.000Z'
            }
          ],
          pagination: { page: 1, totalPages: 2, total: 20 }
        }
      })
      .mockResolvedValueOnce({
        success: true,
        data: {
          transactions: [
            {
              transaction_id: 11,
              txn_reference: 'TXN_PAGE_2',
              flow_direction: 'SEND',
              sender_name: 'Mock User',
              receiver_name: 'Mock Merchant',
              receiver_upi: 'merchant@mock',
              category: 'Shopping',
              amount: 150,
              status: 'SUCCESS',
              created_at: '2026-10-09T10:00:00.000Z'
            }
          ],
          pagination: { page: 2, totalPages: 2, total: 20 }
        }
      });

    renderHistory();

    expect(await screen.findByText('TXN_PAGE_1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /next page/i }));

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        expect.stringContaining('page=2'),
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      );
    });
    expect(await screen.findByText('TXN_PAGE_2')).toBeInTheDocument();
  });
});
