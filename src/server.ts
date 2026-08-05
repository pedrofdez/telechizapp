import express, { Request, Response, NextFunction } from 'express';
import cookieParser from 'cookie-parser';
import * as path from 'node:path';
import { initDb } from './db';
import { detectLang, getTranslations, SUPPORTED_LANGS, LANG_NAMES } from './i18n';
import authRoutes    from './routes/auth';
import tripRoutes    from './routes/trips';
import expenseRoutes from './routes/expenses';
import adminRoutes   from './routes/admin';
import inviteRoutes  from './routes/invites';

const PORT = Number(process.env.PORT ?? 8000);

initDb();

const app = express();

app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use('/public', express.static(path.join(__dirname, '..', 'public')));

// Language middleware — reads cookie, falls back to Accept-Language header
app.use((req: Request, res: Response, next: NextFunction) => {
  const lang = detectLang(
    req.cookies?.lang as string | undefined,
    req.headers['accept-language']
  );
  res.locals.lang        = lang;
  res.locals.t           = getTranslations(lang);
  res.locals.langs       = SUPPORTED_LANGS;
  res.locals.langNames   = LANG_NAMES;
  res.locals.currentPath = req.path;
  next();
});

// Set language cookie and redirect back
app.get('/set-lang', (req: Request, res: Response) => {
  const lang = req.query.lang as string;
  const back = (req.query.back as string) || '/';
  if (SUPPORTED_LANGS.includes(lang as never)) {
    res.cookie('lang', lang, { httpOnly: false, sameSite: 'lax', maxAge: 365 * 24 * 60 * 60 * 1000 });
  }
  res.redirect(back);
});

app.use('/', authRoutes);
app.use('/', tripRoutes);
app.use('/', expenseRoutes);
app.use('/', adminRoutes);
app.use('/', inviteRoutes);

// 404
app.use((_req: Request, res: Response) => {
  res.status(404).send('<h1>404 — Page not found</h1><a href="/">Go home</a>');
});

app.listen(PORT, () => {
  console.log(`Telechizapp running at http://localhost:${PORT}`);
});
