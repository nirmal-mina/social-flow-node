// Simple in-memory Redis-like client mock using global.jest for spies
const store = new Map();
const sortedSets = new Map();

const client = {
  disconnect: global.jest.fn().mockResolvedValue(undefined),
  // eval will be a jest.fn so tests can mockResolvedValueOnce etc.
  eval: global.jest.fn(),
  zAdd: global.jest.fn(async (key, { score, value }) => {
    if (!sortedSets.has(key)) sortedSets.set(key, []);
    sortedSets.get(key).push({ score, value });
    return 1;
  }),
  zRemRangeByScore: global.jest.fn(async (key, min, max) => {
    const arr = sortedSets.get(key) || [];
    const filtered = arr.filter((e) => e.score < min || e.score > max);
    sortedSets.set(key, filtered);
    return arr.length - filtered.length;
  }),
  expire: global.jest.fn().mockResolvedValue(1),
  zCard: global.jest.fn(async (key) => (sortedSets.get(key) || []).length),
  get: global.jest.fn(async (k) => store.get(k) ?? null),
  set: global.jest.fn(async (k, v) => { store.set(k, v); return 'OK'; }),
};

module.exports = { createClient: () => client, client };
