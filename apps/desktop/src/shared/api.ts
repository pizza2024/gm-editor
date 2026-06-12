/**
 * Type declaration for the `window.gm` API exposed by preload.
 * Imported by the renderer for type safety.
 */
import type { GmApi } from '../preload';

type GmWindow = Window & { gm: GmApi };

export type { GmWindow };

