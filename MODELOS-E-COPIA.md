# Modelos pessoais e cópia de texto

## Uso

1. Crie uma nota contendo seu padrão de evolução, admissão ou outro texto.
2. Clique em **Modelos** no topo do aplicativo. O gerenciamento abre na área central branca do aplicativo, preservando a navegação e os editores.
3. Informe um comando sem barra e sem acentos, como `evolucao`, escolha a nota
   e salve o atalho. Cada conta pode ter até 50 comandos.
4. Em outra nota, digite `/` ou `/evo`. Escolha com as setas e pressione Enter
   ou Tab; também é possível clicar na sugestão. Escape fecha a lista.

O texto formatado da nota original é inserido no cursor e pode ser desfeito com
Ctrl+Z. A nota original permanece intacta. Editar a nota original atualiza o
conteúdo usado nas próximas inserções. Remover um atalho mantém a nota;
excluir a nota remove os atalhos associados. Comandos funcionam no editor do
DoutorText, inclusive nos painéis divididos, não em outros programas.
Não são criados padrões clínicos nem textos de pacientes automaticamente.

## Correções

- A sobreposição com a logo só acompanha POST `/api/notes` e DELETE
  `/api/notes/:id` acima de 350 ms. Autosave/edição, movimentação, modelos e
  outros métodos não abrem a sobreposição. O indicador discreto de salvamento
  e os mecanismos de conflitos existentes continuam funcionando.
- Texto simples usa uma quebra entre parágrafos, itens de lista e linhas de
  tabela. Contêineres aninhados não acrescentam linhas extras. Células usam
  tabulação. Parágrafos realmente vazios permanecem como linhas vazias.
- Ctrl+C/Ctrl+X no editor e o botão Copiar compartilham a conversão. O conteúdo
  HTML armazenado não é regravado por leitura/cópia. A formatação rica permanece
  disponível no clipboard para destinos que aceitam HTML.

## Implementação e segurança

`src/browser/editor.ts` controla a serialização do clipboard;
`src/browser/slash-menu.ts` trata busca, teclado, posicionamento e inserção;
`src/browser/shortcuts.ts` gerencia os atalhos. A integração com a dashboard
está em `src/templates/dashboard.ts` e os estilos em `public/static/editor.css`.

`src/routes/shortcuts.ts` expõe GET/POST `/api/shortcuts`, GET
`/api/shortcuts/sources` e DELETE `/api/shortcuts/:command`. As consultas são
restritas ao proprietário e excluem notas na lixeira legada. A listagem de
fontes só retorna ID e título; o conteúdo é consultado pela API de notas,
também autenticada, apenas ao inserir. Isso não registra uma abertura no ranking.
Os textos inseridos passam pelo sanitizador existente. Nenhum segredo ou nova
dependência foi adicionado. O gerenciamento usa texto escapado/DOM seguro.

A migration `0007_note_shortcuts.sql` cria somente o vínculo por usuário,
comando e nota, com chaves estrangeiras, limite e triggers de propriedade.
Não altera o conteúdo das notas nem cadastra modelos em produção. Aplicar pelo
fluxo versionado antes do deploy:

```sh
npx wrangler d1 migrations apply doutortext-production --remote
```

Registrar um bookmark D1 antes da aplicação. O rollback de código pode manter a
tabela aditiva. Nunca executar seeds ou resets de teste em produção.

## Validação

- `npm run typecheck`, `npm run build` e `git diff --check`.
- `node tests/shortcuts.integration.mjs`: isolamento, CSRF, validação, cascade,
  scripts da página e API helper com respostas lentas/erro (incluindo PUT sem
  sobreposição).
- Suítes existentes de segurança, readback do editor e quatro painéis.
- `tests/editor-clipboard.html` + `tests/editor-clipboard.js`: harness local
  com 13 casos de parágrafos, espaços, listas, tabelas e HTML legado. Copiar os
  dois arquivos para `dist/static/` apenas durante a revisão local; não publicar.
- Navegador: cadastro de atalho, sugestão `/evo`, inserção formatada, Ctrl+Z,
  Ctrl+C com linha vazia intencional e botão Copiar sem linhas extras.

Os testes usam exclusivamente contas e notas sintéticas em localhost. Não foi
validada a colagem dentro de um sistema hospitalar específico; o texto simples
do clipboard foi conferido diretamente.

## Página de modelos

O painel central de modelos substitui o modal, sem abrir outra página ou aba. Inclui busca, seleção de atalhos, criação, renomeação, troca de nota, remoção e prévia de conteúdo somente para leitura. PUT `/api/shortcuts/:command` renomeia e atualiza o vínculo sem sobrescrever um comando já existente. Não requer nova migration.
