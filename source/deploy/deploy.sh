#!/usr/bin/env bash
# Builds the dashboard on this computer and installs it on an Ubuntu machine over SSH.
# Run from Git Bash (Windows), macOS or Linux:
#
#   deploy/deploy.sh user@host [--port 80] [--ssh-port 22] [--key FILE] [--skip-build]
#                    [--api | --api-env FILE] [--kiosk [--kiosk-user NAME]]
#
# --port        port the dashboard is served on (default 80)
# --ssh-port    SSH port of the machine (default 22)
# --key         SSH private key, if not the default one
# --skip-build  install the build already in frontend/dist
# --api-env     real data: install the data service (server/dashboard_api.py) with these settings
#               (copy server/api.env.example; it holds the SCORP token, keep it out of git)
# --api         real data, keeping the data service settings already on the machine
# --kiosk       the machine's own screen shows the dashboard: automatic login, full screen at boot,
#               screen always on (deploy/kiosk.sh); --kiosk-user picks the account (default: the
#               SSH user)
#
# The remote user needs sudo (you'll be asked for its password). Without --api / --api-env the
# dashboard runs on generated sample data.
set -euo pipefail

usage() { sed -n '4,21p' "$0" | sed 's/^# \{0,1\}//'; exit 1; }
[ $# -ge 1 ] || usage
TARGET="$1"; shift
PORT=80
SSH_PORT=22
KEY=""
BUILD=1
API=""
API_ENV=""
KIOSK=""
KIOSK_USER="${TARGET%@*}"
[ "$KIOSK_USER" != "$TARGET" ] || KIOSK_USER="$(whoami)"
while [ $# -gt 0 ]; do
  case "$1" in
    --port) PORT="$2"; shift 2 ;;
    --ssh-port) SSH_PORT="$2"; shift 2 ;;
    --key) KEY="$2"; shift 2 ;;
    --skip-build) BUILD=0; shift ;;
    --api) API=1; shift ;;
    --api-env) API=1; API_ENV="$2"; shift 2 ;;
    --kiosk) KIOSK=1; shift ;;
    --kiosk-user) KIOSK_USER="$2"; shift 2 ;;
    *) usage ;;
  esac
done
[ -z "$API_ENV" ] || [ -f "$API_ENV" ] || { echo "no such file: $API_ENV" >&2; exit 1; }

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SSH_OPTS=(-p "$SSH_PORT")
SCP_OPTS=(-P "$SSH_PORT")
if [ -n "$KEY" ]; then SSH_OPTS+=(-i "$KEY"); SCP_OPTS+=(-i "$KEY"); fi

if [ "$BUILD" = 1 ]; then
  echo "== building"
  cd "$ROOT/frontend"
  [ -d node_modules ] || npm ci
  # with real data the dashboard asks the data service behind nginx (same address, /api/dashboard).
  # Git Bash would turn "/api/dashboard" into a Windows path: switch that off for the build.
  if [ -n "$API" ]; then
    MSYS_NO_PATHCONV=1 MSYS2_ENV_CONV_EXCL='*' VITE_API_BASE=/api/dashboard npm run build
  else
    VITE_API_BASE= npm run build
  fi
  cd "$ROOT"
fi
[ -f "$ROOT/frontend/dist/index.html" ] || { echo "no build in frontend/dist" >&2; exit 1; }

echo "== packing"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
tar -czf "$WORK/release.tar.gz" -C "$ROOT/frontend/dist" .
FILES=("$WORK/release.tar.gz")
# scripts and settings go up with LF line endings whatever the checkout uses
lf() { tr -d '\r' < "$1" > "$WORK/$2"; FILES+=("$WORK/$2"); }
lf "$ROOT/deploy/install.sh" install.sh
lf "$ROOT/deploy/nginx-site.conf" nginx-site.conf
[ -z "$API" ] || lf "$ROOT/server/dashboard_api.py" dashboard_api.py
[ -z "$API" ] || lf "$ROOT/deploy/renew-token.sh" renew-token.sh
[ -z "$API_ENV" ] || lf "$API_ENV" api.env
[ -z "$KIOSK" ] || lf "$ROOT/deploy/kiosk.sh" kiosk.sh

REMOTE_DIR="/tmp/solar-dashboard-deploy"
INSTALL="sudo bash $REMOTE_DIR/install.sh --release $REMOTE_DIR/release.tar.gz --port $PORT"
[ -z "$API" ] || INSTALL+=" --api-server $REMOTE_DIR/dashboard_api.py"
[ -z "$API_ENV" ] || INSTALL+=" --api-env $REMOTE_DIR/api.env"
[ -z "$KIOSK" ] || INSTALL+=" && sudo bash $REMOTE_DIR/kiosk.sh --user $KIOSK_USER --url http://localhost:$PORT/"

echo "== uploading to $TARGET"
ssh "${SSH_OPTS[@]}" "$TARGET" "rm -rf $REMOTE_DIR && mkdir -m 700 -p $REMOTE_DIR"
scp "${SCP_OPTS[@]}" "${FILES[@]}" "$TARGET:$REMOTE_DIR/"

echo "== installing (sudo)"
ssh -t "${SSH_OPTS[@]}" "$TARGET" "$INSTALL; status=\$?; rm -rf $REMOTE_DIR; exit \$status"
