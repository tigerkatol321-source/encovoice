import "./productivity.css";

const tools = {
  translation: {
    title: "Translation",
    subtitle: "Translate between English and Filipino.",
    input: "Text to translate",
    placeholder: "Enter English or Filipino text…",
    action: "Translate text"
  },
  writing: {
    title: "Writing assistant",
    subtitle: "Polish a draft, adjust its tone, and prepare clearer writing.",
    input: "Your draft",
    placeholder: "Paste a report, letter, paragraph, or draft…",
    action: "Improve writing"
  },
  summary: {
    title: "Smart summary",
    subtitle: "Extract the main ideas and key points from longer text.",
    input: "Text to summarize",
    placeholder: "Paste your article, lesson, or document…",
    action: "Create summary"
  },
  lecture: {
    title: "Lecture notes",
    subtitle: "Turn a transcript or lesson text into organized study notes.",
    input: "Lecture transcript or lesson",
    placeholder: "Paste your lecture transcript or lesson text…",
    action: "Create lecture notes"
  },
  meeting: {
    title: "Meeting notes",
    subtitle: "Organize discussion text into minutes, decisions, and action items.",
    input: "Meeting transcript or rough notes",
    placeholder: "Paste the meeting transcript or rough notes…",
    action: "Organize meeting"
  },
  formatting: {
    title: "Document formatting",
    subtitle: "Clean up spacing and organize text into readable sections.",
    input: "Text to format",
    placeholder: "Paste the text you want to format…",
    action: "Format document"
  }
};

const root = document.querySelector("#productivityViews");
if (root) {
  for (const [key, tool] of Object.entries(tools)) {
    const section = document.createElement("section");
    section.className = "app-view hidden productivity-view";
    section.id = "view-" + key;
    section.innerHTML = `
      <div class="page-heading"><div><p class="eyebrow">PRODUCTIVITY TOOLS</p><h1>${tool.title}</h1><p class="page-description">${tool.subtitle}</p></div></div>
      <section class="panel-card productivity-card">
        <label class="productivity-label" for="${key}-input">${tool.input}</label>
        <textarea class="productivity-input" id="${key}-input" placeholder="${tool.placeholder}" spellcheck="true"></textarea>
        <div class="productivity-controls" id="${key}-controls"></div>
        <div class="productivity-action-row">
          <button class="primary-button" id="${key}-run" type="button">${tool.action}</button>
          <button class="secondary-button" id="${key}-clear" type="button">Clear</button>
          <span class="productivity-status" id="${key}-status" role="status" aria-live="polite"></span>
        </div>
        <label class="productivity-label output-label" for="${key}-output">Result</label>
        <textarea class="productivity-output" id="${key}-output" placeholder="Your result will appear here…" spellcheck="true"></textarea>
        <div class="productivity-action-row output-actions">
          <button class="secondary-button" id="${key}-copy" type="button">Copy result</button>
          <button class="secondary-button" id="${key}-save" type="button">Save as document</button>
        </div>
        <p class="productivity-privacy" id="${key}-privacy"></p>
      </section>`;
    root.append(section);
  }
}

const $ = (id) => document.getElementById(id);
const words = (text) => text.trim().split(/\s+/).filter(Boolean);
const sentences = (text) => (text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || []).map(s => s.trim()).filter(Boolean);

function cleanText(text) {
  return text.replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
function capitalize(text) {
  return text.replace(/(^|[.!?]\s+)([a-z])/g, (_, lead, letter) => lead + letter.toUpperCase());
}
function formalize(text) {
  const replacements = [
    [/\bcan't\b/gi, "cannot"], [/\bwon't\b/gi, "will not"], [/\bdon't\b/gi, "do not"],
    [/\bdoesn't\b/gi, "does not"], [/\bit's\b/gi, "it is"], [/\bi'm\b/gi, "I am"],
    [/\bthanks\b/gi, "Thank you"], [/\bASAP\b/g, "as soon as possible"],
    [/\ba lot of\b/gi, "many"], [/\bget\b/gi, "obtain"]
  ];
  return replacements.reduce((value, [pattern, replacement]) => value.replace(pattern, replacement), text);
}
function simplify(text) {
  return text.replace(/\butilize\b/gi, "use").replace(/\bapproximately\b/gi, "about")
    .replace(/\bdemonstrate\b/gi, "show").replace(/\bcommence\b/gi, "start")
    .replace(/\bterminate\b/gi, "end").replace(/\bin order to\b/gi, "to")
    .replace(/\bprior to\b/gi, "before").replace(/\bsubsequent to\b/gi, "after");
}
function summarize(text) {
  const parts = sentences(text);
  if (parts.length <= 2) return "Summary\n" + text.trim();
  const ranked = parts.map((sentence, index) => {
    const tokens = words(sentence.toLowerCase()).map(w => w.replace(/[^a-z0-9]/g, ""));
    const frequency = new Map();
    for (const token of tokens) if (token.length > 3) frequency.set(token, (frequency.get(token) || 0) + 1);
    const score = tokens.reduce((sum, token) => sum + (frequency.get(token) || 0), 0) / Math.max(tokens.length, 1);
    return { sentence, index, score };
  });
  const count = Math.max(2, Math.ceil(parts.length * 0.3));
  const chosen = ranked.sort((a,b) => b.score - a.score).slice(0, count).sort((a,b) => a.index - b.index);
  return "SUMMARY\n\n" + chosen.map(item => "• " + item.sentence).join("\n\n") +
    "\n\nKey details: " + words(text).length + " words in the source text.";
}
function makeLectureNotes(text) {
  const parts = sentences(text);
  const title = parts[0]?.slice(0, 75) || "Lecture notes";
  const keyPoints = parts.slice(0, Math.min(parts.length, 12)).map(s => "• " + s);
  const terms = [...new Set((text.match(/\b[A-Z][a-z]{3,}(?:\s+[A-Z][a-z]{2,})?\b/g) || []))].slice(0, 12);
  return "LECTURE NOTES\n" + title + "\n\nMAIN IDEAS\n" + (keyPoints.join("\n") || "• Add more lecture content to extract key ideas.") +
    (terms.length ? "\n\nTERMS TO REVIEW\n" + terms.map(t => "• " + t).join("\n") : "") +
    "\n\nREVIEW QUESTIONS\n" + (parts.slice(0, 3).map((s, i) => (i + 1) + ". What is important about: " + s.replace(/[.!?]$/, "") + "?").join("\n") || "1. What are the main ideas?");
}
function makeMeetingNotes(text) {
  const lines = cleanText(text).split(/\n|(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean);
  const actionPattern = /\b(will|must|need to|assigned to|responsible for|follow up|deadline|by [A-Z])\b/i;
  const decisionPattern = /\b(decided|agreed|approved|resolved|confirmed|decision)\b/i;
  const actions = lines.filter(s => actionPattern.test(s));
  const decisions = lines.filter(s => decisionPattern.test(s));
  const discussion = lines.filter(s => !actions.includes(s) && !decisions.includes(s));
  return "MEETING MINUTES\n\nDISCUSSION\n" + (discussion.map(s => "• " + s).join("\n") || "• No separate discussion points detected.") +
    "\n\nDECISIONS\n" + (decisions.map(s => "• " + s).join("\n") || "• No explicit decisions detected. Review the discussion.") +
    "\n\nACTION ITEMS / FOLLOW-UPS\n" + (actions.map(s => "☐ " + s).join("\n") || "☐ Add the person responsible and due date for each action.") +
    "\n\nNote: Review names, owners, and deadlines before sharing these minutes.";
}
function formatDocument(text) {
  const cleaned = cleanText(text);
  const paragraphs = cleaned.split(/\n+/).map(p => p.trim()).filter(Boolean);
  if (!paragraphs.length) return "";
  return paragraphs.map((paragraph, index) => {
    if (/^(#{1,3}\s|[A-Z0-9][A-Z0-9\s:&-]{3,}$)/.test(paragraph)) return paragraph.toUpperCase();
    if (/^([-*•]|\d+[.)])\s/.test(paragraph)) return paragraph;
    return capitalize(paragraph);
  }).join("\n\n");
}

function addControl(key, html) {
  const node = $(key + "-controls");
  if (node) node.innerHTML = html;
}
addControl("translation", '<label class="productivity-select-label">Direction <select id="translation-direction"><option value="en|tl">English → Filipino</option><option value="tl|en">Filipino → English</option></select></label>');
addControl("writing", '<label class="productivity-select-label">Writing style <select id="writing-style"><option value="clear">Clear and polished</option><option value="formal">Formal / professional</option><option value="simple">Simple language</option></select></label>');
addControl("summary", '<label class="productivity-select-label">Summary length <select id="summary-length"><option value="short">Short</option><option value="medium" selected>Medium</option><option value="detailed">Detailed</option></select></label>');
addControl("lecture", '<label class="productivity-select-label">Note style <select id="lecture-style"><option value="outline">Study outline</option><option value="review">Review notes</option></select></label>');
addControl("meeting", '<label class="productivity-select-label">Meeting type <select id="meeting-type"><option>General meeting</option><option>Class / group project</option><option>Business meeting</option></select></label>');
addControl("formatting", '<label class="productivity-select-label">Format <select id="format-style"><option value="clean">Clean paragraphs</option><option value="bullets">Bullet points</option><option value="outline">Numbered outline</option><option value="title">Add title and sections</option></select></label>');

async function translateText(text, direction) {
  if (!navigator.onLine) throw new Error("Translation needs an internet connection. Your other tools work offline.");
  if (text.length > 4500) throw new Error("Please translate up to 4,500 characters at a time.");
  const chunks = text.match(/[\s\S]{1,450}/g) || [];
  const translated = [];
  for (const chunk of chunks) {
    const url = "https://api.mymemory.translated.net/get?q=" + encodeURIComponent(chunk) + "&langpair=" + encodeURIComponent(direction);
    const response = await fetch(url);
    if (!response.ok) throw new Error("The translation service is temporarily unavailable.");
    const data = await response.json();
    if (data.responseStatus !== 200 || !data.responseData?.translatedText) {
      throw new Error(data.responseDetails || "The translation service could not translate this text.");
    }
    translated.push(data.responseData.translatedText);
  }
  return translated.join("");
}

async function runTool(key) {
  const input = $(key + "-input");
  const output = $(key + "-output");
  const status = $(key + "-status");
  const privacy = $(key + "-privacy");
  const text = input.value.trim();
  if (!text) { status.textContent = "Enter some text first."; input.focus(); return; }
  status.textContent = "Working…";
  const run = $(key + "-run");
  run.disabled = true;
  try {
    let result = "";
    if (key === "translation") {
      result = await translateText(text, $("translation-direction").value);
      privacy.textContent = "Translation uses the free MyMemory online service. Text you submit is sent to that service; other tools process text locally.";
    } else if (key === "writing") {
      const style = $("writing-style").value;
      result = capitalize(cleanText(style === "formal" ? formalize(text) : style === "simple" ? simplify(text) : text))
        .replace(/\bi\b/g, "I");
      privacy.textContent = "Local writing cleanup: spacing, capitalization, and selected wording improvements. It is not a full AI grammar checker; review the result.";
    } else if (key === "summary") {
      const all = sentences(text);
      const ratio = $("summary-length").value === "short" ? 0.18 : $("summary-length").value === "detailed" ? 0.55 : 0.32;
      const amount = Math.max(1, Math.ceil(all.length * ratio));
      result = "SUMMARY\n\n" + (all.length <= amount ? text : all.slice(0, amount).map(s => "• " + s).join("\n"));
      privacy.textContent = "Processed locally on this computer. This is an extractive summary; check it against the original.";
    } else if (key === "lecture") {
      result = makeLectureNotes(text);
      if ($("lecture-style").value === "review") result += "\n\nQUICK REVIEW\n" + summarize(text);
      privacy.textContent = "Processed locally. Review the extracted points and add any details the transcript missed.";
    } else if (key === "meeting") {
      result = $("meeting-type").value.toUpperCase() + "\n\n" + makeMeetingNotes(text);
      privacy.textContent = "Processed locally. Verify participant names, decisions, owners, and due dates.";
    } else if (key === "formatting") {
      const style = $("format-style").value;
      const paragraphs = cleanText(text).split(/\n+/).filter(Boolean);
      if (style === "bullets") result = paragraphs.map(p => "• " + p.replace(/^[-*•]\s*/, "")).join("\n");
      else if (style === "outline") result = paragraphs.map((p, i) => (i + 1) + ". " + p.replace(/^\d+[.)]\s*/, "")).join("\n");
      else if (style === "title") result = (paragraphs.shift() || "DOCUMENT").toUpperCase() + "\n\n" + formatDocument(paragraphs.join("\n\n"));
      else result = formatDocument(text);
      privacy.textContent = "Formatting is performed locally. The original text remains in the input box.";
    }
    output.value = result;
    status.textContent = "Complete. Review the result before using it.";
  } catch (error) {
    status.textContent = error.message || "The tool could not complete this task.";
  } finally {
    run.disabled = false;
  }
}

for (const key of Object.keys(tools)) {
  $(key + "-run")?.addEventListener("click", () => void runTool(key));
  $(key + "-clear")?.addEventListener("click", () => {
    $(key + "-input").value = "";
    $(key + "-output").value = "";
    $(key + "-status").textContent = "";
    $(key + "-privacy").textContent = "";
  });
  $(key + "-copy")?.addEventListener("click", async () => {
    const value = $(key + "-output").value;
    if (!value.trim()) { $(key + "-status").textContent = "There is no result to copy."; return; }
    try { await navigator.clipboard.writeText(value); $(key + "-status").textContent = "Result copied."; }
    catch { $(key + "-status").textContent = "Copy is unavailable; select and copy the result manually."; }
  });
  $(key + "-save")?.addEventListener("click", () => {
    const value = $(key + "-output").value.trim();
    if (!value) { $(key + "-status").textContent = "Create a result before saving it."; return; }
    const docs = (() => { try { return JSON.parse(localStorage.getItem("encovoice-documents-v1") || "[]"); } catch { return []; } })();
    const title = tools[key].title + " — " + new Date().toLocaleDateString();
    docs.unshift({ id: crypto.randomUUID?.() || "doc-" + Date.now(), title, content: value, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    try {
      localStorage.setItem("encovoice-documents-v1", JSON.stringify(docs));
      $(key + "-status").textContent = "Saved to Documents on this computer.";
    } catch {
      $(key + "-status").textContent = "Could not save: local storage may be full.";
    }
  });
}
