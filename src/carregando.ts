// Molécula animada enquanto algo demora. Quatro átomos se juntam, giram e se soltam.

import { AMBAR, AZUL, criarEstilo, LILAS, profundidadeDeCor, ROSA } from './tela.ts';

type Estilo = ReturnType<typeof criarEstilo>;

const ATOMOS = [AZUL, LILAS, ROSA, AMBAR];
const COLUNAS = 7;
const LINHAS = 3;
const CICLO_MS = 1800;
const QUADRO_MS = 70;

// Cada letra braille é uma grade de 2x4 pontos; estes são os bits de cada ponto
const BITS = [[0x01, 0x08], [0x02, 0x10], [0x04, 0x20], [0x40, 0x80]];

export function desenharMolecula(ms: number, e: Estilo): string[] {
  const fase = (ms % CICLO_MS) / CICLO_MS;
  const abertura = 0.8 + 3.4 * Math.sin(Math.PI * fase) ** 2; // junta, solta, junta
  const giro = 2 * Math.PI * (fase - Math.sin(2 * Math.PI * fase) / (2 * Math.PI));
  const centros = ATOMOS.map((_, i) => {
    const angulo = giro + (i * Math.PI) / 2;
    return [COLUNAS - 0.5 + abertura * Math.cos(angulo), LINHAS * 2 - 0.5 + abertura * Math.sin(angulo)];
  });

  return Array.from({ length: LINHAS }, (_, linha) =>
    Array.from({ length: COLUNAS }, (_, coluna) => {
      let bits = 0;
      const votos = ATOMOS.map(() => 0);
      BITS.forEach((par, dy) =>
        par.forEach((bit, dx) => {
          centros.forEach(([cx, cy], i) => {
            if (Math.hypot(coluna * 2 + dx - cx, linha * 4 + dy - cy) > 1.5) return;
            bits |= bit;
            votos[i]++;
          });
        }),
      );
      if (!bits) return ' ';
      return e.cor(ATOMOS[votos.indexOf(Math.max(...votos))], String.fromCharCode(0x2800 + bits));
    }).join(''),
  );
}

// Mostra a animação enquanto a tarefa roda. A tarefa pode trocar o recado com avisar().
export async function comCarregamento<T>(
  titulo: string,
  tarefa: (avisar: (recado: string) => void) => Promise<T>,
): Promise<T> {
  const saida = process.stderr; // stdout fica só com o resultado
  if (!saida.isTTY) {
    return tarefa((recado) => saida.write(`${recado}\n`));
  }

  const e = criarEstilo(profundidadeDeCor(saida));
  const inicio = Date.now();
  let recado = '';
  let desenhou = false;

  const apagar = () => {
    if (desenhou) saida.write(`\x1b[${LINHAS}A\x1b[0J`);
    desenhou = false;
  };
  const desenhar = () => {
    const ms = Date.now() - inicio;
    // Corta para a linha nunca quebrar, o que estragaria a animação
    const espaco = Math.max((saida.columns || 80) - COLUNAS - 6, 0);
    const textos = [
      e.degrade(titulo.slice(0, espaco), '1;'),
      e.suave((recado || `${Math.floor(ms / 1000)} s`).slice(0, espaco)),
      '',
    ];
    const quadro = desenharMolecula(ms, e).map((linha, i) => `  ${linha}  ${textos[i]}\n`);
    apagar();
    saida.write(quadro.join(''));
    desenhou = true;
  };
  const encerrar = () => {
    clearInterval(relogio);
    process.off('SIGINT', interromper);
    apagar();
    saida.write('\x1b[?25h'); // devolve o cursor
  };
  const interromper = () => {
    encerrar();
    process.exit(130);
  };

  saida.write('\x1b[?25l'); // esconde o cursor
  const relogio = setInterval(desenhar, QUADRO_MS);
  process.on('SIGINT', interromper);
  desenhar();
  try {
    return await tarefa((novo) => { recado = novo; });
  } finally {
    encerrar();
  }
}
