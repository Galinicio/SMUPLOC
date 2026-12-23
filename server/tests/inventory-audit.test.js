import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('inventario QR possui importacao Excel/CSV, leitura por camera e comparacao local', async () => {
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const js = await readFile(new URL('../../js/inventory-audit.js', import.meta.url), 'utf8');
  assert.match(html, /data-view="inventario"/);
  assert.match(html, /inventory-file/);
  assert.match(html, /inventory-video/);
  assert.match(js, /cdn\.sheetjs\.com/);
  assert.match(js, /BarcodeDetector/);
  assert.match(js, /jsQR/);
  assert.match(js, /lastSeenAt/);
  assert.match(js, /fora_da_planilha/);
  assert.match(js, /nao_lido/);
  assert.match(js, /URL\.createObjectURL/);
  assert.match(js, /getUserMedia/);
});
