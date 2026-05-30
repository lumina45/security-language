/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Define lazy loaded Gemini provider to guard against missing API key at startup
  function getGeminiClient() {
    const key = process.env.GEMINI_API_KEY;
    if (!key || key === 'MY_GEMINI_API_KEY') {
      throw new Error('GEMINI_API_KEY is not configured. Please set the API key under settings > secrets panel in Google AI Studio to unlock the AI integrity auditors.');
    }
    return new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }

  // --- API Routes ---

  // Health check endpoint
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  // AI Code Explainer and AST Companion
  app.post('/api/gemini/explain', async (req, res) => {
    try {
      const { code } = req.body;
      if (!code) {
        return res.status(400).json({ error: 'Source code content is required.' });
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: `You are the core compiler analyzer and architect for Pyra/CipherLang, the security-native programming language.
Explain the following CipherLang/Pyra code snippet to a security engineer. Break down:
1. How it enforces Zero Trust state, multi-signatory consent (gates), or sandbox boundaries.
2. What cryptographic primitives are used behind its types (AES-GCM, NIST ML-KEM/ML-DSA).
3. How this code eliminates standard compiler vulnerabilities (e.g., cold boot memory dumps, racy permissions).

Keep your response extremely professional, clear, and structured in Markdown. Here is the code:

\`\`\`pyra
${code}
\`\`\`
`,
      });

      res.json({ explanation: response.text });
    } catch (error: any) {
      console.error('Error in /api/gemini/explain:', error);
      res.status(500).json({ error: error.message || 'Internal AI Server Error' });
    }
  });

  // AI Security Sandbox & Vulnerability Audit Scanner
  app.post('/api/gemini/audit', async (req, res) => {
    try {
      const { code } = req.body;
      if (!code) {
        return res.status(400).json({ error: 'Source code content is required.' });
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: `Verify and scan this CipherLang/Pyra program block for compliance rules, role violations, or design weaknesses.
Provide:
1. Integrity Audit: Check if variables containing secrets are safely declared as 'secure<aes_gcm>' or similar secure types instead of flat types, and verify if they execute inside an auth role block.
2. Compliance Rating: Give a mock audit summary against SOC2 (CC6.x/CC7.x - Access Control/Encryption), GDPR (Data Protection by Design), and FIPS 140-3 (quantum safe cryptography).
3. Design recommendation: Any refactoring to improve security posture.

Format your analysis in clean Markdown with distinct collapsible panels or bulleted blocks. Here is the code:

\`\`\`pyra
${code}
\`\`\`
`,
      });

      res.json({ audit: response.text });
    } catch (error: any) {
      console.error('Error in /api/gemini/audit:', error);
      res.status(500).json({ error: error.message || 'Internal AI Server Error' });
    }
  });

  // AI Code generator for secure templates
  app.post('/api/gemini/generate', async (req, res) => {
    try {
      const { prompt } = req.body;
      if (!prompt) {
        return res.status(400).json({ error: 'Prompt instruction is required.' });
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: `Write a clean, functional program using CipherLang/Pyra syntax to solve the following prompt: "${prompt}".
        
Your output should strictly comply with the custom grammar rules of CipherLang/Pyra.
Syntax Reference:
- Variable declarations: Use secure types for secrets!
  \`secure<aes_gcm> string myPass = "secret123";\`
  \`quantum_secure<ml_kem> string exchangeKey = "session";\`
  \`string normalVar = "hello";\`
  \`int normalInt = 10;\`
- Auth scopes with role constraints:
  \`auth john with role "Admin" { ... }\`
- Access sandboxing controls:
  \`sandbox AppSandbox { allow network "trusted.com"; deny file_access "/etc"; }\`
- Multi-party consent gates:
  \`gate [Alice, Bob] requires 2 approval { ... }\`
- Logs with immutable audits:
  \`audit("log details") { ... }\`
- Output procedures:
  \`print("status output");\`
  \`print(myPass);\`

Return ONLY the code block in markdown format, with a short 2-3 sentence description below it. Example:
\`\`\`pyra
secure<aes_gcm> string apiKey = "key_012";
auth system with role "Server" {
    print(apiKey);
}
\`\`\`
`,
      });

      res.json({ result: response.text });
    } catch (error: any) {
      console.error('Error in /api/gemini/generate:', error);
      res.status(500).json({ error: error.message || 'Internal AI Server Error' });
    }
  });

  // --- Vite & Production Static Serving setup ---

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Serve static frontend assets representing standard Vite output folders
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Pyra Server] Listening on http://0.0.0.0:${PORT} under environment: ${process.env.NODE_ENV || 'development'}`);
  });
}

startServer().catch((error) => {
  console.error('[Pyra Startup Error]:', error);
  process.exit(1);
});
