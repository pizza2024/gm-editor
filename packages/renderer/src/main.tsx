import { createAdapter } from './host';
import { mount } from './entry';
import './styles/globals.css';

// Detect host: if `window.gm` is present, the preload script exposed it.
function detectAdapter() {
  if (typeof window === 'undefined') {
    throw new Error('Renderer must run in a browser context');
  }
  return createAdapter();
}

mount({ adapter: detectAdapter() });
