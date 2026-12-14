/**
 * PAGINA.JS
 * ---------------------------------------------------------------------------
 * A tela de login, montada pelo middleware. Vem inteira numa resposta só
 * — CSS e o script do tema embutidos —, porque antes do login nenhum
 * arquivo do site é servido, nem o style.css.
 *
 * As cores são as mesmas de css/style.css (tokens claros e escuros), e o
 * tema segue a escolha salva pelo js/comum/theme.js (mesma chave do
 * localStorage) ou, na falta dela, o do sistema.
 *
 * Content-Security-Policy estrita: nada de outra origem, nada embutido
 * sem o nonce desta resposta, formulário só para o próprio site, e a
 * página não pode ser posta dentro de um <iframe> alheio (clickjacking).
 * ---------------------------------------------------------------------------
 */

const CHAVE_DO_TEMA = "ocorrencias-tema"; // window.Config.ARMAZENAMENTO.TEMA

function escapar(texto) {
  return String(texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function novoNonce() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}

export function politicaDeConteudo(nonce) {
  return [
    "default-src 'none'",
    `style-src 'nonce-${nonce}'`,
    `script-src 'nonce-${nonce}'`,
    "img-src data:",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "base-uri 'none'",
  ].join("; ");
}

/**
 * @param {object} o
 * @param {string} o.nonce
 * @param {string} o.volta     destino depois do login (já validado)
 * @param {string} [o.erro]    mensagem para o usuário
 * @param {string} [o.usuario] o que foi digitado, para não redigitar
 * @param {boolean} [o.saiu]   acabou de sair
 */
export function paginaDeLogin({ nonce, volta, erro = "", usuario = "", saiu = false }) {
  const aviso = erro
    ? `<p class="aviso erro" role="alert">${escapar(erro)}</p>`
    : saiu
      ? `<p class="aviso" role="status">Você saiu. Até a próxima.</p>`
      : "";

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="noindex, nofollow">
<title>Acta — Entrar</title>
<script nonce="${nonce}">
  (function () {
    var tema = null;
    try { tema = localStorage.getItem(${JSON.stringify(CHAVE_DO_TEMA)}); } catch (e) {}
    if (!tema) tema = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    if (tema === "dark") document.documentElement.setAttribute("data-theme", "dark");
  })();
</script>
<style nonce="${nonce}">
  :root{
    --bg:#f6f5f2; --panel:#ffffff; --border:#ddd9d1; --text:#1c1c1a;
    --text-read:#3a3a36; --text-muted:#8f8a7e; --accent:#2d4a63;
    --accent-soft:rgba(45,74,99,0.08); --danger:#b3492f;
    --danger-soft:rgba(179,73,47,0.08); --sombra:0 1px 2px rgba(28,28,26,.04), 0 12px 32px -12px rgba(28,28,26,.14);
    --sans:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  }
  :root[data-theme="dark"]{
    --bg:#1b1c1a; --panel:#232420; --border:#3a3b36; --text:#ece9e2;
    --text-read:#cfcbc0; --text-muted:#9a958a; --accent:#7fb2d6;
    --accent-soft:rgba(127,178,214,0.14); --danger:#e08b6a;
    --danger-soft:rgba(224,139,106,0.12); --sombra:0 1px 2px rgba(0,0,0,.2), 0 16px 40px -16px rgba(0,0,0,.6);
  }
  *{box-sizing:border-box;}
  html,body{height:100%;}
  body{
    margin:0; background:var(--bg); color:var(--text); font-family:var(--sans);
    -webkit-font-smoothing:antialiased;
    display:flex; flex-direction:column; align-items:center; justify-content:center;
    padding:32px 20px; min-height:100%;
    background-image:radial-gradient(ellipse 80% 50% at 50% -10%, var(--accent-soft), transparent 70%);
  }
  main{width:100%; max-width:380px;}
  .marca{display:flex; align-items:center; justify-content:center; gap:10px; margin:0 0 28px;}
  .marca .ponto{
    width:12px; height:12px; border-radius:50%; background:var(--accent);
    box-shadow:0 0 0 6px var(--accent-soft);
  }
  .marca .nome{font-size:22px; font-weight:600; letter-spacing:-0.01em;}
  .cartao{
    background:var(--panel); border:1px solid var(--border); border-radius:14px;
    padding:30px 28px 26px; box-shadow:var(--sombra);
  }
  h1{font-size:17px; font-weight:600; margin:0 0 6px; letter-spacing:-0.005em;}
  .lead{font-size:13.5px; line-height:1.55; color:var(--text-read); margin:0 0 22px;}
  label{display:block; font-size:12.5px; font-weight:500; color:var(--text-read); margin:0 0 6px;}
  .campo{margin:0 0 16px;}
  .entrada{position:relative;}
  input{
    width:100%; font:inherit; font-size:15px; color:var(--text);
    background:var(--bg); border:1px solid var(--border); border-radius:8px;
    padding:11px 12px; transition:border-color .12s ease, box-shadow .12s ease;
  }
  input:focus{outline:none; border-color:var(--accent); box-shadow:0 0 0 3px var(--accent-soft);}
  .entrada input{padding-right:64px;}
  .mostrar{
    position:absolute; right:6px; top:50%; transform:translateY(-50%);
    font:inherit; font-size:12px; color:var(--text-muted); background:none; border:none;
    padding:6px 8px; border-radius:6px; cursor:pointer;
  }
  .mostrar:hover{color:var(--accent); background:var(--accent-soft);}
  .mostrar:focus-visible, .botao:focus-visible{outline:2px solid var(--accent); outline-offset:2px;}
  .botao{
    width:100%; margin-top:6px; font:inherit; font-size:14.5px; font-weight:600;
    color:#fff; background:var(--accent); border:none; border-radius:8px;
    padding:12px 14px; cursor:pointer; transition:filter .12s ease, transform .06s ease;
  }
  :root[data-theme="dark"] .botao{color:#14212c;}
  .botao:hover{filter:brightness(1.08);}
  .botao:active{transform:translateY(1px);}
  .botao[disabled]{opacity:.7; cursor:progress;}
  .aviso{
    font-size:13px; line-height:1.5; margin:0 0 18px; padding:10px 12px;
    border-radius:8px; background:var(--accent-soft); color:var(--text-read);
  }
  .aviso.erro{background:var(--danger-soft); color:var(--danger);}
  .rodape{margin:22px 0 0; text-align:center; font-size:12px; line-height:1.6; color:var(--text-muted);}
  .rodape em{font-style:italic;}
  @media (prefers-reduced-motion:reduce){*{transition:none !important;}}
</style>
</head>
<body>
<main>
  <p class="marca"><span class="ponto" aria-hidden="true"></span><span class="nome">Acta</span></p>
  <div class="cartao">
    <h1>Entrar</h1>
    <p class="lead">Ferramentas da delegacia. Acesso restrito, de uso interno.</p>
    ${aviso}
    <form method="post" action="/entrar" id="form" autocomplete="on">
      <input type="hidden" name="volta" value="${escapar(volta)}">
      <div class="campo">
        <label for="usuario">Usuário</label>
        <input id="usuario" name="usuario" type="text" autocomplete="username"
               autocapitalize="none" autocorrect="off" spellcheck="false"
               maxlength="256" required value="${escapar(usuario)}"${usuario ? "" : " autofocus"}>
      </div>
      <div class="campo">
        <label for="senha">Senha</label>
        <div class="entrada">
          <input id="senha" name="senha" type="password" autocomplete="current-password"
                 maxlength="256" required${usuario ? " autofocus" : ""}>
          <button type="button" class="mostrar" id="mostrar" aria-controls="senha" aria-pressed="false">Mostrar</button>
        </div>
      </div>
      <button type="submit" class="botao" id="entrar">Entrar</button>
    </form>
  </div>
  <p class="rodape">Acta — do latim <em>Acta Diurna</em>, os registros públicos diários de Roma.</p>
</main>
<script nonce="${nonce}">
  (function () {
    var senha = document.getElementById("senha");
    var mostrar = document.getElementById("mostrar");
    mostrar.addEventListener("click", function () {
      var visivel = senha.type === "text";
      senha.type = visivel ? "password" : "text";
      mostrar.textContent = visivel ? "Mostrar" : "Ocultar";
      mostrar.setAttribute("aria-pressed", String(!visivel));
      senha.focus();
    });
    document.getElementById("form").addEventListener("submit", function () {
      senha.type = "password";
      var botao = document.getElementById("entrar");
      botao.disabled = true;
      botao.textContent = "Entrando…";
    });
  })();
</script>
</body>
</html>`;
}
