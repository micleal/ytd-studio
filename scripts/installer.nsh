!macro customHeader
  ; Define o caminho do arquivo de status na pasta TEMP do Windows
  !define PROGRESS_FILE "$TEMP\ytd-player-install-status.txt"
!macroend

!macro preInit
  ; 1. Executado antes da interface/extração iniciar (10%)
  FileOpen $0 "${PROGRESS_FILE}" w
  FileWrite $0 "10|Preparando arquivos de instalação..."
  FileClose $0
!macroend

!macro customInit
  ; 2. Executado após validar permissões de Admin/Usuário (30%)
  FileOpen $0 "${PROGRESS_FILE}" w
  FileWrite $0 "30|Validando permissões e diretório..."
  FileClose $0
!macroend

!macro customInstall
  ; 3. Executado logo após extrair o app e configurar registro/atalhos (85%)
  FileOpen $0 "${PROGRESS_FILE}" w
  FileWrite $0 "85|Configurando atalhos e registro do sistema..."
  FileClose $0

  ${if} ${FileExists} "$INSTDIR\YTD Studio.exe"
    CreateShortCut "$SMPROGRAMS\YTD Player.lnk" "$INSTDIR\YTD Studio.exe" "--player" "$INSTDIR\resources\player.ico" 0
    WinShell::SetLnkAUMI "$SMPROGRAMS\YTD Player.lnk" "com.ytdplayer.app"
    CreateShortCut "$DESKTOP\YTD Player.lnk" "$INSTDIR\YTD Studio.exe" "--player" "$INSTDIR\resources\player.ico" 0
    WinShell::SetLnkAUMI "$DESKTOP\YTD Player.lnk" "com.ytdplayer.app"
  ${endIf}
!macroend

!macro customUnInstall
  ; Limpa o arquivo temporário caso exista
  Delete "${PROGRESS_FILE}"
  Delete "$SMPROGRAMS\YTD Player.lnk"
  Delete "$DESKTOP\YTD Player.lnk"
!macroend