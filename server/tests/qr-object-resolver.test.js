import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../../js/qr-object-resolver.js', import.meta.url), 'utf8');
const window = {};
vm.runInNewContext(source, { window, URL });
const resolver = window.SmupQrResolver;

test('interpreta os três exemplos reais de QR Code', () => {
  const cases = [
    ['T2 6EC821140000C6DE LOTE_01', '6EC821140000C6DE', 'T2', 'LOTE_01'],
    ['PAR 3800000077180D28 SW-20260323', '3800000077180D28', 'PAR', 'SW-20260323'],
    ['ELOSS1+TH210 B490450181FE8E02 40730/2025 01/03/2025', 'B490450181FE8E02', 'ELOSS1+TH210', '40730/2025 01/03/2025']
  ];
  for (const [payload, identifier, sensorType, additionalInfo] of cases) {
    const result = resolver.parseSensorQr(payload);
    assert.equal(result.status, 'sensor-identifier');
    assert.equal(result.identifier, identifier);
    assert.equal(result.sensorType, sensorType);
    assert.equal(result.additionalInfo, additionalInfo);
  }
});

test('não escolhe quando há zero ou mais de um identificador de 16 caracteres', () => {
  assert.equal(resolver.parseSensorQr('TMP LOTE_01').status, 'identifier-not-found');
  assert.equal(resolver.parseSensorQr('ABCDEF0123456789 1234567890ABCDEF').status, 'ambiguous-identifier');
});

test('continua aceitando ID_OBJ explícito e validado', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(resolver.resolveObjectId('{"ID_OBJ":123}'))),
    { status: 'explicit-id-obj', idObj: 123 });
});
