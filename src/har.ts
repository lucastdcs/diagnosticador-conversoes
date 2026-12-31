// Lê o HAR e devolve só as compras enviadas ao GA4. Não julga nada.

type Entrada = { request: { url: string; postData?: { text?: string } } };
export type Har = { log: { entries: Entrada[] } };

export type Compra = {
  id: string | null;
  moeda: string | null;
  // Na URL tudo é texto. Quem revela o tipo original é o prefixo do parâmetro,
  // por isso os dois ficam separados.
  valorNumero: string | null; // epn.value
  valorTexto: string | null; // ep.value
  gcs: string | null; // consentimento
};

export type Resumo = {
  requisicoes: number;
  hitsGa4: number;
  // Eventos agrupados vão no corpo (postData), que extrairCompras ainda não lê.
  comprasNoCorpo: boolean;
};

function hitsDoGa4(har: Har) {
  return har.log.entries.flatMap((entrada) => {
    const endereco = entrada?.request?.url;
    if (!URL.canParse(endereco)) return [];
    const url = new URL(endereco);
    if (url.pathname !== '/g/collect') return [];
    return [{ parametros: url.searchParams, corpo: entrada.request.postData?.text ?? '' }];
  });
}

export function resumir(har: Har): Resumo {
  const hits = hitsDoGa4(har);
  return {
    requisicoes: har.log.entries.length,
    hitsGa4: hits.length,
    comprasNoCorpo: hits.some((hit) => /(^|[&\r\n])en=purchase(&|\s|$)/.test(hit.corpo)),
  };
}

export function extrairCompras(har: Har): Compra[] {
  return hitsDoGa4(har)
    .filter(({ parametros }) => parametros.get('en') === 'purchase')
    .map(({ parametros }) => ({
      id: parametros.get('ep.transaction_id'),
      moeda: parametros.get('cu'),
      valorNumero: parametros.get('epn.value'),
      valorTexto: parametros.get('ep.value'),
      gcs: parametros.get('gcs'),
    }));
}
