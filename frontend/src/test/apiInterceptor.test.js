import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import api from '../services/api';

describe('API Axios Response Interceptor Regression Tests', () => {
  const originalAdapter = api.defaults.adapter;
  const originalLocation = window.location;

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    localStorage.setItem('smartpay_token', 'valid-mock-jwt');
    delete window.location;
    window.location = { pathname: '/send', href: 'http://localhost:5173/send' };
  });

  afterEach(() => {
    api.defaults.adapter = originalAdapter;
    window.location = originalLocation;
  });

  it('does not clear session token or redirect on HTTP 400 wrong UPI PIN error', async () => {
    api.defaults.adapter = vi.fn().mockRejectedValueOnce({
      response: {
        status: 400,
        data: { success: false, message: 'Incorrect UPI PIN. Payment declined.' }
      },
      message: 'Request failed with status code 400'
    });

    await expect(api.post('/transactions', { amount: 100, pin: '9999' })).rejects.toMatchObject({
      message: 'Incorrect UPI PIN. Payment declined.'
    });

    expect(localStorage.getItem('smartpay_token')).toBe('valid-mock-jwt');
    expect(window.location.href).toBe('http://localhost:5173/send');
  });

  it('does not clear session token even if an error mentioning UPI PIN arrives with 401', async () => {
    api.defaults.adapter = vi.fn().mockRejectedValueOnce({
      response: {
        status: 401,
        data: { success: false, message: 'Incorrect UPI PIN. Please enter your 4-digit UPI PIN.' }
      },
      message: 'Request failed with status code 401'
    });

    await expect(api.post('/transactions', { amount: 100, pin: '9999' })).rejects.toMatchObject({
      message: 'Incorrect UPI PIN. Please enter your 4-digit UPI PIN.'
    });

    expect(localStorage.getItem('smartpay_token')).toBe('valid-mock-jwt');
    expect(window.location.href).toBe('http://localhost:5173/send');
  });

  it('clears token and redirects to /login?expired=true on genuine 401 JWT expiry', async () => {
    api.defaults.adapter = vi.fn().mockRejectedValueOnce({
      response: {
        status: 401,
        data: { success: false, message: 'Session expired. Please log in again.' }
      },
      message: 'Request failed with status code 401'
    });

    await expect(api.get('/auth/me')).rejects.toMatchObject({
      message: 'Session expired. Please log in again.'
    });

    expect(localStorage.getItem('smartpay_token')).toBeNull();
    expect(window.location.href).toBe('/login?expired=true');
  });
});
