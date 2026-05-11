#!/usr/bin/env bash
# TELECHIZAPP — pull latest from GitHub, rebuild, restart
# Usage: cd /opt/telechizapp && sudo bash update.sh
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")" && pwd)"
APP_USER="telechizapp"

cd "$APP_DIR"

echo "==> Pulling latest from origin"
git -c safe.directory="$APP_DIR" pull --ff-only

echo "==> Installing dependencies"
npm ci

echo "==> Building"
npx tsc && rm -rf dist/views dist/public && cp -r src/views dist/views && cp -r public dist/public

echo "==> Fixing permissions"
chown -R "$APP_USER:$APP_USER" "$APP_DIR"

echo "==> Restarting service"
systemctl restart telechizapp

echo ""
echo "Done. Status:"
systemctl status telechizapp --no-pager
