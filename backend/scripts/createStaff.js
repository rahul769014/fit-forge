import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import User from '../models/User.js';

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (key.startsWith('--') && i + 1 < argv.length) {
      args[key.slice(2)] = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

async function run() {
  const { name, email, password } = parseArgs(process.argv.slice(2));
  const fullName = name?.trim();
  const normalizedEmail = email?.trim().toLowerCase();

  if (!fullName || !normalizedEmail || !password) {
    console.error(
      'Usage: npm.cmd run create-staff -- --name "Staff Name" --email "staff@example.com" --password "StrongPassword"'
    );
    process.exit(1);
  }

  if (password.length < env.minPasswordLength) {
    console.error(`Password must be at least ${env.minPasswordLength} characters.`);
    process.exit(1);
  }

  if (!env.mongodbUri) {
    console.error('MONGODB_URI must be set in backend/.env before creating a staff account.');
    process.exit(1);
  }

  await connectDatabase(env.mongodbUri);

  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    console.error(`A user already exists with email: ${normalizedEmail}`);
    await disconnectDatabase();
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const staffUser = await User.create({
    fullName,
    email: normalizedEmail,
    passwordHash,
    role: 'staff',
    isEmailVerified: true,
    isActive: true,
  });

  console.log(`Staff account created: ${staffUser.email} (id: ${staffUser._id})`);
  await disconnectDatabase();
}

run().catch(async (error) => {
  console.error('Failed to create staff account:', error.message);
  await disconnectDatabase();
  process.exit(1);
});
