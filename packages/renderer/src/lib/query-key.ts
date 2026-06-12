/**
 * Type-safe key extraction for the host adapter query keys.
 */
import type { HostAdapter, InvokeChannel, InvokePayload } from '@workspace/shared';

export type QueryKey<C extends InvokeChannel> = readonly [C, InvokePayload<C>];

export function queryKey<C extends InvokeChannel>(channel: C, payload: InvokePayload<C>): QueryKey<C> {
  return [channel, payload] as const;
}

/**
 * Helper to invalidate all queries related to a specific repo.
 */
export function invalidateRepo(qc: { invalidateQueries: (q: { queryKey: readonly unknown[] }) => Promise<void> }, _host: HostAdapter, repoId: string) {
  void qc.invalidateQueries({ queryKey: ['repo', repoId] });
}
