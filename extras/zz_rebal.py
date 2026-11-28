"""Rebalance view on the Portfolio tab: target weights, drift, the trades to get back to target, and a printable plan.
Runs in the browser from the holdings already on the Portfolio tab, so the build downloads nothing.
(Named zz_rebal so its page code loads after the live-prices add-on, which also wraps the Portfolio tab.)"""
NAME = "zz_rebal"


def fetch(ctx):
    return {"ok": 1}


def ok(data):
    return True


def build(data, meta, out):
    pass
