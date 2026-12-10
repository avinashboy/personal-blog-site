import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDb, disconnectDb } from './connect.ts';

let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
});

afterAll(async () => {
  await disconnectDb();
  await mongo.stop();
});

describe('database', () => {
  it('keeps a record after reconnecting', async () => {
    const Note = mongoose.model('RoundTripNote', new mongoose.Schema({ text: String }));

    await connectDb(mongo.getUri());
    const saved = await Note.create({ text: 'still here' });
    await disconnectDb();

    await connectDb(mongo.getUri());
    const found = await Note.findById(saved._id).lean();
    expect(found?.text).toBe('still here');
  });
});
