import { env, pipeline } from "@huggingface/transformers";

// Whisper runs locally in this worker using WebAssembly. Model files are
// downloaded once from Hugging Face and kept in the browser's persistent cache.
env.allowRemoteModels = true;
env.allowLocalModels = false;
env.useBrowserCache = true;
env.useWasmCache = true;

let transcriberPromise = null;

function reportProgress(info) {
  self.postMessage({
    type: "progress",
    status: info?.status || "loading",
    file: info?.file || "",
    progress: Number.isFinite(info?.progress) ? info.progress : null
  });
}

async function getTranscriber() {
  if (!transcriberPromise) {
    transcriberPromise = pipeline(
      "automatic-speech-recognition",
      "onnx-community/whisper-base",
      {
        device: "wasm",
        dtype: "q8",
        progress_callback: reportProgress
      }
    ).catch((error) => {
      transcriberPromise = null;
      throw error;
    });
  }
  return transcriberPromise;
}

self.addEventListener("message", async (event) => {
  const message = event.data || {};
  if (message.type !== "transcribe") return;

  const { id, audio, language } = message;
  try {
    self.postMessage({ type: "status", id, message: "Loading the local Whisper model…" });
    const transcriber = await getTranscriber();
    self.postMessage({ type: "status", id, message: "Transcribing on this computer…" });

    const transcriptionOptions = {
      task: "transcribe",
      chunk_length_s: 20,
      stride_length_s: 4,
      num_beams: 3,
      repetition_penalty: 1.05
    };
    // Auto mode lets Whisper detect the dominant language in mixed English/Filipino speech.
    if (language !== "auto") {
      transcriptionOptions.language = language === "fil-PH" ? "tagalog" : "english";
    }
    const result = await transcriber(audio, transcriptionOptions);

    self.postMessage({ type: "result", id, text: (result?.text || "").trim() });
  } catch (error) {
    transcriberPromise = null;
    self.postMessage({
      type: "error",
      id,
      message: error?.message || "Whisper could not process this recording."
    });
  }
});
