#!/usr/bin/env node
import { readAndValidatePortfolio } from './validator.mjs';
import { dirname, resolve } from 'node:path';
import { validatePortfolioPaths } from './validator.mjs';

const input = process.argv[2];
const limitsFlag = process.argv.indexOf('--limits');
const limitsPath = limitsFlag >= 0 ? process.argv[limitsFlag + 1] : undefined;
const requireProjectPaths = process.argv.includes('--require-project-paths');
const devMode = process.argv.includes('--dev');
if (!input) {
  console.error('usage: node validator-cli.mjs <sites.yaml> [--limits resource-locks.yaml] [--require-project-paths] [--dev]');
  process.exitCode = 2;
} else {
  try {
    const { config, errors } = readAndValidatePortfolio(input, limitsPath, devMode);
    if (requireProjectPaths) errors.push(...validatePortfolioPaths(config, dirname(resolve(input))));
    if (errors.length > 0) {
      for (const error of errors) console.error(`INVALID: ${error}`);
      process.exitCode = 1;
    } else {
      const mode = devMode ? 'DEV-MODE' : 'VALID';
      console.log(`${mode}: portfolio configuration passed isolation checks`);
    }
  } catch (error) {
    console.error(`INVALID: ${error.message}`);
    process.exitCode = 1;
  }
}
