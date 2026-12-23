import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const resolverSource = await readFile(new URL("../../js/qr-object-resolver.js", import.meta.url), "utf8");
const context = { window: {}, URL };
vm.runInNewContext(resolverSource, context);
const resolver = context.window.SmupQrResolver;

test("QR só produz ID_OBJ quando o campo explícito contém inteiro positivo", () => {
  assert.deepEqual(JSON.parse(JSON.stringify(resolver.resolveObjectId('{"ID_OBJ":123}'))), { status: "explicit-id-obj", idObj: 123 });
  assert.deepEqual(JSON.parse(JSON.stringify(resolver.resolveObjectId('{"ID_OBJ":"456"}'))), { status: "explicit-id-obj", idObj: 456 });
  assert.equal(resolver.resolveObjectId("123").idObj, null);
  assert.equal(resolver.resolveObjectId('{"serial":"123"}').idObj, null);
  assert.equal(resolver.resolveObjectId('{"id":123}').idObj, null);
  assert.equal(resolver.resolveObjectId('{"device":{"ID_OBJ":123}}').idObj, null);
  assert.equal(resolver.resolveObjectId('{"ID_OBJ":0}').status, "invalid-id");
  assert.equal(resolver.resolveObjectId('{"ID_OBJ":"12abc"}').idObj, null);
  assert.equal(resolver.resolveObjectId('{"ID_OBJ":9007199254740992}').idObj, null);
});

test("QR de Wi-Fi não é tratado como etiqueta de equipamento", () => {
  const payload = "WIFI:T:WPA;S:smup-test;P:senha-super-secreta;;";
  assert.equal(resolver.isWifiPayload(payload), true);
  assert.match(resolver.sanitizePayload(payload), /P:\[REDACTED\]/);
  assert.doesNotMatch(resolver.sanitizePayload(payload), /senha-super-secreta/);
});

test("segredos comuns são removidos de JSON e query string antes de exibir/exportar", () => {
  const json = resolver.sanitizePayload('{"ID_OBJ":123,"password":"abc","nested":{"TOKEN":"secret"}}');
  assert.match(json, /"ID_OBJ":123/);
  assert.doesNotMatch(json, /abc|secret/);
  const url = resolver.sanitizePayload("https://example.test/item?id=12&access_token=secret");
  assert.doesNotMatch(url, /secret/);
});

test("interface inclui editor de planta e carrega módulos antes do leitor de estoque", async () => {
  const html = await readFile(new URL("../../index.html", import.meta.url), "utf8");
  assert.match(html, /id="map-plan-file"/);
  assert.match(html, /id="map-plan-canvas"/);
  assert.ok(html.indexOf('src="js/qr-object-resolver.js"') < html.indexOf('src="js/stock-control.js"'));
  assert.match(html, /js\/indoor-map-editor\.js/);
});

test("editor guarda planta local, valida imagem e informa que não altera a nuvem", async () => {
  const editor = await readFile(new URL("../../js/indoor-map-editor.js", import.meta.url), "utf8");
  assert.match(editor, /data:image.*png.*jpeg.*webp/);
  assert.match(editor, /2 \* 1024 \* 1024/);
  assert.match(editor, /persist\(\)/);
  assert.match(editor, /Nenhum comando foi enviado ao sensor/);
  assert.doesNotMatch(editor, /fetch\s*\(/);
});

test('conferência de estoque recusa QR Wi-Fi e só exibe payload sanitizado', async () => {
  const stock = await readFile(new URL('../../js/stock-control.js', import.meta.url), 'utf8');
  assert.match(stock, /isWifiPayload\(raw\)/);
  assert.match(stock, /sanitizePayload\(raw\)/);
  assert.match(stock, /Campo ID_OBJ explícito/);
  assert.match(stock, /Vínculo com objeto da nuvem não confirmado/);
});

test('restauração de backup valida formato e tamanho de imagem da planta', async () => {
  const app = await readFile(new URL('../../js/reboot-app.js', import.meta.url), 'utf8');
  assert.match(app, /validLocalPlanData/);
  assert.match(app, /value.length <= 3000000/);
  assert.match(app, /data:image\[\/\]/);
});

test('workspace local é restaurado do armazenamento ao reabrir o aplicativo', async () => {
  const app = await readFile(new URL('../../js/reboot-app.js', import.meta.url), 'utf8');
  assert.match(app, /localStorage\.getItem\(STORAGE_KEY\)/);
  assert.match(app, /JSON\.parse\(raw\)/);
  assert.match(app, /Array\.isArray\(saved\.environments\)/);
  assert.match(app, /Array\.isArray\(saved\.equipment\)/);
  assert.match(app, /Array\.isArray\(saved\.tasks\)/);
  assert.match(app, /validLocalPlanData\(environment\.planDataUrl\)/);
  assert.match(app, /const rebootApp = \{\s*state: \{ \.\.\.readLocalState\(\)/);
});

test('leitura real do estado recupera planta, equipamentos e tarefas do localStorage', async () => {
  const app = await readFile(new URL('../../js/reboot-app.js', import.meta.url), 'utf8');
  const saved = {
    environments: [{ id: 'sala-1', name: 'Sala 1', planDataUrl: 'data:image/png;base64,aGVsbG8=', planWidth: 800, planHeight: 600 }],
    equipment: [{ id: 'sensor-1', name: 'Sensor 1', environmentId: 'sala-1', positioned: true, mapX: 25, mapY: 40 }],
    tasks: [{ id: 'task-1', title: 'Inspecionar' }]
  };
  const context = {
    localStorage: { getItem: () => JSON.stringify(saved) },
    document: { addEventListener() {} },
    window: {}
  };
  vm.runInNewContext(app + '\\nglobalThis.__testState = rebootApp.state;', context);
  assert.deepEqual(JSON.parse(JSON.stringify(context.__testState.environments)), saved.environments);
  assert.deepEqual(JSON.parse(JSON.stringify(context.__testState.equipment)), saved.equipment);
  assert.deepEqual(JSON.parse(JSON.stringify(context.__testState.tasks)), saved.tasks);
});

test('estado local corrompido abre com listas vazias em vez de travar o aplicativo', async () => {
  const app = await readFile(new URL('../../js/reboot-app.js', import.meta.url), 'utf8');
  const context = {
    localStorage: { getItem: () => '{json inválido' },
    document: { addEventListener() {} },
    window: {}
  };
  vm.runInNewContext(app + '\\nglobalThis.__testState = rebootApp.state;', context);
  assert.deepEqual(JSON.parse(JSON.stringify(context.__testState.environments)), []);
  assert.deepEqual(JSON.parse(JSON.stringify(context.__testState.equipment)), []);
  assert.deepEqual(JSON.parse(JSON.stringify(context.__testState.tasks)), []);
});
