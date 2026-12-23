import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { startWebVitalsObserver } from './utils/webVitals';

startWebVitalsObserver();

createRoot(document.getElementById('root')!).render(<App />);

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // Silently ignore in restricted preview/iframe contexts
    });
  });
}
