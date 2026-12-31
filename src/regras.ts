// Recebe as compras e devolve os erros encontrados. Não sabe o que é um HAR.
export type Achado = { nivel: 'erro' | 'aviso'; mensagem: string };

import type { Compra } from './har.ts';

export function diagnosticar(compras: Compra[]): Achado[] {
  const achados: Achado[] = [];
  const idsVistos = new Set<string>();

  for (const compra of compras) {
    // A falta de ID vem primeiro: duas compras sem ID não provam duplicidade.
    if (!compra.id) {
      achados.push({nivel: 'erro', mensagem:'compra sem transaction_id'});
    } else if (idsVistos.has(compra.id)) {
      achados.push({nivel: 'erro', mensagem:`compra duplicada, ID ${compra.id}`});
    } else {
      idsVistos.add(compra.id);
    }
    if (!compra.moeda) {
      achados.push({nivel: 'erro', mensagem:'compra sem moeda'});
    } 
    if (compra.valorTexto) {

      achados.push({nivel: 'erro', mensagem:'valor da compra em string'});
    } 
    if (compra.gcs?.[2] === '0') {
       achados.push({nivel: 'aviso', mensagem:'consentimento de anúncios negado'});
    }
    if (compra.gcs?.[3] === '0') {
       achados.push({nivel: 'aviso', mensagem:'consentimento de métricas negado'});
    }
  }
  return achados;
}
