// Testes do login (functions/_middleware.js + servidor/sessao.js), no
// Node, sem dependência: `node --test tests/`. O KV e o next() do Pages
// são simulados; o resto é o código de produção, inteiro.
//
// Os testes do site em si (tests/rodar.ps1) servem os arquivos direto,
// sem passar por aqui, então não precisam de login.

import { test } from "node:test";
import assert from "node:assert/strict";

import { onRequest } from "../functions/_middleware.js";
import {
  COOKIE,
  DURACAO_SESSAO_S,
  LIMITE_FALHAS,
  destinoSeguro,
  emitirSessao,
  grupoDoEndereco,
  sessaoValida,
} from "../servidor/sessao.js";

const ORIGEM = "https://acta.exemplo";
const SEGREDO = "s".repeat(48);

function kvFalso() {
  const dados = new Map();
  return {
    dados,
    async get(chave, tipo) {
      const item = dados.get(chave);
      if (!item) return null;
      return tipo === "json" ? JSON.parse(item) : item;
    },
    async put(chave, valor) {
      dados.set(chave, valor);
    },
    async delete(chave) {
      dados.delete(chave);
    },
  };
}

function ambiente(extra = {}) {
  return {
    ACTA_USUARIO: "usuario-teste",
    ACTA_SENHA: "senha-teste-123",
    ACTA_SEGREDO: SEGREDO,
    TENTATIVAS: kvFalso(),
    ...extra,
  };
}

async function pedir(env, caminho, { metodo = "GET", cabecalhos = {}, corpo } = {}) {
  const request = new Request(ORIGEM + caminho, { method: metodo, headers: cabecalhos, body: corpo });
  let chamouNext = false;
  const next = async () => {
    chamouNext = true;
    return new Response("conteúdo protegido", { status: 200, headers: { "Content-Type": "text/html" } });
  };
  const response = await onRequest({ request, env, next });
  return { response, chamouNext };
}

function postEntrar(env, campos, cabecalhos = {}) {
  return pedir(env, "/entrar", {
    metodo: "POST",
    cabecalhos: {
      "Content-Type": "application/x-www-form-urlencoded",
      Origin: ORIGEM,
      "CF-Connecting-IP": "203.0.113.7",
      ...cabecalhos,
    },
    corpo: new URLSearchParams(campos).toString(),
  });
}

function cookieDe(response) {
  const setCookie = response.headers.get("Set-Cookie") || "";
  const m = new RegExp(`${COOKIE}=([^;]*)`).exec(setCookie);
  return m ? m[1] : null;
}

async function logar(env) {
  const { response } = await postEntrar(env, { usuario: env.ACTA_USUARIO, senha: env.ACTA_SENHA, volta: "/" });
  return cookieDe(response);
}

// ---------------------------------------------------------------------------

test("sem os segredos, ninguém entra (falha fechado)", async () => {
  for (const faltando of ["ACTA_USUARIO", "ACTA_SENHA", "ACTA_SEGREDO", "TENTATIVAS"]) {
    const env = ambiente({ [faltando]: undefined });
    const { response, chamouNext } = await pedir(env, "/", { cabecalhos: { Accept: "text/html" } });
    assert.equal(response.status, 503, faltando);
    assert.equal(chamouNext, false, faltando);
  }
});

test("segredo curto demais também não serve", async () => {
  const { response } = await pedir(ambiente({ ACTA_SEGREDO: "curto" }), "/");
  assert.equal(response.status, 503);
});

test("sem sessão: página vai para o login, o resto leva 401", async () => {
  const env = ambiente();
  const pagina = await pedir(env, "/gerador.html?x=1", { cabecalhos: { "Sec-Fetch-Dest": "document" } });
  assert.equal(pagina.response.status, 303);
  assert.equal(pagina.response.headers.get("Location"), "/entrar?volta=%2Fgerador.html%3Fx%3D1");
  assert.equal(pagina.chamouNext, false);

  const script = await pedir(env, "/js/comum/nav.js", { cabecalhos: { "Sec-Fetch-Dest": "script" } });
  assert.equal(script.response.status, 401);
  assert.equal(script.chamouNext, false);
});

test("a tela de login é servida com CSP estrita e sem cache", async () => {
  const { response } = await pedir(ambiente(), "/entrar");
  assert.equal(response.status, 200);
  const csp = response.headers.get("Content-Security-Policy");
  assert.match(csp, /default-src 'none'/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /form-action 'self'/);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.equal(response.headers.get("Cross-Origin-Embedder-Policy"), "require-corp");
  const html = await response.text();
  const nonce = /'nonce-([^']+)'/.exec(csp)[1];
  assert.ok(html.includes(`nonce="${nonce}"`));
  assert.ok(!/<(script|style)(?![^>]*nonce=)/.test(html), "todo script/style tem nonce");
  // Com referrer "no-referrer" o Chrome manda "Origin: null" no POST do
  // formulário, e a conferência de origem recusa o próprio login.
  assert.ok(!/no-referrer/.test(html), "a página não pode zerar o Origin do formulário");
});

test("login certo grava cookie seguro e volta para onde ia", async () => {
  const env = ambiente();
  const { response } = await postEntrar(env, {
    usuario: env.ACTA_USUARIO,
    senha: env.ACTA_SENHA,
    volta: "/tipificacao.html?q=147",
  });
  assert.equal(response.status, 303);
  assert.equal(response.headers.get("Location"), "/tipificacao.html?q=147");
  const setCookie = response.headers.get("Set-Cookie");
  for (const atributo of ["HttpOnly", "Secure", "SameSite=Strict", "Path=/", `Max-Age=${DURACAO_SESSAO_S}`]) {
    assert.ok(setCookie.includes(atributo), atributo);
  }
  assert.ok(!/Domain=/i.test(setCookie));

  const cookie = cookieDe(response);
  const depois = await pedir(env, "/gerador.html", { cabecalhos: { Cookie: `${COOKIE}=${cookie}` } });
  assert.equal(depois.response.status, 200);
  assert.equal(depois.chamouNext, true);
  assert.equal(await depois.response.text(), "conteúdo protegido");
});

test("usuário com espaço em volta ainda entra; senha não é aparada", async () => {
  const env = ambiente();
  const ok = await postEntrar(env, { usuario: `  ${env.ACTA_USUARIO} `, senha: env.ACTA_SENHA });
  assert.equal(ok.response.status, 303);
  const errado = await postEntrar(env, { usuario: env.ACTA_USUARIO, senha: ` ${env.ACTA_SENHA}` });
  assert.equal(errado.response.status, 401);
});

test("login errado: 401, mensagem genérica, sem cookie", async () => {
  const env = ambiente();
  for (const [usuario, senha] of [
    [env.ACTA_USUARIO, "errada"],
    ["outro", env.ACTA_SENHA],
    ["", ""],
    [env.ACTA_USUARIO, env.ACTA_SENHA.slice(0, -1)],
    [env.ACTA_USUARIO.toUpperCase(), env.ACTA_SENHA.toUpperCase()],
  ]) {
    const env2 = ambiente();
    const { response } = await postEntrar(env2, { usuario, senha });
    assert.equal(response.status, 401, `${usuario}/${senha}`);
    assert.equal(response.headers.get("Set-Cookie"), null);
    assert.match(await response.text(), /Usuário ou senha incorretos\./);
  }
});

test("o que foi digitado volta escapado na tela (sem XSS)", async () => {
  const { response } = await postEntrar(ambiente(), {
    usuario: '"><script>alert(1)</script>',
    senha: "x",
    volta: '/"><script>alert(2)</script>',
  });
  const html = await response.text();
  assert.ok(!html.includes("<script>alert"));
  assert.ok(html.includes("&lt;script&gt;alert(1)"));
});

test("depois de LIMITE_FALHAS erros o endereço é bloqueado, mesmo com a senha certa", async () => {
  const env = ambiente();
  for (let i = 0; i < LIMITE_FALHAS; i++) {
    const { response } = await postEntrar(env, { usuario: env.ACTA_USUARIO, senha: "errada" + i });
    assert.equal(response.status, 401);
  }
  const certa = await postEntrar(env, { usuario: env.ACTA_USUARIO, senha: env.ACTA_SENHA });
  assert.equal(certa.response.status, 429);
  assert.equal(certa.response.headers.get("Set-Cookie"), null);
  assert.ok(Number(certa.response.headers.get("Retry-After")) > 0);

  // Outro endereço segue livre.
  const outro = await postEntrar(
    env,
    { usuario: env.ACTA_USUARIO, senha: env.ACTA_SENHA },
    { "CF-Connecting-IP": "198.51.100.9" }
  );
  assert.equal(outro.response.status, 303);
});

test("o IPv6 é contado pelo /64 inteiro", async () => {
  assert.equal(grupoDoEndereco("2001:db8:1:2:aaaa::1"), "2001:db8:1:2::/64");
  assert.equal(grupoDoEndereco("2001:0db8:0001:0002:ffff:ffff:ffff:ffff"), "2001:db8:1:2::/64");
  assert.equal(grupoDoEndereco("2001:db8::1"), "2001:db8:0:0::/64");
  assert.equal(grupoDoEndereco("203.0.113.7"), "203.0.113.7");

  const env = ambiente();
  for (let i = 0; i < LIMITE_FALHAS; i++) {
    await postEntrar(env, { usuario: "x", senha: "y" }, { "CF-Connecting-IP": `2001:db8:1:2::${i + 1}` });
  }
  const { response } = await postEntrar(
    env,
    { usuario: env.ACTA_USUARIO, senha: env.ACTA_SENHA },
    { "CF-Connecting-IP": "2001:db8:1:2:dead:beef::99" }
  );
  assert.equal(response.status, 429);
});

test("o KV não guarda o endereço", async () => {
  const env = ambiente();
  await postEntrar(env, { usuario: "x", senha: "y" });
  const tudo = [...env.TENTATIVAS.dados.entries()].join(" ");
  assert.ok(!tudo.includes("203.0.113.7"));
});

test("acerto zera a contagem de erros", async () => {
  const env = ambiente();
  for (let i = 0; i < LIMITE_FALHAS - 1; i++) await postEntrar(env, { usuario: "x", senha: "y" });
  assert.equal((await postEntrar(env, { usuario: env.ACTA_USUARIO, senha: env.ACTA_SENHA })).response.status, 303);
  assert.equal((await postEntrar(env, { usuario: "x", senha: "y" })).response.status, 401);
});

test("POST de outra origem é recusado (CSRF)", async () => {
  const env = ambiente();
  const de_fora = await postEntrar(env, { usuario: env.ACTA_USUARIO, senha: env.ACTA_SENHA }, { Origin: "https://mal.exemplo" });
  assert.equal(de_fora.response.status, 403);
  const sem_origem = await pedir(env, "/entrar", {
    metodo: "POST",
    cabecalhos: { "Content-Type": "application/x-www-form-urlencoded" },
    corpo: new URLSearchParams({ usuario: env.ACTA_USUARIO, senha: env.ACTA_SENHA }).toString(),
  });
  assert.equal(sem_origem.response.status, 403);
});

test("formulário grande demais ou de outro tipo é recusado", async () => {
  const env = ambiente();
  const grande = await postEntrar(env, { usuario: "x", senha: "y".repeat(5000) });
  assert.equal(grande.response.status, 413);
  const json = await pedir(env, "/entrar", {
    metodo: "POST",
    cabecalhos: { "Content-Type": "application/json", Origin: ORIGEM },
    corpo: "{}",
  });
  assert.equal(json.response.status, 400);
});

test("sair apaga o cookie, e só por POST da própria origem", async () => {
  const env = ambiente();
  const get = await pedir(env, "/sair");
  assert.equal(get.response.status, 405);
  const fora = await pedir(env, "/sair", { metodo: "POST", cabecalhos: { Origin: "https://mal.exemplo" } });
  assert.equal(fora.response.status, 403);
  const ok = await pedir(env, "/sair", { metodo: "POST", cabecalhos: { Origin: ORIGEM } });
  assert.equal(ok.response.status, 303);
  assert.equal(ok.response.headers.get("Location"), "/entrar?saiu");
  assert.match(ok.response.headers.get("Set-Cookie"), /Max-Age=0/);
});

test("cookie adulterado, vencido ou de outra senha não vale", async () => {
  const env = ambiente();
  const cookie = await logar(env);
  const [v, expira, assinatura] = cookie.split(".");
  const virada = assinatura.slice(0, -1) + (assinatura.at(-1) === "0" ? "1" : "0");

  const invalidos = [
    `${v}.${expira}.${virada}`, // assinatura mexida
    `${v}.${Number(expira) + 3600}.${assinatura}`, // validade esticada
    `${v}.${expira}`,
    "",
    "v1.9999999999." + "0".repeat(64),
  ];
  for (const c of invalidos) {
    const { response, chamouNext } = await pedir(env, "/x.js", { cabecalhos: { Cookie: `${COOKIE}=${c}` } });
    assert.equal(response.status, 401, c);
    assert.equal(chamouNext, false, c);
  }

  // Trocar a senha derruba as sessões abertas.
  const novaSenha = { ...env, ACTA_SENHA: "outra-senha" };
  assert.equal((await pedir(novaSenha, "/x.js", { cabecalhos: { Cookie: `${COOKIE}=${cookie}` } })).response.status, 401);
  // Trocar o segredo também.
  const novoSegredo = { ...env, ACTA_SEGREDO: "t".repeat(48) };
  assert.equal((await pedir(novoSegredo, "/x.js", { cabecalhos: { Cookie: `${COOKIE}=${cookie}` } })).response.status, 401);
});

test("a sessão vence no tempo dela", async () => {
  const cfg = { usuario: "u", senha: "p", segredo: SEGREDO };
  const agora = 1_800_000_000;
  const { valor } = await emitirSessao(cfg, agora);
  assert.equal(await sessaoValida(cfg, valor, agora + 60), true);
  assert.equal(await sessaoValida(cfg, valor, agora + DURACAO_SESSAO_S - 1), true);
  assert.equal(await sessaoValida(cfg, valor, agora + DURACAO_SESSAO_S), false);
});

test("o destino depois do login nunca sai do site (open redirect)", () => {
  const casos = {
    "/": "/",
    "/gerador.html": "/gerador.html",
    "/tipificacao.html?q=147": "/tipificacao.html?q=147",
    "//mal.exemplo": "/",
    "/\\mal.exemplo": "/",
    "https://mal.exemplo/": "/",
    "javascript:alert(1)": "/",
    "/\t/mal.exemplo": "/",
    "/%2F%2Fmal.exemplo": "/%2F%2Fmal.exemplo",
    "/entrar": "/",
    "/sair": "/",
    "": "/",
  };
  for (const [entrada, esperado] of Object.entries(casos)) {
    assert.equal(destinoSeguro(entrada), esperado, JSON.stringify(entrada));
  }
});

test("já logado, /entrar leva direto ao destino", async () => {
  const env = ambiente();
  const cookie = await logar(env);
  const { response } = await pedir(env, "/entrar?volta=%2Fconversor.html", { cabecalhos: { Cookie: `${COOKIE}=${cookie}` } });
  assert.equal(response.status, 303);
  assert.equal(response.headers.get("Location"), "/conversor.html");
});
