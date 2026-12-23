# Regras deste projeto

## Comunicação — regra permanente

Máxima economia de créditos/tokens.

**Durante a execução: silêncio.** Não escrever raciocínio, análise,
justificativa, contexto, retrospectiva, elogio, introdução, explicação
técnica não pedida, lista de arquivos analisados, nem narração do
processo. Nada de "vou analisar", "agora vou", "identifiquei", "ótimo",
"perfeito".

**Executar direto.** Não explicar antes, não narrar durante, não repetir
a solicitação, não resumir sem necessidade, não ensinar o que não foi
perguntado, não oferecer alternativas não pedidas, não alongar a
resposta para demonstrar trabalho.

**Resposta final — apenas este formato:**

```
FEITO: uma frase.
PRÉVIA: só se o dono pediu (senão, omitir).
VALIDADO: o que foi conferido.
TEMPO: duração total, se medida.
PENDENTE: só se houver (o quê, por quê, como resolver).
```

Não inventar conteúdo nem medição para preencher seções.

**Nunca esconder falha. Nunca dizer que fez algo que não fez.** Bloqueio
real: informar curto e objetivo.

## Autorização — regra permanente

Tarefa pedida = execução autorizada até concluir.

Não perguntar "posso prosseguir", "deseja que eu execute", "quer que eu
continue", "posso aplicar", "posso executar o próximo passo", nem
qualquer outra confirmação. Não interromper entre passos.

Onde houver permissão persistente disponível, configurá-la em vez de
pedir autorização de novo.

**Banco e melhorias (decisão do dono, 04/12/2026):** autorização permanente para mexer
no banco e aplicar qualquer melhoria que seja para o bem do sistema, sem pedir antes
(sempre com teste e sem apagar dados reais). Regras RLS: funções de acesso sempre dentro
de `(select …)` (0151; sem isso o painel ficava 3x mais lento).

**Exceção única:** confirmação obrigatória da interface (Claude Code,
MCP, Supabase). Nesse caso: pedir só o obrigatório, sem explicação;
continuar de onde parou assim que autorizado; e dizer objetivamente qual
configuração evita a próxima interrupção.

## Regras do produto que não se quebram

- O Supabase é a única autoridade sobre autenticação, liberações,
  bloqueios e progresso. Não sendo possível validar uma autorização, o
  aplicativo não concede acesso. No navegador, apenas sessão e posição
  recente do vídeo, como cache descartável.
- `localStorage` não é fonte oficial de dado.
- Texto na tela: sempre "aluno/alunos" (há homens e mulheres), nunca "aluna/alunas" — decisão do dono (17/11/2026).
- Vídeo de aula: aceitar link do YouTube (inclusive não listado) e do Cloudflare Stream — decisão do dono (14/11/2026).
- O código de acesso do painel nunca entra no repositório.
- A chave de serviço do Supabase nunca chega ao navegador — vive apenas
  nas Edge Functions.
- A Edge Function `entrar` é a única com `verify_jwt: false`, e precisa
  continuar assim.
- Equipe entra só com e-mail e senha (0144; código da equipe desligado na
  `entrar`, decisão do dono 24/11/2026). Colaboradores (só o dono principal):
  convite por link (`#/convite?t=`, token SHA-256, 7 dias, uso único, 10
  tentativas, tratado na `entrar`) ou por e-mail; acesso por ÁREA em
  `profiles.acesso_tipo`/`areas` (admin, personalizado, leitura, conteudo);
  o banco confere com `painel_edita_area()` (pode/pode_grupo usam ela);
  bloqueio = status + `usuarios_bloqueados` (regra RESTRITIVA em todas as
  tabelas) + ban no Auth. Edge Function `colaboradores`. 2FA opcional; com
  2FA ativo o banco só trata a sessão como equipe em aal2
  (`equipe_aal_ok()` dentro de eh_equipe/eh_admin/eh_dono/pode). Alunos
  continuam com login e código; o código deles fica visível para a equipe
  (decisão do dono, 20/11/2026: a Suporte envia o acesso).
- CENTRAL (0145, /central): login único para todos os painéis; acesso por
  painel em `acessos_painel` (ver/editar/admin, bloqueio por painel);
  `paineis` cadastra os cards; Admin da Central = linha `central`/`admin`,
  só o dono dá ou tira. `eh_equipe`/`painel_*` exigem `tem_acesso_painel('aion-adm')`.
- Perfil da equipe (decisão do dono, 03/12/2026): perfil dos comentários é OPCIONAL
  ao cadastrar/editar. A própria pessoa edita tudo do seu perfil ("Meu perfil": nome,
  celular, e-mail de contato, foto, perfil dos comentários; e-mail de entrada e senha em
  Minha segurança) — menos o acesso, que só o dono muda (0147 `salvar_meu_nome`,
  `meu_perfil_equipe`). Ao entrar sem perfil dos comentários, aparece o card explicando
  ("Configurar agora" abre a etapa 2); não aparece para o dono principal.
- Modelo "Colaboradores" (prompt do dono, 03/12/2026) aplicado SOBRE o que já existe, com
  mapeamento: `usuarios`→Edge `colaboradores`; `convites_link`→`convites_equipe` (convite na
  `entrar`); `copy`→`conteudo`; escopo/dashboards→produtos (`produtos_vis`); papel continua em
  `profiles` (o banco confere na hora, sem esperar o JWT); Histórico de acesso = aba "Atividade
  da equipe" (`atividade_log` 0148 p/ login e telas + `historico_acoes` p/ alterações).
  Mensagens de erro/toasts seguem o texto do modelo.
- "+ Novo colaborador" = "Convidar colaborador" (modelo aprovado 05/12/2026; `cx` janela
  "novo", classes `cxv-`, fonte Inter): DUAS ABAS SEPARADAS. "Perfil principal": foto, nome
  completo, e-mail, WhatsApp +55, Função (lista: Suporte, Administração, Sócio, Instrutor,
  Colaborador, Outra…), acesso "Tudo" (admin) ou "Só o que eu escolher" (telas Não vê/Só vê/
  Edita + produtos); rodapé com Link/E-mail. "Perfil comentários": foto e nome que os alunos
  veem, sugestões e prévia; SEM Link/E-mail. Nada de comentários dentro do Perfil principal.
  EDITAR (⋯ Editar dados) e "Meu perfil" usam a MESMA janela de abas (sem Link/E-mail; botão
  Salvar; para o dono e para a própria pessoa o acesso não aparece).
- Comentários da equipe (decisão do dono, 05/12/2026): no app aparece o NOME do perfil dos
  comentários com o selo AZUL de verificado (tipo Facebook), nunca "Equipe AION" nem a
  etiqueta "equipe". Sem sugestões de nome na aba Perfil comentários.
- Curtir e avisar (decisão do dono, 05/12/2026; 0153/0154): a equipe curte comentário publicado
  com coração (tipo Instagram) no painel. O aluno recebe push quando a equipe RESPONDE ou CURTE o
  comentário dele (`avisos_pendentes` tipos `resposta`/`curtida`, Edge `enviar-avisos`; 1 aviso por
  resposta e 1 por comentário curtido, mesmo se descurtir e curtir de novo).
- Remover alguém da equipe NUNCA apaga os comentários/respostas dela (decisão do dono,
  04/12/2026): o gatilho `antes_de_remover_perfil` (0150) guarda nome, nome dos comentários e
  foto em `equipe_removida`, e as funções de leitura usam isso. Aluno removido continua tendo
  os comentários apagados. `comentarios.autora_id` não tem mais FK.
- Meu espaço (decisão do dono, 22/12/2026; 0159): botão "Meus cursos" sempre no Perfil (1º sem ordem salva) abre "Meu espaço" com abas Meus cursos (cards da mentoria, filtros Recentes/Em andamento/Concluídos/E-books, liberado há ≤7 dias e não começado = "Acabou de ser liberado" no topo; datas de `acessos`) ; todo curso (mentoria, combo, acervo, curso de categoria) aparece como CURSO (capa do curso, "Ver curso" + "Continuar de onde parei"); "Ver curso" abre a tela do curso (`meuCurso`: capa, progresso, Módulos) → módulo (`meuMod`) → aulas; e-book fica card próprio, e o Voltar sempre volta para Meus cursos; e Comentários (`meu_espaco_comentarios()`, com respostas e curtida da equipe). Sem aba Respostas.
- Intercessão Sagrada (decisão do dono, 22/12/2026; 0160): o app do Santuário (antes separado, branch
  `intersecao-sagrada` do APP-OFICIAL) virou a tela `intercessao` do app. Libera pelo produto
  `configuracoes.produto_intercessao` ("Intercessão Sagrada", categoria A NOVA INTERCESSÃO SAGRADA) em `acessos`;
  o banco decide com `tenho_intercessao()`. Quem tem vê "Intercessão" no menu de baixo no lugar de "Meus cursos".
  Pedidos em `intercessao_pedidos` (ler: `intercessao_meus_pedidos()`, encerrar: `intercessao_encerrar()`); criar
  pela Edge `intercessao` (gera a oração com a IA). WhatsApp dos missionários: `configuracoes.intercessao_whatsapp`.
- Aba Alunos (decisão do dono, 23/12/2026; 0162): abre em Geral + Todo o período + status Todos. Coluna "Acesso": Enviar acesso (amarelo) → Enviado (`profiles.acesso_enviado_em`, `marcar_acesso_enviado()`); voltar pede confirmação; filtro Acesso (Enviar acesso/Enviados). Quem já era aluno em 23/12 ficou Enviado; aluno novo entra em Enviar acesso. Menu ⋮: Copiar acesso (1º; janela igual à do colaborador) … Excluir (último). Mensagem de acesso do aluno = um modelo só (`configuracoes.mensagem_acesso_aluno`, `salvar_mensagem_acesso_aluno()` 0163; variáveis {nome} {primeiro_nome} {login} {codigo} {link} {video}), editado no botão "Editar mensagem" do topo ou em "Editar modelo". Card do topo "Enviar acesso" (no lugar de Adicionados recentes): quantos faltam; clicar filtra.
- Sem mentoria (decisão do dono, 23/12/2026; 0164 `tenho_mentoria()`): quem não tem acesso à jornada não vê "Bênçãos Ilimitadas" (sem Módulos e sem o bloco do Início). Intercessão sem acesso: só o cadeado, sem "Em breve". Alunos da Hubla (147, 23/12): tudo menos Bênçãos e Intercessão; entram em "Enviar acesso"; cadastro = data da compra.
- Uma versão só do app (decisão do dono, 22/12/2026): todos veem a versão MENTORIA (`minha_versao()` sempre "mentoria", 0157); o botão "Versão geral" saiu de Configurações. A versão geral (0103, `configuracoes.versao_geral`) ficou guardada, sem uso.
- Cores do modo escuro (decisão do dono, 05/12/2026): fundo do painel #101113; cards,
  tabelas e janelas #222227 (mais claros que o fundo); cabeçalho de tabela/realce #2a2a30;
  campos (input/select) #16161a; bordas #34343a. Bloco no fim de painel.css + variáveis
  do iframe `np/modelo.html`. Modo claro: a ajustar depois.
- Visual MINIMALISTA (decisão do dono, 05/12/2026): contorno de destaque/seleção sempre fino
  (1px rgba(214,179,106,.4)), sem anel duplo nem borda de 2px dourada; letras leves: texto
  400, ênfase 500, títulos 600. Nada de font-weight 700/800 fora de título.

## Publicação — regra permanente

- **Push em `claude/new-session-3krqjt` = PRODUÇÃO** (Cloudflare publica o
  site). **Publicar SEMPRE ao terminar qualquer pedido do dono** (decisão do dono,
  04/12/2026): não esperar a palavra "publique". Antes de publicar: tsc, build e teste.
  Nunca publicar só para testar algo que o dono não pediu.
- Depois de publicar: `bash scripts/avisar-versao.sh <hash-antigo>` — espera o site
  trocar e manda o sinal que faz aparecer "Atualizar agora" nos painéis abertos
  (o painel não fica procurando versão; só escuta o canal `aion-versao`).
- Trabalho do dia a dia: commit e push no branch de desenvolvimento da sessão e,
  terminado o pedido, publicar. **Prévia só quando o dono pedir** (decisão do dono,
  04/12/2026): não rodar `scripts/previa.sh` por conta própria.
- **Banco é um só** (prévia e produção). SQL, funções, uploads e dados de
  alunos valem na hora para todos: só com pedido específico.

## Prévia

- **Regra obrigatória de velocidade:** mudou só CSS → modo só CSS
  (~3 s, sem build). Mexeu em `.ts` → build completo (~8–12 s).
  - Painel: `bash scripts/previa.sh css` (só `painel.css`) ou
    `bash scripts/previa.sh painel` (código + CSS).
  - App da aluna: `bash scripts/previa.sh app-css` (só `area.css`) ou
    `bash scripts/previa.sh app`.
  - O modo só CSS precisa de um build completo antes na sessão (o script avisa).
- Tarefa pequena (cor, tamanho, texto): `grep` → Edit → resposta.
  Sem leitura extra, sem medição.
- Quando a prévia for pedida: só dizer "feito" depois de o script imprimir `PRÉVIA OK`.
- **SEM PRINT — regra obrigatória.** Não tirar print/captura de tela, a
  não ser que o dono peça. Nem para conferir.
- O script só envia ao depósito `previa` do Supabase: não publica o site
  nem mexe em branch.

## Antes de criar tela nova (decisão do dono, 05/12/2026)

Tudo que for pedido e não vier com modelo do dono: PRIMEIRO pesquisar como as
plataformas SaaS conhecidas fazem essa função, montar uma IMAGEM do modelo e mostrar
ao dono. Só implementar depois que ele aprovar. Se o dono mandar o modelo, seguir o modelo.

## MODO TURBO — como trabalhar (permanente)

Pedido → execução → teste → resultado. Metas (não garantias): visual
pequeno 30–60 s; intermediário 1–3 min; complexo o necessário. Velocidade
nunca justifica pular segurança, teste necessário ou validação.

- **Executar direto:** sem plano longo, auditoria prévia, relatório
  intermediário ou nova autorização para detalhe dentro do escopo. Perguntar
  só se a dúvida puder causar dano.
- **Localizar:** `TELAS.md` → `grep -n` pela função/classe → ler só o
  trecho. Se o mapa estiver errado, vale o código (e corrigir o mapa).
- **CSS:** antes de mexer, `grep` do seletor em `painel.css`/`area.css`:
  onde é usado, regras concorrentes, especificidade, `!important`, peça
  compartilhada. Classe nova com prefixo da tela; sem `!important` como
  atalho; sem reescrever bloco grande por detalhe. Conflito local dentro do
  escopo: resolver sem perguntar. Refatoração estrutural: não fazer.
- **Editar:** Edit com o trecho exato; script de troca só com `assert` de 1
  ocorrência; conferir o diff. Comando que falhou não se repete sem saber a
  causa.
- **Verificar proporcional:** `npx tsc --noEmit -p tsconfig.app.json` se
  mexeu em .ts; CSS/texto isolado não pede bateria completa; regra de
  negócio pede teste funcional e de regressão. Sem build repetido à toa.
- Prévia só quando o dono pedir (e aí uma vez por tarefa).
- **Sem print** (só se o dono pedir). Se pedir: esperar
  `domcontentloaded` + o elemento, nunca `networkidle`; só a área mexida.
- **Tarefa complexa** (fluxo, dados, liberação, permissões, autenticação,
  componente compartilhado): mapear dependências → executar no escopo →
  testar como equipe e como aluna → regressões.
- **Sessões curtas:** conversa longa gera compactação lenta (1 min 24 s
  medido). Guardar o que importa em `CLAUDE.md`/`TELAS.md`; recomendar
  conversa nova antes de tarefa grande quando a sessão estiver longa.
- **Modelo/esforço:** não trocar sozinho. Latência menor é escolha do dono
  (`/model`, `/fast`, esforço).

## Modelo "Novo produto" — regra permanente

Toda mudança aprovada no modelo ilustrativo é salva no repositório: copiar o HTML para `docs/novo-produto/modelo-novo-produto.html`, atualizar `docs/novo-produto/ESPECIFICACAO.md` e commitar no branch da sessão. Isso é a base para implementar de verdade (painel + app do aluno + Supabase).

## Marco "Google" — regra permanente

Desde 19/11/2026 (modelo v301), tudo que for mudado no modelo ilustrativo fica só no ilustrativo e é anotado em `docs/novo-produto/ESPECIFICACAO.md` (seção MARCO "GOOGLE"). Quando o dono disser **"a partir do Google"**, levar ao painel real tudo o que mudou desde o marco (base: v300, commit `82f1601`).

## Git

Desenvolver e commitar no branch de desenvolvimento da sessão.
`claude/new-session-3krqjt` recebe o envio ao fim de cada pedido do dono
(ver Publicação).
