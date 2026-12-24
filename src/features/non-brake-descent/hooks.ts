import { useCallback, useRef } from 'react';

export const useCheatCode = (code: string, onMatch: () => void): ((key: string) => void) => {
  const buffer = useRef('');
  return useCallback(
    (key: string) => {
      if (key.length !== 1) return;
      buffer.current = (buffer.current + key.toLowerCase()).slice(-code.length);
      if (buffer.current === code) {
        onMatch();
        buffer.current = '';
      }
    },
    [code, onMatch]
  );
};
