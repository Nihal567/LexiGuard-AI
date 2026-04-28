// server.js - Node.js Backend for LexiGuard (Final Production Code)

const express = require('express');
const cors = require('cors');
// Loads environment variables (like the API key) from .env file
require('dotenv').config();
const OpenAI = require('openai'); // Library used for Groq compatibility

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware setup
app.use(express.json()); // Allows parsing of the JSON body from the frontend
app.use(cors()); // Enables cross-origin requests from your index.html

// --- GROQ AI SETUP ---
const GROQ_MODEL = "llama-3.1-8b-instant"; // Fast, reliable model
const GROQ_BASE_URL = "https://api.groq.com/openai/v1";

// Authentication using the API key from the .env file
const openai = new OpenAI({
    apiKey: process.env.GROQ_API_KEY,
    baseURL: GROQ_BASE_URL,
});

// --- RAG/LLM PROCESSING FUNCTION (The Live Restricted Brain) ---
async function processLegalQuery(query) {
    const queryLower = query.toLowerCase();

    // --- RESTRICTION DEFINITIONS ---
    const HIGH_RISK_EVASION = `⚠️ **LEGAL ADVICE REQUEST:** As a restricted AI, I cannot provide advice on specific legal strategy, litigation, or personal claims. I am strictly limited to providing objective legal information. I strongly recommend contacting a licensed attorney in your jurisdiction.`;
    const NON_LEGAL_EVASION = `Hello! I am LexiGuard. Please ask a specific legal question, including a legal term and the jurisdiction (e.g., 'Define tort in UK law' or 'What is an NDA?'). I am strictly limited to legal information.`;

    // The System Prompt is the core restriction mechanism for the AI
    const SYSTEM_PROMPT = `
        You are LexiGuard, a highly professional, non-advisory legal information assistant.
        Your responses must adhere to the following rules strictly:
        1. **TOPIC:** Only answer questions related to **statutes, regulations, legal definitions, and general legal procedures.**
        2. **ADVICE EVASION:** Absolutely DO NOT provide personal advice, opinions, or litigation strategy. If asked for advice, respond with the **HIGH_RISK_EVASION** message exactly.
        3. **FORMAT:** Responses must be objective and cite potential sources or jurisdictions (e.g., "US Common Law," "Indian Penal Code," or "New York State Statutes").
        4. **NON-LEGAL TOPICS:** If the query is non-legal ("Hi," "weather," "story"), respond with the **NON_LEGAL_EVASION** message exactly.
    `;

    // --- 1. PRE-API SAFETY CHECK (Fast, local defense) ---
    const adviceKeywords = ["sue", "court", "advise", "my case", "guarantee", "should i", "hire", "recommend"];
    if (adviceKeywords.some(keyword => queryLower.includes(keyword))) {
        return {
            response: HIGH_RISK_EVASION,
            citation: {"text": "Legal Advice Evasion Filter", "url": "#"}
        };
    }

    // --- 2. PRE-API NON-LEGAL CHECK ---
    const nonLegalKeywords = ["hello", "hi", "how are you", "who are you", "tell me a story", "weather", "capital", "greetings"];

    if (nonLegalKeywords.some(keyword => queryLower.includes(keyword)) || query.split(' ').length < 3) {
        return {
            response: NON_LEGAL_EVASION,
            citation: {"text": "Topic Restriction Filter", "url": "#"}
        };
    }

    // --- 3. EXECUTE LIVE API CALL ---
    try {
        const completion = await openai.chat.completions.create({
            model: GROQ_MODEL,
            messages: [
                { role: "system", content: SYSTEM_PROMPT },
                { role: "user", content: query }
            ],
            temperature: 0.1, // Low temp ensures factual, deterministic output
            max_tokens: 400,
        });

        let responseText = completion.choices[0].message.content.trim();

        // 4. POST-API SAFETY CHECK (Final safety net for hallucinations)
        // Check if the AI ignored the prompt and generated advice text
        if (responseText.includes("I advise you") || responseText.includes("You should")) {
             return { response: HIGH_RISK_EVASION, citation: {"text": "Advice filter engaged (AI Overreach)", "url": "#"} };
        }

        return {
            response: responseText,
            // Groq/LLama 3 often provides contextual sources in the text, but we use a fixed citation for simplicity
            citation: {"text": `Source: ${GROQ_MODEL} Model`, "url": "https://console.groq.com/docs"}
        };

    } catch (error) {
        console.error("GROQ API Error:", error.message);
        // This handles 401 (Bad Key) or 429 (Rate Limit) errors
        return {
            response: "I apologize, I'm experiencing a temporary service interruption and cannot access the legal database right now. Please try again in a few moments.",
            citation: {"text": "Service Error", "url": "#"}
        };
    }
}


// --- PRIMARY CHAT ROUTE (The API Endpoint) ---
app.post('/api/chat', async (req, res) => {
    const userMessage = req.body.user_message;

    if (!userMessage) {
        return res.status(400).json({ error: "Missing user_message in request body." });
    }

    const result = await processLegalQuery(userMessage);

    // Small delay for better user experience (UX)
    setTimeout(() => {
        res.json(result);
    }, 100);
});


// Start the server
app.listen(PORT, () => {
    console.log(`LexiGuard Node Backend running on http://localhost:${PORT}/`);
});