param([string]$Path)
$ws = New-Object -ComObject WScript.Shell
Start-Sleep -Milliseconds 800
$ws.SendKeys($Path)
Start-Sleep -Milliseconds 800
$ws.SendKeys('{ENTER}')
