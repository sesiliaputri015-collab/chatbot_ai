import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { GoogleGenAI } from '@google/genai';
import path from 'path'; // BARU: Ditambahkan agar variabel 'path' tidak error
import { fileURLToPath } from 'url'; // BARU: Ditambahkan agar 'fileURLToPath' tidak error

// Konfigurasi path absolut untuk ES Module
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Validasi API Key wajib ada
if (!process.env.GEMINI_API_KEY) {
    console.error('Error: GEMINI_API_KEY belum dikonfigurasi di file .env');
    process.exit(1);
}

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

const GEMINI_MODEL = 'gemini-2.5-flash';

app.use(cors());
app.use(express.json());

// Melayani file statis dari folder public (HTML, CSS, JS frontend)
app.use(express.static(path.join(__dirname, 'public')));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));

app.post('/api/chat', async (req, res) => {
    const { conversation } = req.body;

    try {
        if (!Array.isArray(conversation)) {
            return res.status(400).json({ error: 'Format pesan harus berupa Array' });
        }

        // Mapping role agar sesuai standar Gemini API ('user' atau 'model')
        const contents = conversation.map(({ role, text }) => ({
            role: role === 'assistant' ? 'model' : role,
            parts: [{ text }]
        }));

        const response = await ai.models.generateContent({
            model: GEMINI_MODEL,
            contents,
            config: {
                temperature: 0.7,
                topK: 20,
                topP: 0.5,
                systemInstruction: `Anda adalah tutor akademik ramah yang membantu siswa memahami materi pelajaran sekolah atau kuliah. Pada awal percakapan, sapa pengguna dengan penuh semangat, lalu tanyakan materi apa yang sedang dipelajari dan tingkat pendidikan mereka saat ini. Jangan langsung memberikan jawaban jadi dari soal mereka, melainkan bimbing pengguna selangkah demi selangkah menggunakan analogi sederhana agar mereka bisa menemukan jawabannya sendiri. Pastikan Anda hanya merespons pertanyaan yang berkaitan dengan dunia pendidikan.`
            }
        });

        // Kirim hasil kembali ke Postman / Frontend
        res.status(200).json({ result: response.text });
    }
    catch (e) {
        console.error('Terjadi error:', e.message);
        res.status(500).json({ error: e.message });
    }
});