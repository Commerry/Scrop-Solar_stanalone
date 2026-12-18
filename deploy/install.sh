#!/usr/bin/env bash
# Installs the SCORP solar dashboard on an Ubuntu Desktop machine, the same way it runs on the Pi:
#   nginx serves web/ on port 80 and passes /api/dashboard/ to the data service (127.0.0.1:3001),
#   the data service reads SCORP with the token in /etc/solar-dashboard/api.env,
#   Chromium shows http://localhost/ full screen after the kiosk user logs in.
#
#   sudo bash deploy/install.sh            (run from the project folder, as the kiosk user with sudo)
#
# Safe to run again: it installs a new release of web/ and keeps api.env.
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "run with sudo" >&2; exit 1; }
KIOSK_USER="${SUDO_USER:?run with sudo from the kiosk user account}"
KIOSK_HOME=$(getent passwd "$KIOSK_USER" | cut -d: -f6)
SRC=$(cd "$(dirname "$0")/.." && pwd)
D="$SRC/deploy"

echo "== 1/6 packages (nginx, chromium)"
apt-get update -q
DEBIAN_FRONTEND=noninteractive apt-get install -y -q nginx python3 dconf-cli
snap list chromium >/dev/null 2>&1 || snap install chromium

echo "== 2/6 web page"
REL="/var/www/solar-dashboard/releases/$(date +%Y%m%d-%H%M%S)"
mkdir -p "$REL"
cp -r "$SRC/web/." "$REL/"
chown -R root:root "$REL"; chmod -R a+rX "$REL"
ln -sfn "$REL" /var/www/solar-dashboard/current
ls -1dt /var/www/solar-dashboard/releases/* | tail -n +4 | xargs -r rm -rf

echo "== 3/6 data service"
install -d -m 755 /opt/solar-dashboard /etc/solar-dashboard
install -m 644 "$SRC/server/dashboard_api.py" /opt/solar-dashboard/dashboard_api.py
install -m 755 "$D/renew-token.sh" /opt/solar-dashboard/renew-token.sh
[ -f /etc/solar-dashboard/api.env ] || install -m 600 "$D/api.env.example" /etc/solar-dashboard/api.env
install -m 644 "$D/systemd/solar-dashboard-api.service" /etc/systemd/system/solar-dashboard-api.service
systemctl daemon-reload
systemctl enable solar-dashboard-api
systemctl restart solar-dashboard-api

echo "== 4/6 nginx"
install -m 644 "$D/nginx/solar-dashboard.conf" /etc/nginx/sites-available/solar-dashboard
ln -sfn /etc/nginx/sites-available/solar-dashboard /etc/nginx/sites-enabled/solar-dashboard
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl enable --now nginx
systemctl reload nginx

echo "== 5/6 full-screen display for $KIOSK_USER"
install -m 755 "$D/kiosk/solar-dashboard-kiosk" /usr/local/bin/solar-dashboard-kiosk
[ -f /etc/solar-dashboard/kiosk.conf ] || install -m 644 "$D/kiosk/kiosk.conf" /etc/solar-dashboard/kiosk.conf
install -d -o "$KIOSK_USER" -g "$KIOSK_USER" "$KIOSK_HOME/.config/autostart"
install -m 644 -o "$KIOSK_USER" -g "$KIOSK_USER" "$D/kiosk/solar-dashboard-kiosk.desktop" "$KIOSK_HOME/.config/autostart/"
install -d /etc/dconf/profile /etc/dconf/db/local.d/locks
install -m 644 "$D/dconf/profile-user" /etc/dconf/profile/user
install -m 644 "$D/dconf/90-solar-dashboard-kiosk" /etc/dconf/db/local.d/90-solar-dashboard-kiosk
install -m 644 "$D/dconf/90-solar-dashboard-kiosk.locks" /etc/dconf/db/local.d/locks/90-solar-dashboard-kiosk
dconf update
CONF=/etc/gdm3/custom.conf
if ! grep -q "^AutomaticLogin=$KIOSK_USER" "$CONF"; then
  cp -n "$CONF" "$CONF.before-solar"
  sed -i -E '/^AutomaticLogin(Enable)?=/d' "$CONF"
  sed -i "/^\[daemon\]/a AutomaticLoginEnable=true\nAutomaticLogin=$KIOSK_USER" "$CONF"
fi

echo "== 6/6 SCORP token"
if grep -qE '^SCORP_API_TOKEN=.+' /etc/solar-dashboard/api.env; then
  echo "token already set in /etc/solar-dashboard/api.env"
else
  bash /opt/solar-dashboard/renew-token.sh
fi
echo "== done. Restart the machine to start the full-screen display: sudo reboot"
