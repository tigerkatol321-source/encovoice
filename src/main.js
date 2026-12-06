import "./style.css";

const $ = (selector) => document.querySelector(selector);
const transcriptBox = $("#transcript");
const recordButton = $("#recordButton");
const checkMicButton = $("#checkMicButton");
const recordButtonText = $("#recordButtonText");
const statusText = $("#statusText");
const languageSelect = $("#languageSelect");
const wordCount = $("#wordCount");
const saveStatus = $("#saveStatus");
const documentTitleInput = $("#documentTitle");

const STORAGE_KEY = "encovoice-documents-v1";
const THEME_KEY = "encovoice-theme-v1";
const SETTINGS_KEY = "encovoice-settings-v1";
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

let documents = [];
let activeDocumentId = null;
let recognition = null;
let isListening = false;
let isStarting = false;
let finalTranscript = "";
let saveTimer = null;
let currentTheme = "light";

function makeId() {
  return window.crypto?.randomUUID?.() || "doc-" + Date.now() + "-" + Math.random().toString(16).slice(2);
}
function safeRead(key, fallback) {
  try { const value = localStorage.getItem(key); return value ? JSON.parse(value) : fallback; }
  catch { return fallback; }
}
function persistDocuments() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(documents));
    if (saveStatus) saveStatus.textContent = "Saved locally";
    return true;
  } catch {
    if (saveStatus) saveStatus.textContent = "Storage full — export a backup";
    if (statusText) statusText.textContent = "Could not save. Your computer's app storage may be full.";
    return false;
  }
}
function updateWordCount() {
  const words = transcriptBox.value.trim() ? transcriptBox.value.trim().split(/\s+/).length : 0;
  wordCount.textContent = words + (words === 1 ? " word" : " words");
}
function updateActiveDocument() {
  if (!activeDocumentId) return;
  const doc = documents.find((item) => item.id === activeDocumentId);
  if (!doc) return;
  doc.title = documentTitleInput.value.trim() || "Untitled document";
  doc.content = transcriptBox.value;
  doc.updatedAt = new Date().toISOString();
}
function scheduleSave() {
  if (saveStatus) saveStatus.textContent = "Saving…";
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    updateActiveDocument();
    persistDocuments();
    renderDocumentList();
    renderRecentDocuments();
  }, 250);
}
function createDocument() {
  // Save the current document before creating and opening another one.
  clearTimeout(saveTimer);
  updateActiveDocument();
  persistDocuments();

  const doc = { id: makeId(), title: "Untitled document", content: "", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  documents.unshift(doc);
  persistDocuments();
  // Keep the previous active ID until openDocument has flushed it.
  openDocument(doc.id);
  showView("voice");
  documentTitleInput.focus();
}
function openDocument(id) {
  const doc = documents.find((item) => item.id === id);
  if (!doc) return;
  if (shouldKeepListening || isListening) stopListening();

  // Flush the previous document before changing the active document.
  clearTimeout(saveTimer);
  updateActiveDocument();
  persistDocuments();

  activeDocumentId = id;
  documentTitleInput.value = doc.title || "Untitled document";
  transcriptBox.value = doc.content || "";
  finalTranscript = transcriptBox.value;
  updateWordCount();
  saveStatus.textContent = "Saved locally";
  renderDocumentList();
  renderRecentDocuments();
}
function renderDocumentList() {
  const list = $("#documentList");
  const empty = $("#emptyDocuments");
  if (!list || !empty) return;
  const query = ($("#documentSearch")?.value || "").trim().toLowerCase();
  const filtered = documents.filter((doc) => (doc.title + " " + doc.content).toLowerCase().includes(query));
  list.replaceChildren();
  empty.hidden = filtered.length > 0;
  empty.textContent = filtered.length === 0 && query ? "No documents match your search." : "No documents yet. Create a document to get started.";
  for (const doc of filtered) {
    const item = document.createElement("article");
    item.className = "document-list-item";
    const info = document.createElement("div");
    info.className = "document-list-info";
    const title = document.createElement("strong");
    title.textContent = doc.title || "Untitled document";
    const preview = document.createElement("span");
    preview.textContent = (doc.content || "No text yet").replace(/\s+/g, " ").slice(0, 105);
    const date = document.createElement("small");
    date.textContent = "Updated " + new Date(doc.updatedAt || Date.now()).toLocaleString();
    info.append(title, preview, date);
    const actions = document.createElement("div");
    actions.className = "document-list-actions";
    const open = document.createElement("button");
    open.className = "secondary-button";
    open.type = "button";
    open.textContent = "Open";
    open.addEventListener("click", () => { openDocument(doc.id); showView("voice"); });
    const remove = document.createElement("button");
    remove.className = "secondary-button danger-button";
    remove.type = "button";
    remove.textContent = "Delete";
    remove.addEventListener("click", () => {
      if (!window.confirm("Delete “" + (doc.title || "Untitled document") + "”? This cannot be undone unless you have a backup.")) return;
      documents = documents.filter((entry) => entry.id !== doc.id);
      if (activeDocumentId === doc.id) {
        if (documents[0]) openDocument(documents[0].id);
        else {
          activeDocumentId = null;
          documentTitleInput.value = "Untitled document";
          transcriptBox.value = "";
          finalTranscript = "";
          updateWordCount();
        }
      }
      persistDocuments();
      renderDocumentList();
      renderRecentDocuments();
    });
    actions.append(open, remove);
    item.append(info, actions);
    list.append(item);
  }
}
function renderRecentDocuments() {
  const list = $("#recentDocuments");
  const empty = $("#recentEmpty");
  if (!list || !empty) return;
  list.replaceChildren();
  const recent = [...documents].sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0)).slice(0, 4);
  empty.hidden = recent.length > 0;
  for (const doc of recent) {
    const row = document.createElement("div");
    row.className = "recent-row";
    const icon = document.createElement("span");
    icon.className = "recent-file-icon";
    icon.textContent = "▤";
    const info = document.createElement("div");
    info.className = "recent-info";
    const title = document.createElement("strong");
    title.textContent = doc.title || "Untitled document";
    const meta = document.createElement("small");
    meta.textContent = (doc.content || "No content yet").replace(/\s+/g, " ").slice(0, 65) + " · " + new Date(doc.updatedAt || Date.now()).toLocaleDateString();
    info.append(title, meta);
    const open = document.createElement("button");
    open.className = "recent-open";
    open.type = "button";
    open.textContent = "Open";
    open.addEventListener("click", () => { openDocument(doc.id); showView("voice"); });
    row.append(icon, info, open);
    list.append(row);
  }
}
function showView(view) {
  document.querySelectorAll(".app-view").forEach((section) => section.classList.add("hidden"));
  const target = $("#view-" + view);
  if (target) target.classList.remove("hidden");
  document.querySelectorAll(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.view === view));
  if (view === "documents") renderDocumentList();
  if (view === "dashboard") renderRecentDocuments();
}
function navigateTo(view) {
  if (["dashboard", "voice", "documents", "backup"].includes(view)) {
    showView(view);
    return;
  }
  const nav = document.querySelector('.nav-item[data-view="' + view + '"]');
  const label = nav?.querySelector("span:nth-child(2)")?.textContent || "Feature";
  $("#comingSoonTitle").textContent = label;
  $("#comingSoonFeature").textContent = label + " is in development";
  showView("coming-soon");
  document.querySelectorAll(".nav-item").forEach((item) => item.classList.remove("active"));
  nav?.classList.add("active");
}
function applyTheme(theme) {
  const dark = theme === "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  $("#themeIcon").textContent = dark ? "☀" : "☾";
  $("#themeButton").setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0d1727" : "#f4f7fc");
}
currentTheme = safeRead(THEME_KEY, "light") === "dark" ? "dark" : "light";
applyTheme(currentTheme);
$("#themeButton").addEventListener("click", () => {
  currentTheme = currentTheme === "light" ? "dark" : "light";
  applyTheme(currentTheme);
  try { localStorage.setItem(THEME_KEY, JSON.stringify(currentTheme)); } catch { /* Theme still works for this session. */ }
});

function setListening(value) {
  isListening = value;
  recordButton.classList.toggle("is-recording", value);
  recordButtonText.textContent = value ? "Stop voice typing" : "Start voice typing";
  recordButton.disabled = value || isStarting ? false : false;
  if (value) statusText.textContent = "Listening… speak clearly, then select Stop.";
}
let shouldKeepListening = false;
let recognitionRestartCount = 0;
let recognitionRestartTimer = null;

function microphoneErrorMessage(error) {
  const name = error?.name || "UnknownError";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Microphone permission is blocked. In Windows Settings > Privacy & security > Microphone, turn on Microphone access and Let desktop apps access your microphone. Then close and reopen EncoVoice.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "No microphone was detected. Connect a microphone or enable the built-in microphone in Windows Settings > System > Sound > Input.";
  }
  if (name === "NotReadableError" || name === "TrackStartError") {
    return "Windows found the microphone but could not open it. Close other apps using the mic, check the input device in Windows Sound settings, and try again.";
  }
  if (name === "OverconstrainedError") {
    return "The selected microphone settings are not supported by this device. Check the input device in Windows Sound settings.";
  }
  return "Microphone check failed (" + name + "): " + (error?.message || "Please check Windows sound and privacy settings.");
}

async function requestMicrophone() {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Microphone capture is unavailable in this app runtime. Update or reinstall EncoVoice and check Windows microphone privacy settings.");
  }

  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      },
      video: false
    });
  } catch (error) {
    // Retry with the browser's simplest audio constraint for older drivers.
    if (error?.name === "OverconstrainedError" || error?.name === "NotReadableError") {
      return navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    }
    throw error;
  }
}

async function checkMicrophone() {
  if (isStarting || isListening || shouldKeepListening) {
    statusText.textContent = "Stop voice typing before running the microphone check.";
    return;
  }
  checkMicButton.disabled = true;
  checkMicButton.textContent = "Checking…";
  statusText.textContent = "Requesting microphone access…";
  let stream;
  try {
    stream = await requestMicrophone();
    const audioTracks = stream.getAudioTracks();
    if (!audioTracks.length || audioTracks.every((track) => track.readyState !== "live")) {
      throw new Error("Windows granted access but did not provide an active audio input.");
    }
    let inputCount = 0;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      inputCount = devices.filter((device) => device.kind === "audioinput").length;
    } catch { /* Some runtimes do not expose device labels or enumeration. */ }
    const deviceName = audioTracks[0].label || "Default microphone";
    statusText.textContent = "Microphone access works: " + deviceName + (inputCount ? " · " + inputCount + " input device(s) found." : ".") + " This checks access, not speech recognition.";
  } catch (error) {
    statusText.textContent = microphoneErrorMessage(error);
  } finally {
    stream?.getTracks().forEach((track) => track.stop());
    checkMicButton.disabled = false;
    checkMicButton.textContent = "Check microphone";
  }
}

function stopListening() {
  shouldKeepListening = false;
  clearTimeout(recognitionRestartTimer);
  if (recognition) {
    try { recognition.stop(); } catch { /* It may already be stopped. */ }
  }
  setListening(false);
}

async function startListening() {
  if (isStarting || isListening || shouldKeepListening) return;
  isStarting = true;
  recordButton.disabled = true;
  statusText.textContent = "Checking microphone access…";

  let permissionStream;
  try {
    permissionStream = await requestMicrophone();
    const activeTracks = permissionStream.getAudioTracks().filter((track) => track.readyState === "live");
    if (!activeTracks.length) throw new Error("The microphone did not provide a live audio stream.");
  } catch (error) {
    statusText.textContent = microphoneErrorMessage(error);
    isStarting = false;
    recordButton.disabled = false;
    return;
  } finally {
    permissionStream?.getTracks().forEach((track) => track.stop());
  }

  if (!SpeechRecognition) {
    statusText.textContent = "Microphone access is working, but this Electron build does not provide a compatible speech-recognition engine. Voice typing needs the offline Whisper engine, which is not integrated yet.";
    isStarting = false;
    recordButton.disabled = false;
    return;
  }

  finalTranscript = transcriptBox.value;
  if (finalTranscript && !/\s$/.test(finalTranscript)) finalTranscript += " ";
  shouldKeepListening = true;
  recognitionRestartCount = 0;
  recognition = new SpeechRecognition();
  recognition.lang = languageSelect.value;
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  recognition.onstart = () => {
    isStarting = false;
    recordButton.disabled = false;
    setListening(true);
  };

  recognition.onresult = (event) => {
    let interim = "";
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const spoken = event.results[i][0].transcript;
      if (event.results[i].isFinal) {
        finalTranscript += spoken + " ";
        recognitionRestartCount = 0;
      } else {
        interim += spoken;
      }
    }
    transcriptBox.value = finalTranscript + interim;
    updateWordCount();
    scheduleSave();
  };

  recognition.onerror = (event) => {
    const messages = {
      "not-allowed": "Speech recognition permission was denied. Check Windows microphone privacy settings, then restart EncoVoice.",
      "service-not-allowed": "The speech-recognition service is unavailable in this Electron build. Microphone access may work, but transcription needs a compatible engine.",
      "no-speech": "No speech was detected. Check that the correct microphone is selected as the Windows default input.",
      "network": "The online speech service could not be reached. Check the internet connection. This build does not yet include offline Whisper.",
      "audio-capture": "Speech recognition could not open the microphone. Check the Windows default input and close other apps using it.",
      "aborted": "Speech recognition was stopped."
    };
    statusText.textContent = messages[event.error] || "Speech recognition error: " + event.error;
    if (["not-allowed", "service-not-allowed", "network", "audio-capture"].includes(event.error)) {
      shouldKeepListening = false;
      setListening(false);
    }
  };

  recognition.onend = () => {
    if (!shouldKeepListening) {
      isStarting = false;
      recordButton.disabled = false;
      setListening(false);
      if (!statusText.textContent.includes("denied") &&
          !statusText.textContent.includes("unavailable") &&
          !statusText.textContent.includes("could not") &&
          !statusText.textContent.includes("blocked")) {
        statusText.textContent = "Voice typing stopped. Your text is saved locally.";
      }
      scheduleSave();
      return;
    }

    // Recover from short Chromium recognition sessions, but stop after repeated failures.
    if (recognitionRestartCount < 5) {
      recognitionRestartCount += 1;
      statusText.textContent = "Reconnecting to speech recognition (" + recognitionRestartCount + "/5)…";
      recognitionRestartTimer = setTimeout(() => {
        if (!shouldKeepListening || !recognition) return;
        try { recognition.start(); }
        catch {
          shouldKeepListening = false;
          isStarting = false;
          recordButton.disabled = false;
          setListening(false);
          statusText.textContent = "Speech recognition could not restart. Check the Windows default microphone and try again.";
        }
      }, Math.min(500 * recognitionRestartCount, 2000));
    } else {
      shouldKeepListening = false;
      isStarting = false;
      recordButton.disabled = false;
      setListening(false);
      statusText.textContent = "Speech recognition repeatedly stopped. The microphone may be available, but this build needs a compatible offline speech engine for reliable typing.";
      scheduleSave();
    }
  };

  try {
    recognition.start();
    statusText.textContent = "Starting speech recognition…";
  } catch (error) {
    shouldKeepListening = false;
    isStarting = false;
    recordButton.disabled = false;
    setListening(false);
    statusText.textContent = "Could not start speech recognition: " + (error.message || "Please try again.");
  }
}

recordButton.addEventListener("click", () => {
  if (isStarting) return;
  if (shouldKeepListening || isListening) stopListening();
  else void startListening();
});
checkMicButton.addEventListener("click", () => void checkMicrophone());
window.addEventListener("beforeunload", () => {
  shouldKeepListening = false;
  clearTimeout(recognitionRestartTimer);
  if (recognition) {
    try { recognition.abort(); } catch { /* Window is closing. */ }
  }
});
transcriptBox.addEventListener("input", () => { finalTranscript = transcriptBox.value; updateWordCount(); scheduleSave(); });
documentTitleInput.addEventListener("input", scheduleSave);
languageSelect.addEventListener("change", () => {
  if (shouldKeepListening || isListening) { stopListening(); statusText.textContent = "Language changed. Start voice typing again when ready."; }
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify({ language: languageSelect.value })); } catch { /* Optional preference. */ }
});
$("#copyButton").addEventListener("click", async () => {
  if (!transcriptBox.value.trim()) { statusText.textContent = "There is no text to copy yet."; return; }
  try { await navigator.clipboard.writeText(transcriptBox.value); statusText.textContent = "Transcript copied."; }
  catch { statusText.textContent = "Copy was blocked. Select the text and copy it manually."; }
});
$("#clearButton").addEventListener("click", () => {
  if (transcriptBox.value && !window.confirm("Clear the text in this document?")) return;
  stopListening();
  transcriptBox.value = "";
  finalTranscript = "";
  updateWordCount();
  scheduleSave();
  statusText.textContent = "Document text cleared.";
});
$("#saveDocumentButton").addEventListener("click", () => {
  updateActiveDocument();
  if (persistDocuments()) statusText.textContent = "Document saved on this computer.";
});
$("#newDocumentButton").addEventListener("click", createDocument);
$("#documentSearch").addEventListener("input", renderDocumentList);

document.querySelectorAll(".nav-item").forEach((item) => item.addEventListener("click", () => navigateTo(item.dataset.view)));
document.querySelectorAll("[data-action]").forEach((button) => button.addEventListener("click", () => navigateTo(button.dataset.action)));
document.querySelectorAll("[data-view]").forEach((link) => {
  if (link.classList.contains("brand")) link.addEventListener("click", (event) => { event.preventDefault(); showView("dashboard"); });
});

function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$("#exportBackupButton").addEventListener("click", () => {
  updateActiveDocument();
  persistDocuments();
  const backup = { app: "EncoVoice", formatVersion: 1, exportedAt: new Date().toISOString(), documents, settings: safeRead(SETTINGS_KEY, {}) };
  const date = new Date().toISOString().slice(0, 10);
  downloadFile("EncoVoice-Backup-" + date + ".json", JSON.stringify(backup, null, 2), "application/json");
  $("#backupStatus").textContent = "Backup exported. Keep the JSON file somewhere safe.";
});
$("#importBackupButton").addEventListener("click", () => $("#backupFileInput").click());
$("#backupFileInput").addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const backup = JSON.parse(await file.text());
    if (backup.app !== "EncoVoice" || backup.formatVersion !== 1 || !Array.isArray(backup.documents)) throw new Error("This is not a supported EncoVoice backup.");
    const valid = backup.documents.every((doc) => doc && typeof doc.id === "string" && typeof doc.title === "string" && typeof doc.content === "string");
    if (!valid) throw new Error("The backup file contains invalid document data.");
    if (!window.confirm("Restore " + backup.documents.length + " document(s)? Your current document collection will be replaced.")) return;
    // Flush the current editor before replacing the collection.
    clearTimeout(saveTimer);
    updateActiveDocument();
    persistDocuments();

    documents = backup.documents;
    activeDocumentId = null;
    if (documents.length) openDocument(documents[0].id);
    else {
      documentTitleInput.value = "Untitled document";
      transcriptBox.value = "";
      finalTranscript = "";
      updateWordCount();
    }
    persistDocuments();
    renderDocumentList();
    renderRecentDocuments();
    $("#backupStatus").textContent = "Backup restored successfully.";
  } catch (error) {
    $("#backupStatus").textContent = error.message || "Could not restore this backup file.";
  } finally {
    event.target.value = "";
  }
});

documents = safeRead(STORAGE_KEY, []);
if (!Array.isArray(documents)) documents = [];
const settings = safeRead(SETTINGS_KEY, {});
if (settings.language) languageSelect.value = settings.language;
if (documents.length) openDocument(documents[0].id);
else {
  const first = { id: makeId(), title: "Untitled document", content: "", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  documents.push(first);
  activeDocumentId = first.id;
  persistDocuments();
  openDocument(first.id);
}
renderDocumentList();
renderRecentDocuments();
showView("dashboard");
