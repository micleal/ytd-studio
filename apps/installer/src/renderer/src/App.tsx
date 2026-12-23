import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import type {
  DefaultPaths,
  InstallerAppConfig,
  InstallProgress,
} from "../../preload/types";
import { TitleBar } from "./components/TitleBar";
import {
  InstallerSidebar,
  type InstallerStep,
} from "./components/InstallerSidebar";
import { WelcomeStep } from "./components/WelcomeStep";
import { OptionsStep } from "./components/OptionsStep";
import { ProgressStep } from "./components/ProgressStep";
import { CompleteStep } from "./components/CompleteStep";
import { CloseAppStep } from "./components/CloseAppStep";
import { ErrorStep } from "./components/ErrorStep";

export default function App() {
  const [title, setTitle] = useState("Installer");
  const [config, setConfig] = useState<InstallerAppConfig | null>(null);
  const [defaultPaths, setDefaultPaths] = useState<DefaultPaths | null>(null);
  const [step, setStep] = useState<InstallerStep>("welcome");
  const [allUsers, setAllUsers] = useState(false);
  const [installDir, setInstallDir] = useState("");
  const [progress, setProgress] = useState<InstallProgress>({
    percent: 0,
    message: "Preparing installation...",
  });
  const [hasRealProgress, setHasRealProgress] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    void window.api
      .getAppTitle()
      .then(setTitle)
      .catch(() => {
        // Keep default title
      });

    void window.api
      .getInitData()
      .then((initData) => {
        setConfig(initData.config);
        setDefaultPaths(initData.defaultPaths);
        setInstallDir(initData.defaultPaths.currentUser);
      })
      .catch((err: unknown) => {
        const message =
          err instanceof Error
            ? err.message
            : "Failed to initialize installer data.";
        setErrorMessage(message);
        setStep("error");
      });

    const unsubscribe = window.api.onProgress((nextProgress) => {
      setHasRealProgress(true);
      setProgress(nextProgress);
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    if (step !== "installing" || hasRealProgress) return;

    const stages: ReadonlyArray<{ percent: number; message: string }> = [
      { percent: 12, message: "Preparing installation..." },
      { percent: 28, message: "Extracting package files..." },
      { percent: 48, message: "Installing application files..." },
      { percent: 68, message: "Configuring shortcuts and registry..." },
      { percent: 84, message: "Finalizing setup..." },
      { percent: 92, message: "Almost done..." },
    ];

    let index = 0;
    const timer = window.setInterval(() => {
      const stage = stages[index];
      if (!stage) {
        window.clearInterval(timer);
        return;
      }
      setProgress(stage);
      index += 1;
    }, 1200);

    return () => window.clearInterval(timer);
  }, [step, hasRealProgress]);

  const handleScopeChange = (nextAllUsers: boolean) => {
    setAllUsers(nextAllUsers);
    if (defaultPaths) {
      setInstallDir(
        nextAllUsers ? defaultPaths.allUsers : defaultPaths.currentUser,
      );
    }
  };

  const handleBrowse = async () => {
    const selected = await window.api.pickDirectory(installDir);
    if (selected) {
      setInstallDir(selected);
    }
  };

  const runInstallProcess = async () => {
    setStep("installing");
    setErrorMessage("");
    setHasRealProgress(false);
    setProgress({ percent: 5, message: "Starting installer..." });

    try {
      await window.api.start({ installDir, allUsers });
      setProgress({ percent: 100, message: "Done!" });
      setStep("complete");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "An unexpected error occurred.";
      setErrorMessage(message);
      setStep("error");
    }
  };

  const handleInstall = async () => {
    const running = await window.api.isAppRunning().catch(() => false);
    if (running) {
      setStep("confirm-close");
      return;
    }
    await runInstallProcess();
  };

  const handleCloseAndInstall = async () => {
    await window.api.closeRunningApp();
    await runInstallProcess();
  };

  const handleLaunch = () => {
    void window.api.launchApp(installDir);
  };

  const handleClose = () => {
    void window.api.closeWindow();
  };

  const handleMinimize = () => {
    void window.api.minimizeWindow();
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background text-foreground">
      <TitleBar
        title={title}
        onMinimize={handleMinimize}
        onClose={handleClose}
      />

      {!config && step === "error" ? (
        <main className="flex-1 overflow-hidden p-6">
          <ErrorStep
            errorMessage={errorMessage}
            onRetry={() => window.location.reload()}
            onClose={handleClose}
          />
        </main>
      ) : !config ? (
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1">
          <InstallerSidebar
            productName={config.productName}
            version={config.version}
            currentStep={step}
          />

          <main className="flex-1 overflow-hidden p-6">
            {step === "welcome" && (
              <WelcomeStep
                productName={config.productName}
                description={config.description}
                onNext={() => setStep("options")}
                onCancel={handleClose}
              />
            )}

            {step === "options" && (
              <OptionsStep
                allUsers={allUsers}
                installDir={installDir}
                onScopeChange={handleScopeChange}
                onInstallDirChange={setInstallDir}
                onBrowse={() => void handleBrowse()}
                onBack={() => setStep("welcome")}
                onInstall={() => void handleInstall()}
              />
            )}

            {step === "confirm-close" && (
              <CloseAppStep
                productName={config.productName}
                onCloseAndInstall={() => void handleCloseAndInstall()}
                onBack={() => setStep("options")}
              />
            )}

            {step === "installing" && (
              <ProgressStep
                productName={config.productName}
                percent={progress.percent}
                message={progress.message}
              />
            )}

            {step === "complete" && (
              <CompleteStep
                productName={config.productName}
                installDir={installDir}
                onLaunch={handleLaunch}
                onClose={handleClose}
              />
            )}

            {step === "error" && (
              <ErrorStep
                errorMessage={errorMessage}
                onRetry={() => setStep("options")}
                onClose={handleClose}
              />
            )}
          </main>
        </div>
      )}
    </div>
  );
}
