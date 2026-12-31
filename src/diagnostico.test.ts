import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extrairCompras } from './har.ts';
import { diagnosticar } from './regras.ts';

const GA4 = 'https://www.google-analytics.com/g/collect';
const compra = (id?: string) =>
  `${GA4}?en=purchase&cu=BRL&epn.value=149.9` + (id ? `&ep.transaction_id=${id}` : '');

// Monta um HAR mínimo com as URLs e devolve os erros
function errosDe(...urls: string[]) {
  const har = { log: { entries: urls.map((url) => ({ request: { url } })) } };
  return diagnosticar(extrairCompras(har));
}

test('lê só a compra, com seus dados', () => {
  const urls = ['https://loja.test/', `${GA4}?en=page_view`, compra('T-1')];
  const har = { log: { entries: urls.map((url) => ({ request: { url } })) } };
  assert.deepEqual(extrairCompras(har), [
    { id: 'T-1', moeda: 'BRL', valorNumero: '149.9', valorTexto: null },
  ]);
});

test('HAR vazio não tem compras', () => {
  assert.deepEqual(extrairCompras({ log: { entries: [] } }), []);
});

test('compra correta não gera erro', () => {
  assert.deepEqual(errosDe(compra('T-1')), []);
});

test('compras diferentes não geram erro', () => {
  assert.deepEqual(errosDe(compra('T-1'), compra('T-2')), []);
});

test('ID repetido é compra duplicada', () => {
  assert.deepEqual(errosDe(compra('T-1'), compra('T-1')), ['compra duplicada, ID T-1']);
});

test('duas compras sem ID são falta de ID, não duplicidade', () => {
  assert.deepEqual(errosDe(compra(), compra()), [
    'compra sem transaction_id',
    'compra sem transaction_id',
  ]);
});
