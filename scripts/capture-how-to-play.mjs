// Capture the actual UI with fixed example data; never read or change player records.
// Start npm run dev, then run node scripts/capture-how-to-play.mjs.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1 });
  const grid = [
    ['Empty','Empty','Empty','Empty','Keep'],
    ['Empty','Wall','Empty','Wall','Empty'],
    ['Spawn','Empty','Empty','Empty','Empty'],
    ['Empty','Wall','SpikeTrap','Empty','Spawn'],
    ['Empty','Empty','SpikeTrap','Wall','Empty']
  ];
  await page.route('**/api/**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, data: {
    dateSeed: '2026-12-06', dailyNumber: 340, buildBudget: 24,
    fortress: { id: 'example', author: 'Training fortress', grid, raids: 0, wins: 0 },
    ownFortress: null, playerId: null, streak: { playerId: '', current: 0, best: 0 }, completedWaves: [], canComment: false, local: true
  } }) }));
  await page.goto('http://127.0.0.1:5173');
  await page.getByRole('button', { name: 'SIMULATE', exact: true }).waitFor();
  await page.waitForFunction(() => !document.querySelector('.action-buttons button')?.disabled);
  const assets = fileURLToPath(new URL('../src/client/assets/', import.meta.url));
  await page.locator('.build-bar').screenshot({ path: `${assets}how-to-build.png` });
  await page.evaluate(() => {
    const markers = [
      ['.mode-switch', '1'], ['.iso-board', '2'], ['.build-items', '3'],
      ['.action-buttons', '4'], ['.utility-controls', '5'], ['.game-footer', '6']
    ];
    for (const [selector, number] of markers) {
      const target = document.querySelector(selector) ?? (number === '2' ? document.querySelector('.battlefield svg') : null);
      if (!target) throw new Error(`Missing screenshot target: ${selector}`);
      const rect = target.getBoundingClientRect();
      const badge = document.createElement('div');
      badge.textContent = number;
      Object.assign(badge.style, { position: 'fixed', left: `${rect.x + 2}px`, top: `${rect.y + 2}px`, width: '26px', height: '26px', borderRadius: '50%', background: '#f4ce71', color: '#111d23', border: '2px solid #fff5cf', display: 'grid', placeItems: 'center', font: 'bold 16px Arial', zIndex: '999', boxShadow: '0 2px 6px #000' });
      document.body.append(badge);
    }
  });
  await page.locator('.game-panel').screenshot({ path: `${assets}how-to-play.png` });
} finally {
  await browser.close();
}
