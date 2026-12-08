# Run Blender 4.2 LTS (Microsoft Store install) headless with a script; all arguments pass through.
#   powershell -NoProfile -File 3d-source/scripts/blender.ps1 3d-source/scripts/build_room.py -- --render out.png
# The Store exe under WindowsApps is not directly executable; the per-user app-execution alias is.
$exe = Join-Path $env:LOCALAPPDATA 'Microsoft\WindowsApps\BlenderFoundation.Blender4.2LTS_ppwjx1n5r4v9t\blender-launcher.exe'
if (-not (Test-Path $exe)) { Write-Error "Blender launcher alias not found: $exe"; exit 2 }
if ($args.Count -lt 1) { Write-Error 'usage: blender.ps1 <script.py> [-- options]'; exit 2 }
$log = Join-Path $env:TEMP ('blender-' + [guid]::NewGuid().ToString() + '.log')
$err = "$log.err"
$env:CRIMSON_LOG = "$log.py"
$argsList = @('-b', '--factory-startup', '--python-exit-code', '1', '--python', $args[0]) + ($args | Select-Object -Skip 1)
$p = Start-Process -FilePath $exe -ArgumentList $argsList -Wait -NoNewWindow -PassThru -RedirectStandardOutput $log -RedirectStandardError $err
Get-Content $log, $err, "$log.py" -ErrorAction SilentlyContinue | Where-Object { $_ -notmatch '^Fra:' }
Remove-Item $log, $err, "$log.py" -ErrorAction SilentlyContinue
exit $p.ExitCode
