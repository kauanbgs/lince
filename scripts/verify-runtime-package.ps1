param(
  [string]$RuntimeDirectory = "",
  [string]$DistDirectory = ""
)
$ErrorActionPreference = "Stop"
$workspaceRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
if (-not $RuntimeDirectory) { $RuntimeDirectory = Join-Path $workspaceRoot "src-tauri/resources/runtime/retroarch" }
if (-not $DistDirectory) { $DistDirectory = Join-Path $workspaceRoot "dist-runtime" }

$settings = @{}
Get-Content -LiteralPath (Join-Path $workspaceRoot "runtime/retroarch/upstream.env") | ForEach-Object {
  if ($_ -match '^([A-Z0-9_]+)=(.+)$') { $settings[$matches[1]] = $matches[2] }
}
function Get-StreamSha256($stream) {
  $sha = [System.Security.Cryptography.SHA256]::Create()
  try { return ([System.BitConverter]::ToString($sha.ComputeHash($stream)) -replace '-', '').ToLowerInvariant() }
  finally { $sha.Dispose() }
}
function Test-Manifest($manifest) {
  if ($manifest.kind -ne 'lince-minimal' -or
      $manifest.target -ne 'windows-x86_64' -or
      $manifest.menuIncluded -ne $false -or $manifest.coresIncluded -ne $false -or
      $manifest.retroarchVersion -ne $settings.RETROARCH_VERSION -or
      $manifest.retroarchCommit -ne $settings.RETROARCH_COMMIT -or
      $manifest.autoconfigCommit -ne $settings.AUTOCONFIG_COMMIT -or
      [string]$manifest.runtimeRevision -ne $settings.LINCE_RUNTIME_REVISION -or
      $manifest.retroarchSha256 -notmatch '^[0-9a-f]{64}$') {
    throw 'The runtime manifest does not match the pinned Lince recipe.'
  }
}
$requiredFiles = @('runtime-manifest.json', 'retroarch.exe', 'SDL2.dll', 'retroarch.cfg', 'SOURCE.md', 'DEPENDENCIES.txt', 'licenses/RetroArch-GPL-3.0.txt')
# sdl2-compat's SDL2.dll is only a bridge: it loads SDL3.dll when a game starts.
$dependencies = Join-Path $RuntimeDirectory 'DEPENDENCIES.txt'
if ((Test-Path -LiteralPath $dependencies) -and (Select-String -LiteralPath $dependencies -Pattern 'sdl2-compat' -Quiet)) {
  $requiredFiles += 'SDL3.dll'
}
foreach ($file in $requiredFiles) {
  if (-not (Test-Path -LiteralPath (Join-Path $RuntimeDirectory $file) -PathType Leaf)) {
    throw "Runtime package is missing $file."
  }
}
# The DLLs a PE file imports by name, read from its import table.
function Get-PeImports([string]$path) {
  $bytes = [System.IO.File]::ReadAllBytes($path)
  $pe = [BitConverter]::ToInt32($bytes, 0x3c)
  $sections = [BitConverter]::ToUInt16($bytes, $pe + 6)
  $optional = $pe + 24
  $plus = [BitConverter]::ToUInt16($bytes, $optional) -eq 0x20b
  $table = [BitConverter]::ToUInt32($bytes, $optional + $(if ($plus) { 120 } else { 104 }))
  $first = $optional + [BitConverter]::ToUInt16($bytes, $pe + 20)
  $offset = {
    param($rva)
    for ($i = 0; $i -lt $sections; $i++) {
      $s = $first + $i * 40
      $virtualAddress = [BitConverter]::ToUInt32($bytes, $s + 12)
      $size = [Math]::Max([BitConverter]::ToUInt32($bytes, $s + 8), [BitConverter]::ToUInt32($bytes, $s + 16))
      if ($rva -ge $virtualAddress -and $rva -lt $virtualAddress + $size) {
        return $rva - $virtualAddress + [BitConverter]::ToUInt32($bytes, $s + 20)
      }
    }
  }
  $names = @()
  for ($entry = & $offset $table; ; $entry += 20) {
    $nameRva = [BitConverter]::ToUInt32($bytes, $entry + 12)
    if ($nameRva -eq 0) { break }
    $start = & $offset $nameRva
    $end = [Array]::IndexOf($bytes, [byte]0, $start)
    $names += [System.Text.Encoding]::ASCII.GetString($bytes, $start, $end - $start)
  }
  return $names
}
# Windows loads SDL3.dll only when a game starts, so a DLL it needs that is
# missing from the package shows up as "Failed loading SDL3 library" for
# players, never on a build machine with MSYS2 or Git on PATH.
$sdl3 = Join-Path $RuntimeDirectory 'SDL3.dll'
if (Test-Path -LiteralPath $sdl3 -PathType Leaf) {
  $system = Join-Path $env:SystemRoot 'System32'
  foreach ($import in Get-PeImports $sdl3) {
    if (-not (Test-Path -LiteralPath (Join-Path $RuntimeDirectory $import)) -and
        -not (Test-Path -LiteralPath (Join-Path $system $import))) {
      throw "Runtime package is missing $import, which SDL3.dll needs."
    }
    if (Test-Path -LiteralPath (Join-Path $RuntimeDirectory $import)) { $requiredFiles += $import }
  }
}
$manifest = Get-Content -LiteralPath (Join-Path $RuntimeDirectory 'runtime-manifest.json') -Raw | ConvertFrom-Json
Test-Manifest $manifest
$stream = [System.IO.File]::OpenRead((Join-Path $RuntimeDirectory 'retroarch.exe'))
try { $binaryHash = Get-StreamSha256 $stream } finally { $stream.Dispose() }
if ($binaryHash -ne $manifest.retroarchSha256) { throw 'The runtime executable failed its SHA-256 check.' }

Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::OpenRead((Join-Path $DistDirectory 'lince-runtime-windows-x86_64.zip'))
try {
  $archivedFiles = @($zip.Entries | ForEach-Object { $_.FullName.Replace('\', '/') })
  foreach ($file in $requiredFiles) {
    if ($archivedFiles -notcontains $file) { throw "The runtime ZIP is missing $file." }
  }
  $entry = $zip.GetEntry('runtime-manifest.json')
  if (-not $entry) { throw 'The runtime ZIP has no manifest.' }
  $reader = [System.IO.StreamReader]::new($entry.Open())
  try { $archivedManifest = $reader.ReadToEnd() | ConvertFrom-Json } finally { $reader.Dispose() }
  Test-Manifest $archivedManifest
  $entry = $zip.GetEntry('retroarch.exe')
  if (-not $entry) { throw 'The runtime ZIP has no executable.' }
  $stream = $entry.Open()
  try { $archivedHash = Get-StreamSha256 $stream } finally { $stream.Dispose() }
  if ($archivedHash -ne $binaryHash -or $archivedHash -ne $archivedManifest.retroarchSha256) {
    throw 'The runtime ZIP does not contain the verified executable.'
  }
} finally { $zip.Dispose() }

$version = $settings.RETROARCH_VERSION
$revision = $settings.LINCE_RUNTIME_REVISION
$source = Join-Path $DistDirectory "lince-runtime-source-$version-r$revision.tar.gz"
if (-not (Test-Path -LiteralPath $source -PathType Leaf)) { throw 'The corresponding runtime source archive is missing.' }
$entries = @("RetroArch-$version/COPYING", "RetroArch-$version/lince-build/upstream.env", "RetroArch-$version/lince-build/configure-flags.txt")
$listing = & tar -tzf $source @entries
if ($LASTEXITCODE -ne 0 -or @($listing).Count -ne $entries.Count) {
  throw 'The corresponding source archive is invalid or is missing its license/build recipe.'
}
Write-Host "Lince Runtime verified: pinned revision $revision, binary SHA-256, ZIP, license and corresponding source."
