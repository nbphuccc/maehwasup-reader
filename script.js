const output = document.getElementById("output");
const statusEl = document.getElementById("status");
const btn = document.getElementById("loadBtn");
const urlInput = document.getElementById("urlInput");

let glossary = [];

// Load glossary.csv once per run
async function loadGlossary() {
  const res = await fetch("glossary.csv");
  const text = await res.text();

  glossary = text
    .split("\n")
    .map(l => l.trim())
    .filter(Boolean)
    .map(line => {
      const parts = line.split(",");

      return {
        from: parts[0]?.trim(),
        to: parts[1]?.trim()
      };
    });
}

function capitalize(str) {
  return str
    .split(" ")
    .map(word =>
      word ? word[0].toUpperCase() + word.slice(1) : ""
    )
    .join(" ");
}

function applyGlossary(text) {
  let result = text;
  glossary.sort((a, b) => b.from.length - a.from.length);

  for (const { from, to } of glossary) {
    if (!from || !to) continue;

    // match all occurrences of Korean term
    const regex = new RegExp(from, "g");

    result = result.replace(regex, (match, offset, fullText) => {
      const before = fullText.slice(Math.max(0, offset - 2), offset);

      const isLowercaseLetterPlusSpace = /^[a-z,] $/.test(before);

      if (isLowercaseLetterPlusSpace) {
        return to; // keep original English
      }

      return capitalize(to);
    });
  }

  return result;
}

// Extract main content
function extractContent(doc) {
  return (
    doc.querySelector("article") ||
    doc.querySelector(".entry-content") ||
    doc.body
  );
}

// CORS-safe fetch
async function fetchPage(url) {
  const proxy = "https://corsproxy.io/?";

  const res = await fetch(
    proxy + encodeURIComponent(url),
    {
      cache: "no-store"
    }
  );

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  const html = await res.text();

  return new DOMParser().parseFromString(html, "text/html");
}

// Replace text nodes recursively
function walk(node) {
  if (node.nodeType === Node.TEXT_NODE) {
    node.textContent = applyGlossary(node.textContent);
  } else {
    node.childNodes.forEach(walk);
  }
}

let glossaryLoaded = false;

async function ensureGlossary() {
  if (glossaryLoaded) return;
  await loadGlossary();
  glossaryLoaded = true;
}

async function loadChapter(url) {
  if (!url) return;

  try {
    statusEl.textContent = "Loading glossary...";
    await loadGlossary();

    statusEl.textContent = "Fetching page...";
    const doc = await fetchPage(url);

    statusEl.textContent = "Processing content...";
    const content = extractContent(doc);

    walk(content);

    output.innerHTML = "";
    output.appendChild(content.cloneNode(true));

    // ✅ force scroll AFTER render
    requestAnimationFrame(() => {
      window.scrollTo({
        top: 0,
        behavior: "smooth"
      });
    });

    statusEl.textContent = "Done.";
  } catch (e) {
    console.error(e);
    statusEl.textContent = e.message || String(e);
  }
}

btn.addEventListener("click", () => {
  const url = urlInput.value.trim();
  loadChapter(url);
});

output.addEventListener("click", (e) => {
  const link = e.target.closest("a");

  if (!link) return;

  e.preventDefault();

  const url = link.href;

  urlInput.value = url;

  loadChapter(url);
});