import "./style.css";
import "./productivity.js";
import "./advanced.js";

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
const HISTORY_KEY = "encovoice-document-history-v1";

let documents = [];
let activeDocumentId = null;
let isListening = false;
let isStarting = false;
let isTranscribing = false;
let finalTranscript = "";
let mediaRecorder = null;
let recordingStream = null;
let recordedChunks = [];
let recordingLanguage = "en-PH";
let whisperWorker = null;
let whisperRequestId = 0;
let pendingWhisperRequest = null;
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
  const nextTitle = documentTitleInput.value.trim() || "Untitled document";
  const nextContent = transcriptBox.value;
  if (doc.title !== nextTitle || doc.content !== nextContent) {
    const history = safeRead(HISTORY_KEY, {});
    const entries = Array.isArray(history[doc.id]) ? history[doc.id] : [];
    if (doc.content || doc.title !== "Untitled document") entries.unshift({ title: doc.title, content: doc.content, savedAt: new Date().toISOString() });
    history[doc.id] = entries.slice(0, 20);
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(history)); } catch { /* History is optional if storage is full. */ }
  }
  doc.title = nextTitle;
  doc.content = nextContent;
  doc.folder = $("#documentFolder")?.value || doc.folder || "General";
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
  if (isStarting || isListening || isTranscribing) {
    statusText.textContent = "Finish the current recording and transcription before creating another document.";
    showView("voice");
    return;
  }
  // Save the current document before creating and opening another one.
  clearTimeout(saveTimer);
  updateActiveDocument();
  persistDocuments();

  const doc = { id: makeId(), title: "Untitled document", content: "", folder: "General", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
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
  if (isStarting || isListening || isTranscribing) {
    statusText.textContent = "Finish the current recording and transcription before opening another document.";
    showView("voice");
    return;
  }

  // Flush the previous document before changing the active document.
  clearTimeout(saveTimer);
  updateActiveDocument();
  persistDocuments();

  activeDocumentId = id;
  documentTitleInput.value = doc.title || "Untitled document";
  if ($("#documentFolder")) $("#documentFolder").value = doc.folder || "General";
  transcriptBox.value = doc.content || "";
  finalTranscript = transcriptBox.value;
  updateWordCount();
  saveStatus.textContent = "Saved locally";
  renderDocumentList();
  renderRecentDocuments();
}

function showDocumentHistory(doc) {
  const history = safeRead(HISTORY_KEY, {});
  const entries = Array.isArray(history[doc.id]) ? history[doc.id] : [];
  const dialog = document.createElement("dialog");
  dialog.className = "history-dialog";
  const heading = document.createElement("h2"); heading.textContent = "Version history — " + (doc.title || "Untitled document");
  const close = document.createElement("button"); close.className = "secondary-button"; close.textContent = "Close"; close.addEventListener("click", () => dialog.close());
  dialog.append(heading);
  if (!entries.length) { const empty = document.createElement("p"); empty.textContent = "No previous versions have been saved yet. Changes are captured as you edit."; dialog.append(empty); }
  for (const entry of entries) {
    const row = document.createElement("div"); row.className = "history-entry";
    const label = document.createElement("p"); label.textContent = (entry.title || "Untitled") + " · " + new Date(entry.savedAt).toLocaleString();
    const preview = document.createElement("p"); preview.textContent = (entry.content || "").slice(0, 180) || "(Empty document)";
    const restore = document.createElement("button"); restore.className = "secondary-button"; restore.textContent = "Restore this version";
    restore.addEventListener("click", () => {
      if (!window.confirm("Restore this earlier version? Your current content will be saved as another history entry.")) return;
      if (activeDocumentId === doc.id) { documentTitleInput.value = entry.title || "Untitled document"; transcriptBox.value = entry.content || ""; updateWordCount(); scheduleSave(); }
      else { doc.title = entry.title || "Untitled document"; doc.content = entry.content || ""; doc.updatedAt = new Date().toISOString(); persistDocuments(); renderDocumentList(); renderRecentDocuments(); }
      dialog.close();
    });
    row.append(label, preview, restore); dialog.append(row);
  }
  dialog.append(close); document.body.append(dialog); dialog.addEventListener("close", () => dialog.remove(), { once: true }); dialog.showModal();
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
    date.textContent = (doc.folder || "General") + " · Updated " + new Date(doc.updatedAt || Date.now()).toLocaleString();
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
      if (isStarting || isListening || isTranscribing) {
        statusText.textContent = "Finish recording and transcription before deleting a document.";
        showView("voice");
        return;
      }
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
    const historyButton = document.createElement("button");
    historyButton.className = "secondary-button";
    historyButton.type = "button";
    historyButton.textContent = "History";
    historyButton.addEventListener("click", () => showDocumentHistory(doc));
    actions.append(open, historyButton, remove);
    item.append(info, actions);
    list.append(item);
  }
}
function renderDashboardStats() {
  const docs = Array.isArray(documents) ? documents : [];
  const words = docs.reduce((sum, doc) => sum + ((doc.content || "").trim() ? doc.content.trim().split(/\s+/).length : 0), 0);
  const folders = new Set(docs.map(doc => doc.folder || "General"));
  if ($("#statDocuments")) $("#statDocuments").textContent = String(docs.length);
  if ($("#statWords")) $("#statWords").textContent = words.toLocaleString();
  if ($("#statFolders")) $("#statFolders").textContent = String(folders.size);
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
  renderDashboardStats();
}
window.addEventListener("encovoice-save-document", (event) => {
  const detail = event.detail || {};
  if (typeof detail.content !== "string" || !detail.content.trim()) return;
  const now = new Date().toISOString();
  documents.unshift({
    id: makeId(),
    title: String(detail.title || "Productivity result").slice(0, 120),
    content: detail.content,
    folder: String(detail.folder || "General").slice(0, 40),
    createdAt: now,
    updatedAt: now
  });
  detail.saved = persistDocuments();
  if (detail.saved) {
    renderDocumentList();
    renderRecentDocuments();
  }
});

function showView(view) {
  document.querySelectorAll(".app-view").forEach((section) => section.classList.add("hidden"));
  const target = $("#view-" + view);
  if (target) target.classList.remove("hidden");
  document.querySelectorAll(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.view === view));
  if (view === "documents") renderDocumentList();
  if (view === "dashboard") renderRecentDocuments();
}
function navigateTo(view) {
  const availableViews = ["dashboard", "voice", "documents", "backup", "translation", "writing", "summary", "lecture", "meeting", "formatting", "grammar", "toolkit"];
  if (availableViews.includes(view)) showView(view);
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
}

function microphoneErrorMessage(error) {
  const name = error?.name || "UnknownError";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Microphone permission is blocked. In Windows Settings > Privacy & security > Microphone, enable Microphone access and Let desktop apps access your microphone, then reopen EncoVoice.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "No microphone was detected. Connect one or enable your laptop's built-in microphone in Windows Sound settings.";
  }
  if (name === "NotReadableError" || name === "TrackStartError") {
    return "Windows could not open the microphone. Close other apps using it and check the selected input in Windows Sound settings.";
  }
  if (name === "OverconstrainedError") {
    return "This microphone does not support the requested audio settings. Check your Windows input device and try again.";
  }
  return "Microphone problem (" + name + "): " + (error?.message || "Check Windows sound and privacy settings.");
}

async function requestMicrophone() {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Microphone capture is unavailable in this app. Restart EncoVoice and check Windows microphone privacy settings.");
  }
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: { ideal: 1 }, sampleRate: { ideal: 48000 }, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: false
    });
  } catch (error) {
    if (error?.name === "OverconstrainedError") {
      return navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    }
    throw error;
  }
}

async function checkMicrophone() {
  if (isStarting || isListening || isTranscribing) {
    statusText.textContent = "Stop voice typing and wait for transcription to finish before checking the microphone.";
    return;
  }
  checkMicButton.disabled = true;
  checkMicButton.textContent = "Checking…";
  statusText.textContent = "Checking Windows microphone access…";
  let stream;
  try {
    stream = await requestMicrophone();
    const tracks = stream.getAudioTracks().filter((track) => track.readyState === "live");
    if (!tracks.length) throw new Error("Windows did not provide an active audio input.");
    const name = tracks[0].label || "Default microphone";
    statusText.textContent = "Microphone access works: " + name + ". Whisper will process recordings locally.";
  } catch (error) {
    statusText.textContent = microphoneErrorMessage(error);
  } finally {
    stream?.getTracks().forEach((track) => track.stop());
    checkMicButton.disabled = false;
    checkMicButton.textContent = "Check microphone";
  }
}

function getWhisperWorker() {
  if (whisperWorker) return whisperWorker;
  whisperWorker = new Worker(new URL("./whisper.worker.js", import.meta.url), { type: "module" });

  whisperWorker.addEventListener("message", (event) => {
    const message = event.data || {};
    if (message.type === "progress") {
      const percent = Number.isFinite(message.progress) ? " " + Math.round(message.progress) + "%" : "";
      statusText.textContent = "Loading the included Whisper model" + percent + "…";
      return;
    }
    if (message.type === "status") {
      statusText.textContent = message.message || "Preparing local transcription…";
      return;
    }
    if (!pendingWhisperRequest || message.id !== pendingWhisperRequest.id) return;
    if (message.type === "result") {
      pendingWhisperRequest.resolve(message.text || "");
      pendingWhisperRequest = null;
    } else if (message.type === "error") {
      pendingWhisperRequest.reject(new Error(message.message || "Whisper transcription failed."));
      pendingWhisperRequest = null;
    }
  });

  whisperWorker.addEventListener("error", (event) => {
    const failedWorker = whisperWorker;
    whisperWorker = null;
    failedWorker?.terminate();
    if (pendingWhisperRequest) {
      pendingWhisperRequest.reject(new Error(event.message || "The local Whisper worker could not start."));
      pendingWhisperRequest = null;
    }
    statusText.textContent = "Local transcription engine error. The worker was reset; you can try recording again.";
  });

  return whisperWorker;
}

function normalizeSpeechAudio(samples) {
  // Remove DC offset and normalize by average speech energy, not a single loud click.
  let mean = 0;
  for (let i = 0; i < samples.length; i += 1) mean += samples[i];
  mean /= Math.max(samples.length, 1);

  let energy = 0;
  for (let i = 0; i < samples.length; i += 1) {
    samples[i] -= mean;
    energy += samples[i] * samples[i];
  }
  const rms = Math.sqrt(energy / Math.max(samples.length, 1));
  if (rms > 0.00001) {
    const gain = Math.min(4, 0.12 / rms);
    for (let i = 0; i < samples.length; i += 1) {
      samples[i] = Math.max(-0.98, Math.min(0.98, samples[i] * gain));
    }
  }
  return samples;
}

async function convertToMono16k(audioBuffer) {
  const targetRate = 16000;
  const outputLength = Math.max(1, Math.ceil(audioBuffer.duration * targetRate));

  // Let Chromium's audio engine perform proper channel mixing and sample-rate
  // conversion instead of simple interpolation (which can add aliasing).
  if (window.OfflineAudioContext || window.webkitOfflineAudioContext) {
    const OfflineContext = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const offline = new OfflineContext(1, outputLength, targetRate);
    const source = offline.createBufferSource();
    source.buffer = audioBuffer;
    const speechHighPass = offline.createBiquadFilter();
    speechHighPass.type = "highpass";
    speechHighPass.frequency.value = 75;
    speechHighPass.Q.value = 0.707;
    source.connect(speechHighPass);
    speechHighPass.connect(offline.destination);
    source.start(0);
    const rendered = await offline.startRendering();
    return new Float32Array(rendered.getChannelData(0));
  }

  // Compatibility fallback for runtimes without OfflineAudioContext.
  const sourceRate = audioBuffer.sampleRate;
  const output = new Float32Array(outputLength);
  const channels = Array.from({ length: audioBuffer.numberOfChannels }, (_, index) => audioBuffer.getChannelData(index));
  for (let i = 0; i < outputLength; i += 1) {
    const sourcePosition = i * sourceRate / targetRate;
    const left = Math.min(Math.floor(sourcePosition), audioBuffer.length - 1);
    const right = Math.min(left + 1, audioBuffer.length - 1);
    const fraction = sourcePosition - left;
    let sample = 0;
    for (const channel of channels) sample += channel[left] + (channel[right] - channel[left]) * fraction;
    output[i] = sample / channels.length;
  }
  return output;
}

function transcribeWithWhisper(audio, language) {
  const worker = getWhisperWorker();
  if (pendingWhisperRequest) return Promise.reject(new Error("A transcription is already running."));
  const id = ++whisperRequestId;

  return new Promise((resolve, reject) => {
    pendingWhisperRequest = { id, resolve, reject };
    try {
      worker.postMessage({ type: "transcribe", id, audio, language }, [audio.buffer]);
    } catch (error) {
      pendingWhisperRequest = null;
      reject(error);
    }
  });
}

async function transcribeRecording(blob, language) {
  if (!blob || blob.size < 1500) {
    statusText.textContent = "The recording was too short or empty. Speak for a moment and try again.";
    return;
  }

  isTranscribing = true;
  recordButton.disabled = true;
  checkMicButton.disabled = true;
  statusText.textContent = "Preparing your recording for local transcription…";
  let audioContext;

  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) throw new Error("This computer does not support audio decoding in EncoVoice.");
    audioContext = new AudioContextClass();
    const decoded = await audioContext.decodeAudioData(await blob.arrayBuffer());
    if (!decoded.length || decoded.duration < 0.25) throw new Error("No usable speech audio was found in the recording.");

    const mono16k = await convertToMono16k(decoded);
    let inputEnergy = 0;
    let inputPeak = 0;
    for (let i = 0; i < mono16k.length; i += 1) {
      const sample = mono16k[i];
      inputEnergy += sample * sample;
      inputPeak = Math.max(inputPeak, Math.abs(sample));
    }
    const inputRms = Math.sqrt(inputEnergy / Math.max(mono16k.length, 1));
    const audio = normalizeSpeechAudio(mono16k);
    await audioContext.close();
    audioContext = null;

    statusText.textContent = "Starting local Whisper transcription using the included model…";
    const text = await transcribeWithWhisper(audio, language);
    if (!text) {
      statusText.textContent = "Whisper did not detect clear speech. Check the microphone level and try speaking a little closer to it.";
      return;
    }

    const existing = transcriptBox.value.trimEnd();
    transcriptBox.value = existing ? existing + " " + text : text;
    finalTranscript = transcriptBox.value;
    updateWordCount();
    scheduleSave();
    statusText.textContent = inputRms < 0.004
      ? "Transcription complete, but the microphone input was very quiet. Move closer to the microphone or raise the Windows input level for better accuracy."
      : inputPeak > 0.995
        ? "Transcription complete, but the recording may be clipping. Lower the microphone input level for clearer results."
        : "Transcription complete using high-accuracy local Whisper decoding. Your text was saved on this computer.";
  } catch (error) {
    const detail = error?.message || "Unknown transcription error.";
    statusText.textContent = "Local Whisper could not transcribe this recording: " + detail + " Check the bundled model files and try again.";
  } finally {
    if (audioContext) {
      try { await audioContext.close(); } catch { /* Audio context may already be closed. */ }
    }
    isTranscribing = false;
    recordButton.disabled = false;
    checkMicButton.disabled = false;
  }
}

function stopListening() {
  if (mediaRecorder && mediaRecorder.state !== "inactive") {
    statusText.textContent = "Finishing recording…";
    try { mediaRecorder.stop(); }
    catch (error) {
      statusText.textContent = "Could not finish the recording: " + (error.message || "Please try again.");
      recordingStream?.getTracks().forEach((track) => track.stop());
      recordingStream = null;
      setListening(false);
    }
  } else {
    recordingStream?.getTracks().forEach((track) => track.stop());
    recordingStream = null;
    setListening(false);
  }
}

async function startListening() {
  if (isStarting || isListening || isTranscribing) return;
  isStarting = true;
  recordButton.disabled = true;
  statusText.textContent = "Requesting microphone access…";

  try {
    recordingStream = await requestMicrophone();
    if (!recordingStream.getAudioTracks().some((track) => track.readyState === "live")) {
      throw new Error("Windows did not provide an active microphone stream.");
    }
    if (!window.MediaRecorder) throw new Error("Audio recording is not supported by this version of EncoVoice.");

    recordedChunks = [];
    recordingLanguage = languageSelect.value;
    let recordingFailed = false;
    const mimeType = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find((type) => MediaRecorder.isTypeSupported?.(type));
    const recorderOptions = { audioBitsPerSecond: 192000 };
    if (mimeType) recorderOptions.mimeType = mimeType;
    mediaRecorder = new MediaRecorder(recordingStream, recorderOptions);

    recordingStream.getAudioTracks().forEach((track) => {
      track.addEventListener("ended", () => {
        if (isListening && mediaRecorder && mediaRecorder.state !== "inactive") {
          statusText.textContent = "The microphone connection ended. Finishing the captured audio…";
          try { mediaRecorder.stop(); } catch { /* The recorder may already be stopping. */ }
        }
      }, { once: true });
    });

    mediaRecorder.addEventListener("dataavailable", (event) => {
      if (event.data && event.data.size > 0) recordedChunks.push(event.data);
    });

    mediaRecorder.addEventListener("error", (event) => {
      recordingFailed = true;
      statusText.textContent = "Microphone recording failed: " + (event.error?.message || "Check the Windows input device.");
      if (mediaRecorder && mediaRecorder.state !== "inactive") {
        try { mediaRecorder.stop(); } catch { /* Continue with cleanup below. */ }
      }
      recordingStream?.getTracks().forEach((track) => track.stop());
      recordingStream = null;
      isStarting = false;
      setListening(false);
      recordButton.disabled = false;
    });

    mediaRecorder.addEventListener("stop", () => {
      const completedBlob = new Blob(recordedChunks, { type: mediaRecorder?.mimeType || "audio/webm" });
      recordedChunks = [];
      recordingStream?.getTracks().forEach((track) => track.stop());
      recordingStream = null;
      mediaRecorder = null;
      setListening(false);
      if (recordingFailed) {
        statusText.textContent = "The recording failed and was not sent for transcription. Check your microphone and try again.";
        return;
      }
      void transcribeRecording(completedBlob, recordingLanguage);
    }, { once: true });

    mediaRecorder.start(1000);
    isStarting = false;
    recordButton.disabled = false;
    setListening(true);
    statusText.textContent = "Recording on this computer. Speak naturally, then press Stop to transcribe.";
  } catch (error) {
    recordingStream?.getTracks().forEach((track) => track.stop());
    recordingStream = null;
    mediaRecorder = null;
    isStarting = false;
    recordButton.disabled = false;
    setListening(false);
    statusText.textContent = error?.name ? microphoneErrorMessage(error) : (error?.message || "Could not start microphone recording.");
  }
}

recordButton.addEventListener("click", () => {
  if (isStarting || isTranscribing) return;
  if (isListening) stopListening();
  else void startListening();
});
checkMicButton.addEventListener("click", () => void checkMicrophone());
window.addEventListener("beforeunload", () => {
  if (mediaRecorder && mediaRecorder.state !== "inactive") {
    try { mediaRecorder.stop(); } catch { /* Window is closing. */ }
  }
  recordingStream?.getTracks().forEach((track) => track.stop());
  recordingStream = null;
  whisperWorker?.terminate();
});
transcriptBox.addEventListener("input", () => { finalTranscript = transcriptBox.value; updateWordCount(); scheduleSave(); });
documentTitleInput.addEventListener("input", scheduleSave);
$("#documentFolder")?.addEventListener("change", scheduleSave);
languageSelect.addEventListener("change", () => {
  if (isListening) { stopListening(); statusText.textContent = "Recording stopped because the speech language changed."; }
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify({ language: languageSelect.value })); } catch { /* Optional preference. */ }
});
$("#copyButton").addEventListener("click", async () => {
  if (!transcriptBox.value.trim()) { statusText.textContent = "There is no text to copy yet."; return; }
  try { await navigator.clipboard.writeText(transcriptBox.value); statusText.textContent = "Transcript copied."; }
  catch { statusText.textContent = "Copy was blocked. Select the text and copy it manually."; }
});
$("#clearButton").addEventListener("click", () => {
  if (isStarting || isListening || isTranscribing) { statusText.textContent = "Finish the current recording and transcription before clearing this document."; return; }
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
  if (isStarting || isListening || isTranscribing) {
    $("#backupStatus").textContent = "Finish recording and transcription before exporting a backup.";
    return;
  }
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
  if (isStarting || isListening || isTranscribing) {
    $("#backupStatus").textContent = "Finish recording and transcription before restoring a backup.";
    event.target.value = "";
    return;
  }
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
  const first = { id: makeId(), title: "Untitled document", content: "", folder: "General", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  documents.push(first);
  activeDocumentId = first.id;
  persistDocuments();
  openDocument(first.id);
}
renderDocumentList();
renderRecentDocuments();
showView("dashboard");
