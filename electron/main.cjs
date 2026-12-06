const { app, BrowserWindow, session } = require("electron");
const path = require("node:path");

let mainWindow = null;

function isEncoVoiceWindow(webContents) {
  return Boolean(
    mainWindow &&
    !mainWindow.isDestroyed() &&
    webContents &&
    webContents === mainWindow.webContents
  );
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
    mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
  } else {
    mainWindow.loadURL("http://127.0.0.1:5173");
  }
}

app.whenReady().then(() => {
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
    const isLocalAppOrigin = requestingOrigin === "file://" && Boolean(mainWindow && !mainWindow.isDestroyed());
    return isAudioCheck && (isOwnWindow || isLocalAppOrigin);
  });

  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
