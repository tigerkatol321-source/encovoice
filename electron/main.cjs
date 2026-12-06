const { app, BrowserWindow, session } = require("electron");
const path = require("node:path");

let mainWindow = null;

function isEncoVoiceWindow(webContents) {
  return Boolean(mainWindow && !mainWindow.isDestroyed() &&
    webContents && webContents === mainWindow.webContents);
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
  // Allow microphone media requests only from EncoVoice's own window.
  // Windows privacy settings still control whether the operating system
  // permits desktop apps to use the microphone.
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    callback(isEncoVoiceWindow(webContents) && permission === "media");
  });

  session.defaultSession.setPermissionCheckHandler((webContents, permission) => {
    return isEncoVoiceWindow(webContents) && permission === "media";
  });

  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});