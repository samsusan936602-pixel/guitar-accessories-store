[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [string]$RepositoryPath,

    [Parameter(Mandatory)]
    [ValidatePattern('^[A-Za-z0-9][A-Za-z0-9._-]*$')]
    [string]$SiteId,

    [Parameter()]
    [string]$BaseRef = 'HEAD',

    [Parameter()]
    [string]$WorktreeRoot,

    [Parameter()]
    [switch]$Apply
)

$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path -LiteralPath $RepositoryPath).Path
if (-not $WorktreeRoot) {
    $WorktreeRoot = Join-Path (Split-Path -Parent $repo) ("{0}-worktrees" -f $SiteId.ToLowerInvariant())
}
$root = [System.IO.Path]::GetFullPath($WorktreeRoot)

function Invoke-Git([string[]]$Arguments) {
    $result = & git -C $repo @Arguments 2>&1
    if ($LASTEXITCODE -ne 0) { throw ($result -join [Environment]::NewLine) }
    return ($result -join [Environment]::NewLine).Trim()
}

if (-not (Get-Command git -ErrorAction SilentlyContinue)) { throw 'git is required.' }
if ((Invoke-Git @('rev-parse', '--is-inside-work-tree')) -ne 'true') {
    throw 'RepositoryPath is not a Git worktree.'
}

# Bootstrap Gate: worktrees are forbidden until a real, clean baseline commit exists.
$baseline = Invoke-Git @('rev-parse', '--verify', "$BaseRef^{commit}")
if (-not $baseline) { throw "No baseline commit exists for $BaseRef." }
$dirty = Invoke-Git @('status', '--porcelain', '--untracked-files=normal')
if ($dirty) { throw 'Baseline worktree is dirty. Commit or safely preserve changes before freezing the contract.' }

$existingBranches = Invoke-Git @('branch', '--format=%(refname:short)')
$plans = foreach ($role in @('backend', 'frontend', 'qa')) {
    $branch = ("site/{0}/{1}" -f $SiteId.ToLowerInvariant(), $role)
    $target = [System.IO.Path]::GetFullPath((Join-Path $root $role))
    if (-not $target.StartsWith($root + [System.IO.Path]::DirectorySeparatorChar, [System.StringComparison]::OrdinalIgnoreCase)) {
        throw "Unsafe worktree target: $target"
    }
    if (Test-Path -LiteralPath $target) { throw "Worktree target already exists: $target" }
    if (($existingBranches -split "`r?`n") -contains $branch) { throw "Branch already exists: $branch" }
    [pscustomobject]@{ role = $role; branch = $branch; path = $target; baseline = $baseline }
}

if (-not $Apply) {
    Write-Host 'DRY-RUN: no branches or worktrees were created. Re-run with -Apply after reviewing:'
    $plans | Format-Table -AutoSize
    return
}

New-Item -ItemType Directory -Force -Path $root | Out-Null
$created = [System.Collections.Generic.List[object]]::new()
try {
    foreach ($plan in $plans) {
        & git -C $repo worktree add -b $plan.branch $plan.path $baseline
        if ($LASTEXITCODE -ne 0) { throw "git worktree add failed for $($plan.role)" }
        $created.Add($plan)
    }
} catch {
    Write-Error "Creation stopped. Existing successful worktrees were preserved for manual inspection: $($_.Exception.Message)"
    throw
}

$created | ConvertTo-Json -Depth 3
