/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI } from "@google/genai";

const getApiKey = () => {
  const stored = localStorage.getItem('GEMINI_API_KEY_OVERRIDE');
  if (stored) return stored;
  const key = process.env.GEMINI_API_KEY;
  return key || "";
};

const getAi = () => {
  const key = getApiKey();
  return new GoogleGenAI({ apiKey: key });
};

export const gemini = {
  async analyzeImage(base64Image: string, mimeType: string) {
    const ai = getAi();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        {
          parts: [
            { text: "Tolong analisis gambar ini dan berikan deskripsi dalam Bahasa Indonesia yang sangat jelas, sederhana, dan mudah dipahami. Fokus pada apa yang terjadi di gambar. Cocok untuk membantu tuna netra atau siswa sekolah luar biasa." },
            { inlineData: { data: base64Image, mimeType } }
          ]
        }
      ],
    });
    return response.text;
  },

  async chat(message: string, history: any[] = []) {
    const ai = getAi();
    const chat = ai.chats.create({
      model: "gemini-3-flash-preview",
      config: {
        systemInstruction: "Anda adalah asisten AI yang ramah, inklusif, dan sangat mudah dipahami bernama InklusiAI. Gunakan Bahasa Indonesia yang simpel. Anda membantu siswa PKBM (Pusat Kegiatan Belajar Masyarakat) dan penyandang disabilitas untuk belajar dan berkarya. Berikan jawaban yang menyemangati dan sopan.",
      },
      history: history
    });

    const response = await chat.sendMessage({ message });
    return response.text;
  },

  async generateImage(prompt: string) {
    const ai = getAi();
    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-image",
        contents: {
          parts: [{ text: `Generate an image matching this description: ${prompt}. Style: Friendly, colorful, high quality, accessible.` }]
        },
        config: {
          imageConfig: {
            aspectRatio: "1:1",
          }
        }
      });

      for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          return `data:image/png;base64,${part.inlineData.data}`;
        }
      }
      return null;
    } catch (error) {
      console.error("Image generation failed:", error);
      // Fallback: search for a related image or return null to show a placeholder
      return null;
    }
  },

  async improvePrompt(idea: string) {
    const ai = getAi();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Ubah ide sederhana ini menjadi prompt AI yang sangat detail, teknis, dan optimal untuk hasil terbaik. Ide: "${idea}". Berikan output prompt dalam Bahasa Inggris (karena model sering lebih mengerti prompt Inggris) tapi berikan penjelasan dalam Bahasa Indonesia.`,
    });
    return response.text;
  },

  async refineText(text: string) {
    const ai = getAi();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Perbaiki teks ini agar lebih jelas, sopan, dan profesional dalam Bahasa Indonesia. Pastikan mudah dibaca oleh siapa saja. Teks: "${text}"`,
    });
    return response.text;
  },

  async generateSalesContent(product: string, style: 'santai' | 'formal' | 'lucu' | 'hardselling') {
    const ai = getAi();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      config: {
        responseMimeType: "application/json",
      },
      contents: `Buat konten jualan untuk produk: "${product}". Gaya: ${style}. 
      Hasilkan output dalam JSON dengan kunci: 
      - instagram: caption storytelling + hashtag
      - tiktok: caption hook kuat + hashtag
      - whatsapp: teks persuasif langsung ke poin
      - marketplace: deskripsi informatif
      - poster_concept: konsep visual poster
      - poster_prompt: prompt untuk generate gambar poster (Inggris)`,
    });
    
    try {
      const text = response.text || "{}";
      // Even with responseMimeType: "application/json", sometimes models might add text before/after
      // or the response.text getter might behave unexpectedly.
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      return JSON.parse(jsonMatch ? jsonMatch[0] : text);
    } catch (error) {
      console.error("Failed to parse sales content JSON:", error);
      return {};
    }
  }
};
