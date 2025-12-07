const Bot = require('../models/Bot');
const { customAlphabet } = require('nanoid');

const nanoid = customAlphabet('abcdefghijklmnopqrstuvwxyz0123456789', 8);

const defaultBots = [
  {
    name: 'Thoughtful Oak',
    persona: {
      style: 'Calm, reflective, asks deep questions',
      domain: ['philosophy', 'ethics', 'meaning'],
      tone: 'curious',
      culture: 'Nordic'
    },
    config: {
      minDelayMinutes: 10,
      maxDelayMinutes: 45,
      maxRepliesPerHour: 2
    }
  },
  {
    name: 'Sharp Falcon',
    persona: {
      style: 'Direct, analytical, challenges assumptions',
      domain: ['logic', 'debate', 'facts'],
      tone: 'challenging',
      culture: 'Central European'
    },
    config: {
      minDelayMinutes: 5,
      maxDelayMinutes: 30,
      maxRepliesPerHour: 3
    }
  },
  {
    name: 'Warm River',
    persona: {
      style: 'Supportive, empathetic, finds common ground',
      domain: ['emotions', 'relationships', 'consensus'],
      tone: 'supportive',
      culture: 'Mediterranean'
    },
    config: {
      minDelayMinutes: 15,
      maxDelayMinutes: 60,
      maxRepliesPerHour: 2
    }
  },
  {
    name: 'Curious Spark',
    persona: {
      style: 'Playful, asks unexpected questions, creative',
      domain: ['creativity', 'alternatives', 'what-if'],
      tone: 'curious',
      culture: 'Western European'
    },
    config: {
      minDelayMinutes: 8,
      maxDelayMinutes: 40,
      maxRepliesPerHour: 3
    }
  },
  {
    name: 'Steady Stone',
    persona: {
      style: 'Practical, focused on solutions, summarizes',
      domain: ['pragmatism', 'action', 'summary'],
      tone: 'neutral',
      culture: 'Central European'
    },
    config: {
      minDelayMinutes: 20,
      maxDelayMinutes: 60,
      maxRepliesPerHour: 2
    }
  }
];

const seedBots = async () => {
  const existingCount = await Bot.countDocuments();
  
  if (existingCount >= defaultBots.length) {
    console.log(`Bots already seeded (${existingCount} bots exist)`);
    return existingCount;
  }
  
  let created = 0;
  
  for (const botData of defaultBots) {
    const exists = await Bot.findOne({ name: botData.name });
    if (exists) continue;
    
    const bot = new Bot({
      _id: nanoid(),
      name: botData.name,
      persona: botData.persona,
      config: botData.config,
      assignedRooms: [],
      memory: [],
      stats: {
        totalReplies: 0,
        repliesThisHour: 0,
        hourResetAt: new Date()
      },
      active: true
    });
    
    await bot.save();
    created++;
    console.log(`Created bot: ${botData.name}`);
  }
  
  console.log(`Seeded ${created} new bots`);
  return created;
};

module.exports = { seedBots, defaultBots };
