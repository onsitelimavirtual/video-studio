# Histórico de versões — Studio VideoAula

## V10.4.6 — 24/12/2026 (projetos autorais)

- Terceiro atalho no bloco “Conheça outros projetos autorais”: Segurança de TI — E-book PowerShell.

## V10.4.5 — 24/12/2026 (projetos autorais)

- Bloco discreto “Conheça outros projetos autorais” no rodapé da apresentação, com atalhos para o AVI + EDI e o Passe para o Concurso.

## V10.4.4 — 24/12/2026 (contador de acessos próprio)
- Contador de acessos agregado no Supabase da Lima Virtual, exibido no
  rodapé da apresentação e do Studio: sem terceiros, sem IP, sem cookie
  de rastreamento, no máximo 1 por sessão do navegador.
- Nunca conta nem exibe em modo embed (iframe no AVI + EDI).
- Falha em silêncio enquanto o SQL do contador não for executado.
- CSP do app libera conexão só com o Supabase do contador.

## V10.4.3 — 24/12/2026 (perfis de voz por professor)
- Cada professor ganhou um perfil de voz próprio sobre a voz do aparelho:
  Carlos tom grave, Lucas tom médio e Marina tom suave (tom e ritmo).
  Vozes realmente distintas por professor exigiriam TTS em servidor.
- A tela mostra qual voz está em uso e o perfil aplicado.

## V10.4.2 — 24/12/2026 (voz combina com o professor)
- A voz automática agora combina com o professor: Carlos e Lucas recebem
  voz masculina, Marina voz feminina, mantendo a preferência por vozes
  naturais. Trocar de professor reordena as vozes.

## Domínio próprio — 24/12/2026
- Studio no ar em https://video-studio.limavirtual.com.br/ (CNAME criado
  por Nailson); AVI passou a carregar o SDK e o app desse endereço.

## V10.4.1 — 23/12/2026 (voz menos robótica)
- A voz automática agora prefere vozes naturais (Google, Microsoft
  Francisca/Antônio, Luciana e vozes online) em vez da primeira pt-BR da
  lista, e evita vozes compactas/robóticas.
- Seletor de voz também dentro da apresentação incorporada, para o aluno
  trocar a voz sem sair da aula.

## V10.4 — 23/12/2026 (Lote 4: produto, testes e termos)
- Página de apresentação na raiz, Termos de Uso e Política de Privacidade.
- Testes automatizados sem dependências (`node testes/testes.js`) e matriz de
  navegadores/aparelhos para o teste manual.
- Favicon, manifesto instalável e funcionamento offline do Studio
  (rede primeiro, cache como reserva).
- Descrição e prévia social (Open Graph), licença e este histórico.

## V10.3 — 23/12/2026 (Lote 3: vídeo com voz)
- Voz gravada pelo microfone ou importada por cena, mixada no vídeo.
- MP4 quando o navegador suporta (senão WebM), foto do professor no vídeo,
  progresso com tempo restante, prévia e download persistente.
- Copyright do vídeo configurável. Publicado em
  onsitelimavirtual.github.io/video-studio (domínio próprio depois).

## V10.2 — 23/12/2026 (Lote 2: voz e experiência)
- Seletor de voz com preferência pt-BR, narração em trechos sem corte,
  estado de reprodução sincronizado e indicador de cena.
- Acessibilidade (teclado, foco, reduzir movimento) e projeto salvo no
  aparelho com exportar/importar JSON.

## V10.1 — 23/12/2026 (Lote 1: segurança e integração)
- postMessage com origem exata e domínios autorizados, handshake sem
  duplicar, embed real, autoplay respeitado, validação e limites, CSP.

## V10.0 — versão recebida para auditoria
- Professor virtual, storyboard por recorte de frases, narração do
  navegador, vídeo WebM mudo e SDK de incorporação.
