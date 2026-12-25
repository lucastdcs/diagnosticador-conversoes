# diagnosticador-conversoes

Lê o arquivo HAR de uma compra de teste, aponta erros de GA4 e Google Ads com regras fixas e usa IA (Gemini) para explicar causa e correção em JSON.

Projeto de estudo e portfólio, em construção. Stack prevista: Node.js e TypeScript.

## Etapas

- [ ] 1. Loja de teste com GTM e GA4 próprios (em andamento)
- [ ] 2. Leitor do HAR
- [ ] 3. Camada de IA
- [ ] 4. Medição: quantos erros plantados ele encontra

## Regras

Custo zero e só dados de teste. Nada de cliente ou material interno.

## Abrir a loja de teste

Troque o `GTM_ID` em `loja-teste.html` pelo do seu contêiner de teste e rode:

```bash
npx http-server -c-1 -p 8080
```

Depois, abra `http://localhost:8080/loja-teste.html`.
