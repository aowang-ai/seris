/**
 * Optional mention activity from AssetFeed: how often a coin or US stock was
 * mentioned on the latest reported day compared with earlier days of the same
 * kind (weekdays or weekends), since mentions normally drop at weekends.
 * Registered only when ASSETFEED_API_KEY is set in the startup environment.
 * API reference: https://assetfeed.com/market-data/api?utm_source=github&utm_medium=pr&utm_campaign=integrations&utm_content=seris
 */
import { fetchJson } from '../../tools/registry.js';
import type { Extension } from '../loader.js';

const ENDPOINT = 'https://api.assetfeed.com/api/v2/get_chart_data';
const DAYS = 7;
// Fewer days to compare with, or a median this small, cannot say what is normal.
// A 7-day window holds only one other weekend day.
const MIN_WEEKDAYS = 3;
const MIN_WEEKEND_DAYS = 1;
const MIN_MEDIAN = 5;

type Point = { date: string; value: number };

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

const isWeekend = (date: string) => [0, 6].includes(new Date(date).getUTCDay());

/** Compares the newest day that arrived with the median of earlier days of its kind. */
function compare(series: Point[]) {
  const latest = series.at(-1)!;
  const weekend = isWeekend(latest.date);
  const earlier = series.slice(0, -1).filter(point => isWeekend(point.date) === weekend).map(point => point.value);
  const usual = earlier.length >= (weekend ? MIN_WEEKEND_DAYS : MIN_WEEKDAYS) ? median(earlier) : null;
  if (usual === null || usual < MIN_MEDIAN) return { latest, usual, ratio: null, activity: 'not_enough_data' };
  const ratio = Math.round((latest.value / usual) * 100) / 100;
  const activity = ratio >= 2 ? 'well_above_usual' : ratio <= 0.5 ? 'well_below_usual' : 'usual';
  return { latest, usual, ratio, activity };
}

const extension: Extension = api => {
  const key = process.env.ASSETFEED_API_KEY?.trim();
  if (!key) return;
  api.registerTool({
    name: 'get_mention_activity',
    category: 'market-data',
    description:
      'How often a coin or US stock was mentioned recently (AssetFeed daily counts). Compares the latest reported day with the median of earlier weekdays, or earlier weekend days if it falls on a weekend. Data lags by up to two days. Attention only: not a price, sentiment or trading signal.',
    searchTerms: 'mentions attention buzz social activity 提及 热度 讨论',
    approval: 'none',
    parameters: {
      type: 'object',
      properties: {
        class: { type: 'string', enum: ['crypto', 'stock'], description: 'Asset class.' },
        identifier: { type: 'string', description: 'Coin slug such as "bitcoin", or US stock ticker such as "AAPL".' },
      },
      required: ['class', 'identifier'],
    },
    async execute(_callId, params, signal) {
      const args = params as { class: 'crypto' | 'stock'; identifier: string };
      const identifier = args.class === 'stock' ? args.identifier.trim().toUpperCase() : args.identifier.trim().toLowerCase();
      const query = new URLSearchParams({ class: args.class, identifier, kind: 'mentions', days: String(DAYS) });
      const response = await fetchJson(`${ENDPOINT}?${query}`, { headers: { authorization: `Bearer ${key}` }, signal });
      if (!response.ok) return response.error;
      const data = (response.data as { data?: { series?: Array<{ date?: unknown; value?: unknown }> } } | null)?.data;
      // A missing value is null in this API; it is not a day with zero mentions.
      const series = (data?.series ?? [])
        .filter((point): point is Point => typeof point.date === 'string' && typeof point.value === 'number')
        .sort((a, b) => a.date.localeCompare(b.date));
      if (!series.length) return { error: { kind: 'not_found', message: `No mention data for ${args.class} "${identifier}".` } };
      return { source: 'assetfeed', class: args.class, identifier, unit: 'mentions per day', ...compare(series), series };
    },
  });
};
export default extension;
