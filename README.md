# Studio VideoAula V10.4.4 — Lotes 1 a 4 (segurança, voz, vídeo com voz e produto)

Endereço oficial: https://video-studio.limavirtual.com.br/

© Nailson Rodrigues de Lima

Professor virtual que roda 100% no navegador: storyboard editável, narração
pela voz do aparelho, aula interativa e geração de vídeo com a voz gravada
ou importada por cena (MP4 quando o navegador suporta, senão WebM).
Sem backend próprio para a aula; a única chamada de rede é o contador
de acessos agregado (Supabase da Lima Virtual, sem IP nem cookie de
rastreamento, 1 por sessão, nunca em embed), que falha em silêncio se
a tabela/funções ainda não existirem.

## Estrutura do pacote

```
├── index.html          Página de apresentação
├── contador.js         Contador de acessos próprio (agregado)
├── app/
│   ├── index.html      Studio completo (também é a página do iframe)
│   ├── app.js          Lógica do Studio
│   ├── sw.js           Cache offline (rede primeiro)
│   └── manifest.webmanifest
├── sdk/
│   └── studio-videoaula.js   SDK para incorporar em outro site
├── exemplo/
│   └── integracao.html Exemplo funcionando de incorporação
├── docs/               Termos, privacidade e matriz de testes
├── testes/testes.js    Testes automatizados (node testes/testes.js)
├── CHANGELOG.md · LICENCA.md · favicon.svg
```

## Como publicar

Sirva a pasta `studio-videoaula/` inteira por HTTPS (GitHub Pages, por
exemplo). Não abra por `file://`: iframe e `postMessage` entre arquivos
locais são bloqueados pelos navegadores.

Endereços depois de publicado:

- Studio: `https://SEU-DOMINIO/studio-videoaula/app/index.html`
- Exemplo: `https://SEU-DOMINIO/studio-videoaula/exemplo/integracao.html`

## Como incorporar em outro site

Use o código gerado na seção 6 do próprio Studio (ele já sai com os
endereços absolutos certos). Resumo:

```html
<script src="https://SEU-DOMINIO/studio-videoaula/sdk/studio-videoaula.js"></script>
<div id="conteudo">Conteúdo didático aqui...</div>
<button id="professorVirtual" type="button">🎓 Professor Virtual</button>
<script>
StudioVideoAula.configure({
  appUrl: "https://SEU-DOMINIO/studio-videoaula/app/index.html?embed=1",
  teacherName: "Professor Virtual"
});
document.querySelector("#professorVirtual").onclick = () =>
  StudioVideoAula.openFrom("#conteudo", { title: "Minha aula", autoplay: true });
</script>
```

Opções de `open`/`openFrom`: `title`, `text` (só no `open`), `teacherName`,
`teacherMode` (`didatico`, `academico`, `concurso`, `executivo`, `dinamico`),
`rate` (0,7 a 1,4), `avatar` (URL https ou data:image), `symbol` (emoji),
`voice` (nome ou parte do nome de uma voz do aparelho, ex.: `"Maria"`) e
`autoplay` (`false` abre a aula pausada, com botão ▶ Apresentar).

Se o `appUrl` não for configurado, o SDK deduz o endereço a partir do
próprio script (`.../sdk/` → `.../app/index.html?embed=1`).

## Segurança (o que o Lote 1 corrigiu)

- **Origem exata dos dois lados.** O SDK envia o conteúdo somente para a
  origem do `appUrl` (nunca `"*"`), e só aceita respostas do próprio iframe
  e dessa origem. O app só aceita abertura da própria origem ou de domínios
  listados em `ALLOWED_ORIGINS` (topo de `app/app.js`). Já estão liberados
  `avi-edi.limavirtual.com.br` e `tecnologia.limavirtual.com.br`; para um
  site cliente em outro domínio, adicione `"https://dominio-do-cliente"` à
  lista e republique. Sem isso, o visitante vê o aviso de site não
  autorizado — de propósito.
- **Handshake sem duplicar.** O app avisa que está pronto e o SDK envia o
  conteúdo uma única vez (antes enviava duas e a narração reiniciava).
  Reabrir com outro `appUrl` recarrega o iframe corretamente.
- **Modo embed real.** Com `?embed=1`, o Studio inteiro fica oculto e só a
  aula aparece; `autoplay:false` é respeitado.
- **Modal decente.** Esc fecha, a rolagem da página trava, o foco vai para o
  botão fechar e volta ao botão que abriu; iframe com `sandbox`.
- **Validação e limites.** Conteúdo vazio ou só o texto de exemplo não vira
  aula; limites de 20.000 caracteres, 60 cenas, foto de até 2 MB e só imagem,
  velocidade entre 0,7 e 1,4, avatar só https ou data:image.
- **CSP e referrer** na página do app (`connect-src 'none'`: o app não faz
  requisições próprias).

Observação: o aviso inicial de "pronto" do app para a página mãe não carrega
nenhum dado (só tipo e versão); o conteúdo em si só trafega para a origem
exata, depois da validação.

## Voz e experiência (o que o Lote 2 corrigiu)

- **Voz em português escolhida de verdade:** o Studio lista as vozes do
  aparelho, prefere pt-BR automaticamente e permite trocar no seletor
  "Voz do professor", com botão Testar voz. Vozes online são marcadas,
  porque em alguns navegadores o texto sai do aparelho para a síntese.
- **Falas fatiadas:** textos longos são narrados em trechos curtos em
  sequência, sem a interrupção típica de falas longas no navegador.
- **Estado sincronizado:** Pausar/Continuar/Parar só ficam ativos quando
  fazem sentido; anterior/próxima durante a narração já narra a nova cena;
  indicador "Cena X de Y" com barra de progresso nos dois palcos.
- **Teclado e acessibilidade:** professores são botões de verdade
  (aria-pressed), setas ←/→ navegam na aula aberta, Tab fica preso no
  painel da aula, foco visível e respeito a "reduzir movimento".
- **Projeto no aparelho:** no Studio aberto direto, o trabalho salva
  sozinho neste aparelho e volta ao reabrir; dá para exportar/importar o
  projeto em JSON e apagar o salvo. Incorporado em outro site (embed),
  nada é gravado no aparelho do visitante.

## Vídeo com voz (o que o Lote 3 fez — e a decisão por trás)

A voz automática do navegador (`speechSynthesis`) **não pode ser capturada**
para dentro do arquivo de vídeo: o navegador não entrega esse áudio como
fluxo gravável. As rotas possíveis eram:

1. **Voz gerada em servidor** (API de TTS paga): vídeo sai com voz automática,
   mas custa por uso, exige backend, chave, conta e controle de quota.
   Fica como evolução futura, quando houver receita ou orçamento para isso.
2. **Voz gravada/importada por cena** (a rota aplicada): gratuita, roda no
   aparelho, funciona em hospedagem estática e a voz é a do próprio
   professor. Em cada cena do storyboard dá para **gravar pelo microfone**
   ou **importar um áudio pronto** (inclusive gerado em outra ferramenta).
   A duração da cena no vídeo acompanha o áudio; cena sem áudio entra muda
   e o Studio avisa quantas são.

Junto vieram: MP4 quando o navegador suporta (senão WebM), foto do professor
dentro do vídeo, barra de progresso com tempo restante, prévia do vídeo na
página, botão de baixar persistente com tamanho do arquivo e texto de
copyright configurável (para uso por terceiros sem a sua marca).

Limites honestos: os áudios das cenas **não** entram no projeto salvo nem no
JSON exportado (ficam só na sessão aberta); eles são ligados à posição da
cena, então mudar o conteúdo e regenerar pode trocar a voz de lugar —
confira pelo botão Ouvir antes de gerar o vídeo. Gravar exige HTTPS e
permissão de microfone.

## Roteiro de teste (celular e computador)

1. Abrir o Studio, clicar em Professor Virtual **sem** colar conteúdo:
   deve pedir o conteúdo, sem narrar o exemplo.
2. Colar um texto, gerar a aula, conferir o storyboard e apresentar.
3. Abrir o exemplo de integração e tocar em Professor Virtual: a aula abre
   uma vez só, narrando do começo, sem reiniciar.
4. Fechar com o × e com Esc (computador); reabrir e conferir de novo.
5. Testar `autoplay:false` no exemplo: abre pausado; ▶ Apresentar narra.
6. Gravar a voz de uma cena pelo microfone, importar um áudio em outra,
   gerar o vídeo e conferir voz, foto, prévia e download (MP4 ou WebM).
7. Se incorporar em outro domínio, conferir o aviso de não autorizado antes
   de liberar o domínio em `ALLOWED_ORIGINS`, e o funcionamento depois.
8. Trocar a voz no seletor, tocar em Testar voz e apresentar uma cena longa:
   a narração não pode cortar no meio.
9. Durante a narração, avançar de cena: a nova cena começa a ser narrada e
   o indicador "Cena X de Y" acompanha. Pausar, continuar e parar.
10. Fechar e reabrir o Studio: o projeto volta como estava. Exportar o
    JSON, limpar o salvo e importar o arquivo de volta.

## O que ainda falta (próximos lotes)

- **Voz automática no vídeo:** só com TTS em servidor (custo por uso,
  backend e quota) — decisão comercial futura.
- **Cobrança/planos:** o posicionamento atual é gratuito e experimental,
  como o AVI + EDI; cobrar exige contas, quota, dados fiscais e revisão
  jurídica dos termos.
- **Lote 4:** testes automatizados, termos/privacidade e página de
  apresentação para piloto.
