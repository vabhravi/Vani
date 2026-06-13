#!/usr/bin/env bash
# =============================================================
# scripts/setup_emscripten.sh
# One-shot Emscripten SDK installer — ARM64 / Apple Silicon safe
# =============================================================
set -euo pipefail

EMSDK_VERSION="3.1.61"   # Pin to a tested, stable version
EMSDK_DIR="${HOME}/.emsdk"

ARCH=$(uname -m)
OS=$(uname -s)

echo "🔍 Detected: OS=${OS}, ARCH=${ARCH}"

# ── macOS ARM64 (Apple Silicon) guard ────────────────────────
if [[ "${OS}" == "Darwin" && "${ARCH}" == "arm64" ]]; then
  echo "✅ Apple Silicon detected — emsdk ${EMSDK_VERSION} natively supports ARM64."
  # Ensure Rosetta 2 is NOT used by unsetting arch flags
  export ARCHFLAGS="-arch arm64"
fi

# ── Clone or update emsdk ────────────────────────────────────
if [[ -d "${EMSDK_DIR}" ]]; then
  echo "📦 emsdk already cloned at ${EMSDK_DIR}, pulling latest..."
  git -C "${EMSDK_DIR}" pull --ff-only
else
  echo "📥 Cloning emsdk into ${EMSDK_DIR}..."
  git clone https://github.com/emscripten-core/emsdk.git "${EMSDK_DIR}"
fi

cd "${EMSDK_DIR}"

# ── Install and activate the pinned version ───────────────────
echo "⚙️  Installing Emscripten ${EMSDK_VERSION}..."
./emsdk install "${EMSDK_VERSION}"
./emsdk activate "${EMSDK_VERSION}"

# ── Source the environment ────────────────────────────────────
# shellcheck disable=SC1091
source "${EMSDK_DIR}/emsdk_env.sh"

# ── Verify ────────────────────────────────────────────────────
echo ""
echo "✅ Emscripten installed successfully:"
emcc --version

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Add this to your shell profile (~/.zshrc or ~/.bashrc):"
echo "  source \"${EMSDK_DIR}/emsdk_env.sh\""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
