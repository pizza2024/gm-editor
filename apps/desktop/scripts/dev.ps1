Param()
$root = Resolve-Path "$PSScriptRoot\..\..\.."
$renderer = Join-Path $root 'packages\renderer'
$desktop = Join-Path $root 'apps\desktop'

Write-Host "Starting renderer Vite server..."
Start-Process -FilePath cmd.exe -ArgumentList '/c','pnpm exec vite --port 5173' -WorkingDirectory $renderer -NoNewWindow

Write-Host "Building electron main/preload (one-time build)..."
Start-Process -FilePath cmd.exe -ArgumentList '/c','pnpm exec electron-vite build' -WorkingDirectory $desktop -NoNewWindow

function Wait-ForUrl($url, $timeoutSec=30) {
    $start = Get-Date
    while ((Get-Date) - $start -lt (New-TimeSpan -Seconds $timeoutSec)) {
        try {
            $r = Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 3 -ErrorAction Stop
            if ($r.StatusCode -eq 200) { return $true }
        } catch {}
        Start-Sleep -Milliseconds 500
    }
    return $false
}

$url = 'http://127.0.0.1:5173/'
Write-Host "Waiting for Vite at $url ..."
if (-not (Wait-ForUrl $url 60)) {
    Write-Error "Vite did not start in time"
    exit 1
}
Write-Host "Vite ready. Starting Electron..."

# find electron exe in pnpm store
$pnpmDir = Join-Path $root 'node_modules\.pnpm'
$electronExe = $null
if (Test-Path $pnpmDir) {
    Get-ChildItem -Path $pnpmDir -Directory | ForEach-Object {
        if ($_.Name -like 'electron@*') {
            $candidate = Join-Path $_.FullName 'node_modules\electron\dist\electron.exe'
            if (Test-Path $candidate) { $electronExe = $candidate; break }
        }
    }
}
if (-not $electronExe) {
    Write-Host "Electron executable not found in pnpm store; using 'pnpm exec electron' fallback"
    Start-Process -FilePath cmd.exe -ArgumentList '/c','pnpm exec electron -- . --user-data-dir=./.electron_user_data' -WorkingDirectory $desktop -NoNewWindow
} else {
    Start-Process -FilePath $electronExe -ArgumentList '.','--user-data-dir=./.electron_user_data' -WorkingDirectory $desktop -NoNewWindow
}

Write-Host "Dev environment started."