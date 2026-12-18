import bcrypt from 'bcryptjs';

const hash = '$2a$10$tZ8iR2q5pW4fJ9Vv24a2Uuxn0L9lQk1tH5vGZ46lZpQe19yZ0q2uW';

const candidates = [
  'password',
  'password123',
  'admin',
  'admin123',
  'talentvortex',
  'shishira',
  'talent',
  '12345678',
  '123456',
  'vortex',
  'vortex123'
];

for (const cand of candidates) {
  if (bcrypt.compareSync(cand, hash)) {
    console.log(`FOUND IT! The password is: "${cand}"`);
    process.exit(0);
  }
}

console.log('Password not found in standard candidate list.');
