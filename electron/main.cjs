const { app, BrowserWindow, session, protocol, net } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");

// A standard, secure app:// origin lets the renderer and worker load the
// bundled model/WASM files from the installed application without a CDN.
protocol.registerSchemesAsPrivileged([{
  scheme: "app",
  privileges: {
    standard: true,
    secure: true,
    supportFetchAPI: true,
    corsEnabled: true,
    stream: true
  }
}]);

let mainWindow = null;

function isEncoVoiceWindow(webContents) {
  return Boolean(
    mainWindow &&
    !mainWindow.isDestroyed() &&
    webContents &&
    webContents === mainWindow.webContents
  );
}

function resolveAppFile(url) {
  if (url.hostname !== "encovoice") return null;

  let relativePath;
  let root;

  if (url.pathname.startsWith("/models/")) {
    root = path.join(process.resourcesPath, "models");
    relativePath = decodeURIComponent(url.pathname.slice("/models/".length));
  } else if (url.pathname.startsWith("/onnx/")) {
    root = path.join(process.resourcesPath, "onnx");
    relativePath = decodeURIComponent(url.pathname.slice("/onnx/".length));
  } else {
    root = path.join(app.getAppPath(), "dist");
    relativePath = decodeURIComponent(url.pathname.replace(/^\/+/, ""));
  }

  const resolvedRoot = path.resolve(root);
  const resolvedFile = path.resolve(resolvedRoot, relativePath || "index.html");
  if (resolvedFile !== resolvedRoot && !resolvedFile.startsWith(resolvedRoot + path.sep)) {
    return null;
  }

  try {
    if (fs.statSync(resolvedFile).isFile()) return resolvedFile;
  } catch {
    return null;
  }
  return null;
}

async function handleAppRequest(request) {
  try {
    const filePath = resolveAppFile(new URL(request.url));
    if (!filePath) return new Response("Not found", { status: 404 });
    return await net.fetch(pathToFileURL(filePath).toString());
  } catch {
    return new Response("Unable to load EncoVoice resource", { status: 500 });
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 820,
    minWidth: 760,
    minHeight: 620,
    title: "EncoVoice",
    autoHideMenuBar: true,
    backgroundColor: "#0b1220",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  if (app.isPackaged) {
    mainWindow.loadURL("app://encovoice/index.html");
  } else {
    mainWindow.loadURL("http://127.0.0.1:5173");
  }
}

app.whenReady().then(() => {
  protocol.handle("app", handleAppRequest);

  // Permit microphone access only to EncoVoice's own window.
  // Windows privacy settings remain in control of the operating system.
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback, details) => {
    const isAudioRequest = !details?.mediaTypes || details.mediaTypes.includes("audio");
    callback(permission === "media" && isAudioRequest && isEncoVoiceWindow(webContents));
  });

  session.defaultSession.setPermissionCheckHandler((webContents, permission, requestingOrigin, details) => {
    if (permission !== "media") return false;
    const isAudioCheck = !details?.mediaType || details.mediaType === "audio";
    const isOwnWindow = isEncoVoiceWindow(webContents);
    const isAppOrigin = requestingOrigin === "app://encovoice";
    return isAudioCheck && (isOwnWindow || isAppOrigin);
  });

  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
