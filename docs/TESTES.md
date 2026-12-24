# Testes — Studio VideoAula

## Automatizados (sem dependências)

```
node testes/testes.js
```

Cobrem, com navegador simulado: sintaxe, handshake e origem do SDK,
conteúdo vazio, origem não autorizada, voz pt-BR e narração fatiada,
estado de reprodução, salvar/exportar/importar/restaurar projeto, embed sem
gravar no aparelho e geração de vídeo MP4 com prévia e progresso.

## Matriz manual (aparelho real)

Registrar aparelho, navegador e versão, e o resultado de cada linha.

| Ambiente | Abrir | Apresentar com voz | Gravar voz | Gerar vídeo | Incorporado |
|---|---|---|---|---|---|
| Chrome Android | ☐ | ☐ | ☐ | ☐ MP4/WebM: ___ | ☐ |
| Safari iPhone | ☐ | ☐ | ☐ | ☐ MP4/WebM: ___ | ☐ |
| Chrome computador | ☐ | ☐ | ☐ | ☐ MP4/WebM: ___ | ☐ |
| Edge computador | ☐ | ☐ | ☐ | ☐ MP4/WebM: ___ | ☐ |
| Firefox computador | ☐ | ☐ | ☐ | ☐ MP4/WebM: ___ | ☐ |

Limitações esperadas por navegador: vozes disponíveis variam; o formato do
vídeo é MP4 onde suportado e WebM nos demais; gravar pelo microfone exige
HTTPS e permissão; em alguns navegadores a instalação como aplicativo e o
offline podem não estar disponíveis.
