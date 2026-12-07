import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cacheRoot = path.join(projectRoot, ".cache", "whisper-ci");
const modelOutput = path.join(projectRoot, "public", "models", "onnx-community", "whisper-small");
const onnxOutput = path.join(projectRoot, "public", "onnx");

function findFiles(directory, predicate, results = [], visited = new Set()) {
  if (!fs.existsSync(directory)) return results;
  let realDirectory;
  try {
    realDirectory = fs.realpathSync(directory);
    if (visited.has(realDirectory)) return results;
    visited.add(realDirectory);
  } catch {
    return results;
  }

  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    let isDirectory = entry.isDirectory();
    if (entry.isSymbolicLink()) {
      try { isDirectory = fs.statSync(fullPath).isDirectory(); } catch { continue; }
    }
    if (isDirectory) findFiles(fullPath, predicate, results, visited);
    else if (predicate(entry.name, fullPath)) results.push(fullPath);
  }
  return results;
}

function copyRuntimeAssets() {
  const nodeModules = path.join(projectRoot, "node_modules");
  fs.rmSync(onnxOutput, { recursive: true, force: true });
  fs.mkdirSync(onnxOutput, { recursive: true });

  // Resolve runtime assets from the actual installed dependency tree.
  // npm may hoist or nest onnxruntime-web differently across lockfile versions.
  const assets = findFiles(nodeModules, name =>
    /^(?:ort|onnxruntime)[^/]*\\.(?:wasm|mjs)$/i.test(name)
  );

  const wasmAssets = assets.filter(file => file.endsWith(".wasm"));
  const jsAssets = assets.filter(file => file.endsWith(".mjs"));
  if (!wasmAssets.length || !jsAssets.length) {
    const runtimePackages = findFiles(nodeModules, name =>
      name === "package.json"
    ).filter(file => {
      try {
        const pkg = JSON.parse(fs.readFileSync(file, "utf8"));
        return pkg.name === "onnxruntime-web" || pkg.name === "@huggingface/transformers";
      } catch { return false; }
    }).map(file => path.dirname(file));

    throw new Error(
      "ONNX Runtime browser assets were not found. " +
      "Detected runtime package folders: " +
      (runtimePackages.join("; ") || "(none)") +
      ". Expected ort*.wasm and ort*.mjs files inside node_modules."
    );
  }

  for (const source of assets) {
    const destination = path.join(onnxOutput, path.basename(source));
    if (!fs.existsSync(destination)) fs.copyFileSync(source, destination);
  }
  console.log(
    "Bundled ONNX runtime assets: " + wasmAssets.length +
    " WebAssembly file(s), " + jsAssets.length + " JavaScript module(s)."
  );
}

function copyWhisperModel() {
  if (!fs.existsSync(cacheRoot)) {
    throw new Error("Whisper model cache folder was not created: " + cacheRoot);
  }

  // Transformers.js versions can use different Hugging Face cache layouts.
  // Search the configured cache recursively instead of assuming one layout.
  const configs = findFiles(cacheRoot, name => name === "config.json");
  const snapshot = configs.map(file => path.dirname(file)).find(directory =>
    fs.existsSync(path.join(directory, "tokenizer.json")) &&
    findFiles(directory, name => name.endsWith(".onnx")).length > 0
  );

  if (!snapshot) {
    const visible = fs.readdirSync(cacheRoot).slice(0, 20).join(", ");
    throw new Error("A complete Whisper Small model was not found under " + cacheRoot +
      ". Cache entries found: " + (visible || "(empty)"));
  }

  fs.rmSync(modelOutput, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(modelOutput), { recursive: true });
  fs.cpSync(snapshot, modelOutput, { recursive: true, dereference: true });

  const modelFiles = findFiles(modelOutput, () => true);
  if (!modelFiles.some(file => file.endsWith(".onnx"))) {
    throw new Error("Whisper model copy is missing its ONNX weights.");
  }
  console.log("Bundled Whisper Small model from " + snapshot + " (" + modelFiles.length + " files).");
}

copyWhisperModel();
copyRuntimeAssets();
console.log("EncoVoice offline speech assets are ready for the installer.");
