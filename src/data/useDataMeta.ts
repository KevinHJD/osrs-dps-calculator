import { useEffect, useState } from 'react';
import { loadDataMeta } from './meta';
import type { DataMeta } from './schema';

export type DataMetaState =
  | { status: 'loading' }
  | { status: 'ready'; meta: DataMeta }
  | { status: 'error'; message: string };

/** Laadt public/data/meta.json (datum en herkomst van de data). */
export function useDataMeta(): DataMetaState {
  const [state, setState] = useState<DataMetaState>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    loadDataMeta(controller.signal).then(
      (meta) => setState({ status: 'ready', meta }),
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          status: 'error',
          message: error instanceof Error ? error.message : String(error),
        });
      },
    );
    return () => controller.abort();
  }, []);

  return state;
}
