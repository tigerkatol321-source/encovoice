import "./style.css";

const $ = (selector) => document.querySelector(selector);
const transcriptBox = $("#transcript");
const recordButton = $("#recordButton");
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
  if (value) statusText.textContent = "Listening… speak clearly, then select Stop.";
}
let shouldKeepListening = false;
let recognitionRestartCount = 0;
let recognitionRestartTimer = null;

function stopListening() {
  shouldKeepListening = false;
  clearTimeout(recognitionRestartTimer);
  if (recognition) {
    try { recognition.stop(); } catch { /* It may already be stopped. */ }
  }
  setListening(false);
}

async function startListening() {
  if (isListening || shouldKeepListening) return;

  if (!navigator.mediaDevices?.getUserMedia) {
    statusText.textContent = "This app cannot access a microphone in its current environment. Restart EncoVoice and check Windows microphone privacy settings.";
    return;
  }

  statusText.textContent = "Checking microphone access…";
  let permissionStream;
  try {
    permissionStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    permissionStream.getTracks().forEach((track) => track.stop());
  } catch (error) {
    if (error.name === "NotAllowedError" || error.name === "SecurityError") {
      statusText.textContent = "Microphone access is blocked. In Windows Settings > Privacy & security > Microphone, enable Microphone access and Let desktop apps access your microphone, then restart EncoVoice.";
    } else if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") {
      statusText.textContent = "No microphone was found. Connect a microphone or enable your laptop's built-in microphone.";
    } else if (error.name === "NotReadableError" || error.name === "TrackStartError") {
      statusText.textContent = "Windows could not open the microphone. Close other apps using it and check Windows Sound settings.";
    } else {
      statusText.textContent = "Microphone check failed: " + (error.message || error.name || "unknown error");
    }
    return;
  }

  if (!SpeechRecognition) {
    statusText.textContent = "The microphone permission works, but this EncoVoice build has no compatible speech-recognition engine. Voice transcription needs the offline Whisper engine; it is not installed in this build yet.";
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

  recognition.onstart = () => {
    setListening(true);
  };

  recognition.onresult = (event) => {
    let interim = "";
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const spoken = event.results[i][0].transcript;
      if (event.results[i].isFinal) finalTranscript += spoken + " ";
      else interim += spoken;
    }
    transcriptBox.value = finalTranscript + interim;
    updateWordCount();
    scheduleSave();
  };

  recognition.onerror = (event) => {
    const messages = {
      "not-allowed": "Speech recognition was blocked. Check Windows microphone privacy settings and restart EncoVoice.",
      "service-not-allowed": "The speech service is unavailable in this desktop build. An offline speech engine is needed.",
      "no-speech": "No speech was detected. Keep speaking or try again in a quieter place.",
      "network": "The online speech service could not be reached. Check your internet connection. If this repeats, this build needs the offline Whisper engine.",
      "audio-capture": "The speech service could not access the microphone. Check Windows Sound settings."
    };
    statusText.textContent = messages[event.error] || "Speech recognition error: " + event.error;
    if (["not-allowed", "service-not-allowed", "network", "audio-capture"].includes(event.error)) {
      shouldKeepListening = false;
      setListening(false);
    }
  };

  recognition.onend = () => {
    if (!shouldKeepListening) {
      setListening(false);
      if (!statusText.textContent.includes("blocked") &&
          !statusText.textContent.includes("unavailable") &&
          !statusText.textContent.includes("could not")) {
        statusText.textContent = "Voice typing stopped. Your text is saved locally.";
      }
      scheduleSave();
      return;
    }

    // Some Chromium builds end a continuous recognition session after a short pause.
    // Restart a limited number of times instead of silently switching the mic off.
    if (recognitionRestartCount < 2) {
      recognitionRestartCount += 1;
      statusText.textContent = "Reconnecting to speech recognition…";
      recognitionRestartTimer = setTimeout(() => {
        if (!shouldKeepListening || !recognition) return;
        try { recognition.start(); }
        catch {
          shouldKeepListening = false;
          setListening(false);
          statusText.textContent = "Speech recognition stopped unexpectedly. Please try again; if it repeats, this build needs the offline Whisper engine.";
        }
      }, 500);
    } else {
      shouldKeepListening = false;
      setListening(false);
      statusText.textContent = "Speech recognition kept stopping. This desktop build needs the offline Whisper engine for reliable voice typing.";
      scheduleSave();
    }
  };

  try {
    recognition.start();
    statusText.textContent = "Starting microphone…";
  } catch (error) {
    shouldKeepListening = false;
    setListening(false);
    statusText.textContent = "Could not start speech recognition: " + (error.message || "Please try again.");
  }
}

recordButton.addEventListener("click", () => {
  if (shouldKeepListening || isListening) stopListening();
  else void startListening();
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
