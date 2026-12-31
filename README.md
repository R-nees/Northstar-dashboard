# Northstar money dashboard

A small, local-first dashboard for manually tracking income, passive income, and the balances of a few savings/spending buckets. No bank or M-Pesa credentials are requested, and there is no bank connection or automatic statement parsing.

## Run it

From this folder, start a local static server:

```powershell
python -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000) in Chrome. Keep using the same address so the browser keeps using the same local data store. You can point a Chrome New Tab URL extension at that address if you want it as your new tab.

## Track activity

- **Income received** counts toward the rolling 12-month goal and the current-month income card.
- **Passive income received** counts toward the goal and its own current-month card.
- **Bucket move** adds money to one of the bucket balances; **Spending** subtracts from it.
- Investments & Wealth uses its balance as the invested-capital estimate. Travel has a sample KSh 250,000 target; Giving / Black Tax and Pizza & Lifestyle show the remaining amount from their sample monthly caps.
- Use the KES/USD switch to change the display. The initial USD rate is an estimate of KSh 129 per USD; use the settings button to update it. It is not a live quote.
- Export a JSON backup periodically. Restore replaces the current dashboard data with the selected backup.

All records are stored in this browser's local storage. Clearing site data, changing browser profiles/devices, or using a different local-server address may make the dashboard appear empty. Keep backups somewhere safe. The page has no external data services; importing bank statements and reading SMS are not implemented.
"# Northstar-dashboard" 
