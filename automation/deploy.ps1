[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidatePattern('^[A-Za-z0-9][A-Za-z0-9._-]*$')]
    [string]$SiteId,

    [Parameter(Mandatory)]
    [string]$SourcePath,

    [Parameter(Mandatory)]
    [ValidateSet('static_export', 'node_server')]
    [string]$RuntimeMode,

    [Parameter(Mandatory)]
    [string]$SiteRoot,

    [Parameter(Mandatory)]
    [string]$ReleaseRoot,

    [Parameter(Mandatory)]
    [string]$CurrentPath,

    [Parameter(Mandatory)]
    [string]$SharedPath,

    [Parameter(Mandatory)]
    [string]$RemoteHost,

    [Parameter()]
    [string]$IdentityFile = '',

    [Parameter(Mandatory)]
    [ValidatePattern('^[A-Za-z0-9._-]+$')]
    [string]$ServerLockKey,

    [Parameter()]
    [ValidatePattern('^[A-Za-z0-9._@-]*$')]
    [string]$SystemdUnit = '',

    [Parameter(Mandatory)]
    [string]$HealthUrl,

    [Parameter()]
    [ValidatePattern('^[A-Za-z0-9._-]*$')]
    [string]$MigrationLockKey = '',

    [Parameter()]
    [switch]$Apply
)

$ErrorActionPreference = 'Stop'
$source = (Resolve-Path -LiteralPath $SourcePath).Path
if (-not (Test-Path -LiteralPath (Join-Path $source 'package.json') -PathType Leaf)) {
    throw 'SourcePath must contain package.json.'
}
if ($RuntimeMode -eq 'node_server' -and -not $SystemdUnit) {
    throw 'SystemdUnit is required for node_server.'
}
foreach ($pathValue in @($SiteRoot, $ReleaseRoot, $CurrentPath, $SharedPath)) {
    if ($pathValue -notmatch '^/var/www/[A-Za-z0-9._/-]+$') {
        throw 'SiteRoot, ReleaseRoot, CurrentPath and SharedPath must be absolute paths below /var/www.'
    }
}
$normalizedSiteRoot = $SiteRoot.TrimEnd('/')
foreach ($childPath in @($ReleaseRoot, $CurrentPath, $SharedPath)) {
    if (-not $childPath.StartsWith($normalizedSiteRoot + '/', [System.StringComparison]::Ordinal)) {
        throw "$childPath is outside SiteRoot $normalizedSiteRoot"
    }
}
if ($RemoteHost -notmatch '^[A-Za-z0-9._@:-]+$') {
    throw 'RemoteHost contains unsupported characters.'
}
$resolvedIdentityFile = ''
if ($IdentityFile) {
    if (-not (Test-Path -LiteralPath $IdentityFile -PathType Leaf)) {
        throw 'IdentityFile must be an existing file.'
    }
    $resolvedIdentityFile = (Resolve-Path -LiteralPath $IdentityFile).Path
}
if ($HealthUrl -notmatch '^https?://[A-Za-z0-9._:/%-]+$') {
    throw 'HealthUrl must be a simple http(s) URL without query parameters.'
}

$releaseId = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ')
$archive = Join-Path ([System.IO.Path]::GetTempPath()) ("{0}-{1}.tar.gz" -f $SiteId, $releaseId)
$remoteArchive = "/tmp/$SiteId-$releaseId.tar.gz"
$remoteScript = "/tmp/$SiteId-remote-deploy.sh"

$arguments = @(
    '--site-id', $SiteId,
    '--archive', $remoteArchive,
    '--site-root', $SiteRoot,
    '--release-root', $ReleaseRoot,
    '--current-path', $CurrentPath,
    '--shared-path', $SharedPath,
    '--runtime-mode', $RuntimeMode,
    '--server-lock-key', $ServerLockKey,
    '--release-id', $releaseId,
    '--health-url', $HealthUrl
)
if ($SystemdUnit) { $arguments += @('--systemd-unit', $SystemdUnit) }
if ($MigrationLockKey) { $arguments += @('--migration-lock-key', $MigrationLockKey) }

if (-not $Apply) {
    Write-Host 'DRY-RUN: no archive was created and no remote connection was made.'
    [pscustomobject]@{
        site_id = $SiteId
        runtime_mode = $RuntimeMode
        source = $source
        remote_host = $RemoteHost
        identity_file = if ($resolvedIdentityFile) { 'provided' } else { 'ssh-default' }
        site_root = $SiteRoot
        release_root = $ReleaseRoot
        current_path = $CurrentPath
        shared_path = $SharedPath
        release_id = $releaseId
        excluded = @('.git', 'node_modules', '.next', 'out', '.env*', '.agent-runtime', '.playwright-cli', 'coverage', 'test-results', 'playwright-report', 'output', 'data/raw', 'docs', 'reports', 'test')
    } | ConvertTo-Json -Depth 3
    return
}

foreach ($tool in @('tar', 'scp', 'ssh')) {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { throw "$tool is required." }
}
$transportArguments = @()
if ($resolvedIdentityFile) {
    $transportArguments += @('-i', $resolvedIdentityFile)
}

try {
    & tar -czf $archive -C $source `
        --exclude=.git --exclude=node_modules --exclude=.next --exclude=out `
        --exclude=.env --exclude=.env.* --exclude=.agent-runtime `
        --exclude=.playwright-cli --exclude=coverage --exclude=test-results `
        --exclude=playwright-report --exclude=output --exclude=data/raw `
        --exclude=docs --exclude=reports --exclude=test .
    if ($LASTEXITCODE -ne 0) { throw 'Source archive creation failed.' }

    & scp @transportArguments -- $archive "${RemoteHost}:$remoteArchive"
    if ($LASTEXITCODE -ne 0) { throw 'Archive upload failed.' }
    & scp @transportArguments -- (Join-Path $PSScriptRoot 'remote-deploy.sh') "${RemoteHost}:$remoteScript"
    if ($LASTEXITCODE -ne 0) { throw 'Deployment script upload failed.' }

    # All interpolated tokens were restricted above to shell-safe, whitespace-free forms.
    $remoteCommand = "chmod 700 $remoteScript && sudo $remoteScript " + ($arguments -join ' ') + ' --apply'
    & ssh @transportArguments -- $RemoteHost $remoteCommand
    if ($LASTEXITCODE -ne 0) { throw 'Remote deployment failed; inspect the site-local release and rollback evidence.' }
} finally {
    Remove-Item -LiteralPath $archive -Force -ErrorAction SilentlyContinue
}
