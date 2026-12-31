import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { desenharMolecula } from './carregando.ts';
import { chamarGemini, FalhaDaIA } from './gemini.ts';
import { criarEstilo } from './tela.ts';

const chaveOriginal = process.env.GEMINI_API_KEY;
beforeEach(() => { process.env.GEMINI_API_KEY = 'chave-de-teste'; });
afterEach(() => {
  if (chaveOriginal === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = chaveOriginal;
});

const sucesso = (texto = '[]') => () =>
  new Response(JSON.stringify({ steps: [{ type: 'model_output', content: [{ type: 'text', text: texto }] }] }));
const status = (codigo: number) => () => new Response('{"error":{"message":"motivo"}}', { status: codigo });

// Responde na ordem dada e registra as esperas, sem rede e sem demora
function simular(...respostas: (() => Response)[]) {
  const esperas: number[] = [];
  const avisos: string[] = [];
  const resultado = chamarGemini({}, {
    buscar: async () => respostas.shift()!(),
    esperar: async (segundos) => { esperas.push(segundos); },
    aoTentarDeNovo: (aviso) => avisos.push(aviso),
  });
  return { resultado, esperas, avisos };
}
const falha = (texto: RegExp) => (erro: unknown) => erro instanceof FalhaDaIA && texto.test(`${erro.message} ${erro.dica}`);

test('devolve o JSON escrito pela IA', async () => {
  assert.deepEqual(await simular(sucesso('[{"achado":"a"}]')).resultado, [{ achado: 'a' }]);
});

test('503 passageiro: avisa, espera e tenta de novo', async () => {
  const { resultado, esperas, avisos } = simular(status(503), status(503), sucesso());
  assert.deepEqual(await resultado, []);
  assert.deepEqual(esperas, [2, 4]);
  assert.equal(avisos[0], 'Gemini sobrecarregado. Tentativa 2 de 4 em 2 s');
});

test('503 persistente desiste com mensagem clara', async () => {
  const { resultado, esperas } = simular(status(503), status(503), status(503), status(503));
  await assert.rejects(resultado, falha(/sobrecarregado/));
  assert.deepEqual(esperas, [2, 4, 8]);
});

test('erro que não se resolve sozinho não é repetido', async () => {
  for (const [codigo, texto] of [[400, /400 motivo/], [401, /chave/], [429, /Limite/]] as const) {
    const { resultado, esperas } = simular(status(codigo));
    await assert.rejects(resultado, falha(texto));
    assert.deepEqual(esperas, []);
  }
});

test('queda de rede também é tentada de novo', async () => {
  const semRede = () => { throw new TypeError('fetch failed'); };
  assert.deepEqual(await simular(semRede, sucesso()).resultado, []);
});

test('resposta fora do formato e falta de chave são explicadas', async () => {
  await assert.rejects(simular(sucesso('não é json')).resultado, falha(/fora do formato/));
  delete process.env.GEMINI_API_KEY;
  await assert.rejects(simular().resultado, falha(/Falta a chave/));
});

test('a molécula mantém o mesmo tamanho em todos os quadros', () => {
  for (let ms = 0; ms < 1800; ms += 70) {
    const quadro = desenharMolecula(ms, criarEstilo(1));
    assert.deepEqual(quadro.map((linha) => linha.length), [7, 7, 7]);
    assert.match(quadro.join(''), /[\u2801-\u28ff]/);
  }
});
