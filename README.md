# Acta

**Acta** (do latim *Acta Diurna*, os registros públicos diários de Roma) é
um conjunto de ferramentas de uso interno para o atendimento e o registro
de ocorrências policiais. Tudo roda inteiramente no navegador —
HTML/CSS/JS puro, sem build step, sem backend — e **nenhum dado digitado,
nenhum arquivo e nenhum áudio saem do computador**. O que vem da internet
são bibliotecas e modelos, nunca o conteúdo do usuário.

| Página | O que faz |
| --- | --- |
| `index.html` | A porta de entrada: um cartão por ferramenta, montado da mesma lista que alimenta o menu. |
| `gerador.html` | Gerador de texto de ocorrência: questionário dinâmico → um parágrafo de narrativa em 3ª pessoa ("Comunica que…", "Informa que…"). |
| `orientacoes.html` | Monta a folha de "o que fazer agora" para imprimir e entregar ao comunicante. |
| `conversor.html` | Converte e comprime áudio, vídeo e imagem com ffmpeg.wasm; extrai áudio e quadros de vídeo. |
| `transcricao.html` | Transcreve áudio em português com o Whisper, dentro do navegador. |
| `tipificacao.html` | Consulta rápida de tipificação penal, pesquisável por fato ou artigo. |
| `conferidor.html` | Confere dígito verificador de CPF, CNPJ, IMEI, chassi, placa, título de eleitor e PIS. |
| `conversas.html` | Formata a exportação do WhatsApp numa transcrição numerada. |
| `anotacoes.html` | A estante de PDFs para imprimir: formulários, folhas de entrega e colas de balcão. |
| `roteiro.html` | **Perguntas de atendimento**: as suplementares de cada fato — o que costuma ser lembrado tarde demais. |
| `contatos.html` | A agenda da unidade: telefone, WhatsApp, e-mail e endereço, com busca. |

"Acta" é o nome da **suíte**, não de nenhuma das ferramentas: aparece no
cabeçalho, no título da aba (`Acta — <ferramenta>`) e no rodapé de todas
as páginas, e nunca no `<h1>`, que é da ferramenta.

Duas partes comuns a todas as páginas são montadas por script, a partir
de uma lista única, em vez de copiadas: a navegação
(**`js/comum/nav.js`**) e o rodapé (**`js/comum/rodape.js`**).
Acrescentar uma página é uma linha em `PAGINAS` — dela saem tanto o menu
quanto os cartões da página inicial, que por isso nunca divergem. Enquanto o rodapé esteve
copiado, ele divergiu — a linha da etimologia existia só no index, o que
fazia "Acta" parecer o nome do gerador. Os testes conferem essas
invariantes em toda página.

## Configurações

**`js/configuracoes.js`** reúne tudo que se ajusta sem precisar entender o
código: o código da unidade, os bitrates e níveis do conversor, os modelos
da transcrição, as chaves de cache, os endereços dos CDNs. É o primeiro
`<script>` de toda página, e o worker da transcrição o importa por conta
própria.

Cada módulo pega o que é seu numa linha, no topo:

```js
const { CODIGO_UNIDADE, LINHA_EM_BRANCO } = window.Config.ORIENTACOES;
```

As chaves mantêm os nomes que as constantes tinham nos módulos, então
procurar por `CODIGO_UNIDADE` ou `LEVEL_VIDEO` acha os dois lados. Onde um
valor deriva de outro — as URLs do núcleo do ffmpeg a partir da base, os
arquivos do runtime a partir da versão da biblioteca — a montagem é feita
no próprio arquivo: declarar três URLs à mão é como uma fica para trás numa
troca de versão.

**O que continua fora, de propósito:** o conteúdo (os `dados.js` das
orientações, da tipificação, das perguntas, dos contatos e das anotações, e
os tipos do gerador), o mapa do site
(`PAGINAS`, em `js/comum/nav.js`) e os pesos de dígito verificador em
`identificadores.js` — esses últimos não são preferência, são a definição
do cálculo. O cabeçalho do arquivo lista isso, para servir também de
índice de onde o resto mora.

**Uma única duplicação sobrou**, e ela é barulhenta: a versão da biblioteca
de transcrição precisa estar escrita no `import` estático de
`js/transcricao/worker.js`, porque o especificador de um import estático
tem de ser literal. Trocar para `await import()` — que aceitaria a
variável — mata o worker em silêncio: a promessa nunca resolve e a
transcrição espera para sempre. Foi medido. Em vez disso, o worker recusa
a subir quando as duas versões divergem.

## O log no console

Toda ferramenta escreve no console com a mesma marca:

```
[acta.gerador]      Gerador pronto: 2 tipos de ocorrência, 6 perguntas base…
[acta.orientacoes]  Imprimindo: 5 grupos, 27 itens, boletim 48271/2026/100930
[acta.conversas]    Conversa lida: 903 linhas → 412 mensagens de 2 participantes…
```

O console é o único relatório que existe: a suíte roda inteira no
navegador, não há servidor para consultar depois, e um "deu erro"
relatado no dia seguinte só se reconstitui pelo que ficou na tela.
Filtrar por `acta.` mostra a suíte e mais nada; por `acta.conversor`, só
o conversor.

`window.Log.criar("<ferramenta>")` (em **`js/comum/log.js`**) devolve
`info`, `aviso`, `erro` e `debug`. O `debug` só aparece com **`?debug=1`**
na URL, e é onde vai o que sai às centenas — uma linha por render, por
tecla, por quadro do ffmpeg. Sem esse filtro, o volume esconde
exatamente a linha que interessa.

**O que não entra no log:** nada que o usuário digitou — nome, CPF,
telefone, endereço, o texto da ocorrência, a conversa colada. Estas
ferramentas lidam com dado de vítima, e um console aberto numa máquina
de balcão não é lugar para isso. Registre a forma — quantos itens, qual
pergunta, qual veredito —, nunca o conteúdo. O conferidor, por exemplo,
loga "12 caracteres, válido como cpf", e jamais o número.

O worker da transcrição é a única exceção: não tem `window`, então
escreve a marca à mão.

## Rodando localmente

Não há build. Basta servir os arquivos estáticos e abrir no navegador,
por exemplo:

```
npx serve .
```

ou simplesmente abrir `index.html` diretamente no navegador (algumas
funcionalidades, como `navigator.clipboard`, podem exigir `http://` em
vez de `file://` dependendo do navegador).

## Estrutura dos arquivos

Uma pasta por ferramenta em `js/`, e `js/comum/` para o que mais de uma
usa. As páginas ficam na raiz porque são as URLs do site — mexer nelas
quebraria links já salvos.

```
index.html (a inicial)  gerador.html  orientacoes.html  conversor.html
transcricao.html  tipificacao.html  conferidor.html  conversas.html
anotacoes.html  roteiro.html  contatos.html

css/
  style.css          tokens e componentes de todas as páginas
  conversor.css      só do conversor
  ferramentas.css    das ferramentas menores (menos o conversor)

js/
  configuracoes.js   TODOS os valores ajustáveis da suíte
  comum/             log.js (o console da suíte), theme.js, nav.js, rodape.js, versao.js
                     identificadores.js (gerador + conferidor)
                     formatos.js (tamanho e tempo), copiar.js (copiar com feedback)
  inicio/            inicio.js (os cartões da página inicial)
  gerador/           main.js, engine.js, generator.js, schema.js, registry.js
    core/            estado, visibilidade, validadores, texto-helpers, linter…
    renderers/       um arquivo por tipo de campo
    tipos/           um arquivo por tipo de ocorrência
  conversor/         regras.js (contas), motor.js (ffmpeg), conversor.js (página), zip.js
    vendor/ffmpeg/   carregador do ffmpeg.wasm (precisa ser local — ver abaixo)
  transcricao/       transcricao.js (página), worker.js (inferência)
  conversas/         conversas.js
  orientacoes/       orientacoes.js (página), dados.js (conteúdo)
  conferidor/        conferidor.js
  tipificacao/       tipificacao.js (página), dados.js (a tabela)
  roteiro/           roteiro.js (página), dados.js (as perguntas)
                     a ferramenta se chama Perguntas; a pasta e a URL, não
  contatos/          contatos.js (página), dados.js (a agenda)
  anotacoes/         anotacoes.js (página), dados.js (a lista)
    pdfs/            os PDFs em si, largados aqui a partir do Office

tests/                     servidor.py, gerar.py, rodar.ps1, casos/
scripts/montar.sh          monta dist/ para o deploy (ver "Deploy")
.github/workflows/         CI e deploy no Cloudflare Pages
functions/_middleware.js   login + COOP/COEP em toda rota (ver "Login")
servidor/                  sessao.js (cookie, senha, tentativas), pagina.js (a tela)
wrangler.toml              o KV das tentativas de login, para o deploy
_headers                   os mesmos cabeçalhos, como documentação/fallback
```

Onde há um `dados.js`, ele é o único arquivo a editar para mudar conteúdo:
a página ao lado só desenha.

## Arquitetura

O fluxo é: **schema → engine → generator**.

- **`js/gerador/registry.js`** — cadastro central dos "tipos de ocorrência"
  (estelionato, perda, etc). Cada arquivo em
  `js/gerador/tipos/*.js` se registra aqui via `registrarTipoOcorrencia(...)`.
- **`js/gerador/schema.js`** — define as perguntas fixas que aparecem antes
  (`PERGUNTAS_INICIAIS`, incluindo o seletor "Qual é o fato da
  ocorrência?", montado a partir do registry) e depois
  (`PERGUNTAS_FINAIS`, ex.: motivo do registro, representação criminal)
  das perguntas do tipo escolhido. `getPerguntas(respostas)` monta a
  lista efetiva na ordem em que as frases devem sair no texto final.
- **`js/gerador/core/estado.js`** — única fonte de verdade das respostas (objeto
  de dados puro, sem DOM). Também controla quais perguntas já foram
  "tocadas" pelo usuário.
- **`js/gerador/core/visibilidade.js`** — avalia a condição `exibirSe` de uma
  pergunta de forma pura (recebe as respostas como parâmetro).
- **`js/gerador/core/renderers-registry.js`** + **`js/gerador/renderers/*.js`** — cada
  tipo de campo (`multipla`, `selecao`, `texto`, `numero`, `dinheiro`,
  `multiplo-input`) é um plugin registrado via `registrarRenderer(...)`,
  responsável por desenhar o controle e dizer se está preenchido.
- **`js/gerador/core/validadores.js`** — validadores nomeados e reutilizáveis
  (ex.: `naoVazio`, `cpfOuCnpj`, `numeroPositivo`), referenciados pelo
  nome no campo `validador` de uma pergunta.
- **`js/gerador/core/texto-helpers.js`** — funções utilitárias passadas como
  terceiro argumento (`h`) para todo `template(resposta, respostas, h)`:
  formatação de dinheiro, junção de listas em português
  (`juntarLista`/`juntarClausulas`), ordinais por extenso (`ordinal`),
  pontuação de texto livre (`garantirPonto`), etc.
- **`js/gerador/engine.js`** — orquestrador: decide o que está visível agora,
  desenha isso como DOM, valida e calcula pendências. Não sabe desenhar
  nenhum tipo de pergunta específico nem o que significa `exibirSe` —
  isso é responsabilidade dos módulos acima.
- **`js/gerador/generator.js`** — percorre as perguntas ativas na ordem do
  schema e concatena o retorno de cada `template(...)` num único
  parágrafo, fechando sempre com "Nada mais."
- **`js/gerador/core/linter.js`** — roda uma vez no carregamento da página e
  avisa (console + banner discreto na tela) sobre erros estruturais no
  schema: id duplicado, tipo de pergunta sem renderer, `exibirSe`
  apontando para um id inexistente, etc. Não bloqueia o uso da
  ferramenta — é um aviso para quem edita o questionário, não para quem
  o preenche.

  Ele também confere o **valor** comparado em `exibirSe`, e não só o id:
  `igual: "celulares"` onde a opção é `"celular"` faz a pergunta nunca
  aparecer, sem erro nenhum no console — o tipo de defeito que só se
  descobre preenchendo o formulário inteiro e reparando na falta. A
  checagem vale quando a pergunta-alvo tem lista de opções; contra
  campo de texto livre não há conjunto fechado para comparar.
- **`js/gerador/main.js`** — liga os botões da página, restaura o rascunho
  e monta o link para as orientações (ver as duas seções abaixo). Copiar
  fica em `js/comum/copiar.js`, compartilhado com as outras ferramentas:
  são três degraus — `navigator.clipboard.writeText`, o
  `document.execCommand("copy")` legado (que funciona em `file://` e em
  navegador antigo) e, se nem isso, deixar o texto selecionado e pedir
  Ctrl+C. Existem porque a API moderna rejeita em situações comuns aqui
  (página aberta como `file://`, permissão negada, foco fora do
  documento) e antes a promessa rejeitava em silêncio: o botão não
  mudava e o usuário concluía que tinha copiado sem ter copiado nada.

### Rascunho

As respostas são espelhadas em **`sessionStorage`**, e não em
`localStorage`. A escolha é deliberada: sessionStorage sobrevive ao F5 e
à navegação dentro da mesma aba — que é o acidente que se quer cobrir,
perder meia hora de preenchimento num toque de tecla —, mas morre quando
a aba fecha. Nada de dado de vítima ficando em disco depois do
atendimento. (O navegador restaura sessionStorage ao reabrir uma aba
fechada por engano ou depois de um travamento; é pouco, mas não é zero.)

Quando há rascunho recuperado, um aviso aparece acima do formulário com
um botão de descartar. Ele precisa existir: sem ele, um formulário que
volta preenchido depois de um F5 parece o formulário de outra pessoa.

### Ponte para as orientações

Ao gerar o texto, aparece um link para `orientacoes.html` já com o tipo e
o subtipo do caso — a folha que o comunicante leva embora. O mapeamento
mora no módulo do tipo, no campo opcional `orientacoes` (ver o cabeçalho
de `registry.js`), porque é ele que sabe o que as próprias respostas
significam. Tipo sem esse campo simplesmente não mostra o link.

## Adicionando um tipo de ocorrência novo

1. Crie `js/gerador/tipos/nome_do_tipo.js`.
2. Nele, chame:

   ```js
   registrarTipoOcorrencia("chave_unica", {
     label: "Texto mostrado na primeira pergunta",
     perguntas: [ /* array de perguntas, no mesmo formato de sempre */ ],
   });
   ```

   Essas perguntas só entram em cena quando o usuário escolhe esse tipo
   na primeira pergunta — não precisam de `exibirSe` apontando para
   `tipo_ocorrencia`, isso já é implícito. Mas podem usar `exibirSe`
   entre si, para ramificações internas do próprio tipo (ex.: subtipo de
   estelionato → golpe do Pix → lista de transferências).
3. Inclua o arquivo em `gerador.html`, antes de `js/gerador/schema.js`:

   ```html
   <script src="js/gerador/tipos/nome_do_tipo.js"></script>
   ```

Nenhum outro arquivo precisa ser editado — a lista de tipos na primeira
pergunta é montada automaticamente a partir do registry.

## Adicionando um tipo de pergunta (renderer) novo

Crie `js/gerador/renderers/nome.js` chamando `registrarRenderer(...)`. Veja o
cabeçalho de comentários em `js/gerador/core/renderers-registry.js` para o
contrato completo (`valorPadrao`, `estaPreenchida`, `criar`,
`revalidaVisibilidade`, `estaTudoValido`).

## Testes

```powershell
powershell -ExecutionPolicy Bypass -File tests\rodar.ps1
```

Sem framework e sem dependência: um servidor da biblioteca padrão do
Python, o Edge que já está na máquina, e um script. Cada caso é injetado
**dentro da página real** — mesmo HTML, mesmo CSS, mesmos scripts —, então
um `style.css` quebrado ou um caminho errado aparecem aqui. O caso da
transcrição vai até o fim de verdade: cria o worker, baixa o modelo e
transcreve, que é onde este projeto já tropeçou duas vezes na mesma pedra
(o construtor `Worker` recusando URL de outra origem).

Detalhes de como escrever um caso novo: `tests/README.md`.

**O texto gerado é conferido palavra por palavra** em
`tests/casos/texto.js`: cada cenário responde um questionário e compara o
parágrafo inteiro com o esperado. É o caso mais importante da suíte, e a
razão é a natureza da falha: um `template(...)` quebrado não dá erro
nenhum — dá uma frase que parece certa e diz outra coisa, e vai colada
dentro de um boletim. Uma mudança de fraseado num tipo já em produção
altera retroativamente todo caso futuro, então nada muda sem alguém ver
mudando: o teste falha, você lê o diff e atualiza a expectativa.

Esse caso não passa pelo DOM — `Generator.gerar()` lê o Estado direto —,
o que torna barato acrescentar um tipo novo: um bloco `cenario()` com as
respostas de um lado e o parágrafo do outro. Quem prova que o formulário
é respondível é `tests/casos/index.js`, clicando de verdade.

No GitHub Actions, a suíte roda inteira (casos lentos inclusive) num
runner Windows a cada push e pull request — ver "Deploy" abaixo.

## Rodapé e carimbo de versão

**`js/comum/rodape.js`** monta o rodapé inteiro — etimologia, crédito e
carimbo de versão — em toda página que tiver um `<footer>` vazio. É a
mesma decisão do `nav.js`, pelo mesmo motivo: sete cópias divergem.

O carimbo mostra os últimos sete caracteres do hash do commit que gerou o
deploy (o hash inteiro fica no `title`, que é o que serve num `git show`).
Existe para responder "qual código estava no ar quando isso aconteceu?" —
o fraseado dos textos gerados muda de versão para versão, e um relato de
"o texto saiu errado" só é investigável sabendo qual commit o usuário
tinha na tela.

- **`js/comum/versao.js`** — arquivo commitado com o valor `"dev"`, que é o que
  aparece ao servir os arquivos localmente.
- Sem carimbo, a linha não é escrita: melhor uma linha a menos do que
  "undefined" na tela.

Quem preenche o valor real é o `scripts/montar.sh`, no deploy (ver
"Deploy" abaixo): ele copia o site para `dist/` e reescreve lá o
`versao.js` com o hash do commit. O arquivo commitado continua com `"dev"`.


## Deploy

Todo push na `main` roda os testes e, se passarem, publica no Cloudflare
Pages (`.github/workflows/deploy.yml`). Dá para rodar à mão também:
**Actions → Deploy → Run workflow**. Em outros branches e em pull
requests roda só o CI (`.github/workflows/ci.yml`), sem publicar.

| Job | Onde | O que faz |
| --- | --- | --- |
| `testes` | Windows | `tests\rodar.ps1`, todos os casos, no Edge headless |
| `montagem` | Linux | `scripts/montar.sh`, os testes do login (`tests/servidor.test.mjs`) e compila `functions/_middleware.js` |
| `deploy` | Linux | só na `main`, depois dos dois acima |

O deploy monta `dist/` com `scripts/montar.sh` (só as páginas, `css/`,
`js/` e `_headers` — README, TODO e `tests/` não vão para o ar), cria o
projeto no Pages e o KV das tentativas de login se não existirem, confere
os segredos do login e roda `wrangler pages deploy` a partir da raiz, que
é o que faz o `functions/` subir junto.

Configuração, uma vez, no GitHub: **Settings → Secrets and variables →
Actions**.

| Secret | Valor |
| --- | --- |
| `CLOUDFLARE_ACCOUNT_ID` | painel do Cloudflare → Workers & Pages → Account ID (à direita) |
| `CLOUDFLARE_API_TOKEN` | painel → My Profile → API Tokens → Create Token → Custom token, permissões **Account → Cloudflare Pages → Edit** e **Account → Workers KV Storage → Edit** |
| `ACTA_USUARIO`, `ACTA_SENHA` | o login do site (ver "Login" abaixo). Cada deploy os grava no projeto. Se não estiverem aqui, valem os que já estão no projeto; se não estiverem em lugar nenhum, o deploy falha. |

O projeto se chama `acta` no Pages; para outro nome, crie a variável
`CLOUDFLARE_PAGES_PROJECT` (aba *Variables*, mesma tela).

**Se o projeto já estava ligado ao GitHub pelo painel do Cloudflare**,
desligue os builds automáticos dele (Settings → Builds → Branch control)
e apague o comando de build antigo: senão cada commit é publicado duas
vezes, e a versão do painel sobe sem passar pelos testes. O deploy avisa
com um *warning* quando encontra o projeto nesse estado.

Para publicar do próprio computador:

```sh
scripts/montar.sh
npx wrangler@4.173.1 pages deploy dist --project-name acta --branch main
```

(o `id` do KV no `wrangler.toml` precisa ser o de verdade antes — ver o
comentário no arquivo.)

## Login

O site inteiro fica atrás de uma tela de login (`/entrar`), feita pelo
`functions/_middleware.js`, que roda antes de qualquer arquivo ser
servido. Sem sessão, quem abre uma página vai para o login e volta para
ela depois de entrar; qualquer outro arquivo responde 401. O botão
**Sair** fica no cabeçalho, ao lado do tema (montado pelo
`js/comum/nav.js`).

**Segredos** — ficam no projeto do Cloudflare Pages, nunca no
repositório (que é público):

| Secret | O que é |
| --- | --- |
| `ACTA_USUARIO` / `ACTA_SENHA` | o login. O deploy copia dos secrets do GitHub de mesmo nome. |
| `ACTA_SEGREDO` | a chave das sessões. O deploy gera sozinho, na primeira vez, e ele não passa pelo GitHub. |

Faltando qualquer um dos três, ninguém entra: a resposta é 503 em toda
rota. Nunca o site aberto por esquecimento de configuração.

**Trocar a senha** — mude `ACTA_SENHA` no GitHub e rode o deploy. Todas
as sessões abertas caem na hora, porque a chave do cookie é derivada da
senha. Para derrubar as sessões sem trocar a senha, apague `ACTA_SEGREDO`
no painel do Pages (Settings → Variables and Secrets) e rode o deploy:
ele gera outro.

**O que protege o quê** (detalhes no cabeçalho de `servidor/sessao.js`):

- **Sessão** — cookie `__Host-acta-sessao`, `HttpOnly` (o JavaScript da
  página não o lê), `Secure`, `SameSite=Strict`, válido por 12 horas. É
  assinado com HMAC-SHA256; não há sessão guardada em servidor, e mexer
  em qualquer caractere (inclusive na validade) o invalida.
- **Senha** — comparada em tempo constante, usuário e senha sempre os
  dois, sem curto-circuito. A mensagem de erro não diz qual dos dois
  errou.
- **Força bruta** — 5 erros em 15 minutos bloqueiam o endereço (o IPv4,
  ou o /64 inteiro do IPv6) até a janela acabar, mesmo com a senha
  certa. A contagem fica no KV `acta-tentativas`; o endereço não é
  gravado, só um HMAC dele.
- **CSRF** — `POST /entrar` e `POST /sair` só são aceitos vindos de uma
  página do próprio site (cabeçalho `Origin`). Sair não existe por GET.
- **Redirecionamento** — o "volta para onde ia" só aceita caminho do
  próprio site; `//outro.site` e afins viram `/`.
- **A tela** — vem com Content-Security-Policy estrita (nada de outra
  origem; scripts e estilos só com o nonce daquela resposta), não pode
  ser posta num `<iframe>` e não fica em cache.

Os testes do login estão em `tests/servidor.test.mjs`, no Node, sem
dependência:

```sh
node --test tests/servidor.test.mjs
```

Para rodar o site com o login de verdade na máquina, crie um `.dev.vars`
na raiz (já está no `.gitignore`) com os três segredos e use o
`wrangler pages dev`:

```sh
scripts/montar.sh
npx wrangler@4.173.1 pages dev dist
```

A suíte do navegador (`tests/rodar.ps1`) serve os arquivos direto, sem o
middleware, e por isso não precisa de login.

## Conversor de mídia (`conversor.html`)

Converte áudio/vídeo/imagem e comprime vídeo ou áudio, tudo processado
**no navegador** via
[ffmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm) — nenhum arquivo
é enviado a servidor algum, igual ao gerador de ocorrências.

**Três arquivos de JavaScript, e a ordem no HTML importa** (regras, motor,
página):

| Arquivo | O que faz | Conhece… |
| --- | --- | --- |
| `js/conversor/regras.js` | Configuração, planejamento de tamanho-alvo, estimativa, leitura do log do `ffmpeg -i`. | nada — nem DOM, nem ffmpeg, nem rede |
| `js/conversor/motor.js` | Baixa o núcleo do ffmpeg, monta os `blob:`, carrega a instância, roda comandos. Mais o diagnóstico do carregamento. | o ffmpeg |
| `js/conversor/conversor.js` | As operações (as linhas de comando de cada opção) e a interface. | tudo |

A separação existe pelo `regras.js`: as decisões mais delicadas da
ferramenta são aritmética — quanto de bitrate cabe num alvo, quando
encolher a imagem em vez de insistir na resolução, se a conversão vale a
pena — e, dentro de três mil linhas de interface, não havia como
exercitá-las sem abrir a página e converter um arquivo. Agora
`tests/casos/conversao.js` chama a função e confere o número.

O `motor.js` recebe por parâmetro quem acompanha o carregamento, e expõe
o andamento de um encode pelo objeto `ganchos` (`ganchos.progresso`,
`ganchos.log`). Quem escreve um gancho limpa no `finally`: gancho vivo
depois do trabalho faz a barra de um arquivo mexer com o log do próximo.

- **`conversor.html`** / **`css/conversor.css`** / **`js/conversor/conversor.js`** —
  markup, estilo e lógica da página. As regras partiram do script Python
  homônimo (a tabela de crf/resolução/fps/áudio por nível na opção 9, a
  padronização de extensões) e se afastaram delas onde o navegador ou o
  uso pediram. A opção 9 aceita vídeo **ou** áudio: o tipo
  é detectado pela extensão e só os campos daquele tipo aparecem, e apenas
  no nível "Personalizada".

  A opção 9 processa uma **fila**: vários arquivos, um após o outro, na
  mesma instância do motor. A seleção tem de ser homogênea (só vídeos ou
  só áudios) — as tabelas de nível são diferentes entre os dois tipos e os
  campos manuais da tela são de um tipo só, então misturar produziria uma
  tela falando de duas coisas ao mesmo tempo. Duas coisas continuam sendo
  do **primeiro** arquivo da fila: o painel "Arquivo original" (a sonda é
  cara demais para rodar em todos antes de começar) e, por consequência,
  os atalhos de fração. O corte de trecho só aparece com um arquivo
  selecionado: os mesmos segundos aplicados a uma fila inteira quase nunca
  são o que se quer, e não haveria como validar o intervalo contra
  durações diferentes.

  **As conversões 1, 2 e 3 já saem comprimidas** (`CONVERSAO_VIDEO`,
  `CONVERSAO_AUDIO`, `QSCALE_JPEG_90`). O sistema de destino aceita no
  máximo 20 MB por arquivo, e entregar um MP4 remuxado de 300 MB seria
  devolver o problema ao usuário. Os números são **teto, nunca alvo**:
  nenhuma delas sobe bitrate, sample rate ou resolução acima do que o
  arquivo já tem.

  - **Áudio → MP3** em 128 kbps e 32 kHz, cada um limitado ao que o
    original tiver. Um `.mp3` de entrada continua passando intacto:
    recomprimi-lo atingiria também as opções 4 e 8, que varrem pastas
    inteiras.
  - **Vídeo → MP4** em CRF 23, preset medium, com AAC 128 kbps a 32 kHz.
    Antes de recomprimir, `estimarConversaoVideo` calcula quanto essa
    linha de base produziria; se der **maior** que o original — vídeo
    curto, já comprimido, ou de bitrate baixo —, o arquivo é apenas
    remuxado, porque recomprimir ali seria perder qualidade para ganhar
    tamanho. Um vídeo que não é h264 é recodificado de qualquer jeito, já
    que copiar não é opção.
  - **Imagem → JPG** em qscale 3. O mjpeg do ffmpeg não conhece a escala
    0–100 do libjpeg: o que ele aceita é o qscale, de 2 (melhor) a 31
    (pior), e o degrau 3 é o equivalente prático de "qualidade 90". O 2,
    usado antes, fica em ~93/95 e praticamente não comprime. Um `.jpg` de
    entrada continua passando intacto, pelo mesmo motivo do `.mp3`.

  Além das opções herdadas do script Python, existem duas locais:

  - **6 — extrair áudio de vídeo** (`extractAudioFile`): `-vn` mais
    libmp3lame em `-q:a 2`, e não `-q:a 0` como na opção 1, porque a
    origem é uma faixa já comprimida dentro do vídeo — o ajuste mais
    caprichado gastaria o dobro do espaço guardando fielmente o ruído da
    compressão anterior. Vídeo sem faixa de áudio recebe essa frase, em
    vez do código de erro cru do ffmpeg.
  - **7 — extrair quadro** (`extractFrameFile`): `-ss` antes do `-i`
    (mesmo motivo do corte) mais `-frames:v 1`. O instante aceita `90`,
    `1:30` ou `1:02:03` e vale para todos os vídeos selecionados. Um
    instante além do fim do vídeo **não** é erro para o ffmpeg: ele
    termina em paz sem escrever quadro nenhum, então é a leitura da saída
    que decide se deu certo.

  **Nível "Tamanho-alvo"** (nível 6 da opção 9): em vez de escolher a
  qualidade e descobrir o tamanho, o usuário diz quanto o arquivo pode
  ocupar e `planejarAlvo`/`planejarAlvoAudio` derivam o bitrate. O teto
  vale **por arquivo** da fila, não para o lote. O orçamento é repartido
  com o áudio primeiro (no máximo um quinto, nunca acima do original),
  porque é a parte que não se comprime bem; o que sobra vai para o vídeo,
  em ABR de uma passada com `-maxrate`/`-bufsize` — duas passadas seriam
  mais exatas, mas dobrariam um encode que aqui já é lento. Se o bitrate
  resultante não sustentar a resolução original (menos de 0,04 bit por
  pixel por quadro), a imagem desce pela escada de larguras: com pouco
  bitrate, uma imagem menor e nítida serve melhor que a original cheia de
  blocos. E quando nem o bitrate mínimo utilizável cabe no alvo, o encode
  segue no mínimo e o arquivo sai maior que o pedido — a estimativa avisa
  antes, e o console repete na hora. Devolver um borrão do tamanho certo
  seria pior.

  A saída é sempre **H.264 e MP3**, por decisão de compatibilidade: parte
  das máquinas que abrem esses arquivos é modesta, e formatos mais
  eficientes (o build tem `libx265` e `libopus` habilitados) custariam
  conversão mais lenta e arquivo que não abre em todo lugar.

  Nesse nível aparece também o painel "Arquivo original" (resolução, fps,
  sample rate e bitrate do áudio) e os atalhos 2/3, 1/2 e 1/3 ao lado dos
  campos de largura, fps e bitrate. A resolução sai na hora, do elemento
  `<video>` nativo; os demais exigem a sonda do ffmpeg
  (`carregarInfoDetalhada`), então **entrar em "Personalizada" carrega o
  motor** — é o único jeito de saber fps e bitrate reais, e a sonda fica
  guardada em `estado.info` para a compressão não repetir o trabalho.

  O sample rate é uma escolha fechada (original / 32k / 24k / 16k) em vez
  de campo livre, para não haver como digitar um valor que o encoder
  recuse. Nos presets de áudio, `compressionLevel` faz o papel que o
  `preset` faz no vídeo: o libmp3lame não conhece `-preset` (isso é do
  x264), e o equivalente é `-compression_level`, a escala de qualidade do
  LAME, em que 0 é o mais lento e caprichado e 9 o mais apressado. Nos campos cujo rótulo diz "vazio = original" (largura e fps), o
  botão "original" limpa o campo em vez de escrever um número: gravar 30
  num vídeo de 29,97 seria reamostrar disfarçado de "sem mudança".
- **Corte de trecho** (opção 9, qualquer nível): `-ss` entra **antes** do
  `-i` para o seek ser rápido, e a janela é fechada com `-t` (duração) em
  vez de `-to`, porque `-ss` de entrada combinado com `-t` de saída se
  comporta igual em qualquer versão do ffmpeg. Os campos aceitam `90`,
  `1:30` ou `1:02:03`; a duração vem dos metadados nativos, então a
  validação não depende de carregar o motor.
- **Andamento da compressão** vem de `-progress pipe:1`
  (`ARGS_PROGRESSO`), e não do evento `progress` do ffmpeg.wasm. Este core
  **não** emite esse evento: `receiveProgress` existe no glue JS mas o
  símbolo não está no `.wasm`, então o C nunca o chama. Confirmado em
  campo — o diagnóstico mostrava `eventos progress: 0` com 29 linhas de
  log recebidas.

  Também não adianta parsear a linha de estatística normal do ffmpeg
  (`frame= … time= …`): ela termina em `
`, e o Emscripten só entrega ao
  logger quando encontra `
`, então fica presa no buffer o encode
  inteiro. Já os blocos do `-progress` são `chave=valor` terminados em
  newline e chegam na hora; deles saem `out_time_us` (microssegundos) e
  `speed`. A fração é calculada contra a duração que **nós** conhecemos,
  porque a do próprio ffmpeg ignoraria o corte.

  `execCompressao` protege esse experimento: se o comando falhar **com**
  `-progress pipe:1`, ele repete uma vez sem — nem todo core abre esse
  pipe, e é melhor perder a barra do que perder a conversão. Dando certo
  na segunda, o `-progress` fica desligado pelo resto da sessão.

  Há um heartbeat de 1 s para o tempo decorrido seguir andando, e as
  métricas (tempo processado, fonte, contagem de eventos e linhas,
  velocidade) saem no console a cada 5 s.
- **AV1 não é decodificável aqui.** O `@ffmpeg/core-mt` 0.12.10 é
  compilado sem `libdav1d`, `libaom` e `libgav1` (confere na linha de
  `configuration` do `.wasm`); sem elas o decoder `av1` do ffmpeg é só um
  invólucro para aceleração de hardware, inexistente em WebAssembly.
  `problemaDeCodec()` barra esses arquivos com uma explicação em vez de
  deixar o ffmpeg morrer no meio.

  Isso importa porque a opção 2 fabricava esses arquivos: o `-c copy` cego
  empacotava um webm de AV1 (o que o yt-dlp baixa do YouTube) dentro de um
  MP4, gerando algo que este próprio motor não reabria. Agora
  `convertVideoFile` sonda antes e escolhe: `-c copy` quando é
  h264 + aac/mp3, copiar só o vídeo quando o áudio não serve, e
  recodificação completa para H.264 + AAC no resto — coerente com a regra
  de sair sempre em H.264/MP3.
- **Quando o ffmpeg falha, as últimas 40 linhas do log vão para o
  console** (`despejarCauda`), junto de uma tradução da causa quando
  reconhecida (`explicarFalha`). É onde a razão aparece, e antes elas eram
  descartadas — restava só um código de saída sem explicação. A sonda é a
  exceção: ela sai com código 1 de propósito, e passa `falhaEsperada`.
- **Prévia** ao lado de cada botão Baixar: abre o arquivo convertido num
  modal e pede tela cheia. `requestFullscreen()` só vale dentro do gesto
  do usuário — daí ser chamado direto no clique; se o navegador recusar, o
  modal continua servindo como visualização em janela.
- **`js/conversor/zip.js`** — escritor de ZIP mínimo (método STORE, sem ZIP64) usado
  pelo botão "Baixar tudo". Não usa biblioteca externa: os arquivos de
  saída já são comprimidos, então deflate não traria ganho.
- **`js/conversor/vendor/ffmpeg/`** — só o carregador do `@ffmpeg/ffmpeg`
  (`ffmpeg.js` + `814.ffmpeg.js`, 7,6 KB somados). **Precisa continuar
  local**: o `ffmpeg.js` deriva a URL do worker `814.ffmpeg.js` do
  `document.currentScript.src` e chama `new Worker()` com ela — e o
  construtor `Worker` recusa qualquer URL de outra origem, independente de
  CORS ou CORP. Servir esses dois de um CDN quebra com `SecurityError`.
- **Núcleo do ffmpeg — vem do jsDelivr, não do repo.** `ffmpeg-core.js`,
  `ffmpeg-core.wasm` (32 MB) e `ffmpeg-core.worker.js` são buscados de
  `cdn.jsdelivr.net/npm/@ffmpeg/core-mt@<versão>/dist/umd/` com `fetch()`
  e convertidos em `blob:` URLs antes de irem para o `ffmpeg.load()` — ver
  `ARQUIVOS_CORE` (em `js/conversor/regras.js`) e
  `baixarCoreComoBlobURLs` (em `js/conversor/motor.js`).

  As três **têm** de virar `blob:`, e não ir como URL do CDN direto,
  porque o Emscripten cria os workers de pthread com
  `new Worker(workerURL)` — mesma restrição de origem acima. Um `blob:`
  URL pertence à nossa origem e passa. De quebra, buscar por conta própria
  mantém a barra de progresso e o cache.

  Isso funciona porque o jsDelivr responde com
  `access-control-allow-origin: *` (o `fetch` passa) e
  `cross-origin-resource-policy: cross-origin` (satisfaz o COEP
  `require-corp`). O `fetch` vai com `credentials: "omit"`: nada do login
  deste site tem por que ir para outra origem, e credenciais para uma
  origem que responde `ACAO: *` quebrariam o CORS.
- As URLs passadas ao `ffmpeg.load()` precisam ser **absolutas**. Elas são
  repassadas ao worker `814.ffmpeg.js`, que faz `importScripts(coreURL)`;
  lá dentro um caminho relativo resolveria contra a pasta do worker, não a
  da página. Hoje isso está garantido por serem `blob:`. Como o `ffmpeg.js`
  não escuta o evento `error` do worker, uma falha assim não vira exceção —
  o `load()` só nunca responde. Daí o teto de tempo (`TIMEOUT_LOAD_MS`) e a
  instrumentação do construtor `Worker` em `js/conversor/motor.js`.
- Os arquivos do núcleo ficam no Cache API sob a chave `acta-ffmpeg-v2`,
  então o download de 32 MB só acontece na primeira visita. Ao trocar a
  versão do ffmpeg, mude também esse nome de cache para invalidar o antigo.
- **`_headers`** / **`functions/_middleware.js`** — habilitam
  `Cross-Origin-Opener-Policy: same-origin` e
  `Cross-Origin-Embedder-Policy: require-corp` em **todas** as rotas,
  necessário para o core multi-thread (`SharedArrayBuffer`).

  O escopo é o site inteiro, e não só a página do conversor, porque o
  ffmpeg cria workers dedicados (`814.ffmpeg.js` e os workers de pthread
  do Emscripten): quando o documento que os cria é isolado, o próprio
  script do worker precisa vir com COEP, senão o `new Worker()` falha com
  um evento de erro **vazio**. Isso é seguro porque nenhuma página do site
  embute recurso de outra origem.

Limitações herdadas de rodar no navegador (sem acesso a disco): a opção 5
(padronizar extensões) não renomeia o arquivo original no disco do
usuário — ela gera uma cópia com o nome corrigido, disponível para
download, como todas as outras opções. Em navegadores com a File System
Access API (Chromium), o botão "Salvar numa pasta…" grava as saídas
direto numa pasta escolhida; nos demais resta o "Baixar tudo (.zip)".

Outras limitações: `.heic` **não** está na lista de imagens suportadas
porque o build padrão do `@ffmpeg/core-mt` não traz decodificador HEIC. E
o ffmpeg.wasm carrega o arquivo inteiro no heap do WebAssembly, então
arquivos acima de ~500 MB podem estourar a memória da aba — a página
avisa quando isso é provável.

### Atualizando o ffmpeg.wasm

São duas metades, atualizadas separadamente.

**O núcleo (jsDelivr).** Basta editar `CDN_CORE` em `js/conversor/regras.js`
apontando para a nova versão de `@ffmpeg/core-mt` e atualizar os `bytes`
de cada arquivo em `ARQUIVOS_CORE`. Esses tamanhos estão declarados
porque o jsDelivr responde em chunks, sem `Content-Length`, e sem eles a
barra de progresso perde o denominador; o código avisa no console se um
valor declarado divergir do que o servidor mandar. Para conferir:

```
for f in ffmpeg-core.js ffmpeg-core.wasm ffmpeg-core.worker.js; do
  curl -sS -o /tmp/$f "https://cdn.jsdelivr.net/npm/@ffmpeg/core-mt@0.12.10/dist/umd/$f"
  echo "$(stat -c%s /tmp/$f) $f"
done
```

Fixe sempre uma versão exata (nunca `@latest`): a URL vira imutável e o
CDN pode cacheá-la para sempre. Bump também `CACHE_MOTOR`.

**O carregador (local).** Só se você quiser subir a versão do
`@ffmpeg/ffmpeg`:

```
npm pack @ffmpeg/ffmpeg@0.12.15
```

e copie `dist/umd/ffmpeg.js` e `dist/umd/814.ffmpeg.js` para
`js/conversor/vendor/ffmpeg/` (o nome do segundo arquivo muda de versão para
versão — copie o que estiver em `dist/umd/` além de `ffmpeg.js`).
Mantenha as versões do carregador e do núcleo compatíveis entre si.

**Contrapartida de usar CDN.** O conversor passa a depender de o
`cdn.jsdelivr.net` estar acessível — em rede restrita que bloqueie o CDN,
o motor não carrega (o console mostra a falha de `fetch`). Foi uma
troca deliberada por não carregar 32 MB no repositório e por escapar do
limite de 25 MiB por arquivo do Cloudflare Pages, que antes obrigava a
quebrar o `.wasm` em partes.

## Transcrição de áudio (`transcricao.html`)

Transcreve áudio e vídeo em português com o Whisper, rodando dentro do
navegador via [transformers.js](https://huggingface.co/docs/transformers.js).
O áudio não sai da máquina; o que vem da rede é a biblioteca (jsDelivr) e
o modelo (Hugging Face), guardados no cache do navegador.

- **`js/transcricao/transcricao.js`** — a página. A decodificação do áudio é feita
  pela Web Audio API, não pelo ffmpeg: o Whisper quer amostras em 16 kHz
  mono, que é exatamente o que sai de um `OfflineAudioContext`, e assim
  esta página não carrega os 32 MB do motor de conversão. O preço é que o
  navegador não abre `.mkv`, `.avi` nem `.wma` — para esses, a página
  manda extrair o áudio no conversor (opção 6) e voltar.
- **`js/transcricao/worker.js`** — a inferência. Roda em worker porque
  ocupa a thread por minutos: na página, a aba congelaria inteira.
  **Precisa continuar local** — o construtor `Worker` recusa URL de outra
  origem, a mesma restrição já documentada para o carregador do ffmpeg. O
  que vem do CDN é a biblioteca, importada de dentro do worker, e
  `import` cruza origem sem problema quando o servidor manda CORS.

**Como as threads funcionam aqui.** O onnxruntime-web cria as threads de
pthread com `new Worker(new URL(import.meta.url), …)`. Se o `.mjs` do
runtime vier direto do jsDelivr, `import.meta.url` é a URL do CDN e o
navegador recusa — `SecurityError: Script at 'https://cdn.jsdelivr.net/…'
cannot be accessed from origin`, confirmado em teste. Não há fallback
para blob nesse build.

A saída é a mesma do núcleo do ffmpeg: o worker baixa
`ort-wasm-simd-threaded.jsep.mjs` e o `.wasm` por conta própria e os
entrega como `blob:` URLs, via
`env.backends.onnx.wasm.wasmPaths = { mjs, wasm }`. Um blob pertence à
nossa origem, então `import.meta.url` passa a ser um blob e as threads
nascem sem reclamação. Os dois arquivos ficam no Cache API sob
`acta-ort-v1` — ao trocar a versão da biblioteca, troque também esse nome.

São usadas até quatro threads (`TETO_THREADS`), conforme
`hardwareConcurrency`. Se qualquer parte disso falhar, o worker refaz o
carregamento com uma thread e os caminhos padrão, e avisa a página, que
diz no fim em quantas threads rodou. Perder velocidade é melhor que
perder a transcrição.

Modelos oferecidos, com o tamanho somado do codificador e do decodificador
quantizados em 8 bits: `whisper-tiny` (~41 MB), `whisper-base` (~77 MB,
padrão) e `whisper-small` (~249 MB). Ao trocar de modelo, confira os
tamanhos de novo — é por esse número que o usuário decide se espera.

As buscas ao Hugging Face passam sob COEP porque o `huggingface.co`
devolve a origem que pediu no `Access-Control-Allow-Origin`, e o COEP
`require-corp` exige CORP **ou** CORS; um `fetch` em modo cors satisfaz.

## Orientações ao comunicante (`orientacoes.html`)

Monta a folha de "o que fazer agora" para imprimir e entregar. Cobre o que
não cabe no texto da ocorrência e é justamente o que se esquece no caminho
de casa: bloquear IMEI, pedir o MED do Pix, preservar imagens de câmera
antes de serem sobrescritas, prazo de representação.

- **`js/orientacoes/dados.js`** — todo o conteúdo, com o formato explicado
  no cabeçalho do arquivo: itens comuns a qualquer registro, mais um bloco
  por tipo de fato, com subtipos (escolha única) e situações adicionais
  (marcáveis em conjunto). Um item pode declarar `prazo`, que vira
  etiqueta ao lado da frase.
- **Regra geral com exceção: `omitirCom`.** Um item do tipo pode declarar
  `omitirCom: "<chave de um extra>"`, e sai da folha quando aquele extra é
  marcado — o extra traz a sua versão. É o caso da ameaça: em regra,
  representação em seis meses; na violência doméstica contra a mulher, a
  ameaça é incondicionada (art. 147, § 2º, do CP) e o prazo de
  representação ou queixa é de um ano (art. 103, parágrafo único). Sem
  isso a folha saía com as duas frases, e a pessoa levava o prazo errado
  impresso ao lado do certo. Chave que não é extra do tipo dá aviso no
  console e falha no teste.
- **`js/orientacoes/orientacoes.js`** — só monta e imprime; não tem conteúdo próprio.
- A regra de escrita: imperativo, endereçado a **quem leva o papel**
  ("Peça ao banco…"), não ao policial que atende.
- **É papel.** A folha é impressa pelo agente e entregue em mãos — o
  site inteiro é interno, e o comunicante nunca o acessa. Então nada de
  "clique", endereço de site curto o bastante para se digitar à mão,
  telefone junto sempre que houver, e login declarado onde existir
  (Registrato e Celular Seguro pedem conta gov.br; consumidor.gov.br pede
  cadastro). Esbarrar num login inesperado, sozinho, é onde a pessoa
  desiste.
- **E sempre pós-registro.** A folha só existe depois do BO, então
  orientação do momento do fato ("anote a placa do outro condutor",
  "fotografe antes de remover os veículos") nasce vencida: ou a pessoa
  fez, e a linha é ruído, ou não fez, e a folha só lhe informa uma perda.
  Todo item tem de caber em "dá para fazer hoje" — inclusive levar à
  delegacia o que ficou de fora do registro, que é a forma pós-BO de
  quase toda orientação de preservar prova.
- A impressão sai só com a folha — menu, botões e avisos ficam de fora
  pelo `@media print` de `css/ferramentas.css`.

### A folha impressa

Uma seleção cheia de estelionato passa de três páginas, e aí três coisas
precisam valer:

- **O nome repete no alto de cada página**, sem número nem data — quem
  recebe folhas soltas precisa saber de onde cada uma veio. Número e data
  ficam só na primeira: repeti-los sugeriria três boletins.
- **Nada de item cortado.** Um item que começa no pé de uma página e
  termina na seguinte faz a pessoa ler o começo, virar a folha e perder o
  prazo que estava no fim. `break-inside: avoid` no `li`.
- **Título não se separa do primeiro item**, via `break-after: avoid`:
  "Em qualquer registro" sozinho no pé da folha não é título de nada. O
  grupo em si pode quebrar — impedir isso empurraria dez itens inteiros
  para a folha seguinte e deixaria meia página em branco.

**Por que a folha é uma `<table>`.** O cabeçalho que repete mora num
`<thead>`, e `display: table-header-group` é a única forma garantida por
especificação de repetir algo no alto de cada página impressa. Na tela a
tabela vira blocos por CSS, então o layout é o de sempre.

Duas coisas foram testadas imprimindo em PDF, e as duas falharam antes de
funcionar: `position: fixed` (que o Chromium também repete) foi parar no
rodapé e atropelou o texto; e a tabela com **uma única linha** não repetiu
cabeçalho nenhum, porque o Chromium não fragmenta uma linha mais alta que
a página. Daí haver um `<tr>` por grupo. Para conferir depois de mexer:

```powershell
msedge --headless=new --no-pdf-header-footer --print-to-pdf=folha.pdf `
  "http://localhost:8731/orientacoes.html?tipo=estelionato&extras=coleta_dados,clonagem_whatsapp,acesso_remoto,uso_do_nome"
```

### Outras orientações

Uma seção de caixas de texto que entram na folha como um grupo igual aos
outros — mesmo título em versão, mesma numeração, mesmas regras de
quebra de página. Ficam **depois** do que veio de `dados.js` e **antes**
de "Em qualquer registro": são o mais específico que a folha tem, valem
para aquele caso e mais nenhum. Quem recebe o papel não precisa saber o
que saiu do sistema e o que o atendente escreveu.

Enter abre a próxima orientação em vez de quebrar linha dentro da atual:
a folha numera um item por caixa, e uma quebra de linha ali viraria um
espaço no papel, sem aviso.

Duas ausências de propósito: **não vai para a URL** (o endereço existe
para ser guardado e reaberto no fato que se atende toda semana — texto de
um caso só não tem o que fazer ali) e **não sobrevive a um F5** (guardar
seria pior: orientação escrita para uma pessoa reaparecendo na folha da
próxima é exatamente o erro que ninguém confere antes de entregar).

Com o que está escrito e nenhum fato marcado, a folha já existe — serve
ao tipo de ocorrência que ainda não tem folha própria. O que é escrito
duas vezes, porém, já é conteúdo: o lugar dele é `js/orientacoes/dados.js`.

### Número da ocorrência

Um campo na página recebe só o sequencial; o resto do formato é sempre o
mesmo e sai montado: `48271/2026/100930`. O ano é o corrente e
`CODIGO_UNIDADE`, em `js/orientacoes/orientacoes.js`, é o da delegacia —
mudou de unidade, muda ali. Vazio, imprime a linha para preencher à
caneta, como antes.

A data é sempre a de **hoje**, e não a do fato nem a do registro: o que
ela data é a folha entregue agora. Recalculada também no `beforeprint`,
que pega o Ctrl+P e a página que virou a noite aberta.

## Perguntas de atendimento (`roteiro.html`)

Escolhe-se o fato e saem as perguntas suplementares daquele fato, mais as
que valem para qualquer atendimento. Conteúdo em
**`js/roteiro/dados.js`**; a página só escolhe e desenha.

**A ferramenta se chama Perguntas; o arquivo, não.** `roteiro.html`,
`js/roteiro/` e as classes `.roteiro-*` ficaram com o nome antigo, de
propósito: o nome do arquivo é a URL do site, e há atalho salvo apontando
para ela — é a mesma razão pela qual nenhuma página da raiz muda de nome.
Quem procura "roteiro" no código acha a ferramenta; quem lê "Perguntas"
na tela acha a mesma coisa. No dia em que a URL valer a troca, o caminho
é renomear **e** deixar um `roteiro.html` de uma linha redirecionando,
não renomear e torcer.

**É o inverso das orientações.** A folha de orientações é o papel que o
comunicante leva embora, escrita para ele. Isto fica na tela e é escrito
para quem atende. Por isso as duas páginas se linkam: são o mesmo
atendimento, vistos dos dois lados do balcão — e a ponte é a chave
`orientacoes` do fato, com uma conferência na carga de que a folha
apontada existe. A tipificação guarda a mesma chave e faz a mesma
conferência, mas hoje não mostra o link.

**O que entra na lista, e o que não entra.** Quem usa já sabe atender, e
uma lista que começasse por "pergunte o nome da vítima" seria fechada no
primeiro dia. Entra só a pergunta que muda alguma coisa: a tipificação
("a arma foi vista ou só mencionada?"), a providência de hoje ("ele tem
acesso a arma de fogo?") ou a diligência que amanhã já não dá para fazer
("há câmera na via? quem guarda a imagem?"). Se a resposta não muda nada,
a pergunta não pertence à lista — o valor dela está em ser curta o
bastante para se ler inteira, de pé, com alguém esperando.

Cada pergunta pode trazer uma `nota`, que é **o porquê**: o que aquela
resposta muda. É a metade que faz a lista valer — sem ela, "houve
estrangulamento?" é mais uma pergunta; com ela, é a pergunta que aponta
risco de feminicídio. Na tela, a nota sai em cinza embaixo da pergunta.

Os `grupos` existem porque a lista da violência doméstica tem quinze
perguntas, e quinze itens corridos não se leem em pé. E o estado vai para a
URL (`?fato=violencia_domestica`), para se salvar o atalho do fato que se
atende toda semana.

**É apoio de memória, não protocolo**, e a página diz isso: não substitui
procedimento da unidade nem o que a autoridade determinar no caso concreto.

## Transcrição de conversas (`conversas.html`)

Cola-se a exportação do WhatsApp e sai uma transcrição numerada, com os
participantes renomeados, cabeçalho com período e contagem, separador por
dia e anexos assinalados. Substitui a transcrição feita à mão.

- **Vários formatos, tentados em ordem.** A exportação muda conforme o
  sistema e a versão, então `PADROES` é uma lista de expressões, não uma
  só. Uma linha que não casa com nenhuma é tratada como continuação da
  mensagem anterior — é assim que mensagem de várias linhas sobrevive.
- O caractere invisível de direção no começo do padrão de colchetes é a
  marca que o iOS insere em cada linha. Sem ela na expressão, nenhum
  export de iPhone casaria.
- **Renomear participantes é o passo que importa.** Trocar "Maria Silva"
  e "+55 51 9…" por COMUNICANTE e AUTOR é o que transforma um despejo de
  conversa em peça de inquérito.
- **Os avisos do aplicativo não somem por padrão.** "O código de segurança
  mudou" pode significar troca de aparelho, e isso às vezes importa — há
  uma opção para ocultá-los, desmarcada.
- A página diz, na nota de rodapé, o que ela **não** faz: os anexos não
  vêm na exportação, mensagens apagadas antes dela não existem no
  arquivo, e formatar um texto apresentado pela parte não o autentica.

## Conferidor de identificadores (`conferidor.html`)

Roda todos os verificadores sobre o mesmo valor e diz o que ele pode ser.
É de propósito: no balcão chega um número solto, e "isto passa como IMEI e
não passa como CPF" resolve mais do que exigir que a pessoa escolha o tipo
antes de colar.

- **`js/comum/identificadores.js`** — a aritmética, com o contrato
  `{ ok, motivo }`. Separado de `validadores.js` porque tem dois
  consumidores com necessidades diferentes: o questionário quer uma
  mensagem para o campo, o conferidor quer o veredito de todos os tipos.
  `validadores.js` passou a delegar para cá, então CPF, CNPJ, IMEI e placa
  têm uma implementação só.
- **RENAVAM e CNH ficaram de fora** de propósito: circulam versões
  conflitantes do algoritmo de cada um, e um "inválido" errado num
  documento verdadeiro é pior que não ter a conferência.
- **Sobre o chassi:** o dígito verificador do VIN é obrigatório na América
  do Norte e **opcional** no resto do mundo. Um VIN brasileiro típico não
  fecha, e isso não é indício de adulteração — a página diz isso na cara,
  porque a conclusão contrária seria grave.

## Consulta de tipificação (`tipificacao.html`)

Tabela pesquisável por nome do fato, artigo ou pela palavra que a pessoa
usou ao contar. Alimentada por **`js/tipificacao/dados.js`**, um array de
objetos com o formato documentado no cabeçalho do arquivo — acrescentar um
fato é uma entrada nova, e nada na página precisa ser tocado.

A tabela tem 329 fatos. Cobre o Código Penal (sem os artigos revogados e
os que quase nunca chegam ao balcão), a Lei de Drogas, a Lei Maria da
Penha, o ECA e a Lei Henry Borel, e ainda contravenções, trânsito, armas,
facções e milícias (Lei 15.358/2026), racismo, tortura, Estatuto da Pessoa
Idosa, Estatuto da Pessoa com Deficiência, crimes ambientais, abuso de
autoridade, lavagem de dinheiro, crimes contra o sistema financeiro e
crimes eleitorais. Está agrupada por tema (Vida, Honra, Patrimônio —
furto…), e cada grupo ganha uma linha de título na tela. Qualificadoras e majorantes comuns no balcão
têm linha própria, com o inciso (art. 121, § 2º, II; art. 155, § 4º, I),
porque é o inciso que vai para o registro.

O campo `busca` existe porque o nome jurídico raramente é a palavra que a
pessoa usa: quem chega dizendo "mexeram no meu carro" procura por
"arrombamento", não por "furto qualificado". A busca ignora acento e
pontuação, e casa também com o termo colado (`art155` acha `Art. 155`).
Ela alcança ainda a referência, as marcas e o nome curto da lei — "hediondo"
e "maria da penha" acham alguma coisa. Os filtros juntam JECRIM, ação
condicionada ou privada, violência doméstica e uma lei específica.

**O resultado vem por relevância, em três camadas.** Com o texto do artigo
em todas as linhas, "ameaça" achava também o roubo e o estupro ("grave
ameaça" está no dispositivo), e a tabela os mostrava antes da própria
ameaça, só por virem antes no Código. Cada termo é procurado camada por
camada — (0) o nome do fato e a `busca`; (1) artigo, lei, grupo, pena,
marcas e observação; (2) o texto do artigo —, e a linha vale pela pior
camada de que precisou. Dentro de cada camada fica a ordem da tabela, com
os títulos de grupo, e uma linha em itálico separa uma camada da seguinte
("o termo só aparece no texto do artigo"). O termo buscado aparece
realçado onde casou, com o acento original — a busca normaliza letra a
letra, e a posição achada no texto normalizado é a mesma no original.
Quando o termo não está à vista na linha mas está na gaveta, o botão da
gaveta leva o mesmo realce.

**A referência compacta.** Cada entrada traz `ref` no formato dos sistemas
de registro, `Art. 121, §2, II - DL2848` (parágrafo único é `p.u.`; o código
do diploma — DL2848, L11343, L11340, L8069… — vem de
`window.TIPIFICACAO_DIPLOMAS`). Na tela, a coluna mostra só o `artigo` e,
embaixo, o diploma pelo número (`DL 2848`, `L 11343` — o mesmo `codigo`,
com um espaço); clicar no artigo copia a `ref`. A `ref` repete o `artigo`
de propósito, um para ler e o outro para colar, e o teste confere que os
dois apontam para o mesmo dispositivo e que o código bate com o diploma da
entrada.

**Marcas e fiança.** `marcas` põe etiquetas ao lado do nome: hediondo,
equiparado a hediondo, inafiançável e violência doméstica (tipos próprios
da violência contra a mulher). Embaixo da pena, a página deduz quem
arbitra a fiança: termo circunstanciado no JECRIM, delegado até 4 anos de
pena máxima (art. 322 do CPP), juiz acima disso, ninguém nos
inafiançáveis; `fianca: "juiz"` força o juiz quando a lei manda (art. 24-A,
§ 2º, da Lei Maria da Penha). É dedução da pena em abstrato, e a página diz
que concurso de crimes e o art. 324 do CPP mudam a resposta.

**A linha mostra pouco; a gaveta, o resto.** Da `obs` vai para a linha só
a primeira frase — por isso ela é a que mais importa no balcão, e a
citação da lei e a mudança de pena ficam no fim (o teste confere que
nenhuma `obs` abre só com "Lei 15.358/2026."). O resto da observação e o
texto do artigo ficam numa segunda `<tr>`, a gaveta, aberta por "ver mais
e o texto do artigo". O texto é o dispositivo — o caput, ou o parágrafo,
quando a entrada for de um. Escondido porque a tabela existe para *achar*
o artigo: o dispositivo inteiro em toda linha empurraria as outras quatro
colunas para fora da tela. O que estiver escrito ali também entra na
busca, então quem lembra "coisa alheia móvel" e não lembra "furto" acha do
mesmo jeito, só que no fim do resultado.
Quais gavetas estão abertas é lembrado enquanto a página vive — sem isso,
digitar mais uma letra na busca fecharia o artigo recém-aberto, já que a
tabela é redesenhada inteira a cada tecla.

O cabeçalho do `dados.js` traz a regra de ouro: **copiar literalmente do
Planalto**, sem resumir. A página inteira pede para conferir no texto legal
antes de tipificar, e uma paráfrase aqui seria exatamente o que ela manda
evitar. Hoje todas as entradas têm o texto, tirado do texto compilado de
cada lei salvo em `docs/` (fora do git): a redação em vigor de cada
dispositivo, sem as notas de edição do Planalto ("Redação dada pela
Lei…"). Na entrada de um inciso vão a cabeça do caput ou do parágrafo, o
inciso e a pena. O teste confere que o texto abre pelo mesmo dispositivo
da `ref`. O campo continua opcional: entrada sem `texto` continua
servindo, só não mostra o link.

**A prescrição é calculada, não digitada.** A coluna sai da pena máxima em
abstrato pelo art. 109 do CP: uma expressão lê a maior faixa citada no
campo `pena` (`penaMaximaEmMeses`) e a tabela do artigo faz o resto. Assim
não há um segundo campo para manter em sincronia e envelhecer separado do
primeiro. O campo `prescricao` só se escreve quando a fórmula não vale —
crime imprescritível, prazo em lei própria (art. 30 da Lei de Drogas), pena
só de multa (art. 114, I), ou pena que remete a outro tipo. Nas formas
majoradas a `pena` já traz a faixa aumentada ("de 10 anos a 16 anos e 8
meses" no roubo com arma de fogo), e o cálculo acerta sozinho. O que ele
**não** considera está dito na página: as demais causas de aumento e de
diminuição, e o art. 115.

**Esta tabela é digitada à mão e envelhece a cada lei nova.** É um atalho
para lembrar onde procurar, nunca a fonte. A revisão de outubro de 2026
conferiu cada linha contra o texto compilado do Planalto e alcançou as
Leis 14.994/2024 (pacote antifeminicídio), 15.123, 15.134, 15.150, 15.159,
15.160, 15.163, 15.181, 15.190, 15.234, 15.245, 15.280 e 15.299/2025, e
15.353, 15.355, 15.358 (Antifacção), 15.383, 15.384 (vicaricídio), 15.397
(furto, roubo, estelionato e receptação), 15.410, 15.425, 15.438, 15.455,
15.487 e 15.517/2026. A linha cita a lei quando a pena mudou — fato
anterior a ela segue a pena da época.

## Contatos úteis (`contatos.html`)

A agenda que substitui o papel colado na parede: telefone, WhatsApp,
e-mail, endereço e horário, agrupados por categoria e pesquisáveis.
Conteúdo em **`js/contatos/dados.js`**, e a busca é a mesma da tipificação
— termos soltos, sem acento e sem pontuação —, de forma que "legista" acha
o IML e "plantão criança" acha o Conselho Tutelar.

**Copiar é a ação principal, não ligar.** Isto roda num computador de
balcão, onde um link `tel:` não disca nada: o número existe para ser
copiado e digitado no aparelho ao lado, ou colado num despacho. Daí um
botão de copiar por linha, discreto. O WhatsApp é a exceção — ali o link
abre de verdade, montado como `wa.me/<DDI><dígitos>`, com o DDI vindo de
`window.Config.CONTATOS`. Número de três dígitos (190, 193, 180) não vira
link: sem DDD não há como adivinhar a região, e nenhum deles é WhatsApp de
ninguém.

**Cada número pode dizer para que serve.** Órgão com um telefone só não
precisa de explicação; órgão com três precisa, e muito — o 190 e o número
do quartel atendem coisas diferentes, e ligar no errado às 3h da manhã
custa um tempo que ninguém tem. Por isso todo campo de contato aceita
tanto texto solto (`"(51) 3597-0396"`) quanto `{ valor, nota }`, e as duas
formas convivem na mesma lista. A nota sai em cinza ao lado do número,
entra na busca — quem digita "alternativo" acha — e **não** é copiada
junto: o botão copia só o número, que é o que vai ser digitado no aparelho
ao lado.

Todo campo é opcional menos `nome` e `categoria` — melhor uma entrada só
com o telefone do que uma entrada que ninguém cria por faltar o e-mail. Um
cartão por contato, e não uma linha de tabela, porque cada um tem um
número diferente de campos e uma tabela com metade das células vazias é
pior de ler.

**Os números com zeros — `(00) 0000-0000` — são espaço reservado**, e onde
aparece "PREENCHER" o dado ainda não foi cadastrado. Os de três dígitos são
nacionais e já estão certos. A página avisa no console quando um contato
aponta para uma categoria que não existe: sem isso ele sumiria da tela sem
erro nenhum, por não cair em grupo algum.

**Provisório não tem cara de dado.** Na tela, o espaço reservado aparece
como *não cadastrado*, em itálico, e não vira link; o botão de copiar da
linha continua lá, mas avisa "Não cadastrado" em vez de copiar. O risco
nunca foi a página quebrar — era alguém copiar um número que não existe e
discar. A regra (`ehProvisorio()` em `contatos.js`) é a mesma convenção do
cabeçalho do `dados.js`: número só de zeros, ou "PREENCHER".

**Imprimir um contato para entregar.** Cada cartão tem um "imprimir", que
abre no próprio cartão uma caixa por parte do contato — horário, cada
número com a sua nota, e-mail, endereço, observação —, todas marcadas.
Desmarca-se o que não interessa a quem vai levar (o ramal interno, o e-mail
da vara) e imprime-se o resto. A parte provisória nem pode ser marcada:
papel entregue com número inexistente é pior que papel nenhum. Sai só
aquele contato, em letra grande, num quadro tracejado para recortar, com
"Entregue em {data}" e o aviso de `Config.CONTATOS.AVISO_IMPRESSO`. Quem
decide o que sai no papel é a classe `imprimindo-contato` no `<body>`:
sem ela — o Ctrl+P sem cartão escolhido —, a impressão continua sendo a
agenda inteira. Com um painel aberto, o Ctrl+P imprime o contato, como o
botão.

**Agenda desatualizada custa mais caro que agenda nenhuma**, porque quem
liga acredita nela. Está dito na própria página, endereçado a quem usa.

## Anotações para imprimir (`anotacoes.html`)

A estante de papéis da unidade: o formulário que se preenche à caneta, a
folha que se entrega no balcão, a cola que fica na parede. Um cartão por
PDF, agrupado por categoria, com o título, a descrição e quantas páginas
o arquivo tem. Clicar no título abre o PDF numa aba nova; imprimir é o
Ctrl+P do próprio navegador.

**O cartão diz três coisas e para.** Não diz que é um PDF (todos são),
nem quanto pesa (não muda o que a pessoa faz com ele), nem de quando é
(a data envelhece sozinha e ninguém a atualiza). São **páginas**, e não
folhas: a impressora faz frente e verso, então quantas folhas saem da
bandeja depende de quem imprime escolher — isso o arquivo não sabe, e a
lista não vai fingir que sabe.

**A página não gera nem converte nada** — ela só ajuda a achar a folha
certa. O visualizador de PDF do navegador já imprime melhor do que
qualquer coisa que coubesse aqui, e a aba nova é de propósito: é
navegação de topo, e não um `<iframe>` embutido. Sob
`Cross-Origin-Embedder-Policy: require-corp`, que vale para o site todo,
embutir o visualizador é exatamente o tipo de coisa em que este projeto
já tropeçou duas vezes.

**O conteúdo são duas metades, e sempre as duas:**

1. o PDF, feito no Office e salvo em `js/anotacoes/pdfs/`;
2. uma entrada em **`js/anotacoes/dados.js`** dizendo o que aquele
   arquivo é.

Um site estático não consegue listar um diretório — não há como varrer a
pasta sozinho. Arquivo largado lá sem entrada não aparece na tela, e é
assim que vai continuar.

**A emenda entre as duas metades é conferida sozinha.** Ao carregar, cada
arquivo declarado leva um `HEAD`. Se respondeu 404, o cartão ganha a
linha "arquivo não encontrado" e o console avisa qual nome não existe na
pasta; o cartão **fica** na tela, porque sumir seria esconder o erro
justamente de quem pode corrigi-lo. Se não respondeu nada (`file://`,
rede fora), o cartão fica como está: não dá para distinguir "não existe"
de "não deu para perguntar". A conferência é assíncrona e não segura a
tela.

Todo campo é opcional menos `titulo`, `arquivo` e `categoria`. O que vale
destacar é `paginas`, que existe porque esta é uma lista para
**imprimir**: descobrir na bandeja que eram doze páginas é um cartucho e
uma fila.

Nome de arquivo é para copiar e colar, não para redigitar: espaço e
acento funcionam (o endereço é montado com `encodeURI`, e "Auto de
Prisão.pdf" abre), mas é aí que nasce o cartão morto. `tests/casos/anotacoes.js`
pede cada arquivo ao servidor e falha quando a lista e a pasta divergem.
