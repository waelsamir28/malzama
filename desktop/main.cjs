const { app, BrowserWindow, dialog } = require("electron");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const net = require("node:net");
const path = require("node:path");

app.setName("MALZAMA");
const hasSingleInstance = app.requestSingleInstanceLock();
if (!hasSingleInstance) {
  app.quit();
} else {
  let backend;
  let mainWindow;
  let appUrl;
  let backendLog = "";

  const appendLog = (chunk) => {
    backendLog = `${backendLog}${chunk.toString()}`.slice(-12_000);
  };

  function getAppRoot() {
    return app.isPackaged
      ? path.join(process.resourcesPath, "app")
      : path.resolve(__dirname, "..", ".next", "standalone");
  }

  function reservePort() {
    return new Promise((resolve, reject) => {
      const probe = net.createServer();
      probe.once("error", reject);
      probe.listen(0, "127.0.0.1", () => {
        const address = probe.address();
        if (!address || typeof address === "string") {
          probe.close();
          reject(new Error("تعذر اختيار منفذ محلي للتطبيق"));
          return;
        }
        const { port } = address;
        probe.close((error) => (error ? reject(error) : resolve(port)));
      });
    });
  }

  async function waitForServer(url) {
    const deadline = Date.now() + 60_000;
    while (Date.now() < deadline) {
      if (!backend || backend.exitCode !== null) {
        throw new Error("توقف خادم MALZAMA قبل اكتمال التشغيل.");
      }
      try {
        const response = await fetch(`${url}/api/health`, {
          signal: AbortSignal.timeout(1_500),
        });
        if (response.ok) return;
      } catch {
        // الخادم قد يحتاج بضع ثوانٍ حتى يجهز قاعدة البيانات والصفحات.
      }
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
    throw new Error("استغرق تشغيل MALZAMA وقتًا أطول من المتوقع.");
  }

  async function openWindow() {
    mainWindow = new BrowserWindow({
      width: 1440,
      height: 920,
      minWidth: 1024,
      minHeight: 680,
      show: false,
      autoHideMenuBar: true,
      backgroundColor: "#f8fafc",
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });

    const origin = new URL(appUrl).origin;
    mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    mainWindow.webContents.on("will-navigate", (event, target) => {
      if (new URL(target).origin !== origin) event.preventDefault();
    });
    mainWindow.once("ready-to-show", () => mainWindow && mainWindow.show());
    mainWindow.on("closed", () => {
      mainWindow = undefined;
    });
    await mainWindow.loadURL(appUrl);
  }

  async function start() {
    const appRoot = getAppRoot();
    const nodeExe = path.join(appRoot, "node.exe");
    const serverFile = path.join(appRoot, "server.js");
    if (!fs.existsSync(nodeExe) || !fs.existsSync(serverFile)) {
      throw new Error("ملفات MALZAMA غير مكتملة. أعد تثبيت البرنامج من ملف التثبيت الأصلي.");
    }

    const dataDir = path.join(app.getPath("userData"), "MALZAMA-DATA");
    fs.mkdirSync(dataDir, { recursive: true });
    const port = await reservePort();
    appUrl = `http://127.0.0.1:${port}`;
    backend = spawn(nodeExe, [serverFile], {
      cwd: appRoot,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
      env: {
        ...process.env,
        NODE_ENV: "production",
        HOSTNAME: "127.0.0.1",
        PORT: String(port),
        MALZAMA_DATA_DIR: dataDir,
        NEXT_TELEMETRY_DISABLED: "1",
      },
    });
    backend.stdout.on("data", appendLog);
    backend.stderr.on("data", appendLog);
    backend.once("error", (error) => appendLog(`\n${error.message}`));
    backend.once("exit", (code) => {
      if (code !== 0 && app.isReady()) {
        appendLog(`\nتوقف الخادم بالرمز ${code}`);
        if (mainWindow && !mainWindow.isDestroyed()) {
          dialog.showErrorBox("توقف MALZAMA", `توقف الخادم المحلي. أغلق البرنامج ثم شغله مرة أخرى.\n\n${backendLog.slice(-3_000)}`);
          app.quit();
        }
      }
    });

    await waitForServer(appUrl);
    await openWindow();
  }

  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => start()).catch((error) => {
    dialog.showErrorBox(
      "تعذر تشغيل MALZAMA",
      `${error instanceof Error ? error.message : String(error)}\n\n${backendLog.slice(-3_000)}`,
    );
    app.quit();
  });

  app.on("before-quit", () => {
    if (backend && !backend.killed) backend.kill();
  });

  app.on("window-all-closed", () => app.quit());
}
