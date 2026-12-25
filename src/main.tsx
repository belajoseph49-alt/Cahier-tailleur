import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { startAutoAppUpdater } from './utils/appUpdater.ts';
import { installGlobalUiFeedback } from './utils/soundFx.ts';

// Google Maps Platform demo key quota defense
declare global {
  interface Window {
    gm_authFailure?: () => void;
  }
}

window.gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};

const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  origConsoleError.apply(console, args);
  if (
    args.some(
      (a) =>
        typeof a === 'string' &&
        (a.includes('OverQuotaMapError') || a.includes('QuotaExceededError')),
    )
  ) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
};

startAutoAppUpdater();
installGlobalUiFeedback();

createRoot(document.getElementById('root')!).render(<App />);
