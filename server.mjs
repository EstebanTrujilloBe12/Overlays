import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  applyBattleGiftToRound,
  battleSalvationSeconds,
  createBattleRoundState,
  advanceBattleRoundState
} from './round-state.mjs';

const port = Number(process.env.PORT || 10000);
const secret = String(process.env.OVERLAY_SECRET || '').trim();
const restartGifts = giftSet(process.env.RESTART_GIFTS, ['Doughnut', 'Dona', 'Rosquilla', 'Donut', 'Galaxy', 'Galaxia']);
const saveGifts = giftSet(process.env.SAVE_GIFTS, ['Capybara', 'Sandias Enamoradas', 'Sandías Enamoradas', 'Watermelon Love']);
const publicDirectory = join(fileURLToPath(new URL('.', import.meta.url)), 'public');
const visualByGift = new Map([
  ['galaxy', 'sandias'],
  ['galaxia', 'sandias'],
  ['sandias enamoradas', 'sandias'],
  ['sandías enamoradas', 'sandias'],
  ['watermelon love', 'sandias']
]);

let round = createBattleRoundState();
let scores = { restart: 0, save: 0 };
let lastRestartVisual = 'dona';
let lastSaveVisual = 'capibara';
let saver = null;

function giftSet(value, defaults) {
  return new Set(String(value || defaults.join(','))
    .split(',')
    .map(normalizeGift)
    .filter(Boolean));
}

function normalizeGift(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLocaleLowerCase();
}

function state() {
  const previous = round;
  round = advanceBattleRoundState(round);
  if (previous.phase === 'saved' && round.phase === 'active') saver = null;
  if (round.phase === 'reset' || round.phase === 'saved') scores = { restart: 0, save: 0 };
  const goalCount = round.phase === 'active' && round.goalSide === 'restart'
    ? round.progress
    : round.phase === 'timer' && round.goalSide === 'save' && round.saveProgressesUp
      ? Math.max(0, round.goalTarget - round.progress)
      : round.progress;
  return {
    phase: round.phase,
    goalSide: round.goalSide,
    goalCount,
    goalTarget: round.goalTarget,
    countdown: round.phase === 'timer' ? battleSalvationSeconds(round.timerStartedAt) : null,
    restart: scores.restart,
    save: scores.save,
    restartVisual: lastRestartVisual,
    saveVisual: lastSaveVisual,
    saver,
    queuedShield: round.phase === 'saved' ? Math.max(0, (round.nextRound?.progress || 0) - 1) : 0
  };
}

function applyGift(payload) {
  const name = String(payload?.gift || '').trim().slice(0, 100);
  const normalizedName = normalizeGift(name);
  const count = Number(payload?.count ?? 1);
  if (!Number.isSafeInteger(count) || count < 1 || count > 10000) throw new Error('count debe ser un entero entre 1 y 10000.');
  const side = restartGifts.has(normalizedName) ? 'restart' : saveGifts.has(normalizedName) ? 'save' : null;
  if (!side) throw new Error(`El regalo «${name || 'vacío'}» no está configurado.`);

  const previousRound = round;
  round = applyBattleGiftToRound(round, side, count);
  if (round.phase !== 'reset' && round.phase !== 'saved') scores = { ...scores, [side]: scores[side] + count };
  else scores = { restart: 0, save: 0 };
  const visual = visualByGift.get(normalizedName);
  if (side === 'restart' && visual) lastRestartVisual = visual;
  if (side === 'save' && visual) lastSaveVisual = visual;
  if ((normalizedName === 'galaxy' || normalizedName === 'galaxia') && side === 'restart') {
    lastSaveVisual = 'sandias';
  }
  if (round.phase === 'saved' && previousRound.phase !== 'saved') {
    const senderName = String(payload?.user?.name || '').trim().slice(0, 80);
    saver = senderName ? { name: senderName } : null;
  }
  return state();
}

function sendJson(response, status, body) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  }).end(JSON.stringify(body));
}

function isAuthorized(request) {
  if (!secret) return false;
  return request.headers.authorization === `Bearer ${secret}`;
}

async function readJson(request) {
  let body = '';
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 16 * 1024) throw new Error('El cuerpo supera 16 KB.');
  }
  try { return JSON.parse(body || '{}'); } catch { throw new Error('El cuerpo debe ser JSON válido.'); }
}

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png'
};

async function serveFile(pathname, response) {
  const requested = pathname === '/' ? 'index.html' : pathname.slice(1);
  const safePath = normalize(requested).replace(/^([.][.][\\/])+/, '');
  const filePath = join(publicDirectory, safePath);
  if (!filePath.startsWith(publicDirectory)) return sendJson(response, 404, { error: 'No encontrado.' });
  try {
    const content = await readFile(filePath);
    response.writeHead(200, {
      'Content-Type': mimeTypes[extname(filePath)] || 'application/octet-stream',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    }).end(content);
  } catch {
    sendJson(response, 404, { error: 'No encontrado.' });
  }
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url || '/', 'http://localhost');
  try {
    if (request.method === 'GET' && url.pathname === '/health') return sendJson(response, 200, { ok: true });
    if (request.method === 'POST' && url.pathname === '/api/verify') {
      if (!isAuthorized(request)) return sendJson(response, 401, { error: 'No autorizado.' });
      return sendJson(response, 200, { ok: true });
    }
    if (request.method === 'GET' && url.pathname === '/api/state') return sendJson(response, 200, state());
    if (request.method === 'POST' && (url.pathname === '/api/events/gift' || url.pathname === '/api/reset')) {
      if (!isAuthorized(request)) return sendJson(response, 401, { error: 'No autorizado.' });
      if (url.pathname === '/api/reset') {
        round = createBattleRoundState(); scores = { restart: 0, save: 0 }; lastRestartVisual = 'dona'; lastSaveVisual = 'capibara'; saver = null;
        return sendJson(response, 200, state());
      }
      return sendJson(response, 200, applyGift(await readJson(request)));
    }
    if (request.method === 'GET' && url.pathname === '/control') {
      if (!secret || url.searchParams.get('key') !== secret) return response.writeHead(404).end('No encontrado');
      return serveFile('/control.html', response);
    }
    if (request.method === 'GET') return serveFile(url.pathname, response);
    response.writeHead(405, { Allow: 'GET, POST' }).end();
  } catch (error) {
    sendJson(response, 400, { error: error.message || 'Solicitud inválida.' });
  }
});

server.listen(port, '0.0.0.0', () => console.log(`Overlay listo en el puerto ${port}.`));
