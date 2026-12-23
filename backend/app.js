import express from 'express';
import cookieParser from 'cookie-parser';
import { connectDB } from './config/database.js';
import routes from './routes/index.js';
const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  // Refuse changes sent from other websites
  const origin = req.get('origin');
  if (req.method !== 'GET' && process.env.VERCEL && origin && URL.parse(origin)?.host !== req.get('host')) return res.status(403).json({ message: 'Request refused.' });
  next();
});
app.use(express.json({ limit: '4mb' }), cookieParser());
app.use(async (req, res, next) => { await connectDB(); next(); });
app.use('/api', routes);
app.use('/api', (req, res) => res.status(404).json({ message: 'Not found' }));
app.use((err, req, res, next) => {
  if (err.code === 11000) return res.status(409).json({ message: 'This record already exists.' });
  if (['ValidationError', 'CastError'].includes(err.name)) return res.status(400).json({ message: 'Check the required fields.' });
  console.error(err);
  res.status(err.status || 500).json({ message: err.expose ? err.message : err.status ? 'Invalid request.' : 'Server error. Try again.' });
});
export default app;
