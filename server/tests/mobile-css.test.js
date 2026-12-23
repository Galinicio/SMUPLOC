import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('CSS do reboot adapta navegacao, ordens e mapa a telas pequenas sem overflow horizontal', async () => {
  const css = await readFile(new URL('../../css/reboot.css', import.meta.url), 'utf8');
  assert.match(css, /@media\s*\(max-width:\s*620px\)/);
  assert.match(css, /\.mobile-nav\s*\{/);
  assert.match(css, /grid-template-columns:\s*repeat\(7,\s*1fr\)/);
  assert.match(css, /\.task-form\s*\{\s*grid-template-columns:\s*1fr/);
  assert.match(css, /\.environment-grid\s*\{\s*grid-template-columns:\s*1fr/);
  assert.match(css, /\.floor-map\.large\s*\{\s*min-height:/);
});


test('editor de planta possui controles responsivos para celular', async () => {
  const css = await readFile(new URL('../../css/reboot.css', import.meta.url), 'utf8');
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  assert.match(css, /\.map-editor-toolbar/);
  assert.match(css, /@media \(max-width: 620px\)/);
  assert.match(html, /id="map-environment-select"/);
  assert.match(html, /id="map-equipment-select"/);
});
