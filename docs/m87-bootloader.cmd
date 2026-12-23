@echo off
rem Puts an M87 Pro V2 with factory firmware into its firmware update mode. It writes nothing to the keyboard.
rem Source: https://github.com/kida7/xinmeng-m87-pro-v2
set "SELF=%~f0"
net session >nul 2>&1
if errorlevel 1 (
  powershell -NoProfile -Command "Start-Process -FilePath $env:SELF -Verb RunAs"
  exit /b
)
powershell -NoProfile -ExecutionPolicy Bypass -Command "$s=[IO.File]::ReadAllText($env:SELF); iex $s.Substring($s.IndexOf('#POWER'+'SHELL#'))"
if not defined M87_NO_PAUSE pause
exit /b
#POWERSHELL#
$ErrorActionPreference = 'Stop'
$exe = Join-Path $env:ProgramFiles 'usbipd-win\usbipd.exe'
$magic = [byte[]](0xAA,0x42,0x89,0x5A,0xFF,0x71,0x62,0xCC)
# usbipd prints warnings on stderr, which Windows PowerShell would treat as failures
function Usbipd { $ErrorActionPreference = 'Continue'; & $exe @args 2>$null }
function Find($id) { foreach ($l in (Usbipd list)) { if ($l -match "^\s*(\d+-\d+)\s+$id") { return $Matches[1] } } }
function BE([uint32]$v) { $b = [BitConverter]::GetBytes($v); [Array]::Reverse($b); return ,$b }
function U32($b, $i) { return ([uint32]$b[$i] -shl 24) -bor ([uint32]$b[$i+1] -shl 16) -bor ([uint32]$b[$i+2] -shl 8) -bor [uint32]$b[$i+3] }
function Recv($s, $n) { $b = New-Object byte[] $n; $a = 0; while ($a -lt $n) { $r = $s.Read($b, $a, $n - $a); if ($r -le 0) { throw 'connection closed' }; $a += $r }; return ,$b }
function Setup($s, $dev, $seq, [byte[]]$setup, [byte[]]$data) {
  $m = New-Object IO.MemoryStream
  foreach ($v in 1, $seq, $dev, 0, 0, 0, $data.Length, 0, 0, 0) { $x = BE $v; $m.Write($x, 0, 4) }
  $m.Write($setup, 0, 8); if ($data.Length) { $m.Write($data, 0, $data.Length) }
  $b = $m.ToArray(); $s.Write($b, 0, $b.Length); $h = Recv $s 48
  return [BitConverter]::ToInt32([byte[]]($h[23],$h[22],$h[21],$h[20]), 0)
}
try {
  if (-not (Test-Path $exe)) {
    Write-Host 'This needs the free tool usbipd-win. / Can cong cu mien phi usbipd-win.'
    if ((Read-Host 'Install it now with winget? / Cai bang winget? (y/n)') -ne 'y') { return }
    winget install --exact --id dorssel.usbipd-win
    if (-not (Test-Path $exe)) { throw 'usbipd-win was not installed. Get it from https://github.com/dorssel/usbipd-win/releases' }
  }
  if (Find '0c45:7040') { Write-Host 'Already in update mode. Go back to the web page. / Da o che do nap, quay lai trang web.' -ForegroundColor Green; return }
  $bus = Find '0c45:8006'
  if (-not $bus) { throw 'Keyboard not found. Use the USB cable and set the switch to wired. / Khong thay ban phim: cam day USB, gat cong tac ve che do co day.' }
  Usbipd bind --force --busid $bus | Out-Null
  Start-Sleep 2
  $sent = $null
  try {
    $c = $null
    for ($try = 0; $try -lt 2; $try++) {
      $c = New-Object Net.Sockets.TcpClient('127.0.0.1', 3240); $s = $c.GetStream(); $s.ReadTimeout = 5000
      $q = New-Object byte[] 40; $q[0] = 1; $q[1] = 0x11; $q[2] = 0x80; $q[3] = 3
      $n = [Text.Encoding]::ASCII.GetBytes($bus); [Array]::Copy($n, 0, $q, 8, $n.Length); $s.Write($q, 0, 40)
      try { $r = Recv $s 8; break } catch { $c.Close(); if ($try) { throw 'Windows does not release the keyboard. Close Chrome and Edge, or restart the computer, then run this file again. / Windows chua nha ban phim: dong Chrome, Edge hoac khoi dong lai may roi chay lai file nay.' } }
      # Another program had the keyboard open. Windows lets go of it when it is plugged in again.
      Write-Host 'Unplug the keyboard cable and plug it in again. / Rut day ban phim ra roi cam lai.' -ForegroundColor Yellow
      $gone = $false; $back = $null
      for ($i = 0; $i -lt 120 -and -not $back; $i++) { $now = Find '0c45:8006'; if (-not $now) { $gone = $true } elseif ($gone) { $back = $now }; Start-Sleep -Milliseconds 500 }
      if (-not $back) { throw 'The keyboard was not plugged in again. / Chua thay ban phim duoc cam lai.' }
      if ($back -ne $bus) { throw 'Use the same USB port, then run this file again. / Hay cam lai dung cong USB cu roi chay lai file nay.' }
      Start-Sleep 3
    }
    if (U32 $r 4) { throw "usbipd refused the keyboard ($(U32 $r 4))" }
    $d = Recv $s 312; $dev = ((U32 $d 288) -shl 16) -bor (U32 $d 292)
    [void](Setup $s $dev 1 ([byte[]](0,9,1,0,0,0,0,0)) ([byte[]]@()))
    $data = New-Object byte[] 64; [Array]::Copy($magic, $data, 8)
    $sent = Setup $s $dev 2 ([byte[]](0x21,9,0,3,0,0,64,0)) $data
    Start-Sleep -Milliseconds 1500; $c.Close()
  } finally { Usbipd unbind --busid $bus | Out-Null }
  Write-Host "Command sent (status $sent)."
  for ($i = 0; $i -lt 12; $i++) { if (Find '0c45:7040') { Write-Host 'Ready. Go back to the web page. / Xong, quay lai trang web de nap.' -ForegroundColor Green; return }; Start-Sleep 1 }
  Write-Host 'The keyboard did not change to update mode. Nothing was changed; unplug it and plug it in again.' -ForegroundColor Yellow
  Write-Host 'Ban phim khong vao che do nap. Chua co gi bi thay doi; rut day cam lai.' -ForegroundColor Yellow
} catch { Write-Host "Error / Loi: $($_.Exception.Message)" -ForegroundColor Red }
