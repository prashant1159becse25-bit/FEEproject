import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Register from '../pages/Register';
import { ToastProvider } from '../context/ToastContext';

const mockRegister = vi.fn();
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
    register: mockRegister
  })
}));

function renderRegister() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <Register />
      </ToastProvider>
    </MemoryRouter>
  );
}

describe('Register Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders registration form fields with empty password inputs and new-password autocomplete', () => {
    renderRegister();

    expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/phone number/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/custom upi id/i)).toBeInTheDocument();

    const passInput = screen.getByLabelText(/^password/i);
    const confirmInput = screen.getByLabelText(/confirm password/i);
    expect(passInput).toHaveValue('');
    expect(confirmInput).toHaveValue('');
    expect(passInput).toHaveAttribute('autocomplete', 'new-password');
    expect(confirmInput).toHaveAttribute('autocomplete', 'new-password');
  });

  it('rejects empty passwords, invalid email, short phone number, and password mismatch', async () => {
    const user = userEvent.setup();
    renderRegister();

    await user.click(screen.getByRole('button', { name: /register & start demo/i }));
    expect(screen.getByText('Password is required.')).toBeInTheDocument();
    expect(screen.getByText('Please confirm your password.')).toBeInTheDocument();
    expect(mockRegister).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/full name/i), 'Test Student');
    await user.type(screen.getByLabelText(/email address/i), 'invalid-email');
    await user.type(screen.getByLabelText(/phone number/i), '98765');

    const passInput = screen.getByLabelText(/^password/i);
    const confirmInput = screen.getByLabelText(/confirm password/i);
    await user.type(passInput, 'Secret123');
    await user.type(confirmInput, 'Different123');

    await user.click(screen.getByRole('button', { name: /register & start demo/i }));

    expect(screen.getByText('Please enter a valid email address.')).toBeInTheDocument();
    expect(screen.getByText('Phone number must be exactly 10 digits.')).toBeInTheDocument();
    expect(screen.getByText('Passwords do not match.')).toBeInTheDocument();
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('submits valid form data and navigates on success', async () => {
    const user = userEvent.setup();
    mockRegister.mockResolvedValueOnce({ user_id: 55, name: 'Test Student' });
    renderRegister();

    await user.type(screen.getByLabelText(/full name/i), 'Test Student');
    await user.type(screen.getByLabelText(/email address/i), 'student@example.com');
    await user.type(screen.getByLabelText(/phone number/i), '9876500001');
    await user.type(screen.getByLabelText(/custom upi id/i), 'student@mock');

    const passInput = screen.getByLabelText(/^password/i);
    const confirmInput = screen.getByLabelText(/confirm password/i);
    await user.type(passInput, 'Pass1234');
    await user.type(confirmInput, 'Pass1234');

    await user.click(screen.getByRole('button', { name: /register & start demo/i }));

    await waitFor(() => {
      expect(mockRegister).toHaveBeenCalledWith({
        name: 'Test Student',
        email: 'student@example.com',
        phone: '9876500001',
        upi_id: 'student@mock',
        password: 'Pass1234'
      });
      expect(mockNavigate).toHaveBeenCalledWith('/');
    });
  });
});
