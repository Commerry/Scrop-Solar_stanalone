# FBX-SYS-0003 SCORP Solar Dashboard (standalone)

Full-screen solar dashboard for Smart Solar Corporation. It shows live solar production and
revenue of one plant group from the SCORP API.

Exported on 2026-12-18 from the Raspberry Pi that ran the latest version (10.1.100.65).
`web/` is the built page as it ran on the Pi. `source/` is the full source (page, data service, deploy
scripts), recovered on 2026-12-18 from Claude Code's history on the PC that wrote it. Building
`source/frontend` gives files identical byte for byte to `web/`.

| Folder | What it is | Installed to |
|---|---|---|
| `web/` | built page | `/var/www/solar-dashboard/current` |
| `server/dashboard_api.py` | data service: SCORP API to the page (Python standard library only) | `/opt/solar-dashboard/` |
| `deploy/renew-token.sh` | makes a new SCORP token and saves it in `api.env` | `/opt/solar-dashboard/` |
| `deploy/systemd/` | service `solar-dashboard-api` | `/etc/systemd/system/` |
| `deploy/nginx/` | port 80, `/api/dashboard/` to 127.0.0.1:3001 | `/etc/nginx/sites-available/` |
| `deploy/kiosk/` | opens Chromium full screen after login | `/usr/local/bin/`, `~/.config/autostart/` |
| `deploy/dconf/` | screen never blanks, locks or sleeps | `/etc/dconf/` |
| `deploy/api.env.example` | settings; the real file is `/etc/solar-dashboard/api.env` and is never committed | |

## Install on a new Ubuntu Desktop machine

```bash
git clone https://github.com/Commerry/Scrop-Solar_stanalone.git
cd Scrop-Solar_stanalone
sudo bash deploy/install.sh
sudo reboot
```

`install.sh` asks for a SCORP admin username and password once, to make the API token.

## Token expired

```bash
sudo bash /opt/solar-dashboard/renew-token.sh
```

## Check

```bash
systemctl status solar-dashboard-api nginx
curl -s http://localhost/api/dashboard/live | head -c 300
```

## Build the page from source

```bash
cd source/frontend
npm ci
VITE_API_BASE=/api/dashboard npx vite build   # output in dist/, identical to web/
```

Copy `dist/` over `web/` to ship a change, then run `sudo bash deploy/install.sh` on the screen machine.
