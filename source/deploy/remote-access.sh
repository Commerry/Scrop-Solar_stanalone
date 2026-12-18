#!/usr/bin/env bash
# Remote access to the dashboard screen from anywhere, for checking and fixing it after it is
# installed on site (Ubuntu desktop with GNOME, set up as the dashboard screen by kiosk.sh):
# · Tailscale: a private network between this machine and your own computers and phones, so SSH
#   and the screen can be reached from outside without opening ports on the site's router
# · GNOME Remote Desktop: the screen itself over RDP (see it and use mouse and keyboard), working
#   in the logged-in Wayland session without anyone clicking "allow" on site
#
#   sudo bash remote-access.sh --user NAME [--rdp-user solar] [--rdp-password PASSWORD]
#
# NAME must be logged in on the screen (kiosk.sh logs it in at boot). Without --rdp-password a
# random password is made and printed. Then link the machine to your Tailscale account:
#   sudo tailscale up --hostname=solar-dashboard      # open the link it prints and log in
set -euo pipefail

USER_NAME=""
RDP_USER=solar
RDP_PASSWORD=""
while [ $# -gt 0 ]; do
  case "$1" in
    --user) USER_NAME="$2"; shift 2 ;;
    --rdp-user) RDP_USER="$2"; shift 2 ;;
    --rdp-password) RDP_PASSWORD="$2"; shift 2 ;;
    *) echo "unknown option: $1" >&2; exit 1 ;;
  esac
done

[ "$(id -u)" -eq 0 ] || { echo "run with sudo" >&2; exit 1; }
[ -n "$USER_NAME" ] && id "$USER_NAME" >/dev/null 2>&1 || { echo "--user must name an existing user" >&2; exit 1; }
command -v grdctl >/dev/null 2>&1 || { apt-get update -y; DEBIAN_FRONTEND=noninteractive apt-get install -y gnome-remote-desktop; }
USER_ID="$(id -u "$USER_NAME")"
[ -S "/run/user/$USER_ID/bus" ] || { echo "$USER_NAME is not logged in on the screen (reboot first)" >&2; exit 1; }
HOME_DIR="$(getent passwd "$USER_NAME" | cut -d: -f6)"
as_user() {
  runuser -u "$USER_NAME" -- env HOME="$HOME_DIR" XDG_RUNTIME_DIR="/run/user/$USER_ID" \
    DBUS_SESSION_BUS_ADDRESS="unix:path=/run/user/$USER_ID/bus" "$@"
}

# ── Tailscale ──
if ! command -v tailscale >/dev/null 2>&1; then
  echo "== installing Tailscale"
  command -v curl >/dev/null 2>&1 || { apt-get update -y; DEBIAN_FRONTEND=noninteractive apt-get install -y curl; }
  . /etc/os-release
  curl -fsSL "https://pkgs.tailscale.com/stable/ubuntu/$VERSION_CODENAME.noarmor.gpg" -o /usr/share/keyrings/tailscale-archive-keyring.gpg
  curl -fsSL "https://pkgs.tailscale.com/stable/ubuntu/$VERSION_CODENAME.tailscale-keyring.list" -o /etc/apt/sources.list.d/tailscale.list
  apt-get update -y >/dev/null
  DEBIAN_FRONTEND=noninteractive apt-get install -y tailscale >/dev/null
fi
systemctl enable --now tailscaled >/dev/null 2>&1

# ── keyring: open at login ──
# The screen logs in without a password, so a password-protected login keyring stays locked and
# GNOME Remote Desktop, which keeps its credentials there, would pop up an unlock dialog over the
# dashboard. An unencrypted keyring opens without asking. The old one is kept beside it.
K="$HOME_DIR/.local/share/keyrings"
if head -c 12 "$K/login.keyring" 2>/dev/null | grep -q GnomeKeyring; then
  echo "== login keyring: unencrypted (the old one is kept as login.keyring.locked-*)"
  mv "$K/login.keyring" "$K/login.keyring.locked-$(date +%Y%m%d%H%M%S)"
  printf '[keyring]\ndisplay-name=Login\nctime=0\nmtime=0\nlock-on-idle=false\nlock-after=false\n' > "$K/login.keyring"
  echo login > "$K/default"
  chown "$USER_NAME:" "$K/login.keyring" "$K/default"
  chmod 600 "$K/login.keyring"
  as_user systemctl --user restart gnome-keyring-daemon.service 2>/dev/null || true
fi
# opens without a prompt (prints "/" as the prompt path) when the keyring is unencrypted
as_user busctl --user call org.freedesktop.secrets /org/freedesktop/secrets \
  org.freedesktop.Secret.Service Unlock ao 1 /org/freedesktop/secrets/collection/login >/dev/null

# ── GNOME Remote Desktop (RDP, port 3389) ──
echo "== screen sharing over RDP"
D="$HOME_DIR/.local/share/gnome-remote-desktop"
as_user mkdir -p "$D"
if [ ! -f "$D/rdp-tls.crt" ]; then
  as_user openssl req -new -newkey rsa:3072 -days 3650 -nodes -x509 -subj "/CN=$(hostname)" \
    -keyout "$D/rdp-tls.key" -out "$D/rdp-tls.crt" 2>/dev/null
  chmod 600 "$D/rdp-tls.key"
fi
GENERATED=""
if [ -z "$RDP_PASSWORD" ]; then
  RDP_PASSWORD="$(set +o pipefail; tr -dc 'A-HJ-NP-Za-km-z2-9' < /dev/urandom | head -c 16)"
  GENERATED=1
fi
# grdctl prints a certificate warning before the files are set; it is harmless
{
  as_user grdctl rdp set-tls-key "$D/rdp-tls.key"
  as_user grdctl rdp set-tls-cert "$D/rdp-tls.crt"
  as_user grdctl rdp set-credentials "$RDP_USER" "$RDP_PASSWORD"
  as_user grdctl rdp disable-view-only
  as_user grdctl rdp enable
} 2>&1 | { grep -vE 'x509|certificate is invalid' || true; }
as_user systemctl --user enable gnome-remote-desktop.service >/dev/null 2>&1
as_user systemctl --user restart gnome-remote-desktop.service
as_user grdctl status 2>/dev/null | grep -q 'Status: enabled' || { echo "RDP did not come on: grdctl status" >&2; exit 1; }

echo "== done"
echo "   RDP user: $RDP_USER"
[ -n "$GENERATED" ] && echo "   RDP password: $RDP_PASSWORD   (made now: note it down)"
if tailscale ip -4 >/dev/null 2>&1; then
  echo "   Tailscale address: $(tailscale ip -4 | head -1)"
else
  echo "   link Tailscale to your account: sudo tailscale up --hostname=solar-dashboard"
fi
