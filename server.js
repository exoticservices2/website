/*
Simple Node.js proxy to fetch public signals for the Enforcement Activity Monitor
- Fetches recent posts from specified subreddits and checks for keywords
- Fetches Roblox status/incidents (best-effort)
- Caches results in-memory for CACHE_TTL milliseconds

Usage:
  npm install
  node server.js

Endpoint:
  GET /api/signals -> { redditCount, redditSpike, officialUpdate, details, fetchedAt, cachedUntil }

This is intended for local development. Do not use for high-volume scraping of public services.
*/

const express = require('express');
const cors = require('cors');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;

// NOTE: Node 18+ has a global fetch. Provide a fallback to node-fetch if needed.
let fetchFn = global.fetch;
if(!fetchFn){
  try { fetchFn = (...args) => require('node-fetch')(...args); } catch (e) { console.error('Install node-fetch or use Node 18+ for fetch support.', e); process.exit(1); }
}

app.use(cors());

const CACHE_TTL = 60 * 1000; // 60 seconds cache
let cached = null;
let cachedAt = 0;

// Config: subreddits and keywords to look for
const SUBREDDITS = ['Roblox', 'RobloxDev'];
const KEYWORDS = ['ban','banhammer','enforce','enforcement','policy','suspend'];
const COUNT_WINDOW_HOURS = 24; // consider recent posts within this window
const REDDIT_SPIKE_THRESHOLD = 10; // number of matching posts -> 100 spike

function nowIso(){ return new Date().toISOString(); }

async function fetchRedditCounts(){
  let totalMatches = 0;
  const details = [];
  for(const sub of SUBREDDITS){
    try{
      const url = `https://www.reddit.com/r/${sub}/new.json?limit=100`;
      const res = await fetchFn(url, { headers: { 'User-Agent': 'Enforcement-Monitor/1.0 (by local dev)' } });
      if(!res.ok) { details.push({sub, error:`${res.status} ${res.statusText}`}); continue; }
      const j = await res.json();
      const posts = (j && j.data && j.data.children) ? j.data.children.map(c => c.data) : [];
      const cutoff = Date.now() - COUNT_WINDOW_HOURS * 3600 * 1000;
      let matches = 0;
      for(const p of posts){
        const created = (p.created_utc || 0) * 1000;
        if(created < cutoff) continue;
        const text = `${p.title || ''} ${p.selftext || ''}`.toLowerCase();
        for(const k of KEYWORDS){ if(text.includes(k)) { matches++; break; } }
      }
      totalMatches += matches;
      details.push({ sub, matches, checked: posts.length });
    }catch(err){ details.push({ sub, error: String(err) }); }
  }
  return { totalMatches, details };
}

async function fetchRobloxStatus(){
  // Best-effort: try fetching recent incidents; if any "active" incidents found in the last 48h, return true
  try{
    const res = await fetchFn('https://status.roblox.com/v2/incidents');
    if(!res.ok) return { officialUpdate: false, details: `status fetch ${res.status}` };
    const j = await res.json();
    const incidents = Array.isArray(j) ? j : (j.incidents || []);

    // detect any recent incident (created or updated within 48h)
    const cutoff = Date.now() - (48 * 3600 * 1000);
    const recent = incidents.find(it => {
      const ts = Date.parse(it.created_at || it.updated_at || '') || 0;
      return ts >= cutoff;
    });
    return { officialUpdate: !!recent, details: { totalIncidents: incidents.length, recentFound: !!recent } };
  }catch(err){
    // fallback: try status summary endpoint
    try{
      const res2 = await fetchFn('https://status.roblox.com/v1/status');
      if(res2.ok){
        const j = await res2.json();
        // if the status indicates any partial outage in messages text, treat as update
        const official = (j && j.overall_status && j.overall_status !== 'All Systems Operational');
        return { officialUpdate: !!official, details: j };
      }
    }catch { }
    return { officialUpdate: false, details: String(err) };
  }
}

function mapCountToSpike(count){
  const pct = Math.min(100, Math.round((count / REDDIT_SPIKE_THRESHOLD) * 100));
  return pct;
}

app.get('/api/signals', async (req, res) => {
  try{
    const now = Date.now();
    if(cached && (now - cachedAt) < CACHE_TTL){
      return res.json({ ...cached, cached: true, cachedAt: new Date(cachedAt).toISOString(), fetchedAt: nowIso() });
    }

    const reddit = await fetchRedditCounts();
    const roblox = await fetchRobloxStatus();

    const redditSpike = mapCountToSpike(reddit.totalMatches);
    const officialUpdate = !!roblox.officialUpdate;

    cached = { redditCount: reddit.totalMatches, redditSpike, officialUpdate, redditDetails: reddit.details, robloxDetails: roblox.details };
    cachedAt = Date.now();

    res.json({ ...cached, cached: false, cachedAt: new Date(cachedAt).toISOString(), fetchedAt: nowIso() });
  }catch(err){ res.status(500).json({ error: String(err) }); }
});

app.get('/', (req,res)=> res.send('Enforcement Monitor proxy. Use /api/signals'));
app.get('/monitor', (req, res) => res.sendFile(path.join(__dirname, 'enforcement-monitor.html')));

function startServer(port = PORT){
  return app.listen(port, ()=> console.log(`Server listening on ${port}. GET /api/signals`));
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
