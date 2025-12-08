require('dotenv').config();

const mongoose = require('mongoose');
const connectDB = require('../backend/config/db');
const Room = require('../backend/models/Room');

const run = async () => {
  const roomId = process.argv[2];

  if (!roomId) {
    console.error('Usage: node scripts/close-room.js <roomId>');
    process.exit(1);
  }

  try {
    await connectDB();

    const room = await Room.findById(roomId);
    if (!room) {
      console.error(`Room not found: ${roomId}`);
      process.exit(1);
    }

    if (!room.active) {
      console.log(`Room is already inactive: ${roomId} (${room.topic})`);
      process.exit(0);
    }

    room.active = false;
    room.lastActivityAt = room.lastActivityAt || new Date();
    await room.save();

    console.log('Room closed successfully:');
    console.log(`  id:    ${room._id}`);
    console.log(`  topic: ${room.topic}`);
    console.log(`  lastActivityAt: ${room.lastActivityAt.toISOString()}`);
  } catch (err) {
    console.error('Error closing room:', err.message);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
  }
};

run();
