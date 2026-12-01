import { useEffect, useState } from 'react';
import { dataUrl } from '../data/meta';
import { questsFileSchema, type QuestsFile } from './schema';

/** Laadt public/data/quests.json (npm run sync-quests) en controleert de vorm. */
export async function loadQuests(signal?: AbortSignal): Promise<QuestsFile> {
  const response = await fetch(dataUrl('quests.json'), { signal });
  if (!response.ok)
    throw new Error(`quests.json kon niet worden geladen (HTTP ${response.status})`);
  return questsFileSchema.parse(await response.json());
}

export type QuestsState =
  | { status: 'loading' }
  | { status: 'ready'; data: QuestsFile }
  | { status: 'error'; message: string };

export function useQuests(): QuestsState {
  const [state, setState] = useState<QuestsState>({ status: 'loading' });
  useEffect(() => {
    const controller = new AbortController();
    loadQuests(controller.signal).then(
      (data) => setState({ status: 'ready', data }),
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
