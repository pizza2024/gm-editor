/**
 * Renderer entry point. Uses the shared @gm-editor/renderer package
 * with the electron host adapter (auto-detected via `window.gm`).
 */
import '@gm-editor/renderer/styles';
import { mount, createAdapter } from '@gm-editor/renderer';
import './types.d';

const adapter = createAdapter();
mount({ adapter });
