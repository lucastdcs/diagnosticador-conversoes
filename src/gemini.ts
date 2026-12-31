// Conversa com a API do Gemini. Tenta de novo quando a falha é passageira
// e transforma as demais em mensagens que ajudam a resolver.

const ENDERECO = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const ESPERAS = [2, 4, 8]; // segundos antes de cada nova tentativa
const PASSAGEIROS = [500, 502, 503, 504];
const LIMITE_MS = 60_000; // por tentativa

export class FalhaDaIA extends Error {
  dica: string;

  constructor(mensagem: string, dica: string) {
    super(mensagem);
    this.dica = dica;
  }
}

type Opcoes = {
  aoTentarDeNovo?: (aviso: string) => void;
  // Trocados nos testes, para não usar a rede nem esperar de verdade
  buscar?: typeof fetch;
  esperar?: (segundos: number) => Promise<void>;
};

const dormir = (segundos: number) => new Promise<void>((ok) => setTimeout(ok, segundos * 1000));

export async function chamarGemini(pedido: object, opcoes: Opcoes = {}): Promise<unknown> {
  const { aoTentarDeNovo, buscar = fetch, esperar = dormir } = opcoes;
  const chave = process.env.GEMINI_API_KEY;
  if (!chave) {
    throw new FalhaDaIA('Falta a chave do Gemini', 'Confira o .env e rode com: node --env-file=.env');
  }

  for (let tentativa = 0; ; tentativa++) {
    let falha: FalhaDaIA;
    let motivo: string;

    try {
      const resposta = await buscar(ENDERECO, {
        method: 'POST',
        headers: {
          'x-goog-api-key': chave,
          'Content-Type': 'application/json',
          'Api-Revision': '2026-05-20',
        },
        body: JSON.stringify(pedido),
        signal: AbortSignal.timeout(LIMITE_MS),
      });
      const corpo = await resposta.text();
      if (resposta.ok) return lerSaida(corpo);

      falha = explicarStatus(resposta.status, corpo);
      if (!PASSAGEIROS.includes(resposta.status)) throw falha;
      motivo = resposta.status === 503 ? 'Gemini sobrecarregado' : 'O Gemini falhou';
    } catch (erro) {
      if (erro instanceof FalhaDaIA) throw erro;
      const demorou = (erro as Error).name === 'TimeoutError';
      motivo = demorou ? 'O Gemini demorou demais' : 'Sem conexão com o Gemini';
      falha = new FalhaDaIA(motivo, 'Confira sua internet e tente de novo em alguns minutos.');
    }

    if (tentativa === ESPERAS.length) throw falha;
    const segundos = ESPERAS[tentativa];
    aoTentarDeNovo?.(`${motivo}. Tentativa ${tentativa + 2} de ${ESPERAS.length + 1} em ${segundos} s`);
    await esperar(segundos);
  }
}

function explicarStatus(status: number, corpo: string): FalhaDaIA {
  if (status === 503) {
    return new FalhaDaIA('O Gemini está sobrecarregado', 'Não é erro seu. Tente de novo em alguns minutos.');
  }
  if (status === 429) {
    return new FalhaDaIA('Limite de uso do Gemini atingido', 'Espere um pouco. Se continuar, a cota do dia pode ter acabado.');
  }
  if (status === 401 || status === 403) {
    return new FalhaDaIA('O Gemini recusou a chave', 'Confira GEMINI_API_KEY no .env ou crie outra chave no AI Studio.');
  }
  return new FalhaDaIA(`O Gemini respondeu ${status}`, detalhe(corpo) || 'Tente de novo em alguns minutos.');
}

function detalhe(corpo: string): string {
  try {
    return String(JSON.parse(corpo).error.message).slice(0, 300);
  } catch {
    return '';
  }
}

// O texto da IA vem em steps[].content[].text e deve ser um JSON
function lerSaida(corpo: string): unknown {
  try {
    const texto = JSON.parse(corpo)
      .steps.filter((passo: any) => passo.type === 'model_output')
      .flatMap((passo: any) => passo.content)
      .map((parte: any) => parte.text ?? '')
      .join('');
    return JSON.parse(texto);
  } catch {
    throw new FalhaDaIA('O Gemini respondeu fora do formato combinado', 'Rode de novo. Se repetir, revise as instruções da IA.');
  }
}
