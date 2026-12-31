import { readFileSync } from 'node:fs';

type Entrada = { request: { url: string; postData?: { text?: string } } };

const caminho = process.argv[2];
if (!caminho) throw new Error('Uso: node src/ler-har.ts arquivo.har');

const har = JSON.parse(readFileSync(caminho, 'utf8'));
const entradas: Entrada[] = har.log.entries;
console.log('Requisições no arquivo:', entradas.length);

for (const entrada of entradas) {
  const url = new URL(entrada.request.url);

  // TODO 1: pule o que não for hit do GA4 (dica: url.pathname)
  if(url.pathname != "analytics") {
    break
  } else continue

  // TODO 2: pule o que não for purchase (dica: url.searchParams.get('en'))
  if(url.searchParams.get('en') != "purchase") {
    break
  } else continue
  // TODO 3: mostre transaction_id, value e currency
   console.log(url.searchParams.get('ep.transaction_id'), url.searchParams.get('epn.value'), url.searchParams.get('ep.currency'))
}