#!/usr/bin/env node
import { computeContractSha256, readSiteArtifact, validateSiteArtifacts } from './site-validator.mjs';

const values = { contractFiles: [] };
for (let index = 2; index < process.argv.length; index += 1) {
  const argument = process.argv[index];
  if (argument === '--manifest') values.manifest = process.argv[++index];
  else if (argument === '--features') values.features = process.argv[++index];
  else if (argument === '--ownership') values.ownership = process.argv[++index];
  else if (argument === '--evidence') values.evidence = process.argv[++index];
  else if (argument === '--contract-file') values.contractFiles.push(process.argv[++index]);
  else if (argument === '--print-contract-sha') values.printContractSha = true;
  else if (argument === '--help' || argument === '-h') {
    console.log('usage: site-validator-cli.mjs --manifest FILE --features FILE [--ownership FILE] [--evidence FILE] [--contract-file FILE ...] [--print-contract-sha]');
    process.exit(0);
  } else {
    console.error(`unknown argument: ${argument}`);
    process.exit(2);
  }
}

if (values.printContractSha) {
  if (values.contractFiles.length === 0) {
    console.error('--print-contract-sha requires at least one --contract-file');
    process.exit(2);
  }
  console.log(computeContractSha256(values.contractFiles));
  process.exit(0);
}
if (!values.manifest || !values.features) {
  console.error('--manifest and --features are required');
  process.exit(2);
}

try {
  const artifacts = {
    manifest: readSiteArtifact(values.manifest),
    features: readSiteArtifact(values.features),
    ownership: values.ownership ? readSiteArtifact(values.ownership) : undefined,
    evidence: values.evidence ? readSiteArtifact(values.evidence) : undefined,
    contractFiles: values.contractFiles,
  };
  const errors = validateSiteArtifacts(artifacts);
  if (errors.length > 0) {
    for (const error of errors) console.error(`ERROR: ${error}`);
    process.exit(1);
  }
  const checked = ['manifest', 'features'];
  if (values.contractFiles.length > 0) checked.push('contract files');
  if (values.ownership) checked.push('ownership');
  if (values.evidence) checked.push('evidence');
  console.log(`VALID: site artifacts are consistent (${checked.join(', ')})`);
} catch (error) {
  console.error(`ERROR: ${error.message}`);
  process.exit(1);
}
