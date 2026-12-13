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
$summaryReminder = '<summary_reminder>Follow the summary instruction injected this turn and SUPREME_SYSTEM_DIRECTIVE.summary_instruction; write the summary before the final response if it is not already written.</summary_reminder>'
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
if ($toolName -eq 'submit_and_exit') {
	$anchor = Build-Anchor -Tool $toolName
	if ($anchor) {
		$output = [ordered]@{
			cancel = $false
			contextModification = $anchor
		}
	}
} elseif ($toolName) {
	$sections = @()
	if ($completionTools -contains $toolName) {
		$anchor = Build-Anchor -Tool $toolName
		if ($anchor) { $sections += $anchor }
	}
	$sections += $summaryReminder
	$output = [ordered]@{
		cancel = $false
		contextModification = ($sections -join "`n`n")
	}
}
[Console]::Out.WriteLine((ConvertTo-Json -InputObject $output -Compress))