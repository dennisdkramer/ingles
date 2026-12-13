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

$summaryReminder = '<summary_reminder>Follow the summary instruction injected this turn and SUPREME_SYSTEM_DIRECTIVE.summary_instruction; write the summary before the final response if it is not already written.</summary_reminder>'
$anchorPointer = '<recency_anchor>Re-read the start-of-turn K/V anchor: scope, turn_gate.question_and_uncertainty_gate, turn_gate.action_authorization.core, output_contract. The current prompt supersedes the summary; the summary is context, not authorization.</recency_anchor>'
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
		contextModification = ($summaryReminder + "`n`n" + $anchorPointer)
	}
}
[Console]::Out.WriteLine((ConvertTo-Json -InputObject $output -Compress))