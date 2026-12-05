#!/usr/bin/env bash
set -euo pipefail

TSRS_TAG="${TSRS_TAG:-v7.1.0-beta.tsrs7}"
TSRS_SRC="${TSRS_SRC:-$HOME/.local/src/tsrs}"
TSRS_BIN_DIR="${TSRS_BIN_DIR:-$HOME/.local/bin}"

if [[ ! -d "$TSRS_SRC/.git" ]]; then
  mkdir -p "$(dirname "$TSRS_SRC")"
  git clone --depth 1 --branch "$TSRS_TAG" https://github.com/oxc-project/tsrs.git "$TSRS_SRC"
fi

# shellcheck disable=SC1091
source "$HOME/.cargo/env"

cd "$TSRS_SRC"

CARGO_BUILD_JOBS="${CARGO_BUILD_JOBS:-1}" \
CARGO_PROFILE_CI_CODEGEN_UNITS="${CARGO_PROFILE_CI_CODEGEN_UNITS:-4}" \
  cargo build --profile ci -p tsrs_cli -p tsrs_lint --features tsrs_core/plain-ptrs

mkdir -p "$TSRS_BIN_DIR"
install -m 755 target/ci/tsrs target/ci/tsrs-lint "$TSRS_BIN_DIR/"

printf 'Installed %s/tsrs and %s/tsrs-lint\n' "$TSRS_BIN_DIR" "$TSRS_BIN_DIR"
