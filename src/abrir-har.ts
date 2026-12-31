// Abre o arquivo e garante que ele é um HAR. Problemas viram mensagens que ajudam a resolver.

import { readFileSync } from 'node:fs';
import type { Har } from './har.ts';

export class ErroDeArquivo extends Error {
  dica: string;

  constructor(mensagem: string, dica: string) {
    super(mensagem);
    this.dica = dica;
  }
}

const COMO_EXPORTAR = 'No DevTools, abra a aba Network e exporte o HAR (sanitized).';

export function abrirHar(caminho: string | undefined): Har {
  if (!caminho) {
    throw new ErroDeArquivo('Faltou dizer qual HAR analisar', 'Uso: node src/ler-har.ts arquivo.har');
  }

  let conteudo: string;
  try {
    conteudo = readFileSync(caminho, 'utf8');
  } catch (erro) {
    const codigo = (erro as NodeJS.ErrnoException).code;
    if (codigo === 'ENOENT') {
      throw new ErroDeArquivo(`Não encontrei ${caminho}`, 'Confira o nome e a pasta. Para listar os HARs: ls *.har');
    }
    if (codigo === 'EISDIR') {
      throw new ErroDeArquivo(`${caminho} é uma pasta`, 'Informe o arquivo .har que está dentro dela.');
    }
    throw new ErroDeArquivo(`Não consegui abrir ${caminho} (${codigo})`, 'Confira se você tem permissão de leitura.');
  }

  let dados: any;
  try {
    dados = JSON.parse(conteudo.replace(/^\uFEFF/, ''));
  } catch {
    throw new ErroDeArquivo(`${caminho} não é um JSON válido`, `O arquivo pode estar incompleto. ${COMO_EXPORTAR}`);
  }

  if (!Array.isArray(dados?.log?.entries)) {
    throw new ErroDeArquivo(`${caminho} não parece um HAR`, `Falta a lista log.entries. ${COMO_EXPORTAR}`);
  }
  return dados;
}
