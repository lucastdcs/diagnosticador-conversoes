// Lê o HAR e devolve só as compras enviadas ao GA4. Não julga nada.

type Entrada = { request: { url: string } };
export type Har = { log: { entries: Entrada[] } };

export type Compra = {
  id: string | null;
  moeda: string | null;
  // Na URL tudo é texto. Quem revela o tipo original é o prefixo do parâmetro,
  // por isso os dois ficam separados.
  valorNumero: string | null; // epn.value
  valorTexto: string | null; // ep.value
  gcs: string | null
};

export function extrairCompras(har: Har): Compra[] {
  const compras: Compra[] = [];

  for (const entrada of har.log.entries) {
    const url = new URL(entrada.request.url);
    const parametros = url.searchParams;

    if (url.pathname !== '/g/collect') continue;
    // Limite conhecido: eventos agrupados vão no corpo (postData) e não são lidos aqui.
    if (parametros.get('en') !== 'purchase') continue;

    compras.push({
      id: parametros.get('ep.transaction_id'),
      moeda: parametros.get('cu'),
      valorNumero: parametros.get('epn.value'),
      valorTexto: parametros.get('ep.value'),
      gcs: parametros.get('gcs')
    });
  }

  return compras;
}
