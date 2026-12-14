import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Vault from '../pages/Vault';
import { ToastProvider } from '../context/ToastContext';
import api from '../services/api';

vi.mock('../services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn()
  }
}));

vi.mock('../utils/audioChimes', () => ({
  playSuccessChime: vi.fn(),
  playCashbackChime: vi.fn(),
  playErrorChime: vi.fn()
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    refreshUser: vi.fn()
  })
}));

function renderVault() {
  return render(
    <ToastProvider>
      <Vault />
    </ToastProvider>
  );
}

describe('SmartPay Vault Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders empty state when user has no savings goals', async () => {
    api.get.mockResolvedValueOnce({
      success: true,
      data: {
        available_balance: 10000,
        total_saved: 0,
        goals_count: 0,
        completed_count: 0,
        goals: [],
        history: []
      }
    });

    renderVault();

    expect(await screen.findByText('No Savings Goals Yet')).toBeInTheDocument();
    expect(screen.getByText('Save Today. Achieve Tomorrow.')).toBeInTheDocument();
  });

  it('renders savings goal progress and supports creating a new goal', async () => {
    const user = userEvent.setup();
    api.get.mockResolvedValue({
      success: true,
      data: {
        available_balance: 8500,
        total_saved: 1500,
        goals_count: 1,
        completed_count: 0,
        goals: [
          {
            goal_id: 1,
            goal_name: 'Buy Headphones',
            target_amount: 5000,
            saved_amount: 1500,
            remaining_amount: 3500,
            progress_percent: 30,
            target_date: null,
            status: 'ACTIVE'
          }
        ],
        history: []
      }
    });
    api.post.mockResolvedValueOnce({
      success: true,
      data: { goal_id: 2, goal_name: 'Laptop Fund' }
    });

    renderVault();

    expect(await screen.findByText('Buy Headphones')).toBeInTheDocument();
    expect(screen.getByText('30%')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /create savings goal/i }));
    await user.type(screen.getByLabelText(/goal name/i), 'Laptop Fund');
    await user.type(screen.getByLabelText(/target amount/i), '40000');
    await user.click(screen.getByRole('dialog').querySelector('button[type="submit"]'));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/vault/goals', {
        goal_name: 'Laptop Fund',
        target_amount: 40000,
        target_date: null
      });
    });
  });
});
