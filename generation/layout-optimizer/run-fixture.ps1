param(
  [ValidateSet("Debug", "Release")]
  [string]$Configuration = "Release"
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$exe = Join-Path $root "build\$Configuration\pass3_layout_optimizer.exe"
$input = Join-Path $root "test\fixture.html"
$output = Join-Path $root "build\fixture.optimized.html"
$report = Join-Path $root "build\fixture.report.json"

if (-not (Test-Path $exe)) {
  throw "Build the optimizer first: $exe"
}

& $exe --input $input --output $output --report $report --verbose
exit $LASTEXITCODE
