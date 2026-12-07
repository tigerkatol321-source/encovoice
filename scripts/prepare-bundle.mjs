import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cacheRoot = path.join(projectRoot, ".cache", "whisper-ci");
const modelCache = path.join(cacheRoot, "models--onnx-community--whisper-small", "snapshots");
const modelOutput = path.join(projectRoot, "public", "models", "onnx-community", "whisper-small");
const onnxOutput = path.join(projectRoot, "public", "onnx");

function findFiles(directory, predicate, results = []) {
  if (!fs.existsSync(directory)) return results;
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) findFiles(fullPath, predicate, results);
    else if (predicate(entry.name, fullPath)) results.push(fullPath);
  }
  return results;
}

function copyRuntimeAssets() {
  const packageRoots = [
    path.join(projectRoot, "node_modules", "@huggingface", "transformers", "dist"),
    path.join(projectRoot, "node_modules", "onnxruntime-web", "dist"),
    path.join(projectRoot, "node_modules", "@huggingface", "transformers", "node_modules", "onnxruntime-web", "dist")
  ];
  fs.rmSync(onnxOutput, { recursive: true, force: true });
  fs.mkdirSync(onnxOutput, { recursive: true });

  const assets = packageRoots.flatMap(root =>
    findFiles(root, name => /\.wasm$|\.mjs$/i.test(name))
  );
  if (!assets.some(file => file.endsWith(".wasm")) || !assets.some(file => file.endsWith(".mjs"))) {
    throw new Error("Could not find both ONNX Runtime WebAssembly and JavaScript runtime files in installed dependencies.");
  }

  for (const source of assets) {
    const destination = path.join(onnxOutput, path.basename(source));
    if (!fs.existsSync(destination)) fs.copyFileSync(source, destination);
  }
  console.log("Bundled " + fs.readdirSync(onnxOutput).length + " ONNX runtime files.");
}

function copyWhisperModel() {
  if (!fs.existsSync(modelCache)) {
    throw new Error("Whisper Small model cache is missing. Run npm run test:whisper first.");
  }
  const snapshots = fs.readdirSync(modelCache, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => path.join(modelCache, entry.name));
  const snapshot = snapshots.find(directory =>
    fs.existsSync(path.join(directory, "config.json")) &&
    fs.existsSync(path.join(directory, "tokenizer.json")) &&
    findFiles(directory, name => name.endsWith(".onnx")).length > 0
  );
  if (!snapshot) {
    throw new Error("A complete Whisper Small model snapshot was not found in the build cache.");
  }

  fs.rmSync(modelOutput, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(modelOutput), { recursive: true });
  fs.cpSync(snapshot, modelOutput, { recursive: true, dereference: true });

  const modelFiles = findFiles(modelOutput, () => true);
  if (!modelFiles.some(file => file.endsWith(".onnx"))) {
    throw new Error("Whisper model copy is missing its ONNX weights.");
  }
  console.log("Bundled Whisper Small model (" + modelFiles.length + " files).");
}

copyWhisperModel();
copyRuntimeAssets();
console.log("EncoVoice offline speech assets are ready for the installer.");
