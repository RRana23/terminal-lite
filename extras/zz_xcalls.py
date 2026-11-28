"""Call Analyzer view on the Company tab: scores an earnings call transcript with a buy-side NLP prompt.
The analysis runs in the browser (your own Anthropic API key, or by pasting Claude's answer back in), so the
nightly build downloads nothing. Saved results in calls.json at the repo root are published to data/calls.json
so they show for every visitor. (Named zz_xcalls so it loads after the Events and asset-profile add-ons.)"""
import json
import os

NAME = "zz_xcalls"


def fetch(ctx):
    return {"ok": 1}  # nothing to download


def ok(data):
    return True


def build(data, meta, out):
    os.makedirs(f"{out}/data", exist_ok=True)
    saved = {}
    if os.path.exists("calls.json"):
        try:
            saved = json.load(open("calls.json"))
        except Exception as e:  # a bad edit to calls.json shouldn't break the site
            print("calls.json skipped:", e)
    json.dump(saved, open(f"{out}/data/calls.json", "w"), separators=(",", ":"))
