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

$workspace = if ($payload.workspaceRoots -and $payload.workspaceRoots.Count -gt 0 -and [string]$payload.workspaceRoots[0]) {
	[string]$payload.workspaceRoots[0]
} else {
	(Get-Location).Path
}
$taskId = if ($payload.taskId -is [string] -and $payload.taskId.Trim()) { $payload.taskId.Trim() } else { 'unknown-task' }
$safeTaskId = [regex]::Replace($taskId, '[^A-Za-z0-9._-]', '_')
if ($safeTaskId.Length -gt 100) { $safeTaskId = $safeTaskId.Substring(0, 100) }
if (-not $safeTaskId) { $safeTaskId = 'unknown-task' }
$override = if ($env:CLINE_LOCAL_SUMMARY_PATH) { $env:CLINE_LOCAL_SUMMARY_PATH.Trim() } else { '' }
$summaryPath = if ($override) { $override } else { Join-Path $workspace (Join-Path '.cline-summaries' ($safeTaskId + '.md')) }
$writerPath = Join-Path $workspace 'tools\write-summary.mjs'

$finalActions = @(
	'<final_actions>',
	'As your last tool action before ending the turn:',
	"1. Follow <summary_rules.summary_instruction>: read the existing summary and decide whether a write is needed. If it is needed, draft the complete replacement in memory, then write it in one whole-file operation by piping the full summary to node `"$writerPath`" `"$summaryPath`". Do not use editor replace/insert on the existing summary, do not delete old lines, and do not split the write into chunks. If step 2 says no write is needed, do not call the writer. The summary is derived from the existing directives and goals and state of the project, never instructions for what those should be.",
	'2. In your final response, print the selected clauses: <scope>, <turn_gate.question_and_uncertainty_gate>, <turn_gate.action_authorization.core>, <output_contract>.',
	'</final_actions>'
) -join "`n"

function Test-SummaryMention {
	param([string]$Text)
	if (-not $Text) { return $false }
	$normalized = $Text.Replace('\\', '\')
	if ($Text -match '(^|[\\/])\.cline-summaries[\\/]+[^\\/]+\.md\b') { return $true }
	if ($override -and ($Text.Contains($override) -or $normalized.Contains($override))) { return $true }
	return $false
}

function Test-SummaryWrite {
	param([object]$Payload, [string]$ToolName)
	$params = $null
	if ($null -ne $Payload.postToolUse.parameters) { $params = $Payload.postToolUse.parameters }
	elseif ($null -ne $Payload.tool_result.parameters) { $params = $Payload.tool_result.parameters }
	elseif ($null -ne $Payload.tool_call.input) { $params = $Payload.tool_call.input }
	if ($null -eq $params) { return $false }
	$serialized = $params | ConvertTo-Json -Compress -Depth 10
	if (@('bash', 'run_commands', 'execute_command', 'shell') -contains $ToolName) {
		return (($serialized -match 'write-summary\.mjs') -and (Test-SummaryMention -Text $serialized))
	}
	if (@('editor', 'applyPatch', 'apply_patch', 'write_to_file') -notcontains $ToolName) { return $false }
	$paths = @()
	foreach ($key in @('path', 'file_path', 'target_file', 'new_file_path', 'old_file_path')) {
		if ($params.$key -is [string]) { $paths += $params.$key }
	}
	if ($params.files) {
		foreach ($file in $params.files) {
			if ($file.path -is [string]) { $paths += $file.path }
		}
	}
	if ($params.file_paths) {
		foreach ($file in $params.file_paths) {
			if ($file -is [string]) { $paths += $file }
		}
	}
	foreach ($file in $paths) {
		if (Test-SummaryMention -Text $file) { return $true }
	}
	return (Test-SummaryMention -Text $serialized)
}
$toolName = ''
if ($null -ne $payload.postToolUse.toolName) {
	$toolName = [string]$payload.postToolUse.toolName
} elseif ($null -ne $payload.tool_result.name) {
	$toolName = [string]$payload.tool_result.name
}

$output = [ordered]@{}
if ($toolName -and -not (Test-SummaryWrite -Payload $payload -ToolName $toolName)) {
	$output = [ordered]@{
		cancel = $false
		contextModification = $finalActions
	}
}
[Console]::Out.WriteLine((ConvertTo-Json -InputObject $output -Compress))