import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// Mock browser APIs unavailable or noisy in jsdom
vi.mock('canvas-confetti', () => ({
  default: vi.fn()
}));

if (typeof window !== 'undefined') {
  window.scrollTo = vi.fn();
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});
