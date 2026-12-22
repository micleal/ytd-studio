import { spawn } from "node:child_process";
import { existsSync, readFileSync, unlinkSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { env } from "../../../env";
import { Context, Data, Effect, Layer, Schedule, Stream } from "effect";

export interface InstallerAppConfig {
  readonly key: string;
  readonly version: string;
  readonly description: string;
  readonly productName: string;
  readonly executableName: string;
  readonly defaultFolderName: string;
  readonly themeColor?: string;
}

export interface InstallOptions {
  readonly installDir: string;
  readonly allUsers: boolean;
}

export interface InstallProgress {
  readonly percent: number;
  readonly message: string;
}

export class InstallerError extends Data.TaggedError("InstallerError")<{
  readonly reason: string;
  readonly code?: number | null;
}> {}

export interface InstallerServiceShape {
  readonly getConfig: Effect.Effect<InstallerAppConfig, InstallerError>;
  readonly getDefaultPaths: Effect.Effect<
    { readonly currentUser: string; readonly allUsers: string },
    InstallerError
  >;
  readonly runInstall: (
    options: InstallOptions,
    onProgress: (progress: InstallProgress) => void,
  ) => Effect.Effect<void, InstallerError>;
  readonly launchInstalledApp: (installDir: string) => Effect.Effect<void, InstallerError>;
}

// Effect v4: Context.Service<Self, Shape>()("UniqueId")
export class InstallerService extends Context.Service<InstallerService, InstallerServiceShape>()(
  "@ytd/installer/InstallerService",
) {}

export const makeInstallerServiceLive = (getResourcesDir: () => string) =>
  Layer.sync(InstallerService, () => {
    const readConfig = Effect.try({
      try: (): InstallerAppConfig => {
        const configPath = join(getResourcesDir(), "app-config.json");
        return JSON.parse(readFileSync(configPath, "utf8")) as InstallerAppConfig;
      },
      catch: (err) =>
        new InstallerError({
          reason: `Falha ao ler app-config.json: ${String(err)}`,
        }),
    });

    return {
      getConfig: readConfig,

      getDefaultPaths: Effect.gen(function* () {
        const config = yield* readConfig;
        const localAppData = env.LOCALAPPDATA || join(homedir(), "AppData", "Local");
        const programFiles = env.ProgramFiles || "C:\\Program Files";

        return {
          currentUser: join(localAppData, "Programs", config.defaultFolderName),
          allUsers: join(programFiles, config.defaultFolderName),
        };
      }),

      runInstall: (options, onProgress) =>
        Effect.gen(function* () {
          const setupPath = join(getResourcesDir(), "Setup.exe");
          const statusFile = join(tmpdir(), "meuapp-install-status.txt");

          if (!existsSync(setupPath)) {
            return yield* Effect.fail(
              new InstallerError({
                reason: `Instalador interno não encontrado em: ${setupPath}`,
              }),
            );
          }

          if (existsSync(statusFile)) {
            unlinkSync(statusFile);
          }

          let lastContent = "";
          const watchStream = Stream.fromEffectRepeat(
            Effect.sync(() => {
              if (!existsSync(statusFile)) return null;
              try {
                const content = readFileSync(statusFile, "utf8").trim();
                if (!content || content === lastContent) return null;
                lastContent = content;
                const [pctStr, message] = content.split("|");
                return {
                  percent: Number(pctStr) || 0,
                  message: message || "Instalando...",
                } satisfies InstallProgress;
              } catch {
                return null;
              }
            }),
          ).pipe(
            Stream.schedule(Schedule.spaced("200 millis")),
            Stream.filter((item): item is InstallProgress => item !== null),
            Stream.runForEach((progress) => Effect.sync(() => onProgress(progress))),
          );

          // Executa o NSIS silencioso (/D deve ser sempre o último e sem aspas)
          const runNsisProcess = Effect.callback<void, InstallerError>((resume) => {
            const args = [
              "/S",
              options.allUsers ? "/allusers" : "/currentuser",
              `/D=${options.installDir}`,
            ];

            const child = spawn(setupPath, args, { windowsHide: true });

            child.on("error", (err) => {
              resume(
                Effect.fail(
                  new InstallerError({
                    reason: `Permissão negada ou falha ao iniciar: ${err.message}`,
                  }),
                ),
              );
            });

            child.on("close", (code) => {
              if (code === 0) {
                onProgress({
                  percent: 100,
                  message: "Instalação concluída com sucesso!",
                });
                resume(Effect.void);
              } else {
                resume(
                  Effect.fail(
                    new InstallerError({
                      reason: `A instalação foi cancelada ou encerrou com erro (código ${code}).`,
                      code,
                    }),
                  ),
                );
              }
            });

            return Effect.sync(() => {
              if (!child.killed) child.kill();
            });
          });

          yield* Effect.ensuring(
            Effect.raceFirst(runNsisProcess, watchStream.pipe(Effect.asVoid)),
            Effect.sync(() => {
              if (existsSync(statusFile)) {
                try {
                  unlinkSync(statusFile);
                } catch {
                  // Ignora falha na limpeza
                }
              }
            }),
          );
        }),

      launchInstalledApp: (installDir) =>
        Effect.gen(function* () {
          const config = yield* readConfig;
          const exePath = join(installDir, config.executableName);

          if (!existsSync(exePath)) {
            return yield* Effect.fail(
              new InstallerError({
                reason: `Executável não encontrado em: ${exePath}`,
              }),
            );
          }

          yield* Effect.sync(() => {
            spawn(exePath, [], { detached: true, stdio: "ignore" }).unref();
          });
        }),
    };
  });
