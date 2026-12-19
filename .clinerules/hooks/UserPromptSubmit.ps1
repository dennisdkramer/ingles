param()

$ErrorActionPreference = 'Stop'

$inputJson = [Console]::In.ReadToEnd()
$inputFile = [System.IO.Path]::GetTempFileName()
$nodeOut = [System.IO.Path]::GetTempFileName()
$nodeErr = [System.IO.Path]::GetTempFileName()
$pythonOut = [System.IO.Path]::GetTempFileName()
$pythonErr = [System.IO.Path]::GetTempFileName()

try {
    [System.IO.File]::WriteAllText($inputFile, $inputJson, [System.Text.UTF8Encoding]::new($false))

    $nodeHook = Join-Path $PSScriptRoot 'UserPromptSubmit'
    $nodeProcess = Start-Process -FilePath 'node' -ArgumentList ('"' + $nodeHook + '"') -RedirectStandardInput $inputFile -RedirectStandardOutput $nodeOut -RedirectStandardError $nodeErr -NoNewWindow -Wait -PassThru

    $stateHook = Join-Path $PSScriptRoot 'state_hook.py'
    if (Test-Path -LiteralPath $stateHook) {
        $python = Get-Command python -ErrorAction SilentlyContinue
        if ($null -ne $python) {
            try {
                Start-Process -FilePath $python.Source -ArgumentList ('"' + $stateHook + '" --user-prompt-submit') -RedirectStandardInput $inputFile -RedirectStandardOutput $pythonOut -RedirectStandardError $pythonErr -NoNewWindow -Wait -PassThru | Out-Null
            } catch {
                [Console]::Error.Write("UserPromptSubmit: state hook failed: " + $_.Exception.Message + [Environment]::NewLine)
            }
        } else {
            [Console]::Error.Write("UserPromptSubmit: python not found; state hook skipped" + [Environment]::NewLine)
        }
    }

    [Console]::Out.Write([System.IO.File]::ReadAllText($nodeOut))
    $errorText = [System.IO.File]::ReadAllText($nodeErr)
    if (Test-Path -LiteralPath $pythonErr) {
        $pythonErrorText = [System.IO.File]::ReadAllText($pythonErr)
        if ($pythonErrorText) { $errorText += $pythonErrorText }
    }
    if ($errorText) { [Console]::Error.Write($errorText) }
    exit $nodeProcess.ExitCode
} finally {
    Remove-Item -LiteralPath $inputFile, $nodeOut, $nodeErr, $pythonOut, $pythonErr -Force -ErrorAction SilentlyContinue
}