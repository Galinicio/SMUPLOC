import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("reboot inicializa uma interface operacional local completa", async () => {
  const html = await readFile(new URL("../../index.html", import.meta.url), "utf8");
  const css = await readFile(new URL("../../css/reboot.css", import.meta.url), "utf8");
  const app = await readFile(new URL("../../js/reboot-app.js", import.meta.url), "utf8");

  for (const id of [
    "view-operacao",
    "view-equipamentos",
    "view-ambientes",
    "view-tarefas",
    "view-mapa",
    "equipment-grid",
    "environment-grid",
    "add-environment-button",
    "add-equipment-button",
    "equipment-export-button",
    "equipment-import-input",
    "offline-task-form",
    "offline-task-list",
    "task-environment",
    "offline-checkin-button",
    "offline-checkout-button",
    "offline-report-button",
    "offline-sync-button"
  ]) {
    assert.ok(html.includes(`id="${id}"`), `controle ausente: ${id}`);
  }

  assert.match(app, /localStorage\.setItem/);
  assert.match(app, /JSON\.stringify/);
  assert.match(app, /saveEquipment\(formData\)/);
  assert.match(app, /deleteEquipment\(id\)/);
  assert.match(app, /saveEnvironment\(formData/);
  assert.match(app, /deleteEnvironment\(id\)/);
  assert.match(app, /saveTaskEdit\(formData, task\)/);
  assert.match(app, /history\.push/);
  assert.match(app, /exportBackup\(\)/);
  assert.match(app, /importBackup\(event\)/);
  assert.match(app, /renderMetrics\(\)/);
  assert.match(app, /version: 2/);
  assert.match(app, /!\[1, 2\]\.includes\(parsed\.version\)/);
  assert.match(css, /@media\s*\(max-width:\s*620px\)/);
});

test("a inicializacao nao pre-carrega dados ficticios", async () => {
  const app = await readFile(new URL("../../js/reboot-app.js", import.meta.url), "utf8");
  assert.match(app, /environments: \[\], equipment: \[\], tasks: \[\]/);
  assert.doesNotMatch(app, /Geladeira Vacinas|Freezer Farmacia 01|Hospital Demo|DEMO_EQUIPMENT|DEMO_ENVIRONMENTS|DEMO_TASKS/);
  assert.doesNotMatch(app, /restoreDemo|smuploc-local-demo/);
});
