import bcrypt from 'bcryptjs';
import { validateLiveEnv } from '../src/config/env.js';
import { connectDatabase } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { ROLES } from '../src/config/constants.js';
import { ensureSystemEntities } from '../src/services/bootstrapService.js';

async function runSeed() {
  const env = validateLiveEnv();
  await connectDatabase(env.mongodbUri);

  const { provisionedDeviceKey } = await ensureSystemEntities();

  const existingAdmin = await User.findOne({ role: ROLES.ADMIN });
  if (!existingAdmin) {
    const adminName = process.env.SEED_ADMIN_NAME || 'System Administrator';
    const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@aquamonitor.local').toLowerCase();
    const adminPassword = process.env.SEED_ADMIN_PASSWORD;

    if (!adminPassword || adminPassword.length < 8) {
      throw new Error('SEED_ADMIN_PASSWORD must be set (min 8 chars) in backend/.env to bootstrap admin.');
    }

    const passwordHash = await bcrypt.hash(adminPassword, 12);
    await User.create({
      name: adminName,
      email: adminEmail,
      passwordHash,
      role: ROLES.ADMIN,
      isActive: true
    });
    console.log(`[Seed] Created initial admin user: ${adminEmail}`);
  } else {
    console.log(`[Seed] Admin user already exists: ${existingAdmin.email}`);
  }

  if (provisionedDeviceKey) {
    console.log('================================================================');
    console.log('[Seed] Provisioned Hardware Device MCU-01');
    console.log(`[Seed] Store this x-device-key securely in ESP8266 config (shown once):`);
    console.log(`       ${provisionedDeviceKey}`);
    console.log('================================================================');
  } else {
    console.log('[Seed] Device MCU-01 already registered (API key unchanged).');
  }

  process.exit(0);
}

runSeed().catch((err) => {
  console.error('[Seed] Failed:', err.message);
  process.exit(1);
});
