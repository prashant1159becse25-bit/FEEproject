import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthProvider, useAuth } from '../context/AuthContext';
import api from '../services/api';

vi.mock('../services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn()
  }
}));

function AuthHarness() {
  const { user, loading, isAuthenticated, login, logout } = useAuth();
  if (loading) return <div>Loading session...</div>;

  return (
    <div>
      <div data-testid="auth-status">{isAuthenticated ? 'AUTHENTICATED' : 'GUEST'}</div>
      <div data-testid="user-name">{user?.name || 'NONE'}</div>
      <button
        type="button"
        onClick={() => login('test.user@example.com', 'TestPass123')}
      >
        Trigger Login
      </button>
      <button type="button" onClick={logout}>
        Trigger Logout
      </button>
    </div>
  );
}

describe('AuthContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('initializes as guest when no token is stored', async () => {
    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('GUEST');
    });
    expect(api.get).not.toHaveBeenCalled();
  });

  it('verifies persisted token on mount and authenticates user', async () => {
    localStorage.setItem('smartpay_token', 'mock-jwt-token');
    api.get.mockResolvedValueOnce({
      success: true,
      data: { user_id: 101, name: 'Test User', email: 'test.user@example.com' }
    });

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('AUTHENTICATED');
    });
    expect(screen.getByTestId('user-name')).toHaveTextContent('Test User');
    expect(api.get).toHaveBeenCalledTimes(1);
    expect(api.get).toHaveBeenCalledWith('/auth/me');
  });

  it('updates auth state on login without duplicate /auth/me calls and clears session on logout', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({
      success: true,
      data: { token: 'fresh-mock-token' }
    });
    api.get.mockResolvedValueOnce({
      success: true,
      data: { user_id: 202, name: 'Mock Payer', email: 'test.user@example.com' }
    });

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('GUEST');
    });

    await user.click(screen.getByRole('button', { name: 'Trigger Login' }));

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('AUTHENTICATED');
    });
    expect(screen.getByTestId('user-name')).toHaveTextContent('Mock Payer');
    expect(localStorage.getItem('smartpay_token')).toBe('fresh-mock-token');
    expect(api.get).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Trigger Logout' }));

    expect(screen.getByTestId('auth-status')).toHaveTextContent('GUEST');
    expect(screen.getByTestId('user-name')).toHaveTextContent('NONE');
    expect(localStorage.getItem('smartpay_token')).toBeNull();
  });
});
