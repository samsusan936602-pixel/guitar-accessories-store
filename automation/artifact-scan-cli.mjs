#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { collectTextEntries, scanTextEntries } from './artifact-scanner.mjs';

const roots = [];
const forbiddenTerms = [];
for (let index = 2; index < process.argv.length; index += 1) {
  const argument = process.argv[index];
  if (argument === '--root') roots.push(process.argv[++index]);
  else if (argument === '--forbid') forbiddenTerms.push(process.argv[++index]);
  else if (argument === '--help' || argument === '-h') {
    console.log('usage: artifact-scan-cli.mjs --root DIR [--root DIR ...] [--forbid TERM ...]');
    process.exit(0);
  } else {
    console.error(`unknown argument: ${argument}`);
    process.exit(2);
  }
}
if (roots.length === 0) {
  console.error('at least one --root is required');
  process.exit(2);
}
for (const root of roots) {
  if (!existsSync(root)) {
    console.error(`root does not exist: ${root}`);
    process.exit(2);
  }
}

try {
  const findings = scanTextEntries(collectTextEntries(roots), { forbiddenTerms });
  if (findings.length > 0) {
    for (const finding of findings) console.error(`BLOCKED: ${finding}`);
    process.exit(1);
  }
  console.log(`CLEAN: scanned ${roots.length} artifact root(s)`);
} catch (error) {
  console.error(`ERROR: ${error.message}`);
  process.exit(1);
}
