---
name: mention-activity
description: Before drafting a strategy for a named coin or US stock, check whether it is being mentioned more or less than usual. Optional, needs ASSETFEED_API_KEY.
metadata:
  seris:
    priority: 12
---
# Mention activity

Find `get_mention_activity` with `tool_search`. If it is not there, the optional key is not set: carry on without this step and do not ask the user for a key.

1. Call it once for the asset the strategy is about, before writing the code. Use a coin slug (`bitcoin`, not `BTCUSDT`) or a US stock ticker.
2. Tell the user in one or two sentences: the latest count, its date, the usual level and the `activity` result. The latest date can be two days old, so do not call it today or yesterday.
3. `not_enough_data` means there is no conclusion, not that nobody is talking about it.

Mentions count attention, not direction. Do not treat them as a buy or sell signal, and do not add them to the strategy or backtest, which run on price candles only.
