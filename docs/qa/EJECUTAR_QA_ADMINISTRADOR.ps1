# Ejecutar desde cualquier directorio. No toca Git ni la base habitual.
param([string]$Modulo = "", [string]$Filtro = "")
$ErrorActionPreference = "Stop"
$Frontend = Join-Path $PSScriptRoot "..\..\frontend"
Push-Location $Frontend
try {
    if (-not (Test-Path "node_modules\@playwright\test")) {
        throw "Instala primero las dependencias QA: cd frontend; npm ci"
    }
    $Arguments = @("run", "qa:admin")
    if ($Modulo) { $Arguments = @("run", "qa:admin:module", "--", $Modulo) }
    if ($Filtro) {
        if (-not $Modulo) { throw "Para filtrar indica también -Modulo" }
        $Arguments += @("--grep", $Filtro)
    }
    & npm @Arguments
    $Result = $LASTEXITCODE
} finally {
    Pop-Location
}
exit $Result
