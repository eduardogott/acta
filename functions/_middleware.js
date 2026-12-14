// Cloudflare Pages Function — o login do site inteiro.
// Roda em toda requisição, antes de qualquer arquivo ser servido.
//
//   GET  /entrar   a tela de login (servidor/pagina.js)
//   POST /entrar   confere usuário e senha; certo, grava o cookie de sessão
//   POST /sair     apaga o cookie
//   o resto        com sessão válida, segue para o arquivo; sem ela, uma
//                  página vai para /entrar e qualquer outra coisa leva 401
//
// A segurança em si (cookie assinado, comparação em tempo constante,
// limite de tentativas) está em servidor/sessao.js, com o porquê de cada
// decisão. Segredos e binding: ver o cabeçalho de lá e o wrangler.toml.

import {
  COOKIE,
  bloqueio,
  configuracao,
  cookieApagado,
  cookieDeSessao,
  credenciaisConferem,
  destinoSeguro,
  emitirSessao,
  lerCookie,
  limparFalhas,
  registrarFalha,
  sessaoValida,
} from "../servidor/sessao.js";
import { novoNonce, paginaDeLogin, politicaDeConteudo } from "../servidor/pagina.js";

const TAMANHO_MAXIMO_FORMULARIO = 4096;

// Cabeçalhos de toda resposta, autenticada ou não.
//
// COOP/COEP: _headers não é aplicado a respostas que passam por uma
// Function do Pages (mesmo via next()) — ver
// https://developers.cloudflare.com/pages/configuration/headers/ —, então
// o isolamento de origem cruzada tem de sair daqui. Vale para o site TODO,
// não só para a página do conversor: o ffmpeg.wasm cria workers dedicados
// (814.ffmpeg.js e os workers de pthread do Emscripten), e um worker
// criado a partir de um documento isolado precisa ele mesmo ser isolado
// para usar SharedArrayBuffer. Servindo o script do worker sem COEP, o
// construtor Worker falha com um erro vazio. Seguro porque nenhuma página
// embute recurso de outra origem, e o núcleo do ffmpeg vem do jsDelivr,
// que manda Cross-Origin-Resource-Policy: cross-origin.
function comCabecalhos(response) {
  const headers = new Headers(response.headers);
  headers.set("Cross-Origin-Opener-Policy", "same-origin");
  headers.set("Cross-Origin-Embedder-Policy", "require-corp");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "same-origin");
  headers.set("Strict-Transport-Security", "max-age=31536000");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function semCache(headers) {
  headers.set("Cache-Control", "no-store");
  return headers;
}

function texto(status, corpo, extra = {}) {
  const headers = semCache(new Headers({ "Content-Type": "text/plain; charset=utf-8", ...extra }));
  return new Response(corpo, { status, headers });
}

function redirecionar(destino, extra = {}) {
  const headers = semCache(new Headers({ Location: destino, ...extra }));
  return new Response(null, { status: 303, headers });
}

function telaDeLogin(status, opcoes, extra = {}) {
  const nonce = novoNonce();
  const headers = semCache(
    new Headers({
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": politicaDeConteudo(nonce),
      ...extra,
    })
  );
  return new Response(paginaDeLogin({ nonce, ...opcoes }), { status, headers });
}

/** POST que não veio de uma página deste mesmo site é recusado (CSRF). */
function mesmaOrigem(request, url) {
  const origem = request.headers.get("Origin");
  if (origem) return origem === url.origin;
  // Sem Origin (navegador muito antigo), cai para o Sec-Fetch-Site.
  return request.headers.get("Sec-Fetch-Site") === "same-origin";
}

function emMinutos(segundos) {
  const m = Math.max(1, Math.ceil(segundos / 60));
  return m === 1 ? "1 minuto" : `${m} minutos`;
}

/** O formulário de login, ou um número de status quando é recusado. */
async function lerFormulario(request) {
  const declarado = Number(request.headers.get("Content-Length") || 0);
  if (declarado > TAMANHO_MAXIMO_FORMULARIO) return 413;
  const tipo = request.headers.get("Content-Type") || "";
  if (!tipo.startsWith("application/x-www-form-urlencoded")) return 400;
  const corpo = await request.text();
  if (corpo.length > TAMANHO_MAXIMO_FORMULARIO) return 413;
  return new URLSearchParams(corpo);
}

async function entrar(request, url, env, cfg) {
  if (!mesmaOrigem(request, url)) return texto(403, "Origem recusada.");

  const form = await lerFormulario(request);
  if (form === 413) return texto(413, "Formulário grande demais.");
  if (form === 400) return texto(400, "Formulário inválido.");

  const volta = destinoSeguro(form.get("volta") || "/");
  const usuario = (form.get("usuario") || "").trim();
  const senha = form.get("senha") || "";
  const ip = request.headers.get("CF-Connecting-IP") || "";
  const kv = env.TENTATIVAS;

  const restante = await bloqueio(kv, cfg, ip);
  if (restante > 0) {
    return telaDeLogin(
      429,
      { volta, usuario, erro: `Muitas tentativas erradas. Tente de novo em ${emMinutos(restante)}.` },
      { "Retry-After": String(restante) }
    );
  }

  if (!(await credenciaisConferem(cfg, usuario, senha))) {
    await registrarFalha(kv, cfg, ip);
    return telaDeLogin(401, { volta, usuario, erro: "Usuário ou senha incorretos." });
  }

  await limparFalhas(kv, cfg, ip);
  const { valor } = await emitirSessao(cfg);
  return redirecionar(volta, { "Set-Cookie": cookieDeSessao(valor) });
}

function querPagina(request) {
  if (request.method !== "GET" && request.method !== "HEAD") return false;
  const destino = request.headers.get("Sec-Fetch-Dest");
  if (destino) return destino === "document";
  return (request.headers.get("Accept") || "").includes("text/html");
}

async function rotear(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);
  const caminho = url.pathname;

  const cfg = configuracao(env);
  // Sem os três segredos, ou sem o KV das tentativas, ninguém entra —
  // nunca o site aberto por esquecimento de configuração.
  if (!cfg || !env.TENTATIVAS) {
    return texto(503, "Acesso não configurado. Ver README, seção Login.");
  }

  const logado = await sessaoValida(cfg, lerCookie(request.headers.get("Cookie"), COOKIE));

  if (caminho === "/entrar") {
    if (request.method === "POST") return entrar(request, url, env, cfg);
    if (request.method !== "GET" && request.method !== "HEAD") {
      return texto(405, "Método não permitido.", { Allow: "GET, HEAD, POST" });
    }
    const volta = destinoSeguro(url.searchParams.get("volta") || "/");
    if (logado) return redirecionar(volta);
    return telaDeLogin(200, { volta, saiu: url.searchParams.has("saiu") });
  }

  if (caminho === "/sair") {
    if (request.method !== "POST") return texto(405, "Método não permitido.", { Allow: "POST" });
    if (!mesmaOrigem(request, url)) return texto(403, "Origem recusada.");
    return redirecionar("/entrar?saiu", { "Set-Cookie": cookieApagado() });
  }

  if (!logado) {
    if (querPagina(request)) {
      const volta = destinoSeguro(caminho + url.search);
      const destino = volta === "/" ? "/entrar" : `/entrar?volta=${encodeURIComponent(volta)}`;
      return redirecionar(destino);
    }
    return texto(401, "Sessão ausente ou vencida.");
  }

  const response = await next();
  // Conteúdo atrás de login não fica em cache compartilhado.
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "private, no-cache");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export async function onRequest(context) {
  return comCabecalhos(await rotear(context));
}
