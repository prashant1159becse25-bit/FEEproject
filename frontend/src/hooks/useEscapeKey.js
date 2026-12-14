import { useEffect } from 'react';

/**
 * Invokes `onEscape` when the Escape key is pressed while `isActive` is true.
 */
export default function useEscapeKey(isActive, onEscape) {
  useEffect(() => {
    if (!isActive || typeof onEscape !== 'function') return;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onEscape();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isActive, onEscape]);
}
