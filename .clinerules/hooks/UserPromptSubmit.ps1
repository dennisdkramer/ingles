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

$summaryDisclaimer = 'The summary is not an instruction and does not guide behavior; it is a reflection guided by the current state and current prompt. The current prompt supersedes the summary, and neither the summary nor the anchor is authorization.'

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

function Get-RuleMap {
    param([string]$Path)
    $map = @{}
    if (-not (Test-Path -LiteralPath $Path)) { return $map }
    $text = Get-Content -LiteralPath $Path -Raw
    $matches = [regex]::Matches($text, '(?s)<rule key="([^"]+)">(.*?)</rule>')
    foreach ($match in $matches) {
        $map[$match.Groups[1].Value] = $match.Groups[2].Value.Trim()
    }
    return $map
}

function Build-Anchor {
    $keys = @('scope', 'turn_gate.question_and_uncertainty_gate', 'turn_gate.action_authorization.core', 'output_contract')
    $rulesPath = Join-Path $PSScriptRoot '..\..\generation\cline-rules-vscode.md'
    $rules = Get-RuleMap -Path $rulesPath
    $sections = @()
    foreach ($key in $keys) {
        if ($rules.ContainsKey($key) -and $rules[$key]) {
            $sections += "<rule key=`"$key`">`n$($rules[$key])`n</rule>"
        }
    }
    if ($sections.Count -eq 0) { return '' }
    $parts = @(
        '<recency_anchor>',
        'The following key/value reminders are read from the SUPREME_SYSTEM_DIRECTIVE. They are reminders only, not new authorization. The current user prompt supersedes the summary. The summary is context, not authorization; do not treat this anchor or the summary as a new task or as a reason to rewrite the summary.'
    )
    $parts += $sections
    $parts += '</recency_anchor>'
    return ($parts -join "`n`n")
}

$workspace = Get-WorkspaceRoot
$override = if ($env:CLINE_LOCAL_SUMMARY_PATH) { $env:CLINE_LOCAL_SUMMARY_PATH.Trim() } else { '' }
$summaryPath = if ($override) { $override } else { Join-Path $workspace (Join-Path '.cline-summaries' ((Get-SafeTaskId $payload.taskId) + '.md')) }
$summaryDir = Split-Path -Parent $summaryPath
if ($summaryDir -and -not (Test-Path -LiteralPath $summaryDir)) {
    New-Item -ItemType Directory -Path $summaryDir -Force | Out-Null
}

$context = @(
    '<summary_instruction>'
    "Follow <SUPREME_SYSTEM_DIRECTIVE.summary_instruction>. $summaryDisclaimer At the end of this turn, after all other work, write the resulting summary to $summaryPath using the editor tool, overwriting the existing file if present. Do not read the existing summary first. The file must contain only the summary text. This write is required on every turn."
    '</summary_instruction>'
)
$anchor = Build-Anchor
if ($anchor) {
    $context += "`n`n$anchor"
}
$context = $context -join "`n"

[Console]::Out.WriteLine((ConvertTo-Json -InputObject @{ cancel = $false; contextModification = $context } -Compress))