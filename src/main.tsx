import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Tier 1 Maps JavaScript API & Map Loading Level quota monitoring
(window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};

const origError = console.error;
const origInfo = console.info;

console.error = (...args: unknown[]) => {
  const msg = args.map((a) => String(a)).join(' ');

  // MediaPipe / TensorFlow Lite WASM routes Abseil INFO diagnostics through Emscripten printErr -> console.error.
  // Re-route informational TFLite logs to console.info so they are not surfaced as runtime errors.
  if (
    msg.includes('Created TensorFlow Lite XNNPACK delegate for CPU') ||
    msg.startsWith('INFO:') ||
    /^I\d{4}\s/.test(msg)
  ) {
    origInfo.apply(console, args);
    return;
  }

  origError.apply(console, args);
  if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
};

createRoot(document.getElementById('root')!).render(<App />);
