# Makes a backup by itself every day this computer is on, with a second encrypted copy
# somewhere else. docs/BACKUPS.md explains it. Run it again after changing anything.
#
#   powershell -ExecutionPolicy Bypass -File scripts\schedule-backup.ps1           turns it on, and runs it once
#   powershell -ExecutionPolicy Bypass -File scripts\schedule-backup.ps1 -Check    says how it is going
#   powershell -ExecutionPolicy Bypass -File scripts\schedule-backup.ps1 -Off      turns it off; the backups stay
#
#   -CopyTo "E:\Backups"   the second copy goes there, not to OneDrive
#   -At 21:00              another time of day
param([string]$CopyTo, [string]$At = '12:30', [switch]$Check, [switch]$Off,
  [string]$Project = (Split-Path $PSScriptRoot), [string]$Folder = (Join-Path $HOME 'SocialMate-backups'), [string]$Name = 'SocialMate backup')
$ErrorActionPreference = 'Stop'
$report = Join-Path $Folder 'last-run.txt'
$task = Get-ScheduledTask -TaskName $Name -ErrorAction SilentlyContinue

if ($Off -or $Check) {
  if (-not $task) { "The daily backup isn't set up on this computer."; exit 1 }
  if ($Off) { Unregister-ScheduledTask -TaskName $Name -Confirm:$false; "The daily backup is off. The ones already made are still in $Folder."; exit }
  "Next one: $(($task | Get-ScheduledTaskInfo).NextRunTime)"
  "How the last one went:"
  if (Test-Path $report) { Get-Content $report -Encoding UTF8 } else { 'It has not run yet.' }
  exit
}

$node = (Get-Command node).Source
if (-not $CopyTo) {
  if (-not $env:OneDrive) { throw 'OneDrive is not set up here. Say where the second copy goes with -CopyTo "E:\Backups".' }
  $CopyTo = Join-Path $env:OneDrive 'SocialMate-backups'
  if (-not (Get-Process OneDrive -ErrorAction SilentlyContinue)) { Write-Warning 'OneDrive is not running, so the second copy stays on this computer. Open OneDrive from the Start menu and leave it on.' }
}

# A copy outside the project: the checkout changes from day to day, and this must not.
$script = Join-Path $Folder 'daily\backup-database.mjs'
New-Item -ItemType Directory -Force (Split-Path $script) | Out-Null
Copy-Item (Join-Path $PSScriptRoot 'backup-database.mjs') $script -Force

# conhost --headless: no window opens. StartWhenAvailable: if the computer was off or asleep, it runs once it is back.
$action = New-ScheduledTaskAction -Execute "$env:SystemRoot\System32\conhost.exe" -Argument "--headless `"$node`" `"$script`" --project `"$Project`" --copy-to `"$CopyTo`""
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
Register-ScheduledTask -TaskName $Name -Action $action -Trigger (New-ScheduledTaskTrigger -Daily -At $At) -Settings $settings -Description 'Backs up the SocialMate database. docs/BACKUPS.md in the project.' -Force | Out-Null

"Set for $At every day. Running it once now..."
$before = if (Test-Path $report) { (Get-Item $report).LastWriteTime } else { [datetime]::MinValue }
Start-ScheduledTask -TaskName $Name
$until = (Get-Date).AddMinutes(5)
do { Start-Sleep -Seconds 1 } while ((Get-ScheduledTask -TaskName $Name).State -eq 'Running' -and (Get-Date) -lt $until)
if ((Test-Path $report) -and (Get-Item $report).LastWriteTime -gt $before) { Get-Content $report -Encoding UTF8 } else { throw "It didn't run. Open Task Scheduler and look at '$Name'." }
