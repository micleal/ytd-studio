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

export interface DefaultPaths {
  readonly currentUser: string;
  readonly allUsers: string;
}

export interface InstallerInitData {
  readonly config: InstallerAppConfig;
  readonly defaultPaths: DefaultPaths;
}
