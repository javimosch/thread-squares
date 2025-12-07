const OpenAI = require('openai');

// Rule-based patterns for fallback
const moodPatterns = {
  positive: ['great', 'love', 'amazing', 'awesome', 'wonderful', 'excellent', 'fantastic', 'good', 'nice', 'happy', '👍', '😊', '❤️', '🎉', '😄', '🙌', '✨'],
  negative: ['hate', 'terrible', 'awful', 'horrible', 'bad', 'worst', 'wrong', 'sad', 'angry', 'annoyed', '👎', '😡', '😢', '😤', '💔', '😞'],
  curious: ['?', 'wondering', 'curious', 'perhaps', 'maybe', 'what if', 'how about', 'why', 'how', '🤔', '❓', 'interesting']
};

const stancePatterns = {
  agree: ['agree', 'yes', 'definitely', 'exactly', 'right', 'correct', 'true', 'absolutely', '+1', '👍', '✅', 'indeed', 'certainly'],
  disagree: ['disagree', 'no', 'wrong', 'never', 'incorrect', 'false', 'nope', '-1', '👎', '❌', 'but', 'however', 'actually']
};

const analyzeWithRules = (text) => {
  const lower = text.toLowerCase();
  
  let mood = 'neutral';
  let stance = 'neutral';
  
  for (const [m, patterns] of Object.entries(moodPatterns)) {
    if (patterns.some(p => lower.includes(p))) {
      mood = m;
      break;
    }
  }
  
  for (const [s, patterns] of Object.entries(stancePatterns)) {
    if (patterns.some(p => lower.includes(p))) {
      stance = s;
      break;
    }
  }
  
  return { mood, stance };
};

let openai = null;

const getOpenAIClient = () => {
  if (!openai && process.env.OPENROUTER_API_KEY) {
    openai = new OpenAI({
      apiKey: process.env.OPENROUTER_API_KEY,
      baseURL: process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1'
    });
  }
  return openai;
};

const analyzeWithAI = async (text) => {
  const client = getOpenAIClient();
  if (!client) return null;
  
  try {
    const response = await client.chat.completions.create({
      model: process.env.AI_MODEL || 'openai/gpt-3.5-turbo',
      messages: [
        {
          role: 'system',
          content: `Analyze the sentiment of a chat message.
You MUST respond with ONLY a single valid JSON object, with no markdown, no code fences, and no additional text.
The JSON format is:
{"mood": "curious|neutral|positive|negative", "stance": "agree|neutral|disagree"}
Mood reflects emotional tone. Stance reflects agreement/disagreement with discussion topic.`
        },
        {
          role: 'user',
          content: text
        }
      ],
      max_tokens: 50,
      temperature: 0.1
    });
    
    let content = response.choices[0]?.message?.content?.trim();
    
    // Handle accidental markdown fences like ```json ... ```
    if (content && content.startsWith('```')) {
      const firstBrace = content.indexOf('{');
      const lastBrace = content.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
        content = content.slice(firstBrace, lastBrace + 1).trim();
      }
    }
    
    const parsed = JSON.parse(content);
    
    if (parsed.mood && parsed.stance) {
      return {
        mood: ['curious', 'neutral', 'positive', 'negative'].includes(parsed.mood) ? parsed.mood : 'neutral',
        stance: ['agree', 'neutral', 'disagree'].includes(parsed.stance) ? parsed.stance : 'neutral'
      };
    }
    return null;
  } catch (error) {
    console.warn('AI sentiment analysis failed:', error.message);
    return null;
  }
};

const analyzeSentiment = async (text) => {
  // Try AI first, fall back to rules
  const aiResult = await analyzeWithAI(text);
  if (aiResult) return aiResult;
  
  return analyzeWithRules(text);
};

module.exports = {
  analyzeSentiment,
  analyzeWithRules,
  analyzeWithAI
};
