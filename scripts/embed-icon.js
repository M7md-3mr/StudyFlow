const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');

/**
 * Fix rcedit's 16-bit dwBytesInRes truncation bug for ICO entries > 65535 bytes
 * (e.g. lossless 256x256 PNGs) by rewriting RT_ICON #1..#N and RT_GROUP_ICON #1
 * directly via Win32 kernel32 UpdateResourceW with exact 32-bit DWORD sizes.
 */
function patchIconResourcesExact(exePath, iconPath) {
  const psScript = `
Add-Type @"
using System;
using System.IO;
using System.Runtime.InteropServices;

public static class PeIconPatcher {
    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    static extern IntPtr BeginUpdateResource(string pFileName, bool bDeleteExistingResources);
    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    static extern bool UpdateResource(IntPtr hUpdate, IntPtr lpType, IntPtr lpName, ushort wLanguage, byte[] lpData, uint cbData);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool EndUpdateResource(IntPtr hUpdate, bool fDiscard);

    public static void Patch(string exePath, string icoPath) {
        byte[] ico = File.ReadAllBytes(icoPath);
        ushort count = BitConverter.ToUInt16(ico, 4);
        if (count == 0) throw new Exception("Empty ICO file");

        // Build RT_GROUP_ICON (#1) payload: 6-byte header + count * 14-byte GRPICONDIRENTRY
        byte[] grp = new byte[6 + count * 14];
        Array.Copy(ico, 0, grp, 0, 6);

        IntPtr hUpdate = BeginUpdateResource(exePath, false);
        if (hUpdate == IntPtr.Zero) throw new Exception("BeginUpdateResource failed: " + Marshal.GetLastWin32Error());

        bool ok = false;
        try {
            IntPtr RT_ICON = new IntPtr(3);
            IntPtr RT_GROUP_ICON = new IntPtr(14);
            ushort LANG_EN_US = 1033;

            for (int i = 0; i < count; i++) {
                int srcOff = 6 + i * 16;
                int dstOff = 6 + i * 14;
                uint bytesInRes = BitConverter.ToUInt32(ico, srcOff + 8);
                uint imgOff     = BitConverter.ToUInt32(ico, srcOff + 12);
                ushort iconId   = (ushort)(i + 1);

                // Copy first 12 bytes (width, height, colorCount, reserved, planes, bitCount, dwBytesInRes [full 32-bit!])
                Array.Copy(ico, srcOff, grp, dstOff, 12);
                // Write 2-byte nID
                byte[] idBytes = BitConverter.GetBytes(iconId);
                grp[dstOff + 12] = idBytes[0];
                grp[dstOff + 13] = idBytes[1];

                byte[] imgData = new byte[bytesInRes];
                Array.Copy(ico, (int)imgOff, imgData, 0, (int)bytesInRes);

                if (!UpdateResource(hUpdate, RT_ICON, new IntPtr(iconId), LANG_EN_US, imgData, bytesInRes)) {
                    throw new Exception("UpdateResource RT_ICON #" + iconId + " failed: " + Marshal.GetLastWin32Error());
                }
            }

            if (!UpdateResource(hUpdate, RT_GROUP_ICON, new IntPtr(1), LANG_EN_US, grp, (uint)grp.Length)) {
                throw new Exception("UpdateResource RT_GROUP_ICON #1 failed: " + Marshal.GetLastWin32Error());
            }

            if (!EndUpdateResource(hUpdate, false)) {
                throw new Exception("EndUpdateResource failed: " + Marshal.GetLastWin32Error());
            }
            ok = true;
            Console.WriteLine("[embed-icon] Patched RT_GROUP_ICON #1 + " + count + " RT_ICON entries with exact 32-bit sizes.");
        } finally {
            if (!ok) EndUpdateResource(hUpdate, true);
        }
    }
}
"@
[PeIconPatcher]::Patch($args[0], $args[1])
`;

  const tmpPs1 = path.join(path.dirname(exePath), '_patch-icon-res.ps1');
  fs.writeFileSync(tmpPs1, psScript, 'utf8');
  try {
    execFileSync('powershell.exe', [
      '-NoProfile',
      '-ExecutionPolicy', 'Bypass',
      '-File', tmpPs1,
      exePath,
      iconPath,
    ], { stdio: 'inherit' });
  } finally {
    if (fs.existsSync(tmpPs1)) fs.unlinkSync(tmpPs1);
  }
}

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;

  const projectDir = context.packager.projectDir;
  const exePath = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.exe`);
  const iconPath = path.join(projectDir, 'assets', 'icon.ico');
  const rceditPath = path.join(projectDir, 'node_modules', 'electron-winstaller', 'vendor', 'rcedit.exe');

  if (!fs.existsSync(exePath) || !fs.existsSync(iconPath) || !fs.existsSync(rceditPath)) {
    console.warn('[embed-icon] Skipping rcedit (missing exe, icon, or rcedit.exe)');
    return;
  }

  const ver = context.packager.appInfo.version || '1.0.0';
  const winVer = `${ver.split('-')[0]}.0`;

  console.log(`[embed-icon] Embedding StudyFlow icon & metadata into ${path.basename(exePath)}...`);
  execFileSync(rceditPath, [
    exePath,
    '--set-icon', iconPath,
    '--set-version-string', 'ProductName', 'StudyFlow',
    '--set-version-string', 'FileDescription', 'StudyFlow - Liquid Glass Desktop Study Suite',
    '--set-version-string', 'CompanyName', 'StudyFlow',
    '--set-version-string', 'LegalCopyright', 'Copyright (C) 2026 M7md-3mr - StudyFlow',
    '--set-version-string', 'OriginalFilename', 'StudyFlow.exe',
    '--set-file-version', winVer,
    '--set-product-version', winVer,
  ], { stdio: 'inherit' });

  // Rewrite RT_GROUP_ICON + RT_ICON with exact 32-bit dwBytesInRes (fixes rcedit 16-bit >64KB truncation)
  patchIconResourcesExact(exePath, iconPath);
  console.log('[embed-icon] Icon & metadata embedded successfully!');
};
