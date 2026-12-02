param([switch]$CheckConfig)

$ErrorActionPreference = 'Stop'
$envPath = Join-Path $PSScriptRoot '.env.local'
if (!(Test-Path -LiteralPath $envPath)) {
    throw 'Copy backend/.env.example to backend/.env.local and fill in the Supabase connection details first.'
}

# Read literal KEY=value pairs without executing file contents.
foreach ($line in Get-Content -LiteralPath $envPath -Encoding UTF8) {
    $value = $line.Trim()
    if (!$value -or $value.StartsWith('#')) { continue }
    $parts = $value -split '=', 2
    if ($parts.Count -ne 2 -or $parts[0] -notmatch '^(KOTOBA_[A-Z_]+|OPENAI_API_KEY|OPENAI_MODEL)$') {
        throw 'Invalid entry in backend/.env.local. Use literal KEY=value entries.'
    }
    if ($parts[1].Length -gt 0) {
        [Environment]::SetEnvironmentVariable($parts[0], $parts[1], 'Process')
    }
}

foreach ($name in @('KOTOBA_DB_URL', 'KOTOBA_DB_USER', 'KOTOBA_SUPABASE_ISSUER')) {
    $value = [Environment]::GetEnvironmentVariable($name, 'Process')
    if (!$value -or $value -match 'YOUR_') { throw "Configure $name in backend/.env.local first." }
}
if ($env:KOTOBA_DB_URL -notmatch '^jdbc:postgresql://.+:5432/.+[?&]sslmode=(require|verify-ca|verify-full)(&|$)') {
    throw 'Use a PostgreSQL JDBC URL with port 5432 and sslmode=require (or stricter).'
}
if ($CheckConfig) {
    Write-Host 'Connection settings are present. This check does not connect to the database or validate credentials.'
    exit 0
}

$promptedPassword = $false
try {
    if (!$env:KOTOBA_DB_PASSWORD) {
        $securePassword = Read-Host 'Supabase database password (hidden)' -AsSecureString
        $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
        try {
            $env:KOTOBA_DB_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
        } finally {
            [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
            $securePassword.Dispose()
        }
        $promptedPassword = $true
    }
    if (!$env:KOTOBA_DB_PASSWORD) { throw 'Database password cannot be empty.' }
    Push-Location -LiteralPath $PSScriptRoot
    try {
        $repository = Join-Path (Split-Path -Parent $PSScriptRoot) '.maven-repository'
        & mvn "-Dmaven.repo.local=$repository" spring-boot:run
        $result = $LASTEXITCODE
    } finally {
        Pop-Location
    }
} finally {
    if ($promptedPassword) { Remove-Item Env:KOTOBA_DB_PASSWORD -ErrorAction SilentlyContinue }
}
exit $result
