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

$completionTools = @('attempt_completion', 'submit_and_exit')
$workspaceRoot = if ($payload.workspaceRoots -and $payload.workspaceRoots.Count -gt 0) { [string]$payload.workspaceRoots[0] } else { (Get-Location).Path }
$taskId = if ($payload.taskId) { [string]$payload.taskId } else { 'unknown-task' }
$safeTaskId = [regex]::Replace($taskId, '[^A-Za-z0-9._-]', '_')
$summaryPath = if ($env:CLINE_LOCAL_SUMMARY_PATH) { $env:CLINE_LOCAL_SUMMARY_PATH } else { Join-Path $workspaceRoot (Join-Path '.cline-summaries' ($safeTaskId + '.md')) }
$summaryInstruction = @'
From your **context and the current prompt only**: Consider the current state of the elements of the project that this task has touched and any planned or unfinished work that is definitely not stale. If plans and details were parked in PENDING.md or elsewhere, retain only a high level understanding of their intent, and knowledge of where they were authored. For plans that are still green and not parked in a file, consider the current user prompt and whether it redirects/contradicts/ or builds on any of those things - build a summary that includes the main direction(s) that this task has gone in, what is left to be done relative to those goals, what the most recent work entailed and whether the user is satisfied with that work or not and why, and what the user specifically wants to know or work on next as detailed in the current prompt
'@
$toolName = ''
if ($null -ne $payload.postToolUse.toolName) {
	$toolName = [string]$payload.postToolUse.toolName
} elseif ($null -ne $payload.tool_result.name) {
	$toolName = [string]$payload.tool_result.name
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
	param([string]$Tool)
	if ($Tool -eq 'submit_and_exit') {
		$keys = @('scope', 'unattended_stop', 'lesson_generation_judgment', 'authorization', 'reporting')
		$rulesPath = Join-Path $PSScriptRoot '..\..\CLINE_CLI_RULES.md'
	} else {
		$keys = @('scope', 'turn_gate.question_and_uncertainty_gate', 'turn_gate.action_authorization.core', 'output_contract')
		$rulesPath = Join-Path $PSScriptRoot '..\..\generation\cline-rules-vscode.md'
	}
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

$output = [ordered]@{}
if ($completionTools -contains $toolName) {
	$summaryDir = Split-Path -Parent $summaryPath
	if ($summaryDir -and -not (Test-Path -LiteralPath $summaryDir)) {
		New-Item -ItemType Directory -Path $summaryDir -Force | Out-Null
	}
	$anchor = Build-Anchor -Tool $toolName
	$sections = @()
	if ($anchor) { $sections += $anchor }
	$sections += "<summary_write>Write the resulting summary to $summaryPath using the editor tool, overwriting the existing file if present. Do not read the existing summary first. This write is required on every completion. The file must contain only the summary text.</summary_write>"
	$sections += "<summary_instruction>`n$summaryInstruction`n</summary_instruction>"
	$output = [ordered]@{
		cancel = $false
		contextModification = ($sections -join "`n`n")
	}
}
[Console]::Out.WriteLine((ConvertTo-Json -InputObject $output -Compress))