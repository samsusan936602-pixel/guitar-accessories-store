import { readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, join, relative } from 'node:path';

const TEXT_EXTENSIONS = new Set([
  '.css', '.csv', '.html', '.htm', '.js', '.json', '.jsx', '.md', '.mjs', '.svg', '.txt', '.ts', '.tsx', '.xml', '.yaml', '.yml',
]);
const SECRET_PATTERNS = [
  ['private key', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/i],
  ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/],
  ['GitHub token', /\bgh[oprsu]_[A-Za-z0-9_]{20,}\b/],
  ['generic bearer token', /\bBearer\s+[A-Za-z0-9._~+/-]{24,}={0,2}\b/i],
  ['database connection string', /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?):\/\/[^\s"'<>`]{4,}/i],
];

function extension(path) {
  const name = basename(path).toLowerCase();
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot) : '';
}

export function scanTextEntries(entries, { forbiddenTerms = [] } = {}) {
  const findings = [];
  for (const entry of entries) {
    const normalized = entry.path.replace(/\\/g, '/');
    const name = basename(normalized).toLowerCase();
    if (name === '.env' || name.startsWith('.env.')) findings.push(`${normalized}: environment file must not be published`);
    if (name.endsWith('.map')) findings.push(`${normalized}: source map must not be published`);
    for (const [label, pattern] of SECRET_PATTERNS) {
      if (pattern.test(entry.text)) findings.push(`${normalized}: detected ${label}`);
    }
    const lower = entry.text.toLowerCase();
    for (const term of forbiddenTerms) {
      if (term && lower.includes(term.toLowerCase())) findings.push(`${normalized}: detected forbidden term ${term}`);
    }
  }
  return [...new Set(findings)];
}

export function collectTextEntries(roots, maxBytes = 5 * 1024 * 1024) {
  const entries = [];
  function visit(root, path) {
    const stats = statSync(path);
    if (stats.isDirectory()) {
      if (basename(path).toLowerCase() === 'node_modules') return;
      for (const name of readdirSync(path)) visit(root, join(path, name));
      return;
    }
    const name = basename(path).toLowerCase();
    if (name === '.env' || name.startsWith('.env.') || name.endsWith('.map') ||
        (TEXT_EXTENSIONS.has(extension(path)) && stats.size <= maxBytes)) {
      entries.push({ path: relative(root, path) || basename(path), text: readFileSync(path, 'utf8') });
    }
  }
  for (const root of roots) visit(root, root);
  return entries;
}
