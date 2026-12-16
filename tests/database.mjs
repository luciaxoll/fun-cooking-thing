import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';

// This harness never accepts a connection string or opens a hosted database.
export async function startDatabase(port, beforeMigration) {
  const db = new EmbeddedPostgres({
    databaseDir: await mkdtemp(join(tmpdir(), 'little-kitchen-')),
    port, password: randomUUID(), authMethod: 'scram-sha-256',
    persistent: false, autoRehydrateSymlinks: true,
    initdbFlags: ['--locale=C', '--encoding=UTF8'],
    postgresFlags: ['-h', '127.0.0.1', '-k', ''],
    onLog() {}
  });
  await db.initialise();
  await db.start();
  const clients = [];
  async function connect() {
    const client = db.getPgClient('postgres', '127.0.0.1');
    await client.connect();
    clients.push(client);
    return client;
  }
  async function stop() {
    await Promise.all(clients.map(c => c.end()));
    await db.stop();
  }
  try {
    const admin = await connect();
    await admin.query(await readFile('tests/platform.sql', 'utf8'));
    for (const name of (await readdir('supabase/migrations')).filter(n => n.endsWith('.sql')).sort()) {
      await beforeMigration?.(admin, name);
      await admin.query(await readFile(join('supabase/migrations', name), 'utf8'));
    }
    return { admin, connect, stop };
  } catch (error) {
    await stop();
    throw error;
  }
}
