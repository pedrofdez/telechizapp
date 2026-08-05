#!/usr/bin/env bash
# TELECHIZAPP — one-shot VPS deploy
#
# Prerequisite: clone this repo into /opt/telechizapp first, then run from there.
#   sudo apt-get update && sudo apt-get install -y git
#   sudo git clone https://github.com/YOUR_USER/telechizapp.git /opt/telechizapp
#   cd /opt/telechizapp
#   sudo bash deploy.sh yourdomain.com
set -euo pipefail

DOMAIN="${1:-}"
APP_DIR="/opt/telechizapp"
APP_USER="telechizapp"

if [[ -z "$DOMAIN" ]]; then
  echo "Usage: sudo bash deploy.sh yourdomain.com"
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
if [[ "$SCRIPT_DIR" != "$APP_DIR" ]]; then
  echo "ERROR: deploy.sh must be run from $APP_DIR (a git clone of the repo)."
  echo ""
  echo "  sudo git clone https://github.com/YOUR_USER/telechizapp.git $APP_DIR"
  echo "  cd $APP_DIR"
  echo "  sudo bash deploy.sh $DOMAIN"
  exit 1
fi

echo "==> Updating system packages"
apt-get update -qq
apt-get install -y -qq curl gnupg2 git

# ── 1. Node.js 22 LTS ──────────────────────────────────────
if ! command -v node &>/dev/null || [[ "$(node -e 'console.log(+process.versions.node.split(".")[0])')" -lt 22 ]]; then
  echo "==> Installing Node.js 22 LTS"
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
echo "Node $(node -v) — npm $(npm -v)"

# ── 2. Caddy ───────────────────────────────────────────────
if ! command -v caddy &>/dev/null; then
  echo "==> Installing Caddy"
  apt-get install -y debian-keyring debian-archive-keyring apt-transport-https
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | tee /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -qq
  apt-get install -y caddy
fi
echo "Caddy $(caddy version)"

# ── 3. App user ────────────────────────────────────────────
if ! id "$APP_USER" &>/dev/null; then
  echo "==> Creating system user: $APP_USER"
  useradd --system --no-create-home --shell /bin/false "$APP_USER"
fi

# ── 4. Allow root to run git in this dir (owned by APP_USER post-chown) ───
git config --global --add safe.directory "$APP_DIR" || true

# ── 5. Install deps + build (in place — APP_DIR is the git clone) ─────────
echo "==> Installing npm dependencies"
cd "$APP_DIR"
npm ci

echo "==> Compiling TypeScript"
npx tsc && rm -rf dist/views dist/public && cp -r src/views dist/views && cp -r public dist/public

# ── 6. Create data dir ─────────────────────────────────────
mkdir -p "$APP_DIR/data"
chown -R "$APP_USER:$APP_USER" "$APP_DIR"

# ── 7. Caddy config ────────────────────────────────────────
echo "==> Writing Caddyfile"
cat > /etc/caddy/Caddyfile <<EOF
$DOMAIN {
    reverse_proxy localhost:8000
}
EOF
systemctl reload caddy || systemctl restart caddy

# ── 8. systemd service ─────────────────────────────────────
echo "==> Installing systemd service"
cp "$APP_DIR/telechizapp.service" /etc/systemd/system/telechizapp.service
systemctl daemon-reload
systemctl enable telechizapp

echo ""
echo "============================================================"
echo "  TELECHIZAPP deployed to $APP_DIR"
echo "  Domain: https://$DOMAIN"
echo ""
echo "  1. Create a Google OAuth client (Web application) at"
echo "     https://console.cloud.google.com/apis/credentials"
echo "     Authorized redirect URI:"
echo "       https://$DOMAIN/auth/google/callback"
echo ""
echo "  2. Edit /etc/systemd/system/telechizapp.service to set:"
echo "       BASE_URL=https://$DOMAIN"
echo "       GOOGLE_CLIENT_ID  GOOGLE_CLIENT_SECRET"
echo "       ADMIN_EMAIL   (your Google address — makes you admin)"
echo "       ADMIN_PHONE  ADMIN_NAME  ADMIN_PIN  SECRET_KEY"
echo ""
echo "  Then start the service:"
echo "    sudo systemctl start telechizapp"
echo "    sudo systemctl status telechizapp"
echo ""
echo "  For future updates: push to GitHub, then on the server:"
echo "    cd $APP_DIR && sudo bash update.sh"
echo "============================================================"
