#!/usr/bin/env bash
# Monta em dist/ exatamente o que vai para o Cloudflare Pages: as páginas,
# css/, js/ e o _headers. Fica de fora o que não é site (README, TODO,
# tests/, functions/ — esta última o wrangler compila à parte, a partir da
# raiz do repositório).
#
# Também carimba a versão: js/comum/versao.js é commitado com "dev" e aqui
# recebe o hash do commit (ver "Rodapé e carimbo de versão" no README).
#
#   scripts/montar.sh [hash]     # sem hash: GITHUB_SHA, ou git rev-parse HEAD
set -euo pipefail

raiz="$(cd "$(dirname "$0")/.." && pwd)"
cd "$raiz"

versao="${1:-${GITHUB_SHA:-$(git rev-parse HEAD)}}"
if ! [[ "$versao" =~ ^[0-9a-f]{40}$ ]]; then
  echo "hash de commit inválido: '$versao'" >&2
  exit 1
fi

rm -rf dist
mkdir -p dist
cp ./*.html _headers dist/
cp -r css js dist/

echo "window.ACTA_VERSAO = \"$versao\";" > dist/js/comum/versao.js

# O Pages recusa arquivo acima de 25 MiB; melhor falhar aqui, com o nome.
grandes="$(find dist -type f -size +25M)"
if [ -n "$grandes" ]; then
  echo "arquivo acima do limite de 25 MiB do Cloudflare Pages:" >&2
  echo "$grandes" >&2
  exit 1
fi

echo "dist/ montado ($(find dist -type f | wc -l) arquivos, versão ${versao:0:7})"
