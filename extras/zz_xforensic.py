"""Forensic Risk view on the Company tab: accounting red flags for every S&P 900 company, from the annual statements
the sec add-on already builds (no extra downloads). Scores each company with the Beneish M-Score (8 ratios; above
-1.78 is the model's "likely manipulator" zone), accruals, receivables vs sales, and how much profit turns into cash,
then ranks the whole universe. Banks, insurers and REITs are left out: the model was built without them.
Writes data/forensic.json (the ranking) and data/fr/<ticker>.json (each company's detail).
(Named zz_xforensic so it builds after sec and fundamentals, and its page code loads after the Call Analyzer.)"""
import datetime
import json
import os

NAME = "zz_xforensic"
THR = -1.78
BANDS = [(0, 39), (40, 69), (70, 89), (90, 100)]  # score range by number of red flags (0, 1, 2, 3+)
COEF = {"DSRI": .92, "GMI": .528, "AQI": .404, "SGI": .892, "DEPI": .115, "SGAI": -.172, "TATA": 4.679, "LVGI": -.327}
SKIP = ("bank", "insurance", "reit", "capital markets", "asset management", "mortgage", "financial conglomerates",
        "shell companies", "insurance brokers")
# flag code -> text shown on the page (the page keeps the same list)
FLAGS = ["M-Score above -1.78", "High accruals", "Receivables outpacing sales", "Profit not turning into cash",
         "Inventory piling up", "Soft assets growing"]


def fetch(ctx):
    return {"ok": 1}  # nothing to download: uses tonight's SEC statements


def ok(data):
    return True


def _div(a, b):
    return a / b if a is not None and b not in (None, 0) else None


def _years(rows, ends):
    """One dict per fiscal year with the lines the checks need."""
    g = lambda k, i: (rows.get(k) or [None] * len(ends))[i]
    out = []
    for i, e in enumerate(ends):
        rev, gp, cogs = g("Revenue", i), g("Gross profit", i), g("Cost of revenue", i)
        if gp is None and rev is not None and cogs is not None: gp = rev - cogs
        out.append({"end": e, "rev": rev, "gp": gp, "rec": g("Receivables", i), "ca": g("Current assets", i),
                    "ppe": g("Net PP&E", i), "ta": g("Total assets", i), "dep": g("Depreciation", i), "sga": g("SG&A", i),
                    "ni": g("Net income", i), "cfo": g("Operating cash flow", i), "cl": g("Current liabilities", i),
                    "ltd": g("Long-term debt", i), "inv": g("Inventory", i), "cogs": cogs if cogs is not None else
                    (rev - gp if rev is not None and gp is not None else None)})
    return out


def _beneish(p, c):
    """The 8 indices for year c against prior year p. DEPI and SGAI default to 1 (neutral) when a line is missing."""
    try:
        dsri = (c["rec"] / c["rev"]) / (p["rec"] / p["rev"])
        gmi = (p["gp"] / p["rev"]) / (c["gp"] / c["rev"])
        # a line one year has and the other lacks would fake a big swing, so use it only when both years have it
        both = lambda k: p[k] is not None and c[k] is not None
        ppe, ltd = both("ppe"), both("ltd")
        aq = lambda y: 1 - (y["ca"] + (y["ppe"] if ppe else 0)) / y["ta"]
        aqi = aq(c) / aq(p) if aq(p) > 0.005 else None
        sgi = c["rev"] / p["rev"]
        tata = (c["ni"] - c["cfo"]) / c["ta"]
        lv = lambda y: (y["cl"] + (y["ltd"] if ltd else 0)) / y["ta"]
        lvgi = lv(c) / lv(p)
    except (TypeError, ZeroDivisionError):
        return None
    if aqi is None or min(dsri, gmi, sgi, lvgi) <= 0: return None
    try:
        dr = lambda y: y["dep"] / (y["dep"] + y["ppe"])
        depi = dr(p) / dr(c)
    except (TypeError, ZeroDivisionError):
        depi = None
    try:
        sgai = (c["sga"] / c["rev"]) / (p["sga"] / p["rev"])
    except (TypeError, ZeroDivisionError):
        sgai = None
    x = {"DSRI": dsri, "GMI": gmi, "AQI": aqi, "SGI": sgi, "DEPI": depi, "SGAI": sgai, "TATA": tata, "LVGI": lvgi}
    m = -4.84 + sum(COEF[k] * (1 if v is None else v) for k, v in x.items())
    return {"m": m, **x}


def _company(rows, ends):
    Y = _years(rows, ends)
    yrs = []
    for i in range(1, len(Y)):
        p, c = Y[i - 1], Y[i]
        b = _beneish(p, c)
        avg_ta = (c["ta"] + p["ta"]) / 2 if c["ta"] and p["ta"] else None
        dso = lambda y: _div(y["rec"], y["rev"]) and y["rec"] / y["rev"] * 365
        dio = lambda y: _div(y["inv"], y["cogs"]) and y["inv"] / y["cogs"] * 365
        yrs.append({"end": c["end"], "b": b,
                    "accr": _div(None if c["ni"] is None or c["cfo"] is None else c["ni"] - c["cfo"], avg_ta),
                    "dso": dso(c), "dso0": dso(p), "dio": dio(c), "dio0": dio(p),
                    "cc": _div(c["cfo"], c["ni"]) if c["ni"] and c["ni"] > 0 else None,
                    "inv_g": _div(c["inv"], p["inv"]), "cogs_g": _div(c["cogs"], p["cogs"]), "inv_ta": _div(c["inv"], c["ta"])})
    if not yrs: return None
    last = yrs[-1]
    ni3 = [y["ni"] for y in Y[-3:] if y["ni"] is not None]; cf3 = [y["cfo"] for y in Y[-3:] if y["cfo"] is not None]
    cc3 = sum(cf3) / sum(ni3) if len(ni3) == len(cf3) == len(Y[-3:]) and sum(ni3) > 0 else None
    b = last["b"]
    fl = [b is not None and b["m"] > THR,
          last["accr"] is not None and last["accr"] > 0.05,
          b is not None and b["DSRI"] > 1.2 and last["dso"] is not None and last["dso"] > 15,
          cc3 is not None and cc3 < 0.8,
          last["inv_g"] is not None and last["cogs_g"] is not None and (last["inv_ta"] or 0) > 0.05 and last["inv_g"] - last["cogs_g"] > 0.15,
          b is not None and b["AQI"] > 1.2]
    return {"yrs": yrs, "cc3": cc3, "flags": [i for i, v in enumerate(fl) if v]}


def _pct(vals):
    """Percentile rank (0-1) of each non-null value; higher value -> higher rank."""
    ok = sorted(v for v in vals if v is not None)
    n = len(ok)
    import bisect
    return [None if v is None or n < 2 else (bisect.bisect_left(ok, v) + bisect.bisect_right(ok, v) - 1) / 2 / (n - 1) for v in vals]


def build(data, meta, out):
    F = meta.get("F") or {}
    res, skipped = {}, 0
    for t in meta.get("SEC", []):
        ind = ((F.get(t) or {}).get("ind") or "").lower()
        if any(k in ind for k in SKIP):
            skipped += 1; continue
        try:
            rec = json.load(open(f"{out}/data/sec/{t.replace('^', '_')}.json"))
            fa = rec.get("fa")
            if not fa or len(fa.get("ends", [])) < 2: continue
            c = _company(fa["rows"], fa["ends"])
            if c and c["yrs"][-1]["b"] is not None: res[t] = c
        except Exception as e:
            print("Forensic", t, e)
    T = list(res)
    last = lambda t: res[t]["yrs"][-1]
    parts = [(.35, _pct([last(t)["b"]["m"] for t in T])),
             (.25, _pct([last(t)["accr"] for t in T])),
             (.15, _pct([last(t)["b"]["DSRI"] for t in T])),
             (.25, _pct([None if res[t]["cc3"] is None else -res[t]["cc3"] for t in T]))]
    score = {}
    for i, t in enumerate(T):
        w = sum(wt for wt, p in parts if p[i] is not None)
        rel = sum(wt * p[i] for wt, p in parts if p[i] is not None) / w if w else None
        # the red flags a company actually trips set its band, so the score never contradicts the checklist:
        # none -> Low (0-39), one -> Moderate (40-69), two -> Elevated (70-89), three or more -> High (90-100).
        # Within a band, companies are placed by how they compare with the rest on the four measures.
        lo, hi = BANDS[min(len(res[t]["flags"]), 3)]
        score[t] = None if rel is None else round(lo + (hi - lo) * rel)
    ranked = sorted((t for t in T if score[t] is not None), key=lambda t: (-score[t], -len(res[t]["flags"])))
    r4 = lambda v: None if v is None else round(v, 4)
    os.makedirs(f"{out}/data/fr", exist_ok=True)
    rows = []
    for k, t in enumerate(ranked, 1):
        c, L = res[t], last(t)
        rows.append([t, score[t], r4(L["b"]["m"]), r4(L["accr"]), r4(L["b"]["DSRI"]), r4(c["cc3"]),
                     sum(1 << f for f in c["flags"]), L["end"][:4]])
        det = {"t": t, "rank": k, "n": len(ranked), "score": score[t], "cc3": r4(c["cc3"]), "flags": c["flags"],
               "yrs": [{"end": y["end"], "m": r4(y["b"]["m"]) if y["b"] else None,
                        "idx": {kk: r4(v) for kk, v in y["b"].items() if kk != "m"} if y["b"] else None,
                        "accr": r4(y["accr"]), "dso": r4(y["dso"]), "dso0": r4(y["dso0"]), "dio": r4(y["dio"]),
                        "cc": r4(y["cc"])} for y in c["yrs"]]}
        json.dump(det, open(f"{out}/data/fr/{t.replace('^', '_')}.json", "w"), separators=(",", ":"))
    asof = datetime.date.today().isoformat()
    json.dump({"asof": asof, "thr": THR, "flags": FLAGS, "skipped": skipped, "rows": rows},
              open(f"{out}/data/forensic.json", "w"), separators=(",", ":"))
    print(f"Forensic: {len(ranked)} companies scored, {skipped} financials left out, "
          f"{sum(1 for r in rows if r[2] is not None and r[2] > THR)} above the M-Score line")
