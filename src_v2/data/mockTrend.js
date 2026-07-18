// 7-day stock total trend feeding the Dashboard chart. Numbers are total
// units across all SKUs at the end of each day. Replace with API data once
// you wire /api/Dashboard/trend (or compute server-side).
export const MOCK_TREND_7DAYS = {
  labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  data:   [42,    44,    41,    39,    37,    35,    32],
};
