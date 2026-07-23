# JASNGUY QUAVENTA deployment dry-run

This directory contains reviewed, site-specific deployment assets. It contains
no credentials. Production mutation remains blocked until the operator presents
the dry-run manifest and receives explicit Apply approval.

## Frozen deployment topology

- Site ID: `SITE-12`
- Runtime: `node_server`
- Public FQDN: `jasnguyquaventa.com`
- Local application endpoint: `127.0.0.1:3199`
- Origin health endpoint: `http://127.0.0.1:3199/api/health`
- Public health endpoint: `https://jasnguyquaventa.com/api/health`
- Site root: `/var/www/jasnguyquaventa-web`
- Releases: `/var/www/jasnguyquaventa-web/releases`
- Current symlink: `/var/www/jasnguyquaventa-web/current`
- Shared state: `/var/www/jasnguyquaventa-web/shared`
- Environment file: `/var/www/jasnguyquaventa-web/shared/site.env`
- Application user/group: `jasnguyquaventa`
- systemd unit: `jasnguyquaventa-web`

The first release uses the origin health endpoint so deployment is not coupled
to DNS or TLS propagation. Public verification is a separate gate after
Cloudflare and TLS are ready.

## Dry-run

Run `Invoke-DeploymentDryRun.ps1` with an SSH target and private-key path.
The script passes no `-Apply` switch and therefore creates no archive, opens no
remote connection, and changes no server state.

## Apply blockers

- The release candidate must be committed and the worktree clean.
- The contract tuple must record a concrete commit instead of `pending`.
- A production-safe initial PostgreSQL migration is required; the repository
  currently has no `prisma/migrations` directory.
- The EC2 security group must allow inbound TCP 80 and 443.
- The server must be bootstrapped with Node.js 20.19 or newer, npm, Nginx, and
  PostgreSQL client/server tooling.
- The host has about 1 GB of RAM. Add reviewed swap or build outside the host
  before attempting `npm ci` plus `next build`.
- The SSH private key must have restrictive local ACLs before OpenSSH can use it.
- Secrets are injected only into `shared/site.env`; never store them here.

## Rollback

Every release is placed in a timestamped directory. On a failed health check,
the deploy script restores the previous `current` symlink and restarts only
`jasnguyquaventa-web`. Manual rollback uses `automation/rollback.sh` and targets
only this site's release root and systemd unit.
