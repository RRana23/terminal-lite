"""Phase 6: live prices. Nothing to download at build time. The page gets stock and ETF quotes from the site's
Cloudflare Worker (worker/, which keeps the Finnhub key as a Cloudflare secret) and streams crypto from Coinbase.
The workflow deploys the Worker and passes its address in LIVE_API_URL; without it, visitors can still paste their
own free Finnhub key (kept in their browser, never in this public repo).
(Named y_live so its page code loads after the other add-ons.)"""
import os

NAME = "y_live"

def fetch(ctx):
    return {}

def ok(data):
    return True

def build(data, meta, out):
    url = os.environ.get("LIVE_API_URL", "").strip().rstrip("/")
    if url.startswith("https://"):
        meta["LIVE"] = url
        print("Live prices: shared feed at", url)
    else:
        print("Live prices: no Worker yet (visitors can use their own Finnhub key)")
