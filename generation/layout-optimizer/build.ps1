param(
  [ValidateSet("Debug", "Release")]
  [string]$Configuration = "Release"
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$build = Join-Path $root "build"

$cmake = (Get-Command cmake -ErrorAction SilentlyContinue).Source
if (-not $cmake) {
  $cmake = "C:\Program Files\CMake\bin\cmake.exe"
}
if (-not (Test-Path $cmake)) {
  throw "CMake 3.21+ is required. Install Kitware.CMake or add cmake.exe to PATH."
}

& $cmake -S $root -B $build -G "Visual Studio 17 2022" -A x64 -DUSE_SANDBOX=OFF
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}

& $cmake --build $build --config $Configuration
exit $LASTEXITCODE
