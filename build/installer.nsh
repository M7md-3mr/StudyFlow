!macro customInit
  ; Gracefully close any running/tray-minimized StudyFlow before upgrading or reinstalling
  nsExec::ExecToStack 'taskkill /F /IM StudyFlow.exe /T'
  Pop $0
  Pop $1
  Sleep 450
!macroend

!macro customUnInit
  ; Close any running StudyFlow instance cleanly before uninstalling
  nsExec::ExecToStack 'taskkill /F /IM StudyFlow.exe /T'
  Pop $0
  Pop $1
  Sleep 450
!macroend

!macro customInstall
  ; Store InstallLocation cleanly and refresh Windows shell icon cache immediately
  WriteRegStr HKCU "${UNINSTALL_REGISTRY_KEY}" "InstallLocation" "$INSTDIR"
  System::Call 'shell32.dll::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend

!macro customUnInstall
  ; Remove Windows Startup entries left behind on uninstall and refresh icon cache
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "electron.app.StudyFlow"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "StudyFlow"
  System::Call 'shell32.dll::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend
