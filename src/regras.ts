// Recebe as compras e devolve os achados. Não sabe o que é um HAR.

import type { Compra } from './har.ts';

export type Achado = { nivel: 'erro' | 'aviso'; mensagem: string };
export type AchadoDaCompra = Achado & { compra: number }; // posição da compra, a partir de 1

export function diagnosticar(compras: Compra[]): AchadoDaCompra[] {
  const achados: AchadoDaCompra[] = [];
  const idsVistos = new Set<string>();

  for (const [indice, compra] of compras.entries()) {
    const anotar = (nivel: Achado['nivel'], mensagem: string) =>
      achados.push({ compra: indice + 1, nivel, mensagem });

    // A falta de ID vem primeiro: duas compras sem ID não provam duplicidade.
    if (!compra.id) {
      anotar('erro', 'compra sem transaction_id');
    } else if (idsVistos.has(compra.id)) {
      anotar('erro', `compra duplicada, ID ${compra.id}`);
    } else {
      idsVistos.add(compra.id);
    }

    if (!compra.moeda) anotar('erro', 'compra sem moeda');
    if (compra.valorTexto) anotar('erro', 'valor da compra em string');
    if (compra.gcs?.[2] === '0') anotar('aviso', 'consentimento de anúncios negado');
    if (compra.gcs?.[3] === '0') anotar('aviso', 'consentimento de métricas negado');
  }

  return achados;
}
