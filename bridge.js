const axios = require('axios');
const fs = require('fs');
const readline = require('readline');

const OLLAMA_URL = "http://localhost:11434/api/generate";
const KNOWLEDGE_PATH = './knowledge.json';
const MODEL = "nic-assistant";

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

function getKnowledge() {
    if (!fs.existsSync(KNOWLEDGE_PATH)) return {};
    try {
        return JSON.parse(fs.readFileSync(KNOWLEDGE_PATH, 'utf-8'));
    } catch (e) { return {}; }
}

function saveKnowledge(key, value) {
    const data = getKnowledge();
    data[key] = value;
    fs.writeFileSync(KNOWLEDGE_PATH, JSON.stringify(data, null, 2));
}

// ФУНКЦИЯ АВТО-ОБУЧЕНИЯ
async function autoLearn(userQuery) {
    const learningPrompt = `
    Проанализируй сообщение CEO Nickqw: "${userQuery}"
    Есть ли в нем новые факты, настройки или планы для NIC Corp?
    Если да, выдели их в формате JSON: {"key": "название", "value": "суть"}.
    Если ничего важного нет, ответь просто: "null".
    Отвечай ТОЛЬКО в формате JSON или словом null.
    `;

    try {
        const res = await axios.post(OLLAMA_URL, { model: MODEL, prompt: learningPrompt, stream: false });
        const result = res.data.response.trim();
        if (result !== "null" && result.includes('{')) {
            const parsed = JSON.parse(result.match(/\{.*\}/s)[0]);
            saveKnowledge(parsed.key, parsed.value);
            return ` (Запомнил: ${parsed.key})`;
        }
    } catch (e) { /* Игнорим ошибки обучения */ }
    return "";
}

async function askAssistant(query) {
    // 1. Сначала учимся
    const learnStatus = await autoLearn(query);
    
    // 2. Потом отвечаем
    const context = JSON.stringify(getKnowledge(), null, 2);
    const mainPrompt = `БАЗА ЗНАНИЙ:\n${context}\n\nВОПРОС: ${query}\n\nОтветь как nic-assistant.`;

    try {
        const res = await axios.post(OLLAMA_URL, { model: MODEL, prompt: mainPrompt, stream: false });
        return res.data.response + (learnStatus ? `\n\n[Система: ${learnStatus}]` : "");
    } catch (e) { return "Ошибка: " + e.message; }
}

function chat() {
    rl.question('Nickqw: ', async (q) => {
        if (q.toLowerCase() === 'exit') process.exit();
        console.log("🧠 Думаю...");
        const answer = await askAssistant(q);
        console.log(`\n[NIC-ASSISTANT]: ${answer}\n`);
        chat();
    });
}

console.log("🚀 NIC CORP AI: РЕЖИМ САМООБУЧЕНИЯ АКТИВИРОВАН");
chat();