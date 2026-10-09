/**
 * Secret masking. Anything that leaves the process (logs, API responses) goes
 * through redact() so the Twelve Data key and DB credentials cannot leak.
 */
const secrets = new Set();

/** Register an exact secret value to be scrubbed wherever it appears. */
export function registerSecret(value) {
  if (typeof value === 'string' && value.length >= 6) secrets.add(value);
}

const PATTERNS = [
  [/(apikey=)[^&\s"']+/gi, '$1***'], // ?apikey=... in URLs
  [/(apikey\s+)[A-Za-z0-9_-]+/gi, '$1***'], // Authorization: apikey ...
  [/(\/\/[^:/\s@]+:)[^@\s]+(@)/g, '$1***$2'], // scheme://user:password@host
];

export function redact(input) {
  let text = typeof input === 'string' ? input : String(input ?? '');
  for (const secret of secrets) text = text.split(secret).join('***');
  for (const [pattern, replacement] of PATTERNS) text = text.replace(pattern, replacement);
  return text;
}
