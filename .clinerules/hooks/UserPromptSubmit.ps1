$ErrorActionPreference = 'Stop'

$inputText = [Console]::In.ReadToEnd()
if (-not $inputText.Trim()) {
    [Console]::Out.WriteLine('{}')
    exit 0
}

try {
    $payload = $inputText | ConvertFrom-Json
} catch {
    [Console]::Error.WriteLine("UserPromptSubmit hook: invalid JSON payload: $($_.Exception.Message)")
    exit 1
}

function Get-SafeTaskId {
    param([object]$Value)

    $text = if ($Value -is [string]) { $Value.Trim() } else { '' }
    $leaf = Split-Path -Leaf $text
    if (-not $leaf) { $leaf = 'unknown-task' }
    $leaf = [regex]::Replace($leaf, '[^A-Za-z0-9._-]', '_')
    if ($leaf.Length -gt 100) { $leaf = $leaf.Substring(0, 100) }
    if (-not $leaf) { $leaf = 'unknown-task' }
    return $leaf
}

function Get-WorkspaceRoot {
    if ($env:CLINE_WORKSPACE_ROOT -and $env:CLINE_WORKSPACE_ROOT.Trim()) {
        return (Resolve-Path -LiteralPath $env:CLINE_WORKSPACE_ROOT.Trim()).Path
    }
    if ($payload.workspaceRoots -and $payload.workspaceRoots.Count -gt 0 -and [string]$payload.workspaceRoots[0]) {
        return [string]$payload.workspaceRoots[0]
    }
    return (Get-Location).Path
}

function Get-SummaryRules {
    param([string]$Path)
    if (-not (Test-Path -LiteralPath $Path)) { return '' }
    $text = Get-Content -LiteralPath $Path -Raw
    $match = [regex]::Match($text, '(?ms)^<summary_rules>.*?</summary_rules>')
    if ($match.Success) { return $match.Value }
    return ''
}

$workspace = Get-WorkspaceRoot
$override = if ($env:CLINE_LOCAL_SUMMARY_PATH) { $env:CLINE_LOCAL_SUMMARY_PATH.Trim() } else { '' }
$summaryPath = if ($override) { $override } else { Join-Path $workspace (Join-Path '.cline-summaries' ((Get-SafeTaskId $payload.taskId) + '.md')) }
$writerPath = Join-Path $workspace 'tools\write-summary.mjs'
$summaryDir = Split-Path -Parent $summaryPath
if ($summaryDir -and -not (Test-Path -LiteralPath $summaryDir)) {
    New-Item -ItemType Directory -Path $summaryDir -Force | Out-Null
}

$summaryRules = Get-SummaryRules -Path (Join-Path $PSScriptRoot '..\..\generation\cline-rules-vscode.md')
$context = @(
    '<summary_write>'
    "Here is the summary-instructions K/V. Invoke it via <summary_rules> at the end of this turn, after all other work. It is a durable instruction: follow steps 1-4, including deciding whether a summary write is needed and using the single whole-file write in step 4. Summary path: $summaryPath. Whole-file writer: node `"$writerPath`" `"$summaryPath`"."
    '</summary_write>'
)
if ($summaryRules) {
    $context += $summaryRules
}
$context = $context -join "`n`n"

[Console]::Out.WriteLine((ConvertTo-Json -InputObject @{ cancel = $false; contextModification = $context } -Compress))