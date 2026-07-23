[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidatePattern('^[A-Za-z0-9._@:-]+$')]
    [string]$RemoteHost,

    [Parameter(Mandatory)]
    [string]$IdentityFile
)

$ErrorActionPreference = 'Stop'
$repositoryRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$deployScript = Join-Path $repositoryRoot 'automation/deploy.ps1'

& $deployScript `
    -SiteId 'SITE-12' `
    -SourcePath $repositoryRoot `
    -RuntimeMode 'node_server' `
    -SiteRoot '/var/www/jasnguyquaventa-web' `
    -ReleaseRoot '/var/www/jasnguyquaventa-web/releases' `
    -CurrentPath '/var/www/jasnguyquaventa-web/current' `
    -SharedPath '/var/www/jasnguyquaventa-web/shared' `
    -RemoteHost $RemoteHost `
    -IdentityFile $IdentityFile `
    -ServerLockKey 'jasnguyquaventa-web' `
    -SystemdUnit 'jasnguyquaventa-web' `
    -HealthUrl 'http://127.0.0.1:3199/api/health' `
    -MigrationLockKey 'local-postgres'
