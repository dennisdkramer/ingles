param(
    [Parameter(Mandatory = $true)]
    [string]$Hook
)

$ErrorActionPreference = 'Stop'
$inputJson = [Console]::In.ReadToEnd()
$inputFile = [System.IO.Path]::GetTempFileName()
$outputFile = [System.IO.Path]::GetTempFileName()
$errorFile = [System.IO.Path]::GetTempFileName()

try {
    [System.IO.File]::WriteAllText($inputFile, $inputJson, [System.Text.UTF8Encoding]::new($false))
    $process = Start-Process -FilePath 'node' -ArgumentList ('"' + $Hook + '"') -RedirectStandardInput $inputFile -RedirectStandardOutput $outputFile -RedirectStandardError $errorFile -NoNewWindow -Wait -PassThru
    [Console]::Out.Write([System.IO.File]::ReadAllText($outputFile))
    [Console]::Error.Write([System.IO.File]::ReadAllText($errorFile))
    exit $process.ExitCode
} finally {
    Remove-Item -LiteralPath $inputFile, $outputFile, $errorFile -Force -ErrorAction SilentlyContinue
}
exit 0