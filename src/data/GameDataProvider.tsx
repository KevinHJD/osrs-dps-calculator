import { useEffect, useState, type ReactNode } from 'react';
import { GameDataContext, loadGameData, type GameData } from './gameData';

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: GameData };

/** Laadt de data en toont pas daarna de kinderen; tot die tijd een laad- of foutmelding. */
export function GameDataProvider({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback: (state: 'loading' | string) => ReactNode;
}) {
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  useEffect(() => {
    const controller = new AbortController();
    loadGameData(controller.signal).then(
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
  if (state.status === 'loading') return fallback('loading');
  if (state.status === 'error') return fallback(state.message);
  return <GameDataContext.Provider value={state.data}>{children}</GameDataContext.Provider>;
}
