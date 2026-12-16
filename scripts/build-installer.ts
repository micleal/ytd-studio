import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import YAML from "yaml";

interface AppPackageJson {
  name: string;
  version: string;
  productName?: string;
  description?: string;
  build?: {
    appId?: string;
    productName?: string;
  };
}

interface ElectronBuilderYml {
  appId?: string;
  productName?: string;
  directories?: {
    output?: string;
  };
  win?: {
    executableName?: string;
    icon?: string;
    target?: Array<{ target: string; arch?: string[] } | string>;
  };
  nsis?: {
    artifactName?: string;
  };
}

interface DiscoveredApp {
  key: string;
  projectDir: string;
  version: string;
  description: string;
  productName: string;
  appId: string;
  executableName: string;
  defaultFolderName: string;
  iconPath: string;
  nsisExePath: string;
  themeColor?: string;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const appsRootDir = path.join(rootDir, "apps");
const INSTALLER_DIR_NAME = "installer";

// Opcional: defina apenas se algum app precisar sobrescrever a cor padrão da UI
const THEME_COLORS: Partial<Record<string, string>> = {};

function resolveNsisExePath(
  appDir: string,
  yml: ElectronBuilderYml,
  pkg: AppPackageJson,
  productName: string,
): string {
  const outputRelative = yml.directories?.output || "dist";
  const outputDir = path.resolve(appDir, outputRelative);

  let arch = "x64";
  if (Array.isArray(yml.win?.target)) {
    const nsisTarget = yml.win.target.find(
      (t) => typeof t === "object" && t.target === "nsis",
    );
    if (nsisTarget && typeof nsisTarget === "object" && nsisTarget.arch?.[0]) {
      arch = nsisTarget.arch[0];
    }
  }

  if (yml.nsis?.artifactName) {
    const resolvedFileName = yml.nsis.artifactName
      .replace(/\$\{version\}/g, pkg.version)
      .replace(/\$\{arch\}/g, arch)
      .replace(/\$\{ext\}/g, "exe")
      .replace(/\$\{productName\}/g, productName)
      .replace(/\$\{name\}/g, pkg.name);

    return path.join(outputDir, resolvedFileName);
  }

  if (!fs.existsSync(outputDir)) {
    throw new Error(`Pasta de saída não encontrada: ${outputDir}`);
  }

  const setupFile = fs
    .readdirSync(outputDir)
    .find(
      (f) =>
        f.endsWith(".exe") &&
        !f.toLowerCase().includes("portable") &&
        !f.toLowerCase().includes("uninstaller"),
    );

  if (!setupFile) {
    throw new Error(`Nenhum instalador NSIS encontrado em: ${outputDir}`);
  }

  return path.join(outputDir, setupFile);
}

function discoverApps(): Record<string, DiscoveredApp> {
  const discovered: Record<string, DiscoveredApp> = {};
  const entries = fs.readdirSync(appsRootDir, { withFileTypes: true });

  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name === INSTALLER_DIR_NAME) continue;

    const appDir = path.join(appsRootDir, entry.name);
    const pkgPath = path.join(appDir, "package.json");
    const ymlPath = path.join(appDir, "electron-builder.yml");

    if (!fs.existsSync(pkgPath) || !fs.existsSync(ymlPath)) continue;

    const pkg: AppPackageJson = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
    const yml: ElectronBuilderYml =
      YAML.parse(fs.readFileSync(ymlPath, "utf8")) ?? {};

    const key = entry.name.toLowerCase();
    const productName =
      yml.productName || pkg.productName || pkg.build?.productName || pkg.name;

    const baseAppId = yml.appId || pkg.build?.appId || `com.suaempresa.${key}`;

    const rawExecName = yml.win?.executableName || productName;
    const executableName = rawExecName.toLowerCase().endsWith(".exe")
      ? rawExecName
      : `${rawExecName}.exe`;

    const iconRelative = yml.win?.icon || "build/icon.ico";
    const themeColor = THEME_COLORS[key];

    discovered[key] = {
      key,
      projectDir: appDir,
      version: pkg.version,
      description: pkg.description || "",
      productName,
      appId: `${baseAppId}.installer`,
      executableName,
      defaultFolderName: productName,
      iconPath: path.resolve(appDir, iconRelative),
      nsisExePath: resolveNsisExePath(appDir, yml, pkg, productName),
      ...(themeColor ? { themeColor } : {}),
    };
  }

  return discovered;
}

const APPS = discoverApps();
const targetKey = process.argv[2]?.toLowerCase();
const skipAppBuild = process.argv.includes("--skip-build");
const targetApp = targetKey ? APPS[targetKey] : undefined;

if (!targetApp) {
  const available =
    Object.keys(APPS).join(" | ") || "nenhum app encontrado em apps/";
  console.error(`❌ Informe um app válido: ${available}`);
  process.exit(1);
}

const installerAppDir = path.join(appsRootDir, INSTALLER_DIR_NAME);
const installerResourcesDir = path.join(installerAppDir, "resources");
const installerOutputDir = path.join(
  rootDir,
  "dist",
  `${targetApp.productName}-Installer`,
);

function run(command: string, cwd: string): void {
  console.log(`\n▶ Executando: ${command}`);
  execSync(command, { cwd, stdio: "inherit" });
}

try {
  console.log(
    `📦 App detectado: ${targetApp.productName} v${targetApp.version}`,
  );
  console.log(`📁 Pasta do projeto: ${targetApp.projectDir}`);
  console.log(`🎯 NSIS esperado: ${targetApp.nsisExePath}`);

  // Compila o app alvo usando pnpm (ajuste se o script de build do app tiver outro nome)
  if (!skipAppBuild) {
    run("pnpm run build", targetApp.projectDir);
  }

  if (!fs.existsSync(targetApp.nsisExePath)) {
    throw new Error(
      `Executável NSIS não encontrado em: ${targetApp.nsisExePath}`,
    );
  }

  fs.mkdirSync(installerResourcesDir, { recursive: true });
  fs.copyFileSync(
    targetApp.nsisExePath,
    path.join(installerResourcesDir, "Setup.exe"),
  );

  const appConfigPayload = {
    key: targetApp.key,
    version: targetApp.version,
    description: targetApp.description,
    productName: targetApp.productName,
    executableName: targetApp.executableName,
    defaultFolderName: targetApp.defaultFolderName,
    ...(targetApp.themeColor ? { themeColor: targetApp.themeColor } : {}),
  };

  fs.writeFileSync(
    path.join(installerResourcesDir, "app-config.json"),
    JSON.stringify(appConfigPayload, null, 2),
  );

  // Roda o electron-vite build + electron-builder --win do apps/installer com as flags dinâmicas
  const builderFlags = [
    `--config.appId="${targetApp.appId}"`,
    `--config.productName="Instalador ${targetApp.productName}"`,
    `--config.extraMetadata.version="${targetApp.version}"`,
    `--config.win.icon="${targetApp.iconPath}"`,
    `--config.directories.output="${installerOutputDir}"`,
  ].join(" ");

  run(
    `pnpm exec electron-builder --win portable ${builderFlags}`,
    installerAppDir,
  );

  console.log(`\n✅ Instalador pronto em: ${installerOutputDir}`);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error("\n❌ Erro no build:", message);
  process.exit(1);
}
