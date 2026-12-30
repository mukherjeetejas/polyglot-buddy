# Registers (or removes) the weekly content-quality run in Windows Task Scheduler (spec 08 §7).
#
#   powershell -File tools\content-quality\schedule.ps1            # register: Mondays 09:00
#   powershell -File tools\content-quality\schedule.ps1 -At 07:30 -Day Sunday
#   powershell -File tools\content-quality\schedule.ps1 -RunNow    # run once now, same as the task
#   powershell -File tools\content-quality\schedule.ps1 -Remove
#
# Needs: MongoDB running, `gh auth login` done once (for the PR), Claude Code logged in.
# Each run's output goes to tools\content-quality\.logs\<date>.log (gitignored).

param(
  [string]$At = '09:00',
  [ValidateSet('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday')][string]$Day = 'Monday',
  [switch]$Remove,
  [switch]$RunNow
)

$ErrorActionPreference = 'Stop'
$TaskName = 'Wortweg content-quality'
$Repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$Runner = Join-Path $PSScriptRoot 'run-weekly.ps1'

if ($Remove) {
  Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction SilentlyContinue
  Write-Host "Removed scheduled task '$TaskName'."
  return
}

if ($RunNow) {
  & powershell -NoProfile -ExecutionPolicy Bypass -File $Runner
  return
}

$action = New-ScheduledTaskAction -Execute 'powershell.exe' `
  -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$Runner`"" -WorkingDirectory $Repo
$trigger = New-ScheduledTaskTrigger -Weekly -DaysOfWeek $Day -At $At
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 1) -DontStopIfGoingOnBatteries
Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings `
  -Description 'Weekly Wortweg content-quality loop: analyze answers, fix suspect content, open a PR (docs/specs/08-content-quality.md).' -Force | Out-Null
Write-Host "Scheduled '$TaskName': every $Day at $At. Logs: tools\content-quality\.logs\"
