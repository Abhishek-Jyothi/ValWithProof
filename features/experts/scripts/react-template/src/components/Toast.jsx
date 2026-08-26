import { createContext, useCallback, useContext, useRef, useState } from 'react';

const Ctx = createContext(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }) {
  const [message, setMessage] = useState('');
  const timer = useRef();

  const toast = useCallback(text => {
    setMessage(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(''), 2800);
  }, []);

  return (
    <Ctx.Provider value={toast}>
      {children}
      <div className={`toast${message ? ' show' : ''}`} role="status" aria-live="polite">{message}</div>
    </Ctx.Provider>
  );
}
