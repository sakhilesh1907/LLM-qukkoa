/* ═══════════════════════════════════════════════════════════
   QUOKKA – Chat Interface Script
   ═══════════════════════════════════════════════════════════ */

// ── DOM refs ─────────────────────────────────────────────────────────────────
const chatStream = document.getElementById("chatStream");
const composerForm = document.getElementById("composerForm");
const composerInput = document.getElementById("composerInput");
const sidebar = document.getElementById("sidebar");
const menuToggle = document.getElementById("menuToggle");
const themeToggle = document.getElementById("themeToggle");
const sendBtn = document.getElementById("sendBtn");
const statusNote = document.getElementById("statusNote");
const newChatBtn = document.getElementById("newChatBtn");
const historyList = document.getElementById("historyList");
const chatTitle = document.getElementById("chatTitle");
const chatSubtitle = document.getElementById("chatSubtitle");
const regenerateBtn = document.getElementById("regenerateBtn");
const stopBtn = document.getElementById("stopBtn");
const shareBtn = document.getElementById("shareBtn");
const clearChatsBtn = document.getElementById("clearChatsBtn");
const settingsBtn = document.getElementById("settingsBtn");
const webSearchBtn = document.getElementById("webSearchBtn");
const attachBtn = document.getElementById("attachBtn");
const fileInput = document.getElementById("fileInput");
const attachmentList = document.getElementById("attachmentList");
const settingsDialog = document.getElementById("settingsDialog");
const settingsForm = document.getElementById("settingsForm");
const systemPromptInput = document.getElementById("systemPromptInput");
const resetPromptBtn = document.getElementById("resetPromptBtn");
const modelDot = document.getElementById("modelDot");
const modelLabel = document.getElementById("modelLabel");
const tempInput = document.getElementById("tempInput");
const tempDisplay = document.getElementById("tempDisplay");

// Auth DOM refs
const authOverlay = document.getElementById("authOverlay");
const appShell = document.getElementById("appShell");
const tabGuest = document.getElementById("tabGuest");
const tabEmail = document.getElementById("tabEmail");
const panelGuest = document.getElementById("panelGuest");
const panelEmail = document.getElementById("panelEmail");
const guestLoginBtn = document.getElementById("guestLoginBtn");
const authForm = document.getElementById("authForm");
const authName = document.getElementById("authName");
const authEmail = document.getElementById("authEmail");
const authPassword = document.getElementById("authPassword");
const authError = document.getElementById("authError");
const userAvatar = document.getElementById("userAvatar");
const userName = document.getElementById("userName");
const userType = document.getElementById("userType");
const signOutBtn = document.getElementById("signOutBtn");

// ── Constants ────────────────────────────────────────────────────────────────
const THEME_KEY = "quokka-theme";

function getChatsKey() {
  const user = AuthManager.getUser() || (sessionStorage.getItem(AUTH_KEY) ? JSON.parse(sessionStorage.getItem(AUTH_KEY)) : null);
  if (!user) return "quokka-chats-v1";
  return `quokka-chats-v1-${user.type === 'guest' ? 'guest' : user.email}`;
}

function getActiveChatKey() {
  const user = AuthManager.getUser() || (sessionStorage.getItem(AUTH_KEY) ? JSON.parse(sessionStorage.getItem(AUTH_KEY)) : null);
  if (!user) return "quokka-active-chat-id";
  return `quokka-active-chat-id-${user.type === 'guest' ? 'guest' : user.email}`;
}

function getSettingsKey() {
  const user = AuthManager.getUser() || (sessionStorage.getItem(AUTH_KEY) ? JSON.parse(sessionStorage.getItem(AUTH_KEY)) : null);
  if (!user) return "quokka-settings-v1";
  return `quokka-settings-v1-${user.type === 'guest' ? 'guest' : user.email}`;
}
const API_ENDPOINT = "/api/chat";
const INFO_ENDPOINT = "/api/info";

const DEFAULT_SYSTEM_PROMPT =
  "You are Quokka, an expert AI assistant specializing in scientific analysis. Follow these strict rules:\n" +
  "1. For domain questions (materials science, physics, chemistry): Provide rigorous, factual detail. Do not hallucinate properties (e.g., band gaps). Cite known values. Keep interpretations accurate.\n" +
  "2. For general questions: Be helpful, concise, and professional without forcing materials context.\n" +
  "3. Logical Consistency: Do not mix unrelated datasets.\n" +
  "4. Zero Redundancy: Never repeat the same equation or paragraph.\n" +
  "5. Completion: ALWAYS finish your last sentence. Never truncate or end mid-sentence.";

const STARTER_PROMPTS = [
  { icon: "🔬", label: "Crystal structures\n& lattice parameters", text: "Explain the key differences between FCC, BCC, and HCP crystal structures and how they affect material properties." },
  { icon: "🌡️", label: "Thermal properties\n& phase diagrams", text: "How do I read a binary phase diagram? Explain eutectic and peritectic reactions." },
  { icon: "⚡", label: "Electronic band\nstructure", text: "What determines if a material is a conductor, semiconductor, or insulator? Explain in terms of band theory." },
  { icon: "🧲", label: "Magnetic materials\n& ordering", text: "Compare ferromagnetic, antiferromagnetic, and ferrimagnetic ordering at the atomic level." },
];

const MAX_ATTACHMENTS = 5;
const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024;
const MAX_TEXT_EXTRACT = 8000;
const MAX_PDF_PAGES = 30;
const TEXT_EXTENSIONS = [".txt", ".md", ".csv", ".json", ".xml", ".yml", ".yaml", ".log", ".cif", ".pdf", ".doc", ".docx"];
const MAX_TOKENS = 4096;
const AUTH_KEY = "quokka-user-auth";

// ── Auth Manager ──────────────────────────────────────────────────────────────
const AuthManager = {
  getUser() {
    try {
      const stored = localStorage.getItem(AUTH_KEY) || sessionStorage.getItem(AUTH_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  },
  async loginAsGuest() {
    try {
      const res = await fetch("/api/auth/guest", { method: "POST" });
      const data = await res.json();
      if (data.user) {
        sessionStorage.setItem(AUTH_KEY, JSON.stringify({ ...data.user, token: data.token }));
        this.applyUser(data.user);
        this.hideOverlay();
        loadState();
        renderAll();
        clearAttachments();
      }
    } catch (e) {
      console.error(e);
    }
  },
  async loginWithEmail(name, email, password) {
    try {
      // Try login first, if it fails, try register
      let res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      let data = await res.json();
      
      if (!res.ok && data.error === "Invalid credentials") {
        // If credentials invalid, maybe user doesn't exist. Attempt register.
        res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, password })
        });
        data = await res.json();
      }

      if (!res.ok) {
        authError.textContent = data.error || "Authentication failed.";
        return;
      }

      localStorage.setItem(AUTH_KEY, JSON.stringify({ ...data.user, token: data.token }));
      this.applyUser(data.user);
      this.hideOverlay();
      loadState();
      renderAll();
      clearAttachments();
    } catch (e) {
      authError.textContent = "Server error.";
      console.error(e);
    }
  },
  logout() {
    localStorage.removeItem(AUTH_KEY);
    sessionStorage.removeItem(AUTH_KEY);
    settingsDialog.close();
    authOverlay.style.display = "grid";
    appShell.style.display = "none";
    state.chats = [];
    state.activeChatId = null;
    clearAttachments();
  },
  applyUser(user) {
    if (!user) return;
    userName.textContent = user.name;
    userAvatar.textContent = user.name.charAt(0).toUpperCase();
    userType.textContent = user.type === 'guest' ? 'Guest Session' : user.email;
  },
  hideOverlay() {
    authOverlay.style.display = "none";
    appShell.style.display = "grid";
  },
  init() {
    const user = this.getUser() || (sessionStorage.getItem(AUTH_KEY) ? JSON.parse(sessionStorage.getItem(AUTH_KEY)) : null);
    if (user) {
      this.applyUser(user);
      this.hideOverlay();
    } else {
      authOverlay.style.display = "grid";
      appShell.style.display = "none";
    }
  }
};

// ── State ────────────────────────────────────────────────────────────────────
const state = {
  chats: [],
  activeChatId: null,
  settings: {
    systemPrompt: DEFAULT_SYSTEM_PROMPT,
    temperature: 0.7,
  },
  isGenerating: false,
  abortController: null,
  editMessageIndex: null,
  pendingAttachments: [],
  modelInfo: { backend: "unknown", model: "—", ready: false },
  webSearchEnabled: false,
};

// ── Utilities ─────────────────────────────────────────────────────────────────
function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function resizeComposer() {
  composerInput.style.height = "auto";
  composerInput.style.height = `${Math.min(composerInput.scrollHeight, 180)}px`;
}

function setStatus(message = "") {
  statusNote.textContent = message;
}

function formatFileSize(size) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

// ── Minimal markdown-to-HTML renderer ────────────────────────────────────────
/**
 * Converts a subset of Markdown to safe HTML.
 * Supports: headings, bold, italic, inline code, code blocks, blockquotes,
 * unordered / ordered lists, horizontal rules, and tables.
 */
function renderMarkdown(text) {
  if (!text) return "";

  // Escape HTML entities first to prevent XSS
  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // Sub-renderer for inline styles (applied inside block elements)
  function inlineRender(str) {
    return str
      // Inline code – must go before bold/italic so backticks win
      .replace(/`([^`\n]+?)`/g, (_m, code) => `<code>${escapeHtml(code)}</code>`)
      // Bold+Italic
      .replace(/\*\*\*(.+?)\*\*\*/g, "<strong><em>$1</em></strong>")
      .replace(/___(.+?)___/g, "<strong><em>$1</em></strong>")
      // Bold
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/__(.+?)__/g, "<strong>$1</strong>")
      // Italic
      .replace(/\*(.+?)\*/g, "<em>$1</em>")
      .replace(/_([^_]+?)_/g, "<em>$1</em>")
      // Escape remaining HTML characters (for safety on user-entered text)
      ;
  }

  const lines = text.split("\n");
  const out = [];
  let inCode = false;
  let codeLang = "";
  let codeLines = [];
  let inList = false;   // ul
  let inOl = false;   // ol
  let inTable = false;
  let tableRows = [];

  function flushList() {
    if (inList) { out.push("</ul>"); inList = false; }
    if (inOl) { out.push("</ol>"); inOl = false; }
  }

  function flushTable() {
    if (!inTable) return;
    inTable = false;
    if (tableRows.length < 2) {
      // Only header, no separator – treat as plain text
      tableRows.forEach(r => out.push(`<p>${r}</p>`));
      tableRows = [];
      return;
    }
    const headerCells = tableRows[0];
    const bodyRows = tableRows.slice(2); // skip separator row
    let html = "<table><thead><tr>";
    headerCells.forEach(c => html += `<th>${inlineRender(c.trim())}</th>`);
    html += "</tr></thead><tbody>";
    bodyRows.forEach(row => {
      html += "<tr>";
      row.forEach(c => html += `<td>${inlineRender(c.trim())}</td>`);
      html += "</tr>";
    });
    html += "</tbody></table>";
    out.push(html);
    tableRows = [];
  }

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.trimEnd();

    // ── Fenced code block ──
    const fenceMatch = line.match(/^```(\w*)/);
    if (fenceMatch && !inCode) {
      flushList();
      flushTable();
      inCode = true;
      codeLang = escapeHtml(fenceMatch[1] || "");
      codeLines = [];
      continue;
    }
    if (inCode) {
      if (line.trimStart() === "```") {
        const code = codeLines.map(escapeHtml).join("\n");
        out.push(`<pre><code class="language-${codeLang}">${code}</code></pre>`);
        inCode = false;
        codeLines = [];
      } else {
        codeLines.push(raw);
      }
      continue;
    }

    // ── Table row ──
    if (/^\|.+\|/.test(line)) {
      if (inList || inOl) flushList();
      inTable = true;
      // Parse cells (remove leading/trailing pipes)
      const cells = line.replace(/^\||\|$/g, "").split("|");
      tableRows.push(cells);
      continue;
    } else if (inTable) {
      flushTable();
    }

    // ── Horizontal rule ──
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line.trim())) {
      flushList();
      out.push("<hr />");
      continue;
    }

    // ── Headings ──
    const headingMatch = line.match(/^(#{1,3})\s+(.+)/);
    if (headingMatch) {
      flushList();
      const level = headingMatch[1].length;
      out.push(`<h${level}>${inlineRender(escapeHtml(headingMatch[2]))}</h${level}>`);
      continue;
    }

    // ── Blockquote ──
    const bqMatch = line.match(/^>\s?(.*)/);
    if (bqMatch) {
      flushList();
      out.push(`<blockquote>${inlineRender(escapeHtml(bqMatch[1]))}</blockquote>`);
      continue;
    }

    // ── Unordered list ──
    const ulMatch = line.match(/^[-*+]\s+(.*)/);
    if (ulMatch) {
      if (inOl) { out.push("</ol>"); inOl = false; }
      if (!inList) { out.push("<ul>"); inList = true; }
      out.push(`<li>${inlineRender(escapeHtml(ulMatch[1]))}</li>`);
      continue;
    }

    // ── Ordered list ──
    const olMatch = line.match(/^\d+\.\s+(.*)/);
    if (olMatch) {
      if (inList) { out.push("</ul>"); inList = false; }
      if (!inOl) { out.push("<ol>"); inOl = true; }
      out.push(`<li>${inlineRender(escapeHtml(olMatch[1]))}</li>`);
      continue;
    }

    // ── Blank line ──
    if (!line.trim()) {
      flushList();
      out.push("<br />");
      continue;
    }

    // ── Regular paragraph ──
    flushList();
    out.push(`<p>${inlineRender(escapeHtml(line))}</p>`);
  }

  // Close any open blocks
  flushList();
  flushTable();
  if (inCode) {
    const code = codeLines.map(escapeHtml).join("\n");
    out.push(`<pre><code>${code}</code></pre>`);
  }

  // Clean up consecutive <br /> elements
  return out.join("\n").replace(/(<br \/>(\n<br \/>)+)/g, "<br />");
}

// ── Model info polling ────────────────────────────────────────────────────────
async function fetchModelInfo() {
  try {
    const res = await fetch(INFO_ENDPOINT);
    if (!res.ok) throw new Error("info endpoint failed");
    const payload = await res.json();

    const activeModel = payload.model || "Unknown";
    const isReady = payload.ready;

    state.modelInfo = { ready: isReady, model: activeModel, backend: payload.backend || "local" };
    
    if (isReady) {
      modelDot.className = "model-dot ok";
      modelLabel.textContent = activeModel;
      updateHeader();
    } else {
      modelDot.className = "model-dot err";
      modelLabel.textContent = "Not Ready";
      updateHeader();
    }
  } catch {
    modelDot.className = "model-dot err";
    modelLabel.textContent = "Offline";
    chatSubtitle.textContent = "Backend unreachable";
  }
}

function sanitizeModelOutput(text) {
  if (!text) return "";
  let cleanText = text;
  
  // 1. Strip internal system tags and anything following them
  const systemTagIndex = cleanText.indexOf("[END SYSTEM UPDATE]");
  if (systemTagIndex !== -1) {
    cleanText = cleanText.substring(0, systemTagIndex);
  }

  // 2. Wipe known leakage patterns
  const patterns = [
    /<\|.*?\|>/g, 
    /useRalative.*/gi, 
    /PostalCodesNL.*/gi, 
    /илакти.*/g,
    /[ыцN]+assistant$/i,
    /\s(Assistant|User):$/i,
    /\[SYSTEM UPDATE\].*/gs
  ];
  
  patterns.forEach(p => { cleanText = cleanText.replace(p, ""); });
  return cleanText.trim();
}

// ── File attachment ────────────────────────────────────────────────────────────
function isTextLikeFile(file) {
  if (file.type.startsWith("text/")) return true;
  const lower = file.name.toLowerCase();
  return TEXT_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

async function extractTextFromFile(file) {
  const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
  setStatus(`Extracting text from ${file.name}...`);

  try {
    if (ext === ".pdf") {
      setStatus(`Uploading ${file.name}...`);
      const formData = new FormData();
      formData.append("file", file);
      try {
        const res = await fetch("/api/upload", { method: "POST", body: formData });
        const data = await res.json();
        if (data.error) throw new Error(data.error);
        setStatus("");
        return `[PDF_DOC_ID:${data.docId}]`;
      } catch (e) {
        console.error(e);
        setStatus(`Error: ${e.message}`);
        return `[Error processing PDF: ${e.message}]`;
      }
    }

    if (ext === ".docx") {
      if (typeof mammoth === "undefined") throw new Error("DOCX library not loaded");
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer });
      setStatus("");
      return result.value.trim() || "[No text found in Word document]";
    }

    // Default text reader for .txt, .cif, .md, etc.
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        setStatus("");
        const text = e.target.result;
        resolve(text.length > MAX_TEXT_EXTRACT ? text.slice(0, MAX_TEXT_EXTRACT) + "..." : text);
      };
      reader.onerror = () => {
        setStatus("");
        resolve("[Error reading file]");
      };
      reader.readAsText(file);
    });
  } catch (e) {
    console.error("Extraction error:", e);
    setStatus(`Error: ${e.message}`);
    setTimeout(() => setStatus(""), 3000);
    return `[Error extracting text: ${e.message}]`;
  }
}

function clearAttachments() {
  state.pendingAttachments = [];
  fileInput.value = "";
  renderAttachments();
}

function renderAttachments() {
  attachmentList.innerHTML = "";
  for (const file of state.pendingAttachments) {
    const chip = document.createElement("div");
    chip.className = "attachment-chip";

    const meta = document.createElement("span");
    meta.className = "attachment-meta";
    meta.textContent = `${file.name} (${formatFileSize(file.size)})`;

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "attachment-remove";
    removeBtn.setAttribute("aria-label", `Remove ${file.name}`);
    removeBtn.textContent = "×";
    removeBtn.addEventListener("click", () => {
      state.pendingAttachments = state.pendingAttachments.filter((f) => f.id !== file.id);
      renderAttachments();
    });

    chip.appendChild(meta);
    chip.appendChild(removeBtn);
    attachmentList.appendChild(chip);
  }
}

async function addSelectedFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;

  const availableSlots = Math.max(0, MAX_ATTACHMENTS - state.pendingAttachments.length);
  if (!availableSlots) {
    setStatus(`Only ${MAX_ATTACHMENTS} files can be attached at once.`);
    return;
  }

  for (const file of files.slice(0, availableSlots)) {
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setStatus(`${file.name} is too large. Max ${formatFileSize(MAX_FILE_SIZE_BYTES)}.`);
      continue;
    }
    const textExcerpt = await extractTextFromFile(file);
    state.pendingAttachments.push({
      id: uid(),
      name: file.name,
      type: file.type || "application/octet-stream",
      size: file.size,
      textExcerpt,
    });
  }

  renderAttachments();
  fileInput.value = "";
}

function composeUserMessageWithAttachments(text, attachments) {
  if (!attachments || !attachments.length) return text;

  const summary = attachments
    .map((f) => `- ${f.name} (${formatFileSize(f.size)})`)
    .join("\n");

  const excerpts = attachments
    .filter((f) => f.textExcerpt)
    .map((f) => `File: ${f.name}\n${f.textExcerpt}`)
    .join("\n\n");

  const hasCif = attachments.some((f) => f.name.toLowerCase().endsWith(".cif"));
  const hasPdf = attachments.some((f) => f.name.toLowerCase().endsWith(".pdf"));

  const parts = [];
  let userText = text.trim();
  
  if (!userText && hasPdf) {
    userText = "Please summarize the attached PDF document.";
  }
  if (userText) parts.push(userText);
  
  parts.push("\nAttached files:\n" + summary);
  if (excerpts) parts.push("\nExtracted text from attachments:\n" + excerpts);

  if (hasPdf) {
    const domainKeywords = ['crystal', 'lattice', 'band gap', 'material', 'phase', 'alloy', 'polymer', 'temperature', 'magnetic', 'symmetry'];
    const isDomain = domainKeywords.some(kw => excerpts.toLowerCase().includes(kw));
    
    if (excerpts.includes("[No text found in PDF]")) {
      parts.push("\n[SYSTEM INSTRUCTION: The attached PDF contains no readable text (it may be an image-based scan). Inform the user that you cannot read the document and kindly ask them to provide a text-searchable version.]");
    } else if (isDomain) {
      parts.push("\n[SYSTEM INSTRUCTION: A materials science/domain PDF is attached. Summarize its core scientific findings, methodology, and numerical data accurately.]");
    } else {
      parts.push("\n[SYSTEM INSTRUCTION: A general PDF document is attached. Provide a clear, concise summary of its main points.]");
    }
  }

  if (hasCif) {
    parts.push("\n[SYSTEM INSTRUCTION: A Crystallographic Information File (.cif) has been attached. Please parse the crystal structure and provide a scientifically accurate analysis. Discuss its lattice parameters, point group/space group symmetry, and if applicable, advanced properties such as band structure or magnetic ordering.]");
  }

  return parts.join("\n").trim();
}

// ── Theme ─────────────────────────────────────────────────────────────────────
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  themeToggle.textContent = theme === "dark" ? "Light" : "Dark";
}

function initTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === "light" || saved === "dark") { applyTheme(saved); return; }
  applyTheme(window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
}

// ── Chat state ────────────────────────────────────────────────────────────────
function getActiveChat() {
  return state.chats.find((c) => c.id === state.activeChatId) || null;
}

function saveChats() {
  localStorage.setItem(getChatsKey(), JSON.stringify(state.chats));
  if (state.activeChatId) localStorage.setItem(getActiveChatKey(), state.activeChatId);
}

function saveSettings() {
  localStorage.setItem(getSettingsKey(), JSON.stringify(state.settings));
}

function summarizeTitle(content) {
  const cleaned = content.replace(/\s+/g, " ").trim();
  if (!cleaned) return "New Chat";
  return cleaned.slice(0, 46) + (cleaned.length > 46 ? "…" : "");
}

function createNewChat(seedMessages = []) {
  const now = Date.now();
  const chat = {
    id: uid(),
    title: "New Chat",
    createdAt: now,
    updatedAt: now,
    messages: [...seedMessages],
  };
  state.chats.unshift(chat);
  state.activeChatId = chat.id;
  saveChats();
  return chat;
}

function loadState() {
  try {
    const stored = JSON.parse(localStorage.getItem(getChatsKey()) || "[]");
    state.chats = Array.isArray(stored) ? stored : [];
  } catch {
    state.chats = [];
  }

  try {
    const s = JSON.parse(localStorage.getItem(getSettingsKey()) || "{}");
    if (typeof s.systemPrompt === "string") {
      state.settings.systemPrompt = s.systemPrompt || DEFAULT_SYSTEM_PROMPT;
      // EMERGENCY RESET: If the prompt looks like it's from a looping session, force reset it
      if (state.settings.systemPrompt.includes("Sincerely,") || state.settings.systemPrompt.includes("Note that the choice of method")) {
         state.settings.systemPrompt = DEFAULT_SYSTEM_PROMPT;
         localStorage.removeItem(getSettingsKey());
      }
    }
    if (typeof s.temperature === "number") state.settings.temperature = s.temperature;
  } catch {
    state.settings.systemPrompt = DEFAULT_SYSTEM_PROMPT;
  }

  const stored = localStorage.getItem(getActiveChatKey());
  state.activeChatId = state.chats.some((c) => c.id === stored) ? stored : null;

  if (!state.chats.length) {
    // No history – create a blank chat (no seed so we show the empty state)
    createNewChat();
  } else if (!state.activeChatId) {
    state.activeChatId = state.chats[0].id;
  }

  systemPromptInput.value = state.settings.systemPrompt;
  tempInput.value = state.settings.temperature;
  tempDisplay.textContent = state.settings.temperature.toFixed(2);
}

// ── Rendering ─────────────────────────────────────────────────────────────────
function renderHistory() {
  historyList.innerHTML = "";
  const sorted = [...state.chats].sort((a, b) => b.updatedAt - a.updatedAt);
  for (const chat of sorted) {
    const row = document.createElement("div");
    row.className = "history-row";
    row.setAttribute("role", "listitem");

    const item = document.createElement("button");
    item.className = `history-item${chat.id === state.activeChatId ? " is-active" : ""}`;
    item.type = "button";
    item.title = "Double-click to rename";
    item.textContent = chat.title || "New Chat";

    item.addEventListener("click", () => {
      state.activeChatId = chat.id;
      clearAttachments();
      saveChats();
      renderAll();
      if (window.innerWidth <= 960) sidebar.classList.remove("is-open");
    });

    item.addEventListener("dblclick", () => {
      const next = prompt("Rename chat", chat.title || "New Chat");
      if (typeof next === "string") {
        chat.title = next.trim() || "New Chat";
        chat.updatedAt = Date.now();
        saveChats();
        renderAll();
      }
    });

    const del = document.createElement("button");
    del.className = "history-delete";
    del.type = "button";
    del.textContent = "×";
    del.setAttribute("aria-label", "Delete chat");
    del.addEventListener("click", (e) => {
      e.stopPropagation();
      state.chats = state.chats.filter((c) => c.id !== chat.id);
      if (!state.chats.length) createNewChat();
      else if (state.activeChatId === chat.id) state.activeChatId = state.chats[0].id;
      saveChats();
      renderAll();
    });

    row.appendChild(item);
    row.appendChild(del);
    historyList.appendChild(row);
  }
}

function createTypingMessage() {
  const wrapper = document.createElement("article");
  wrapper.className = "message assistant";
  wrapper.id = "typingMessage";

  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = "NR";

  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.innerHTML = '<div class="typing-bubble"><span></span><span></span><span></span></div>';

  wrapper.appendChild(avatar);
  wrapper.appendChild(bubble);
  return wrapper;
}

function messageActions(message, index) {
  const actions = document.createElement("div");
  actions.className = "message-actions";

  const copyBtn = document.createElement("button");
  copyBtn.className = "msg-btn";
  copyBtn.type = "button";
  copyBtn.textContent = "Copy";
  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setStatus("Copied!");
      setTimeout(() => setStatus(""), 1200);
    } catch {
      setStatus("Copy failed.");
    }
  });
  actions.appendChild(copyBtn);

  if (message.role === "user") {
    const editBtn = document.createElement("button");
    editBtn.className = "msg-btn";
    editBtn.type = "button";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => {
      composerInput.value = message.content;
      state.editMessageIndex = index;
      resizeComposer();
      composerInput.focus();
      setStatus("Editing — send to replace from this point.");
    });
    actions.appendChild(editBtn);
  }

  return actions;
}

function renderEmptyState() {
  const wrap = document.createElement("div");
  wrap.className = "empty-state";

  wrap.innerHTML = `
    <div class="empty-logo" style="font-size: 48px; text-align: center; margin-bottom: 16px;">
      🦘
    </div>
    <p class="empty-title">Quokka LLM</p>
    <p class="empty-sub">Your materials science AI — ask about crystal structures, phase diagrams, band theory, and more.</p>
  `;

  const grid = document.createElement("div");
  grid.className = "starter-grid";

  for (const s of STARTER_PROMPTS) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "starter-card";
    card.innerHTML = `<span class="starter-icon">${s.icon}</span>${s.label}`;
    card.addEventListener("click", () => {
      composerInput.value = s.text;
      resizeComposer();
      composerForm.requestSubmit();
    });
    grid.appendChild(card);
  }

  wrap.appendChild(grid);
  chatStream.appendChild(wrap);
}

function renderMessages() {
  chatStream.innerHTML = "";
  const chat = getActiveChat();

  if (!chat || !chat.messages.length) {
    renderEmptyState();
    return;
  }

  chat.messages.forEach((message, index) => {
    const article = document.createElement("article");
    article.className = `message ${message.role}`;

    if (message.role === "assistant") {
      const avatar = document.createElement("div");
      avatar.className = "avatar";
      avatar.textContent = "Q";
      article.appendChild(avatar);
    }

    const bubble = document.createElement("div");
    bubble.className = "bubble";

    if (message.role === "assistant") {
      if (!message.content && state.isGenerating && index === chat.messages.length - 1) {
        bubble.innerHTML = '<div class="typing-bubble"><span></span><span></span><span></span></div>';
      } else {
        bubble.innerHTML = renderMarkdown(message.content);
      }
    } else {
      // User messages: escape and preserve newlines
      const p = document.createElement("p");
      p.style.whiteSpace = "pre-wrap";
      p.textContent = message.content;
      bubble.appendChild(p);

      // Render 3Dmol viewers for any CIF attachments
      if (message.attachments && message.attachments.length > 0) {
        message.attachments.forEach(att => {
          if (att.name.toLowerCase().endsWith(".cif") && att.textExcerpt) {
            const viewerContainer = document.createElement("div");
            viewerContainer.className = "cif-viewer-container";
            viewerContainer.style.width = "100%";
            viewerContainer.style.height = "250px";
            viewerContainer.style.position = "relative";
            viewerContainer.style.marginTop = "12px";
            viewerContainer.style.borderRadius = "8px";
            viewerContainer.style.overflow = "hidden";
            viewerContainer.style.backgroundColor = "var(--surface-color)";
            viewerContainer.style.border = "1px solid var(--border-color)";

            const badge = document.createElement("div");
            badge.textContent = "3D Crystal Viewer: " + att.name;
            badge.style.position = "absolute";
            badge.style.top = "6px";
            badge.style.left = "8px";
            badge.style.fontSize = "11px";
            badge.style.color = "var(--text-color)";
            badge.style.opacity = "0.7";
            badge.style.zIndex = "10";
            viewerContainer.appendChild(badge);

            bubble.appendChild(viewerContainer);

            // Initialize 3Dmol viewer after DOM insertion
            setTimeout(() => {
              if (window.$3Dmol) {
                const viewer = $3Dmol.createViewer(viewerContainer, { backgroundColor: 'transparent' });
                viewer.addModel(att.textExcerpt, "cif");
                viewer.setStyle({}, { stick: { radius: 0.15 }, sphere: { radius: 0.4 } });
                viewer.zoomTo();
                viewer.render();
              }
            }, 50);
          }
        });
      }
    }

    article.appendChild(bubble);
    article.appendChild(messageActions(message, index));
    chatStream.appendChild(article);
  });

  chatStream.scrollTop = chatStream.scrollHeight;
}

function updateHeader() {
  const chat = getActiveChat();
  chatTitle.textContent = chat ? (chat.title || "New Chat") : "New Chat";
  const count = chat?.messages.length ?? 0;
  const model = state.modelInfo.model || "—";
  chatSubtitle.textContent = count > 0
    ? `${model} · ${count} message${count !== 1 ? "s" : ""}`
    : `${model} · Ready`;
}

function renderAll() {
  renderHistory();
  renderMessages();
  updateHeader();
}

// ── API ───────────────────────────────────────────────────────────────────────
function buildRequestMessages(chat) {
  const payload = [];
  const systemText = state.settings.systemPrompt.trim();

  if (systemText) {
    payload.push({ role: "system", content: systemText });
  }

  chat.messages.forEach((msg) => {
    if (msg.role === "system") return;
    
    let content = msg.content;
    if (msg.role === "user" && msg.attachments && msg.attachments.length > 0) {
      // Hide the PDF_DOC_ID from the LLM prompt
      const visibleAttachments = msg.attachments.map(att => {
        if (typeof att.textExcerpt === "string" && att.textExcerpt.startsWith("[PDF_DOC_ID:")) {
          return { ...att, textExcerpt: "[PDF Content Analysed via Semantic Search]" };
        }
        return att;
      });
      content = composeUserMessageWithAttachments(msg.content, visibleAttachments);
    }
    if (msg.role === "user" && msg.ragContext) {
      content += `\n\n[SYSTEM INSTRUCTION: Here are relevant excerpts from the user's uploaded documents. Use them to answer the user's question.]\n[DOCUMENT EXCERPTS]\n${msg.ragContext}`;
    }
    if (msg.role === "user" && msg.searchResults && msg.searchResults.length > 0) {
      const searchContext = msg.searchResults
        .map((r, i) => `[${i + 1}] ${r.title}\n${r.snippet}`)
        .join("\n\n");
      content += `\n\n[SYSTEM INSTRUCTION: Here are web search results related to the user's query. Use them to answer the user accurately and cite them using [1] format. If the results are not helpful, ignore them.]\n[WEB SEARCH RESULTS]\n${searchContext}`;
    }
    
    payload.push({ role: msg.role, content: content });
  });

  return payload;
}

async function requestAssistantReply(messages, onChunk) {
  state.abortController = new AbortController();

  const user = AuthManager.getUser() || (sessionStorage.getItem(AUTH_KEY) ? JSON.parse(sessionStorage.getItem(AUTH_KEY)) : null);
  const token = user?.token;

  const response = await fetch(API_ENDPOINT, {
    method: "POST",
    headers: { 
      "Content-Type": "application/json",
      "Authorization": token ? `Bearer ${token}` : ""
    },
    body: JSON.stringify({
      model: "quokka",
      messages: messages,
      temperature: state.settings.temperature,
      stream: true,
      max_tokens: MAX_TOKENS,
    }),
    signal: state.abortController.signal,
  });

  if (!response.ok) {
    throw new Error(`Request failed (${response.status})`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let done = false;
  let fullText = "";
  let lineBuffer = "";

  while (!done) {
    const { value, done: readerDone } = await reader.read();
    done = readerDone;
    if (value) {
      lineBuffer += decoder.decode(value, { stream: true });
      const lines = lineBuffer.split("\n");
      lineBuffer = lines.pop(); // Keep partial line for next chunk

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed === "data: [DONE]") continue;

        if (trimmed.startsWith("data: ")) {
          try {
            const data = JSON.parse(trimmed.slice(6));
            const delta = data.text || data.choices?.[0]?.delta?.content || "";
            if (delta) {
              fullText += delta;
              onChunk(fullText);
            }
          } catch (e) {
            // If JSON fails, it might be a malformed line or a split we didn't catch
            console.warn("SSE parse error", e);
          }
        }
      }
    }
  }
  
  // Truncation Check: Ensure sentence ends cleanly
  fullText = fullText.trim();
  const lastChar = fullText.slice(-1);
  if (![".", "?", "!", "\"", "'", "”", "’", ":"].includes(lastChar)) {
    fullText += "…";
  }
  
  // Clean up any Llama-3 reserved tokens
  fullText = fullText.replace(/<\|reserved_special_token_\d+\|>/g, "");
  fullText = fullText.replace(/<\|.*?\|>/g, "");
  
  return fullText;
}

function setGenerating(isGenerating) {
  state.isGenerating = isGenerating;
  sendBtn.disabled = isGenerating;
  stopBtn.disabled = !isGenerating;
  regenerateBtn.disabled = isGenerating;
  sendBtn.querySelector("span").textContent = isGenerating ? "Sending…" : "Send";
  renderMessages();
}

async function generateAssistantTurn() {
  const chat = getActiveChat();
  if (!chat) return;

  setGenerating(true);
  setStatus("Thinking…");

  // Create a placeholder message for streaming
  const assistantMsg = { role: "assistant", content: "" };
  chat.messages.push(assistantMsg);
  renderAll(); // Renders the typing bubble initially

  try {
    const finalReply = await requestAssistantReply(buildRequestMessages(chat), (currentText) => {
      assistantMsg.content = sanitizeModelOutput(currentText);
      
      // Update DOM efficiently without full re-render
      const articles = chatStream.querySelectorAll('article.assistant');
      const lastArticle = articles[articles.length - 1];
      if (lastArticle) {
        const bubble = lastArticle.querySelector('.bubble');
        if (bubble) {
          bubble.innerHTML = renderMarkdown(assistantMsg.content) + '<span class="cursor-blink">|</span>';
          chatStream.scrollTop = chatStream.scrollHeight;
        }
      }
      setStatus("Generating…");
    });
    
    assistantMsg.content = sanitizeModelOutput(finalReply);
    chat.updatedAt = Date.now();
    saveChats();
    setStatus("");
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      setStatus("Generation stopped.");
    } else {
      const msg = error instanceof Error ? error.message : "Unable to reach Quokka backend.";
      setStatus(`⚠ ${msg}`);
      // Remove empty placeholder on error
      if (!assistantMsg.content) chat.messages.pop();
    }
  } finally {
    state.abortController = null;
    setGenerating(false);
    renderAll();
  }
}

async function submitUserMessage(text) {
  const chat = getActiveChat();
  if (!chat) return;

  let rawText = text.trim();
  const attachments = [...state.pendingAttachments];
  const hasPdf = attachments.some((f) => f.name.toLowerCase().endsWith(".pdf"));

  if (!rawText && hasPdf) {
    rawText = "Please summarize the attached PDF document.";
  }

  if (Number.isInteger(state.editMessageIndex)) {
    chat.messages = chat.messages.slice(0, state.editMessageIndex);
    chat.messages.push({ role: "user", content: rawText, attachments });
    state.editMessageIndex = null;
  } else {
    chat.messages.push({ role: "user", content: rawText, attachments });
  }

  // Auto-title from first user message
  const firstUser = chat.messages.find((m) => m.role === "user");
  if (firstUser) {
    chat.title = summarizeTitle(firstUser.content || (firstUser.attachments?.length ? `File: ${firstUser.attachments[0].name}` : "New Chat"));
  }

  const msgObj = chat.messages[chat.messages.length - 1];

  chat.updatedAt = Date.now();
  saveChats();
  clearAttachments();
  renderAll();

  if (msgObj.attachments && msgObj.attachments.length > 0) {
    for (const att of msgObj.attachments) {
      if (typeof att.textExcerpt === "string" && att.textExcerpt.startsWith("[PDF_DOC_ID:")) {
        const docId = att.textExcerpt.match(/\[PDF_DOC_ID:(.+?)\]/)[1];
        try {
          setStatus("Analyzing PDF...");
          const res = await fetch("/api/rag", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ query: rawText || "Summarize the key points of this document.", docId })
          });
          const data = await res.json();
          if (data.context) {
            msgObj.ragContext = (msgObj.ragContext || "") + `\n\n[Excerpt from ${att.name}]:\n${data.context}`;
            saveChats();
          }
        } catch (e) {
          console.error("RAG failed", e);
        }
        setStatus("");
      }
    }
  }

  if (state.webSearchEnabled && rawText) {
    setGenerating(true);
    setStatus("Searching the web...");
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(rawText)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.results && data.results.length > 0) {
          msgObj.searchResults = data.results;
          saveChats();
        }
      }
    } catch (e) {
      console.error("Web search failed", e);
    }
    setStatus("");
  }

  await generateAssistantTurn();
}

async function regenerateLast() {
  const chat = getActiveChat();
  if (!chat || state.isGenerating) return;

  const last = chat.messages[chat.messages.length - 1];
  if (!last || last.role !== "assistant") {
    setStatus("No assistant response to regenerate.");
    return;
  }

  chat.messages.pop();
  chat.updatedAt = Date.now();
  saveChats();
  renderAll();
  await generateAssistantTurn();
}

function exportChatText(chat) {
  const lines = [`# ${chat.title}`, ""];
  for (const msg of chat.messages) {
    lines.push(`## ${msg.role === "assistant" ? "Quokka" : "You"}`);
    lines.push(msg.content);
    lines.push("");
  }
  return lines.join("\n");
}

// ── Event Listeners ───────────────────────────────────────────────────────────
themeToggle.addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  const next = current === "dark" ? "light" : "dark";
  applyTheme(next);
  localStorage.setItem(THEME_KEY, next);
});

composerInput.addEventListener("input", resizeComposer);

composerInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    composerForm.requestSubmit();
  }
});

composerForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (state.isGenerating) return;

  const text = composerInput.value.trim();
  if (!text && !state.pendingAttachments.length) return;

  composerInput.value = "";
  resizeComposer();
  await submitUserMessage(text);
});

newChatBtn.addEventListener("click", () => {
  createNewChat();
  clearAttachments();
  saveChats();
  renderAll();
  composerInput.focus();
});

regenerateBtn.addEventListener("click", () => regenerateLast());

stopBtn.addEventListener("click", () => {
  if (state.abortController) state.abortController.abort();
});

shareBtn.addEventListener("click", async () => {
  const chat = getActiveChat();
  if (!chat) return;
  try {
    await navigator.clipboard.writeText(exportChatText(chat));
    setStatus("Chat copied to clipboard.");
    setTimeout(() => setStatus(""), 1400);
  } catch {
    setStatus("Could not copy chat.");
  }
});

clearChatsBtn.addEventListener("click", () => {
  if (!confirm("Delete all chat history? This cannot be undone.")) return;
  state.chats = [];
  createNewChat();
  clearAttachments();
  saveChats();
  renderAll();
});

settingsBtn.addEventListener("click", () => {
  systemPromptInput.value = state.settings.systemPrompt;
  tempInput.value = state.settings.temperature;
  tempDisplay.textContent = state.settings.temperature.toFixed(2);
  settingsDialog.showModal();
});

webSearchBtn.addEventListener("click", () => {
  state.webSearchEnabled = !state.webSearchEnabled;
  webSearchBtn.classList.toggle("is-active", state.webSearchEnabled);
});

attachBtn.addEventListener("click", () => fileInput.click());

fileInput.addEventListener("change", async () => {
  await addSelectedFiles(fileInput.files);
});

settingsForm.addEventListener("submit", () => {
  state.settings.systemPrompt = systemPromptInput.value.trim() || DEFAULT_SYSTEM_PROMPT;
  state.settings.temperature = parseFloat(tempInput.value);
  saveSettings();
  setStatus("Settings saved.");
  setTimeout(() => setStatus(""), 1400);
});

resetPromptBtn.addEventListener("click", () => {
  systemPromptInput.value = DEFAULT_SYSTEM_PROMPT;
});

tempInput.addEventListener("input", () => {
  tempDisplay.textContent = parseFloat(tempInput.value).toFixed(2);
});

menuToggle.addEventListener("click", () => {
  sidebar.classList.toggle("is-open");
});

document.addEventListener("click", (e) => {
  if (window.innerWidth > 960) return;
  if (!sidebar.contains(e.target) && !menuToggle.contains(e.target)) {
    sidebar.classList.remove("is-open");
  }
});

// Ctrl/Cmd+K → new chat
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    createNewChat();
    clearAttachments();
    saveChats();
    renderAll();
    composerInput.focus();
  }
  // Escape closes sidebar on mobile
  if (e.key === "Escape" && window.innerWidth <= 960) {
    sidebar.classList.remove("is-open");
  }
});

// ── Auth Event Listeners ─────────────────────────────────────────────────────
tabGuest.addEventListener("click", () => {
  tabGuest.classList.add("is-active");
  tabEmail.classList.remove("is-active");
  panelGuest.classList.remove("is-hidden");
  panelEmail.classList.add("is-hidden");
});

regenerateBtn.addEventListener("click", async () => {
  const chat = getActiveChat();
  if (!chat || chat.messages.length < 2) return;
  
  let lastUserIndex = -1;
  for (let i = chat.messages.length - 1; i >= 0; i--) {
    if (chat.messages[i].role === "user") {
      lastUserIndex = i;
      break;
    }
  }
  
  if (lastUserIndex === -1) return;
  
  chat.messages = chat.messages.slice(0, lastUserIndex + 1);
  saveChats();
  renderAll();
  await generateAssistantTurn();
});

stopBtn.addEventListener("click", () => {
  if (state.abortController) {
    state.abortController.abort();
  }
});

tabEmail.addEventListener("click", () => {
  tabEmail.classList.add("is-active");
  tabGuest.classList.remove("is-active");
  panelEmail.classList.remove("is-hidden");
  panelGuest.classList.add("is-hidden");
});

guestLoginBtn.addEventListener("click", () => AuthManager.loginAsGuest());

authForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = authName.value.trim();
  const email = authEmail.value.trim();
  const password = authPassword.value.trim();
  
  if (!name || !email || !password) {
    authError.textContent = "Please fill in all fields.";
    return;
  }
  if (!email.includes("@")) {
    authError.textContent = "Please enter a valid email address.";
    return;
  }
  
  authError.textContent = "";
  AuthManager.loginWithEmail(name, email, password);
});

signOutBtn.addEventListener("click", () => AuthManager.logout());

// ── Init ──────────────────────────────────────────────────────────────────────
initTheme();
AuthManager.init();
loadState();
renderAll();
renderAttachments();
resizeComposer();

// Poll model info on load then every 30 s
fetchModelInfo();
setInterval(fetchModelInfo, 30_000);
