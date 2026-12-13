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

$workspace = Get-WorkspaceRoot
$override = if ($env:CLINE_LOCAL_SUMMARY_PATH) { $env:CLINE_LOCAL_SUMMARY_PATH.Trim() } else { '' }
$summaryPath = if ($override) { $override } else { Join-Path $workspace (Join-Path '.cline-summaries' ((Get-SafeTaskId $payload.taskId) + '.md')) }
$summaryDir = Split-Path -Parent $summaryPath
if ($summaryDir -and -not (Test-Path -LiteralPath $summaryDir)) {
    New-Item -ItemType Directory -Path $summaryDir -Force | Out-Null
}

$context = @(
    '<summary_instruction>'
    "Follow SUPREME_SYSTEM_DIRECTIVE.summary_instruction. At the end of this turn, after all other work, write the resulting summary to $summaryPath using the editor tool, overwriting the existing file if present. Do not read the existing summary first. The file must contain only the summary text. This write is required on every turn."
    '</summary_instruction>'
) -join "`n"

[Console]::Out.WriteLine((ConvertTo-Json -InputObject @{ cancel = $false; contextModification = $context } -Compress))