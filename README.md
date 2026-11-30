# Terminal Lite

A Bloomberg-style market terminal for the S&P 500 and S&P MidCap 400 (about 900 stocks), plus ETFs, bond funds, indexes, currencies and crypto, built on free public data and refreshed automatically every weeknight.

**Live site: https://rrana23.github.io/terminal-lite/**

<!-- Screenshots go here once the design is final: docs/markets.png, company.png, options.png, economy.png, guide.png -->

## What it does

Type a ticker and a function into the command bar, the way you would on a Bloomberg terminal: `NVDA FA`, `SPY OMON`, `ECO`. Press `/` to jump to the bar, `1`-`9` to switch tabs, `?` for the command list.

| Bloomberg function | Terminal Lite | What you get |
|---|---|---|
| GP | `NVDA` | Candlestick chart up to 10 years, indicators, and 1, 5, 10, 20, 50, 100 and 200-day moving averages plus any custom period (`NVDA MA`) |
| GP studies | `NVDA TECH` | Technical studies on any stock, ETF, index, currency or crypto chart: Bollinger Bands, EMA, Keltner Channels, VWAP, Parabolic SAR, Ichimoku, Fibonacci, TD Sequential, plus volume, RSI, MACD, stochastics, Williams %R, CCI, ATR, ADX/DMI, OBV and rate of change panels, all adjustable |
| GIP | `SPY GIP` | Intraday 5-minute chart for the last five sessions with session VWAP and volume (ETFs, crypto, 100 largest stocks); live VWAP from the trade feed when live prices are on |
| DES | `NVDA DES`, `SPY DES` | Company profile, sector, headcount, headline financials. For ETFs, bond funds, crypto, indexes and currencies the Company tab shows a profile instead: fund facts (category, assets, expense ratio, yield), top 10 holdings, sector mix, coin supply, performance, risk and a price chart |
| FA | `NVDA FA` | 5 years of income statement, cash flow and balance sheet, copy to Excel |
| DCF / WACC | `NVDA DCF`, `NVDA WACC` | Five-year DCF seeded from the statements, CAPM cost of equity with adjusted beta, WACC, terminal value, sensitivity grid |
| EE | `NVDA EST` | EPS estimate trend and revisions, consensus EPS and revenue, price targets, biggest estimate changes |
| ANR | `NVDA ANR` | Analyst rating score out of 10, one-year history of every upgrade and downgrade, each firm's latest opinion and target |
| Leverage / CRPR | `NVDA LEV` | Net debt/EBITDA, interest coverage, synthetic rating, Altman Z, liquidity, five years of debt and cash, peers |
| Forensic accounting | `NVDA FRSK` | Forensic risk: a 0-100 score and rank against the S&P 900 from accounting red flags in the 10-Ks, the Beneish M-Score by year against its -1.78 line and the 8 ratios behind it, accruals, receivable and inventory days, cash conversion, six plain-English flags, and a ranking by sector (banks, insurers and REITs left out) |
| DVD / ERN | `NVDA DVD` | Dividends & Earnings: yield and payout vs the market, dividend growth, payment dates, EPS estimate vs actual with beats and misses, earnings metrics vs industry, dividend history and leaders |
| ECA | `NVDA ECA` | Earnings call analyzer: paste a call transcript for a buy-side scorecard (sentiment, tone mix, hedge words, guidance and capex direction, Q&A defensiveness, the most cautious quotes, narrative shift vs last quarter) next to the stock's move after the call. Runs with your own Anthropic API key or a free Claude chat; results committed to `calls.json` show for every visitor |
| EVTS / earnings calls | `NVDA CALLS` | Every earnings release since 2023 with the press release, the 8-K and the EPS beat or miss; links to the call transcript, replay and investor relations site; add the next call to your calendar |
| MA | `NVDA MNA`, `MNA` | M&A from SEC EDGAR: merger proxies, S-4 stock deals, tender offers, going-private deals, activist 13D stakes and completed deals for each company, plus a 45-day feed of every M&A filing on EDGAR |
| CF | `NVDA CF` | SEC filings with links |
| HDS | `NVDA HDS` | Institutional and mutual fund holders |
| Insider screens | `NVDA INS` | Recent insider trades |
| RV | `NVDA RV` | Industry comps, implied value at peer median, possible acquirers |
| EQS | `EQS` | Screener across the S&P 500 and MidCap 400 (filter by index, sector, P/E, growth, margin, size, yield) and factor scores |
| OMON / OSA | `SPY OMON` | Options chains for every stock, ETF and index with listed options: the next 4 weekly, 6 monthly and 2 long-dated expirations, IV smile and term structure, max pain, strategy payoff builder, and a coverage list of tickers without options |
| NFP / ECST | `JOBS` | Payrolls by month and sector, U-3 and U-6 unemployment, participation, wages vs inflation, jobless claims, openings, Sahm rule |
| GDP / ECST | `GDP` | Real GDP growth every quarter since 1947 with recessions shaded, contributions by component, GDPNow, consumer spending, saving rate, retail sales |
| CPI | `CPI` | Headline and core CPI and PCE, shelter, food, energy, 3- and 6-month annualized rates, Fed target; every economy chart shows date and value on hover |
| GC | `GC` | Treasury yield curve vs 1 month, 1 year and 5 years ago; yield, curve and credit spread history; inversion signals |
| YAS | `YAS` | Bond calculator: price, duration, convexity, DV01, spread to Treasuries, price-yield chart |
| TOP / CN | `TOP`, `NVDA CN` | Market and company headlines |
| EVTS / ECO / DVD | `EVTS`, `ECO`, `DVD` | Earnings, economic and ex-dividend calendars, Fed meetings, key indicators |
| ALRT | `ALRT` | Nightly watchlist alerts, on the site and by email: big moves, 52-week highs and lows, 200-day and golden or death crosses, RSI extremes, volume spikes, your price levels, earnings within a week, new SEC filings, analyst rating changes, and S&P 500, VIX, 10-year yield and yield-curve signals |
| PORT | `PORT` | Portfolio value, P&L, risk (volatility, VaR, drawdown), allocation, stress tests |
| Rebalance | `REBAL` | Rebalancer on the Portfolio tab: target weights for each holding and cash, drift from target, the exact sells and buys to get back (whole or fractional shares, optional ± band, estimated gain on each sale), copy for Excel or print the plan as a PDF |
| | `NVDA AMD AVGO` | Grouping: compare up to 10 tickers with the VIX and the scenarios they are most exposed to |

Also: an About tab explaining how it's built (`ABOUT`), housing and inflation (FRED, Zillow), desks for nine finance roles, live prices (stocks and ETFs from Finnhub through a Cloudflare Worker, crypto from Coinbase), dark and light themes, phone layout, and install-as-an-app.

## How it works

```mermaid
flowchart LR
  A[GitHub Actions<br/>weeknights 6-7 pm ET] --> B[update.py]
  B -->|prices, fundamentals, estimates,<br/>options, news, holders| Y[Yahoo Finance]
  B -->|statements, filings, earnings<br/>releases, merger filings| S[SEC EDGAR]
  B -->|inflation, housing, jobs, yields,<br/>credit spreads, calendar| F[FRED, Zillow]
  B --> C[(cache: last good data)]
  B --> P[public/: page shell, app.js,<br/>meta.json, one file per ticker]
  P --> G[GitHub Pages]
  G --> U[Browser loads summary data,<br/>then each ticker on demand]
  U -.live quotes.-> W[Cloudflare Worker] --> L[Finnhub]
  U -.crypto stream.-> CB[Coinbase]
```

- **Nightly pipeline.** Every stock, ETF and crypto is refreshed each weeknight. A scheduled GitHub Action runs `update.py`, which downloads the data, checks each source looks complete, and builds the site. If a source fails, the last good copy (kept in the Actions cache) is used, so the site never breaks.
- **Loads fast.** The page starts with a ~400 KB summary; each ticker's 10-year history, filings or option chain loads only when you open it.
- **Add-on design.** Each feature lives in `extras/`: a `.py` file that fetches its data and a `.js` file that adds its screens. New features don't touch the core.
- **Every chart is readable.** Hover over (or tap) any chart for the date and the values under the pointer. One shared helper, `extras/a_chart.js`, does this for every chart, and new charts use it too.
- **Fallbacks.** When SEC EDGAR blocks the build server, its requests go through the site's Cloudflare Worker instead (a `/sec` relay only the build can use); if that fails too, statements and filings come from Yahoo Finance. An optional `SEC_USER_AGENT` secret (your name and email, as SEC asks) is used for both.

## Repository

| Path | Purpose |
|---|---|
| `template.html` | Core page and app code |
| `CLAUDE.md` | Conventions for working on the code, including the chart hover rule |
| `update.py` | Fetches data and builds `public/` |
| `alerts.json`, `send_alerts.py` | Alert watchlist and rules; the nightly alert email |
| `extras/` | Add-ons: chart hover, fundamentals, company pages, news and events, options, rates, jobs, growth and inflation, earnings calls and M&A, DCF, estimates, credit and dividends, ratings, moving averages, live prices, design, command bar, guide, about, tab order |
| `worker/` | Cloudflare Worker that serves live quotes (keeping the Finnhub key secret) and relays the build's SEC EDGAR requests |
| `.github/workflows/update.yml` | Schedule, cache and deploy (site and Worker) |
| `sp500.json`, `extra.json`, `housing.json` | Seed data, used only if a first fetch fails |

### Email alerts

The watchlist and rules live in [`alerts.json`](alerts.json). After each weeknight build, `send_alerts.py` emails the alerts. To turn it on, add three repository secrets (Settings > Secrets and variables > Actions): `ALERT_EMAIL_TO` (where to send), `SMTP_USER` (the Gmail address that sends) and `SMTP_PASS` (a Gmail app password for it). Run the workflow by hand to send a test. Market holidays are skipped.

### Live prices

`worker/` is a small Cloudflare Worker that serves live stock and ETF quotes to every visitor. It keeps the Finnhub key as a Cloudflare secret and caches quotes so visitors share calls. Crypto streams straight from Coinbase in the browser. The workflow deploys the Worker and passes its address to the build. To turn it on, add three repository secrets: `FINNHUB_API_KEY` (free at finnhub.io), `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` (a Cloudflare API token from the "Edit Cloudflare Workers" template). Until then, visitors can paste their own Finnhub key under Live settings.

Run locally: `pip install yfinance pandas numpy requests lxml`, then `FRED_API_KEY=yourkey python update.py`, then `python -m http.server -d public`.

## Data and limits

Prices and fundamentals are end-of-day from Yahoo Finance (via the unofficial `yfinance` library); statements from SEC EDGAR or Yahoo; macro from FRED, Zillow and Realtor.com; Fed dates from federalreserve.gov. Free data has gaps and errors, so treat figures as approximate. Live stock and ETF quotes come from Finnhub through a Cloudflare Worker that keeps the key secret; crypto streams from Coinbase. Personal, educational project. Not investment advice.

Built by Ryan ([@RRana23](https://github.com/RRana23)) with AI assistance (Claude).
