import { Document, Packer, Paragraph, TextRun } from "docx";
import "./advanced.css";

const $ = (id) => document.getElementById(id);
const root = document.querySelector("#advancedViews");
const nav = document.querySelector("#advancedNav");
if (root && nav) {
  nav.innerHTML = '<div class="sidebar-divider"></div><div class="sidebar-heading">MORE TOOLS</div><button class="nav-item" data-view="toolkit" type="button"><span class="nav-icon">✦</span><span>Smart toolkit</span><span class="soon-label">NEW</span></button>';
  root.innerHTML = `
    <section class="app-view hidden" id="view-toolkit">
      <div class="page-heading"><div><p class="eyebrow">ENHANCED WORKSPACE</p><h1>Smart toolkit</h1><p class="page-description">Extra tools for audio, study, documents, and everyday work.</p></div></div>
      <div class="toolkit-grid">
        <section class="panel-card toolkit-card toolkit-wide">
          <h2>Transcribe an audio file</h2><p class="muted-small">Choose a supported audio recording. Processing stays on this computer using the bundled Whisper model.</p>
          <label class="productivity-label" for="audioFileInput">Audio file</label><input id="audioFileInput" type="file" accept="audio/*,.wav,.mp3,.m4a,.webm,.ogg,.flac"/>
          <label class="productivity-label" for="audioLanguage">Speech language</label><select id="audioLanguage" class="toolkit-select"><option value="auto">Mixed English + Filipino (automatic)</option><option value="en-PH">English</option><option value="fil-PH">Filipino</option></select>
          <div class="toolkit-actions"><button class="primary-button" id="transcribeFileButton" type="button">Transcribe audio locally</button><span id="audioStatus" class="productivity-status" role="status" aria-live="polite">No audio selected.</span></div>
          <label class="productivity-label" for="audioTranscript">Transcript</label><textarea id="audioTranscript" class="productivity-output" placeholder="Your audio transcript will appear here…"></textarea>
          <div class="toolkit-actions"><button class="secondary-button" id="audioCopyButton" type="button">Copy transcript</button><button class="secondary-button" id="audioSaveButton" type="button">Save as document</button></div>
          <p class="productivity-privacy">Audio is decoded and transcribed locally. Review names, numbers, and technical terms.</p>
        </section>
        <section class="panel-card toolkit-card">
          <h2>Read text aloud</h2><p class="muted-small">Use an installed Windows speech voice to listen to text.</p>
          <textarea id="speakInput" class="productivity-input" placeholder="Paste text to read aloud…"></textarea>
          <div class="toolkit-actions"><button class="primary-button" id="speakButton" type="button">Read aloud</button><button class="secondary-button" id="stopSpeakButton" type="button">Stop</button></div>
          <p class="productivity-privacy">Uses the speech voices available on your computer. Voice availability depends on Windows language settings.</p>
        </section>
        <section class="panel-card toolkit-card">
          <h2>Study kit generator</h2><p class="muted-small">Create review cards and a practice quiz from your lesson text.</p>
          <textarea id="studyInput" class="productivity-input" placeholder="Paste lesson notes or a transcript…"></textarea>
          <div class="toolkit-actions"><button class="primary-button" id="flashcardButton" type="button">Make flashcards</button><button class="secondary-button" id="quizButton" type="button">Make quiz</button></div>
          <div id="studyOutput" class="study-output" aria-live="polite">Your study materials will appear here.</div>
          <button class="secondary-button" id="studySaveButton" type="button">Save study materials</button>
          <p class="productivity-privacy">Questions and cards are generated from sentence patterns. Check them against your lesson.</p>
        </section>
        <section class="panel-card toolkit-card">
          <h2>Document templates</h2><p class="muted-small">Start with a structured document for common school and work tasks.</p>
          <label class="productivity-label" for="templateType">Template</label><select id="templateType" class="toolkit-select"><option value="report">School report</option><option value="essay">Essay</option><option value="letter">Formal letter</option><option value="meeting">Meeting minutes</option><option value="lecture">Lecture notes</option><option value="research">Research outline</option></select>
          <label class="productivity-label" for="templateTitle">Document title</label><input id="templateTitle" class="toolkit-text" value="Untitled document"/>
          <button class="primary-button" id="createTemplateButton" type="button">Create from template</button>
          <p class="productivity-privacy">The template is saved to your local EncoVoice Documents.</p>
        </section>
        <section class="panel-card toolkit-card">
          <h2>Personal vocabulary</h2><p class="muted-small">Keep a local list of names and technical terms to review while proofreading transcripts.</p>
          <input id="vocabWord" class="toolkit-text" placeholder="Word or name"/>
          <input id="vocabMeaning" class="toolkit-text" placeholder="Meaning or pronunciation note (optional)"/>
          <button class="primary-button" id="addVocabButton" type="button">Add vocabulary</button>
          <div id="vocabList" class="vocab-list"></div>
          <p class="productivity-privacy">Vocabulary stays on this computer. It is a review list and does not automatically change Whisper's model.</p>
        </section>
        <section class="panel-card toolkit-card">
          <h2>PDF reader</h2><p class="muted-small">Open a PDF from your computer for reading inside EncoVoice.</p><input id="pdfReaderInput" type="file" accept="application/pdf,.pdf"/><iframe id="pdfReaderFrame" title="PDF document preview" hidden style="width:100%;height:420px;border:1px solid var(--line);border-radius:8px;background:white"></iframe><p class="productivity-privacy">The selected PDF is opened locally in the app and is not uploaded.</p></section><section class="panel-card toolkit-card"><h2>Export and print</h2><p class="muted-small">Export the text currently in Voice Studio or print it to PDF using Windows.</p>
          <div class="toolkit-actions"><button class="primary-button" id="exportTxtButton" type="button">Export TXT</button><button class="secondary-button" id="exportDocxButton" type="button">Export DOCX</button><button class="secondary-button" id="exportPdfButton" type="button">Print / Save PDF</button></div>
          <p class="productivity-privacy">DOCX and TXT are downloaded directly. For PDF, choose “Microsoft Print to PDF” or “Save as PDF” in the print dialog.</p>
        </section>
        <section class="panel-card toolkit-card">
          <h2>Keyboard shortcuts</h2><p class="muted-small">Quick actions while working in EncoVoice.</p>
          <div class="shortcut-row"><kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>N</kbd><span>New document</span></div>
          <div class="shortcut-row"><kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>S</kbd><span>Save current document</span></div>
          <div class="shortcut-row"><kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>E</kbd><span>Open Smart Toolkit</span></div>
          <p class="productivity-privacy">Shortcuts are disabled while typing in text fields.</p>
        </section>
      </div>
    </section>`;
}

const status = (message) => { const node = $("audioStatus"); if (node) node.textContent = message; };
let audioWorker = null;
let requestId = 0;
let pending = null;

function getWorker() {
  if (audioWorker) return audioWorker;
  audioWorker = new Worker(new URL("./whisper.worker.js", import.meta.url), { type: "module" });
  audioWorker.addEventListener("message", (event) => {
    const msg = event.data || {};
    if (msg.type === "progress") { status("Loading bundled Whisper model" + (Number.isFinite(msg.progress) ? " " + Math.round(msg.progress) + "%" : "") + "…"); return; }
    if (msg.type === "status") { status(msg.message || "Transcribing locally…"); return; }
    if (!pending || msg.id !== pending.id) return;
    if (msg.type === "result") { pending.resolve(msg.text || ""); pending = null; }
    if (msg.type === "error") { pending.reject(new Error(msg.message || "Transcription failed.")); pending = null; }
  });
  audioWorker.addEventListener("error", (event) => {
    audioWorker?.terminate(); audioWorker = null;
    if (pending) { pending.reject(new Error(event.message || "Audio transcription worker failed.")); pending = null; }
  });
  return audioWorker;
}
function runWhisper(audio, language) {
  if (pending) return Promise.reject(new Error("Another audio transcription is already running."));
  const id = ++requestId;
  return new Promise((resolve, reject) => {
    pending = { id, resolve, reject };
    try { getWorker().postMessage({ type: "transcribe", id, audio, language }, [audio.buffer]); }
    catch (error) { pending = null; reject(error); }
  });
}
async function toMono16k(blob) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) throw new Error("Audio decoding is not supported on this computer.");
  const context = new Audio();
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    const rate = 16000;
    const length = Math.max(1, Math.ceil(decoded.duration * rate));
    const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!Offline) throw new Error("Audio conversion is unavailable in this app.");
    const offline = new Offline(1, length, rate);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start(0);
    const rendered = await offline.startRendering();
    const samples = new Float32Array(rendered.getChannelData(0));
    let mean = 0;
    for (const value of samples) mean += value;
    mean /= Math.max(1, samples.length);
    let square = 0;
    for (let i = 0; i < samples.length; i++) { samples[i] -= mean; square += samples[i] * samples[i]; }
    const rms = Math.sqrt(square / Math.max(1, samples.length));
    if (rms > 0.00001) {
      const gain = Math.min(4, 0.12 / rms);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.max(-0.98, Math.min(0.98, samples[i] * gain));
    }
    return samples;
  } finally { await context.close().catch(() => {}); }
}

$("transcribeFileButton")?.addEventListener("click", async () => {
  const file = $("audioFileInput").files?.[0];
  if (!file) { status("Choose an audio file first."); return; }
  const button = $("transcribeFileButton");
  button.disabled = true;
  try {
    status("Preparing audio locally…");
    const audio = await toMono16k(file);
    if (audio.length < 4000) throw new Error("The audio file is too short.");
    const result = await runWhisper(audio, $("audioLanguage").value);
    $("audioTranscript").value = result;
    status(result ? "Transcription complete. Review the transcript." : "No clear speech was detected.");
  } catch (error) { status("Could not transcribe this file: " + (error.message || "Unknown error")); }
  finally { button.disabled = false; }
});
$("audioCopyButton")?.addEventListener("click", async () => {
  const value = $("audioTranscript").value;
  if (!value.trim()) { status("There is no transcript to copy."); return; }
  try { await navigator.clipboard.writeText(value); status("Transcript copied."); }
  catch { status("Clipboard unavailable. Select the text and copy it manually."); }
});
$("audioSaveButton")?.addEventListener("click", () => {
  const content = $("audioTranscript").value.trim();
  if (!content) { status("Transcribe an audio file first."); return; }
  const detail = { title: "Audio transcript — " + new Date().toLocaleDateString(), content, saved: false, folder: "Study" };
  window.dispatchEvent(new CustomEvent("encovoice-save-document", { detail }));
  status(detail.saved ? "Transcript saved to Documents." : "Could not save the transcript.");
});

$("speakButton")?.addEventListener("click", () => {
  const text = $("speakInput").value.trim();
  if (!text) return;
  if (!("speechSynthesis" in window)) { alert("Text-to-speech is unavailable on this computer."); return; }
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-PH";
  speechSynthesis.speak(utterance);
});
$("stopSpeakButton")?.addEventListener("click", () => window.speechSynthesis?.cancel());

function splitSentences(text) { return (text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || []).map(s => s.trim()).filter(s => s.length > 20); }
let studyResult = "";
function buildStudy(kind) {
  const text = $("studyInput").value.trim();
  if (!text) { $("studyOutput").textContent = "Paste some lesson text first."; return; }
  const sentences = splitSentences(text);
  if (!sentences.length) { $("studyOutput").textContent = "Add more lesson text to generate study materials."; return; }
  if (kind === "cards") {
    studyResult = "FLASHCARDS\n\n" + sentences.slice(0, 12).map((sentence, index) => "CARD " + (index + 1) + "\nQ: What is the key idea in this statement?\nA: " + sentence).join("\n\n");
  } else {
    studyResult = "PRACTICE QUIZ\n\n" + sentences.slice(0, 10).map((sentence, index) => (index + 1) + ". True or False: " + sentence + "\nAnswer: True").join("\n\n");
  }
  $("studyOutput").textContent = studyResult;
}
$("flashcardButton")?.addEventListener("click", () => buildStudy("cards"));
$("quizButton")?.addEventListener("click", () => buildStudy("quiz"));
$("studySaveButton")?.addEventListener("click", () => {
  if (!studyResult) return;
  const detail = { title: "Study materials — " + new Date().toLocaleDateString(), content: studyResult, saved: false, folder: "Study" };
  window.dispatchEvent(new CustomEvent("encovoice-save-document", { detail }));
  $("studyOutput").textContent = detail.saved ? studyResult + "\n\nSaved to Documents." : studyResult + "\n\nCould not save.";
});

const templates = {
  report: "SCHOOL REPORT\n\nTitle:\nSubject:\nName:\nDate:\n\nINTRODUCTION\n\nMAIN DISCUSSION\n\nCONCLUSION\n\nREFERENCES\n",
  essay: "ESSAY\n\nTitle:\n\nINTRODUCTION\n\nBODY\n\nCONCLUSION\n",
  letter: "FORMAL LETTER\n\nDate:\nRecipient:\nAddress:\n\nDear __________________,\n\n[Write your message here.]\n\nRespectfully,\n[Your name]\n",
  meeting: "MEETING MINUTES\n\nMeeting title:\nDate and time:\nParticipants:\n\nAGENDA\n\nDISCUSSION\n\nDECISIONS\n\nACTION ITEMS\n",
  lecture: "LECTURE NOTES\n\nSubject / Topic:\nDate:\nInstructor:\n\nLEARNING OBJECTIVES\n\nKEY POINTS\n\nIMPORTANT TERMS\n\nQUESTIONS TO REVIEW\n",
  research: "RESEARCH OUTLINE\n\nWorking title:\nResearch problem:\nObjectives:\n\nBACKGROUND\n\nRESEARCH QUESTIONS\n\nMETHODS\n\nEXPECTED OUTPUT\n\nREFERENCES\n"
};
$("createTemplateButton")?.addEventListener("click", () => {
  const type = $("templateType").value;
  const detail = { title: $("templateTitle").value.trim() || "Untitled template", content: templates[type], saved: false, folder: "Work" };
  window.dispatchEvent(new CustomEvent("encovoice-save-document", { detail }));
  if (detail.saved) alert("Template saved to Documents.");
  else alert("Could not save the template. Check available storage.");
});

const VOCAB_KEY = "encovoice-vocabulary-v1";
function readVocab() { try { const value = JSON.parse(localStorage.getItem(VOCAB_KEY) || "[]"); return Array.isArray(value) ? value : []; } catch { return []; } }
function renderVocab() {
  const list = $("vocabList"); if (!list) return;
  list.replaceChildren();
  for (const [index, item] of readVocab().entries()) {
    const row = document.createElement("div"); row.className = "vocab-row";
    const text = document.createElement("span"); text.textContent = item.word + (item.meaning ? " — " + item.meaning : "");
    const remove = document.createElement("button"); remove.type = "button"; remove.className = "secondary-button"; remove.textContent = "Remove";
    remove.addEventListener("click", () => { const values = readVocab(); values.splice(index, 1); localStorage.setItem(VOCAB_KEY, JSON.stringify(values)); renderVocab(); });
    row.append(text, remove); list.append(row);
  }
}
$("addVocabButton")?.addEventListener("click", () => {
  const word = $("vocabWord").value.trim();
  if (!word) return;
  const values = readVocab(); values.unshift({ word, meaning: $("vocabMeaning").value.trim() });
  localStorage.setItem(VOCAB_KEY, JSON.stringify(values.slice(0, 300)));
  $("vocabWord").value = ""; $("vocabMeaning").value = ""; renderVocab();
});
renderVocab();

let activePdfUrl = null;\n$("pdfReaderInput")?.addEventListener("change", () => {\n  const file = $("pdfReaderInput").files?.[0];\n  if (!file) return;\n  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) { alert("Choose a PDF file."); return; }\n  if (activePdfUrl) URL.revokeObjectURL(activePdfUrl);\n  activePdfUrl = URL.createObjectURL(file);\n  $("pdfReaderFrame").src = activePdfUrl;\n  $("pdfReaderFrame").hidden = false;\n});\n\nfunction download(filename, content, mime) {
  const blob = new Blob([content], { type: mime }); const url = URL.createObjectURL(blob);
  const link = document.createElement("a"); link.href = url; link.download = filename; document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}
function activeText() { return $("transcript")?.value || ""; }
$("exportTxtButton")?.addEventListener("click", () => {
  const text = activeText(); if (!text.trim()) { alert("There is no Voice Studio text to export."); return; }
  const title = ($("documentTitle")?.value || "EncoVoice-document").replace(/[^a-z0-9-_ ]/gi, "").trim().replace(/\s+/g, "-");
  download((title || "EncoVoice-document") + ".txt", text, "text/plain;charset=utf-8");
});

$("exportDocxButton")?.addEventListener("click", async () => {
  const text = activeText();
  if (!text.trim()) { alert("There is no Voice Studio text to export."); return; }
  const title = $("documentTitle")?.value || "EncoVoice document";
  const paragraphs = text.split(/\\r?\\n/).map(line => new Paragraph({ children: [new TextRun(line || " ")] }));
  const file = new Document({ sections: [{ properties: {}, children: [new Paragraph({ children: [new TextRun({ text: title, bold: true, size: 32 })] }), ...paragraphs] }] });
  try {
    const blob = await Packer.toBlob(file);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = (title.replace(/[^a-z0-9-_ ]/gi, "").trim() || "EncoVoice-document") + ".docx";
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500);
  } catch (error) { alert("Could not create the DOCX file: " + (error.message || "Unknown error")); }
});

$("exportPdfButton")?.addEventListener("click", () => {
  const text = activeText(); if (!text.trim()) { alert("There is no Voice Studio text to print."); return; }
  const title = $("documentTitle")?.value || "EncoVoice document";
  const printWindow = window.open("", "_blank");
  if (!printWindow) { alert("Allow pop-ups for EncoVoice to create a PDF."); return; }
  const escaped = text.replace(/[&<>"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[char]));
  printWindow.document.write("<!doctype html><html><head><title>" + title.replace(/[&<>"]/g, "") + "</title><style>body{font:12pt/1.65 Arial,sans-serif;margin:2.5cm;color:#17243a}h1{font-size:20pt}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}</style></head><body><h1>" + title.replace(/[&<>"]/g, "") + "</h1><pre>" + escaped + "</pre></body></html>");
  printWindow.document.close(); printWindow.focus(); printWindow.print();
});

document.addEventListener("keydown", (event) => {
  if (!(event.ctrlKey && event.shiftKey)) return;
  const target = event.target;
  if (target && /INPUT|TEXTAREA|SELECT/.test(target.tagName)) return;
  const key = event.key.toLowerCase();
  if (key === "n") { event.preventDefault(); $("newDocumentButton")?.click(); }
  if (key === "s") { event.preventDefault(); $("saveDocumentButton")?.click(); }
  if (key === "e") { event.preventDefault(); document.querySelector('[data-view="toolkit"]')?.click(); }
});
window.addEventListener("beforeunload", () => { audioWorker?.terminate(); });
