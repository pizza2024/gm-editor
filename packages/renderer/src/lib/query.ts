/**
 * Query helpers for the renderer. Routes host.invoke calls through
 * react-query. The query key is `[channel, payload]` so two queries
 * with the same arguments share a cache entry.
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { UseQueryOptions } from '@tanstack/react-query';
import type { InvokeChannel, InvokePayload, InvokeResult } from '@workspace/shared';
import { useHost } from '../host/HostProvider';

type Result = unknown;

/**
 * Wrap the host adapter's invoke method to typecheck the channel and
 * payload as a single tuple. This works around TypeScript's lack of
 * partial inference for `keyof X` constraints.
 */
async function invokeTyped<C extends InvokeChannel>(
  host: ReturnType<typeof useHost>,
  channel: C,
  payload: InvokePayload<C>,
): Promise<InvokeResult<C>> {
  return host.invoke(channel, payload);
}

export function useGitQuery<TData = Result>(
  channel: InvokeChannel,
  payload: unknown,
  options?: Omit<UseQueryOptions<TData>, 'queryKey' | 'queryFn'>,
) {
  const host = useHost();
  return useQuery<TData>({
    queryKey: [channel, payload] as const,
    queryFn: () => invokeTyped(host, channel as never, payload as never) as Promise<TData>,
    ...options,
  });
}

export function useGitMutation<TData = Result>(
  channel: InvokeChannel,
) {
  const host = useHost();
  return useMutation<TData, Error, unknown>({
    mutationFn: (payload: unknown) =>
      invokeTyped(host, channel as never, payload as never) as Promise<TData>,
  });
}

export function useInvalidate() {
  const qc = useQueryClient();
  return (channel: InvokeChannel) => {
    void qc.invalidateQueries({ queryKey: [channel] });
  };
}
