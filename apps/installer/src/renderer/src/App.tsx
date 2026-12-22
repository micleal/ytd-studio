import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import type {
  InstallerAppConfig,
  InstallProgress,
} from "../../main/services/installer";
import { TitleBar } from "./components/TitleBar";
import {
  InstallerSidebar,
  type InstallerStep,
} from "./components/InstallerSidebar";
import { WelcomeStep } from "./components/WelcomeStep";
import { OptionsStep } from "./components/OptionsStep";
import { ProgressStep } from "./components/ProgressStep";
import { CompleteStep } from "./components/CompleteStep";
import { ErrorStep } from "./components/ErrorStep";

interface DefaultPaths {
  readonly currentUser: string;
  readonly allUsers: string;
}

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
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    void Promise.all([window.api.getAppTitle(), window.api.getInitData()]).then(
      ([appTitle, initData]) => {
        setTitle(appTitle);
        setConfig(initData.config);
        setDefaultPaths(initData.defaultPaths);
        setInstallDir(initData.defaultPaths.currentUser);
      },
    );

    const unsubscribe = window.api.onProgress((nextProgress) => {
      setProgress(nextProgress);
    });

    return unsubscribe;
  }, []);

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

  const handleInstall = async () => {
    setStep("installing");
    setErrorMessage("");
    setProgress({ percent: 0, message: "Starting installer..." });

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

      {!config ? (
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
