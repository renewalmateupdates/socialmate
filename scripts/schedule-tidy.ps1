# Clears our own videos from storage by itself, once a day, three days after they went out.
# scripts/own-videos.mjs --tidy does the work and says what it checks first.
#
#   powershell -ExecutionPolicy Bypass -File scripts\schedule-tidy.ps1           turns it on, and runs it once
#   powershell -ExecutionPolicy Bypass -File scripts\schedule-tidy.ps1 -Check    says how it is going
#   powershell -ExecutionPolicy Bypass -File scripts\schedule-tidy.ps1 -Off      turns it off
param([string]$At = '05:30', [switch]$Check, [switch]$Off, [string]$Name = 'SocialMate video tidy')
$ErrorActionPreference = 'Stop'
$report = Join-Path $HOME 'SocialMate-backups\videos\last-tidy.txt'
$task = Get-ScheduledTask -TaskName $Name -ErrorAction SilentlyContinue

if ($Off -or $Check) {
  if (-not $task) { "The daily tidy isn't set up on this computer."; exit 1 }
  if ($Off) { Unregister-ScheduledTask -TaskName $Name -Confirm:$false; 'The daily tidy is off.'; exit }
  "Next one: $(($task | Get-ScheduledTaskInfo).NextRunTime)"
  if (Test-Path $report) { Get-Content $report -Encoding UTF8 } else { 'It has not run yet.' }
  exit
}

# conhost --headless: no window opens, so it never comes in front of anything.
$node = (Get-Command node).Source
$action = New-ScheduledTaskAction -Execute "$env:SystemRoot\System32\conhost.exe" -Argument "--headless `"$node`" `"$(Join-Path $PSScriptRoot 'own-videos.mjs')`" --tidy" -WorkingDirectory (Split-Path $PSScriptRoot)
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
Register-ScheduledTask -TaskName $Name -Action $action -Trigger (New-ScheduledTaskTrigger -Daily -At $At) -Settings $settings -Description 'Removes our own SocialMate videos from storage three days after they went out.' -Force | Out-Null

"Set for $At every day. Running it once now..."
$before = if (Test-Path $report) { (Get-Item $report).LastWriteTime } else { [datetime]::MinValue }
Start-ScheduledTask -TaskName $Name
$until = (Get-Date).AddMinutes(5)
do { Start-Sleep -Seconds 1 } while ((Get-ScheduledTask -TaskName $Name).State -eq 'Running' -and (Get-Date) -lt $until)
if ((Test-Path $report) -and (Get-Item $report).LastWriteTime -gt $before) { Get-Content $report -Encoding UTF8 } else { throw "It didn't run. Open Task Scheduler and look at '$Name'." }
