import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { readSiteArtifact, validateSiteArtifacts } from '../site-validator.mjs';
import { collectTextEntries, scanTextEntries } from '../artifact-scanner.mjs';
import * as portfolioValidator from '../validator.mjs';

const cli = fileURLToPath(new URL('../validator-cli.mjs', import.meta.url));
const siteCli = fileURLToPath(new URL('../site-validator-cli.mjs', import.meta.url));
const initializeSite = fileURLToPath(new URL('../initialize-site.ps1', import.meta.url));
const remoteDeploy = fileURLToPath(new URL('../remote-deploy.sh', import.meta.url));
const powershell = join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');

function validPortfolio() {
  return {
    schema_version: 1,
    limits: {
      active_workers: 9,
      local_builds: 2,
      playwright_sessions: 2,
      deploys_per_server: 1,
      migrations_per_database_cluster: 1,
      cloudflare_mutations_per_zone: 1,
    },
    sites: ['A', 'B', 'C'].map((suffix, index) => ({
      site_id: `SITE-${suffix}`,
      project_path: `C:/work/site-${suffix.toLowerCase()}`,
      runtime_mode: index === 0 ? 'static_export' : 'node_server',
      mode: index === 0 ? 'preview' : 'production',
      features: index === 0
        ? { catalog: 'mock', auth: 'disabled', api: 'mock' }
        : { catalog: 'live', auth: 'live', api: 'live' },
      resources: {
        local_port: 3101 + index,
        fqdn: `site-${suffix.toLowerCase()}.example.invalid`,
        database_name: `site_${suffix.toLowerCase()}`,
        database_schema: `site_${suffix.toLowerCase()}`,
        database_user: `site_${suffix.toLowerCase()}_app`,
        systemd_unit: `site-${suffix.toLowerCase()}`,
        nginx_server_name: `site-${suffix.toLowerCase()}.example.invalid`,
        site_root: `/var/www/site-${suffix.toLowerCase()}`,
        release_root: `/var/www/site-${suffix.toLowerCase()}/releases`,
        current_path: `/var/www/site-${suffix.toLowerCase()}/current`,
        shared_path: `/var/www/site-${suffix.toLowerCase()}/shared`,
        env_file: `/var/www/site-${suffix.toLowerCase()}/shared/site.env`,
        log_id: `site-${suffix.toLowerCase()}`,
        cloudflare_zone: 'example.invalid',
      },
    })),
  };
}

function runValidator(config) {
  const dir = mkdtempSync(join(tmpdir(), 'portfolio-validator-'));
  const input = join(dir, 'sites.yaml');
  writeFileSync(input, JSON.stringify(config, null, 2));
  return spawnSync(process.execPath, [cli, input], { encoding: 'utf8' });
}

function runValidatorWithExternalLimits(config, limits) {
  const dir = mkdtempSync(join(tmpdir(), 'portfolio-validator-limits-'));
  const input = join(dir, 'sites.yaml');
  const locks = join(dir, 'resource-locks.yaml');
  writeFileSync(input, JSON.stringify(config, null, 2));
  writeFileSync(locks, JSON.stringify({ limits }, null, 2));
  return spawnSync(process.execPath, [cli, input, '--limits', locks], { encoding: 'utf8' });
}

test('accepts three isolated sites even when they share a Cloudflare zone', () => {
  const result = runValidator(validPortfolio());
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /VALID/);
});

for (const [label, path] of [
  ['project_path', ['project_path']],
  ['local_port', ['resources', 'local_port']],
  ['fqdn', ['resources', 'fqdn']],
  ['database_name', ['resources', 'database_name']],
  ['database_schema', ['resources', 'database_schema']],
  ['database_user', ['resources', 'database_user']],
  ['systemd_unit', ['resources', 'systemd_unit']],
  ['nginx_server_name', ['resources', 'nginx_server_name']],
  ['site_root', ['resources', 'site_root']],
  ['release_root', ['resources', 'release_root']],
  ['current_path', ['resources', 'current_path']],
  ['shared_path', ['resources', 'shared_path']],
  ['env_file', ['resources', 'env_file']],
  ['log_id', ['resources', 'log_id']],
]) {
  test(`rejects duplicate ${label}`, () => {
    const config = validPortfolio();
    const first = path.reduce((value, key) => value[key], config.sites[0]);
    const parent = path.slice(0, -1).reduce((value, key) => value[key], config.sites[1]);
    parent[path.at(-1)] = first;
    const result = runValidator(config);
    assert.equal(result.status, 1);
    assert.match(result.stderr, new RegExp(`duplicate ${label}`));
  });
}

test('rejects unsupported runtime modes', () => {
  const config = validPortfolio();
  config.sites[0].runtime_mode = 'edge_magic';
  const result = runValidator(config);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /runtime_mode must be static_export or node_server/);
});

test('rejects live server capabilities for a static export', () => {
  const config = validPortfolio();
  config.sites[0].features.auth = 'live';
  const result = runValidator(config);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /static_export cannot enable live capability auth/);
});

test('rejects portfolios above the nine-worker ceiling', () => {
  const config = validPortfolio();
  config.limits.active_workers = 10;
  const result = runValidator(config);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /active_workers must be between 1 and 9/);
});

test('reads worker limits from the resource lock snapshot', () => {
  const config = validPortfolio();
  const { limits } = config;
  delete config.limits;
  const result = runValidatorWithExternalLimits(config, limits);
  assert.equal(result.status, 0, result.stderr);
});

test('rejects a database user that is represented only by an environment reference', () => {
  const config = validPortfolio();
  for (const site of config.sites) {
    site.resources.database_user_env = `${site.site_id.replace('-', '_')}_DATABASE_USER`;
    delete site.resources.database_user;
  }
  const result = runValidator(config);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /database_user is required/);
});

test('rejects a release root outside the site root', () => {
  const config = validPortfolio();
  config.sites[0].resources.release_root = '/var/www/another-site/releases';
  const result = runValidator(config);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /release_root must be inside site_root/);
});

test('rejects live feature-matrix entries under static export', () => {
  const config = validPortfolio();
  config.sites[0].features = [
    { feature_id: 'FEAT-AUTH-001', status: 'live', runtime_requirement: 'node_server' },
  ];
  const result = runValidator(config);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /static_export cannot enable live feature FEAT-AUTH-001/);
});

function validSiteArtifacts() {
  return {
    manifest: {
      schema_version: '1.0.0',
      site_id: 'SITE-A',
      runtime_mode: 'static_export',
      contract: { version: 0, commit: null, sha256: null },
    },
    features: {
      schema_version: '1.0.0',
      site_id: 'SITE-A',
      contract_version: 0,
      features: [
        { feature_id: 'FEAT-CATALOG-001', status: 'mock', runtime_requirement: 'static_export' },
      ],
    },
    ownership: {
      schema_version: '1.0.0',
      site_id: 'SITE-A',
      contract: { version: 0, commit: null, sha256: null },
      shared_paths: ['prisma/**', 'openapi.yaml'],
      workers: [
        { role: 'backend-worker', owned_paths: ['src/server/**'] },
        { role: 'frontend-worker', owned_paths: ['src/components/**'] },
      ],
    },
    evidence: {
      schema_version: '1.0.0',
      site_id: 'SITE-A',
      contract: { version: 0, commit: null, sha256: null },
      status: 'NOT_RUN',
      evidence: [],
    },
  };
}

test('accepts consistent initial site artifacts', () => {
  assert.deepEqual(validateSiteArtifacts(validSiteArtifacts()), []);
});

test('site validator reports only the optional artifacts it actually checked', () => {
  const dir = mkdtempSync(join(tmpdir(), 'site-validator-output-'));
  const artifacts = validSiteArtifacts();
  const manifest = join(dir, 'project-manifest.yaml');
  const features = join(dir, 'feature-matrix.yaml');
  writeFileSync(manifest, JSON.stringify(artifacts.manifest));
  writeFileSync(features, JSON.stringify(artifacts.features));
  const result = spawnSync(process.execPath, [siteCli, '--manifest', manifest, '--features', features], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /manifest, features/);
  assert.doesNotMatch(result.stdout, /ownership|evidence/);
});

test('rejects site artifact contract version drift', () => {
  const artifacts = validSiteArtifacts();
  artifacts.features.contract_version = 1;
  const errors = validateSiteArtifacts(artifacts);
  assert.match(errors.join('\n'), /feature matrix contract version/);
});

test('requires immutable identifiers after a contract is frozen', () => {
  const artifacts = validSiteArtifacts();
  artifacts.manifest.contract.version = 1;
  artifacts.features.contract_version = 1;
  artifacts.ownership.contract.version = 1;
  artifacts.evidence.contract.version = 1;
  const errors = validateSiteArtifacts(artifacts);
  assert.match(errors.join('\n'), /40-character Git commit/);
  assert.match(errors.join('\n'), /64-character SHA-256/);
});

test('rejects live features for a static site manifest', () => {
  const artifacts = validSiteArtifacts();
  artifacts.features.features[0].status = 'live';
  const errors = validateSiteArtifacts(artifacts);
  assert.match(errors.join('\n'), /static_export cannot enable live feature/);
});

test('rejects overlapping worker ownership paths', () => {
  const artifacts = validSiteArtifacts();
  artifacts.ownership.workers[1].owned_paths = ['src/server/**'];
  const errors = validateSiteArtifacts(artifacts);
  assert.match(errors.join('\n'), /duplicate owned path/);
});

test('rejects worker ownership of controller shared paths', () => {
  const artifacts = validSiteArtifacts();
  artifacts.ownership.workers[0].owned_paths.push('openapi.yaml');
  const errors = validateSiteArtifacts(artifacts);
  assert.match(errors.join('\n'), /overlaps a shared path/);
});

test('artifact scanner accepts ordinary public output', () => {
  assert.deepEqual(scanTextEntries([{ path: 'out/index.html', text: '<h1>Example catalog</h1>' }]), []);
});

test('artifact scanner does not treat a bare database scheme literal as a credential', () => {
  const findings = scanTextEntries([
    { path: 'server/chunk.js', text: 'const scheme = `postgres://`;' },
  ]);
  assert.deepEqual(findings, []);
});

test('artifact collector skips vendored node_modules source', () => {
  const root = mkdtempSync(join(tmpdir(), 'artifact-vendor-'));
  mkdirSync(join(root, 'node_modules', 'example'), { recursive: true });
  writeFileSync(
    join(root, 'node_modules', 'example', 'index.js'),
    'const docs = "postgres://user:password@example.invalid/database";',
  );
  writeFileSync(join(root, 'server.js'), 'console.log("runtime");');

  const entries = collectTextEntries([root]);
  assert.deepEqual(entries.map((entry) => entry.path), ['server.js']);
});

test('artifact scanner rejects private keys, env files, and source maps', () => {
  const findings = scanTextEntries([
    { path: 'out/.env.production', text: 'DATABASE_URL=postgres://secret' },
    { path: 'out/app.js.map', text: '{}' },
    { path: 'out/key.txt', text: ['-----BEGIN', 'PRIVATE KEY-----'].join(' ') },
  ]);
  assert.match(findings.join('\n'), /environment file/);
  assert.match(findings.join('\n'), /source map/);
  assert.match(findings.join('\n'), /private key/);
});

test('remote deployment keeps shared environment outside standalone artifacts', () => {
  const source = readFileSync(remoteDeploy, 'utf8');

  assert.doesNotMatch(source, /ln -s "\$shared_path\/site\.env" "\$release\/\.env"/);
  assert.match(source, /load_site_env/);
  assert.match(source, /environment file detected in Next build output/);
  assert.match(source, /npm_config_cache="\$npm_cache_dir"/);
  assert.match(source, /\/dev\/shm\/npm-cache-/);
  assert.match(source, /npm ci --include=dev --ignore-scripts=false/);
  assert.match(source, /NODE_OPTIONS=--max-old-space-size=768 npm run build/);
  assert.doesNotMatch(source, /current_path=\$\(realpath -m "\$current_path"\)/);
  assert.match(source, /current_parent=\$\(realpath -m "\$\(dirname "\$current_path"\)"\)/);
  assert.match(source, /cp -a "\$release\/data\/products\/\." "\$standalone_dir\/data\/products\/"/);
  assert.doesNotMatch(source, /cp -a "\$release\/data\/products" "\$standalone_dir\/data\/products"/);
  assert.match(source, /mv "\$standalone_dir" "\$runtime_stage"/);
  assert.match(source, /rm -rf -- "\$release"/);
  assert.match(source, /\[\[ -f \$release\/server\.js \]\]/);
  assert.match(source, /cleanup_failed_release/);
});

test('artifact scanner rejects explicitly supplied forbidden terms', () => {
  const findings = scanTextEntries(
    [{ path: 'out/index.html', text: 'legacy-brand preview only' }],
    { forbiddenTerms: ['legacy-brand'] },
  );
  assert.match(findings.join('\n'), /forbidden term/);
});

test('strict project path validation resolves paths from the portfolio directory', () => {
  assert.equal(typeof portfolioValidator.validatePortfolioPaths, 'function');
  const base = mkdtempSync(join(tmpdir(), 'portfolio-paths-'));
  const config = validPortfolio();
  for (const [index, site] of config.sites.entries()) {
    site.project_path = `projects/site-${index + 1}`;
    mkdirSync(join(base, site.project_path), { recursive: true });
  }
  assert.deepEqual(portfolioValidator.validatePortfolioPaths(config, base), []);
  const missing = join(base, config.sites[1].project_path);
  const result = spawnSync(powershell, ['-NoProfile', '-Command', `Remove-Item -LiteralPath '${missing}' -Recurse -Force`], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(portfolioValidator.validatePortfolioPaths(config, base).join('\n'), /SITE-B: project_path does not exist/);
});

test('Node runtime policy rejects releases older than 20.19', () => {
  assert.equal(typeof portfolioValidator.isSupportedNodeVersion, 'function');
  assert.equal(portfolioValidator.isSupportedNodeVersion('20.18.9'), false);
  assert.equal(portfolioValidator.isSupportedNodeVersion('20.19.0'), true);
  assert.equal(portfolioValidator.isSupportedNodeVersion('22.12.0'), true);
  assert.equal(portfolioValidator.isSupportedNodeVersion('24.14.0'), true);
});

test('site initializer materializes the documented root layout without overwriting application files', () => {
  const target = mkdtempSync(join(tmpdir(), 'site-init-'));
  writeFileSync(join(target, 'package.json'), '{"name":"keep-me"}\n');
  const result = spawnSync(powershell, [
    '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', initializeSite,
    '-TargetPath', target, '-SiteId', 'SITE-Z', '-SiteSlug', 'site-z',
    '-Fqdn', 'site-z.example.invalid', '-LocalPort', '3199', '-Apply',
  ], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.ok(result.stdout.split(/\r?\n/).filter(Boolean).length < 30, 'site initializer output should stay scannable');
  for (const path of [
    'AGENTS.md', 'RULES.md', 'project-manifest.yaml', 'feature-matrix.yaml', 'dod-evidence.yaml',
    'site-status.yaml', 'docs/agent-memory/current-state.yaml', 'docs/sop/phases/01-planning.md',
    'docs/sop/phases/03-product-import.md', 'docs/sop/phases/05-user-review.md',
    'docs/sop/prompts/site-controller-start.md', 'docs/sop/schemas/change-request.schema.json',
    'docs/sop/agent-system/roles/architect/SOUL.md', 'docs/sop/agent-system/roles/product/ROLE.md',
    'automation/site-validator-cli.mjs', 'prisma/schema.prisma', 'prisma.config.ts', 'openapi.yaml', '.env.example',
  ]) assert.equal(existsSync(join(target, path)), true, `missing ${path}`);
  assert.equal(readFileSync(join(target, 'package.json'), 'utf8'), '{"name":"keep-me"}\n');
  assert.equal(existsSync(join(target, 'automation', 'initialize-site.ps1')), false);
  const manifest = readSiteArtifact(join(target, 'project-manifest.yaml'));
  const status = readSiteArtifact(join(target, 'site-status.yaml'));
  assert.equal(manifest.site_id, 'SITE-Z');
  assert.equal(manifest.resources.local_port, 3199);
  assert.equal(status.site_id, 'SITE-Z');
  assert.equal(status.state, 'PLANNING');
  assert.equal(status.contract.commit, null);
});

function devPortfolio() {
  const config = validPortfolio();
  for (const site of config.sites) {
    delete site.resources.fqdn;
    delete site.resources.systemd_unit;
    delete site.resources.nginx_server_name;
    delete site.resources.site_root;
    delete site.resources.release_root;
    delete site.resources.current_path;
    delete site.resources.shared_path;
    delete site.resources.env_file;
    delete site.resources.log_id;
  }
  return config;
}

test('dev mode accepts portfolio with missing deployment fields', () => {
  const dir = mkdtempSync(join(tmpdir(), 'portfolio-dev-'));
  const input = join(dir, 'sites.yaml');
  writeFileSync(input, JSON.stringify(devPortfolio(), null, 2));
  const result = spawnSync(process.execPath, [cli, input, '--dev'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /DEV-MODE/);
});

test('dev mode still rejects missing project_path', () => {
  const config = devPortfolio();
  delete config.sites[0].project_path;
  const dir = mkdtempSync(join(tmpdir(), 'portfolio-dev-required-'));
  const input = join(dir, 'sites.yaml');
  writeFileSync(input, JSON.stringify(config, null, 2));
  const result = spawnSync(process.execPath, [cli, input, '--dev'], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /project_path is required/);
});

test('dev mode still rejects missing local_port', () => {
  const config = devPortfolio();
  delete config.sites[0].resources.local_port;
  const dir = mkdtempSync(join(tmpdir(), 'portfolio-dev-port-'));
  const input = join(dir, 'sites.yaml');
  writeFileSync(input, JSON.stringify(config, null, 2));
  const result = spawnSync(process.execPath, [cli, input, '--dev'], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /local_port is required/);
});

test('dev mode still rejects duplicate local_port', () => {
  const config = devPortfolio();
  config.sites[1].resources.local_port = config.sites[0].resources.local_port;
  const dir = mkdtempSync(join(tmpdir(), 'portfolio-dev-dup-'));
  const input = join(dir, 'sites.yaml');
  writeFileSync(input, JSON.stringify(config, null, 2));
  const result = spawnSync(process.execPath, [cli, input, '--dev'], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /duplicate local_port/);
});
