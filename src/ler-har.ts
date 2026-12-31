import { readFileSync } from 'node:fs';

type Entrada = { request: { url: string; postData?: { text?: string } } };

const caminho = process.argv[2];
if (!caminho) throw new Error('Uso: node src/ler-har.ts arquivo.har');

const har = JSON.parse(readFileSync(caminho, 'utf8'));
const entradas: Entrada[] = har.log.entries;
console.log('Requisições no arquivo:', entradas.length);

for (const entrada of entradas) {
  const url = new URL(entrada.request.url);
  console.log(url.pathname)
  let pathname = url.pathname;
  let isPurchase = url.searchParams.get('en');
  let value = url.searchParams.get('epn.value') ?? url.searchParams.get('ep.value');
  let id = url.searchParams.get('ep.transaction_id');
  let currency = url.searchParams.get('cu');


  // TODO 1: pule o que não for hit do GA4 (dica: url.pathname)
  if (pathname !== "/g/collect") continue;

  // TODO 2: pule o que não for purchase (dica: url.searchParams.get('en'))
 if (isPurchase !== "purchase") continue;

  // TODO 3: mostre transaction_id, value e currency
   console.log(value, id, currency)
}