import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App', () => {
  it('toont de titel, de vier panelen en de bronvermelding', () => {
    const html = renderToString(<App />);
    expect(html).toContain('OSRS DPS-calculator');
    for (const title of ['Monster', 'Speler', 'Uitrusting', 'Uitkomst']) {
      expect(html).toContain(`>${title}</h2>`);
    }
    expect(html).toContain('CC BY-NC-SA 3.0');
  });
});
