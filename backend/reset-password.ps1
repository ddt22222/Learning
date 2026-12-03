param([switch]$Help)
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$dependencies = @(
    '.maven-repository\org\postgresql\postgresql\42.7.8\postgresql-42.7.8.jar',
    '.maven-repository\org\springframework\security\spring-security-crypto\6.5.7\spring-security-crypto-6.5.7.jar',
    '.maven-repository\org\springframework\spring-jcl\6.2.14\spring-jcl-6.2.14.jar'
)
$jars = foreach ($relativePath in $dependencies) {
    $jarPath = Join-Path $projectRoot $relativePath
    if (!(Test-Path -LiteralPath $jarPath)) { throw 'Missing Java dependency. Run backend/start.ps1 once to download dependencies first.' }
    $jarPath
}
$classPath = $jars -join [IO.Path]::PathSeparator
$sourcePath = Join-Path $PSScriptRoot 'src\main\java\app\kotoba\AdminPasswordReset.java'
Push-Location -LiteralPath $projectRoot
try {
    if ($Help) { & java --class-path $classPath $sourcePath --help }
    else { & java --class-path $classPath $sourcePath }
    $result = $LASTEXITCODE
} finally { Pop-Location }
exit $result
