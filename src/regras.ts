// Recebe as compras e devolve os erros encontrados. Não sabe o que é um HAR.

import type { Compra } from './har.ts';

export function diagnosticar(compras: Compra[]): string[] {
  const erros: string[] = [];
  const idsVistos = new Set<string>();

  for (const compra of compras) {
    // A falta de ID vem primeiro: duas compras sem ID não provam duplicidade.
    if (!compra.id) {
      erros.push('compra sem transaction_id');
    } else if (idsVistos.has(compra.id)) {
      erros.push(`compra duplicada, ID ${compra.id}`);
    } else {
      idsVistos.add(compra.id);
    }
  }

  return erros;
}
