#!/usr/bin/env bash
# TELECHIZAPP — update script
# Run on the server to push new code and restart the service
# Usage: sudo bash update.sh
set -euo pipefail

SRC_DIR="$(cd "$(dirname "$0")" && pwd)"
APP_DIR="/opt/telechizapp"
APP_USER="telechizapp"

echo "==> Syncing code to $APP_DIR"
rsync -a --delete \
  --exclude 'node_modules' \
  --exclude 'dist' \
  --exclude 'data' \
  --exclude '.git' \
  "$SRC_DIR/" "$APP_DIR/"

echo "==> Installing dependencies"
cd "$APP_DIR"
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
