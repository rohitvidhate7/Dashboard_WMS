import { validateLiveEnv } from '../src/config/env.js';
import { connectDatabase } from '../src/config/db.js';
import { ensureSystemEntities } from '../src/services/bootstrapService.js';

async function runSeed() {
  const env = validateLiveEnv();
  await connectDatabase(env.mongodbUri);

  const { provisionedDeviceKey } = await ensureSystemEntities();

  if (provisionedDeviceKey) {
    console.log('================================================================');
    console.log('[Seed] Provisioned Hardware Device MCU-01');
    console.log('[Seed] Store this x-device-key securely in ESP8266 config (shown once):');
    console.log(`       ${provisionedDeviceKey}`);
    console.log('================================================================');
  } else {
    console.log('[Seed] Device MCU-01 and hardware entities already initialized.');
  }

  process.exit(0);
}

runSeed().catch((err) => {
  console.error('[Seed] Failed:', err.message);
  process.exit(1);
});
