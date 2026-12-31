import { readFileSync } from 'node:fs';
import { extrairCompras } from './har.ts';
import { diagnosticar } from './regras.ts';

const caminho = process.argv[2];
if (!caminho) throw new Error('Uso: node src/ler-har.ts arquivo.har');

const har = JSON.parse(readFileSync(caminho, 'utf8'));
const compras = extrairCompras(har);

console.log('Requisições no arquivo:', har.log.entries.length);

if (compras.length === 0) {
  console.log('Nenhuma compra encontrada neste HAR');
} else {
  console.log('Compras encontradas:', compras.length);
  for (const compra of compras) {
    console.log('-', compra.id, compra.valorNumero ?? compra.valorTexto, compra.moeda);
  }

  const achados  = diagnosticar(compras);
  const erros = achados.filter((achado) => achado.nivel === 'erro');
  const avisos = achados.filter((achado) => achado.nivel === 'aviso')
  console.log('Erros encontrados:', erros.length);
  console.log('Avisos encontrados:', avisos.length);
  for (const achado of achados) {
    if(achado.nivel === 'erro') {
      console.log(' - ERRO: ', achado.mensagem )
    } else if (achado.nivel === 'aviso') {
      console.log(' - AVISO: ', achado.mensagem )
    }
  }
}
