# 🦘 Quokka: Materials Science LLM

Quokka is a domain-specific Large Language Model tailored specifically for **Materials Science, Physics, and Engineering**. Powered by a fine-tuned LLaMA-3-8B architecture, Quokka is designed to provide high-accuracy answers to complex scientific queries, document analysis, and 3D crystallographic visualization.

🔗 **Hugging Face Model Weights:** [Akhilesh19/Quokka-Materials-Science-Llama3](https://huggingface.co/Akhilesh19/Quokka-Materials-Science-Llama3/tree/main)

---

## ✨ Features

- **Domain-Specific Expertise:** Fine-tuned on a rich dataset (including PeS2o and specialized materials science datasets) to accurately answer questions regarding crystal structures, thermal properties, band gaps, and material behaviors.
- **RAG & Document Analysis:** Built-in support for processing and analyzing PDF, CIF, CSV, JSON, and standard text files. Easily query your custom research papers and datasets.
- **3D Crystallographic Visualization:** Integrates with `3Dmol.js` to parse and render `.cif` (Crystallographic Information File) formats directly within the chat interface.
- **Local Privacy-First Inference:** Designed to run 100% locally via [LM Studio](https://lmstudio.ai/) or [Ollama](https://ollama.com/), ensuring sensitive research data never leaves your machine.
- **Modern UI/UX:** A stunning, responsive chat interface featuring dark/light mode, guest sessions, and web search integration.

## 🏗 Architecture

Quokka consists of two primary components:
1. **The Model:** A LLaMA-3-8B model fine-tuned using Unsloth on T4 GPUs to alleviate Out-Of-Memory (OOM) issues and optimize inference for materials science data. Available in quantized `.gguf` format (`llama-3-8b.Q4_K_M.gguf`).
2. **The Frontend (`Quokka_frontEnd`):** A custom Node.js and Express backend acting as a streaming proxy to the local LLM. The frontend is built using vanilla HTML/CSS/JS, providing a robust chat interface and 3D rendering capabilities.

## 🚀 Setup & Installation

### 1. Download the Model
Download the quantized `.gguf` model from Hugging Face and place it in your local directory (or load it into your preferred local inference server).
[Download Quokka Model](https://huggingface.co/Akhilesh19/Quokka-Materials-Science-Llama3/tree/main)

### 2. Start the Inference Server
You can use **LM Studio** to serve the model locally:
- Open LM Studio.
- Load the `llama-3-8b.Q4_K_M.gguf` model.
- Start the Local Inference Server on port `1234` (ensure it exposes the `/v1/chat/completions` endpoint).

### 3. Setup the Frontend
Ensure you have [Node.js](https://nodejs.org/) installed on your system.

```bash
# Navigate to the frontend directory
cd Quokka_frontEnd

# Install dependencies
npm install

# Configure your environment
cp .env.example .env
```

Edit the `.env` file to ensure the API URL points to your local inference server:
```env
QUOKKA_API_URL=http://localhost:1234/v1/chat/completions
QUOKKA_MODEL=quokka
PORT=3000
```

### 4. Run the Application
Start the Node.js server:
```bash
npm start
```
*Alternatively, for development mode with auto-reload:*
```bash
npm run dev
```

Open your browser and navigate to `http://localhost:3000` to start chatting with Quokka!

## 🧪 Usage Examples

- **Crystal Structure:** "What is the primitive cell structure and band gap of Silicon?"
- **File Analysis:** Attach a PDF of a research paper and ask: "Summarize the findings of this paper regarding thermal conductivity."
- **CIF Visualization:** Attach a `.cif` file to instantly visualize the 3D molecular/crystal structure in the chat.

## 🤝 Contributing
Contributions are welcome! Please feel free to submit a Pull Request or open an issue for bug fixes and feature additions.

## 📜 License
This project is open-source and available under standard open-source licenses. Please check the Hugging Face repository for specific model license restrictions associated with LLaMA-3.
