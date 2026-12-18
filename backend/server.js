import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.join(__dirname, 'db.json');

const app = express();
const PORT = process.env.PORT || 5001; // Avoid port conflicts with other apps (using 5001)

const DEV_JWT_SECRET = 'talentvortex_secret_key_12345';
if (!process.env.JWT_SECRET) {
  console.warn('WARNING: JWT_SECRET is not set; using insecure development default. Set it in backend/.env.');
}
const JWT_SECRET = process.env.JWT_SECRET || DEV_JWT_SECRET;

app.use(cors());
app.use(express.json());

// --- DATABASE HELPERS ---

// readDB throws on any read/parse failure so routes can answer 500 instead of
// operating on (and later overwriting the file with) an empty DB.
const readDB = () => {
  let data;
  try {
    data = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
  } catch (error) {
    console.error('Failed to read db.json:', error);
    throw new Error('Database unavailable');
  }
  if (!data || typeof data !== 'object') throw new Error('Database unavailable');
  data.users = Array.isArray(data.users) ? data.users : [];
  data.gigs = Array.isArray(data.gigs) ? data.gigs : [];
  data.notifications = Array.isArray(data.notifications) ? data.notifications : [];
  return data;
};

// writeDB writes to a temp file and renames, and throws on failure. Since data
// can only originate from a successful readDB, a failed read never leads to a wipe.
const writeDB = (data) => {
  const tmp = `${dbPath}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmp, dbPath);
  } catch (error) {
    console.error('Failed to write to db.json:', error);
    try { fs.unlinkSync(tmp); } catch (_) { /* ignore */ }
    throw new Error('Database write failed');
  }
};

const newId = (prefix) => `${prefix}_${crypto.randomUUID()}`;

// --- VALIDATION HELPERS ---

const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;
const WALLET_RE = /^0x[0-9a-fA-F]{40}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const decimalPlaces = (n) => {
  let s = String(n);
  if (/e/i.test(s)) s = Number(s).toFixed(20);
  const i = s.indexOf('.');
  if (i === -1) return 0;
  return s.slice(i + 1).replace(/0+$/, '').length;
};

// Returns { error } or { value } for a validated gig payload
const validateGig = (body) => {
  const { title, description, skillsRequired, budgetEth, deadline, milestones } = body || {};

  if (!isNonEmptyString(title)) return { error: 'Title is required' };
  if (!isNonEmptyString(description)) return { error: 'Description is required' };

  let skills = skillsRequired;
  if (typeof skills === 'string') skills = skills.split(',');
  if (!Array.isArray(skills) || skills.length === 0 || !skills.every(isNonEmptyString)) {
    return { error: 'skillsRequired must be a non-empty array of non-empty strings' };
  }
  skills = skills.map(s => s.trim()).filter(Boolean);
  if (skills.length === 0) return { error: 'skillsRequired must contain at least one skill' };

  let budget;
  if (typeof budgetEth === 'number') budget = budgetEth;
  else if (typeof budgetEth === 'string' && budgetEth.trim() !== '') budget = Number(budgetEth);
  else budget = NaN;
  if (!Number.isFinite(budget) || budget <= 0) return { error: 'budgetEth must be a number greater than 0' };
  if (budget > 1000000) return { error: 'budgetEth must not exceed 1,000,000' };
  if (decimalPlaces(typeof budgetEth === 'string' && !/e/i.test(budgetEth) ? budgetEth.trim() : budget) > 18) return { error: 'budgetEth may have at most 18 decimal places' };

  if (!Array.isArray(milestones) || milestones.length < 1 || milestones.length > 5) {
    return { error: 'milestones must be an array of 1 to 5 items' };
  }
  let total = 0;
  const cleanMilestones = [];
  for (let i = 0; i < milestones.length; i++) {
    const m = milestones[i];
    if (!m || typeof m !== 'object' || !isNonEmptyString(m.description)) {
      return { error: `Milestone ${i + 1} needs a non-empty description` };
    }
    const pct = m.paymentPercent;
    if (typeof pct !== 'number' || !Number.isInteger(pct) || pct < 0 || pct > 100) {
      return { error: `Milestone ${i + 1} paymentPercent must be an integer between 0 and 100` };
    }
    total += pct;
    cleanMilestones.push({ ...m, description: m.description.trim(), paymentPercent: pct });
  }
  if (total !== 100) return { error: `Milestone percentages must sum to 100 (got ${total})` };

  let deadlineIso;
  if (deadline !== undefined && deadline !== null && deadline !== '') {
    const d = new Date(deadline);
    if (Number.isNaN(d.getTime())) return { error: 'deadline must be a valid date' };
    deadlineIso = typeof deadline === 'string' ? deadline : d.toISOString();
  } else {
    deadlineIso = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  }

  return {
    value: {
      title: title.trim(),
      description: description.trim(),
      skillsRequired: skills,
      budgetEth: budget,
      deadline: deadlineIso,
      milestones: cleanMilestones
    }
  };
};

// Authentication Middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ error: 'Access token required' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid or expired token' });
    req.user = user;
    next();
  });
};

// --- AUTHENTICATION ROUTES ---

app.post('/api/v1/auth/signup', async (req, res, next) => {
  try {
    const { password, role } = req.body || {};
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const walletAddress = typeof req.body?.walletAddress === 'string' ? req.body.walletAddress.trim() : '';

    if (!name || !email || !password || !role || !walletAddress) {
      return res.status(400).json({ error: 'All fields are required' });
    }
    if (typeof password !== 'string') return res.status(400).json({ error: 'Invalid password' });
    if (role !== 'client' && role !== 'freelancer') {
      return res.status(400).json({ error: 'Role must be "client" or "freelancer"' });
    }
    if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Invalid email address' });
    if (!WALLET_RE.test(walletAddress)) {
      return res.status(400).json({ error: 'Invalid wallet address (expected 0x followed by 40 hex characters)' });
    }

    const db = readDB();
    if (db.users.some(u => (u.email || '').toLowerCase() === email.toLowerCase())) {
      return res.status(400).json({ error: 'Email already registered' });
    }
    if (db.users.some(u => (u.walletAddress || '').toLowerCase() === walletAddress.toLowerCase())) {
      return res.status(400).json({ error: 'Wallet already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const newUser = {
      id: newId('u'),
      name,
      email: email.toLowerCase(),
      passwordHash,
      role,
      walletAddress: walletAddress.toLowerCase(),
      bio: '',
      skills: [],
      createdAt: new Date().toISOString()
    };

    db.users.push(newUser);
    writeDB(db);

    const token = jwt.sign({ id: newUser.id, email: newUser.email, role: newUser.role }, JWT_SECRET, { expiresIn: '24h' });
    res.status(201).json({ token, user: { id: newUser.id, name: newUser.name, email: newUser.email, role: newUser.role, walletAddress: newUser.walletAddress } });
  } catch (error) {
    next(error);
  }
});

app.post('/api/v1/auth/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Email and password required' });
    }

    const db = readDB();
    const user = db.users.find(u => u.email.toLowerCase() === email.trim().toLowerCase());
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '24h' });
    res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role, walletAddress: user.walletAddress } });
  } catch (error) {
    next(error);
  }
});

// Current user, from the DB
app.get('/api/v1/auth/me', authenticateToken, (req, res) => {
  const db = readDB();
  const user = db.users.find(u => u.id === req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ id: user.id, name: user.name, email: user.email, role: user.role, walletAddress: user.walletAddress });
});

// --- GIG/JOB MANAGEMENT ROUTES ---

// Get all gigs (open and filled) for dashboard use
app.get('/api/v1/gigs/all', (req, res) => {
  const db = readDB();
  res.json(db.gigs);
});

// Get all open gigs
app.get('/api/v1/gigs', (req, res) => {
  const db = readDB();
  const openGigs = db.gigs.filter(g => g.status === 'open');
  res.json(openGigs);
});

// Get gig details by ID
app.get('/api/v1/gigs/:id', (req, res) => {
  const db = readDB();
  const gig = db.gigs.find(g => g.id === req.params.id);
  if (!gig) return res.status(404).json({ error: 'Gig not found' });
  res.json(gig);
});

// Post a new gig
app.post('/api/v1/gigs', authenticateToken, (req, res) => {
  if (req.user.role !== 'client') {
    return res.status(403).json({ error: 'Only clients can post gigs' });
  }

  const result = validateGig(req.body);
  if (result.error) return res.status(400).json({ error: result.error });

  const db = readDB();
  const newGig = {
    id: newId('g'),
    ...result.value,
    clientId: req.user.id,
    status: 'open',
    dealId: null,
    applicants: [],
    hiredFreelancerId: null,
    createdAt: new Date().toISOString()
  };

  db.gigs.push(newGig);
  writeDB(db);
  res.status(201).json(newGig);
});

// Apply to a gig
app.post('/api/v1/gigs/:id/apply', authenticateToken, (req, res) => {
  if (req.user.role !== 'freelancer') {
    return res.status(403).json({ error: 'Only freelancers can apply to gigs' });
  }

  const coverLetter = req.body?.coverLetter;
  if (!isNonEmptyString(coverLetter)) {
    return res.status(400).json({ error: 'Cover letter is required' });
  }

  const db = readDB();
  const gig = db.gigs.find(g => g.id === req.params.id);
  if (!gig) return res.status(404).json({ error: 'Gig not found' });
  if (gig.status !== 'open') return res.status(400).json({ error: 'Applications are closed for this gig' });

  const freelancer = db.users.find(u => u.id === req.user.id);
  if (!freelancer) return res.status(401).json({ error: 'User account no longer exists' });

  gig.applicants = gig.applicants || [];
  const alreadyApplied = gig.applicants.some(a => a.freelancerId === req.user.id);
  if (alreadyApplied) {
    return res.status(400).json({ error: 'You have already applied to this gig' });
  }

  gig.applicants.push({
    freelancerId: req.user.id,
    name: freelancer.name,
    walletAddress: freelancer.walletAddress,
    coverLetter,
    appliedAt: new Date().toISOString()
  });

  // Send notification to Client
  db.notifications.push({
    id: newId('n'),
    recipientId: gig.clientId,
    type: 'application',
    message: `${freelancer.name} applied to your gig: "${gig.title}"`,
    gigId: gig.id,
    read: false,
    createdAt: new Date().toISOString()
  });

  writeDB(db);
  res.json({ message: 'Application submitted successfully' });
});

// Hire freelancer & escrow deal linkage
app.post('/api/v1/gigs/:id/hire', authenticateToken, (req, res) => {
  const { freelancerId, dealId } = req.body || {};
  if (!freelancerId || dealId === undefined || dealId === null || dealId === '') {
    return res.status(400).json({ error: 'freelancerId and dealId are required' });
  }

  const dealNum = typeof dealId === 'number' ? dealId : (typeof dealId === 'string' && /^\d+$/.test(dealId.trim()) ? Number(dealId.trim()) : NaN);
  if (!Number.isSafeInteger(dealNum) || dealNum <= 0) {
    return res.status(400).json({ error: 'dealId must be a positive integer' });
  }

  const db = readDB();
  const gig = db.gigs.find(g => g.id === req.params.id);
  if (!gig) return res.status(404).json({ error: 'Gig not found' });
  if (gig.clientId !== req.user.id) return res.status(403).json({ error: 'Only the gig poster can hire' });
  if (gig.status !== 'open') return res.status(400).json({ error: 'This gig is no longer open' });

  const applicant = (gig.applicants || []).find(a => a.freelancerId === freelancerId);
  if (!applicant) return res.status(400).json({ error: 'Freelancer has not applied to this gig' });

  if (db.gigs.some(g => g.id !== gig.id && g.dealId !== null && g.dealId !== undefined && Number(g.dealId) === dealNum)) {
    return res.status(409).json({ error: 'dealId is already linked to another gig' });
  }

  gig.status = 'filled';
  gig.hiredFreelancerId = freelancerId;
  gig.hiredFreelancerWallet = applicant.walletAddress;
  gig.dealId = dealNum;

  // Send notification to Freelancer
  db.notifications.push({
    id: newId('n'),
    recipientId: freelancerId,
    type: 'hire',
    message: `Congratulations! You have been hired for the gig: "${gig.title}"`,
    gigId: gig.id,
    read: false,
    createdAt: new Date().toISOString()
  });

  writeDB(db);
  res.json({ message: 'Freelancer hired successfully', gig });
});

// --- PROFILE & NOTIFICATION ROUTES ---

// Get user profile by wallet address
app.get('/api/v1/users/:wallet', (req, res) => {
  const db = readDB();
  const walletLower = req.params.wallet.toLowerCase();
  const user = db.users.find(u => (u.walletAddress || '').toLowerCase() === walletLower);
  if (!user) return res.status(404).json({ error: 'User profile not found' });

  // Exclude sensitive details
  const { passwordHash, ...profileData } = user;
  res.json(profileData);
});

// Get user notifications
app.get('/api/v1/notifications', authenticateToken, (req, res) => {
  const db = readDB();
  const userNotifications = db.notifications.filter(n => n.recipientId === req.user.id);
  res.json(userNotifications);
});

// Mark notification as read
app.post('/api/v1/notifications/:id/read', authenticateToken, (req, res) => {
  const db = readDB();
  const notif = db.notifications.find(n => n.id === req.params.id && n.recipientId === req.user.id);
  if (!notif) return res.status(404).json({ error: 'Notification not found' });
  notif.read = true;
  writeDB(db);
  res.json({ success: true });
});

// Dashboard metrics for user
app.get('/api/v1/dashboard/stats', authenticateToken, (req, res) => {
  const db = readDB();
  const stats = { activeProjectsCount: 0, totalEthInvolved: 0 };

  if (req.user.role === 'client') {
    const clientGigs = db.gigs.filter(g => g.clientId === req.user.id);
    stats.activeProjectsCount = clientGigs.filter(g => g.status === 'filled').length;
    stats.totalEthInvolved = clientGigs.reduce((acc, curr) => acc + curr.budgetEth, 0);
  } else {
    const freelancerGigs = db.gigs.filter(g => g.hiredFreelancerId === req.user.id);
    stats.activeProjectsCount = freelancerGigs.filter(g => g.status === 'filled').length;
    stats.totalEthInvolved = freelancerGigs.reduce((acc, curr) => acc + curr.budgetEth, 0);
  }

  res.json(stats);
});

// --- FALLBACK HANDLERS ---

// Unknown API routes -> JSON 404
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Error handler: malformed JSON -> 400, everything else -> 500 (JSON, no stack)
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.type === 'entity.parse.failed' || (err instanceof SyntaxError && err.status === 400)) {
    return res.status(400).json({ error: 'Malformed JSON in request body' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body too large' });
  }
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`TalentVortex Express Server running on port ${PORT}`);
});
