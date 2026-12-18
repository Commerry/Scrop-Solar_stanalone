#!/usr/bin/env bash
# Installs or updates the Solar Energy Dashboard on this Ubuntu machine, served by nginx.
# deploy/deploy.sh runs it for you; by hand, from the folder holding the files:
#
#   sudo bash install.sh --release release.tar.gz [--port 80] [--name solar-dashboard]
#                        [--api-server dashboard_api.py [--api-env api.env]]
#
# Each release is unpacked to /var/www/<name>/releases/<date-time> and /var/www/<name>/current
# points at the newest; the 3 newest are kept. To roll back:
#   sudo ln -sfn /var/www/solar-dashboard/releases/<older> /var/www/solar-dashboard/current
#
# --api-server installs (or updates) the data service that answers the dashboard from the SCORP
# API: /opt/<name>/dashboard_api.py, run by systemd as <name>-api. Its settings and token go to
# /etc/<name>/api.env (readable by root only) from --api-env; without --api-env the file already
# there is kept.
set -euo pipefail

RELEASE=""
PORT=80
NAME=solar-dashboard
API_SERVER=""
API_ENV=""
while [ $# -gt 0 ]; do
  case "$1" in
    --release) RELEASE="$2"; shift 2 ;;
    --port) PORT="$2"; shift 2 ;;
    --name) NAME="$2"; shift 2 ;;
    --api-server) API_SERVER="$2"; shift 2 ;;
    --api-env) API_ENV="$2"; shift 2 ;;
    *) echo "unknown option: $1" >&2; exit 1 ;;
  esac
done

[ "$(id -u)" -eq 0 ] || { echo "run with sudo" >&2; exit 1; }
[ -f "$RELEASE" ] || { echo "release file not found: $RELEASE" >&2; exit 1; }
case "$PORT" in ''|*[!0-9]*) echo "--port must be a number" >&2; exit 1 ;; esac
[ -z "$API_SERVER" ] || [ -f "$API_SERVER" ] || { echo "data service file not found: $API_SERVER" >&2; exit 1; }
[ -z "$API_ENV" ] || [ -f "$API_ENV" ] || { echo "api env file not found: $API_ENV" >&2; exit 1; }
if [ -n "$API_SERVER" ] && [ -z "$API_ENV" ] && [ ! -f "/etc/$NAME/api.env" ]; then
  echo "the data service needs its settings the first time: --api-env api.env (see server/api.env.example)" >&2
  exit 1
fi

HERE="$(cd "$(dirname "$0")" && pwd)"
BASE="/var/www/$NAME"
STAMP="$(date +%Y%m%d-%H%M%S)"
SITE_AVAILABLE="/etc/nginx/sites-available/$NAME"
SITE_ENABLED="/etc/nginx/sites-enabled/$NAME"

# ── nginx ──
if ! command -v nginx >/dev/null 2>&1; then
  echo "== installing nginx"
  apt-get update -y
  DEBIAN_FRONTEND=noninteractive apt-get install -y nginx
fi

# ── unpack the release ──
echo "== unpacking release $STAMP"
mkdir -p "$BASE/releases/$STAMP"
tar -xzf "$RELEASE" -C "$BASE/releases/$STAMP"
if [ ! -f "$BASE/releases/$STAMP/index.html" ]; then
  rm -rf "$BASE/releases/$STAMP"
  echo "the release has no index.html" >&2
  exit 1
fi
find "$BASE/releases/$STAMP" -type d -exec chmod 755 {} +
find "$BASE/releases/$STAMP" -type f -exec chmod 644 {} +
PREVIOUS="$(readlink -f "$BASE/current" 2>/dev/null || true)"
ln -sfn "$BASE/releases/$STAMP" "$BASE/current"

# ── site config ──
echo "== nginx site on port $PORT"
sed -e "s#__PORT__#$PORT#g" -e "s#__ROOT__#$BASE/current#g" "$HERE/nginx-site.conf" > "$SITE_AVAILABLE"
ln -sfn "$SITE_AVAILABLE" "$SITE_ENABLED"
# The stock "Welcome to nginx" site also takes port 80: switch it off when this site needs port 80
DISABLED_DEFAULT=""
if [ "$PORT" = 80 ] && [ -L /etc/nginx/sites-enabled/default ] && grep -q "root /var/www/html" /etc/nginx/sites-available/default 2>/dev/null; then
  rm /etc/nginx/sites-enabled/default
  DISABLED_DEFAULT=1
  echo "   switched off nginx's stock default site (it also used port 80)"
fi

if ! nginx -t; then
  echo "nginx rejected the configuration, putting the previous one back" >&2
  rm -f "$SITE_ENABLED"
  [ -n "$DISABLED_DEFAULT" ] && ln -s /etc/nginx/sites-available/default /etc/nginx/sites-enabled/default
  [ -n "$PREVIOUS" ] && ln -sfn "$PREVIOUS" "$BASE/current"
  exit 1
fi
systemctl enable nginx >/dev/null 2>&1 || true
if systemctl is-active --quiet nginx; then systemctl reload nginx; else systemctl start nginx; fi

# ── keep the 3 newest releases ──
ls -1dt "$BASE"/releases/*/ | tail -n +4 | xargs -r rm -rf

# ── data service (SCORP API → dashboard) ──
if [ -n "$API_SERVER" ]; then
  echo "== data service $NAME-api"
  command -v python3 >/dev/null 2>&1 || { apt-get update -y; DEBIAN_FRONTEND=noninteractive apt-get install -y python3; }
  install -d -m 755 "/opt/$NAME"
  install -m 644 "$API_SERVER" "/opt/$NAME/dashboard_api.py"
  # makes a new SCORP token when the old one runs out: sudo bash /opt/<name>/renew-token.sh
  [ ! -f "$HERE/renew-token.sh" ] || install -m 755 "$HERE/renew-token.sh" "/opt/$NAME/renew-token.sh"
  # the folder also holds kiosk.conf (deploy/kiosk.sh), read at login: only the token file is private
  install -d -m 755 "/etc/$NAME"
  if [ -n "$API_ENV" ]; then
    tr -d '\r' < "$API_ENV" > "/etc/$NAME/api.env"
    chmod 600 "/etc/$NAME/api.env"
  fi
  cat > "/etc/systemd/system/$NAME-api.service" <<UNIT
[Unit]
Description=Solar dashboard data service (SCORP API to dashboard)
After=network-online.target
Wants=network-online.target

[Service]
ExecStart=/usr/bin/python3 /opt/$NAME/dashboard_api.py
EnvironmentFile=/etc/$NAME/api.env
Environment=LISTEN=127.0.0.1:3001 CACHE_DIR=/var/cache/$NAME-api DASHBOARD_API_ENV=/dev/null PYTHONUNBUFFERED=1
DynamicUser=yes
CacheDirectory=$NAME-api
Restart=always
RestartSec=5
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes

[Install]
WantedBy=multi-user.target
UNIT
  systemctl daemon-reload
  systemctl enable "$NAME-api" >/dev/null 2>&1
  systemctl restart "$NAME-api"
  ok=""
  for _ in $(seq 1 20); do
    if python3 -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:3001/api/dashboard/health', timeout=3)" 2>/dev/null; then ok=1; break; fi
    sleep 1
  done
  if [ -n "$ok" ]; then
    echo "   running (log: journalctl -u $NAME-api)"
  else
    echo "   the data service did not start — see: journalctl -u $NAME-api" >&2
    exit 1
  fi
fi

# ── firewall ──
if command -v ufw >/dev/null 2>&1 && ufw status | grep -q "Status: active"; then
  ufw allow "$PORT/tcp" >/dev/null
  echo "   opened port $PORT in ufw"
fi

IP="$(hostname -I 2>/dev/null | awk '{print $1}')"
echo "== done: http://${IP:-<this machine>}:$PORT/   (release $STAMP)"
