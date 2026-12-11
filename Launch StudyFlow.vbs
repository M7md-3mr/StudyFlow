Set fso = CreateObject("Scripting.FileSystemObject")
Set WshShell = CreateObject("WScript.Shell")
baseDir = fso.GetParentFolderName(WScript.ScriptFullName)
WshShell.CurrentDirectory = baseDir

portableExe = baseDir & "\dist\StudyFlow-Portable.exe"
legacyExe = baseDir & "\dist\StudyFlow.exe"
electronExe = baseDir & "\node_modules\electron\dist\electron.exe"

If fso.FileExists(portableExe) Then
  WshShell.Run """" & portableExe & """", 0, False
ElseIf fso.FileExists(legacyExe) Then
  WshShell.Run """" & legacyExe & """", 0, False
ElseIf fso.FileExists(electronExe) Then
  WshShell.Run """" & electronExe & """ .", 0, False
End If
