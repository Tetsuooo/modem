# Gives every desktop shortcut that starts this builder (start.bat), whatever its name, the
# modem website's icon (public\favicon.ico: src/assets/modem.ico in several sizes), and makes
# it start the builder without any window (2026-12-22, Matej: the builder's window "appears as a
# separate window, which is sort of annoying"): the shortcut runs start.bat through
# conhost.exe --headless, Windows' own console host with no window, so all that appears is the
# browser tab. start.bat itself starts the server hidden too (its output: data\.cache\server.log).
# Without -FixOnly (make-shortcut.bat, double-click) it also makes a "modem show builder"
# shortcut if there's none. start.bat runs it with -FixOnly every time the builder starts, so
# a machine gets the icon and the windowless start after a Sync and a restart, with nothing to
# do by hand (2026-10-25: the Surface's shortcut kept its old blank icon).
param([switch]$FixOnly, [string[]]$Desktops) # -Desktops: other folders than the real desktops (for testing)
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$bat = Join-Path $here 'start.bat'
$icon = (Join-Path $here 'public\favicon.ico') + ',0'
$conhost = Join-Path $env:WINDIR 'System32\conhost.exe'
$headlessArgs = "--headless cmd /d /c `"$bat`""
$sh = New-Object -ComObject WScript.Shell
if (-not $Desktops) { $Desktops = @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('CommonDesktopDirectory')) }
$folders = @($Desktops | Where-Object { $_ -and (Test-Path $_) } | Select-Object -Unique)
$found = 0
$changed = 0
# the shortcut starting the builder the windowless way
function Set-Windowless($lnk) {
  $lnk.TargetPath = $conhost
  $lnk.Arguments = $headlessArgs
  $lnk.WorkingDirectory = $here
  $lnk.IconLocation = $icon
  $lnk.WindowStyle = 7
}
foreach ($d in $folders) {
  Get-ChildItem -LiteralPath $d -Filter *.lnk -ErrorAction SilentlyContinue | ForEach-Object {
    $lnk = $sh.CreateShortcut($_.FullName)
    $old = [string]::Equals($lnk.TargetPath, $bat, [StringComparison]::OrdinalIgnoreCase)
    $windowless = [string]::Equals($lnk.TargetPath, $conhost, [StringComparison]::OrdinalIgnoreCase) -and
      ($lnk.Arguments.IndexOf($bat, [StringComparison]::OrdinalIgnoreCase) -ge 0)
    if ($old -or $windowless) {
      $found++
      if ($old -or $lnk.IconLocation -ne $icon -or $lnk.Arguments -ne $headlessArgs) {
        Set-Windowless $lnk
        try { $lnk.Save(); $changed++; Write-Host "Set (icon, no window): $($_.FullName)" } catch { Write-Host "Couldn't change $($_.FullName): $($_.Exception.Message)" }
      }
    }
  }
}
if (-not $FixOnly -and $found -eq 0) {
  $path = Join-Path $folders[0] 'modem show builder.lnk'
  $lnk = $sh.CreateShortcut($path)
  Set-Windowless $lnk
  $lnk.Description = 'modem show builder'
  $lnk.Save()
  $changed++
  Write-Host "Shortcut made: $path"
}
# Explorer keeps an icon cache: have it draw the new icon now
if ($changed) { Start-Process -FilePath "$env:WINDIR\System32\ie4uinit.exe" -ArgumentList '-show' -WindowStyle Hidden }
if (-not $FixOnly) { Write-Host "Shortcut(s) starting the builder: $([Math]::Max($found, 1)) - all with the modem icon, starting it without a window." }
