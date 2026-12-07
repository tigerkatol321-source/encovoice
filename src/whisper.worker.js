import { env, pipeline } from "@huggingface/transformers";

// Whisper runs locally in this worker using WebAssembly. Model files are
// downloaded once from Hugging Face and kept in the browser's persistent cache.
// Whisper Small is larger/slower than Base, but generally gives better
// recognition quality for multilingual speech.
env.allowRemoteModels = true;
env.allowLocalModels = false;
env.useBrowserCache = true;
env.useWasmCache = true;

const MODEL_ID = "onnx-community/whisper-small";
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
      MODEL_ID,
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
    self.postMessage({ type: "status", id, message: "Loading the higher-accuracy Whisper Small model…" });
    const transcriber = await getTranscriber();
    self.postMessage({ type: "status", id, message: "Carefully transcribing your recording on this computer…" });

    const transcriptionOptions = {
      task: "transcribe",
      // Whisper's native audio window is 30 seconds. A full window with
      // overlap gives the decoder more context around chunk boundaries.
      chunk_length_s: 30,
      stride_length_s: 5,
      // Beam search improves decoding consistency at the cost of speed.
      num_beams: 5,
      // Whisper long-form options help maintain context and reject
      // low-confidence hallucinations in silent/noisy sections.
      condition_on_prev_tokens: true,
      compression_ratio_threshold: 2.4,
      logprob_threshold: -1.0,
      no_speech_threshold: 0.6
    };

    // Explicit language selection is more reliable when the speaker uses
    // one language. Auto mode is available for naturally mixed speech.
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
