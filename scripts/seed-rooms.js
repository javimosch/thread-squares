require('dotenv').config();

const mongoose = require('mongoose');
const { customAlphabet } = require('nanoid');
const Room = require('../backend/models/Room');

const nanoid = customAlphabet('abcdefghijklmnopqrstuvwxyz0123456789', 6);

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  console.error('Missing MONGODB_URI in environment. Please set it in your .env file.');
  process.exit(1);
}

const TOPIC_SEEDS = [
  'Coffee in {city} on a rainy evening',
  'Remote work & burnout in {city}',
  'Cycling infrastructure in {city}',
  'Housing prices for young people',
  'Trains vs flights across Europe',
  'Digital privacy and WhatsApp groups',
  'AI at work: helpful or anxiety fuel?',
  'Making friends in a new city',
  'Working in tech without burning out',
  'Being offline on weekends',
  'Local elections and turnout',
  'Parenting in small apartments',
  'Queer spaces in midsize cities',
  'Living with flatmates after 30',
  'Salaries vs cost of living'
];

const CITIES = [
  'Berlin', 'Paris', 'Lisbon', 'Vienna', 'Warsaw',
  'Prague', 'Barcelona', 'Copenhagen', 'Milan', 'Budapest',
  'Amsterdam', 'Brussels', 'Dublin', 'Zurich', 'Munich'
];

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const makeTopic = () => {
  const seed = pick(TOPIC_SEEDS);
  const city = pick(CITIES);
  return seed.replace('{city}', city);
};

const randomWithinLastHours = (hours) => {
  const now = Date.now();
  const delta = Math.floor(Math.random() * hours * 60 * 60 * 1000);
  return new Date(now - delta);
};

async function seedRooms(count = 200) {
  await mongoose.connect(MONGODB_URI);
  console.log('Connected to MongoDB, seeding rooms...');

  const rooms = [];

  for (let i = 0; i < count; i++) {
    const id = nanoid();
    const visibility = Math.random() < 0.6 ? 'public' : 'unlisted';

    // 80% of rooms in last 24h, 20% older (to test that they don\'t appear in 24h stats)
    const isRecent = Math.random() < 0.8;
    const createdAt = isRecent ? randomWithinLastHours(24) : randomWithinLastHours(72);

    // Spread lastActivityAt around createdAt
    const lastActivityOffsetMinutes = Math.floor(Math.random() * 240); // up to 4h after creation
    const lastActivityAt = new Date(createdAt.getTime() + lastActivityOffsetMinutes * 60 * 1000);

    // Some rooms should look inactive/expired for UI testing
    const isActive = Math.random() < 0.5;

    rooms.push({
      _id: id,
      topic: makeTopic(),
      active: isActive,
      visibility,
      onlineCount: isActive ? Math.floor(Math.random() * 15) : 0,
      spectatorCount: isActive ? Math.floor(Math.random() * 10) : 0,
      bots: [],
      lastMessagePreview: '',
      createdAt,
      lastActivityAt
    });
  }

  await Room.insertMany(rooms);
  console.log(`Inserted ${rooms.length} rooms.`);

  await mongoose.disconnect();
  console.log('Disconnected. Done.');
}

seedRooms().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
