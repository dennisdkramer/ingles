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
	'As your last two actions before ending the turn:',
	'1. Write the current state summary according to <SUPREME_SYSTEM_DIRECTIVE.summary_instruction>. It is derived from the existing directives and goals and state of the project, never instructions for what those should be.',
	'2. Read <SUPREME_SYSTEM_DIRECTIVE> and print the selected clauses: <scope>, <turn_gate.question_and_uncertainty_gate>, <turn_gate.action_authorization.core>, <output_contract>.',
	'</final_actions>'
) -join "`n"
$toolName = ''
if ($null -ne $payload.postToolUse.toolName) {
	$toolName = [string]$payload.postToolUse.toolName
} elseif ($null -ne $payload.tool_result.name) {
	$toolName = [string]$payload.tool_result.name
}

$output = [ordered]@{}
if ($toolName) {
	$output = [ordered]@{
		cancel = $false
		contextModification = $finalActions
	}
}
[Console]::Out.WriteLine((ConvertTo-Json -InputObject $output -Compress))