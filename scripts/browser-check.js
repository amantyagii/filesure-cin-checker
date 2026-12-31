import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

// Optional real-browser smoke test. Production and npm test need no dependencies.
let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)('playwright'));
} catch {
  console.error('Install the optional test tool first: npm install --no-save --package-lock=false playwright');
  process.exit(1);
}

const server = spawn(process.execPath, [fileURLToPath(new URL('./serve.js', import.meta.url))], {
  env: { ...process.env, PORT: '0' },
  stdio: ['ignore', 'pipe', 'inherit']
});
let browser;
try {
  const origin = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Development server did not start.')), 10000);
    let buffer = '';
    server.stdout.on('data', chunk => {
      buffer += chunk.toString();
      const match = buffer.match(/http:\/\/localhost:(\d+)/);
      if (match) {
        clearTimeout(timeout);
        resolve('http://127.0.0.1:' + match[1]);
      }
    });
    server.once('error', error => { clearTimeout(timeout); reject(error); });
    server.once('exit', code => { clearTimeout(timeout); reject(new Error('Server exited: ' + code)); });
  });

  browser = await chromium.launch(process.env.PLAYWRIGHT_CHROME === '1' ? { channel: 'chrome' } : {});
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(origin);
  const focused = async () => page.evaluate(() => document.activeElement.id || document.activeElement.className);
  const count = async id => Number(await page.locator('#' + id).textContent());

  await page.keyboard.press('Tab');
  assert.equal(await focused(), 'skip-link', 'Skip link must be first in tab order.');
  await page.keyboard.press('Enter');
  assert.equal(await focused(), 'checker-form', 'Skip link must focus input form.');
  await page.keyboard.press('Tab');
  assert.equal(await focused(), 'load-sample');
  await page.keyboard.press('Enter');
  assert.equal(await focused(), 'results-heading');
  assert.deepEqual(await Promise.all(['count-total','count-valid','count-review','count-invalid'].map(count)), [6,3,1,2]);

  const invalid = page.getByRole('button', { name: 'Invalid', exact: true });
  await invalid.focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('.result-card').count(), 2);
  assert.equal(await invalid.getAttribute('aria-pressed'), 'true');
  assert.equal(await invalid.evaluate(el => el === document.activeElement), true);

  const input = page.locator('#identifiers');
  await input.fill('AAB-1234');
  await input.press('End');
  await input.press('Enter');
  assert.equal(await input.inputValue(), 'AAB-1234\n');
  await input.press('Control+Enter');
  assert.equal(await count('count-valid'), 1);
  assert.equal(await focused(), 'results-heading');

  const clear = page.getByRole('button', { name: 'Clear', exact: true });
  await clear.focus();
  await page.keyboard.press('Space');
  assert.equal(await focused(), 'identifiers');
  assert.equal(await input.inputValue(), '');

  await page.getByRole('button', { name: 'Check identifiers' }).click();
  assert.equal(await page.locator('#form-error').isVisible(), true);
  assert.equal(await focused(), 'identifiers');

  await page.getByRole('button', { name: 'Load sample' }).click();
  for (const width of [320, 375, 768, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true,
      'Unexpected horizontal overflow at ' + width + 'px.');
    assert.equal(await page.locator('#mca-notice').isVisible(), true);
    assert.equal(await page.locator('.result-card').count(), 6);
    console.log('Viewport ' + width + 'px passed.');
  }
  await page.setViewportSize({ width: 320, height: 700 });
  await input.fill('X'.repeat(180));
  await page.getByRole('button', { name: 'Check identifiers' }).click();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true,
    'Malformed long input should wrap at 320px.');
  assert.deepEqual(errors, []);
  console.log('Keyboard, mobile viewport, sample, filter, clear, error focus and long-input checks passed.');
} finally {
  if (browser) await browser.close();
  server.kill();
}
