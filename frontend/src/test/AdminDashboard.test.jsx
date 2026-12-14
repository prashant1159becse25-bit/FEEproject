import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AdminDashboard from '../pages/AdminDashboard';
import api from '../services/api';

vi.mock('../services/api', () => ({
  default: {
    get: vi.fn()
  }
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { user_id: 6, name: 'Admin User', upi_id: 'admin@smartpay', role: 'admin' }
  })
}));

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }) => <div>{children}</div>,
  BarChart: ({ children }) => <div>{children}</div>,
  Bar: () => <div />,
  XAxis: () => <div />,
  YAxis: () => <div />,
  CartesianGrid: () => <div />,
  Tooltip: () => <div />
}));

describe('AdminDashboard Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders masked account numbers returned from admin users endpoint', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/admin/statistics') {
        return Promise.resolve({
          success: true,
          data: {
            total_users: 1,
            total_transactions: 2,
            successful_transactions: 2,
            failed_transactions: 0,
            total_volume_transferred: 500,
            success_rate: '100.0',
            categories: []
          }
        });
      }
      if (url === '/admin/users') {
        return Promise.resolve({
          success: true,
          data: [
            {
              user_id: 1,
              name: 'Prince Sharma',
              email: 'prince@example.com',
              phone: '9876543210',
              upi_id: 'prince@smartpay',
              role: 'user',
              bank_name: 'HDFC Bank',
              account_number: '•••• •••• 5678',
              masked_account_number: '•••• •••• 5678',
              balance: 25000,
              sent_txns: 2,
              received_txns: 1
            }
          ]
        });
      }
      return Promise.resolve({ success: true, data: {} });
    });

    render(
      <MemoryRouter>
        <AdminDashboard />
      </MemoryRouter>
    );

    expect(await screen.findByText('•••• •••• 5678')).toBeInTheDocument();
    expect(screen.getByText('Prince Sharma')).toBeInTheDocument();
  });
});
