# NutriStock — V1 → V2 entry-point switcher
# Kullanim: .\switch-to-v2.ps1
#
# App.js (V1)    → App.v1.js
# App.v2.js (V2) → App.js

$root = $PSScriptRoot
$v1   = Join-Path $root "App.js"
$v2   = Join-Path $root "App.v2.js"
$v1bk = Join-Path $root "App.v1.js"

if (-not (Test-Path $v2)) {
    Write-Host "App.v2.js bulunamadi. Zaten V2 modunda olabilirsin." -ForegroundColor Yellow
    exit 1
}

# Mevcut App.js'i v1 olarak yedekle
if (Test-Path $v1) {
    Move-Item -Force $v1 $v1bk
    Write-Host "App.js -> App.v1.js (yedek)" -ForegroundColor Cyan
}

# V2'yi aktif et
Move-Item -Force $v2 $v1
Write-Host "App.v2.js -> App.js (aktif: V2)" -ForegroundColor Green
Write-Host ""
Write-Host "Sira: Expo terminalinde Ctrl+C, sonra:" -ForegroundColor Yellow
Write-Host "  npx expo start --clear" -ForegroundColor White
