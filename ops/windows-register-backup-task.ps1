<#
.SYNOPSIS
  Dang ky tac vu Windows Task Scheduler cho sao luu Hanami hang ngay (OPS-06).
  Mac dinh chi chay che do xem truoc (dry-run). Phai truyen -Apply va -EnvFile hop le de dang ky that.
  KHONG luu mat khau hay khoa bi mat trong Task Scheduler XML.
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\ops\windows-register-backup-task.ps1 -EnvFile C:\HanamiSecrets\backup.env
  powershell -ExecutionPolicy Bypass -File .\ops\windows-register-backup-task.ps1 -EnvFile C:\HanamiSecrets\backup.env -Apply -At "03:00"
#>
param(
  [string]$EnvFile = "",
  [string]$TaskName = "HanamiDailyBackup",
  [string]$At = "03:00",
  [switch]$Apply
)

$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path

if (-not $EnvFile) {
  Write-Host "[DRY-RUN] Chua truyen -EnvFile."
  Write-Host "Huong dan:"
  Write-Host "  1. Sao chep ops\backup.env.example ra NGOAI repo, vi du C:\HanamiSecrets\backup.env"
  Write-Host "  2. Dien cau hinh that va khoa NTFS chi cho tai khoan hien tai doc"
  Write-Host "  3. Chay thu: powershell -ExecutionPolicy Bypass -File ops\windows-register-backup-task.ps1 -EnvFile C:\HanamiSecrets\backup.env"
  Write-Host "  4. Khi preflight PASS, them -Apply de dang ky lich $At moi ngay."
  exit 0
}

$ResolvedEnv = (Resolve-Path $EnvFile).Path
if ($ResolvedEnv.StartsWith($RepoRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
  throw "Tep EnvFile phai nam NGOAI thu muc du an."
}
if ($At -notmatch "^([01]\d|2[0-3]):[0-5]\d$") {
  throw "Gio chay -At phai co dang HH:mm (vi du 03:00)."
}

# Parse KEY=VALUE lines into current process only (never echo values).
$LoadedKeys = @()
foreach ($Line in Get-Content $ResolvedEnv -Encoding UTF8) {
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
Push-Location $RepoRoot
try {
  node scripts/backup/preflight.mjs --mode=backup
  if ($LASTEXITCODE -ne 0) {
    throw "Preflight backup chua dat. Hay sua cac muc fail truoc khi dang ky lich."
  }
} finally {
  Pop-Location
}

$WrapperDir = Split-Path -Parent $ResolvedEnv
$RunnerCmd = "node --env-file=`"$ResolvedEnv`" `"$RepoRoot\scripts\backup\cli.mjs`" daily"
if (-not $Apply) {
  Write-Host "[DRY-RUN] Lenh se chay hang ngay luc $At:"
  Write-Host "  TaskName : $TaskName"
  Write-Host "  WorkDir  : $RepoRoot"
  Write-Host "  Command  : $RunnerCmd"
  Write-Host "  (Them tham so -Apply de tao tac vu Windows Task Scheduler.)"
  exit 0
}

$Action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -WindowStyle Hidden -Command `"Set-Location '$RepoRoot'; $RunnerCmd`"" -WorkingDirectory $RepoRoot
$Trigger = New-ScheduledTaskTrigger -Daily -At $At
$Settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 1) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName $TaskName -Action $Action -Trigger $Trigger -Settings $Settings -Description "Hanami OPS-06 daily encrypted backup (secrets stored outside repo at $WrapperDir)" -Force | Out-Null
Write-Host "Da dang ky thanh cong tac vu '$TaskName' chay luc $At moi ngay."
