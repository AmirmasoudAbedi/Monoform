$ErrorActionPreference = 'Stop'

$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$electronPackagePath = Join-Path $projectRoot 'node_modules\electron\package.json'
$electronPackage = Get-Content $electronPackagePath -Raw | ConvertFrom-Json
$electronDist = Join-Path $projectRoot 'node_modules\electron\dist'
$electronExe = Join-Path $electronDist 'electron.exe'
$distVersion = (Get-Content (Join-Path $electronDist 'version') -Raw).Trim().TrimStart('v')
$nodeArch = (node -p 'process.arch').Trim()

if (-not [Environment]::Is64BitOperatingSystem -or $nodeArch -ne 'x64') {
  throw 'The Windows installer build requires 64-bit Windows and 64-bit Node.js.'
}

if (-not (Test-Path -LiteralPath $electronExe)) {
  throw "Electron is not installed. Run npm install before building: $electronExe"
}

if ($distVersion -ne $electronPackage.version) {
  throw "Electron package version $($electronPackage.version) does not match installed binary version $distVersion. Run npm install."
}

$electronCache = Join-Path $projectRoot 'out\electron-cache'
$electronZip = Join-Path $electronCache "electron-v$distVersion-win32-x64.zip"
New-Item -ItemType Directory -Path $electronCache -Force | Out-Null
if (-not (Test-Path -LiteralPath $electronZip)) {
  Compress-Archive -Path (Join-Path $electronDist '*') -DestinationPath $electronZip -CompressionLevel Fastest
}

$env:MONOFORM_ELECTRON_ZIP_DIR = $electronCache
$env:ELECTRON_BUILDER_CACHE = Join-Path $projectRoot 'out\.electron-builder-cache'
$env:NPM_CONFIG_UPDATE_NOTIFIER = 'false'
Push-Location $projectRoot
try {
  & (Join-Path $projectRoot 'node_modules\.bin\electron-forge.cmd') make --platform=win32 --arch=x64
  $buildExitCode = $LASTEXITCODE
} finally {
  Pop-Location
}
exit $buildExitCode
