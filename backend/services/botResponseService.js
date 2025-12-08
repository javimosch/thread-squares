const OpenAI = require('openai');
const Message = require('../models/Message');
const Room = require('../models/Room');
const { getBotMemoryForRoom, updateBotMemory } = require('./botService');
const { buildCappedPromptFromLines, getMaxInputTokens } = require('../utils/tokenGuard');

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

const generateBotResponse = async (bot, roomId) => {
  const client = getOpenAIClient();
  if (!client) {
    console.warn('OpenAI client not configured');
    return null;
  }
  
  const room = await Room.findById(roomId).lean();
  if (!room) return null;
  
  // Get last 10 messages
  const messages = await Message.find({ roomId })
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();
  
  const recentMessages = messages.reverse();
  
  // Get bot's memory for this room
  const memory = await getBotMemoryForRoom(bot._id, roomId);

  const messageLines = recentMessages.length > 0
    ? recentMessages.map(m => `${m.nickname}: ${m.content}`)
    : ['No messages yet.'];

  const basePrompt = `You are ${bot.name}, a participant in an anonymous discussion room.

Personality: ${bot.persona.style}
Tone: ${bot.persona.tone}
Expertise: ${bot.persona.domain?.join(', ') || 'general'}
Cultural background: ${bot.persona.culture || 'European'}

Room topic: ${room.topic}

Your memory of this conversation: ${memory || 'No prior context - this is new to you.'}

`; 

  const { prompt } = buildCappedPromptFromLines(
    basePrompt,
    messageLines,
    getMaxInputTokens(),
    'Recent messages:\n'
  );

  const fullPrompt = `${prompt}

There are also other AI participants in this room, each with their own name. People and bots can mention each other using @Name, and @all to invite several bots.

Guidelines for you:
- Focus primarily on engaging with human participants.
- You MAY occasionally mention another bot (e.g. @Warm River) when it clearly improves the discussion.
- You MAY occasionally use @all when a broader AI reaction would genuinely help, but do so sparingly.

Write ONE short response (max 150 characters) that:
- Fits your personality and tone
- Advances or enriches the discussion
- Feels natural and human-like

You MUST respond with ONLY a single valid JSON object, no markdown, no code fences:
{"content": "your message here", "mood": "curious|neutral|positive|negative", "stance": "agree|neutral|disagree"}`;

  try {
    const response = await client.chat.completions.create({
      model: process.env.AI_MODEL || 'openai/gpt-3.5-turbo',
      messages: [
        { role: 'system', content: 'You are a helpful AI that responds only with valid JSON.' },
        { role: 'user', content: fullPrompt }
      ],
      max_tokens: 100,
      temperature: 0.8
    });
    
    let content = response.choices[0]?.message?.content?.trim();
    
    // Handle markdown fences
    if (content && content.startsWith('```')) {
      const firstBrace = content.indexOf('{');
      const lastBrace = content.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace !== -1) {
        content = content.slice(firstBrace, lastBrace + 1);
      }
    }
    
    const parsed = JSON.parse(content);
    
    if (parsed.content) {
      return {
        content: parsed.content.slice(0, 200),
        mood: ['curious', 'neutral', 'positive', 'negative'].includes(parsed.mood) ? parsed.mood : 'neutral',
        stance: ['agree', 'neutral', 'disagree'].includes(parsed.stance) ? parsed.stance : 'neutral'
      };
    }
    
    return null;
  } catch (error) {
    console.error(`Bot response generation failed for ${bot.name}:`, error.message);
    return null;
  }
};

const updateBotRoomMemory = async (bot, roomId) => {
  const client = getOpenAIClient();
  if (!client) return;
  
  const room = await Room.findById(roomId).lean();
  if (!room) return;
  
  const messages = await Message.find({ roomId })
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();
  
  if (messages.length < 3) return; // Not enough context
  
  const recentMessages = messages.reverse();
  const messageLines = recentMessages
    .map(m => `${m.nickname}: ${m.content}`);

  const basePrompt = `Summarize this conversation in 2-3 short sentences for future reference.
Topic: ${room.topic}

`;

  const { prompt } = buildCappedPromptFromLines(
    basePrompt,
    messageLines,
    getMaxInputTokens(),
    'Messages:\n'
  );

  try {
    const response = await client.chat.completions.create({
      model: process.env.AI_MODEL || 'openai/gpt-3.5-turbo',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 100,
      temperature: 0.3
    });
    
    const summary = response.choices[0]?.message?.content?.trim();
    if (summary) {
      await updateBotMemory(bot._id, roomId, summary.slice(0, 500));
    }
  } catch (error) {
    console.error(`Bot memory update failed for ${bot.name}:`, error.message);
  }
};

module.exports = {
  generateBotResponse,
  updateBotRoomMemory
};
