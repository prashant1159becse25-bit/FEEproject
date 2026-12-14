import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Navbar from '../components/Navbar';
import api from '../services/api';

vi.mock('../services/api', () => ({
  default: {
    get: vi.fn()
  }
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: {
      user_id: 1,
      name: 'Prince Sharma',
      upi_id: 'prince@smartpay',
      role: 'user',
      account: { balance: 25000 }
    },
    logout: vi.fn(),
    refreshUser: vi.fn(),
    quickSwitch: vi.fn(),
    demoUsers: [{ name: 'Prince Sharma', upi: 'prince@smartpay', role: 'user' }]
  })
}));

describe('Navbar Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockResolvedValue({ success: true, data: { notifications: [], unread_count: 0 } });
  });

  it('displays Educational UPI Simulator tagline without stale AI branding', async () => {
    render(
      <MemoryRouter>
        <Navbar onToggleSidebar={vi.fn()} isSidebarOpen={false} />
      </MemoryRouter>
    );

    expect(await screen.findByText('Educational UPI Simulator')).toBeInTheDocument();
    expect(screen.queryByText(/Educational UPI & AI/i)).not.toBeInTheDocument();
  });
});
