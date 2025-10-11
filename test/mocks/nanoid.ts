// Improved mock for nanoid providing deterministic but unique-ish IDs per invocation.
// Ensures tests that depend on uniqueness (e.g., generating multiple identifiers) pass while remaining stable.
let __nanoidCounter = 0;
export const nanoid = (size: number = 21): string => {
  __nanoidCounter += 1;
  // deterministic base using counter and timestamp fragment
  const timePart = (Date.now() & 0xfffff).toString(36);
  const counterPart = __nanoidCounter.toString(36).padStart(2, '0');
  let base = `n${counterPart}${timePart}`;
  // pad or trim to requested size
  if (base.length < size) base = base.padEnd(size, 'a');
  if (base.length > size) base = base.slice(0, size);
  return base;
};
export default nanoid;
