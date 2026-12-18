#!/usr/bin/env bash
# Turns an Ubuntu desktop (GNOME with GDM) into the dashboard's screen:
# · logs NAME in by itself at boot
# · opens the dashboard full screen in Chromium at login, and again whenever Chromium closes
# · keeps the screen on: no blanking, dimming, lock screen or sleep
# · nothing pops up over the dashboard: no notifications, update or crash dialogs
# deploy/deploy.sh --kiosk runs it for you; by hand:
#
#   sudo bash kiosk.sh --user NAME [--url http://localhost/]
#   sudo bash kiosk.sh --user NAME --remove        # back to a normal desktop
#
# Takes effect at the next boot (or log out and in).
set -euo pipefail

USER_NAME=""
URL="http://localhost/"
REMOVE=""
while [ $# -gt 0 ]; do
  case "$1" in
    --user) USER_NAME="$2"; shift 2 ;;
    --url) URL="$2"; shift 2 ;;
    --remove) REMOVE=1; shift ;;
    *) echo "unknown option: $1" >&2; exit 1 ;;
  esac
done

[ "$(id -u)" -eq 0 ] || { echo "run with sudo" >&2; exit 1; }
[ -n "$USER_NAME" ] && id "$USER_NAME" >/dev/null 2>&1 || { echo "--user must name an existing user" >&2; exit 1; }
[ -f /etc/gdm3/custom.conf ] || { echo "this needs an Ubuntu desktop with GNOME and GDM (/etc/gdm3/custom.conf)" >&2; exit 1; }

HOME_DIR="$(getent passwd "$USER_NAME" | cut -d: -f6)"
GROUP_NAME="$(id -gn "$USER_NAME")"
LAUNCHER=/usr/local/bin/solar-dashboard-kiosk
CONF=/etc/solar-dashboard/kiosk.conf
AUTOSTART_DIR="$HOME_DIR/.config/autostart"
AUTOSTART="$AUTOSTART_DIR/solar-dashboard-kiosk.desktop"
NOTIFIER="$AUTOSTART_DIR/update-notifier.desktop"
DCONF_KEYS=/etc/dconf/db/local.d/90-solar-dashboard-kiosk
DCONF_LOCKS=/etc/dconf/db/local.d/locks/90-solar-dashboard-kiosk
SLEEP_TARGETS="sleep.target suspend.target hibernate.target hybrid-sleep.target"

# key=value in GDM's [daemon] section (replacing a commented-out example when there is one)
gdm_set() {
  local f=/etc/gdm3/custom.conf
  if grep -qE "^[[:space:]]*#?[[:space:]]*$1[[:space:]]*=" "$f"; then
    sed -i -E "s|^[[:space:]]*#?[[:space:]]*$1[[:space:]]*=.*|$1=$2|" "$f"
  else
    sed -i "/^\[daemon\]/a $1=$2" "$f"
  fi
}

if [ -n "$REMOVE" ]; then
  echo "== back to a normal desktop for $USER_NAME"
  gdm_set AutomaticLoginEnable false
  rm -f "$AUTOSTART" "$NOTIFIER" "$LAUNCHER" "$DCONF_KEYS" "$DCONF_LOCKS" "$CONF"
  command -v dconf >/dev/null 2>&1 && dconf update
  # shellcheck disable=SC2086
  systemctl unmask $SLEEP_TARGETS >/dev/null 2>&1 || true
  if [ -f /etc/default/apport ]; then sed -i 's/^enabled=0/enabled=1/' /etc/default/apport; systemctl enable apport >/dev/null 2>&1 || true; fi
  echo "== done (takes effect at the next boot)"
  exit 0
fi

# ── Chromium ──
if ! command -v chromium >/dev/null 2>&1 && ! command -v chromium-browser >/dev/null 2>&1 && [ ! -x /snap/bin/chromium ]; then
  echo "== installing Chromium"
  if command -v snap >/dev/null 2>&1; then snap install chromium
  else apt-get update -y && DEBIAN_FRONTEND=noninteractive apt-get install -y chromium; fi
fi

# ── log in by itself ──
echo "== automatic login: $USER_NAME"
gdm_set AutomaticLoginEnable true
gdm_set AutomaticLogin "$USER_NAME"

# ── the launcher: full screen, reopened if it closes ──
echo "== dashboard at login: $URL"
install -d -m 755 /etc/solar-dashboard
cat > "$CONF" <<EOF
# Read by $LAUNCHER at every start of Chromium
URL=$URL
# extra Chromium flags, e.g. --force-device-scale-factor=1
FLAGS=
EOF
chmod 644 "$CONF"
cat > "$LAUNCHER" <<'EOF'
#!/bin/bash
# Opens the dashboard full screen and opens it again whenever Chromium closes (a crash, a snap
# update, Alt+F4). Started at login by ~/.config/autostart/solar-dashboard-kiosk.desktop
# (deploy/kiosk.sh). Settings: /etc/solar-dashboard/kiosk.conf, read again at every start
settings() {
  URL=http://localhost/
  FLAGS=
  if [ -r /etc/solar-dashboard/kiosk.conf ]; then . /etc/solar-dashboard/kiosk.conf; fi
}
settings
BROWSER=$(command -v chromium || command -v chromium-browser || echo /snap/bin/chromium)
PROFILE="$HOME/snap/chromium/common/solar-dashboard-kiosk"
mkdir -p "$PROFILE"
# at boot the web server may still be starting: wait for it (up to 2 minutes)
for _ in $(seq 1 60); do
  python3 -c "import sys, urllib.request; urllib.request.urlopen(sys.argv[1], timeout=3)" "$URL" 2>/dev/null && break
  sleep 2
done
while true; do
  settings
  # after a power cut Chromium would offer to restore the last session: record a clean exit
  PREFS="$PROFILE/Default/Preferences"
  [ -f "$PREFS" ] && sed -i -e 's/"exited_cleanly":false/"exited_cleanly":true/' \
    -e 's/"exit_type":"[A-Za-z]*"/"exit_type":"Normal"/' "$PREFS"
  # shellcheck disable=SC2086
  "$BROWSER" --kiosk --user-data-dir="$PROFILE" --ozone-platform-hint=auto \
    --noerrdialogs --disable-infobars --no-first-run --no-default-browser-check \
    --password-store=basic --disable-session-crashed-bubble --hide-crash-restore-bubble \
    --disable-features=Translate,MediaRouter --disable-component-update \
    --check-for-update-interval=31536000 --overscroll-history-navigation=0 --disable-pinch \
    $FLAGS "$URL"
  sleep 3
done
EOF
chmod 755 "$LAUNCHER"

install -d -o "$USER_NAME" -g "$GROUP_NAME" "$HOME_DIR/.config" "$AUTOSTART_DIR"
cat > "$AUTOSTART" <<EOF
[Desktop Entry]
Type=Application
Name=Solar dashboard (full screen)
Exec=$LAUNCHER
X-GNOME-Autostart-enabled=true
NoDisplay=true
EOF
# Ubuntu's update notifier would open the Software Updater window over the dashboard
if [ -f /etc/xdg/autostart/update-notifier.desktop ]; then
  printf '[Desktop Entry]\nType=Application\nName=update-notifier\nExec=update-notifier\nHidden=true\n' > "$NOTIFIER"
fi
# the first-login welcome tour
[ -f "$HOME_DIR/.config/gnome-initial-setup-done" ] || echo yes > "$HOME_DIR/.config/gnome-initial-setup-done"
chown "$USER_NAME:$GROUP_NAME" "$AUTOSTART" "$HOME_DIR/.config/gnome-initial-setup-done"
if [ -f "$NOTIFIER" ]; then chown "$USER_NAME:$GROUP_NAME" "$NOTIFIER"; fi

# ── screen always on, nothing over the dashboard (system-wide GNOME settings, locked) ──
echo "== screen always on, no lock screen, notifications or pop-ups"
command -v dconf >/dev/null 2>&1 || { apt-get update -y; DEBIAN_FRONTEND=noninteractive apt-get install -y dconf-cli; }
install -d /etc/dconf/profile /etc/dconf/db/local.d/locks
if [ ! -f /etc/dconf/profile/user ]; then
  printf 'user-db:user\nsystem-db:local\n' > /etc/dconf/profile/user
elif ! grep -q '^system-db:local' /etc/dconf/profile/user; then
  echo 'system-db:local' >> /etc/dconf/profile/user
fi
cat > "$DCONF_KEYS" <<'EOF'
# Dashboard screen (deploy/kiosk.sh): never blank, dim, lock or sleep; nothing pops up over it
[org/gnome/desktop/session]
idle-delay=uint32 0

[org/gnome/desktop/screensaver]
lock-enabled=false
idle-activation-enabled=false
ubuntu-lock-on-suspend=false

[org/gnome/desktop/lockdown]
disable-lock-screen=true

[org/gnome/settings-daemon/plugins/power]
sleep-inactive-ac-type='nothing'
sleep-inactive-battery-type='nothing'
idle-dim=false

[org/gnome/desktop/notifications]
show-banners=false

[org/gnome/desktop/interface]
enable-hot-corners=false

[org/gnome/shell]
welcome-dialog-last-shown-version='999'

[com/ubuntu/update-notifier]
no-show-notifications=true
regular-auto-launch-interval=3650
EOF
cat > "$DCONF_LOCKS" <<'EOF'
/org/gnome/desktop/session/idle-delay
/org/gnome/desktop/screensaver/lock-enabled
/org/gnome/desktop/screensaver/idle-activation-enabled
/org/gnome/desktop/lockdown/disable-lock-screen
/org/gnome/settings-daemon/plugins/power/sleep-inactive-ac-type
/org/gnome/settings-daemon/plugins/power/idle-dim
/org/gnome/desktop/notifications/show-banners
EOF
dconf update

# the machine never suspends; crash reports don't open dialogs
# shellcheck disable=SC2086
systemctl mask $SLEEP_TARGETS >/dev/null 2>&1 || true
if [ -f /etc/default/apport ]; then
  sed -i 's/^enabled=1/enabled=0/' /etc/default/apport
  systemctl disable --now apport >/dev/null 2>&1 || true
fi

echo "== done: reboot to start the dashboard screen (sudo reboot)"
