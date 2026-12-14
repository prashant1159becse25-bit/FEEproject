import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import SendMoney from '../pages/SendMoney';
import api from '../services/api';

const mockRefreshUser = vi.fn();

vi.mock('../services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn()
  }
}));

vi.mock('../utils/audioChimes', () => ({
  playSuccessChime: vi.fn(),
  playErrorChime: vi.fn(),
  playCashbackChime: vi.fn()
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: {
      user_id: 1,
      name: 'Mock Sender',
      email: 'sender@example.com',
      account: { bank_name: 'Mock Federal Bank', balance: 5000 }
    },
    refreshUser: mockRefreshUser,
    demoUsers: [
      { name: 'Mock Receiver', email: 'receiver@example.com', upi: 'receiver@mock', role: 'user', desc: 'Peer' }
    ]
  })
}));

describe('SendMoney Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders recipient search step and debounces contact lookup', async () => {
    const user = userEvent.setup();
    api.get.mockResolvedValueOnce({
      success: true,
      data: [{ user_id: 2, name: 'Mock Peer', upi_id: 'peer@mock' }]
    });

    render(
      <MemoryRouter>
        <SendMoney />
      </MemoryRouter>
    );

    expect(screen.getByText('Choose Recipient')).toBeInTheDocument();
    const searchInput = screen.getByPlaceholderText(/ayush@smartpay/i);

    await user.type(searchInput, 'peer');

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/contacts/search?q=peer',
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      );
    });

    expect(await screen.findByText('Mock Peer')).toBeInTheDocument();
  });

  it('rejects invalid amount and non-4-digit PIN, and submits valid mocked payment', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({
      success: true,
      data: {
        transaction_id: 99,
        txn_reference: 'TXN_MOCK_001',
        amount: 500,
        category: 'Food',
        status: 'SUCCESS',
        created_at: new Date().toISOString(),
        receiver: { name: 'Mock Receiver', upi_id: 'receiver@mock' }
      }
    });

    render(
      <MemoryRouter>
        <SendMoney />
      </MemoryRouter>
    );

    // Step 1: pick recipient
    await user.click(screen.getByText('Mock Receiver'));
    expect(screen.getByText('Enter Amount')).toBeInTheDocument();

    // Reject amount <= 0
    await user.click(screen.getByRole('button', { name: /proceed to confirm/i }));
    expect(screen.getByText(/valid amount greater than zero/i)).toBeInTheDocument();

    // Reject amount exceeding balance
    const amountInput = screen.getByPlaceholderText('0');
    await user.type(amountInput, '99999');
    await user.click(screen.getByRole('button', { name: /proceed to confirm/i }));
    expect(screen.getByText(/insufficient balance/i)).toBeInTheDocument();

    // Enter valid amount -> Step 3
    await user.clear(amountInput);
    await user.type(amountInput, '500');
    await user.click(screen.getByRole('button', { name: /proceed to confirm/i }));
    expect(screen.getByText('Authorize Payment')).toBeInTheDocument();

    // Reject short PIN
    const pinInput = screen.getByLabelText(/4-digit upi pin/i);
    await user.type(pinInput, '12');
    await user.click(screen.getByRole('button', { name: /confirm & pay/i }));
    expect(screen.getByText(/4-digit numeric upi pin/i)).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();

    // Enter valid 4-digit PIN and submit
    await user.clear(pinInput);
    await user.type(pinInput, '1234');
    await user.click(screen.getByRole('button', { name: /confirm & pay/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/transactions', {
        receiver: 'receiver@mock',
        amount: 500,
        category: 'Food',
        description: '',
        pin: '1234'
      });
    });
  });

  it('keeps user session intact on wrong UPI PIN rejection and allows PIN retry', async () => {
    const user = userEvent.setup();
    localStorage.setItem('smartpay_token', 'active-jwt-token');

    api.post
      .mockRejectedValueOnce({
        response: { status: 400 },
        message: 'Incorrect UPI PIN. Payment declined. Please enter your 4-digit UPI PIN (Demo PIN: 1234).'
      })
      .mockResolvedValueOnce({
        success: true,
        data: {
          transaction_id: 100,
          txn_reference: 'TXN_RETRY_001',
          amount: 200,
          category: 'Food',
          status: 'SUCCESS',
          created_at: new Date().toISOString(),
          receiver: { name: 'Mock Receiver', upi_id: 'receiver@mock' }
        }
      });

    render(
      <MemoryRouter>
        <SendMoney />
      </MemoryRouter>
    );

    await user.click(screen.getByText('Mock Receiver'));
    const amountInput = screen.getByPlaceholderText('0');
    await user.type(amountInput, '200');
    await user.click(screen.getByRole('button', { name: /proceed to confirm/i }));

    const pinInput = screen.getByLabelText(/4-digit upi pin/i);
    await user.type(pinInput, '9999');
    await user.click(screen.getByRole('button', { name: /confirm & pay/i }));

    expect((await screen.findAllByText(/Incorrect UPI PIN/i)).length).toBeGreaterThan(0);
    expect(localStorage.getItem('smartpay_token')).toBe('active-jwt-token');

    // Retry from failed modal back to Step 3 and submit correct PIN
    const tryAgainButtons = screen.queryAllByRole('button', { name: /try again/i });
    if (tryAgainButtons.length > 0) {
      await user.click(tryAgainButtons[0]);
    }

    await user.clear(pinInput);
    await user.type(pinInput, '1234');
    await user.click(screen.getByRole('button', { name: /confirm & pay/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledTimes(2);
      expect(api.post).toHaveBeenLastCalledWith('/transactions', {
        receiver: 'receiver@mock',
        amount: 200,
        category: 'Food',
        description: '',
        pin: '1234'
      });
    });
  });

  it('prefills recipient, amount, and note from QR scan query parameters', async () => {
    api.get.mockResolvedValueOnce({
      success: true,
      data: [{ user_id: 2, name: 'QR Peer', upi_id: 'peer@smartpay', phone: '9876543211' }]
    });

    render(
      <MemoryRouter initialEntries={['/send?receiver=peer%40smartpay&amount=350&note=QR+Coffee']}>
        <SendMoney />
      </MemoryRouter>
    );

    expect(await screen.findByText('Enter Amount')).toBeInTheDocument();
    expect(screen.getByText('QR Peer')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('0')).toHaveValue(350);
    expect(screen.getByPlaceholderText(/dinner share/i)).toHaveValue('QR Coffee');
  });
});
