/**
 * Public entry point for the renderer. Re-exports the mount function and
 * the HostAdapter contract. Hosts (Electron / VSCode) import from here
 * to avoid coupling to internal structure.
 */
export { mount } from './entry';
export type { MountOptions } from './entry';
export type { HostAdapter, HostKind } from '@workspace/shared';
export { createAdapter } from './host';
