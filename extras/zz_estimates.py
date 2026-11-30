"""Analyst estimates (Bloomberg EE / ANR): EPS estimate trend and revisions, consensus EPS and revenue, ratings,
price targets and recent upgrades and downgrades, from Yahoo Finance. Refreshed each weeknight, and each night's
consensus is saved so the site builds its own estimate history over time. (Named zz_estimates so its page code
loads after the DCF view.)"""
import datetime, json, math, os, time
import pandas as pd
from concurrent.futures import ThreadPoolExecutor

NAME = "zz_estimates"
PER = ["0q", "+1q", "0y", "+1y"]
KEEP_DAYS = 800


def _n(v, d=4):
    try:
        v = float(v)
    except (TypeError, ValueError):
        return None
    return None if math.isnan(v) or math.isinf(v) else round(v, d)


def _col(df, *names):
    """Column by any of several spellings (Yahoo's casing varies)."""
    low = {str(c).lower(): c for c in df.columns}
    for n in names:
        if n.lower() in low: return low[n.lower()]
    return None


def _per(df, cols):
    out = {}
    if df is None or getattr(df, "empty", True): return out
    cs = [_col(df, *c) if isinstance(c, tuple) else _col(df, c) for c in cols]
    for p in PER:
        if p in df.index:
            r = df.loc[p]
            out[p] = [_n(r[c]) if c is not None else None for c in cs]
    return out


def _one(t):
    import yfinance as yf
    for attempt in range(3):
        try:
            tk = yf.Ticker(t)
            d = {"tr": _per(tk.eps_trend, ["current", "7daysAgo", "30daysAgo", "60daysAgo", "90daysAgo"]),
                 "rv": _per(tk.eps_revisions, ["upLast7days", "upLast30days", ("downLast7days", "downLast7Days"), "downLast30days"]),
                 "ee": _per(tk.earnings_estimate, ["avg", "low", "high", "numberOfAnalysts", "yearAgoEps", "growth"]),
                 "re": _per(tk.revenue_estimate, ["avg", "low", "high", "numberOfAnalysts", "yearAgoRevenue", "growth"])}
            try:
                rc = tk.recommendations
                if rc is not None and not rc.empty:
                    d["rec"] = [[str(r.get("period", "")), *[int(_n(r.get(k)) or 0) for k in ("strongBuy", "buy", "hold", "sell", "strongSell")]]
                                for _, r in rc.iterrows()][:4]
            except Exception:
                pass
            try:
                ud = tk.upgrades_downgrades
                if ud is not None and not ud.empty:
                    ud = ud.sort_index(ascending=False)
                    yr = ud.index.max() - pd.Timedelta(days=372)
                    ud = ud[ud.index >= yr].head(120)  # a year of rating changes, for the ratings history
                    d["ud"] = [[i.strftime("%Y-%m-%d"), str(r.get("Firm", "")), str(r.get("ToGrade", "")), str(r.get("FromGrade", "")),
                                str(r.get("Action", "")), _n(r.get("currentPriceTarget"), 2), _n(r.get("priorPriceTarget"), 2)] for i, r in ud.iterrows()]
            except Exception:
                pass
            try:  # reported vs expected EPS by quarter
                eh = []
                ed = tk.get_earnings_dates(limit=12)
                if ed is not None and not ed.empty:
                    for i, r in ed.iterrows():
                        if str(r.get("Event Type", "Earnings")) not in ("Earnings", "2", "nan"): continue
                        eh.append([i.strftime("%Y-%m-%d"), _n(r.get("EPS Estimate")), _n(r.get("Reported EPS"))])
                if not any(x[2] is not None for x in eh):
                    hi = tk.earnings_history
                    if hi is not None and not hi.empty:
                        eh = [[i.strftime("%Y-%m-%d"), _n(r.get("epsEstimate")), _n(r.get("epsActual"))] for i, r in hi.iterrows()]
                past = [x for x in sorted(eh) if x[2] is not None][-8:]
                nxt = [x for x in sorted(eh) if x[2] is None and x[0] >= datetime.date.today().isoformat()][:1]
                if past or nxt: d["eh"] = past + nxt
            except Exception:
                pass
            try:
                pt = tk.analyst_price_targets or {}
                d["pt"] = {k: _n(pt.get(k), 2) for k in ("current", "low", "high", "mean", "median")}
            except Exception:
                pass
            if d["tr"] or d["ee"] or d.get("rec"):
                return t, d
        except Exception:
            pass
        time.sleep(1 + 2 * attempt)
    return t, None


def _run(syms, one, label, workers=4, chunk=40, retry_cap=80, retry_secs=240):
    """Fetch in chunks with progress in the log. Stops early if Yahoo refuses most requests (keeps the
    previous copy), then gives a short, time-limited second pass to names that failed."""
    got = {}
    with ThreadPoolExecutor(workers) as pool:
        for i in range(0, len(syms), chunk):
            part = syms[i:i + chunk]
            res = dict(pool.map(one, part))
            got.update(res)
            ok_part, ok_all = sum(1 for v in res.values() if v), sum(1 for v in got.values() if v)
            print(f"{label}: {len(got)}/{len(syms)} checked, {ok_all} ok", flush=True)
            if ok_part < 0.25 * len(part) and ok_all < 0.25 * len(got):
                print(f"{label}: Yahoo is refusing most requests right now; stopping early and keeping the previous copy", flush=True)
                return got, True
    miss = [t for t in syms if not got.get(t)]
    if 0 < len(miss) <= retry_cap:
        t0 = time.time()
        for t in miss:
            if time.time() - t0 > retry_secs: break
            time.sleep(1.5)
            got[t] = one(t)[1]
    return got, False


def fetch(ctx):
    prev = (ctx.get("prev") or {}).get("d", {})
    today = datetime.date.today().isoformat()
    cut = (datetime.date.today() - datetime.timedelta(days=KEEP_DAYS)).isoformat()
    out, fails = {}, 0
    got, stopped = _run(list(ctx["syms"]), _one, "Estimates")
    miss = [t for t in ctx["syms"] if not got.get(t)]
    for t in ctx["syms"]:
        d, old = got.get(t), prev.get(t) or {}
        if not d:
            fails += 1
            if old: out[t] = old
            continue
        # nightly snapshot of the current consensus for this fiscal year and next
        h = {k: [x for x in v if x[0] >= cut] for k, v in (old.get("h") or {}).items()}
        for p in ("0y", "+1y"):
            cur = (d["tr"].get(p) or [None])[0]
            if cur is None: continue
            s = h.setdefault(p, [])
            if s and s[-1][0] == today: s[-1] = [today, cur]
            else: s.append([today, cur])
        d["h"] = h
        out[t] = d
    print(f"Estimates: {len(out)} tickers ({fails} failed; previous copy kept where available)")
    return {"asof": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC"), "d": out}


def ok(data):
    return len(data.get("d", {})) >= 300


def build(data, meta, out):
    d = (data or {}).get("d", {})
    os.makedirs(f"{out}/data/est", exist_ok=True)
    er = {}
    for t, rec in d.items():
        json.dump(rec, open(f"{out}/data/est/{t}.json", "w"), separators=(",", ":"))
        tr = (rec.get("tr") or {}).get("0y") or []
        rv = (rec.get("rv") or {}).get("0y") or []
        up, dn = (rv[1] if len(rv) > 1 else None), (rv[3] if len(rv) > 3 else None)
        # a % change only means something on a real, same-sign base, with at least one analyst actually revising:
        # skip tiny or negative estimates (a swing from -$0.50 to +$1.07 reads as +300%) and stale consensus
        if (len(tr) >= 3 and tr[0] is not None and tr[2] is not None and tr[2] >= 0.5 and tr[0] > 0
                and (up or 0) + (dn or 0) >= 1):
            er[t] = [round((tr[0] - tr[2]) / tr[2] * 100, 2), up, dn]
    meta["EST"] = {"t": sorted(d), "asof": (data or {}).get("asof", ""), "r": er}
