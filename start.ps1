# Start script: install, test, lint, run server and open monitor
Set-Location -Path "$PSScriptRoot"
npm install
npm test
npm run lint
Start-Process -NoNewWindow -FilePath "powershell" -ArgumentList "-NoExit","-Command","node server.js 2>&1 | Tee-Object server.log" &
Start-Sleep -Seconds 2
Start-Process "http://localhost:3000/monitor"
Write-Host "Server started; logs -> server.log"