import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('tela de estoque oferece importacao, leitura QR e comparacao separada da auditoria de sensores', async () => {
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const js = await readFile(new URL('../../js/stock-control.js', import.meta.url), 'utf8');
  assert.match(html, /data-view="estoque"/);
  assert.match(html, /id="view-estoque"/);
  assert.match(html, /id="stock-file"[^>]*accept="\.xlsx,\.xls,\.csv/);
  assert.match(html, /id="stock-column"/);
  assert.match(html, /id="stock-video"/);
  assert.match(html, /id="stock-history"/);
  assert.match(js, /BarcodeDetector/);
  assert.match(js, /jsQR/);
  assert.match(js, /Ver conteúdo completo do QR/);
  assert.match(js, /nao_lido/);
  assert.match(js, /fora_da_planilha/);
  assert.match(js, /smuploc-conferencia-estoque\.csv/);
  assert.match(html, /autenticação institucional/);
  assert.match(html, /não documenta busca direta por QR Code/);
});
