param(
  [ValidateSet("Debug", "Release")]
  [string]$Configuration = "Release"
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$exeCandidates = @(
  (Join-Path $root "build\$Configuration\pass3_layout_optimizer.exe"),
  (Join-Path $root "pass3_layout_optimizer.exe")
)
$exe = $exeCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $exe) {
  throw "Build the optimizer first (looked in: $($exeCandidates -join ', '))"
}
$buildDir = Split-Path -Parent $exe

$tests = @(
  @{ Name = "basic"; Input = "fixture.html" },
  @{ Name = "advanced"; Input = "fixture-advanced.html" },
  @{ Name = "seed"; Input = "seed-fixture.html"; Seed = "seed-fixture.json" },
  @{ Name = "metric"; Input = "metric-fixture.html"; Seed = "metric-fixture.json" }
)

$failures = @()
foreach ($test in $tests) {
  $inputPath = Join-Path $root "test\$($test.Input)"
  $outputPath = Join-Path $buildDir "$($test.Name).optimized.html"
  $reportPath = Join-Path $buildDir "$($test.Name).report.json"

  $arguments = @(
    "--input", $inputPath,
    "--output", $outputPath,
    "--report", $reportPath
  )
  if ($test.Seed) {
    $arguments += @("--topology-seed", (Join-Path $root "test\$($test.Seed)"))
  }
  & $exe @arguments | Out-Null
  if ($LASTEXITCODE -ne 0) {
    $failures += "$($test.Name): optimizer exited $LASTEXITCODE"
    continue
  }

  $report = Get-Content $reportPath -Raw | ConvertFrom-Json
  if (-not $report.ok) {
    $failures += "$($test.Name): report ok=false"
  }

  $html = Get-Content $outputPath -Raw
  if ($html -match 'data-layout-(atom|row|cell|section)' -or
      $html -match 'pass3-layout-contract') {
    $failures += "$($test.Name): temporary layout metadata was not stripped"
  }
  if ($html -notmatch 'class="rows rows1"' -or $html -notmatch 'class="rows rows2"') {
    $failures += "$($test.Name): expected the two-level rows1/rows2 markup"
  }
  if ($html -match 'class="rows"(?![^>]*rows[12])' -or $html -match 'rows3') {
    $failures += "$($test.Name): a third or generic row level leaked into the output"
  }
  if ($html -match 'data-eq=|style="[^"]*flex:') {
    $failures += "$($test.Name): runtime equalizer state leaked into the output"
  }
  if ($test.Name -eq "advanced" -and
      ($html -notmatch 'class="block"[^>]*data-look="tint"' -or
       $html -notmatch '<h3>Framed prose</h3>')) {
    $failures += "advanced: block/look metadata was not preserved"
  }

  if ($test.Name -eq "seed") {
    $result = $report.result
    if (-not $result.topologySeed -or [int]$result.topologySeed.sections -ne 2) {
      $failures += "seed: topology seed was not consumed with two sections"
    }
    $sectionScores = @($result.sectionScores)
    if ($sectionScores.Count -ne 2) {
      $failures += "seed: expected two section score entries"
    }
    else {
      if ([int]$sectionScores[0].seed.terms -ne 3) {
        $failures += "seed: nested row/stack and all-pairs adjacency were not scored"
      }
      foreach ($entry in $sectionScores) {
        if ([int]$entry.seed.violations -ne 0) {
          $failures += "seed: optimizer left a relationship unresolved in $($entry.section)"
        }
      }
    }
    foreach ($id in @("n1", "n2", "n3", "n4")) {
      if ($html -notmatch ('data-lid="{0}"' -f $id)) {
        $failures += "seed: atom $id was not preserved"
      }
    }
    if ($html -notmatch 'class="block"[^>]*>\s*<h3[^>]*>Alpha block</h3>' -or
        $html -notmatch 'class="block"[^>]*>\s*<h3[^>]*>Delta block</h3>') {
      $failures += "seed: structural h3 headings did not become block headings"
    }
    if ($html -match '<h3[^>]*data-lid') {
      $failures += "seed: an h3 heading was emitted as an atom"
    }
    if ($html -match 'class="(section-shell|atom-wrapper)"') {
      $failures += "seed: Pass-2-only wrappers were not flattened"
    }
  }

  if ($test.Name -eq "metric") {
    $sectionScores = @($report.result.sectionScores)
    if ($sectionScores.Count -ne 2) {
      $failures += "metric: expected two section score entries"
    }
    else {
      $twenty = $sectionScores[0].metrics
      $fifty = $sectionScores[1].metrics
      if ([math]::Abs([double]$twenty.heightSpreadMax - 20) -gt 0.05 -or
          [double]$twenty.imbalanceExcessMax -ne 0) {
        $failures += "metric: 20px spread should be hidden by the 30px dead band"
      }
      if ([math]::Abs([double]$fifty.heightSpreadMax - 50) -gt 0.05 -or
          [math]::Abs([double]$fifty.imbalanceExcessMax - 20) -gt 0.05) {
        $failures += "metric: 50px spread should leave a 20px post-equalizer excess"
      }
      if ([double]$twenty.deadBandMean -le 0 -or [double]$fifty.deadBandMean -le 0) {
        $failures += "metric: post-equalizer dead-band measurements were not reported"
      }
    }
    $rows = @($report.result.metrics.rows)
    if (-not $rows.Count) {
      $failures += "metric: no row metrics were reported"
    }
    else {
      foreach ($property in @("deadBand", "textWallUnits", "fragment", "heightSpread", "imbalanceExcess")) {
        if ($rows[0].PSObject.Properties.Name -notcontains $property) {
          $failures += "metric: row metric $property is missing"
        }
      }
    }
  }

  Write-Host ("{0}: ok={1} duration={2}ms candidates={3} score={4}" -f
    $test.Name, $report.ok, $report.result.durationMs,
    $report.result.candidatesEvaluated, $report.result.finalScore)
}

if ($failures.Count -gt 0) {
  $failures | ForEach-Object { Write-Error $_ }
  exit 1
}

exit 0
