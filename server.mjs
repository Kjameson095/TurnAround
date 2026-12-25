import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveWeather } from './server/weather.mjs';
import { fetchSimBriefPlan } from './server/simbrief.mjs';
import { TelemetryManager } from './server/telemetry.mjs';
import { ReceiptAuthority } from './server/receipts.mjs';
import { CareerStore, resolveDataDir, validateCareer } from './server/career-store.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isProd = process.argv.includes('--prod') || process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '0.0.0.0';

function readPackageVersion() {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8'));
    return typeof pkg.version === 'string' && pkg.version.trim() ? pkg.version.trim() : '0.0.0';
  } catch {
    return '0.0.0';
  }
}

// The launcher passes the release tag, for example v1.0.42, so open browser tabs can
// detect a restarted server after an update. Direct dev and npm starts use package.json.
const appVersion = (process.env.TURNAROUND_VERSION || `v${readPackageVersion()}`).trim();

const dataDir = resolveDataDir();
const receipts = new ReceiptAuthority({ dataDir });
const careerStore = new CareerStore({ dataDir, receipts });
const telemetry = new TelemetryManager({ receipts });
telemetry.start();

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'TurnAround',
    time: new Date().toISOString(),
    mode: isProd ? 'production' : 'development',
    version: appVersion,
    instanceId: process.env.TURNAROUND_INSTANCE_ID || null,
    dataDir,
  });
});

app.post('/api/weather', async (req, res) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const result = await resolveWeather({
      icaos: body.icaos,
      source: body.source,
      credentials: body.credentials,
    });
    res.set('Cache-Control', 'no-store');
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error?.message || 'Weather request failed.' });
  }
});

app.get('/api/simbrief', async (req, res) => {
  try {
    const plan = await fetchSimBriefPlan({
      userId: req.query.userid,
      username: req.query.username,
      fresh: req.query.fresh === '1',
    });
    res.set('Cache-Control', 'no-store');
    res.json({ plan });
  } catch (error) {
    const message = error?.message || 'SimBrief request failed.';
    const isInputError = /Enter|valid|did not find|unknown user|Pilot ID|username/i.test(message);
    res.status(isInputError ? 400 : 502).json({ error: message });
  }
});

app.get('/api/telemetry/status', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(telemetry.getStatus());
});

app.post('/api/telemetry/arm', (req, res) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const result = telemetry.arm({
      flightId: body.flightId,
      origin: body.origin,
      destination: body.destination,
      startedAt: body.startedAt,
      restart: body.restart === true,
      simulatorTimeUtc: body.simulatorTimeUtc ?? null,
      aircraftCode: body.aircraftCode,
    });
    res.set('Cache-Control', 'no-store');
    res.json(result.status);
  } catch (error) {
    res.status(400).json({ error: error?.message || 'Could not start telemetry tracking.' });
  }
});

app.post('/api/telemetry/cancel', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(telemetry.cancel());
});

app.post('/api/telemetry/ack', (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  res.set('Cache-Control', 'no-store');
  res.json(telemetry.ack(body.sessionId).status);
});

app.post('/api/telemetry/claim', (req, res) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const result = telemetry.claim({
      sessionId: body.sessionId,
      token: body.token,
      flightId: body.flightId,
      origin: body.origin,
      destination: body.destination,
      metrics: body.metrics,
    });
    res.set('Cache-Control', 'no-store');
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error?.message || 'Could not verify this flight.' });
  }
});

app.get('/api/career', (_req, res) => {
  try {
    const career = careerStore.read();
    res.set('Cache-Control', 'no-store');
    res.json({ career });
  } catch (error) {
    res.set('Cache-Control', 'no-store');
    res.status(error?.statusCode || 500).json({ error: error?.message || 'Could not read the career file.' });
  }
});

app.put('/api/career', (req, res) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const career = careerStore.write(body.career);
    res.set('Cache-Control', 'no-store');
    res.json({ career });
  } catch (error) {
    res.set('Cache-Control', 'no-store');
    res.status(error?.statusCode || 500).json({ error: error?.message || 'Could not save the career file.' });
  }
});

app.post('/api/career/export', (req, res) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const career = body.career;
    if (!career) {
      const error = new Error('There is no career to export.');
      error.statusCode = 400;
      throw error;
    }
    validateCareer(career, receipts);
    const backup = {
      app: 'TurnAround',
      kind: 'career-backup',
      version: career.version,
      exportedAt: new Date().toISOString(),
      telemetryKey: receipts.exportKeyHex(),
      career,
    };
    res.set('Cache-Control', 'no-store');
    res.json({ backup });
  } catch (error) {
    res.set('Cache-Control', 'no-store');
    res.status(error?.statusCode || 400).json({ error: error?.message || 'Could not export the career.' });
  }
});

app.post('/api/career/import', (req, res) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const backup = body.backup && typeof body.backup === 'object' ? body.backup : body;
    if (!backup || backup.app !== 'TurnAround' || backup.kind !== 'career-backup') {
      const error = new Error('This file is not a TurnAround career backup.');
      error.statusCode = 400;
      throw error;
    }
    if (backup.version !== 1) {
      const error = new Error('This career backup version is not supported.');
      error.statusCode = 400;
      throw error;
    }
    const career = backup.career;
    const telemetryKey = backup.telemetryKey;
    if (telemetryKey !== undefined && telemetryKey !== null) {
      if (typeof telemetryKey !== 'string' || !/^[0-9a-f]{64}$/i.test(telemetryKey)) {
        const error = new Error('The backup telemetry signing key is invalid.');
        error.statusCode = 400;
        throw error;
      }
      const backupReceipts = new ReceiptAuthority({ secret: Buffer.from(telemetryKey.toLowerCase(), 'hex') });
      validateCareer(career, backupReceipts);
      const previousKey = receipts.snapshotKeyHex();
      receipts.installKeyHex(telemetryKey.toLowerCase());
      try {
        const saved = careerStore.write(career);
        res.set('Cache-Control', 'no-store');
        res.json({ career: saved });
      } catch (error) {
        receipts.restoreKeyHex(previousKey);
        throw error;
      }
      return;
    }
    try {
      const saved = careerStore.write(career);
      res.set('Cache-Control', 'no-store');
      res.json({ career: saved });
    } catch (error) {
      if (Array.isArray(career?.log) && career.log.some((log) => log && log.telemetry)) {
        const wrapped = new Error('This backup has verified PIREPs but no telemetry signing key. Export a new backup from the original PC, then import that file.');
        wrapped.statusCode = error?.statusCode || 400;
        throw wrapped;
      }
      throw error;
    }
  } catch (error) {
    res.set('Cache-Control', 'no-store');
    res.status(error?.statusCode || 400).json({ error: error?.message || 'Could not import the career backup.' });
  }
});

app.delete('/api/career', (_req, res) => {
  try {
    careerStore.clear();
    res.set('Cache-Control', 'no-store');
    res.json({ career: null });
  } catch (error) {
    res.set('Cache-Control', 'no-store');
    res.status(error?.statusCode || 500).json({ error: error?.message || 'Could not remove the career file.' });
  }
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

app.use((err, req, res, next) => {
  if (req.path.startsWith('/api')) {
    res.status(err?.status || 400).json({ error: err?.type === 'entity.parse.failed' ? 'Invalid JSON body.' : err?.message || 'Bad request.' });
    return;
  }
  next(err);
});

if (isProd) {
  const dist = path.join(__dirname, 'dist');
  const indexFile = path.join(dist, 'index.html');
  if (!fs.existsSync(indexFile)) {
    app.use((_req, res) => {
      res.status(503).send('TurnAround is not built yet. Run "npm install" and "npm run build", then start again with "npm start".');
    });
  } else {
    const airlinesDir = path.join(dist, 'airlines');
    app.use(
      express.static(dist, {
        index: false,
        maxAge: '1h',
        setHeaders: (res, filePath) => {
          // Airline logos keep their names across releases, so always revalidate them.
          if (filePath.startsWith(airlinesDir + path.sep)) res.setHeader('Cache-Control', 'no-cache');
        },
      }),
    );
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      res.set('Cache-Control', 'no-cache');
      res.sendFile(indexFile);
    });
  }
  const server = http.createServer(app);
  server.listen(port, host, () => {
    console.log(`TurnAround is running at http://localhost:${port}`);
  });
} else {
  const httpServer = http.createServer(app);
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    server: { middlewareMode: true, hmr: { server: httpServer } },
    appType: 'spa',
  });
  app.use(vite.middlewares);
  httpServer.listen(port, host, () => {
    console.log(`TurnAround dev server is running at http://localhost:${port}`);
  });
}
