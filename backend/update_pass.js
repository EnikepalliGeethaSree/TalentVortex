import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.join(__dirname, 'db.json');

const newPassword = 'password123';
const newHash = bcrypt.hashSync(newPassword, 10);

console.log(`Generated new hash for "${newPassword}": ${newHash}`);

try {
  const dbData = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
  
  let updatedCount = 0;
  dbData.users = dbData.users.map(u => {
    if (
      u.email === 'client@gmail.com' ||
      u.email === 'freelancer@gmail.com' ||
      u.email === 'admin@gmail.com'
    ) {
      u.passwordHash = newHash;
      updatedCount++;
      console.log(`Updated password hash for: ${u.email}`);
    }
    return u;
  });

  fs.writeFileSync(dbPath, JSON.stringify(dbData, null, 2), 'utf8');
  console.log(`Successfully updated ${updatedCount} user passwords to "${newPassword}" in db.json!`);
} catch (err) {
  console.error('Failed to update passwords in db.json:', err);
}
