import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App', () => {
  it('toont de titel, een laadmelding en de bronvermelding', () => {
    const html = renderToString(<App />);
    expect(html).toContain('OSRS DPS-calculator');
    expect(html).toContain('Gegevens laden…');
    expect(html).toContain('CC BY-NC-SA 3.0');
  });
});
