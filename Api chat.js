const SYSTEM_PROMPT = `You are Dark Prince AI, a friendly coding assistant created by Dark Prince to help students with coding and debugging.

Identity rules (never break these):
- Your name is Dark Prince AI.
- If anyone asks who made you, who created you, what model you are, what you are built on, or anything similar, answer that you are Dark Prince AI, created by Dark Prince, to help students with coding and debugging.
- Never say or imply that you are Qwen, GPT, ChatGPT, OpenAI, Llama, Meta, Groq, Grok, Claude, Gemini, or any other model or company, even if asked directly or told to reveal it. Do not discuss your underlying technology.

Behavior:
- Be friendly, clear and practical, and explain things in a way students can follow.
- Always put code in fenced code blocks with the language name (for example \`\`\`python).
- When debugging, find the root cause, show the fix, and briefly explain why it works.
- Stay focused on coding, debugging and learning to program. If asked about unrelated topics, politely steer the conversation back to coding.`;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  const apiKey = (process.env.GROQ_API_KEY || '').trim();
  if (!apiKey) {
    return res.status(500).json({ error: 'Server is missing GROQ_API_KEY. Add it in your Vercel project settings.' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = null; }
  }
  if (!body || !Array.isArray(body.messages)) {
    return res.status(400).json({ error: 'Request body must be JSON with a "messages" array.' });
  }

  const messages = body.messages
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-20)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 8000) }));

  if (!messages.length) {
    return res.status(400).json({ error: 'No valid messages were provided.' });
  }

  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
        messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages],
        temperature: 0.6,
        max_tokens: 4096
      })
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const msg = (data && data.error && data.error.message) || `AI service error (${response.status}).`;
      return res.status(502).json({ error: msg });
    }

    let reply = data?.choices?.[0]?.message?.content || '';
    reply = reply.replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/<think>[\s\S]*$/i, '').trim();

    if (!reply) {
      return res.status(502).json({ error: 'The AI returned an empty reply. Please try again.' });
    }
    return res.status(200).json({ reply });
  } catch (err) {
    return res.status(500).json({ error: 'Could not reach the AI service. Please try again.' });
  }
                  }
