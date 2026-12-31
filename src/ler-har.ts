import { basename } from 'node:path';
import { abrirHar, ErroDeArquivo } from './abrir-har.ts';
import { extrairCompras, resumir } from './har.ts';
import { diagnosticar } from './regras.ts';
import { montarFalha, montarRelatorio, profundidadeDeCor } from './tela.ts';

const caminho = process.argv[2];

try {
  const har = abrirHar(caminho);
  const compras = extrairCompras(har);
  const relatorio = {
    arquivo: basename(caminho),
    resumo: resumir(har),
    compras,
    achados: diagnosticar(compras),
  };
  console.log(montarRelatorio(relatorio, profundidadeDeCor(process.stdout)));
} catch (erro) {
  // Só trata o que sabemos explicar. Um bug do programa continua aparecendo inteiro.
  if (!(erro instanceof ErroDeArquivo)) throw erro;
  console.error(montarFalha(erro.message, erro.dica, profundidadeDeCor(process.stderr)));
  process.exitCode = 1;
}
