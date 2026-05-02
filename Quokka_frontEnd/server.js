import "dotenv/config";
import express from "express";
import * as cheerio from "cheerio";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import multer from "multer";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const pdfParse = require("pdf-parse");
const natural = require("natural");

const JWT_SECRET = process.env.JWT_SECRET || "quokka_super_secret_key_123!";
const usersDB = []; // In-memory DB for Auth
const documentVectors = {}; // In-memory store for RAG
const EMBEDDING_MODEL = "text-embedding-nomic-embed-text-v1.5";
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

// Helper for vector search
function cosineSimilarity(vecA, vecB) {
  let dotProduct = 0;
  let mA = 0;
  let mB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += (vecA[i] * vecB[i]);
    mA += (vecA[i] * vecA[i]);
    mB += (vecB[i] * vecB[i]);
  }
  return dotProduct / (Math.sqrt(mA) * Math.sqrt(mB));
}

async function getEmbedding(text) {
  const url = buildChatUrl(QUOKKA_API_URL).replace("/chat/completions", "/embeddings");
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: EMBEDDING_MODEL, input: text })
    });
    const data = await res.json();
    return data.data[0].embedding;
  } catch (err) {
    console.error("Embedding failed:", err);
    return null;
  }
}

const logger = {
  info: (msg, data = "") => console.log(`[INFO] ${new Date().toISOString()} - ${msg}`, data),
  error: (msg, err = "") => console.error(`[ERROR] ${new Date().toISOString()} - ${msg}`, err),
};

const app = express();
const port = Number(process.env.PORT || 3000);

// ── Backend mode ──────────────────────────────────────────────────────────────
// Set QUOKKA_API_URL to point at your local inference server (e.g. Ollama,
// llama.cpp, vLLM, etc.) that exposes an OpenAI-compatible /v1/chat/completions
// endpoint.  If the env var is absent the server falls back to the official
// OpenAI API (requires OPENAI_API_KEY).
const QUOKKA_API_URL = process.env.QUOKKA_API_URL || "";
const QUOKKA_MODEL   = process.env.QUOKKA_MODEL   || "quokka";
const OPENAI_API_KEY  = process.env.OPENAI_API_KEY  || "";
const OPENAI_MODEL    = process.env.OPENAI_MODEL    || "gpt-4o-mini";

const useLocal = Boolean(QUOKKA_API_URL);

if (!useLocal && !OPENAI_API_KEY) {
  console.warn(
    "⚠  Neither QUOKKA_API_URL nor OPENAI_API_KEY is set.\n" +
    "   Set QUOKKA_API_URL for a local inference backend, or\n" +
    "   OPENAI_API_KEY for the OpenAI API."
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function buildChatUrl(base) {
  // Normalise trailing slash and append /v1/chat/completions if not already present
  const stripped = base.replace(/\/+$/, "");
  if (stripped.endsWith("/chat/completions")) return stripped;
  if (stripped.endsWith("/v1")) return `${stripped}/chat/completions`;
  return `${stripped}/v1/chat/completions`;
}

async function callChatAPI({ messages, model, temperature }) {
  const isLocal = useLocal;
  const url     = isLocal ? buildChatUrl(QUOKKA_API_URL) : "https://api.openai.com/v1/chat/completions";
  const usedModel = isLocal ? (model || QUOKKA_MODEL) : (OPENAI_MODEL);

  const headers = { "Content-Type": "application/json" };
  if (!isLocal) headers["Authorization"] = `Bearer ${OPENAI_API_KEY}`;

  const body = JSON.stringify({ 
    model: usedModel, 
    messages, 
    temperature, 
    stream: false,
    stop: ["<|endoftext|>", "<|file_separator|>", "###"] 
  });

  const res = await fetch(url, { method: "POST", headers, body });

  if (!res.ok) {
    let detail = "";
    try {
      const j = await res.json();
      detail = j.error?.message || j.error || "";
    } catch { /* ignore */ }
    throw new Error(`Upstream ${res.status}: ${detail || res.statusText}`);
  }

  const data = await res.json();
  const reply = data.choices?.[0]?.message?.content?.trim();
  if (!reply) throw new Error("Model returned an empty response.");
  return reply;
}

// ── Middleware ───────────────────────────────────────────────────────────────
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ error: "Unauthorized" });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: "Forbidden" });
    req.user = user;
    next();
  });
};

// ── Express ───────────────────────────────────────────────────────────────────
app.use(express.json({ limit: "4mb" }));
app.use(express.static("."));

// ── Auth API ──────────────────────────────────────────────────────────────────
app.post("/api/auth/register", async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: "Missing fields" });
  if (usersDB.find(u => u.email === email)) return res.status(400).json({ error: "Email already exists" });

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(password, salt);
  const user = { id: String(Date.now()), name, email, passwordHash, type: "email" };
  usersDB.push(user);

  const token = jwt.sign({ id: user.id, email: user.email, type: "email" }, JWT_SECRET, { expiresIn: "7d" });
  res.json({ token, user: { name, email, type: "email" } });
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;
  const user = usersDB.find(u => u.email === email);
  if (!user) return res.status(400).json({ error: "Invalid credentials" });

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) return res.status(400).json({ error: "Invalid credentials" });

  const token = jwt.sign({ id: user.id, email: user.email, type: "email" }, JWT_SECRET, { expiresIn: "7d" });
  res.json({ token, user: { name: user.name, email: user.email, type: "email" } });
});

app.post("/api/auth/guest", (req, res) => {
  const token = jwt.sign({ id: "guest", type: "guest" }, JWT_SECRET, { expiresIn: "1d" });
  res.json({ token, user: { name: "Guest", type: "guest" } });
});

// ── RAG API ───────────────────────────────────────────────────────────────────
app.post("/api/upload", upload.single("file"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No file uploaded" });

  try {
    let text = "";
    if (req.file.originalname.toLowerCase().endsWith(".pdf")) {
      const pdfData = await pdfParse(req.file.buffer);
      text = pdfData.text;
    } else {
      text = req.file.buffer.toString("utf8");
    }

    if (!text || !text.trim()) return res.json({ error: "No readable text found." });

    const chunks = text.match(/[\s\S]{1,1000}(\s|$)/g) || [text];
    
    // Generate embeddings for all chunks
    logger.info(`Generating embeddings for ${chunks.length} chunks using ${EMBEDDING_MODEL}...`);
    const vectors = [];
    for (const chunk of chunks) {
      const vec = await getEmbedding(chunk);
      if (vec) vectors.push({ text: chunk, vec });
    }

    const docId = String(Date.now());
    documentVectors[docId] = { vectors, name: req.file.originalname };

    res.json({ docId, name: req.file.originalname });
  } catch (err) {
    console.error("[/api/upload]", err);
    res.status(500).json({ error: "Failed to process document for Vector RAG." });
  }
});

app.post("/api/rag", async (req, res) => {
  const { query, docId } = req.body;
  if (!documentVectors[docId] || !query) return res.json({ context: "" });

  const { vectors } = documentVectors[docId];
  const queryVec = await getEmbedding(query);
  
  if (!queryVec) return res.json({ context: "" });

  let bestScore = -1;
  let bestChunk = "";

  for (const item of vectors) {
    const sim = cosineSimilarity(queryVec, item.vec);
    if (sim > bestScore) {
      bestScore = sim;
      bestChunk = item.text;
    }
  }

  res.json({ context: bestChunk, score: bestScore });
});

// Health / info endpoint (frontend polls this on load)
app.get("/api/info", (_req, res) => {
  res.json({
    backend: useLocal ? "local" : "openai",
    model: useLocal ? QUOKKA_MODEL : OPENAI_MODEL,
    ready: useLocal ? true : Boolean(OPENAI_API_KEY),
  });
});

app.get("/api/search", async (req, res) => {
  const query = req.query.q;
  if (!query) return res.status(400).json({ error: "Query is required." });

  try {
    const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.0.0 Safari/537.36'
      }
    });

    if (!response.ok) throw new Error(`DDG returned ${response.status}`);
    
    const html = await response.text();
    const $ = cheerio.load(html);
    const results = [];

    $('.result').each((i, element) => {
      if (results.length >= 3) return; // Top 3 results
      const title = $(element).find('.result__title').text().trim();
      const snippet = $(element).find('.result__snippet').text().trim();

      if (title && snippet) {
        results.push({ title, snippet });
      }
    });

    res.json({ results });
  } catch (err) {
    console.error("[/api/search]", err.message);
    res.status(500).json({ error: "Search failed." });
  }
});

app.post("/api/chat", authenticateToken, async (req, res) => {
  const rawMessages = Array.isArray(req.body?.messages) ? req.body.messages : [];
  logger.info(`Chat request from ${req.user?.email || 'guest'}. Messages: ${rawMessages.length}`);
  
  const temperature = Number.isFinite(req.body?.temperature) ? req.body.temperature : 0.7;
  const clientModel = typeof req.body?.model === "string" ? req.body.model : "";

  if (!rawMessages.length) {
    return res.status(400).json({ error: "messages array is required." });
  }

  const messages = rawMessages
    .filter((m) => m && typeof m === "object")
    .map((m) => ({
      role: String(m.role || "user").trim(),
      content: String(m.content || "").trim(),
    }))
    .filter((m) => ["system", "user", "assistant"].includes(m.role) && m.content.length > 0)
    .slice(-60);

  // 1. Domain Classification Heuristic
  const lastMsg = messages[messages.length - 1]?.content || "";
  const isDomain = /\b(crystal|lattice|band gap|cif|material|polymer|alloy|ferromagnetic|semiconductor|thermodynamics|phase diagram|perovskite|xrd|diffraction|molecule|atom|reaction|compound)\b/i.test(lastMsg);
  
  const systemIndex = messages.findIndex(m => m.role === "system");
  if (systemIndex !== -1) {
    const routingInfo = isDomain 
      ? "MODE: Materials Science Specialist (Confidence: 0.98). Provide precise technical details." 
      : "MODE: General Assistant (Confidence: 0.95). Be helpful and professional.";
    messages[systemIndex].content += `\n\n[SYSTEM UPDATE]\n${routingInfo}\n[END SYSTEM UPDATE]`;
  }

  // 2. Stream Proxy to Backend
  const url = useLocal ? buildChatUrl(QUOKKA_API_URL) : "https://api.openai.com/v1/chat/completions";
  const headers = { "Content-Type": "application/json" };
  if (!useLocal) headers["Authorization"] = `Bearer ${OPENAI_API_KEY}`;

  try {
    const upstreamRes = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: useLocal ? (clientModel || QUOKKA_MODEL) : OPENAI_MODEL,
        messages,
        temperature,
        stream: true,
        max_tokens: 4096,
        stop: ["<|eot_id|>", "<|end_of_text|>", "[END SYSTEM UPDATE]", "Assistant:", "User:", "###", "assistant", "user"]
      })
    });

    if (!upstreamRes.ok) {
      const errText = await upstreamRes.text();
      throw new Error(`Upstream error (${upstreamRes.status}): ${errText}`);
    }

    // Pipe the stream to client
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const reader = upstreamRes.body.getReader();
    const decoder = new TextDecoder();
    let lineBuffer = "";

    req.on('close', () => {
      reader.cancel();
    });

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      lineBuffer += decoder.decode(value, { stream: true });
      const lines = lineBuffer.split("\n");
      lineBuffer = lines.pop(); // Hold partial line

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed === "data: [DONE]") continue;

        if (trimmed.startsWith("data: ")) {
          try {
            const data = JSON.parse(trimmed.slice(6));
            const delta = data.choices?.[0]?.delta?.content || "";
            if (delta) {
              res.write(`data: ${JSON.stringify({ text: delta })}\n\n`);
            }
          } catch (e) {
            // Ignore partial JSON
          }
        }
      }
    }
    res.write("data: [DONE]\n\n");
    res.end();
  } catch (err) {
    console.error("[/api/chat] Stream Error:", err.message);
    if (!res.headersSent) {
      res.status(502).json({ error: err.message });
    } else {
      res.write(`data: {"error": "${err.message}"}\n\n`);
      res.end();
    }
  }
});

app.listen(port, () => {
  const target = useLocal ? `local model at ${QUOKKA_API_URL}` : "OpenAI API";
  console.log(`✔  QUOKKA server → http://localhost:${port}  [${target}]`);
});
