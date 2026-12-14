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

$finalActions = @(
	'<final_actions>',
	'As your last tool action before ending the turn:',
	'1. Read the existing summary only to judge the current context against it and identify stale or inaccurate content, then overwrite the entire file with a fresh summary according to <summary_rules.summary_instruction>. Do not edit or append to the old text. The summary is derived from the existing directives and goals and state of the project, never instructions for what those should be.',
	'2. In your final response, print the selected clauses: <scope>, <turn_gate.question_and_uncertainty_gate>, <turn_gate.action_authorization.core>, <output_contract>.',
	'</final_actions>'
) -join "`n"

function Test-SummaryWrite {
	param([object]$Payload, [string]$ToolName)
	if (@('editor', 'applyPatch', 'apply_patch', 'write_to_file') -notcontains $ToolName) { return $false }
	$params = $null
	if ($null -ne $Payload.postToolUse.parameters) { $params = $Payload.postToolUse.parameters }
	elseif ($null -ne $Payload.tool_result.parameters) { $params = $Payload.tool_result.parameters }
	elseif ($null -ne $Payload.tool_call.input) { $params = $Payload.tool_call.input }
	if ($null -eq $params) { return $false }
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
	$override = if ($env:CLINE_LOCAL_SUMMARY_PATH) { $env:CLINE_LOCAL_SUMMARY_PATH.Trim() } else { '' }
	foreach ($file in $paths) {
		if ($file -match '(^|[\\/])\.cline-summaries[\\/][^\\/]+\.md$') { return $true }
		if ($override -and $file -eq $override) { return $true }
	}
	return $false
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