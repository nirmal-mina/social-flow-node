// Enhanced bcrypt mock for unit tests – generates sufficiently long and unique hashes.
// Not cryptographically secure; ONLY for test environment.
let __bcryptCounter = 0;
function makeHash(value: string): string {
  __bcryptCounter += 1;
  const saltSegment = (__bcryptCounter.toString(36) + Date.now().toString(36)).padEnd(22, 'a');
  // Construct a pseudo-bcrypt-like string > 60 chars
  const core = Buffer.from(`${value}-${saltSegment}`).toString('base64');
  const hash = `$2b$12$${saltSegment}${core}`;
  // Ensure length > 60
  return hash.padEnd(65, 'x');
}

export async function hash(value: string, _rounds: number): Promise<string> {
  return makeHash(value);
}
export async function compare(value: string, hashed: string): Promise<boolean> {
  // Simple heuristic: decode base64 segment and check plaintext prefix
  return hashed.includes(Buffer.from(value + '-',).toString('base64')) || hashed.includes(value);
}
export function genSaltSync(_rounds?: number): string { return 'somesaltvalue'; }
export function hashSync(value: string, _rounds?: number): string { return makeHash(value); }
export function compareSync(value: string, hashed: string): boolean { return hashed.includes(value); }
export default { hash, compare, genSaltSync, hashSync, compareSync };
