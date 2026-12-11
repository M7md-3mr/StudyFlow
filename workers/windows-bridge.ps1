param(
  [int]$SelfPid = 0
)

if ($SelfPid -eq 0 -and $env:STUDYFLOW_SELF_PID) {
  try { $SelfPid = [int]$env:STUDYFLOW_SELF_PID } catch {}
}

$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
[Console]::InputEncoding = [System.Text.Encoding]::UTF8

Add-Type -AssemblyName System.Runtime.WindowsRuntime
Add-Type -AssemblyName System.Drawing

$csharp = @'
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;

public class StudyFlowNative {
  [DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);
  [DllImport("user32.dll")] public static extern uint MapVirtualKey(uint uCode, uint uMapType);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();

  public static void SendMediaKey(byte vk) {
    byte scan = (byte)MapVirtualKey(vk, 0);
    keybd_event(vk, scan, 0x0001, UIntPtr.Zero);
    keybd_event(vk, scan, 0x0001 | 0x0002, UIntPtr.Zero);
  }
}

[Guid("BCDE0395-E52F-467C-8E3D-C4579291692E"), ComImport]
public class SFMMDeviceEnumerator {}

[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface ISFMMDeviceEnumerator {
  [PreserveSig] int EnumAudioEndpoints(int dataFlow, int stateMask, out IntPtr ppDevices);
  [PreserveSig] int GetDefaultAudioEndpoint(int dataFlow, int role, out ISFMMDevice ppDevice);
}

[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface ISFMMDevice {
  [PreserveSig] int Activate(ref Guid iid, int dwClsCtx, IntPtr pActivationParams, [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface);
}

[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface ISFAudioEndpointVolume {
  [PreserveSig] int RegisterControlChangeNotify(IntPtr pNotify);
  [PreserveSig] int UnregisterControlChangeNotify(IntPtr pNotify);
  [PreserveSig] int GetChannelCount(out uint pnChannelCount);
  [PreserveSig] int SetMasterVolumeLevel(float fLevelDB, ref Guid pguidEventContext);
  [PreserveSig] int SetMasterVolumeLevelScalar(float fLevel, ref Guid pguidEventContext);
  [PreserveSig] int GetMasterVolumeLevel(out float pfLevelDB);
  [PreserveSig] int GetMasterVolumeLevelScalar(out float pfLevel);
  [PreserveSig] int SetChannelVolumeLevel(uint nChannel, float fLevelDB, ref Guid pguidEventContext);
  [PreserveSig] int SetChannelVolumeLevelScalar(uint nChannel, float fLevel, ref Guid pguidEventContext);
  [PreserveSig] int GetChannelVolumeLevel(uint nChannel, out float pfLevelDB);
  [PreserveSig] int GetChannelVolumeLevelScalar(uint nChannel, out float pfLevel);
  [PreserveSig] int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, ref Guid pguidEventContext);
  [PreserveSig] int GetMute(out bool pbMute);
}

[Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface ISFAudioSessionManager2 {
  [PreserveSig] int GetAudioSessionControl(IntPtr AudioSessionGuid, uint StreamFlags, out IntPtr SessionControl);
  [PreserveSig] int GetSimpleAudioVolume(IntPtr AudioSessionGuid, uint StreamFlags, out IntPtr AudioVolume);
  [PreserveSig] int GetSessionEnumerator(out ISFAudioSessionEnumerator SessionEnum);
}

[Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface ISFAudioSessionEnumerator {
  [PreserveSig] int GetCount(out int SessionCount);
  [PreserveSig] int GetSession(int SessionCount, out ISFAudioSessionControl2 Session);
}

[Guid("bfb7ff88-7239-4fc9-8fa2-07c950be9c6d"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface ISFAudioSessionControl2 {
  [PreserveSig] int GetState(out int pRetVal);
  [PreserveSig] int GetDisplayName([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
  [PreserveSig] int SetDisplayName([MarshalAs(UnmanagedType.LPWStr)] string Value, ref Guid EventContext);
  [PreserveSig] int GetIconPath([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
  [PreserveSig] int SetIconPath([MarshalAs(UnmanagedType.LPWStr)] string Value, ref Guid EventContext);
  [PreserveSig] int GetGroupingParam(out Guid pRetVal);
  [PreserveSig] int SetGroupingParam(ref Guid Override, ref Guid EventContext);
  [PreserveSig] int RegisterAudioSessionNotification(IntPtr NewNotifications);
  [PreserveSig] int UnregisterAudioSessionNotification(IntPtr NewNotifications);
  [PreserveSig] int GetSessionIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
  [PreserveSig] int GetSessionInstanceIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
  [PreserveSig] int GetProcessId(out uint pRetVal);
  [PreserveSig] int IsSystemSoundsSession();
  [PreserveSig] int SetDuckingPreference(bool optOut);
}

[Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface ISFSimpleAudioVolume {
  [PreserveSig] int SetMasterVolume(float fLevel, ref Guid EventContext);
  [PreserveSig] int GetMasterVolume(out float pfLevel);
  [PreserveSig] int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, ref Guid EventContext);
  [PreserveSig] int GetMute(out bool pbMute);
}

public class StudyFlowAudio {
  public class AppAudioInfo {
    public int Pid;
    public string ProcessName;
    public int Volume;
    public bool Muted;
    public bool Active;
  }

  public class AudioSnapshot {
    public int MasterVolume;
    public bool MasterMuted;
    public List<AppAudioInfo> Apps;
  }

  private static ISFMMDevice GetDefaultDevice() {
    try {
      var enumerator = (ISFMMDeviceEnumerator)(new SFMMDeviceEnumerator());
      ISFMMDevice device;
      if (enumerator.GetDefaultAudioEndpoint(0, 1, out device) == 0) return device;
    } catch {}
    return null;
  }

  public static AudioSnapshot GetSnapshot(int excludePid) {
    var snap = new AudioSnapshot { MasterVolume = 100, MasterMuted = false, Apps = new List<AppAudioInfo>() };
    var device = GetDefaultDevice();
    if (device == null) return snap;

    try {
      Guid epvId = typeof(ISFAudioEndpointVolume).GUID;
      object epvObj;
      if (device.Activate(ref epvId, 23, IntPtr.Zero, out epvObj) == 0 && epvObj != null) {
        var epv = (ISFAudioEndpointVolume)epvObj;
        float vol;
        bool muted;
        if (epv.GetMasterVolumeLevelScalar(out vol) == 0) snap.MasterVolume = (int)Math.Round(vol * 100f);
        if (epv.GetMute(out muted) == 0) snap.MasterMuted = muted;
      }
    } catch {}

    try {
      Guid mgrId = typeof(ISFAudioSessionManager2).GUID;
      object mgrObj;
      if (device.Activate(ref mgrId, 23, IntPtr.Zero, out mgrObj) == 0 && mgrObj != null) {
        var mgr = (ISFAudioSessionManager2)mgrObj;
        ISFAudioSessionEnumerator sessEnum;
        if (mgr.GetSessionEnumerator(out sessEnum) == 0 && sessEnum != null) {
          int count;
          sessEnum.GetCount(out count);
          var byProc = new Dictionary<string, AppAudioInfo>(StringComparer.OrdinalIgnoreCase);
          for (int i = 0; i < count; i++) {
            ISFAudioSessionControl2 ctl;
            if (sessEnum.GetSession(i, out ctl) != 0 || ctl == null) continue;
            if (ctl.IsSystemSoundsSession() == 0) continue;
            int st;
            ctl.GetState(out st); // 0=Inactive, 1=Active, 2=Expired
            if (st == 2) continue;
            uint pid;
            ctl.GetProcessId(out pid);
            if (pid == 0 || (int)pid == excludePid) continue;
            string pname = "";
            try { pname = Process.GetProcessById((int)pid).ProcessName; } catch {}
            if (string.IsNullOrEmpty(pname) || string.Equals(pname, "StudyFlow", StringComparison.OrdinalIgnoreCase)) continue;
            var sv = ctl as ISFSimpleAudioVolume;
            float lvl = 1f;
            bool m = false;
            if (sv != null) {
              sv.GetMasterVolume(out lvl);
              sv.GetMute(out m);
            }
            AppAudioInfo existing;
            if (!byProc.TryGetValue(pname, out existing)) {
              byProc[pname] = new AppAudioInfo {
                Pid = (int)pid,
                ProcessName = pname,
                Volume = (int)Math.Round(lvl * 100f),
                Muted = m,
                Active = (st == 1)
              };
            } else {
              if (st == 1) {
                existing.Active = true;
                existing.Pid = (int)pid;
                existing.Volume = (int)Math.Round(lvl * 100f);
                existing.Muted = m;
              }
            }
          }
          foreach (var kv in byProc) snap.Apps.Add(kv.Value);
        }
      }
    } catch {}

    return snap;
  }

  public static void SetMasterVolume(int percent) {
    var device = GetDefaultDevice();
    if (device == null) return;
    try {
      Guid epvId = typeof(ISFAudioEndpointVolume).GUID;
      object epvObj;
      if (device.Activate(ref epvId, 23, IntPtr.Zero, out epvObj) == 0 && epvObj != null) {
        var epv = (ISFAudioEndpointVolume)epvObj;
        Guid ctx = Guid.Empty;
        float scalar = Math.Max(0f, Math.Min(1f, percent / 100f));
        epv.SetMasterVolumeLevelScalar(scalar, ref ctx);
        if (scalar > 0f) epv.SetMute(false, ref ctx);
      }
    } catch {}
  }

  public static void SetMasterMute(bool muted) {
    var device = GetDefaultDevice();
    if (device == null) return;
    try {
      Guid epvId = typeof(ISFAudioEndpointVolume).GUID;
      object epvObj;
      if (device.Activate(ref epvId, 23, IntPtr.Zero, out epvObj) == 0 && epvObj != null) {
        var epv = (ISFAudioEndpointVolume)epvObj;
        Guid ctx = Guid.Empty;
        epv.SetMute(muted, ref ctx);
      }
    } catch {}
  }

  public static void SetAppVolume(string processName, int pid, int percent) {
    var device = GetDefaultDevice();
    if (device == null) return;
    try {
      Guid mgrId = typeof(ISFAudioSessionManager2).GUID;
      object mgrObj;
      if (device.Activate(ref mgrId, 23, IntPtr.Zero, out mgrObj) != 0 || mgrObj == null) return;
      var mgr = (ISFAudioSessionManager2)mgrObj;
      ISFAudioSessionEnumerator sessEnum;
      if (mgr.GetSessionEnumerator(out sessEnum) != 0 || sessEnum == null) return;
      int count;
      sessEnum.GetCount(out count);
      float scalar = Math.Max(0f, Math.Min(1f, percent / 100f));
      Guid ctx = Guid.Empty;
      for (int i = 0; i < count; i++) {
        ISFAudioSessionControl2 ctl;
        if (sessEnum.GetSession(i, out ctl) != 0 || ctl == null) continue;
        uint spid;
        ctl.GetProcessId(out spid);
        string spname = "";
        try { spname = Process.GetProcessById((int)spid).ProcessName; } catch {}
        bool match = (pid > 0 && (int)spid == pid) ||
          (!string.IsNullOrEmpty(processName) && string.Equals(spname, processName, StringComparison.OrdinalIgnoreCase));
        if (match) {
          var sv = ctl as ISFSimpleAudioVolume;
          if (sv != null) {
            sv.SetMasterVolume(scalar, ref ctx);
            if (scalar > 0f) sv.SetMute(false, ref ctx);
          }
        }
      }
    } catch {}
  }

  public static void SetAppMute(string processName, int pid, bool muted) {
    var device = GetDefaultDevice();
    if (device == null) return;
    try {
      Guid mgrId = typeof(ISFAudioSessionManager2).GUID;
      object mgrObj;
      if (device.Activate(ref mgrId, 23, IntPtr.Zero, out mgrObj) != 0 || mgrObj == null) return;
      var mgr = (ISFAudioSessionManager2)mgrObj;
      ISFAudioSessionEnumerator sessEnum;
      if (mgr.GetSessionEnumerator(out sessEnum) != 0 || sessEnum == null) return;
      int count;
      sessEnum.GetCount(out count);
      Guid ctx = Guid.Empty;
      for (int i = 0; i < count; i++) {
        ISFAudioSessionControl2 ctl;
        if (sessEnum.GetSession(i, out ctl) != 0 || ctl == null) continue;
        uint spid;
        ctl.GetProcessId(out spid);
        string spname = "";
        try { spname = Process.GetProcessById((int)spid).ProcessName; } catch {}
        bool match = (pid > 0 && (int)spid == pid) ||
          (!string.IsNullOrEmpty(processName) && string.Equals(spname, processName, StringComparison.OrdinalIgnoreCase));
        if (match) {
          var sv = ctl as ISFSimpleAudioVolume;
          if (sv != null) sv.SetMute(muted, ref ctx);
        }
      }
    } catch {}
  }
}
'@

Add-Type -TypeDefinition $csharp
try { [StudyFlowNative]::SetProcessDPIAware() | Out-Null } catch {}

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]

function AwaitWinRT($WinRtTask, $ResultType) {
  $netTask = $asTaskGeneric.MakeGenericMethod($ResultType).Invoke($null, @($WinRtTask))
  $netTask.Wait(-1) | Out-Null
  return $netTask.Result
}

$script:mgr = $null
try {
  [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime] | Out-Null
  $script:mgr = AwaitWinRT ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
} catch {}

$script:lastMediaJson = ""
$script:lastAudioJson = ""
$script:selectedSessionId = ""

try {
  [Windows.Storage.StorageFile, Windows.Storage, ContentType=WindowsRuntime] | Out-Null
  [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics.Imaging, ContentType=WindowsRuntime] | Out-Null
  [Windows.Graphics.Imaging.SoftwareBitmap, Windows.Graphics.Imaging, ContentType=WindowsRuntime] | Out-Null
  [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType=WindowsRuntime] | Out-Null
  [Windows.Media.Ocr.OcrResult, Windows.Foundation, ContentType=WindowsRuntime] | Out-Null
  [Windows.Globalization.Language, Windows.Globalization, ContentType=WindowsRuntime] | Out-Null
} catch {}

function Emit-Json($obj) {
  try {
    $json = $obj | ConvertTo-Json -Compress -Depth 6
    [Console]::Out.WriteLine($json)
    [Console]::Out.Flush()
  } catch {}
}

function Emit-OcrLanguages {
  $list = [System.Collections.Generic.List[object]]::new()
  try {
    foreach ($l in [Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages) {
      $list.Add(@{ tag = "" + $l.LanguageTag; name = "" + $l.DisplayName })
    }
  } catch {}
  Emit-Json @{ type = "OCR_LANGS"; languages = $list }
}

function Invoke-CaptureScreen($reqId, $x, $y, $w, $h, $outPath) {
  try {
    $iw = [math]::Max(1, [int]$w)
    $ih = [math]::Max(1, [int]$h)
    $bmp = New-Object System.Drawing.Bitmap($iw, $ih, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    try {
      $g.CopyFromScreen([int]$x, [int]$y, 0, 0, ([System.Drawing.Size]::new($iw, $ih)), [System.Drawing.CopyPixelOperation]::SourceCopy)
      $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
    } finally {
      $g.Dispose()
      $bmp.Dispose()
    }
    Emit-Json @{ type = "CAPTURE_RESULT"; id = $reqId; ok = $true; outPath = $outPath }
  } catch {
    Emit-Json @{ type = "CAPTURE_RESULT"; id = $reqId; ok = $false; error = "" + $_.Exception.Message }
  }
}

function Run-OcrPass($filePath, $langTag) {
  $file = AwaitWinRT ([Windows.Storage.StorageFile]::GetFileFromPathAsync($filePath)) ([Windows.Storage.StorageFile])
  $stream = AwaitWinRT ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
  try {
    $decoder = AwaitWinRT ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
    $softBmp = AwaitWinRT ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
    $engines = @()
    if ($langTag -and $langTag -ne "auto") {
      try {
        $lo = New-Object Windows.Globalization.Language($langTag)
        $eng = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($lo)
        if ($eng) { $engines += $eng }
      } catch {}
    } else {
      $prof = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
      if ($prof) { $engines += $prof }
      foreach ($avail in [Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages) {
        if ($prof -and $avail.LanguageTag -eq $prof.RecognizerLanguage.LanguageTag) { continue }
        $e2 = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($avail)
        if ($e2) { $engines += $e2 }
      }
    }
    $bestText = ""
    $bestLang = ""
    $enText = ""
    $arText = ""
    foreach ($eng in $engines) {
      $res = AwaitWinRT ($eng.RecognizeAsync($softBmp)) ([Windows.Media.Ocr.OcrResult])
      $lines = @()
      foreach ($ln in $res.Lines) { $lines += $ln.Text }
      $rawTxt = if ($lines.Count -gt 0) { $lines -join "`n" } else { "" + $res.Text }
      $txt = $rawTxt.Trim()
      $tag = "" + $eng.RecognizerLanguage.LanguageTag
      if ($langTag -ne "auto") {
        $bestText = $txt; $bestLang = $tag; break
      }
      if ($tag -like "en*") { $enText = $txt }
      elseif ($tag -like "ar*") { $arText = $txt }
      if ($txt.Length -gt $bestText.Length) { $bestText = $txt; $bestLang = $tag }
    }
    if ($langTag -eq "auto") {
      if ($arText -match "[\u0621-\u064A]") {
        $bestText = $arText; $bestLang = "ar"
      } elseif ($enText.Length -gt 0) {
        $bestText = $enText; $bestLang = "en"
      }
    }
    return @{ text = $bestText; lang = $bestLang }
  } finally {
    if ($stream) { $stream.Dispose() }
  }
}

function New-PreprocessedOcrImage($srcPath, $invert) {
  $src = [System.Drawing.Bitmap]::FromFile($srcPath)
  try {
    $scale = 1.0
    if ($src.Width -lt 320 -or $src.Height -lt 90) { $scale = 2.0 }
    $nw = [math]::Max(1, [int]($src.Width * $scale))
    $nh = [math]::Max(1, [int]($src.Height * $scale))
    $pad = 16
    $dst = New-Object System.Drawing.Bitmap(($nw + $pad * 2), ($nh + $pad * 2), [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($dst)
    try {
      $g.Clear($(if ($invert) { [System.Drawing.Color]::White } else { [System.Drawing.Color]::White }))
      $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
      if ($invert) {
        $cm = New-Object System.Drawing.Imaging.ColorMatrix
        $cm.Matrix00 = -1; $cm.Matrix11 = -1; $cm.Matrix22 = -1
        $cm.Matrix40 = 1;  $cm.Matrix41 = 1;  $cm.Matrix42 = 1
        $ia = New-Object System.Drawing.Imaging.ImageAttributes
        $ia.SetColorMatrix($cm)
        $g.DrawImage($src, ([System.Drawing.Rectangle]::new($pad, $pad, $nw, $nh)), 0, 0, $src.Width, $src.Height, [System.Drawing.GraphicsUnit]::Pixel, $ia)
        $ia.Dispose()
      } else {
        $g.DrawImage($src, $pad, $pad, $nw, $nh)
      }
    } finally {
      $g.Dispose()
    }
    $outFile = Join-Path $env:TEMP ("sf-ocr-prep-" + [guid]::NewGuid().ToString("N") + ".png")
    $dst.Save($outFile, [System.Drawing.Imaging.ImageFormat]::Png)
    $dst.Dispose()
    return $outFile
  } finally {
    $src.Dispose()
  }
}

function Invoke-LocalOcr($reqId, $imagePath, $langTag) {
  $prep1 = $null
  $prep2 = $null
  try {
    if (-not (Test-Path -LiteralPath $imagePath)) {
      Emit-Json @{ type = "OCR_RESULT"; id = $reqId; ok = $false; text = ""; error = "Image file not found" }
      return
    }
    $prep1 = New-PreprocessedOcrImage $imagePath $false
    $pass1 = Run-OcrPass $prep1 $langTag
    $best = $pass1
    if (-not $best.text -or $best.text.Length -lt 3) {
      $prep2 = New-PreprocessedOcrImage $imagePath $true
      $pass2 = Run-OcrPass $prep2 $langTag
      if ($pass2.text -and $pass2.text.Length -gt $best.text.Length) {
        $best = $pass2
      }
    }
    Emit-Json @{ type = "OCR_RESULT"; id = $reqId; ok = $true; text = $best.text; lang = $best.lang }
  } catch {
    Emit-Json @{ type = "OCR_RESULT"; id = $reqId; ok = $false; text = ""; error = "" + $_.Exception.Message }
  } finally {
    if ($prep1 -and (Test-Path $prep1)) { Remove-Item -Force -ErrorAction SilentlyContinue $prep1 }
    if ($prep2 -and (Test-Path $prep2)) { Remove-Item -Force -ErrorAction SilentlyContinue $prep2 }
  }
}

function Get-AllMediaSessions {
  if ($null -eq $script:mgr) { return @() }
  try {
    $sessions = $script:mgr.GetSessions()
    if ($null -eq $sessions) { return @() }
    return @($sessions)
  } catch {
    return @()
  }
}

function Resolve-TargetSession($sessions) {
  if (-not $sessions -or $sessions.Count -eq 0) { return $null }
  if ($script:selectedSessionId -ne "") {
    foreach ($s in $sessions) {
      if ($s.SourceAppUserModelId -eq $script:selectedSessionId) { return $s }
    }
  }
  foreach ($s in $sessions) {
    try {
      if ($s.GetPlaybackInfo().PlaybackStatus -eq 'Playing') { return $s }
    } catch {}
  }
  try {
    $cur = $script:mgr.GetCurrentSession()
    if ($cur) { return $cur }
  } catch {}
  return $sessions[0]
}

function Emit-MediaState($force = $false) {
  $sessions = Get-AllMediaSessions
  $sessionList = @()
  foreach ($s in $sessions) {
    try {
      $appId = "" + $s.SourceAppUserModelId
      $pb = $s.GetPlaybackInfo()
      $isPlaying = ($pb.PlaybackStatus -eq 'Playing')
      $info = AwaitWinRT ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
      $t = ("" + $info.Title).Trim() -replace "[\r\n]+", " "
      $a = ("" + $info.Artist).Trim() -replace "[\r\n]+", " "
      $sessionList += @{
        id = $appId
        playing = $isPlaying
        title = $t
        artist = $a
      }
    } catch {}
  }

  $target = Resolve-TargetSession $sessions
  $payload = $null
  if ($null -eq $target) {
    $payload = @{
      type = "MEDIA"
      running = $false
      playing = $false
      activeSessionId = ""
      appId = ""
      title = ""
      artist = ""
      display = ""
      position = 0
      duration = 0
      canSeek = $false
      sessions = $sessionList
    }
  } else {
    try {
      $appId = "" + $target.SourceAppUserModelId
      $pb = $target.GetPlaybackInfo()
      $isPlaying = ($pb.PlaybackStatus -eq 'Playing')
      $info = AwaitWinRT ($target.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
      $t = ("" + $info.Title).Trim() -replace "[\r\n]+", " "
      $a = ("" + $info.Artist).Trim() -replace "[\r\n]+", " "
      $disp = if ($a -and $t) { "$a - $t" } elseif ($t) { $t } else { $a }
      $tl = $target.GetTimelineProperties()
      $pos = 0
      $dur = 0
      if ($tl) {
        $dur = [math]::Max(0, [math]::Floor($tl.EndTime.TotalSeconds))
        $rawPos = $tl.Position.TotalSeconds
        if ($isPlaying -and $tl.LastUpdatedTime.Year -gt 2000) {
          $elapsed = ([DateTimeOffset]::UtcNow - $tl.LastUpdatedTime).TotalSeconds
          if ($elapsed -gt 0 -and $elapsed -lt 36000) {
            $rawPos += $elapsed
          }
        }
        $pos = [math]::Max(0, [math]::Floor($rawPos))
        if ($dur -gt 0 -and $pos -gt $dur) { $pos = $dur }
      }
      $canSeek = $false
      try { $canSeek = [bool]$pb.Controls.IsPlaybackPositionEnabled } catch {}
      $payload = @{
        type = "MEDIA"
        running = $true
        playing = $isPlaying
        activeSessionId = $appId
        appId = $appId
        title = $t
        artist = $a
        display = $disp
        position = $pos
        duration = $dur
        canSeek = $canSeek
        sessions = $sessionList
      }
    } catch {
      $payload = @{
        type = "MEDIA"
        running = $false
        playing = $false
        activeSessionId = ""
        appId = ""
        title = ""
        artist = ""
        display = ""
        position = 0
        duration = 0
        canSeek = $false
        sessions = $sessionList
      }
    }
  }

  $json = $payload | ConvertTo-Json -Compress -Depth 5
  if ($force -or $json -ne $script:lastMediaJson) {
    $script:lastMediaJson = $json
    [Console]::Out.WriteLine($json)
    [Console]::Out.Flush()
  }
}

function Emit-AudioState($force = $false) {
  try {
    $snap = [StudyFlowAudio]::GetSnapshot($SelfPid)
    $apps = @()
    foreach ($a in $snap.Apps) {
      $apps += @{
        pid = $a.Pid
        processName = $a.ProcessName
        volume = $a.Volume
        muted = $a.Muted
        active = $a.Active
      }
    }
    $payload = @{
      type = "AUDIO"
      masterVolume = $snap.MasterVolume
      masterMuted = $snap.MasterMuted
      apps = $apps
    }
    $json = $payload | ConvertTo-Json -Compress -Depth 5
    if ($force -or $json -ne $script:lastAudioJson) {
      $script:lastAudioJson = $json
      [Console]::Out.WriteLine($json)
      [Console]::Out.Flush()
    }
  } catch {}
}

Emit-MediaState $true
Emit-AudioState $true
Emit-OcrLanguages

$tickCount = 0
$readTask = [Console]::In.ReadLineAsync()

while ($true) {
  $hasCmd = $readTask.Wait(550)
  if ($hasCmd) {
    $line = $readTask.Result
    if ($null -eq $line) { break }
    $readTask = [Console]::In.ReadLineAsync()
    $trimmed = $line.Trim()
    if ($trimmed -eq "") { continue }

    $cmd = $null
    try { $cmd = $trimmed | ConvertFrom-Json } catch { continue }
    $type = "" + $cmd.type

    switch ($type) {
      "SHUTDOWN" {
        Emit-Json @{ type = "SHUTDOWN_OK" }
        break
      }

      "GET_AUDIO" {
        Emit-AudioState $true
        Emit-MediaState $true
      }

      "LIST_OCR_LANGS" {
        Emit-OcrLanguages
      }

      "CAPTURE_SCREEN" {
        Invoke-CaptureScreen ("" + $cmd.id) ([int]$cmd.x) ([int]$cmd.y) ([int]$cmd.width) ([int]$cmd.height) ("" + $cmd.outPath)
      }

      "RUN_OCR" {
        Invoke-LocalOcr ("" + $cmd.id) ("" + $cmd.imagePath) ("" + $cmd.lang)
      }

      "MEDIA_SELECT" {
        $script:selectedSessionId = "" + $cmd.sessionId
        Emit-MediaState $true
      }

      "MEDIA_CMD" {
        $action = "" + $cmd.action
        $sessions = Get-AllMediaSessions
        $target = Resolve-TargetSession $sessions
        $handled = $false
        if ($null -ne $target) {
          try {
            if ($action -eq "PLAY_PAUSE") {
              $handled = AwaitWinRT ($target.TryTogglePlayPauseAsync()) ([bool])
            } elseif ($action -eq "NEXT") {
              $handled = AwaitWinRT ($target.TrySkipNextAsync()) ([bool])
            } elseif ($action -eq "PREV") {
              $handled = AwaitWinRT ($target.TrySkipPreviousAsync()) ([bool])
            } elseif ($action -eq "SEEK") {
              $secs = [double]$cmd.seconds
              $ticks = [int64]([math]::Max(0, $secs) * 10000000)
              $handled = AwaitWinRT ($target.TryChangePlaybackPositionAsync($ticks)) ([bool])
            } elseif ($action -eq "SEEK_DELTA") {
              $tl = $target.GetTimelineProperties()
              if ($tl) {
                $curSecs = $tl.Position.TotalSeconds
                $pb = $target.GetPlaybackInfo()
                if ($pb.PlaybackStatus -eq 'Playing' -and $tl.LastUpdatedTime.Year -gt 2000) {
                  $el = ([DateTimeOffset]::UtcNow - $tl.LastUpdatedTime).TotalSeconds
                  if ($el -gt 0 -and $el -lt 36000) { $curSecs += $el }
                }
                $durSecs = $tl.EndTime.TotalSeconds
                $nextSecs = $curSecs + [double]$cmd.delta
                if ($nextSecs -lt 0) { $nextSecs = 0 }
                if ($durSecs -gt 0 -and $nextSecs -gt $durSecs) { $nextSecs = $durSecs }
                $ticks = [int64]($nextSecs * 10000000)
                $handled = AwaitWinRT ($target.TryChangePlaybackPositionAsync($ticks)) ([bool])
              }
            }
          } catch { $handled = $false }
        }
        if (-not $handled) {
          if ($action -eq "PLAY_PAUSE") { [StudyFlowNative]::SendMediaKey(0xB3) }
          elseif ($action -eq "NEXT") { [StudyFlowNative]::SendMediaKey(0xB0) }
          elseif ($action -eq "PREV") { [StudyFlowNative]::SendMediaKey(0xB1) }
        }
        $delayMs = if ($action -eq "SEEK" -or $action -eq "SEEK_DELTA") { 260 } else { 120 }
        Start-Sleep -Milliseconds $delayMs
        Emit-MediaState $true
      }

      "SET_MASTER_VOLUME" {
        [StudyFlowAudio]::SetMasterVolume([int]$cmd.volume)
        Emit-AudioState $true
      }

      "SET_MASTER_MUTE" {
        [StudyFlowAudio]::SetMasterMute([bool]$cmd.muted)
        Emit-AudioState $true
      }

      "SET_APP_VOLUME" {
        [StudyFlowAudio]::SetAppVolume(("" + $cmd.processName), [int]$cmd.pid, [int]$cmd.volume)
        Emit-AudioState $true
      }

      "SET_APP_MUTE" {
        [StudyFlowAudio]::SetAppMute(("" + $cmd.processName), [int]$cmd.pid, [bool]$cmd.muted)
        Emit-AudioState $true
      }
    }

    if ($type -eq "SHUTDOWN") { break }
  } else {
    $tickCount++
    Emit-MediaState $false
    if ($tickCount % 3 -eq 0) {
      Emit-AudioState $false
    }
  }
}
