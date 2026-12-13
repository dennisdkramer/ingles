$inputJson = [Console]::In.ReadToEnd()
$payload = $null
if ($inputJson.Trim()) {
	try {
		$payload = $inputJson | ConvertFrom-Json -ErrorAction Stop
	} catch {
		[Console]::Error.WriteLine("PostToolUse: invalid JSON on stdin: $($_.Exception.Message)")
		exit 1
	}
}

# Refresh the local summary at the completion boundary. Rule-anchor wording is finalized separately.
$completionTools = @('attempt_completion', 'submit_and_exit')
$workspaceRoot = if ($payload.workspaceRoots -and $payload.workspaceRoots.Count -gt 0) { [string]$payload.workspaceRoots[0] } else { (Get-Location).Path }
$taskId = if ($payload.taskId) { [string]$payload.taskId } else { 'unknown-task' }
$safeTaskId = [regex]::Replace($taskId, '[^A-Za-z0-9._-]', '_')
$summaryPath = if ($env:CLINE_LOCAL_SUMMARY_PATH) { $env:CLINE_LOCAL_SUMMARY_PATH } else { Join-Path $workspaceRoot (Join-Path '.cline-summaries' ($safeTaskId + '.md')) }
$promptPath = Join-Path $PSScriptRoot '..\..\generation\cline-compaction.md'
$recencyAnchor = '<recency_anchor>STRICT BOUNDARY: touch ONLY explicitly allowed files; never batch instruction reads; no tool restating; cite path:line.</recency_anchor>'
$toolName = ''
if ($null -ne $payload.postToolUse.toolName) {
	$toolName = [string]$payload.postToolUse.toolName
} elseif ($null -ne $payload.tool_result.name) {
	$toolName = [string]$payload.tool_result.name
}
$output = [ordered]@{}
if ($completionTools -contains $toolName) {
	$summaryDir = Split-Path -Parent $summaryPath
	if ($summaryDir -and -not (Test-Path -LiteralPath $summaryDir)) {
		New-Item -ItemType Directory -Path $summaryDir -Force | Out-Null
	}
	$priorSummary = if (Test-Path -LiteralPath $summaryPath) { (Get-Content -LiteralPath $summaryPath -Raw).Trim() } else { '' }
	$instruction = (Get-Content -LiteralPath $promptPath -Raw).Trim()
	$sections = @(
		$recencyAnchor,
		"<summary_write>Evaluate the summary now, before any other work. If it is still accurate and complete, do not rewrite it. If it needs changes, write the resulting summary to $summaryPath using the editor tool; if a write attempt fails, retry it once. Make at most one successful summary write per turn. The file must contain only the summary text.</summary_write>",
		"<summary_instruction>`n$instruction`n</summary_instruction>"
	)
	if ($priorSummary) {
		$sections += "<prior_summary>`n$priorSummary`n</prior_summary>"
	}
	$output = [ordered]@{
		cancel = $false
		contextModification = ($sections -join "`n`n")
	}
}
[Console]::Out.WriteLine((ConvertTo-Json -InputObject $output -Compress))
