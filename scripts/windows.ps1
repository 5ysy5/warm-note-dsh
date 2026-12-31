[CmdletBinding()]
param(
  [ValidateSet('verify','install','update','backup','rollback','uninstall')]
  [string]$Action='verify',
  [string]$Harness,
  [string]$BackupId
)
$ErrorActionPreference='Stop'
if(!$IsWindows -or $PSVersionTable.PSVersion.Major -lt 7){throw 'Use PowerShell 7 on Windows'}
$homeDir=if($env:DSH_HOME){$env:DSH_HOME}else{Join-Path $HOME '.dsh'}
if(![IO.Path]::IsPathFullyQualified($homeDir)){throw 'DSH_HOME must be an absolute directory'}
$profileDir=Join-Path $homeDir 'profiles/desktop'
$source=Join-Path $PSScriptRoot '../assets/window-tea-theme'
$name='dsh-window-tea-theme'
$installed=Join-Path $profileDir "node_modules/$name"
$backups=Join-Path $homeDir 'backups/warm-note'
$files='package.json','client.js','index.js','cordis.patch.yml','ASSET-NOTICE.md','LICENSE'
function Read-TeaManifest($dir) {
  Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $dir 'package.json') | ConvertFrom-Json
}
function Get-TeaHashes($dir) {
  foreach($file in $files){
    $item=Get-Item -LiteralPath (Join-Path $dir $file)
    if($item.PSIsContainer -or $item.LinkType){throw "Expected a regular file: $file"}
    (Get-FileHash -Algorithm SHA256 -LiteralPath $item.FullName).Hash
  }
}
function Copy-TeaPackage($from,$to){
  $expected=(Get-TeaHashes $from) -join ','
  foreach($file in $files){Copy-Item -LiteralPath (Join-Path $from $file) -Destination $to}
  if($expected -ne ((Get-TeaHashes $to) -join ',')){throw 'Package changed during copy'}
}
function Test-TeaPackage($dir){
  if((Read-TeaManifest $dir).name -ne $name){throw 'Unexpected package name'}
  if((Get-TeaHashes $dir) -join ',' -ne ((Get-TeaHashes $installed) -join ',')){throw 'Installed package mismatch'}
  $config=Read-TeaManifest $profileDir
  if(!$config.dependencies.$name -or ($null -ne $config.dsh.profile.bundles -and $name -notin $config.dsh.profile.bundles)){throw 'Missing desktop bundle'}
  Write-Host "Verified desktop $((Read-TeaManifest $dir).version) and six file hashes"
}
function Save-TeaBackup {
  $id=Get-Date -Format 'yyyyMMdd-HHmmss-fff'
  $dir=Join-Path $backups $id
  $pkg=Join-Path $dir 'package'
  New-Item -ItemType Directory -Path $pkg | Out-Null
  foreach($file in 'package.json','pnpm-lock.yaml','pnpm-workspace.yaml'){
    $path=Join-Path $profileDir $file
    if(Test-Path -LiteralPath $path){Copy-Item -LiteralPath $path -Destination $dir}
  }
  if(Test-Path -LiteralPath $installed){
    if((Read-TeaManifest $installed).name -ne $name){throw 'Unexpected installed package'}
    Copy-TeaPackage $installed $pkg
    Get-TeaHashes $pkg | Set-Content -Encoding ASCII -LiteralPath (Join-Path $dir 'hashes.txt')
  }
  Write-Host "Backup $id"
  return $dir
}
function Install-TeaPackage($pkg){
  $cache=Join-Path $homeDir 'local-bundles/warm-note'
  New-Item -ItemType Directory -Force -Path $cache | Out-Null
  # A backup directory can contain unrelated files. Archive only verified entries.
  # Windows tar may convert Unicode arguments through the system code page.
  # Use the package parent as the working directory and stream binary stdout.
  $archive=Join-Path $snapshot ('bundle-'+[guid]::NewGuid().ToString('N')+'.tgz')
  $info=[Diagnostics.ProcessStartInfo]::new()
  $info.FileName=(Get-Command tar.exe -CommandType Application | Select-Object -First 1).Source
  $info.WorkingDirectory=Split-Path $pkg
  $info.UseShellExecute=$false
  $info.RedirectStandardOutput=$true
  $info.CreateNoWindow=$true
  $info.ArgumentList.Add('-czf')
  $info.ArgumentList.Add('-')
  foreach($file in $files){$info.ArgumentList.Add("package/$file")}
  $output=[IO.File]::Open($archive,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write)
  try{
    $tar=[Diagnostics.Process]::Start($info)
    try{
      $tar.StandardOutput.BaseStream.CopyTo($output)
      $tar.WaitForExit()
      if($tar.ExitCode){throw 'Archive failed'}
    }finally{$tar.Dispose()}
  }finally{$output.Dispose()}
  $hash=(Get-FileHash -LiteralPath $archive).Hash
  $bundle=Join-Path $cache "$name-$hash.tgz"
  if(!(Test-Path -LiteralPath $bundle)){Copy-Item -LiteralPath $archive -Destination $bundle}
  if((Get-FileHash -LiteralPath $bundle).Hash -ne $hash){throw 'Cache mismatch'}
  $script:mutationStarted=$true
  & $cli plugin --profile desktop add $bundle --offline
  if($LASTEXITCODE){throw 'Installation failed'}
  Test-TeaPackage $pkg
}
function Remove-TeaPackage {
  $script:mutationStarted=$true
  & $cli plugin --profile desktop remove $name
  $after=Read-TeaManifest $profileDir
  if($LASTEXITCODE -or $after.dependencies.$name -or $name -in $after.dsh.profile.bundles){throw 'Removal failed'}
}
if($Action -eq 'verify'){Test-TeaPackage $source;return}
function Assert-TeaDesktopClosed {
  if(Get-Process -Name 'DeepSeek Harness' -ErrorAction SilentlyContinue){throw 'Exit Harness before changing the desktop profile'}
}
function Invoke-TeaMaintenance {
$config=Read-TeaManifest $profileDir
if($Action -eq 'backup'){Save-TeaBackup;return}
Assert-TeaDesktopClosed
if(!$Harness){
  $paths=@("$env:LOCALAPPDATA/Programs/deepseek-harness/DeepSeek Harness.exe","$env:ProgramFiles/deepseek-harness/DeepSeek Harness.exe")
  foreach($key in 'HKCU:','HKLM:'){
    $paths+=Get-ItemProperty "$key\Software\Microsoft\Windows\CurrentVersion\Uninstall\*" -ErrorAction SilentlyContinue |
      Where-Object {$_.DisplayName -like 'DeepSeek Harness*' -and $_.InstallLocation} |
      ForEach-Object {Join-Path $_.InstallLocation 'DeepSeek Harness.exe'}
  }
  $matchesFound=@($paths | Where-Object {$_ -and (Test-Path -LiteralPath $_ -PathType Leaf)} |
    ForEach-Object {(Get-Item -LiteralPath $_).FullName} | Sort-Object -Unique)
  if($matchesFound.Count -ne 1){throw 'Specify -Harness with one installed DeepSeek Harness.exe path'}
  $Harness=$matchesFound[0]
}
if(!$Harness -or !(Test-Path -LiteralPath $Harness -PathType Leaf)){throw 'Specify -Harness with the full executable path'}
$Harness=(Get-Item -LiteralPath $Harness).FullName
if((Split-Path $Harness -Leaf) -ne 'DeepSeek Harness.exe'){throw 'Expected DeepSeek Harness.exe'}
$cli=Join-Path (Split-Path $Harness) 'resources/runtime/cli/bin/dsh.cmd'
if(!(Test-Path -LiteralPath $cli)){throw 'Missing desktop CLI'}
if($Action -eq 'rollback'){
  if($BackupId -notmatch '^\d{8}-\d{6}-\d{3}$'){throw 'Specify a backup ID'}
  $prior=Join-Path $backups $BackupId
  $pkg=Join-Path $prior 'package'
  if((Get-TeaHashes $pkg) -join ',' -ne ((Get-Content -LiteralPath (Join-Path $prior 'hashes.txt')) -join ',')){throw 'Backup mismatch'}
  if((Read-TeaManifest $pkg).name -ne $name){throw 'Unexpected backup'}
}
if($Action -in 'install','update'){
  & node (Join-Path $PSScriptRoot 'diagnose.mjs') --profile desktop --harness $Harness
  if($LASTEXITCODE){throw 'Preflight failed'}
  if((Read-TeaManifest $source).name -ne $name){throw 'Unexpected source'}
}
$hadTheme=Test-Path -LiteralPath $installed
if(!$hadTheme -and ($config.dependencies.$name -or $Action -in 'update','uninstall')){throw 'Missing installed package'}
if($hadTheme -and $Action -in 'install','update' -and $config.dependencies.$name -and
  ($null -eq $config.dsh.profile.bundles -or $name -in $config.dsh.profile.bundles) -and
  ((Get-TeaHashes $source) -join ',') -eq ((Get-TeaHashes $installed) -join ',')){
  Test-TeaPackage $source
  return
}
Assert-TeaDesktopClosed
$snapshot=Save-TeaBackup
if($Action -in 'install','update'){
  $pkg=Join-Path $snapshot 'incoming/package'
  New-Item -ItemType Directory -Path $pkg | Out-Null
  Copy-TeaPackage $source $pkg
}
$script:mutationStarted=$false
try{
  if($Action -eq 'uninstall'){Remove-TeaPackage}else{Install-TeaPackage $pkg}
}catch{
  $failure=$_
  if(!$script:mutationStarted){throw}
  try{
    if($hadTheme){Install-TeaPackage (Join-Path $snapshot 'package')}
    elseif((Read-TeaManifest $profileDir).dependencies.$name){Remove-TeaPackage}
  }catch{throw "Operation failed: $failure. Recovery failed: $_. Backup: $snapshot"}
  throw $failure
}
}

# Exclusive access only for this desktop profile. The OS releases the handle on exit.
$lockPath=Join-Path $profileDir '.warm-note.lock'
try{
  $lock=[IO.File]::Open($lockPath,[IO.FileMode]::OpenOrCreate,[IO.FileAccess]::ReadWrite,[IO.FileShare]::None)
}catch [IO.IOException]{throw "Cannot lock desktop profile for maintenance: $_"}
try{Invoke-TeaMaintenance}finally{$lock.Dispose()}
