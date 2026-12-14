import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ScratchCardModal from '../components/ScratchCardModal';
import { ToastProvider } from '../context/ToastContext';
import api from '../services/api';

vi.mock('../services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn()
  }
}));

vi.mock('canvas-confetti', () => ({
  default: vi.fn()
}));

vi.mock('../utils/audioChimes', () => ({
  playCashbackChime: vi.fn()
}));

describe('ScratchCardModal Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('displays the ₹1–₹5 simulated reward range when empty', async () => {
    api.get.mockResolvedValueOnce({
      success: true,
      data: {
        total_cashback: 0,
        unscratched_count: 0,
        rewards: []
      }
    });

    render(
      <ToastProvider>
        <ScratchCardModal isOpen={true} onClose={vi.fn()} />
      </ToastProvider>
    );

    expect(await screen.findByText(/No Scratch Cards Yet/i)).toBeInTheDocument();
    expect(screen.getByText(/win simulated cashback up to ₹5 \(₹1, ₹2, ₹3, or ₹5\)/i)).toBeInTheDocument();
  });

  it('reveals and claims an unscratched reward up to ₹5', async () => {
    const onRewardClaimed = vi.fn();
    api.get.mockResolvedValueOnce({
      success: true,
      data: {
        total_cashback: 5,
        unscratched_count: 1,
        rewards: [
          {
            reward_id: 101,
            title: 'Simulated SmartPay Cashback Reward',
            amount: 3,
            is_scratched: false
          }
        ]
      }
    });

    api.post.mockResolvedValueOnce({
      success: true,
      data: {
        reward_id: 101,
        amount: 3,
        new_balance: 25003
      }
    });

    const user = userEvent.setup();
    render(
      <ToastProvider>
        <ScratchCardModal isOpen={true} onClose={vi.fn()} onRewardClaimed={onRewardClaimed} />
      </ToastProvider>
    );

    expect(await screen.findByText(/Simulated Reward \(₹1–₹5\)/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Reveal Instantly/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledTimes(1);
      expect(api.post).toHaveBeenCalledWith('/rewards/101/scratch');
    });

    expect(await screen.findByText(/Reward Claimed Successfully!/i)).toBeInTheDocument();
    expect(onRewardClaimed).toHaveBeenCalledWith({
      reward_id: 101,
      amount: 3,
      new_balance: 25003
    });
  });
});
