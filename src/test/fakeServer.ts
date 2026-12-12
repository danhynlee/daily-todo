import { emptyState } from '../domain/types';
import { applyChanges, type Changes } from '../sync/changes';
import { toRows, type Rows } from '../sync/rows';
import type { RpcClient } from '../sync/supabaseAdapter';

/** A stand-in for the database: load_state and apply_changes over rows in memory. */
export function fakeServer(initial: Rows = toRows(emptyState())) {
  const server = {
    rows: initial,
    calls: [] as string[],
    /** Makes apply_changes fail with this error. */
    fail: undefined as { code: string; message: string } | undefined,
    client: {
      rpc: (fn: string, args?: { changes: Changes }) => {
        server.calls.push(fn);
        if (fn === 'apply_changes') {
          if (server.fail) return Promise.resolve({ data: null, error: server.fail });
          server.rows = applyChanges(server.rows, args!.changes);
          return Promise.resolve({ data: null, error: null });
        }
        return Promise.resolve({ data: structuredClone(server.rows), error: null });
      },
    } as unknown as RpcClient,
  };
  return server;
}
