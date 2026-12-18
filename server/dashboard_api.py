#!/usr/bin/env python3
"""Dashboard data service.

Answers the dashboard's API (frontend/API.md) from the SCORP API: solar production and revenue of
one plant group. What SCORP doesn't measure (EV chargers, grid, site load, battery) is left out of
the answers; the dashboard fills those fields from its simulation and marks them SIM.

The token stays on this machine: the browser only talks to this service (through nginx), never to
SCORP. Python 3.8+ standard library only.

Settings come from the environment; for development they can also be put in server/api.env
(KEY=value lines, see api.env.example):

  SCORP_API_TOKEN   required, the bearer token
  SCORP_API_TOKEN_EXPIRES  when that token expires (ISO time; deploy/renew-token.sh writes it),
                    so the dashboard can warn before it does; empty when it never expires
  SCORP_API_BASE    https://scorp-api.factoryboxx.com
  SCORP_GROUP_ID    1, the plant group the dashboard shows
  CAPACITY_KWP      installed PV of the group in kWp (optional; SCORP doesn't report it)
  CO2_KG_PER_KWH    0.5, CO2 avoided per kWh of solar
  TZ_OFFSET_HOURS   7, the plants' local time (Asia/Bangkok has no daylight saving)
  LISTEN            127.0.0.1:3001
  CACHE_DIR         server/cache; finished months are kept here so they are fetched only once

Run: python3 server/dashboard_api.py
"""

import hashlib
import json
import os
import re
import sys
import threading
import time
import traceback
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))


def load_env_file(path):
    """KEY=value lines into os.environ, without overriding what is already set."""
    if not os.path.isfile(path):
        return
    with open(path, encoding='utf-8') as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith('#') or '=' not in line:
                continue
            key, value = line.split('=', 1)
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


load_env_file(os.environ.get('DASHBOARD_API_ENV', os.path.join(HERE, 'api.env')))

TOKEN = os.environ.get('SCORP_API_TOKEN', '')
TOKEN_EXPIRES = os.environ.get('SCORP_API_TOKEN_EXPIRES', '').strip() or None
BASE = os.environ.get('SCORP_API_BASE', 'https://scorp-api.factoryboxx.com').rstrip('/')
GROUP = int(os.environ.get('SCORP_GROUP_ID', '1'))
CAPACITY_KWP = float(os.environ['CAPACITY_KWP']) if os.environ.get('CAPACITY_KWP') else None
CO2_KG_PER_KWH = float(os.environ.get('CO2_KG_PER_KWH', '0.5'))
LOCAL = timezone(timedelta(hours=float(os.environ.get('TZ_OFFSET_HOURS', '7'))))
LISTEN = os.environ.get('LISTEN', '127.0.0.1:3001')
CACHE_DIR = os.environ.get('CACHE_DIR', os.path.join(HERE, 'cache'))

# How long answers from SCORP are reused, seconds. SCORP itself refreshes about every 10 minutes.
TTL_REALTIME = 60
TTL_REVENUE = {'today': 120, 'month': 300, 'year': 1800}
TTL_TODAY_HOURLY = 300
TTL_RECENT = 6 * 3600          # yesterday, and last month during the first days of a month
TTL_THIS_MONTH = 1800
SETTLE_DAYS = 3                # a month's figures are final this many days after it ends


def log(*parts):
    print(datetime.now().strftime('%Y-%m-%d %H:%M:%S'), *parts, file=sys.stderr, flush=True)


# ── Time ──

def local_now():
    return datetime.now(LOCAL)


def local_today():
    return local_now().date()


def from_ms(ms):
    return datetime.fromtimestamp(ms / 1000, LOCAL)


def iso(dt):
    return dt.isoformat(timespec='seconds')


def month_shift(year, month, delta):
    i = year * 12 + month - 1 + delta
    return i // 12, i % 12 + 1


def month_settled(year, month):
    """True once the month's figures can't change any more."""
    ny, nm = month_shift(year, month, 1)
    return local_today() >= date(ny, nm, 1) + timedelta(days=SETTLE_DAYS)


# ── SCORP ──

class ScorpError(RuntimeError):
    """SCORP didn't answer. reason: 'token' (it rejects the token: expired or revoked),
    'unreachable' (no connection to it), 'scorp' (it answered with an error)."""

    def __init__(self, message, reason):
        super().__init__(message)
        self.reason = reason


# How the link to SCORP stands, for /health and the dashboard's header
link = {'reason': None, 'detail': None, 'lastOk': None}
link_guard = threading.Lock()


def note_link(reason, detail=None):
    with link_guard:
        before = link['reason']
        link.update(reason=reason, detail=detail)
        if reason is None:
            link['lastOk'] = iso(local_now())
    if reason == before:
        return
    if reason == 'token':
        log(f'SCORP rejects the token ({detail}): make a new one with  sudo bash /opt/solar-dashboard/renew-token.sh')
    elif reason:
        log(f'SCORP not answering ({reason}): {detail}')
    else:
        log('SCORP answering again')


def error_detail(err):
    try:
        return str(json.loads(err.read() or b'{}').get('detail') or '')
    except Exception:
        return ''


def scorp(path, **params):
    query = urllib.parse.urlencode(params)
    req = urllib.request.Request(f'{BASE}{path}?{query}' if query else f'{BASE}{path}', headers={
        'Authorization': f'Bearer {TOKEN}', 'Accept': 'application/json', 'User-Agent': 'solar-dashboard'})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=25) as res:
                data = json.load(res)
            note_link(None)
            return data
        except urllib.error.HTTPError as err:
            if err.code in (401, 403):
                detail = f'HTTP {err.code} {error_detail(err)}'.strip()
                note_link('token', detail)
                raise ScorpError(f'SCORP {path}: {detail}', 'token') from None
            if err.code < 500 or attempt == 2:
                if err.code >= 500:
                    note_link('scorp', f'HTTP {err.code}')
                raise ScorpError(f'SCORP {path}: HTTP {err.code}', 'scorp') from None
        except (urllib.error.URLError, OSError) as err:
            if attempt == 2:
                note_link('unreachable', str(err))
                raise ScorpError(f'SCORP {path}: {err}', 'unreachable') from None
        time.sleep(1 + 2 * attempt)


class Cache:
    """Answers kept for a while. One load per key at a time; a failed reload keeps the old answer.
    persist=True keeps answers that never expire on disk as well (finished months)."""

    def __init__(self, directory):
        self.items = {}
        self.locks = {}
        self.guard = threading.Lock()
        self.dir = directory
        os.makedirs(directory, exist_ok=True)

    def _file(self, key):
        return os.path.join(self.dir, hashlib.sha1(key.encode()).hexdigest() + '.json')

    def peek(self, key, persist=False):
        """The cached value, or None — never loads from SCORP."""
        hit = self.items.get(key)
        if hit:
            return hit[1]
        if persist and os.path.isfile(self._file(key)):
            with open(self._file(key), encoding='utf-8') as f:
                value = json.load(f)
            self.items[key] = (None, value)
            return value
        return None

    def get(self, key, ttl, load, persist=False):
        hit = self.items.get(key)
        if hit and (hit[0] is None or hit[0] > time.time()):
            return hit[1]
        with self.guard:
            lock = self.locks.setdefault(key, threading.Lock())
        with lock:
            hit = self.items.get(key)
            if hit and (hit[0] is None or hit[0] > time.time()):
                return hit[1]
            if ttl is None and persist:
                value = self.peek(key, persist=True)
                if value is not None:
                    return value
            try:
                value = load()
            except Exception:
                if hit:                      # SCORP failed: keep showing the last answer
                    log('reload failed, keeping old', key)
                    return hit[1]
                raise
            self.items[key] = (None if ttl is None else time.time() + ttl, value)
            if ttl is None and persist:
                with open(self._file(key), 'w', encoding='utf-8') as f:
                    json.dump(value, f, ensure_ascii=False)
            self._prune()
            return value

    def _prune(self):
        if len(self.items) < 4000:
            return
        now = time.time()
        for key in [k for k, (exp, _) in self.items.items() if exp is not None and exp < now]:
            self.items.pop(key, None)


cache = Cache(CACHE_DIR)
# Gentle on SCORP: a few requests at a time. Background loading has its own workers, so the
# dashboard's requests never queue behind it.
pool = ThreadPoolExecutor(max_workers=4)
background_pool = ThreadPoolExecutor(max_workers=2)


def each_station(fn, workers=pool):
    return list(workers.map(fn, station_codes()))


def clean_name(name):
    """Shorter plant names for the charts: no company-form words."""
    name = re.sub(r'ห้างหุ้นส่วนจำกัด\s*', 'หจก. ', name or '')
    name = re.sub(r'บริษัท\s*', '', name)
    name = re.sub(r'\s*จำกัด(\s*\(มหาชน\))?', '', name)
    return re.sub(r'\s+', ' ', name).strip()


# ── Realtime production, and PV power from how fast today's total grows ──

snapshots = []                   # (utc timestamp, local date, group's kWh today), oldest first
snap_lock = threading.Lock()
SNAP_FILE = os.path.join(CACHE_DIR, 'snapshots.json')


def load_snapshots():
    try:
        with open(SNAP_FILE, encoding='utf-8') as f:
            snapshots.extend((t, date.fromisoformat(d), k) for t, d, k in json.load(f))
    except (OSError, ValueError):
        pass


def record_snapshot(rows):
    stamps = [r['fetched_at'] for r in rows if r.get('fetched_at')]
    if not stamps:
        return
    # SCORP's fetched_at is UTC without an offset
    ts = max(datetime.fromisoformat(s).replace(tzinfo=timezone.utc).timestamp() for s in stamps)
    total = sum(r.get('day_power_kwh') or 0 for r in rows)
    with snap_lock:
        if snapshots and snapshots[-1][0] >= ts:
            return
        snapshots.append((ts, datetime.fromtimestamp(ts, LOCAL).date(), total))
        snapshots[:] = [s for s in snapshots if s[0] > ts - 2 * 86400]
        try:
            with open(SNAP_FILE, 'w', encoding='utf-8') as f:
                json.dump([(t, d.isoformat(), k) for t, d, k in snapshots], f)
        except OSError:
            pass


def realtime():
    def load():
        rows = scorp('/api/production/realtime', group_id=GROUP)
        record_snapshot(rows)
        return rows
    return cache.get('realtime', TTL_REALTIME, load)


def station_codes():
    return [r['station_code'] for r in realtime()]


def group_summary():
    data = cache.get('summary', TTL_REALTIME, lambda: scorp('/api/production/summary'))
    group = next((g for g in data.get('groups', []) if g.get('group_id') == GROUP), None)
    if not group:
        raise RuntimeError(f'group {GROUP} not in /api/production/summary')
    return group


def pv_kw():
    """PV power now: today's total between SCORP's last two readings (about 10 minutes apart)."""
    realtime()
    with snap_lock:
        if len(snapshots) < 2:
            return None
        (t1, d1, k1), (t2, d2, k2) = snapshots[-2], snapshots[-1]
    if time.time() - t2 > 40 * 60:
        return None                   # SCORP hasn't updated for a while
    if d1 != d2:
        return 0.0                    # the day's total just reset at midnight
    if not 0 < t2 - t1 <= 40 * 60:
        return None
    return round(max(0.0, (k2 - k1) / ((t2 - t1) / 3600)), 1)


def snapshot_hours(day):
    """Average kW in each hour of `day` from the realtime readings (for hours SCORP's hourly data
    doesn't have yet). Needs at least 15 minutes of readings in the hour."""
    with snap_lock:
        points = [(t, k) for t, d, k in snapshots if d == day]
    hours = {}
    for (ta, ka), (tb, kb) in zip(points, points[1:]):
        if tb - ta > 40 * 60:
            continue
        sums = hours.setdefault(datetime.fromtimestamp(ta, LOCAL).hour, [0.0, 0.0])
        sums[0] += max(0.0, kb - ka)
        sums[1] += tb - ta
    return {h: kwh / (sec / 3600) for h, (kwh, sec) in hours.items() if sec >= 15 * 60}


# ── Per-station history ──

def hourly(code, day):
    today = local_today()
    ttl = TTL_TODAY_HOURLY if day == today else TTL_RECENT if day == today - timedelta(days=1) else None
    return cache.get(f'hourly:{code}:{day}', ttl,
                     lambda: scorp('/api/production/hourly', station_code=code, date=day.isoformat()),
                     persist=True)


def month_ttl(year, month):
    today = local_today()
    if (year, month) == (today.year, today.month):
        return TTL_THIS_MONTH
    return None if month_settled(year, month) else TTL_RECENT


def daily(code, year, month):
    return cache.get(f'daily:{code}:{year}-{month:02d}', month_ttl(year, month),
                     lambda: scorp('/api/production/daily', station_code=code, year=year, month=month),
                     persist=True)


def revenue_month(code, year, month):
    return cache.get(f'revenue:{code}:{year}-{month:02d}', month_ttl(year, month),
                     lambda: scorp('/api/tou/revenue/summary', station_code=code, year=year, month=month),
                     persist=True)


def revenue_month_cached(code, year, month):
    key = f'revenue:{code}:{year}-{month:02d}'
    hit = cache.items.get(key)
    if hit and (hit[0] is None or hit[0] > time.time()):
        return hit[1]
    return cache.peek(key, persist=True) if month_ttl(year, month) is None else None


def revenue_group(period):
    return cache.get(f'revenue-group:{period}', TTL_REVENUE[period],
                     lambda: scorp('/api/tou/revenue/group', group_id=GROUP, period=period))


# Past months' revenue needs one request per station and month, so it is loaded in the background
# and answered from the cache; a month still loading shows as null.
loading = set()
loading_lock = threading.Lock()


def load_months_later(months):
    with loading_lock:
        todo = [m for m in months if m not in loading]
        loading.update(todo)
    if not todo:
        return

    def run():
        try:
            for year, month in todo:
                each_station(lambda c: revenue_month(c, year, month), background_pool)
        except Exception as err:
            log('loading months failed:', err)
        finally:
            with loading_lock:
                loading.difference_update(todo)
    threading.Thread(target=run, daemon=True).start()


def month_revenue_total(year, month):
    rows = [revenue_month_cached(c, year, month) for c in station_codes()]
    if any(r is None for r in rows):
        load_months_later([(year, month)])
        return None
    return sum(r.get('total_revenue_baht') or 0 for r in rows)


# ── Dashboard endpoints (frontend/API.md) ──

def overview(_):
    now = local_now()
    group = group_summary()
    rows = realtime()
    year = revenue_group('year')
    today_kwh = group.get('total_day_power_kwh') or 0
    total_kwh = sum(r.get('total_power_kwh') or 0 for r in rows)
    year_kwh = year.get('total_kwh')
    # before the plants wake up nothing has produced today yet: count the plants active this month
    key = 'day_power_kwh' if now.hour >= 8 else 'month_power_kwh'
    solar = {
        'todayKwh': round(today_kwh, 1),
        'monthKwh': round(group.get('total_month_power_kwh') or 0, 1),
        'yearKwh': round(year_kwh, 1) if year_kwh is not None else None,
        'totalKwh': round(total_kwh, 1),
    }
    if CAPACITY_KWP:
        solar['capacityKwp'] = CAPACITY_KWP
    revenue = {
        'today': {'solar': round(revenue_group('today').get('total_revenue_baht') or 0)},
        'month': {'solar': round(revenue_group('month').get('total_revenue_baht') or 0)},
    }
    previous = previous_month_to_date(now)
    if previous is not None:
        revenue['previousMonthToDate'] = previous
    co2 = CO2_KG_PER_KWH
    return {
        'updatedAt': iso(now),
        'solar': solar,
        'plants': {'online': sum(1 for r in rows if (r.get(key) or 0) > 0), 'total': len(rows)},
        'revenue': revenue,
        'carbon': {
            'todayKg': round(today_kwh * co2, 1),
            'yearTon': round((year_kwh or 0) * co2 / 1000, 1),
            'totalTon': round(total_kwh * co2 / 1000, 1),
        },
    }


def previous_month_to_date(now):
    """Last month's solar revenue up to the same day and (roughly) time of day: its whole days before
    today's date, plus that date's share of daylight that has passed."""
    year, month = month_shift(now.year, now.month, -1)
    rows = [revenue_month_cached(c, year, month) for c in station_codes()]
    if any(r is None for r in rows):
        load_months_later([(year, month)])
        return None
    daylight = min(1.0, max(0.0, (now.hour + now.minute / 60 - 6) / 12))
    total = 0.0
    for r in rows:
        for d in r.get('days', []):
            day = int(d['date'][8:10])
            if day < now.day:
                total += d.get('total_revenue_baht') or 0
            elif day == now.day:
                total += (d.get('total_revenue_baht') or 0) * daylight
    return round(total)


def live(_):
    group = group_summary()
    return {
        'updatedAt': iso(local_now()),
        'pvKw': pv_kw(),
        'today': {'pvKwh': round(group.get('total_day_power_kwh') or 0, 1)},
    }


def fill_hours(kw, end, whole_day):
    """Gives every hour from midnight to `end` a value, so the curve has no holes: 0 before the
    first reading (SCORP leaves out the dark hours) and, for a day that is over, after the last;
    a straight line across hours in between that no source covers."""
    known = sorted(kw)
    if not known:
        return
    for h in range(end + 1):
        if h in kw:
            continue
        before = [k for k in known if k < h]
        after = [k for k in known if k > h]
        if not before or (not after and whole_day):
            kw[h] = 0.0
        elif after:
            a, b = before[-1], after[0]
            kw[h] = kw[a] + (kw[b] - kw[a]) * (h - a) / (b - a)


def power_curve(params):
    day = parse_day(params.get('date')) or local_today()
    today = local_today()
    if day > today:
        return {'date': day.isoformat(), 'intervalMin': 60, 'points': []}
    lists = each_station(lambda c: hourly(c, day))
    kwh, count = {}, {}
    for rows in lists:
        for r in rows or []:
            if r.get('power_value_kwh') is None:
                continue
            h = from_ms(r['collect_time']).hour
            kwh[h] = kwh.get(h, 0) + r['power_value_kwh']
            count[h] = count.get(h, 0) + 1
    total = sum(kwh.values())
    if day == today:
        # SCORP's hourly data runs 2–3 hours behind and the last hours fill in station by station:
        # recent hours that most stations haven't reported yet come from the realtime readings, or
        # failing those (the service wasn't running then), from the stations that did report,
        # scaled up to all of them
        most = max(count.values(), default=0)
        partial = {}
        for h in sorted(kwh, reverse=True):
            if h < local_now().hour - 4 or count[h] >= 0.8 * most:
                break
            partial[h] = kwh.pop(h) * most / count[h]
        last = max(kwh, default=-1)
        for h, kw in snapshot_hours(day).items():
            if h > last:
                kwh[h] = kw
        for h, kw in partial.items():
            kwh.setdefault(h, kw)
        now_kw = pv_kw()
        if now_kw is not None:
            kwh.setdefault(local_now().hour, now_kw)
        total = group_summary().get('total_day_power_kwh')
    fill_hours(kwh, local_now().hour if day == today else 23, day != today)
    points = [{'time': f'{h:02d}:00', 'productionKw': round(v, 1)} for h, v in sorted(kwh.items())]
    return {'date': day.isoformat(), 'intervalMin': 60,
            'totals': {'productionKwh': round(total or 0, 1)}, 'points': points}


def production(_):
    today = local_today()
    rows = realtime()
    last30 = [today - timedelta(days=i) for i in range(1, 31)]
    months = sorted({(d.year, d.month) for d in last30} | {(today.year, today.month)})
    per_day = {}
    for year, month in months:
        for station in each_station(lambda c: daily(c, year, month)):
            for r in station or []:
                if r.get('power_value_kwh') is not None:
                    d = from_ms(r['collect_time']).date()
                    per_day[d] = per_day.get(d, 0) + r['power_value_kwh']
    py, pm = month_shift(today.year, today.month, -1)
    days30 = [(d, per_day[d]) for d in last30 if d in per_day]
    best = max(days30, key=lambda x: x[1], default=None)
    yesterday = per_day.get(today - timedelta(days=1))
    year_kwh = revenue_group('year').get('total_kwh')

    def plants(key):
        ranked = sorted(rows, key=lambda r: r.get(key) or 0, reverse=True)
        return [{'id': r['station_code'], 'name': clean_name(r['station_name']),
                 'productionKwh': round(r.get(key) or 0, 1)} for r in ranked]

    group = group_summary()
    return {
        'updatedAt': iso(local_now()),
        'todayKwh': round(group.get('total_day_power_kwh') or 0, 1),
        'yesterdayKwh': round(yesterday, 1) if yesterday is not None else None,
        'monthKwh': round(group.get('total_month_power_kwh') or 0, 1),
        'lastMonthKwh': round(sum(v for d, v in per_day.items() if (d.year, d.month) == (py, pm)), 1),
        'yearKwh': round(year_kwh, 1) if year_kwh is not None else None,
        'avgDayKwh': round(sum(v for _, v in days30) / len(days30), 1) if days30 else None,
        'bestDay': {'date': best[0].isoformat(), 'productionKwh': round(best[1], 1)} if best else None,
        'byPlant': {'today': plants('day_power_kwh'), 'month': plants('month_power_kwh')},
    }


def monthly_revenue(params):
    n = min(24, max(1, int(params.get('months') or 12)))
    today = local_today()
    months = [month_shift(today.year, today.month, -i) for i in range(n - 1, -1, -1)]
    out = []
    for year, month in months:
        if (year, month) == (today.year, today.month):
            value = revenue_group('month').get('total_revenue_baht')
        else:
            value = month_revenue_total(year, month)
            if value == 0:
                value = None                 # before SCORP has data for the group: no bar, not ฿0
        out.append({'month': f'{year}-{month:02d}', 'solar': round(value) if value is not None else None})
    return {'currency': 'THB', 'months': out}


def plant_ranking(params):
    period = params.get('period') or 'day'
    limit = min(50, max(1, int(params.get('limit') or 10)))
    if period == 'year':
        rows = [(s['station_code'], s['station_name'], s.get('total_kwh'))
                for s in revenue_group('year').get('stations', [])]
    else:
        key = {'day': 'day_power_kwh', 'month': 'month_power_kwh', 'total': 'total_power_kwh'}.get(period)
        if not key:
            raise ValueError('period must be day|month|year|total')
        rows = [(r['station_code'], r['station_name'], r.get(key)) for r in realtime()]
    ranked = sorted(rows, key=lambda r: r[2] or 0, reverse=True)[:limit]
    return {'period': period, 'plants': [{'id': c, 'name': clean_name(n), 'productionKwh': round(v or 0, 1)}
                                          for c, n, v in ranked]}


def health(_):
    """Answers without asking SCORP. scorp.reason is null while SCORP answers (else 'token',
    'unreachable' or 'scorp'); lastOk is when it last did."""
    with link_guard:
        state = dict(link)
    return {'ok': True, 'group': GROUP, 'scorp': state, 'tokenExpiresAt': TOKEN_EXPIRES,
            'snapshots': len(snapshots), 'loadingMonths': sorted(loading)}


def parse_day(value):
    if value and re.fullmatch(r'\d{4}-\d{2}-\d{2}', value):
        return date.fromisoformat(value)
    return None


ROUTES = {
    'overview': overview, 'live': live, 'production': production, 'power-curve': power_curve,
    'monthly-revenue': monthly_revenue, 'plant-ranking': plant_ranking, 'health': health,
}


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        url = urllib.parse.urlparse(self.path)
        name = url.path.rstrip('/').rsplit('/', 1)[-1]
        params = {k: v[0] for k, v in urllib.parse.parse_qs(url.query).items()}
        route = ROUTES.get(name)
        if not route:
            return self.reply(404, {'error': 'not found'})
        try:
            self.reply(200, route(params))
        except ValueError as err:
            self.reply(400, {'error': str(err)})
        except Exception as err:
            # a rejected token or a lost connection is logged once, when it starts (note_link)
            if getattr(err, 'reason', None) not in ('token', 'unreachable'):
                log(f'{name} failed:', err)
            if not isinstance(err, RuntimeError):
                traceback.print_exc()
            # why, so the dashboard can say it: 'token', 'unreachable', 'scorp' or 'error'
            reason = getattr(err, 'reason', None) or link['reason'] or 'error'
            self.reply(502, {'error': str(err), 'reason': reason})

    def reply(self, code, body):
        data = json.dumps(body, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *args):
        pass


def warm_up():
    """Load what the dashboard asks for first, then the past months' revenue, so the first screens
    don't wait for hundreds of requests. Repeats every few hours to pick up new stations."""
    while True:
        try:
            today = local_today()
            realtime()
            each_station(lambda c: hourly(c, today))
            each_station(lambda c: hourly(c, today - timedelta(days=1)))
            for i in range(0, 2):
                year, month = month_shift(today.year, today.month, -i)
                each_station(lambda c: daily(c, year, month))
            load_months_later([month_shift(today.year, today.month, -i) for i in range(1, 12)])
        except Exception as err:
            log('warm-up failed:', err)
        time.sleep(4 * 3600)


def main():
    if not TOKEN:
        sys.exit('SCORP_API_TOKEN is not set (environment or server/api.env)')
    load_snapshots()
    host, port = LISTEN.rsplit(':', 1)
    server = ThreadingHTTPServer((host, int(port)), Handler)
    server.daemon_threads = True
    threading.Thread(target=warm_up, daemon=True).start()
    log(f'dashboard data service on http://{LISTEN}/api/dashboard/  (SCORP group {GROUP})')
    server.serve_forever()


if __name__ == '__main__':
    main()
