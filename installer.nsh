; The default NSIS process check scans every executable under $INSTDIR when
; PowerShell is available. During an upgrade that can match the running
; "Uninstall Monoform.exe" itself and prevent the setup from replacing it.
; Use the template's tasklist check instead, which matches Monoform.exe only.
Var pid
Var IsPowerShellAvailable

!macro customCheckAppRunning
  ; Force the template's tasklist branch. Its PowerShell branch matches every
  ; process inside $INSTDIR, including the running uninstaller during upgrades.
  StrCpy $IsPowerShellAvailable 1
  StrCpy $pid 0
  !insertmacro FIND_PROCESS "${APP_EXECUTABLE_FILENAME}" $R0
  ${if} $R0 == 0
    MessageBox MB_OKCANCEL|MB_ICONEXCLAMATION "$(appRunning)" /SD IDOK IDOK closeMonoform
    Quit

    closeMonoform:
    DetailPrint "$(appClosing)"
    !insertmacro KILL_PROCESS "${APP_EXECUTABLE_FILENAME}" 0
    Sleep 300
    StrCpy $R1 0

    checkMonoformAgain:
      IntOp $R1 $R1 + 1
      !insertmacro FIND_PROCESS "${APP_EXECUTABLE_FILENAME}" $R0
      ${if} $R0 == 0
        Sleep 1000
        !insertmacro KILL_PROCESS "${APP_EXECUTABLE_FILENAME}" 1
        !insertmacro FIND_PROCESS "${APP_EXECUTABLE_FILENAME}" $R0
        ${if} $R0 == 0
          DetailPrint `Waiting for "${PRODUCT_NAME}" to close.`
          Sleep 2000
        ${else}
          Goto monoformClosed
        ${endIf}
      ${else}
        Goto monoformClosed
      ${endIf}

      ${if} $R1 > 1
        MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$(appCannotBeClosed)" /SD IDCANCEL IDRETRY checkMonoformAgain
        Quit
      ${else}
        Goto checkMonoformAgain
      ${endIf}

    monoformClosed:
  ${endIf}
!macroend

!macro customInstall
  ; Remove the previous Squirrel app files and shortcuts. Keep the user's app data.
  RMDir /r "$LOCALAPPDATA\monoform_player"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\monoform_player"
  Delete "$SMPROGRAMS\Amirmasoud Abedi\Monoform.lnk"
  RMDir "$SMPROGRAMS\Amirmasoud Abedi"
!macroend
