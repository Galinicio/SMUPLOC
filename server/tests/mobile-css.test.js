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


test('pesquisa e navegação mobile respeitam a largura e os cinco atalhos visíveis', async () => {
  const css = await readFile(new URL('../../css/global-search.css', import.meta.url), 'utf8');
  const reboot = await readFile(new URL('../../css/reboot.css', import.meta.url), 'utf8');
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  assert.match(css, /\.topbar\s*\{\s*height:\s*auto/);
  assert.match(css, /grid-template-columns:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /\.global-search\s*\{[^}]*min-width:\s*0/);
  assert.match(css, /\.nav-group-label,\s*\.nav-subitem\s*>\s*span:last-child\s*\{\s*display:\s*none/);
  const mobileNav = html.match(/<nav class="mobile-nav"[\s\S]*?<\/nav>/)?.[0] || '';
  assert.equal((mobileNav.match(/<(?:button|a)\b/g) || []).length, 5);
  assert.match(reboot, /viewport-fit=cover/);
});


test('leitor mobile evita zoom automático em campos e respeita acessibilidade', async () => {
  const css = await readFile(new URL('../../css/smup-reader.css', import.meta.url), 'utf8');
  assert.match(css, /font-size:\s*16px/);
  assert.match(css, /min-height:\s*48px/);
  assert.match(css, /focus-visible/);
  assert.match(css, /prefers-reduced-motion/);
});
