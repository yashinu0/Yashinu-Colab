#!/usr/bin/env bash

# k3s_install.sh – lightweight installer for a single‑node K3s cluster
# Supports Linux (Ubuntu/Debian) and WSL2 environments. macOS users can use multipass or Docker Desktop's k3s support.

set -euo pipefail

# Detect OS
if [[ "$(uname -s)" == "Linux" ]]; then
  OS="linux"
else
  echo "❌ This installer currently supports only Linux (including WSL)."
  exit 1
fi

# Choose latest stable release
K3S_VERSION=$(curl -s https://api.github.com/repos/k3s-io/k3s/releases/latest | grep '"tag_name"' | cut -d '"' -f4)
echo "📦 Installing K3s ${K3S_VERSION}..."

# Install via official script (adds systemd service)
curl -sfL https://get.k3s.io | INSTALL_K3S_VERSION=${K3S_VERSION} sh -

# Verify service is running
if systemctl is-active --quiet k3s; then
  echo "✅ K3s service is active."
else
  echo "❌ K3s service failed to start. Check logs with 'journalctl -u k3s'."
  exit 1
fi

# Export kubeconfig to project directory
KUBECONFIG_SRC="/etc/rancher/k3s/k3s.yaml"
KUBECONFIG_DEST="$(pwd)/infra/k3s/kubeconfig.yaml"
mkdir -p "$(dirname "$KUBECONFIG_DEST")"
cp "$KUBECONFIG_SRC" "$KUBECONFIG_DEST"
chmod 600 "$KUBECONFIG_DEST"

echo "📁 Kubeconfig saved to $KUBECONFIG_DEST"

echo "
Add the following line to your shell (or source infra/env.sh):"
 echo "export KUBECONFIG=$KUBECONFIG_DEST"
"

# End of script
