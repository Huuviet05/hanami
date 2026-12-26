<#
.SYNOPSIS
  Registers Windows Task Scheduler job for Hanami daily encrypted backup (OPS-06).
  Defaults to dry-run. Never embeds secrets in XML or command-line arguments.
  Refuses to overwrite an existing task unless -Force is passed.
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\ops\windows-register-backup-task.ps1 -EnvFile "C:\Hanami Secrets\backup.env"
  powershell -ExecutionPolicy Bypass -File .\ops\windows-register-backup-task.ps1 -EnvFile "C:\Hanami Secrets\backup.env" -Apply -At "03:00"
#>
param(
  [string]$EnvFile = "",
  [string]$TaskName = "HanamiDailyBackup",
  [string]$At = "03:00",
  [string]$NodePath = "",
  [switch]$Force,
  [switch]$SkipPreflight,
  [switch]$Apply
)

$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..")).Path
$RunnerScript = Join-Path $PSScriptRoot "windows-run-backup.ps1"

if ($SkipPreflight -and $Apply) {
  throw "SkipPreflight is only allowed in dry-run mode."
}

if (-not $EnvFile) {
  Write-Host "[DRY-RUN] Chua truyen -EnvFile."
  Write-Host "Huong dan:"
  Write-Host "  1. Sao chep ops\backup.env.example ra NGOAI repo, vi du C:\HanamiSecrets\backup.env"
  Write-Host "  2. Dien cau hinh that va khoa NTFS chi cho tai khoan hien tai doc"
  Write-Host "  3. Chay thu: powershell -ExecutionPolicy Bypass -File ops\windows-register-backup-task.ps1 -EnvFile C:\HanamiSecrets\backup.env"
  Write-Host "  4. Khi preflight PASS, them -Apply de dang ky lich $At moi ngay."
  exit 0
}

$ResolvedEnv = (Resolve-Path -LiteralPath $EnvFile).Path
if ($ResolvedEnv.StartsWith($RepoRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
  throw "Tep EnvFile phai nam NGOAI thu muc du an."
}
if ($At -notmatch "^([01]\d|2[0-3]):[0-5]\d$") {
  throw "Gio chay -At phai co dang HH:mm (vi du 03:00)."
}

$NodeExe = if ($NodePath) {
  (Resolve-Path -LiteralPath $NodePath).Path
} else {
  (Get-Command node -ErrorAction Stop).Source
}

function Quote-WinArg([string]$Value) {
  return '"' + $Value.Replace('"', '\"') + '"'
}

$ActionArgs = @(
  "-NoProfile",
  "-NonInteractive",
  "-WindowStyle", "Hidden",
  "-ExecutionPolicy", "Bypass",
  "-File", (Quote-WinArg $RunnerScript),
  "-RepoRoot", (Quote-WinArg $RepoRoot),
  "-EnvFile", (Quote-WinArg $ResolvedEnv),
  "-NodeExe", (Quote-WinArg $NodeExe)
) -join " "

if (-not $SkipPreflight) {
  # Parse KEY=VALUE lines into current process only (never echo values).
  $LoadedKeys = @()
  foreach ($Line in Get-Content -LiteralPath $ResolvedEnv -Encoding UTF8) {
    $Trim = $Line.Trim()
    if (-not $Trim -or $Trim.StartsWith("#")) { continue }
    $Idx = $Trim.IndexOf("=")
    if ($Idx -lt 1) { continue }
    $Key = $Trim.Substring(0, $Idx).Trim()
    $Val = $Trim.Substring($Idx + 1).Trim()
    if ($Key -match "^[A-Z0-9_]+$") {
      [Environment]::SetEnvironmentVariable($Key, $Val, "Process")
      $LoadedKeys += $Key
    }
  }
  Write-Host "Da nap $($LoadedKeys.Count) bien moi truong tu tep ngoai repo (khong in gia tri)."
  Push-Location -LiteralPath $RepoRoot
  try {
    & $NodeExe (Join-Path $RepoRoot "scripts\backup\preflight.mjs") "--mode=backup"
    if ($LASTEXITCODE -ne 0) {
      throw "Preflight backup chua dat. Hay sua cac muc fail truoc khi dang ky lich."
    }
  } finally {
    Pop-Location
  }
}

if (-not $Apply) {
  $Summary = [ordered]@{
    ok = $true
    dry_run = $true
    task_name = $TaskName
    schedule = "Daily at $At"
    working_directory = $RepoRoot
    executable = "powershell.exe"
    arguments = $ActionArgs
    note = "Pass -Apply after preflight PASS to register the real scheduled task."
  }
  $Summary | ConvertTo-Json -Depth 3
  exit 0
}

$Existing = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
if ($Existing -and -not $Force) {
  throw "Tac vu '$TaskName' da ton tai. Dung -Force neu ban chac chan muon ghi de lich hien tai."
}

$ShellExe = Join-Path $env:SystemRoot "System32\WindowsPowerShell\v1.0\powershell.exe"
$Action = New-ScheduledTaskAction -Execute $ShellExe -Argument $ActionArgs -WorkingDirectory $RepoRoot
$Trigger = New-ScheduledTaskTrigger -Daily -At $At
$Settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 1) `
  -MultipleInstances IgnoreNew -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 15) `
  -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
$Principal = New-ScheduledTaskPrincipal -UserId ([Security.Principal.WindowsIdentity]::GetCurrent().Name) `
  -LogonType Interactive -RunLevel Limited
$TaskParams = @{
  Principal = $Principal
  TaskName = $TaskName
  Action = $Action
  Trigger = $Trigger
  Settings = $Settings
  Description = "Hanami OPS-06 daily encrypted backup (secrets stored outside repo)"
}
if ($Force) { $TaskParams.Force = $true }
Register-ScheduledTask @TaskParams | Out-Null
Write-Host "Da dang ky thanh cong tac vu '$TaskName' chay luc $At moi ngay."
