# NutriStock — V2 → V1 entry-point switcher
# Kullanim: .\switch-to-v1.ps1
#
# App.js (V2)    → App.v2.js
# App.v1.js (V1) → App.js

$root = $PSScriptRoot
$v1   = Join-Path $root "App.js"
$v2   = Join-Path $root "App.v2.js"
$v1bk = Join-Path $root "App.v1.js"

if (-not (Test-Path $v1bk)) {
    Write-Host "App.v1.js bulunamadi. Zaten V1 modunda olabilirsin." -ForegroundColor Yellow
    exit 1
}

# Mevcut App.js'i v2 olarak yedekle
if (Test-Path $v1) {
    Move-Item -Force $v1 $v2
    Write-Host "App.js -> App.v2.js (yedek)" -ForegroundColor Cyan
}

# V1'i aktif et
Move-Item -Force $v1bk $v1
Write-Host "App.v1.js -> App.js (aktif: V1)" -ForegroundColor Green
Write-Host ""
Write-Host "Sira: Expo terminalinde Ctrl+C, sonra:" -ForegroundColor Yellow
Write-Host "  npx expo start --clear" -ForegroundColor White
