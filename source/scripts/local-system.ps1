[CmdletBinding()]
param(
  [switch]$Open,
  [switch]$Stop,
  [switch]$Update,
  [switch]$NoBrowser,
  [ValidateRange(1, 30)][int]$HealthTimeoutSeconds = 30
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$KnowledgeRoot = Split-Path -Parent $PSScriptRoot
$ConfigPath = Join-Path $KnowledgeRoot 'config\local-system.json'
$RuntimeRoot = Join-Path $KnowledgeRoot 'runtime'
$StatePath = Join-Path $RuntimeRoot 'local-system-pids.json'
$Config = Get-Content -LiteralPath $ConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json
$NodePath = (Get-Command node -ErrorAction Stop).Source

function Write-SystemMessage([string]$Message) {
  Write-Host "[LOCAL-SYSTEM] $Message"
}

function Test-ServiceHealth($Service) {
  try {
    $result = Invoke-RestMethod -Uri $Service.healthUrl -Method Get -TimeoutSec 2
    return $result.status -eq 'ok' -and $result.service -eq $Service.service -and $result.mode -eq 'local'
  } catch {
    return $false
  }
}

function Test-PortListening([int]$Port) {
  return $null -ne (Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue | Select-Object -First 1)
}

function Test-ValidKnowledgeOutput {
  $indexPath = Join-Path $KnowledgeRoot 'dist-local\index.html'
  $searchPath = Join-Path $KnowledgeRoot 'dist-local\assets\search-index.json'
  $reportPath = Join-Path $KnowledgeRoot 'dist-local\assets\local-build-report.json'
  if (-not (Test-Path -LiteralPath $indexPath) -or -not (Test-Path -LiteralPath $searchPath) -or -not (Test-Path -LiteralPath $reportPath)) { return $false }
  try {
    $search = Get-Content -LiteralPath $searchPath -Raw -Encoding UTF8 | ConvertFrom-Json
    $report = Get-Content -LiteralPath $reportPath -Raw -Encoding UTF8 | ConvertFrom-Json
    return $report.documents -gt 0 -and $search.Count -eq $report.documents
  } catch {
    return $false
  }
}

function Invoke-KnowledgeUpdate {
  New-Item -ItemType Directory -Path $RuntimeRoot -Force | Out-Null
  $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
  $logPath = Join-Path $RuntimeRoot "update-$stamp.log"
  Write-SystemMessage "Safe knowledge update started. Log: $logPath"
  Push-Location $KnowledgeRoot
  try {
    $savedErrorAction = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    $buildOutput = & $NodePath 'scripts\build.mjs' 2>&1
    $buildExit = $LASTEXITCODE
    $ErrorActionPreference = $savedErrorAction
    $buildOutput | Tee-Object -FilePath $logPath
    if ($buildExit -ne 0) { throw "Knowledge update failed with exit code $buildExit. The previous successful site was preserved. See: $logPath" }
  } finally {
    $ErrorActionPreference = 'Stop'
    Pop-Location
  }
  Write-SystemMessage 'Knowledge update completed.'
}

function Get-OwnedState {
  if (-not (Test-Path -LiteralPath $StatePath)) { return @() }
  try { return @((Get-Content -LiteralPath $StatePath -Raw -Encoding UTF8 | ConvertFrom-Json).services) } catch { return @() }
}

function Save-OwnedState($Services) {
  New-Item -ItemType Directory -Path $RuntimeRoot -Force | Out-Null
  @{ updatedAt = (Get-Date).ToUniversalTime().ToString('o'); services = @($Services) } |
    ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $StatePath -Encoding UTF8
}

function Test-OwnedProcess($Entry) {
  try {
    $process = Get-CimInstance Win32_Process -Filter "ProcessId = $($Entry.pid)" -ErrorAction Stop
    return $null -ne $process -and $process.Name -match '^node(?:\.exe)?$' -and $process.CommandLine -like "*$($Entry.identity)*" -and $process.CommandLine -like "*$($Entry.script)*"
  } catch {
    return $false
  }
}

function Stop-OwnedProcess($Entry) {
  if (Test-OwnedProcess $Entry) {
    Stop-Process -Id $Entry.pid -ErrorAction Stop
    Write-SystemMessage "Stopped owned process $($Entry.name), PID $($Entry.pid)."
    return $true
  }
  Write-SystemMessage "Skipped PID $($Entry.pid): identity mismatch or process already exited."
  return $false
}

function New-ServiceDefinition([string]$Name) {
  if ($Name -eq 'knowledge') {
    return [pscustomobject]@{
      name = 'knowledge'
      port = [int]$Config.knowledge.port
      url = $Config.knowledge.url
      healthUrl = $Config.knowledge.healthUrl
      service = $Config.knowledge.service
      identity = $Config.knowledge.identity
      root = $KnowledgeRoot
      script = 'serve.mjs'
      arguments = @('scripts\serve.mjs', '--target', 'local', '--port', "$($Config.knowledge.port)", '--identity', $Config.knowledge.identity)
    }
  }
  return [pscustomobject]@{
    name = 'workbench'
    port = [int]$Config.workbench.port
    url = $Config.workbench.url
    healthUrl = $Config.workbench.healthUrl
    service = $Config.workbench.service
    identity = $Config.workbench.identity
    root = $Config.workbench.root
    script = 'server.js'
    arguments = @('server.js', '--port', "$($Config.workbench.port)", '--identity', $Config.workbench.identity)
  }
}

function Start-LocalService($Service) {
  if (Test-ServiceHealth $Service) {
    Write-SystemMessage "$($Service.name) is healthy; reusing it."
    return $null
  }
  if (Test-PortListening $Service.port) {
    throw "Port $($Service.port) conflict: a listener exists but its service identity is not $($Service.service). It was not stopped."
  }
  New-Item -ItemType Directory -Path $RuntimeRoot -Force | Out-Null
  $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
  $stdout = Join-Path $RuntimeRoot "$($Service.port)-$stamp.out.log"
  $stderr = Join-Path $RuntimeRoot "$($Service.port)-$stamp.err.log"
  $process = Start-Process -FilePath $NodePath -ArgumentList $Service.arguments -WorkingDirectory $Service.root -RedirectStandardOutput $stdout -RedirectStandardError $stderr -WindowStyle Hidden -PassThru
  return [pscustomobject]@{ name = $Service.name; pid = $process.Id; identity = $Service.identity; script = $Service.script; port = $Service.port; startedAt = (Get-Date).ToUniversalTime().ToString('o'); stdout = $stdout; stderr = $stderr }
}

function Wait-AllHealthy($Services) {
  $deadline = (Get-Date).AddSeconds($HealthTimeoutSeconds)
  do {
    $failed = @($Services | Where-Object { -not (Test-ServiceHealth $_) })
    if ($failed.Count -eq 0) { return }
    Start-Sleep -Milliseconds 250
  } while ((Get-Date) -lt $deadline)
  throw "Health check timed out after $HealthTimeoutSeconds seconds: $($failed.name -join ', '). See runtime logs."
}

function Invoke-Open {
  if (-not (Test-ValidKnowledgeOutput)) {
    Write-SystemMessage 'No valid dist-local was found; running one safe build.'
    Invoke-KnowledgeUpdate
  } else {
    Write-SystemMessage 'Using the latest successful dist-local without a full build.'
  }
  $services = @((New-ServiceDefinition 'knowledge'), (New-ServiceDefinition 'workbench'))
  $owned = [System.Collections.Generic.List[object]]::new()
  foreach ($entry in (Get-OwnedState)) { if (Test-OwnedProcess $entry) { $owned.Add($entry) } }
  $started = [System.Collections.Generic.List[object]]::new()
  try {
    foreach ($service in $services) {
      $entry = Start-LocalService $service
      if ($null -ne $entry) { $started.Add($entry); $owned.Add($entry) }
    }
    Save-OwnedState $owned
    Wait-AllHealthy $services
  } catch {
    foreach ($entry in $started) { Stop-OwnedProcess $entry | Out-Null }
    Save-OwnedState @($owned | Where-Object { Test-OwnedProcess $_ })
    throw
  }
  Write-SystemMessage 'Both service identities passed: knowledge 4173 and workbench 4174.'
  if (-not $NoBrowser) {
    foreach ($service in $services) { Start-Process $service.url | Out-Null }
  }
}

function Invoke-Stop {
  $state = @(Get-OwnedState)
  if ($state.Count -eq 0) { Write-SystemMessage 'No recorded owned process exists.'; return }
  foreach ($entry in $state) { Stop-OwnedProcess $entry | Out-Null }
  Save-OwnedState @($state | Where-Object { Test-OwnedProcess $_ })
}

try {
  $selected = @($Open.IsPresent, $Stop.IsPresent, $Update.IsPresent | Where-Object { $_ -eq $true }).Count
  if ($selected -ne 1) { throw 'Specify exactly one action: -Open, -Stop, or -Update.' }
  if ($Open) { Invoke-Open }
  elseif ($Stop) { Invoke-Stop }
  else { Invoke-KnowledgeUpdate }
} catch {
  Write-Error $_.Exception.Message
  exit 1
}
