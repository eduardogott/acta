/**
 * SESSAO.JS
 * ---------------------------------------------------------------------------
 * A parte de segurança do login, sem nada de HTTP: conferir usuário e
 * senha, emitir e validar o cookie de sessão, e contar tentativas erradas.
 * Fica fora de functions/ para que o Pages não a trate como rota, e para
 * que tests/servidor.test.mjs a exercite direto no Node.
 *
 * SEGREDOS (secrets do projeto no Cloudflare Pages, nunca no repositório):
 *   ACTA_USUARIO  — o usuário
 *   ACTA_SENHA    — a senha
 *   ACTA_SEGREDO  — 32+ bytes aleatórios; chave das sessões. O deploy gera
 *                   um sozinho se faltar (.github/workflows/deploy.yml).
 * Faltando qualquer um, ninguém entra: falha fechado.
 *
 * O COOKIE é "v1.<expira>.<assinatura>": a validade em segundos desde
 * 1970 e um HMAC-SHA256 dela. Não há sessão guardada em servidor — quem
 * não tem a chave não fabrica uma assinatura válida, e uma sessão vale só
 * até a hora que ela mesma carrega.
 *
 * A chave do HMAC é derivada do ACTA_SEGREDO JUNTO com o usuário e a
 * senha. Consequência de propósito: trocar a senha (ou o segredo) derruba
 * na hora todas as sessões abertas, sem lista de sessões para limpar.
 *
 * COMPARAÇÃO EM TEMPO CONSTANTE: usuário e senha digitados nunca são
 * comparados com === nem caractere a caractere. Os dois lados passam
 * antes por HMAC (tamanho fixo, 32 bytes) e só os resumos são comparados,
 * sem parar no primeiro byte diferente — nem o tamanho da senha nem o
 * prefixo certo vazam pelo tempo de resposta. Usuário e senha são
 * conferidos SEMPRE os dois, sem curto-circuito.
 * ---------------------------------------------------------------------------
 */

export const COOKIE = "__Host-acta-sessao";
export const DURACAO_SESSAO_S = 12 * 60 * 60; // um plantão

// Tentativas erradas por endereço (IPv4 inteiro, ou o /64 do IPv6), numa
// janela fixa. Passou do limite, o endereço fica bloqueado até a janela
// acabar — mesmo acertando a senha.
export const LIMITE_FALHAS = 5;
export const JANELA_FALHAS_S = 15 * 60;

const TAMANHO_MAXIMO_CAMPO = 256;
const MINIMO_SEGREDO = 32;

const codificador = new TextEncoder();

function hex(buffer) {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function chaveHmac(bytes) {
  return crypto.subtle.importKey("raw", bytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
}

async function hmac(chave, texto) {
  return new Uint8Array(await crypto.subtle.sign("HMAC", chave, codificador.encode(texto)));
}

/** Compara dois buffers de mesmo tamanho sem sair no primeiro byte diferente. */
export function iguaisEmTempoConstante(a, b) {
  if (a.byteLength !== b.byteLength) return false;
  // O runtime do Cloudflare tem a versão nativa; o Node (testes) não.
  if (typeof crypto.subtle.timingSafeEqual === "function") {
    return crypto.subtle.timingSafeEqual(a, b);
  }
  let diferenca = 0;
  for (let i = 0; i < a.byteLength; i++) diferenca |= a[i] ^ b[i];
  return diferenca === 0;
}

/**
 * Lê e confere a configuração. Devolve null se algo faltar ou estiver
 * fraco — e aí o middleware recusa tudo.
 */
export function configuracao(env) {
  const usuario = env.ACTA_USUARIO;
  const senha = env.ACTA_SENHA;
  const segredo = env.ACTA_SEGREDO;
  if (!usuario || !senha || !segredo) return null;
  if (segredo.length < MINIMO_SEGREDO) return null;
  return { usuario, senha, segredo };
}

/** A chave das sessões: muda se o segredo, o usuário ou a senha mudarem. */
async function chaveDaSessao(cfg) {
  const base = await chaveHmac(codificador.encode(cfg.segredo));
  const derivada = await hmac(base, `acta/sessao/v1\0${cfg.usuario}\0${cfg.senha}`);
  return chaveHmac(derivada);
}

/** Usuário e senha conferem? Sempre os dois, em tempo constante. */
export async function credenciaisConferem(cfg, usuario, senha) {
  if (typeof usuario !== "string" || typeof senha !== "string") return false;
  if (usuario.length > TAMANHO_MAXIMO_CAMPO || senha.length > TAMANHO_MAXIMO_CAMPO) return false;

  // Chave de uso único: os resumos só servem a esta comparação.
  const chave = await chaveHmac(crypto.getRandomValues(new Uint8Array(32)));
  const [u1, u2, s1, s2] = await Promise.all([
    hmac(chave, usuario),
    hmac(chave, cfg.usuario),
    hmac(chave, senha),
    hmac(chave, cfg.senha),
  ]);
  const usuarioOk = iguaisEmTempoConstante(u1, u2);
  const senhaOk = iguaisEmTempoConstante(s1, s2);
  return usuarioOk && senhaOk;
}

/** Monta o valor do cookie de uma sessão nova. */
export async function emitirSessao(cfg, agoraS = Math.floor(Date.now() / 1000)) {
  const expira = agoraS + DURACAO_SESSAO_S;
  const assinatura = hex(await hmac(await chaveDaSessao(cfg), `v1.${expira}`));
  return { valor: `v1.${expira}.${assinatura}`, expira };
}

/** O valor do cookie é uma sessão válida e não vencida? */
export async function sessaoValida(cfg, valor, agoraS = Math.floor(Date.now() / 1000)) {
  if (typeof valor !== "string") return false;
  const partes = /^v1\.(\d{1,12})\.([0-9a-f]{64})$/.exec(valor);
  if (!partes) return false;
  const expira = Number(partes[1]);
  // Validade no futuro além do que uma sessão dura não sai daqui: recusa.
  if (expira <= agoraS || expira > agoraS + DURACAO_SESSAO_S) return false;

  const esperada = await hmac(await chaveDaSessao(cfg), `v1.${expira}`);
  const recebida = new Uint8Array(partes[2].match(/../g).map((h) => parseInt(h, 16)));
  return iguaisEmTempoConstante(esperada, recebida);
}

/** Lê um cookie pelo nome, do cabeçalho Cookie. */
export function lerCookie(cabecalho, nome) {
  if (!cabecalho) return null;
  for (const par of cabecalho.split(";")) {
    const i = par.indexOf("=");
    if (i === -1) continue;
    if (par.slice(0, i).trim() === nome) return par.slice(i + 1).trim();
  }
  return null;
}

export function cookieDeSessao(valor) {
  return `${COOKIE}=${valor}; Path=/; Max-Age=${DURACAO_SESSAO_S}; HttpOnly; Secure; SameSite=Strict`;
}

export function cookieApagado() {
  return `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;
}

/**
 * Para onde voltar depois do login. Só caminho do próprio site: "//x.com",
 * "/\x.com", "https://x.com" e afins viram "/". Sem isso a tela de login
 * vira trampolim para phishing (open redirect).
 */
export function destinoSeguro(volta) {
  if (typeof volta !== "string" || volta.length > 2048) return "/";
  if (!volta.startsWith("/") || volta.startsWith("//") || volta.startsWith("/\\")) return "/";
  if (/[\u0000-\u001f\\]/.test(volta)) return "/";
  try {
    const url = new URL(volta, "https://acta.invalid");
    if (url.origin !== "https://acta.invalid") return "/";
    if (url.pathname === "/entrar" || url.pathname === "/sair") return "/";
    return url.pathname + url.search;
  } catch {
    return "/";
  }
}

// ---------------------------------------------------------------------------
// Tentativas erradas, no KV (binding TENTATIVAS, ver wrangler.toml).
//
// O endereço não é gravado: a chave é um HMAC dele com o segredo, e o
// registro some sozinho no fim da janela. O KV é eventualmente
// consistente entre regiões; dentro da mesma região (que é de onde vem
// um mesmo atacante) a contagem é confiável o bastante para o que se quer
// aqui: tornar inviável adivinhar a senha tentando.
// ---------------------------------------------------------------------------

/** IPv4 inteiro; IPv6 pelo /64, que é o que um único cliente costuma ter. */
export function grupoDoEndereco(ip) {
  if (!ip) return "desconhecido";
  if (!ip.includes(":")) return ip;
  let partes = ip.toLowerCase().split("::");
  const esquerda = partes[0] ? partes[0].split(":") : [];
  const direita = partes.length > 1 && partes[1] ? partes[1].split(":") : [];
  const meio = Array(Math.max(0, 8 - esquerda.length - direita.length)).fill("0");
  const completo = [...esquerda, ...(partes.length > 1 ? meio : []), ...direita];
  return completo.slice(0, 4).map((h) => h.replace(/^0+(?=.)/, "")).join(":") + "::/64";
}

async function chaveDeTentativas(cfg, ip) {
  const chave = await chaveHmac(codificador.encode(cfg.segredo));
  return "falhas:" + hex(await hmac(chave, "tentativas\0" + grupoDoEndereco(ip))).slice(0, 40);
}

/** Quantos segundos o endereço ainda está bloqueado (0 = livre). */
export async function bloqueio(kv, cfg, ip, agoraS = Math.floor(Date.now() / 1000)) {
  const registro = await kv.get(await chaveDeTentativas(cfg, ip), "json");
  if (!registro || registro.fim <= agoraS) return 0;
  return registro.n >= LIMITE_FALHAS ? registro.fim - agoraS : 0;
}

export async function registrarFalha(kv, cfg, ip, agoraS = Math.floor(Date.now() / 1000)) {
  const chave = await chaveDeTentativas(cfg, ip);
  const anterior = await kv.get(chave, "json");
  const vigente = anterior && anterior.fim > agoraS;
  const registro = vigente
    ? { n: anterior.n + 1, fim: anterior.fim }
    : { n: 1, fim: agoraS + JANELA_FALHAS_S };
  // O KV exige expiração pelo menos 60 s no futuro.
  await kv.put(chave, JSON.stringify(registro), { expiration: Math.max(registro.fim, agoraS + 60) });
  return registro.n;
}

export async function limparFalhas(kv, cfg, ip) {
  await kv.delete(await chaveDeTentativas(cfg, ip));
}
