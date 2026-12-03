$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$driver = Join-Path $projectRoot '.maven-repository\org\postgresql\postgresql\42.7.8\postgresql-42.7.8.jar'
if (!(Test-Path -LiteralPath $driver)) {
    throw 'Run backend/start.ps1 first to download the PostgreSQL JDBC driver.'
}
Push-Location -LiteralPath $projectRoot
try {
    & java --class-path $driver (Join-Path $PSScriptRoot 'tools\IssueRecovery.java')
    $result = $LASTEXITCODE
} finally { Pop-Location }
exit $result
