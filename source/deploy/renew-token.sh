#!/usr/bin/env bash
# Makes a new SCORP API token for the dashboard's data service and puts it in place: when SCORP
# rejects the old one (the header shows TOKEN EXPIRED) or before it runs out (TOKEN EXPIRES ...).
# Run it on the dashboard machine. It asks for a SCORP admin's username and password, used for this
# one request and not kept. The token goes straight into /etc/<name>/api.env (readable by root
# only) and is never printed.
#
#   sudo bash /opt/solar-dashboard/renew-token.sh [--days N] [--name solar-dashboard]
#
# --days N   the token runs out after N days; without it the token is asked for with no expiry
#            date. The dashboard warns two weeks before a token runs out.
set -euo pipefail

NAME=solar-dashboard
DAYS=""
while [ $# -gt 0 ]; do
  case "$1" in
    --days) DAYS="$2"; shift 2 ;;
    --name) NAME="$2"; shift 2 ;;
    *) echo "unknown option: $1" >&2; exit 1 ;;
  esac
done

[ "$(id -u)" -eq 0 ] || { echo "run with sudo" >&2; exit 1; }
[ -z "$DAYS" ] || [[ "$DAYS" =~ ^[0-9]+$ ]] || { echo "--days must be a number" >&2; exit 1; }
ENV_FILE="/etc/$NAME/api.env"
[ -f "$ENV_FILE" ] || { echo "$ENV_FILE not found: install the data service first (deploy.sh --api-env)" >&2; exit 1; }

read -rp 'SCORP admin username: ' SCORP_USER
read -rsp 'SCORP admin password: ' SCORP_PASS; echo
export SCORP_USER SCORP_PASS DAYS ENV_FILE

python3 - <<'PY'
import base64, json, os, re, urllib.error, urllib.request
from datetime import datetime, timedelta, timezone

env_file = os.environ['ENV_FILE']
with open(env_file, encoding='utf-8') as f:
    text = f.read()
m = re.search(r'^SCORP_API_BASE=(.*)$', text, re.M)
base = (m.group(1).strip().strip('"\'') if m else '') or 'https://scorp-api.factoryboxx.com'
days = os.environ.get('DAYS')
expires = (datetime.now(timezone.utc) + timedelta(days=int(days))).isoformat(timespec='seconds') if days else None
label = 'solar-dashboard ' + datetime.now().strftime('%Y-%m-%d')

auth = base64.b64encode(f"{os.environ['SCORP_USER']}:{os.environ['SCORP_PASS']}".encode()).decode()
req = urllib.request.Request(base.rstrip('/') + '/api/tokens', method='POST',
                             data=json.dumps({'label': label, 'expires_at': expires}).encode(), headers={
                                 'Authorization': 'Basic ' + auth, 'Content-Type': 'application/json',
                                 'Accept': 'application/json', 'User-Agent': 'solar-dashboard'})
try:
    with urllib.request.urlopen(req, timeout=20) as res:
        answer = json.load(res)
except urllib.error.HTTPError as err:
    hint = {401: '(wrong username or password)', 403: '(this user is not a SCORP admin)'}.get(err.code, '')
    raise SystemExit(f'SCORP refused: HTTP {err.code} {err.read()[:200].decode(errors="replace")} {hint}'.strip())
except (urllib.error.URLError, OSError) as err:
    raise SystemExit(f'cannot reach SCORP: {err}')

if not isinstance(answer, dict):
    raise SystemExit(f'unexpected answer from SCORP: {type(answer).__name__}')
token = next((answer[k] for k in ('token', 'access_token', 'value', 'key', 'secret')
              if isinstance(answer.get(k), str)), None)
if not token:
    raise SystemExit(f'SCORP answered without a token; fields: {sorted(answer)}')
expires_at = answer.get('expires_at') or ''


def put(text, key, value):
    line = f'{key}={value}'
    if re.search(rf'^{key}=', text, re.M):
        return re.sub(rf'^{key}=.*$', lambda _: line, text, flags=re.M)
    return text.rstrip('\n') + '\n' + line + '\n'


text = put(put(text, 'SCORP_API_TOKEN', token), 'SCORP_API_TOKEN_EXPIRES', expires_at)
tmp = env_file + '.new'
with open(os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), 'w', encoding='utf-8') as f:
    f.write(text)
os.replace(tmp, env_file)
print(f'new token "{label}" saved in {env_file}; expires: {expires_at or "never"}')
PY
unset SCORP_PASS

echo "== restarting the data service"
systemctl restart "$NAME-api"
for _ in $(seq 1 15); do
  sleep 2
  if python3 -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:3001/api/dashboard/live', timeout=30)" 2>/dev/null; then
    echo "== done: the data service gets data from SCORP again"
    exit 0
  fi
done
echo "the data service still gets no data: journalctl -u $NAME-api -n 30" >&2
exit 1
