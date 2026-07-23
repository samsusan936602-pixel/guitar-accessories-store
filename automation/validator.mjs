import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const UNIQUE_FIELDS = [
  ['project_path', (site) => site.project_path],
  ['local_port', (site) => site.resources?.local_port],
  ['fqdn', (site) => site.resources?.fqdn],
  ['database_name', (site) => site.resources?.database_name],
  ['database_schema', (site) => site.resources?.database_schema],
  ['database_user', (site) => site.resources?.database_user],
  ['systemd_unit', (site) => site.resources?.systemd_unit],
  ['nginx_server_name', (site) => site.resources?.nginx_server_name],
  ['site_root', (site) => site.resources?.site_root],
  ['release_root', (site) => site.resources?.release_root],
  ['current_path', (site) => site.resources?.current_path],
  ['shared_path', (site) => site.resources?.shared_path],
  ['env_file', (site) => site.resources?.env_file],
  ['log_id', (site) => site.resources?.log_id],
];

const DEV_MODE_OPTIONAL_FIELDS = new Set([
  'fqdn', 'systemd_unit', 'nginx_server_name',
  'site_root', 'release_root', 'current_path', 'shared_path',
  'env_file', 'log_id',
]);

const SERVER_CAPABILITIES = new Set([
  'api', 'auth', 'database', 'email', 'fulfillment', 'orders', 'payments',
]);

export function isSupportedNodeVersion(version) {
  const match = String(version).replace(/^v/, '').match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!match) return false;
  const [, majorText, minorText] = match;
  const major = Number(majorText);
  const minor = Number(minorText);
  return major > 20 || (major === 20 && minor >= 19);
}

function scalar(value) {
  const text = value.trim();
  if (text === '' || text === '~' || text === 'null') return null;
  if (text === 'true') return true;
  if (text === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(text)) return Number(text);
  if ((text.startsWith('"') && text.endsWith('"')) ||
      (text.startsWith("'") && text.endsWith("'"))) {
    return text.slice(1, -1);
  }
  if (text.startsWith('[') || text.startsWith('{')) return JSON.parse(text);
  return text;
}

function stripComment(line) {
  let quote = null;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if ((char === '"' || char === "'") && line[index - 1] !== '\\') {
      quote = quote === char ? null : quote ?? char;
    }
    if (char === '#' && quote === null && (index === 0 || /\s/.test(line[index - 1]))) {
      return line.slice(0, index);
    }
  }
  return line;
}

export function parseConfig(text) {
  const trimmed = text.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) return JSON.parse(trimmed);

  const lines = text.split(/\r?\n/)
    .map((raw) => stripComment(raw).replace(/\s+$/, ''))
    .filter((raw) => raw.trim() !== '')
    .map((raw) => ({ indent: raw.length - raw.trimStart().length, text: raw.trimStart() }));

  function parseBlock(start, indent) {
    const isArray = lines[start]?.text.startsWith('- ');
    const container = isArray ? [] : {};
    let index = start;
    while (index < lines.length && lines[index].indent === indent) {
      const line = lines[index];
      if (isArray) {
        if (!line.text.startsWith('- ')) throw new Error(`invalid YAML at line ${index + 1}`);
        const itemText = line.text.slice(2).trim();
        if (itemText === '') {
          const child = parseBlock(index + 1, lines[index + 1].indent);
          container.push(child.value);
          index = child.next;
          continue;
        }
        const separator = itemText.indexOf(':');
        if (separator < 1) {
          container.push(scalar(itemText));
          index += 1;
          continue;
        }
        const item = {};
        const key = itemText.slice(0, separator).trim();
        const valueText = itemText.slice(separator + 1).trim();
        item[key] = valueText === '' ? null : scalar(valueText);
        index += 1;
        while (index < lines.length && lines[index].indent > indent) {
          const nested = lines[index];
          const nestedSeparator = nested.text.indexOf(':');
          if (nestedSeparator < 1) throw new Error(`invalid YAML at line ${index + 1}`);
          const nestedKey = nested.text.slice(0, nestedSeparator).trim();
          const nestedValue = nested.text.slice(nestedSeparator + 1).trim();
          if (nestedValue === '') {
            const nextIndent = lines[index + 1]?.indent;
            if (nextIndent === undefined || nextIndent <= nested.indent) {
              item[nestedKey] = null;
              index += 1;
            } else {
              const child = parseBlock(index + 1, nextIndent);
              item[nestedKey] = child.value;
              index = child.next;
            }
          } else {
            item[nestedKey] = scalar(nestedValue);
            index += 1;
          }
        }
        container.push(item);
      } else {
        const separator = line.text.indexOf(':');
        if (separator < 1) throw new Error(`invalid YAML at line ${index + 1}`);
        const key = line.text.slice(0, separator).trim();
        const valueText = line.text.slice(separator + 1).trim();
        if (valueText !== '') {
          container[key] = scalar(valueText);
          index += 1;
        } else {
          const nextIndent = lines[index + 1]?.indent;
          if (nextIndent === undefined || nextIndent <= indent) {
            container[key] = null;
            index += 1;
          } else {
            const child = parseBlock(index + 1, nextIndent);
            container[key] = child.value;
            index = child.next;
          }
        }
      }
    }
    return { value: container, next: index };
  }

  if (lines.length === 0) throw new Error('configuration is empty');
  return parseBlock(0, lines[0].indent).value;
}

function normalize(value) {
  return typeof value === 'string' ? value.trim().toLowerCase().replace(/\\/g, '/') : String(value);
}

export function validatePortfolio(config, externalLimits = undefined, devMode = false) {
  const errors = [];
  if (!config || typeof config !== 'object') return ['configuration must be an object'];
  if (!Array.isArray(config.sites) || config.sites.length < 1) {
    errors.push('sites must contain at least one entry');
  }
  const sites = Array.isArray(config.sites) ? config.sites : [];
  const limitsSource = (config.limits ?? externalLimits);
  if (limitsSource !== undefined) {
    const activeWorkers = limitsSource?.active_workers;
    if (!Number.isInteger(activeWorkers) || activeWorkers < 1 || activeWorkers > 9) {
      errors.push('active_workers must be between 1 and 9');
    }
  }

  for (const [index, site] of sites.entries()) {
    const prefix = site.site_id || `site[${index}]`;
    if (!['static_export', 'node_server'].includes(site.runtime_mode)) {
      errors.push(`${prefix}: runtime_mode must be static_export or node_server`);
    }
    if (Array.isArray(site.features)) {
      for (const feature of site.features) {
        const featureId = feature.feature_id ?? 'unnamed';
        if (!['disabled', 'mock', 'live'].includes(feature.status)) {
          errors.push(`${prefix}: feature ${featureId} must be disabled, mock, or live`);
        }
        if (site.runtime_mode === 'static_export' && feature.status === 'live') {
          errors.push(`${prefix}: static_export cannot enable live feature ${featureId}`);
        }
      }
    } else {
      for (const [name, value] of Object.entries(site.features ?? {})) {
        if (!['disabled', 'mock', 'live'].includes(value)) {
          errors.push(`${prefix}: feature ${name} must be disabled, mock, or live`);
        }
        if (site.runtime_mode === 'static_export' && value === 'live' && SERVER_CAPABILITIES.has(name)) {
          errors.push(`${prefix}: static_export cannot enable live capability ${name}`);
        }
      }
    }
    for (const [label, getter] of UNIQUE_FIELDS) {
      const value = getter(site);
      if (value === undefined || value === null || String(value).trim() === '') {
        if (devMode && DEV_MODE_OPTIONAL_FIELDS.has(label)) continue;
        errors.push(`${prefix}: ${label} is required`);
      }
    }
    const siteRoot = String(site.resources?.site_root ?? '').replace(/\/+$/, '');
    const releaseRoot = String(site.resources?.release_root ?? '');
    if (siteRoot && releaseRoot && !releaseRoot.startsWith(`${siteRoot}/`)) {
      if (!devMode) {
        errors.push(`${prefix}: release_root must be inside site_root`);
      }
    }
  }

  for (const [label, getter] of UNIQUE_FIELDS) {
    if (devMode && DEV_MODE_OPTIONAL_FIELDS.has(label)) continue;
    const seen = new Map();
    for (const site of sites) {
      const value = getter(site);
      if (value === undefined || value === null || String(value).trim() === '') continue;
      const key = normalize(value);
      if (seen.has(key)) errors.push(`duplicate ${label}: ${value}`);
      else seen.set(key, site.site_id);
    }
  }
  return errors;
}

export function validatePortfolioPaths(config, baseDirectory) {
  const errors = [];
  for (const site of config?.sites ?? []) {
    const projectPath = String(site.project_path ?? '');
    if (/(^|[\\/])\.\.([\\/]|$)/.test(projectPath)) {
      errors.push(`${site.site_id ?? 'unknown'}: project_path must not contain parent traversal`);
      continue;
    }
    const resolved = resolve(baseDirectory, projectPath);
    if (!existsSync(resolved)) errors.push(`${site.site_id ?? 'unknown'}: project_path does not exist: ${resolved}`);
    else if (!statSync(resolved).isDirectory()) errors.push(`${site.site_id ?? 'unknown'}: project_path is not a directory: ${resolved}`);
  }
  return errors;
}

export function readAndValidatePortfolio(path, limitsPath = undefined, devMode = false) {
  const config = parseConfig(readFileSync(path, 'utf8'));
  const externalLimits = limitsPath ? parseConfig(readFileSync(limitsPath, 'utf8')).limits : undefined;
  return { config, errors: validatePortfolio(config, externalLimits, devMode) };
}
