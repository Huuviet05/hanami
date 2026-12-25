<#
.SYNOPSIS
  Runner script for Hanami OPS-06 scheduled backups on Windows.
  Uses direct array invocation (& $NodeExe @Args) so spaces/quotes in paths are safe.
  Never prints secrets or env contents and propagates exact exit code to Task Scheduler.
#>
param(
  [Parameter(Mandatory = $true)][string]$RepoRoot,
  [Parameter(Mandatory = $true)][string]$EnvFile,
  [Parameter(Mandatory = $true)][string]$NodeExe,
  [string]$LogFile = "",
  [switch]$DryRun
)

$ErrorActionPreference = "Stop"

$ResolvedRepo = (Resolve-Path -LiteralPath $RepoRoot).Path
$ResolvedEnv = (Resolve-Path -LiteralPath $EnvFile).Path
$ResolvedNode = (Resolve-Path -LiteralPath $NodeExe).Path

if ($ResolvedEnv.StartsWith($ResolvedRepo, [System.StringComparison]::OrdinalIgnoreCase)) {
  throw "EnvFile must be stored OUTSIDE the repository."
}

$CliPath = Join-Path $ResolvedRepo "scripts\backup\cli.mjs"
if (-not (Test-Path -LiteralPath $CliPath -PathType Leaf)) {
  throw "Backup CLI not found."
}

if (-not $LogFile) {
  $LogFile = Join-Path (Split-Path -Parent $ResolvedEnv) "hanami-backup-task.log"
}

$NodeArgs = @("--env-file=$ResolvedEnv", $CliPath, "daily")

if ($DryRun) {
  $Payload = [ordered]@{
    ok = $true
    dry_run = $true
    repo_root = $ResolvedRepo
    command = $ResolvedNode
    args = $NodeArgs
    log_file = $LogFile
  }
  $Payload | ConvertTo-Json -Depth 3
  exit 0
}

$Stamp = (Get-Date).ToUniversalTime().ToString("o")
$ExitCode = 1
Push-Location -LiteralPath $ResolvedRepo
try {
  & $ResolvedNode @NodeArgs
  $ExitCode = $LASTEXITCODE
} catch {
  $ExitCode = 1
} finally {
  Pop-Location
  try {
    $Line = "$Stamp exit_code=$ExitCode"
    Add-Content -LiteralPath $LogFile -Value $Line -Encoding UTF8
  } catch {
    # Do not mask original exit code if log write fails
  }
}

exit $ExitCode
