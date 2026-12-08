[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)][ValidatePattern('^[0-9a-fA-F]{7,40}$')][string]$ExpectedCommit,
    [string]$RepoPath = (Join-Path $PSScriptRoot '..\..\..')
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

function Invoke-QA([string]$Python, [string]$Launcher, [string[]]$CommandArgs) {
    & $Python -B $Launcher @CommandArgs
    if ($LASTEXITCODE -ne 0) { throw "Falló qa_manage.py $($CommandArgs -join ' ') (código $LASTEXITCODE)." }
}
function Wait-Http([string]$Url, [int]$Seconds = 40) {
    $deadline = (Get-Date).AddSeconds($Seconds)
    do {
        try {
            $response = Invoke-WebRequest -Uri $Url -TimeoutSec 3 -UseBasicParsing
            if ($response.StatusCode -ge 200 -and $response.StatusCode -lt 500) { return }
        } catch { Start-Sleep -Milliseconds 400 }
    } while ((Get-Date) -lt $deadline)
    throw "No respondió el servicio QA: $Url"
}

$repo = (Resolve-Path -LiteralPath $RepoPath).Path
if (!(Test-Path (Join-Path $repo 'manage.py'))) { throw "No encuentro manage.py en $repo" }
$head = (& git -C $repo rev-parse HEAD).Trim()
if ($LASTEXITCODE -ne 0 -or !$head.StartsWith($ExpectedCommit.ToLowerInvariant())) {
    throw "HEAD no coincide con el commit esperado: $head"
}
& git -C $repo diff --quiet HEAD --
if ($LASTEXITCODE -ne 0) { throw 'Cambios rastreados sin publicar; no se ejecuta QA.' }
$python = (Get-Command python.exe -ErrorAction Stop).Source
$prefix = (& $python -c "import sys; print(sys.prefix)").Trim()
if ($LASTEXITCODE -ne 0 -or $prefix -notin @((Join-Path $repo '.venv'), (Join-Path $repo 'venv'))) {
    throw 'Activa .venv o venv del repositorio antes de ejecutar QA.'
}
$frontend = Join-Path $repo 'frontend'
if (!(Test-Path (Join-Path $frontend 'playwright.paciente.config.js'))) { throw 'Falta configuracion QA.' }

# Verificar o instalar exactamente las dependencias bloqueadas por package-lock.json.
Push-Location $frontend
try {
    $locked = node -e "const p=require('./package-lock.json');process.stdout.write(p.packages['node_modules/@playwright/test']?.version||'')"
    $installed = ''
    if (Test-Path '.\node_modules\@playwright\test\package.json') {
        $installed = node -e "process.stdout.write(require('./node_modules/@playwright/test/package.json').version)"
    }
    if (!$locked) { throw 'package-lock.json no declara @playwright/test.' }
    if ($installed -ne $locked) {
        Write-Host "Instalando dependencias bloqueadas ($locked) con npm ci..." -ForegroundColor Cyan
        npm.cmd ci
        if ($LASTEXITCODE -ne 0) { throw 'npm ci falló.' }
    }
} finally { Pop-Location }


$anchor = Join-Path $env:LOCALAPPDATA 'Temp\opencode'
New-Item -ItemType Directory -Path $anchor -Force | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$qaHome = Join-Path $anchor "FisioCitas_QA_Paciente_Playwright_$($head.Substring(0,7))_${stamp}_$([guid]::NewGuid().ToString("N").Substring(0,8))"
New-Item -ItemType Directory -Path $qaHome | Out-Null
Copy-Item (Join-Path $PSScriptRoot 'support\*') $qaHome -Recurse
$evidence = Join-Path $qaHome 'evidencias'
New-Item -ItemType Directory -Path $evidence | Out-Null
$runDir = Join-Path $qaHome 'playwright-run'
New-Item -ItemType Directory -Path $runDir | Out-Null
$launcher = Join-Path $qaHome 'qa_manage.py'
$setPassword = Join-Path $qaHome 'set_qa_password.py'

$occupied = Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue |
    Where-Object { $_.LocalPort -in @(8018, 5173) }
if ($occupied) {
    $occupied | Format-Table LocalAddress, LocalPort, OwningProcess
    throw 'Los puertos QA 8018 o 5173 están ocupados. No se cerró ningún proceso.'
}

$secure = Read-Host 'Escribe una contraseña TEMPORAL para qa.paciente (mínimo 12 caracteres)' -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
$plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
if ($plain.Length -lt 12) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr); throw 'La contraseña debe tener al menos 12 caracteres.' }

$envNames = @('QA_PACIENTE_QA_HOME','QA_PACIENTE_PASSWORD','QA_PACIENTE_RUN_DIR','QA_PACIENTE_BASE_URL','VITE_AUTH_MODE','PYTHONDONTWRITEBYTECODE','PYTHONIOENCODING')
$oldEnv = @{}
foreach ($name in $envNames) { $oldEnv[$name] = [Environment]::GetEnvironmentVariable($name,'Process') }
$djangoProcess = $null
$viteProcess = $null
$exitCode = 1
try {
    $env:QA_PACIENTE_QA_HOME = $qaHome
    $env:QA_PACIENTE_PASSWORD = $plain
    $env:QA_PACIENTE_RUN_DIR = $runDir
    $env:QA_PACIENTE_BASE_URL = 'http://localhost:5173'
    $env:VITE_AUTH_MODE = 'api'
    $env:PYTHONDONTWRITEBYTECODE = '1'
    $env:PYTHONIOENCODING = 'utf-8'

    Push-Location $repo
    try {
        Invoke-QA $python $launcher @('db-confirm')
        Invoke-QA $python $launcher @('migrate', '--noinput')
        Invoke-QA $python $launcher @('fixture-seed')
        Invoke-QA $python $launcher @('fixture-verify')
        & $python -B $setPassword
        if ($LASTEXITCODE -ne 0) { throw 'No se pudo establecer la contraseña temporal en la SQLite QA.' }

        $djangoOut = Join-Path $runDir 'django.log'
        $djangoErr = Join-Path $runDir 'django-errors.log'
        $djangoProcess = Start-Process -FilePath $python -ArgumentList @('-B', ('"' + $launcher + '"'), 'runserver', '127.0.0.1:8018', '--noreload') `
            -WorkingDirectory $repo -PassThru -WindowStyle Hidden -RedirectStandardOutput $djangoOut -RedirectStandardError $djangoErr

        $viteOut = Join-Path $runDir 'vite.log'
        $viteErr = Join-Path $runDir 'vite-errors.log'
        $viteConfig = Join-Path $qaHome 'vite-qa.config.mjs'
        $node = (Get-Command node.exe -ErrorAction Stop).Source
        $viteBin = Join-Path $frontend 'node_modules\vite\bin\vite.js'
        $viteProcess = Start-Process -FilePath $node -ArgumentList @( ('"' + $viteBin + '"'), '--config', ('"' + $viteConfig + '"'), '--configLoader', 'native', '--host', 'localhost', '--port', '5173', '--strictPort') `
            -WorkingDirectory $frontend -PassThru -WindowStyle Hidden -RedirectStandardOutput $viteOut -RedirectStandardError $viteErr

        Wait-Http 'http://127.0.0.1:8018/api/v1/auth/csrf/'
        Wait-Http 'http://localhost:5173/login'

        Push-Location $frontend
        try {
            Write-Host "`nEjecutando regresión Playwright de PACIENTE sobre $head..." -ForegroundColor Cyan
            & node '.\node_modules\@playwright\test\cli.js' test '--config=playwright.paciente.config.js'
            $exitCode = $LASTEXITCODE
        } finally { Pop-Location }

        # Controles de solo lectura: no se vuelven a ejecutar escrituras.
        foreach ($control in @('citas-control', 'clinica-control', 'complementos-control')) {
            & $python -B $launcher $control 2>&1 | Out-File -FilePath (Join-Path $runDir "$control.log") -Encoding utf8
            if ($LASTEXITCODE -ne 0) { Write-Warning "No se pudo generar el control $control." }
        }
    } finally { Pop-Location }

    $packageOut = Join-Path $env:USERPROFILE "Downloads\FisioCitas_QA_Paciente_$($head.Substring(0,7))_$stamp.zip"
    & $python -B (Join-Path $PSScriptRoot 'summarize.py') $PSScriptRoot $runDir $packageOut $head $exitCode
    $summaryExit = $LASTEXITCODE
    if ($summaryExit -ne 0) { $exitCode = 1 }
    Write-Host "QA_HOME=$qaHome"
    Write-Host "PLAYWRIGHT_EXIT=$exitCode"
    if ($exitCode -ne 0) { Write-Warning 'La ejecución Playwright tuvo fallos/bloqueos. El paquete conserva el reporte; no se declara aprobado.' }
} finally {
    if ($viteProcess -and !$viteProcess.HasExited) { Stop-Process -Id $viteProcess.Id -Force -ErrorAction SilentlyContinue }
    if ($djangoProcess -and !$djangoProcess.HasExited) { Stop-Process -Id $djangoProcess.Id -Force -ErrorAction SilentlyContinue }
    foreach ($name in $envNames) { [Environment]::SetEnvironmentVariable($name,$oldEnv[$name],'Process') }
    if ($bstr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
    $plain = $null
}
if ($exitCode -ne 0) { exit $exitCode }
