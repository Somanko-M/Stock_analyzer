import { redact } from './redact.js';

const format = (level, message, err) => {
  const parts = [`[${new Date().toISOString()}] ${level.toUpperCase()} ${redact(message)}`];
  if (err) parts.push(redact(err.stack || err.message || String(err)));
  return parts.join('\n');
};

export const logger = {
  info: (message) => console.log(format('info', message)),
  warn: (message, err) => console.warn(format('warn', message, err)),
  error: (message, err) => console.error(format('error', message, err)),
};
