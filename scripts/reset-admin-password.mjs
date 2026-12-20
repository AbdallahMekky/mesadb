import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { createClient } from '@libsql/client';

const MIN_PASSWORD_LENGTH = 14;

function readHidden(prompt) {
  return new Promise((resolve, reject) => {
    if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
      reject(new Error('Run this command from an interactive terminal so the password can be hidden.'));
      return;
    }

    let value = '';
    const cleanup = () => {
      stdin.off('data', onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write('\n');
    };
    const onData = chunk => {
      for (const char of chunk.toString('utf8')) {
        if (char === '\u0003') {
          cleanup();
          reject(new Error('Cancelled.'));
          return;
        }
        if (char === '\r' || char === '\n') {
          cleanup();
          resolve(value);
          return;
        }
        if (char === '\u007f' || char === '\b') {
          value = Array.from(value).slice(0, -1).join('');
        } else if (char >= ' ') {
          value += char;
        }
      }
    };

    stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on('data', onData);
  });
}

function passwordHash(password, salt) {
  return pbkdf2Sync(password, Buffer.from(salt, 'base64url'), 100_000, 32, 'sha256').toString('base64url');
}

async function main() {
  const url = process.env.MESA_TURSO_DATABASE_URL || process.env.TURSO_DATABASE_URL;
  const authToken = process.env.MESA_TURSO_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN;
  if (!url || url.includes('[SENSITIVE]') || !authToken || authToken.includes('[SENSITIVE]')) {
    throw new Error('Set real MESA_TURSO_DATABASE_URL and MESA_TURSO_AUTH_TOKEN values in .env.production.local first.');
  }

  const hostname = new URL(url).hostname;
  const db = createClient({ url, authToken });
  try {
    const result = await db.execute("SELECT id,username FROM users WHERE role='admin' AND active=1 ORDER BY username");
    const admins = result.rows.map(row => ({ id: String(row.id), username: String(row.username) }));
    if (!admins.length) throw new Error('No active administrator accounts were found in this database.');

    console.log(`Database: ${hostname}`);
    console.log('Active administrator usernames:');
    admins.forEach(admin => console.log(`- ${admin.username}`));

    const rl = createInterface({ input: stdin, output: stdout });
    const username = (await rl.question('Enter the admin username to reset: ')).trim().toLowerCase();
    const admin = admins.find(item => item.username.toLowerCase() === username);
    if (!admin) {
      rl.close();
      throw new Error('That username is not an active administrator in this database.');
    }
    const confirmation = (await rl.question(`Type "${admin.username}" to confirm: `)).trim();
    rl.close();
    if (confirmation !== admin.username) throw new Error('Confirmation did not match; no changes were made.');

    const newPassword = await readHidden('New password (hidden): ');
    if (newPassword.length < MIN_PASSWORD_LENGTH) throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
    const confirmationPassword = await readHidden('Confirm new password (hidden): ');
    if (newPassword !== confirmationPassword) throw new Error('Passwords do not match; no changes were made.');

    const salt = randomBytes(32).toString('base64url');
    const update = await db.execute({
      sql: "UPDATE users SET salt=?,password_hash=? WHERE id=? AND role='admin' AND active=1",
      args: [salt, passwordHash(newPassword, salt), admin.id],
    });
    if (update.rowsAffected !== 1) throw new Error('The admin account changed before the password could be reset. No reset was completed.');
    await db.execute({ sql: 'DELETE FROM login_attempts WHERE username=?', args: [username] });
    console.log(`Password reset for ${admin.username}. You can now sign in; no redeploy is needed.`);
  } finally {
    await db.close();
  }
}

main().catch(error => {
  console.error(`Admin password reset failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
