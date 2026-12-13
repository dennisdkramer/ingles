# DISABLED during rules/compaction work: return a valid no-op hook response.
[Console]::Out.WriteLine('{}')
exit 0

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

# Re-feed the rules and refresh the local summary only after substantial context growth.
$highVolumeTools = @(
	'read_files',
	'read_file',
	'search_codebase',
	'search_files',
	'run_commands',
	'execute_command',
	'bash',
	'fetch_web_content',
	'use_mcp_tool',
	'access_mcp_resource'
)
$minResultChars = 20000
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
$rawResult = $payload.postToolUse.result
if ($null -eq $rawResult) {
	$rawResult = $payload.tool_result.output
}
if ($null -eq $rawResult) {
	$result = ''
} elseif ($rawResult -is [string]) {
	$result = $rawResult
} else {
	$result = $rawResult | ConvertTo-Json -Compress -Depth 100
}
$output = [ordered]@{}
if ($highVolumeTools -contains $toolName -and $result.Length -ge $minResultChars) {
	$summaryDir = Split-Path -Parent $summaryPath
	if ($summaryDir -and -not (Test-Path -LiteralPath $summaryDir)) {
		New-Item -ItemType Directory -Path $summaryDir -Force | Out-Null
	}
	$priorSummary = if (Test-Path -LiteralPath $summaryPath) { (Get-Content -LiteralPath $summaryPath -Raw).Trim() } else { '' }
	$instruction = (Get-Content -LiteralPath $promptPath -Raw).Trim()
	$sections = @(
		$recencyAnchor,
		"<summary_write>At the end of this turn, after all other work and tool calls, write the resulting summary to $summaryPath using the editor tool, then give your final response. Treat this write as required, not optional; if a write attempt fails, retry it once. The reference point is the end of the turn, not the point at which this instruction was injected. Do not write it immediately upon reading this instruction. Make at most one successful summary write per turn. The file must contain only the summary text.</summary_write>",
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
