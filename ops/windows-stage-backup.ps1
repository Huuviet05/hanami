<#
.SYNOPSIS
  Copy a reviewed release into a new private directory before scheduling it.
  This never copies web credentials, git metadata, test results or node_modules.
#>
param(
  [Parameter(Mandatory = $true)][string]$Destination
)
$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..")).Path
if (-not [IO.Path]::IsPathRooted($Destination) -or (Test-Path -LiteralPath $Destination)) {
  throw "Choose an absolute path to a NEW directory."
}
$Parent = (Resolve-Path -LiteralPath (Split-Path -Parent $Destination)).Path
if ($Parent.StartsWith($RepoRoot, [StringComparison]::OrdinalIgnoreCase)) {
  throw "The runtime must be outside the repository."
}
$Acl = Get-Acl -LiteralPath $Parent
$Current = [Security.Principal.WindowsIdentity]::GetCurrent().User
if (-not $Acl.AreAccessRulesProtected -or $Acl.Access.Count -ne 1 -or
    $Acl.Access[0].IdentityReference.Translate([Security.Principal.SecurityIdentifier]) -ne $Current) {
  throw "The parent must be a private folder accessible only to the current user."
}
$Source = @("ops\windows-register-backup-task.ps1", "ops\windows-run-backup.ps1", "scripts\backup-verify.mjs")
foreach ($File in Get-ChildItem -LiteralPath (Join-Path $RepoRoot "scripts\backup") -File -Filter "*.mjs") {
  $Source += "scripts\backup\" + $File.Name
}
foreach ($File in Get-ChildItem -LiteralPath (Join-Path $RepoRoot "supabase\migrations") -File -Filter "*.sql") {
  $Source += "supabase\migrations\" + $File.Name
}
New-Item -ItemType Directory -Path $Destination -ErrorAction Stop | Out-Null
foreach ($Path in $Source) {
  $From = Join-Path $RepoRoot $Path
  $To = Join-Path $Destination $Path
  [IO.Directory]::CreateDirectory((Split-Path -Parent $To)) | Out-Null
  Copy-Item -LiteralPath $From -Destination $To
  if ((Get-FileHash -LiteralPath $From).Hash -ne (Get-FileHash -LiteralPath $To).Hash) {
    throw "Runtime copy verification failed."
  }
}
Write-Host "Verified $($Source.Count) runtime files."
