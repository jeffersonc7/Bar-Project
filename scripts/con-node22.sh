#!/usr/bin/env bash
# Ejecuta un comando del proyecto con Node 22 aunque la terminal tenga activo otro Node
# (p. ej. el Node 18 del sistema en una terminal abierta antes de instalar nvm).
# Vite 7 necesita Node 20.19+; con Node 18 falla con "crypto.hash is not a function".
#   uso (desde package.json): bash scripts/con-node22.sh vite build
set -e

# Vite 7 pide Node 20.19+ o 22.12+ (engines del proyecto: >=22.12): se compara la versión completa, no solo
# el número mayor (un Node 22.5 pasaría la prueba del mayor y fallaría con un error confuso).
version_ok() {
  node -p 'const [a, b] = process.versions.node.split(".").map(Number); (a > 22 || (a === 22 && b >= 12)) ? 1 : 0' 2>/dev/null || echo 0
}

if [ "$(version_ok)" != 1 ]; then
  if [ -s "$HOME/.nvm/nvm.sh" ]; then
    # npm define npm_config_prefix al lanzar scripts y nvm se niega a funcionar si existe.
    unset npm_config_prefix
    # shellcheck disable=SC1091
    . "$HOME/.nvm/nvm.sh"
    if ! nvm use 22 >/dev/null 2>&1 || [ "$(version_ok)" != 1 ]; then
      echo "Esta app necesita Node 22.12 o más nuevo (tienes $(node -v 2>/dev/null || echo 'ninguno')). Corre:  nvm install 22" >&2
      exit 1
    fi
  else
    echo "Esta app necesita Node 22.12 o más nuevo (tienes $(node -v 2>/dev/null || echo 'ninguno')). Instálalo con nvm: https://github.com/nvm-sh/nvm" >&2
    exit 1
  fi
fi

exec npx --no-install "$@"
