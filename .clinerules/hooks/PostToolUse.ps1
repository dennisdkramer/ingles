$inputJson = [Console]::In.ReadToEnd()
if ($inputJson.Trim()) {
	try {
		$null = $inputJson | ConvertFrom-Json -ErrorAction Stop
	} catch {
		[Console]::Error.WriteLine("PostToolUse: invalid JSON on stdin: $($_.Exception.Message)")
		exit 1
	}
}

$output = [ordered]@{
	cancel = $false
	contextModification = '<recency_anchor>STRICT BOUNDARY: touch ONLY explicitly allowed files; never batch instruction reads; no tool restating; cite path:line.</recency_anchor>'
}
[Console]::Out.WriteLine((ConvertTo-Json -InputObject $output -Compress))
