import test from 'node:test';
import assert from 'node:assert/strict';
import { findSmupObjectsByQrIdentifier, findSmupObjectDataByQrIdentifier } from '../smup-qr-matcher.js';
import { summarizeSmupIdentifierShape } from '../smup-diagnostics.js';

test('encontra identificador exato em campo de série retornado pela SMUP', () => {
  const result = findSmupObjectsByQrIdentifier([
    { ID_OBJ: 41, NAME_OBJ: 'Sensor TMP', SERIAL_NUMBER: '6EC821140000C6DE', DESCRIPTION_OBJ: 'Temperatura' },
    { ID_OBJ: 42, NAME_OBJ: 'Outro sensor', SERIAL_NUMBER: '0000000000000001' }
  ], '6EC821140000C6DE');
  assert.equal(result.status, 'matched');
  assert.equal(result.match.objectId, 41);
  assert.deepEqual(result.match.matchedFields, ['SERIAL_NUMBER']);
});

test('não associa por trecho parcial ou semelhança', () => {
  const result = findSmupObjectsByQrIdentifier([
    { ID_OBJ: 41, SERIAL_NUMBER: 'X6EC821140000C6DEZ' }
  ], '6EC821140000C6DE');
  assert.equal(result.status, 'not-found');
});

test('recusa quando o identificador aparece em mais de um objeto', () => {
  const result = findSmupObjectsByQrIdentifier([
    { ID_OBJ: 41, SERIAL_NUMBER: '6EC821140000C6DE' },
    { ID_OBJ: 42, METADATA: { serial: '6EC821140000C6DE' } }
  ], '6EC821140000C6DE');
  assert.equal(result.status, 'ambiguous');
  assert.equal(result.matches.length, 2);
});

test('não aceita identificador fora do padrão nem objetos sem ID_OBJ', () => {
  assert.equal(findSmupObjectsByQrIdentifier([{ SERIAL_NUMBER: '6EC821140000C6DE' }], '6EC821140000C6DE').status, 'not-found');
  assert.equal(findSmupObjectsByQrIdentifier([], 'abc').status, 'invalid-request');
});

test('não declara ausência quando o limite impede examinar toda a resposta', () => {
  const hugeMetadata = {};
  for (let index = 0; index < 5100; index += 1) hugeMetadata['field' + index] = 'sem correspondência';
  const result = findSmupObjectsByQrIdentifier([
    { ID_OBJ: 41, METADATA: hugeMetadata, SERIAL_NUMBER: '6EC821140000C6DE' }
  ], '6EC821140000C6DE');
  assert.equal(result.status, 'scan-incomplete');
});

test('encontra o QR dentro dos dados de um objeto autorizado mesmo quando getObjs não contém o serial', () => {
  const result = findSmupObjectDataByQrIdentifier(41, {
    sensors: [{ description: 'Sensor de temperatura', serial: '6EC821140000C6DE', current: 4.2 }]
  }, '6EC821140000C6DE');
  assert.equal(result.status, 'matched');
  assert.equal(result.match.objectId, 41);
  assert.deepEqual(result.match.matchedFields, ['DATA_OBJ.sensors[0].serial']);
});

test('não encontra por correspondência parcial dentro dos dados do objeto', () => {
  const result = findSmupObjectDataByQrIdentifier(41, {
    sensors: [{ serial: 'X6EC821140000C6DEZ' }]
  }, '6EC821140000C6DE');
  assert.equal(result.status, 'not-found');
});

test('encontra identificador usado como chave do sensor em getObjData', () => {
  const result = findSmupObjectDataByQrIdentifier(41, {
    '6EC821140000C6DE': {
      icon: 'thermometer',
      symbol: '°C',
      description: 'Temperatura',
      current: 4.2,
      isOnline: true
    }
  }, '6EC821140000C6DE');
  assert.equal(result.status, 'matched');
  assert.equal(result.match.objectId, 41);
  assert.deepEqual(result.match.matchedFields, ['DATA_OBJ.{chave:6EC821140000C6DE}']);
});

test('encontra identificador usado como chave dentro de uma lista de objetos', () => {
  const result = findSmupObjectsByQrIdentifier([
    { ID_OBJ: 77, DATA_OBJ: { 'B490450181FE8E02': { current: 22 } } }
  ], 'B490450181FE8E02');
  assert.equal(result.status, 'matched');
  assert.equal(result.match.objectId, 77);
});


test('diagnóstico informa correspondência de chave sem revelar a chave ou os valores', () => {
  const result = summarizeSmupIdentifierShape({
    '6EC821140000C6DE': { icon: 'thermometer', current: 'valor-privado', isOnline: true },
    'B490450181FE8E02': { description: 'outro sensor', symbol: '°C' },
    sensor: { description: 'sem chave serial' }
  }, '6EC821140000C6DE');
  assert.deepEqual(result, {
    sixteenCharacterKeyCount: 2,
    identifierKeyMatch: true,
    sensorLikeObjectCount: 3,
    truncated: false
  });
  assert.equal(JSON.stringify(result).includes('6EC821140000C6DE'), false);
  assert.equal(JSON.stringify(result).includes('valor-privado'), false);
});

test('diagnóstico indica quando existem chaves de 16 caracteres mas nenhuma corresponde ao QR', () => {
  const result = summarizeSmupIdentifierShape({
    'B490450181FE8E02': { current: 12 }
  }, '6EC821140000C6DE');
  assert.equal(result.sixteenCharacterKeyCount, 1);
  assert.equal(result.identifierKeyMatch, false);
  assert.equal(result.sensorLikeObjectCount, 1);
});
