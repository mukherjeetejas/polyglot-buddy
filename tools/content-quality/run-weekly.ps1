# One unattended content-quality run: Claude Code headless with a narrow tool allowlist.
# Called by the scheduled task (schedule.ps1). Safe to run by hand.

$ErrorActionPreference = 'Continue'
$Repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$Logs = Join-Path $PSScriptRoot '.logs'
New-Item -ItemType Directory -Force $Logs | Out-Null
$Log = Join-Path $Logs ("{0}.log" -f (Get-Date -Format 'yyyy-MM-dd'))
Set-Location $Repo

# gh may be installed but not on PATH for the task's session.
$ghDir = 'C:\Program Files\GitHub CLI'
if ((Test-Path $ghDir) -and ($env:Path -notlike "*$ghDir*")) { $env:Path = "$env:Path;$ghDir" }

# Only what the loop needs: read/edit files, node/npm, git, gh, and the content-agent subagent.
$allowed = @(
  'Read', 'Edit', 'Write', 'Glob', 'Grep', 'Agent',
  'Bash(node:*)', 'Bash(npm:*)', 'Bash(git status:*)', 'Bash(git switch:*)', 'Bash(git pull:*)',
  'Bash(git add:*)', 'Bash(git commit:*)', 'Bash(git push:*)', 'Bash(git diff:*)', 'Bash(git branch:*)',
  'Bash(git rev-parse:*)', 'Bash(git remote:*)', 'Bash(gh pr create:*)', 'Bash(gh auth status:*)'
) -join ','

"=== content-quality run $(Get-Date -Format s) ===" | Out-File $Log -Append -Encoding utf8
& claude -p '/content-quality' --allowedTools $allowed 2>&1 | Out-File $Log -Append -Encoding utf8
"=== exit $LASTEXITCODE ===" | Out-File $Log -Append -Encoding utf8
