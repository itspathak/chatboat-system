param(
  [string]$MysqlExe = 'C:\xampp\mysql\bin\mysqld.exe',
  [string]$MysqlIni = 'C:\xampp\mysql\bin\my.ini'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $root 'backend'
$frontend = Join-Path $root 'frontend'

function Test-Port([int]$Port) {
  return [bool](Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq $Port })
}

Write-Host '== Chatbot SaaS local startup ==' -ForegroundColor Cyan

if (-not (Test-Port 3306)) {
  if (-not (Test-Path $MysqlExe)) { throw "MySQL executable not found: $MysqlExe" }
  Write-Host 'Starting MySQL/MariaDB...' -ForegroundColor Yellow
  Start-Process -FilePath $MysqlExe -ArgumentList "--defaults-file=$MysqlIni" -WindowStyle Hidden | Out-Null
  for ($i = 0; $i -lt 40; $i++) {
    if (Test-Port 3306) { break }
    Start-Sleep -Milliseconds 500
  }
}
if (-not (Test-Port 3306)) { throw 'MySQL did not start on port 3306' }
Write-Host 'MySQL ready on 3306' -ForegroundColor Green

$backendCmd = Join-Path $env:TEMP 'chatbot-saas-backend.cmd'
@"
@echo off
title Chatbot SaaS Backend - http://localhost:4000
cd /d "$backend"
npm run dev
echo.
echo Backend exited. Press any key to close.
pause
"@ | Set-Content -Path $backendCmd -Encoding ASCII

$frontendCmd = Join-Path $env:TEMP 'chatbot-saas-frontend.cmd'
@"
@echo off
title Chatbot SaaS Frontend - http://localhost:3000
cd /d "$frontend"
npm run dev
echo.
echo Frontend exited. Press any key to close.
pause
"@ | Set-Content -Path $frontendCmd -Encoding ASCII

if (-not (Test-Port 4000)) {
  Write-Host 'Opening backend on http://localhost:4000 ...' -ForegroundColor Yellow
  Start-Process -FilePath $backendCmd -WindowStyle Normal | Out-Null
}
if (-not (Test-Port 3000)) {
  # A stale .next manifest makes Next.js request chunks that no longer exist,
  # leaving protected pages stuck on "Checking your session…".
  $nextCache = Join-Path $frontend '.next'
  if (Test-Path $nextCache) {
    Write-Host 'Clearing stale frontend .next cache...' -ForegroundColor Yellow
    Remove-Item -Recurse -Force $nextCache -ErrorAction SilentlyContinue
  }
  Write-Host 'Opening frontend on http://localhost:3000 ...' -ForegroundColor Yellow
  Start-Process -FilePath $frontendCmd -WindowStyle Normal | Out-Null
}

foreach ($port in @(4000, 3000)) {
  for ($i = 0; $i -lt 60; $i++) {
    if (Test-Port $port) { break }
    Start-Sleep -Milliseconds 500
  }
  if (-not (Test-Port $port)) { throw "Service on port $port did not start" }
}

Write-Host 'Backend:  http://localhost:4000/health' -ForegroundColor Green
Write-Host 'Frontend: http://localhost:3000' -ForegroundColor Green
Write-Host 'Admin:    admin@chatbot-saas.local / Admin@12345' -ForegroundColor Green
Write-Host 'Note: new local registrations are auto-verified and get the free-access plan (no payment).' -ForegroundColor DarkYellow
