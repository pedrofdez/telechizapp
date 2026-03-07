#!/usr/bin/env bash
# TELECHIZAPP — update script
# Run on the server to push new code and restart the service
# Usage: sudo bash update.sh
set -euo pipefail

APP_DIR="/opt/telechizapp"
APP_USER="telechizapp"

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
