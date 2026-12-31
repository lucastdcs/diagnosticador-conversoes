// Monta o que aparece no terminal. Devolve texto; não lê arquivo nem decide o que é erro.

import type { Compra, Resumo } from './har.ts';
import type { AchadoDaCompra } from './regras.ts';

type Rgb = [number, number, number];
export type Relatorio = {
  arquivo: string;
  resumo: Resumo;
  compras: Compra[];
  achados: AchadoDaCompra[];
};

// Tons inspirados no Gemini
export const AZUL: Rgb = [71, 150, 227];
export const LILAS: Rgb = [145, 119, 199];
export const ROSA: Rgb = [202, 102, 115];
export const AMBAR: Rgb = [201, 138, 43];

// Quantas cores o terminal aceita, em bits. Fora dele (ex.: saída em arquivo), sem cor.
export function profundidadeDeCor(saida: NodeJS.WriteStream): number {
  if (process.env.NO_COLOR) return 1;
  if (process.env.FORCE_COLOR) return 24;
  return saida.isTTY ? saida.getColorDepth() : 1;
}

export function criarEstilo(bits: number) {
  const ansi = (codigo: string, texto: string) => (bits > 1 ? `\x1b[${codigo}m${texto}\x1b[0m` : texto);

  const cor = ([r, g, b]: Rgb, texto: string, extra = '') => {
    if (bits >= 24) return ansi(`${extra}38;2;${r};${g};${b}`, texto);
    if (bits < 8) return texto;
    const [vr, vg, vb] = [r, g, b].map((canal) => Math.round((canal / 255) * 5));
    return ansi(`${extra}38;5;${16 + 36 * vr + 6 * vg + vb}`, texto);
  };

  const degrade = (texto: string, extra = '') => {
    const letras = [...texto];
    return letras
      .map((letra, i) => {
        const posicao = (i / Math.max(letras.length - 1, 1)) * 2;
        const [de, ate] = posicao < 1 ? [AZUL, LILAS] : [LILAS, ROSA];
        const mistura = de.map((canal, c) => Math.round(canal + (ate[c] - canal) * (posicao % 1 || +(posicao === 2))));
        return cor(mistura as Rgb, letra, extra);
      })
      .join('');
  };

  return {
    cor,
    degrade,
    forte: (texto: string) => ansi('1', texto),
    suave: (texto: string) => ansi('2', texto),
  };
}

type Estilo = ReturnType<typeof criarEstilo>;

// O HAR é um dado externo: tira caracteres de controle que mexeriam no terminal
const limpar = (texto: string) => texto.replace(/[\u0000-\u001f\u007f-\u009f]/g, '');
const contar = (n: number, singular: string, plural = `${singular}s`) => `${n} ${n === 1 ? singular : plural}`;
const maiuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

function cabecalho(e: Estilo): string[] {
  const linha = '━'.repeat(20) + '─'.repeat(12) + '╌'.repeat(6) + '·'.repeat(4);
  return ['', `  ${e.degrade('✦ Diagnosticador de conversões', '1;')}`, `  ${e.degrade(linha)}`, ''];
}

function contagem(erros: number, avisos: number): string {
  const partes: string[] = [];
  if (erros) partes.push(contar(erros, 'erro'));
  if (avisos) partes.push(contar(avisos, 'aviso'));
  return partes.join(' e ');
}

function consentimento(gcs: string | null): string {
  if (!gcs) return 'não informado';
  const estado = (digito?: string) => ({ '0': 'negado', '1': 'concedido' })[digito ?? ''] ?? 'não informado';
  return `anúncios ${estado(gcs[2])} · métricas ${estado(gcs[3])}`;
}

function blocoDaCompra(e: Estilo, compra: Compra, numero: number, achados: AchadoDaCompra[]): string[] {
  const erros = achados.filter((achado) => achado.nivel === 'erro').length;
  const tom = erros ? ROSA : achados.length ? AMBAR : AZUL;
  const situacao = contagem(erros, achados.length - erros) || 'nenhum problema';

  const valor = compra.valorNumero ?? (compra.valorTexto && `"${compra.valorTexto}" (texto)`);
  const campo = (nome: string, conteudo: string | null) =>
    `    ${e.suave(nome.padEnd(15))}${conteudo ? limpar(conteudo) : e.cor(ROSA, 'ausente')}`;

  return [
    `  ${e.cor(tom, '●')} ${e.forte(`Compra ${numero}`)}  ${e.cor(tom, situacao)}`,
    campo('ID', compra.id),
    campo('Valor', valor),
    campo('Moeda', compra.moeda),
    campo('Consentimento', consentimento(compra.gcs)),
    ...(achados.length ? [''] : []),
    ...achados.map((achado) => {
      const etiqueta = achado.nivel === 'erro' ? e.cor(ROSA, '✕ Erro ') : e.cor(AMBAR, '! Aviso');
      return `    ${etiqueta}  ${limpar(maiuscula(achado.mensagem))}`;
    }),
    '',
  ];
}

export function montarRelatorio({ arquivo, resumo, compras, achados }: Relatorio, bits = 1): string {
  const e = criarEstilo(bits);
  const erros = achados.filter((achado) => achado.nivel === 'erro').length;
  const linhas = [
    ...cabecalho(e),
    `  ${e.forte(limpar(arquivo))}`,
    `  ${e.suave(
      [
        contar(resumo.requisicoes, 'requisição', 'requisições'),
        contar(resumo.hitsGa4, 'hit do GA4', 'hits do GA4'),
        contar(compras.length, 'compra'),
      ].join(' · '),
    )}`,
    '',
  ];

  compras.forEach((compra, i) => {
    linhas.push(...blocoDaCompra(e, compra, i + 1, achados.filter((achado) => achado.compra === i + 1)));
  });

  if (resumo.comprasNoCorpo) {
    linhas.push(
      `  ${e.cor(AMBAR, '! Análise incompleta')}`,
      '    Há compra no corpo de uma requisição, e este leitor ainda não a analisa.',
      '',
    );
  }

  if (compras.length > 0) {
    const resultado = contagem(erros, achados.length - erros);
    const tom = erros ? ROSA : resultado ? AMBAR : AZUL;
    linhas.push(`  ${e.cor(tom, resultado ? `Resultado: ${resultado}` : '✓ Nenhum problema encontrado pelas regras', '1;')}`, '');
  } else if (!resumo.comprasNoCorpo) {
    linhas.push(
      `  ${e.cor(AMBAR, '○ Nenhuma compra encontrada neste HAR', '1;')}`,
      '',
      `  ${e.suave('O que conferir')}`,
      ...(resumo.hitsGa4 > 0
        ? ['    · O GA4 recebeu outros eventos. A compra foi feita durante a gravação?', '    · O hit com en=purchase apareceu no Network antes de exportar?']
        : ['    · Não há nenhum hit do GA4. O Network estava sem filtro ao exportar?', '    · O ID do GTM na página está certo, e o contêiner foi publicado?']),
      '',
    );
  }

  return linhas.join('\n');
}

export function montarFalha(mensagem: string, dica: string, bits = 1): string {
  const e = criarEstilo(bits);
  return [...cabecalho(e), `  ${e.cor(ROSA, `✕ ${limpar(mensagem)}`, '1;')}`, `    ${limpar(dica)}`, ''].join('\n');
}
