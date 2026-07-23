import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { parseConfig } from './validator.mjs';

const VALID_FEATURE_STATES = new Set(['disabled', 'mock', 'live']);
const COMMIT_PATTERN = /^[0-9a-f]{40}$/i;
const SHA_PATTERN = /^[0-9a-f]{64}$/i;

function contractOf(value) {
  const contract = value?.contract ?? {};
  return {
    version: contract.version,
    commit: contract.commit,
    sha256: contract.sha256,
  };
}

function normalizedPath(value) {
  return String(value ?? '')
    .replace(/\\/g, '/')
    .replace(/\/\*\*$/, '')
    .replace(/^\.\//, '')
    .replace(/\/$/, '');
}

function pathsOverlap(left, right) {
  const a = normalizedPath(left);
  const b = normalizedPath(right);
  return a === b || a.startsWith(`${b}/`) || b.startsWith(`${a}/`);
}

export function computeContractSha256(paths) {
  const hash = createHash('sha256');
  for (const path of [...paths].sort((a, b) => basename(a).localeCompare(basename(b)))) {
    hash.update(basename(path), 'utf8');
    hash.update('\0');
    hash.update(readFileSync(path));
    hash.update('\0');
  }
  return hash.digest('hex');
}

export function validateSiteArtifacts({ manifest, features, ownership, evidence, contractFiles = [] }) {
  const errors = [];
  if (!manifest || typeof manifest !== 'object') return ['manifest is required'];
  if (!features || typeof features !== 'object') return ['feature matrix is required'];

  const siteId = manifest.site_id;
  if (!siteId) errors.push('manifest site_id is required');
  if (features.site_id !== siteId) errors.push('feature matrix site_id must match manifest');
  if (!['static_export', 'node_server'].includes(manifest.runtime_mode)) {
    errors.push('manifest runtime_mode must be static_export or node_server');
  }

  const manifestContract = contractOf(manifest);
  if (!Number.isInteger(manifestContract.version) || manifestContract.version < 0) {
    errors.push('manifest contract version must be a non-negative integer');
  }
  if (features.contract_version !== manifestContract.version) {
    errors.push('feature matrix contract version must match manifest');
  }

  for (const feature of features.features ?? []) {
    const id = feature.feature_id ?? 'unnamed';
    if (!VALID_FEATURE_STATES.has(feature.status)) {
      errors.push(`feature ${id} status must be disabled, mock, or live`);
    }
    if (manifest.runtime_mode === 'static_export' && feature.status === 'live') {
      errors.push(`static_export cannot enable live feature ${id}`);
    }
  }

  if (manifestContract.version === 0) {
    if (manifestContract.commit !== null || manifestContract.sha256 !== null) {
      errors.push('unfrozen contract version 0 must use null commit and sha256');
    }
  } else if (manifestContract.version > 0) {
    if (!COMMIT_PATTERN.test(String(manifestContract.commit ?? ''))) {
      errors.push('frozen contract requires a 40-character Git commit');
    }
    if (!SHA_PATTERN.test(String(manifestContract.sha256 ?? ''))) {
      errors.push('frozen contract requires a 64-character SHA-256');
    }
    if (contractFiles.length > 0 && SHA_PATTERN.test(String(manifestContract.sha256 ?? ''))) {
      const actual = computeContractSha256(contractFiles);
      if (actual !== String(manifestContract.sha256).toLowerCase()) {
        errors.push(`contract file hash mismatch: expected ${manifestContract.sha256}, got ${actual}`);
      }
    }
  }

  for (const [label, artifact] of [['ownership', ownership], ['evidence', evidence]]) {
    if (!artifact) continue;
    if (artifact.site_id !== siteId) errors.push(`${label} site_id must match manifest`);
    const artifactContract = contractOf(artifact);
    if (artifactContract.version !== manifestContract.version ||
        artifactContract.commit !== manifestContract.commit ||
        artifactContract.sha256 !== manifestContract.sha256) {
      errors.push(`${label} contract triple must match manifest`);
    }
  }

  if (ownership) {
    const shared = ownership.shared_paths ?? [];
    const seen = new Map();
    for (const worker of ownership.workers ?? []) {
      for (const path of worker.owned_paths ?? []) {
        const key = normalizedPath(path).toLowerCase();
        if (!key) {
          errors.push(`${worker.role ?? 'worker'} has an empty owned path`);
          continue;
        }
        if (seen.has(key)) errors.push(`duplicate owned path ${path}: ${seen.get(key)} and ${worker.role}`);
        else seen.set(key, worker.role);
        for (const sharedPath of shared) {
          if (pathsOverlap(path, sharedPath)) {
            errors.push(`${worker.role ?? 'worker'} owned path ${path} overlaps a shared path ${sharedPath}`);
          }
        }
      }
    }
  }

  if (evidence?.status === 'PASSED' && (!Array.isArray(evidence.evidence) || evidence.evidence.length === 0)) {
    errors.push('PASSED evidence record must contain at least one evidence item');
  }
  return errors;
}

export function readSiteArtifact(path) {
  return parseConfig(readFileSync(path, 'utf8'));
}
