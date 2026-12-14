import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Profile from '../pages/Profile';
import { ToastProvider } from '../context/ToastContext';
import api from '../services/api';

const mockRefreshUser = vi.fn();

vi.mock('../services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn()
  }
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: {
      user_id: 1,
      name: 'Mock User',
      email: 'mock@example.com',
      phone: '9876543210',
      upi_id: 'mock@smartpay',
      role: 'user',
      account: {
        account_id: 1,
        bank_name: 'HDFC Bank',
        account_number: '•••• •••• 5678',
        ifsc_code: 'HDFC0000240',
        balance: 25000
      }
    },
    logout: vi.fn(),
    refreshUser: mockRefreshUser,
    quickSwitch: vi.fn(),
    demoUsers: [
      { name: 'Mock User', upi: 'mock@smartpay', role: 'user', desc: 'Primary' }
    ]
  })
}));

describe('Profile & Add Bank Management', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('masks bank account numbers and validates Add Bank form inputs', async () => {
    const user = userEvent.setup();
    api.get.mockResolvedValue({
      success: true,
      data: [
        {
          account_id: 1,
          bank_name: 'HDFC Bank',
          account_holder_name: 'Mock User',
          masked_account_number: '••••••••••5678',
          ifsc_code: 'HDFC0000240',
          balance: 25000,
          is_primary: true
        }
      ]
    });
    api.post.mockResolvedValueOnce({
      success: true,
      data: { account_id: 2, bank_name: 'ICICI Bank' }
    });

    render(
      <MemoryRouter>
        <ToastProvider>
          <Profile />
        </ToastProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('•••• •••• 5678')).toBeInTheDocument();
    expect(screen.queryByText('50100412345678')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /add bank/i }));

    // Reject invalid short account number and bad IFSC
    await user.type(screen.getByLabelText(/simulated account number/i), '1234');
    await user.type(screen.getByLabelText(/ifsc code/i), 'BAD');
    await user.click(screen.getByRole('button', { name: /link simulated bank/i }));

    expect(screen.getByText(/9 to 18 digit/i)).toBeInTheDocument();
    expect(screen.getByText(/valid 11-character ifsc/i)).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();

    // Valid bank submission
    await user.clear(screen.getByLabelText(/simulated account number/i));
    await user.type(screen.getByLabelText(/simulated account number/i), '00040156789012');
    await user.clear(screen.getByLabelText(/ifsc code/i));
    await user.type(screen.getByLabelText(/ifsc code/i), 'ICIC0000004');
    await user.click(screen.getByRole('button', { name: /link simulated bank/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/accounts', {
        bank_name: 'HDFC Bank',
        account_holder_name: 'Mock User',
        account_number: '00040156789012',
        ifsc_code: 'ICIC0000004',
        is_primary: false
      });
    });
  });
});
