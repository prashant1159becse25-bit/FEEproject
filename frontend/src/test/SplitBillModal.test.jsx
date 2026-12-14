import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SplitBillModal from '../components/SplitBillModal';
import api from '../services/api';

vi.mock('../services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn()
  }
}));

vi.mock('../utils/audioChimes', () => ({
  playSuccessChime: vi.fn(),
  playErrorChime: vi.fn()
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: {
      user_id: 1,
      name: 'Verify Alice',
      upi_id: 'verify_alice@smartpay'
    }
  })
}));

describe('SplitBillModal Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockImplementation((url) => {
      if (url === '/contacts' || url === '/contacts/search') {
        return Promise.resolve({
          success: true,
          data: [
            { user_id: 2, name: 'Verify Bob', upi_id: 'verify_bob@smartpay', phone: '9990002222' },
            { user_id: 3, name: 'Verify Charlie', upi_id: 'verify_charlie@smartpay', phone: '9990003333' }
          ]
        });
      }
      if (url === '/splits') {
        return Promise.resolve({
          success: true,
          data: [
            {
              split_id: 1,
              title: 'Uneven Tea Split',
              total_amount: 100,
              per_person_amount: 33.33,
              status: 'ACTIVE',
              creator: { user_id: 1, name: 'Verify Alice', upi_id: 'verify_alice@smartpay' },
              is_creator: false,
              my_status: { share_amount: 33.33, has_paid: false, paid_at: null },
              members_count: 3,
              paid_count: 1,
              progress_percentage: 33,
              members: [
                { member_id: 1, user_id: 1, name: 'Verify Alice', share_amount: 33.34, has_paid: true, is_creator: true },
                { member_id: 2, user_id: 2, name: 'Verify Bob', share_amount: 33.33, has_paid: false, is_creator: false },
                { member_id: 3, user_id: 3, name: 'Verify Charlie', share_amount: 33.33, has_paid: false, is_creator: false }
              ]
            }
          ]
        });
      }
      return Promise.resolve({ success: true, data: [] });
    });
  });

  it('hides zero and negative share previews and keeps create disabled for invalid amounts', async () => {
    const user = userEvent.setup();
    render(<SplitBillModal isOpen={true} onClose={vi.fn()} />);

    const amountInput = await screen.findByPlaceholderText('1200.00');
    await user.click(screen.getByText('Verify Bob'));

    await user.type(amountInput, '0');
    expect(screen.getByText(/at least ₹1\.00 to calculate participant shares/i)).toBeInTheDocument();
    expect(screen.queryByText(/₹0\.00/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /create split & send requests/i })).toBeDisabled();

    await user.clear(amountInput);
    await user.type(amountInput, '-50');
    expect(screen.getByText(/at least ₹1\.00 to calculate participant shares/i)).toBeInTheDocument();
    expect(screen.queryByText(/₹-/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /create split & send requests/i })).toBeDisabled();
  });

  it('displays reconciled rounding preview for uneven splits and exact member shares in Active Splits', async () => {
    const user = userEvent.setup();
    render(<SplitBillModal isOpen={true} onClose={vi.fn()} />);

    const amountInput = await screen.findByPlaceholderText('1200.00');
    await user.click(screen.getByText('Verify Bob'));
    await user.click(screen.getByText('Verify Charlie'));
    await user.type(amountInput, '100');

    expect(screen.getByText('₹33.34')).toBeInTheDocument();
    expect(screen.getByText('₹33.33')).toBeInTheDocument();
    expect(screen.getByText(/₹0\.01 rounding reconciled/i)).toBeInTheDocument();
    expect(screen.getByText(/You \+ 2 friends/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /create split & send requests/i })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: /active splits/i }));
    expect(await screen.findByText('₹33.34')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /pay your share \(₹33\.33\)/i })).toBeInTheDocument();
  });
});
