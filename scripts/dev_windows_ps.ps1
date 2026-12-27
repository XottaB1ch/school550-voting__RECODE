$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath("$PSScriptRoot/..")
$x="$env:SystemRoot\System32\OpenSSH\ssh.exe";$n=(Get-Command node.exe).Source;$b="$root/backend";$f="$root/frontend"
$jobs=[Collections.Generic.List[Diagnostics.Process]]::new()
function Test-DevPort($port){$c=[Net.Sockets.TcpClient]::new();try{return $c.ConnectAsync('127.0.0.1',$port).Wait(200)-and$c.Connected}catch{return $false}finally{$c.Dispose()}}
function Assert-DevRunning{foreach($p in $jobs){if($p.HasExited){throw "Process $($p.Id) stopped (exit $($p.ExitCode))"}}}
function Start-DevService($exe,$cmd,$dir,$port,$vars=@{}){
$i=[Diagnostics.ProcessStartInfo]::new($exe,$cmd);$i.UseShellExecute=$false;$i.WorkingDirectory=$dir
foreach($k in $vars.Keys){$i.EnvironmentVariables[$k]=$vars[$k]}
$jobs.Add([Diagnostics.Process]::Start($i));$i.EnvironmentVariables.Remove('VOTING_SSH_PASSWORD')
$end=[DateTime]::UtcNow.AddSeconds(30);do{Assert-DevRunning;if(Test-DevPort $port){return};Start-Sleep -Milliseconds 250}while([DateTime]::UtcNow-lt$end);throw "Timeout: localhost:$port"}
foreach($file in $x,"$b/.env"){if(!(Test-Path -LiteralPath $file -PathType Leaf)){throw "Missing $file"}}
foreach($port in 3306,3000,5173){if(Test-DevPort $port){throw "Port $port is busy"}}
foreach($dir in $b,$f){if(!(Test-Path "$dir/node_modules")-or($dir-eq$b-and!(Test-Path "$b/node_modules/sharp"))){npm.cmd --prefix $dir ci --include=dev;if($LASTEXITCODE){throw "npm ci failed: $dir"}}}
Write-Warning 'Live VPS database: votes and admin actions affect real data.'
$s=Read-Host 'SSH (username@address/password)' -AsSecureString;$h="$env:TEMP/$([guid]::NewGuid()).cmd"
try{
$u,$w=[Net.NetworkCredential]::new('',$s).Password -split '/',2
if(!$w-or$u-notmatch'^[a-z_][a-z0-9_.-]*@[a-z0-9][a-z0-9.-]*$'){throw 'Expected username@address/password'}
[IO.File]::WriteAllText($h,'@powershell.exe -NoProfile -NonInteractive -Command "[Console]::OutputEncoding=[Text.UTF8Encoding]::new();[Console]::WriteLine($env:VOTING_SSH_PASSWORD)"')
Start-DevService $x "-NT -oStrictHostKeyChecking=yes -oExitOnForwardFailure=yes -oConnectTimeout=12 -oServerAliveInterval=15 -oServerAliveCountMax=3 -oNumberOfPasswordPrompts=1 -oPreferredAuthentications=password -L 127.0.0.1:3306:127.0.0.1:3306 $u" $root 3306 @{SSH_ASKPASS=$h;SSH_ASKPASS_REQUIRE='force';DISPLAY='dev';VOTING_SSH_PASSWORD=$w}
$w=$null;Push-Location -LiteralPath $b
try{
npm.cmd run prisma:generate;if($LASTEXITCODE){throw 'Prisma generation failed'}
@'
import 'dotenv/config';const u=new URL(process.env.DATABASE_URL)
if(!['localhost','127.0.0.1'].includes(u.hostname)||Number(u.port||3306)!==3306)throw Error('Expected localhost:3306')
const {prisma}=await import('./src/db/prisma.ts');try{await prisma.$queryRaw`SELECT 1`}catch{process.exitCode=1}finally{await prisma.$disconnect()}
'@ | node.exe --import tsx --input-type=module
if($LASTEXITCODE){throw 'MySQL connection failed. Check backend/.env and remote MySQL.'}
}finally{Pop-Location}
Start-DevService $n 'node_modules/tsx/dist/cli.mjs watch src/index.ts' $b 3000 @{PORT='3000';DEV_LOOPBACK='1'}
Start-DevService $n 'node_modules/vite/bin/vite.js --open http://localhost:5173/' $f 5173
Write-Host "http://localhost:5173/`nhttp://admin.localhost:5173/`nhttp://results.localhost:5173/`nCtrl+C to stop"
while($true){Assert-DevRunning;Start-Sleep -Milliseconds 500}
}finally{
$w=$null;$s.Dispose();$jobs.Reverse()
foreach($p in $jobs){if(!$p.HasExited){taskkill.exe /PID $p.Id /T /F 2>$null | Out-Null};$p.Dispose()}
[IO.File]::Delete($h)}