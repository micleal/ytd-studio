import { app, BrowserWindow, clipboard, dialog, ipcMain, shell } from 'electron'
import { join } from 'path'
import { Effect, Layer, ManagedRuntime } from 'effect'
import type { AppSettings, DownloadOptions } from '@yt-dlp-app/shared'
import { SettingsService, SettingsServiceLive } from './settings'
import { YtDlpService, YtDlpServiceLive } from './ytdlp'

const AppLayer = Layer.mergeAll(
  SettingsServiceLive,
  YtDlpServiceLive.pipe(Layer.provide(SettingsServiceLive))
)

const runtime = ManagedRuntime.make(AppLayer)

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1080,
    height: 760,
    minWidth: 860,
    minHeight: 620,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#09090b',
    title: 'YTD Studio',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle('settings:get', () =>
    runtime.runPromise(
      Effect.gen(function* () {
        const settings = yield* SettingsService
        return yield* settings.get
      })
    )
  )

  ipcMain.handle('settings:update', (_event, partial: Partial<AppSettings>) =>
    runtime.runPromise(
      Effect.gen(function* () {
        const settings = yield* SettingsService
        return yield* settings.update(partial)
      })
    )
  )

  ipcMain.handle('system:check-binaries', () =>
    runtime.runPromise(
      Effect.gen(function* () {
        const ytdlp = yield* YtDlpService
        return yield* ytdlp.checkBinaries
      })
    )
  )

  ipcMain.handle('system:select-directory', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openDirectory', 'createDirectory']
    })
    if (result.canceled || result.filePaths.length === 0) {
      return null
    }
    return result.filePaths[0]
  })

  ipcMain.handle('system:open-path', async (_event, targetPath: string) => {
    await shell.openPath(targetPath)
  })

  ipcMain.handle('system:show-in-folder', (_event, filePath: string) => {
    shell.showItemInFolder(filePath)
  })

  ipcMain.handle('system:read-clipboard', () => {
    return clipboard.readText().trim()
  })

  ipcMain.handle('ytdlp:fetch-metadata', (_event, url: string) =>
    runtime.runPromise(
      Effect.gen(function* () {
        const ytdlp = yield* YtDlpService
        return yield* ytdlp.fetchMetadata(url)
      })
    )
  )

  ipcMain.handle(
    'ytdlp:start-download',
    (_event, payload: { id: string; url: string; options: DownloadOptions }) =>
      runtime.runPromise(
        Effect.gen(function* () {
          const ytdlp = yield* YtDlpService
          return yield* ytdlp.startDownload(
            payload.id,
            payload.url,
            payload.options,
            (progressEvent) => {
              if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.webContents.send('ytdlp:progress', progressEvent)
              }
            }
          )
        })
      )
  )

  ipcMain.handle('ytdlp:cancel-download', (_event, id: string) =>
    runtime.runPromise(
      Effect.gen(function* () {
        const ytdlp = yield* YtDlpService
        return yield* ytdlp.cancelDownload(id)
      })
    )
  )
}

app.whenReady().then(() => {
  registerIpcHandlers()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('before-quit', () => {
  void runtime
    .runPromise(
      Effect.gen(function* () {
        const ytdlp = yield* YtDlpService
        yield* ytdlp.cancelAllDownloads
      })
    )
    .finally(() => runtime.dispose())
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
