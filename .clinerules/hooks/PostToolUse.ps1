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

$override = if ($env:CLINE_LOCAL_SUMMARY_PATH) { $env:CLINE_LOCAL_SUMMARY_PATH.Trim() } else { '' }
$anchorTrigger = @(
	'<anchor_trigger>',
	'The summary is written and the turn is ending. Read <SUPREME_SYSTEM_DIRECTIVES> and print the first sentence of each rule in <anchor_rules>.',
	'</anchor_trigger>'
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
if ($toolName -and (Test-SummaryWrite -Payload $payload -ToolName $toolName)) {
	$output = [ordered]@{
		cancel = $false
		contextModification = $anchorTrigger
	}
}
[Console]::Out.WriteLine((ConvertTo-Json -InputObject $output -Compress))