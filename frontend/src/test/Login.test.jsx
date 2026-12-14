import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Login from '../pages/Login';

const mockLogin = vi.fn();
const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate
  };
});

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    login: mockLogin,
    demoUsers: [
      { name: 'Test User One', email: 'one@example.com', upi: 'one@mock', role: 'user', desc: 'Mock User' },
      { name: 'Test Admin', email: 'admin@example.com', upi: 'admin@mock', role: 'admin', desc: 'Mock Admin' }
    ]
  })
}));

describe('Login Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders login form fields and sign-in button', () => {
    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    );

    expect(screen.getByText('Sign In to Your Account')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/prince@smartpay/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText('••••••••')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
  });

  it('requires identifier and password before calling login', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    );

    const identifierInput = screen.getByPlaceholderText(/prince@smartpay/i);
    const passwordInput = screen.getByPlaceholderText('••••••••');

    await user.clear(identifierInput);
    await user.clear(passwordInput);
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('displays API error message when login fails', async () => {
    const user = userEvent.setup();
    mockLogin.mockRejectedValueOnce(new Error('Invalid credentials.'));

    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText('Invalid credentials.')).toBeInTheDocument();
    });
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('navigates to dashboard on successful login', async () => {
    const user = userEvent.setup();
    mockLogin.mockResolvedValueOnce({ user_id: 1, name: 'Mock User' });

    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    );

    const identifierInput = screen.getByPlaceholderText(/prince@smartpay/i);
    const passwordInput = screen.getByPlaceholderText('••••••••');

    await user.clear(identifierInput);
    await user.type(identifierInput, 'mock@example.com');
    await user.clear(passwordInput);
    await user.type(passwordInput, 'Secret123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith('mock@example.com', 'Secret123');
      expect(mockNavigate).toHaveBeenCalledWith('/');
    });
  });
});
