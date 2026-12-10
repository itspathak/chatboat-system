param([switch]$IncludeMysql)

$ErrorActionPreference = 'Stop'
$ports = @(3000, 4000)
if ($IncludeMysql) { $ports += 3306 }

foreach ($port in $ports) {
  $connections = Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq $port }
  foreach ($connection in $connections) {
    $processId = $connection.OwningProcess
    Write-Host "Stopping process $processId on port $port" -ForegroundColor Yellow
    Stop-Process -Id $processId -Force -ErrorAction SilentlyContinue
  }
}
