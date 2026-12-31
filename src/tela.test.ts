import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { abrirHar, ErroDeArquivo } from './abrir-har.ts';
import { extrairCompras, resumir } from './har.ts';
import { diagnosticar } from './regras.ts';
import { montarRelatorio } from './tela.ts';

const GA4 = 'https://www.google-analytics.com/g/collect';
const COMPRA = `${GA4}?en=purchase&cu=BRL&epn.value=149.9&ep.transaction_id=T-1&gcs=G111`;

function telaDe(requisicoes: { url: string; postData?: { text: string } }[], bits = 1) {
  const har = { log: { entries: requisicoes.map((request) => ({ request })) } };
  const compras = extrairCompras(har);
  return montarRelatorio(
    { arquivo: 'teste.har', resumo: resumir(har), compras, achados: diagnosticar(compras) },
    bits,
  );
}

test('compra correta termina sem problemas', () => {
  const tela = telaDe([{ url: COMPRA }]);
  assert.match(tela, /1 requisição · 1 hit do GA4 · 1 compra\n/);
  assert.match(tela, /Nenhum problema encontrado/);
});

test('o erro aparece na compra que o causou', () => {
  const tela = telaDe([{ url: COMPRA }, { url: COMPRA }]);
  assert.match(tela, /Compra 1  nenhum problema/);
  assert.match(tela, /Compra 2  1 erro/);
  assert.match(tela, /Resultado: 1 erro\n/);
});

test('sem compra, a dica depende de haver hits do GA4', () => {
  assert.match(telaDe([{ url: `${GA4}?en=page_view` }]), /recebeu outros eventos/);
  assert.match(telaDe([{ url: 'https://loja.test/' }]), /nenhum hit do GA4/);
});

test('compra no corpo não é tratada como ausência de compra', () => {
  const tela = telaDe([{ url: GA4, postData: { text: 'en=scroll\r\nen=purchase&cu=BRL' } }]);
  assert.match(tela, /Análise incompleta/);
  assert.doesNotMatch(tela, /Nenhuma compra encontrada/);
});

test('sem suporte a cor, não há códigos de cor', () => {
  assert.doesNotMatch(telaDe([{ url: COMPRA }]), /\x1b/);
  assert.match(telaDe([{ url: COMPRA }], 24), /\x1b\[/);
});

test('o HAR não consegue enviar comandos ao terminal', () => {
  assert.doesNotMatch(telaDe([{ url: COMPRA.replace('T-1', '%1b[2J') }]), /\x1b/);
});

test('URL inválida no HAR é ignorada', () => {
  assert.match(telaDe([{ url: 'nada' }, { url: COMPRA }]), /2 requisições · 1 hit do GA4 · 1 compra\n/);
});

test('arquivo com problema vira mensagem clara', () => {
  const pasta = mkdtempSync(join(tmpdir(), 'har-'));
  const criar = (nome: string, conteudo: string) => {
    writeFileSync(join(pasta, nome), conteudo);
    return join(pasta, nome);
  };
  const falha = (texto: RegExp) => (erro: unknown) => erro instanceof ErroDeArquivo && texto.test(erro.message);
  try {
    assert.throws(() => abrirHar(undefined), falha(/Faltou dizer/));
    assert.throws(() => abrirHar(join(pasta, 'nao-existe.har')), falha(/Não encontrei/));
    assert.throws(() => abrirHar(pasta), falha(/é uma pasta/));
    assert.throws(() => abrirHar(criar('a.har', '{ "log"')), falha(/não é um JSON válido/));
    assert.throws(() => abrirHar(criar('b.har', '{}')), falha(/não parece um HAR/));
  } finally {
    rmSync(pasta, { recursive: true });
  }
});
