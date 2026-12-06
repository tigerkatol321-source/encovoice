import "./style.css";

const transcriptBox = document.querySelector("#transcript");
const recordButton = document.querySelector("#recordButton");
const recordButtonText = document.querySelector("#recordButtonText");
const statusText = document.querySelector("#statusText");
const languageSelect = document.querySelector("#languageSelect");
const wordCount = document.querySelector("#wordCount");
const copyButton = document.querySelector("#copyButton");
const clearButton = document.querySelector("#clearButton");

const STORAGE_KEY = "encovoice-transcript-v1";
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let isListening = false;
let finalTranscript = "";

function updateWordCount() {
  const words = transcriptBox.value.trim() ? transcriptBox.value.trim().split(/\s+/).length : 0;
  wordCount.textContent = words + (words === 1 ? " word" : " words");
}

function saveTranscript() {
  try { localStorage.setItem(STORAGE_KEY, transcriptBox.value); }
  catch { statusText.textContent = "Could not save the transcript on this computer."; }
}

function setListening(value) {
  isListening = value;
  recordButton.classList.toggle("is-recording", value);
  recordButtonText.textContent = value ? "Stop speaking" : "Start speaking";
  if (value) statusText.textContent = "Listening… select Stop when you finish.";
}

function stopListening() {
  if (recognition && isListening) recognition.stop();
}

function startListening() {
  if (!SpeechRecognition) {
    statusText.textContent = "Speech recognition is not available in this app yet. A dedicated online speech service will be connected in a later setup step.";
    return;
  }

  finalTranscript = transcriptBox.value;
  if (finalTranscript && !/\s$/.test(finalTranscript)) finalTranscript += " ";

  recognition = new SpeechRecognition();
  recognition.lang = languageSelect.value;
  recognition.continuous = true;
  recognition.interimResults = true;

  recognition.onstart = () => setListening(true);
  recognition.onresult = (event) => {
    let interim = "";
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const spoken = event.results[i][0].transcript;
      if (event.results[i].isFinal) finalTranscript += spoken + " ";
      else interim += spoken;
    }
    transcriptBox.value = finalTranscript + interim;
    updateWordCount();
    saveTranscript();
  };
  recognition.onerror = (event) => {
    const messages = {
      "not-allowed": "Microphone permission was blocked. Check Windows microphone privacy settings.",
      "no-speech": "No speech was detected. Please try again.",
      "network": "The speech service could not be reached. Check your internet connection.",
      "audio-capture": "No microphone was found. Connect or enable a microphone."
    };
    statusText.textContent = messages[event.error] || "Speech recognition error: " + event.error;
  };
  recognition.onend = () => {
    setListening(false);
    statusText.textContent = "Ready when you are";
    saveTranscript();
  };

  try { recognition.start(); }
  catch { statusText.textContent = "Could not start speech recognition. Please try again."; }
}

recordButton.addEventListener("click", () => isListening ? stopListening() : startListening());

transcriptBox.addEventListener("input", () => {
  finalTranscript = transcriptBox.value;
  updateWordCount();
  saveTranscript();
});

languageSelect.addEventListener("change", () => {
  if (isListening) {
    stopListening();
    statusText.textContent = "Language changed. Start speaking again when ready.";
  }
});

copyButton.addEventListener("click", async () => {
  if (!transcriptBox.value.trim()) {
    statusText.textContent = "There is no text to copy yet.";
    return;
  }
  try {
    await navigator.clipboard.writeText(transcriptBox.value);
    statusText.textContent = "Transcript copied.";
  } catch {
    statusText.textContent = "Copy was blocked. Select the text and copy it manually.";
  }
});

clearButton.addEventListener("click", () => {
  stopListening();
  transcriptBox.value = "";
  finalTranscript = "";
  updateWordCount();
  saveTranscript();
  statusText.textContent = "Transcript cleared.";
});

try { transcriptBox.value = localStorage.getItem(STORAGE_KEY) || ""; }
catch { transcriptBox.value = ""; }
updateWordCount();