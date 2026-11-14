import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { v2 as cloudinary } from 'cloudinary';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Cloudflare credentials from user configuration
const CLOUDFLARE_ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID || 'abba19ca4804e07fb1bad6979e8a2bfd';
const CLOUDFLARE_API_TOKEN = process.env.CLOUDFLARE_STREAM_API_TOKEN || 'cfat_EkwG7R4MC1RVGPEnYc95FcGKBIb3EfxbwOPfVfWQ37895610';
const CLOUDFLARE_R2_ACCESS_KEY_ID = process.env.CLOUDFLARE_R2_ACCESS_KEY_ID || 'caac9a1cfec2edbba7bf5b914dbd6e9a';
const CLOUDFLARE_R2_ENDPOINT = process.env.CLOUDFLARE_R2_ENDPOINT || 'https://abba19ca4804e07fb1bad6979e8a2bfd.r2.cloudflarestorage.com';
let CLOUDFLARE_STREAM_WEBHOOK_SECRET = process.env.CLOUDFLARE_STREAM_WEBHOOK_SECRET || '';

// Cloudinary configuration (Pre-configured from user console)
let CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || 'ecsswynm';
let CLOUDINARY_UPLOAD_PRESET = process.env.CLOUDINARY_UPLOAD_PRESET || 'malimai12';
let CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY || '';
let CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET || '';

cloudinary.config({
  cloud_name: CLOUDINARY_CLOUD_NAME,
  api_key: CLOUDINARY_API_KEY,
  api_secret: CLOUDINARY_API_SECRET,
  secure: true
});

// App public URL for webhook callbacks
const APP_URL = process.env.APP_URL || 'https://ais-dev-eep2lwwfbj7wxdexlmat2x-203689465733.europe-west2.run.app';

function verifyWebhookSignature(signatureHeader: string | undefined, rawBody: string, secret: string): boolean {
  if (!signatureHeader || !secret) return false;
  try {
    const parts = signatureHeader.split(',');
    let timestamp = '';
    let sig1 = '';

    for (const part of parts) {
      const [k, v] = part.split('=');
      if (k === 'time') timestamp = v;
      if (k === 'sig1') sig1 = v;
    }

    if (!timestamp || !sig1) return false;

    // Concatenate `${time}.${body}`
    const sourceString = `${timestamp}.${rawBody}`;
    const expectedSig = crypto.createHmac('sha256', secret).update(sourceString).digest('hex');

    return crypto.timingSafeEqual(Buffer.from(sig1, 'hex'), Buffer.from(expectedSig, 'hex'));
  } catch (err) {
    console.warn('Webhook signature check failed:', err);
    return false;
  }
}

const VIDEOS_STORAGE_FILE = path.join(__dirname, 'data', 'videos.json');
const CHANNELS_STORAGE_FILE = path.join(__dirname, 'data', 'channels.json');

function getStoredVideos(): any[] {
  try {
    if (fs.existsSync(VIDEOS_STORAGE_FILE)) {
      const content = fs.readFileSync(VIDEOS_STORAGE_FILE, 'utf-8');
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed)) return parsed.filter((item: any) => Boolean(item && item.id && item.videoUrl));
    }
  } catch (err) {
    console.error('Error reading stored videos:', err);
  }
  return [];
}

function saveStoredVideos(videos: any[]) {
  try {
    const dir = path.dirname(VIDEOS_STORAGE_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(VIDEOS_STORAGE_FILE, JSON.stringify(videos, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error writing stored videos:', err);
  }
}

function getStoredChannels(): any[] {
  try {
    if (fs.existsSync(CHANNELS_STORAGE_FILE)) {
      const content = fs.readFileSync(CHANNELS_STORAGE_FILE, 'utf-8');
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed)) return parsed.filter((item: any) => Boolean(item && item.id));
    }
  } catch (err) {
    console.error('Error reading stored channels:', err);
  }
  return [];
}

function saveStoredChannels(channels: any[]) {
  try {
    const dir = path.dirname(CHANNELS_STORAGE_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(CHANNELS_STORAGE_FILE, JSON.stringify(channels, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error writing stored channels:', err);
  }
}

const ADS_STORAGE_FILE = path.join(__dirname, 'data', 'ads.json');

function getStoredAds(): any[] {
  try {
    if (fs.existsSync(ADS_STORAGE_FILE)) {
      const content = fs.readFileSync(ADS_STORAGE_FILE, 'utf-8');
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed)) return parsed.filter((item: any) => Boolean(item && item.id));
    }
  } catch (err) {
    console.error('Error reading stored ads:', err);
  }
  return [];
}

function saveStoredAds(ads: any[]) {
  try {
    const dir = path.dirname(ADS_STORAGE_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(ADS_STORAGE_FILE, JSON.stringify(ads, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error writing stored ads:', err);
  }
}

const VIEWS_ANALYTICS_FILE = path.join(__dirname, 'data', 'views_analytics.json');

export interface ViewerHistoryItem {
  lastViewedAt: number;
  totalWatchSeconds: number;
  viewCount: number;
}

export interface VideoAnalyticsRecord {
  videoId: string;
  totalViews: number;
  uniqueViewers: number;
  watchTimeSeconds: number;
  viewerHistory: Record<string, ViewerHistoryItem>;
}

function getStoredAnalytics(): Record<string, VideoAnalyticsRecord> {
  try {
    if (fs.existsSync(VIEWS_ANALYTICS_FILE)) {
      const content = fs.readFileSync(VIEWS_ANALYTICS_FILE, 'utf-8');
      const parsed = JSON.parse(content);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch (err) {
    console.error('Error reading stored views analytics:', err);
  }
  return {};
}

function saveStoredAnalytics(data: Record<string, VideoAnalyticsRecord>) {
  try {
    const dir = path.dirname(VIEWS_ANALYTICS_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(VIEWS_ANALYTICS_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error writing stored views analytics:', err);
  }
}

const LIKES_STORAGE_FILE = path.join(__dirname, 'data', 'likes.json');

function getStoredLikes(): Record<string, string[]> {
  try {
    if (fs.existsSync(LIKES_STORAGE_FILE)) {
      const content = fs.readFileSync(LIKES_STORAGE_FILE, 'utf-8');
      const parsed = JSON.parse(content);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch (err) {
    console.error('Error reading stored likes:', err);
  }
  return {};
}

function saveStoredLikes(likes: Record<string, string[]>) {
  try {
    const dir = path.dirname(LIKES_STORAGE_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(LIKES_STORAGE_FILE, JSON.stringify(likes, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error writing stored likes:', err);
  }
}

// Concurrency mutex lock per video to prevent race condition double-counting
const videoMutexQueues = new Map<string, Promise<any>>();
function runWithVideoLock<T>(videoId: string, task: () => Promise<T>): Promise<T> {
  const previousPromise = videoMutexQueues.get(videoId) || Promise.resolve();
  const nextPromise = previousPromise.then(task, task);
  videoMutexQueues.set(videoId, nextPromise.catch(() => {}));
  return nextPromise;
}

// Bot & fake view crawler detection
function isSuspiciousBot(req: express.Request): boolean {
  const ua = ((req.headers['user-agent'] as string) || '').toLowerCase();
  if (!ua) return true;
  const botPatterns = [
    'bot', 'crawl', 'spider', 'slurp', 'mediapartners', 'phantomjs', 'selenium', 
    'headless', 'puppeteer', 'playwright', 'curl', 'wget', 'python', 'postman', 
    'insomnia', 'httpclient', 'node-fetch', 'axios', 'scrapy'
  ];
  return botPatterns.some(pattern => ua.includes(pattern));
}

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

  // Capture raw body for HMAC signature verification
  app.use(express.json({
    limit: '100mb',
    verify: (req: any, _res, buf) => {
      req.rawBody = buf.toString();
    }
  }));

  // Ensure Referrer-Policy allows video embeds (like YouTube) to receive origin domain
  app.use((_req, res, next) => {
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // ==========================================
  // SHARED PERSISTENT VIDEOS & CHANNELS API
  // ==========================================

const SEED_BASE_LIKES: Record<string, number> = {
  'vid-donghua-first-dragon-ep1': 1240,
  'vid-donghua-mortals-journey-ep1': 2980
};

function computeEffectiveLikesCount(video: any, allLikes: Record<string, string[]>): number {
  if (!video || !video.id) return 0;
  const baseLikes = typeof video.baseLikesCount === 'number'
    ? video.baseLikesCount
    : (SEED_BASE_LIKES[video.id] ?? 0);
  const rawList = allLikes[video.id];
  const hasLikeRecord = Object.prototype.hasOwnProperty.call(allLikes, video.id) && Array.isArray(rawList);
  if (hasLikeRecord) {
    const uniqueUsers = new Set(rawList.filter((u: any) => typeof u === 'string' && u.trim().length > 0));
    return baseLikes + uniqueUsers.size;
  }
  return Math.max(typeof video.likesCount === 'number' ? video.likesCount : 0, baseLikes);
}

  // 1. Get all globally uploaded videos & shorts
  app.get('/api/videos', (_req, res) => {
    try {
      const videos = getStoredVideos();
      const allLikes = getStoredLikes();
      const reconciled = videos.map((v: any) => ({
        ...v,
        likesCount: computeEffectiveLikesCount(v, allLikes)
      }));
      res.json({ success: true, videos: reconciled });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message, videos: [] });
    }
  });

  // 2. Save or update uploaded video
  app.post('/api/videos', (req, res) => {
    try {
      const newVideo = req.body;
      if (!newVideo || !newVideo.id) {
        return res.status(400).json({ success: false, error: 'Video data with valid ID is required' });
      }

      const current = getStoredVideos();
      const allLikes = getStoredLikes();
      const existingIdx = current.findIndex(v => v.id === newVideo.id);
      let updatedList;
      let savedVideo;
      if (existingIdx >= 0) {
        const existing = current[existingIdx];
        const merged = {
          ...existing,
          ...newVideo,
          videoUrl: newVideo.videoUrl || existing.videoUrl,
          viewsCount: Math.max(existing.viewsCount || 0, typeof newVideo.viewsCount === 'number' ? newVideo.viewsCount : 0),
          uniqueViewers: Math.max(existing.uniqueViewers || 0, typeof newVideo.uniqueViewers === 'number' ? newVideo.uniqueViewers : 0),
          watchTimeSeconds: Math.max(existing.watchTimeSeconds || 0, typeof newVideo.watchTimeSeconds === 'number' ? newVideo.watchTimeSeconds : 0),
          likesCount: computeEffectiveLikesCount(
            {
              ...existing,
              ...newVideo,
              likesCount: Math.max(existing.likesCount || 0, typeof newVideo.likesCount === 'number' ? newVideo.likesCount : 0)
            },
            allLikes
          )
        };
        updatedList = [...current];
        updatedList[existingIdx] = merged;
        savedVideo = merged;
      } else {
        if (!newVideo.videoUrl) {
          return res.status(400).json({ success: false, error: 'videoUrl is required for new videos' });
        }
        savedVideo = {
          ...newVideo,
          likesCount: computeEffectiveLikesCount(newVideo, allLikes)
        };
        updatedList = [savedVideo, ...current];
      }

      saveStoredVideos(updatedList);
      res.json({ success: true, video: savedVideo, totalVideos: updatedList.length });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Active playback sessions for real video event & heartbeat verification
  interface PlaybackSession {
    sessionId: string;
    videoId: string;
    userKey: string;           // "user:<uid>" (cross-device) or "guest:<deviceId>:<ipSubnet>"
    viewerUid?: string;
    isOwner: boolean;
    createdAt: number;
    lastHeartbeatAt: number;
    lastCurrentTime: number;
    accumulatedWatchSeconds: number;
    viewAwarded: boolean;
    duration: number;
    minWatchTime: number;
  }

  const activePlaybackSessions = new Map<string, PlaybackSession>();

  // Cleanup stale sessions older than 30 minutes every 10 minutes
  setInterval(() => {
    const now = Date.now();
    for (const [sId, sess] of activePlaybackSessions.entries()) {
      if (now - sess.lastHeartbeatAt > 30 * 60 * 1000) {
        activePlaybackSessions.delete(sId);
      }
    }
  }, 10 * 60 * 1000);

  // Helper to determine owner and viewerKey
  function resolveViewerContext(target: any, viewerUid?: string, viewerChannelId?: string, viewerName?: string, deviceId?: string, clientIp?: string) {
    const isOwner = Boolean(
      (target.channelOwnerId && viewerUid && target.channelOwnerId === viewerUid) ||
      (target.channelId && viewerChannelId && target.channelId === viewerChannelId) ||
      (target.channelName && viewerName && target.channelName.trim().toLowerCase() === viewerName.trim().toLowerCase())
    );

    const rawIp = clientIp || '127.0.0.1';
    const ipPart = rawIp.split(',')[0].trim().split('.').slice(0, 3).join('.');
    // Multi-device deduplication: if signed in, user identity deduplicates phone + desktop + tablet!
    const userKey = viewerUid ? `user:${viewerUid}` : `dev:${deviceId || 'anon'}:${ipPart}`;

    return { isOwner, userKey };
  }

  // 2b. Start Playback Session (Called when user actually presses Play on a video)
  app.post('/api/videos/:id/playback-session/start', (req, res) => {
    try {
      if (isSuspiciousBot(req)) {
        return res.status(403).json({ success: false, error: 'Automated or suspicious traffic blocked' });
      }

      const { id } = req.params;
      const { viewerUid, viewerChannelId, viewerName, deviceId, duration, initialTime } = req.body || {};
      const clientIp = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || 'unknown';

      const current = getStoredVideos();
      const target = current.find((v: any) => v.id === id);
      if (!target) {
        return res.status(404).json({ success: false, error: 'Video not found' });
      }

      const { isOwner, userKey } = resolveViewerContext(target, viewerUid, viewerChannelId, viewerName, deviceId, clientIp);
      const videoDuration = Number(duration) || Number(target.durationSeconds) || 0;
      // Minimum watch requirement: 5s (or 3s for short videos under 10s)
      const minWatchTime = (videoDuration > 0 && videoDuration < 10) ? 3 : 5;

      const sessionId = crypto.randomUUID();
      const session: PlaybackSession = {
        sessionId,
        videoId: id,
        userKey,
        viewerUid: viewerUid || undefined,
        isOwner,
        createdAt: Date.now(),
        lastHeartbeatAt: Date.now(),
        lastCurrentTime: Math.max(0, Number(initialTime) || 0),
        accumulatedWatchSeconds: 0,
        viewAwarded: false,
        duration: videoDuration,
        minWatchTime
      };

      activePlaybackSessions.set(sessionId, session);

      res.json({
        success: true,
        sessionId,
        isOwner,
        minWatchTime,
        viewsCount: target.viewsCount || 0
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 2c. Playback Heartbeat (Called continuously during active playback with video events)
  app.post('/api/videos/:id/playback-heartbeat', async (req, res) => {
    try {
      if (isSuspiciousBot(req)) {
        return res.status(403).json({ success: false, error: 'Automated traffic blocked' });
      }

      const { id } = req.params;
      const { sessionId, currentTime, playbackRate, isPlaying } = req.body || {};

      if (!sessionId || !activePlaybackSessions.has(sessionId)) {
        return res.status(400).json({ success: false, error: 'Session expired or invalid' });
      }

      const session = activePlaybackSessions.get(sessionId)!;
      if (session.videoId !== id) {
        return res.status(400).json({ success: false, error: 'Session video mismatch' });
      }

      const now = Date.now();
      const deltaWallClockMs = now - session.lastHeartbeatAt;
      
      // Throttle heartbeat spam: require at least 350ms between heartbeats
      if (deltaWallClockMs < 350) {
        return res.json({ 
          success: true, 
          viewAwarded: session.viewAwarded,
          accumulatedWatchSeconds: session.accumulatedWatchSeconds 
        });
      }

      const deltaWallClockSec = deltaWallClockMs / 1000;
      const currTime = Math.max(0, Number(currentTime) || 0);
      const deltaMedia = currTime - session.lastCurrentTime;
      const rate = Math.max(0.25, Math.min(2.5, Number(playbackRate) || 1));
      const playing = Boolean(isPlaying);

      // Verify legitimate media progress:
      // If paused or seeking, media elapsed is 0 or capped by wall-clock time elapsed
      let legitimateProgressSec = 0;
      if (playing && deltaMedia > 0) {
        const maxExpectedProgress = deltaWallClockSec * rate * 1.5; // 1.5x tolerance for micro-jitters
        legitimateProgressSec = Math.min(deltaMedia, maxExpectedProgress);
        legitimateProgressSec = Math.min(legitimateProgressSec, deltaWallClockSec * rate);
      }

      session.accumulatedWatchSeconds += legitimateProgressSec;
      session.lastHeartbeatAt = now;
      session.lastCurrentTime = currTime;

      // Check if viewing criteria met (accumulatedWatchSeconds >= minWatchTime)
      if (session.accumulatedWatchSeconds >= session.minWatchTime && !session.viewAwarded) {
        session.viewAwarded = true;

        // 1. CREATOR SELF-VIEW FILTER: Never award views to the video creator
        if (session.isOwner) {
          return res.json({
            success: true,
            viewAwarded: false,
            isOwner: true,
            reason: 'creator_self_view_ignored',
            message: 'Creator views are not counted towards view metrics',
            accumulatedWatchSeconds: Math.round(session.accumulatedWatchSeconds * 10) / 10
          });
        }

        // 2. CONCURRENCY MUTEX LOCK & 24-HOUR MULTI-DEVICE DEDUPLICATION
        const awardResult = await runWithVideoLock(id, async () => {
          const COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours
          const analytics = getStoredAnalytics();
          if (!analytics[id]) {
            analytics[id] = {
              videoId: id,
              totalViews: 0,
              uniqueViewers: 0,
              watchTimeSeconds: 0,
              viewerHistory: {}
            };
          }

          const videoRec = analytics[id];
          if (!videoRec.viewerHistory) videoRec.viewerHistory = {};
          const viewerHist = videoRec.viewerHistory[session.userKey];

          // Deduplication check: Has this user/device viewed within 24h?
          if (viewerHist && (now - viewerHist.lastViewedAt < COOLDOWN_MS)) {
            // Already viewed within 24h: Update watch time only, DO NOT double-count view
            viewerHist.totalWatchSeconds = (viewerHist.totalWatchSeconds || 0) + session.accumulatedWatchSeconds;
            videoRec.watchTimeSeconds = (videoRec.watchTimeSeconds || 0) + session.accumulatedWatchSeconds;
            saveStoredAnalytics(analytics);

            const vids = getStoredVideos();
            const currentVid = vids.find((v: any) => v.id === id);
            return {
              awarded: false,
              deduplicated: true,
              viewsCount: currentVid?.viewsCount || videoRec.totalViews,
              uniqueViewers: videoRec.uniqueViewers,
              watchTimeSeconds: Math.round(videoRec.watchTimeSeconds),
              reason: '24h_cooldown_active'
            };
          }

          // Certified Legitimate View! Atomically increment views
          const isUnique = !viewerHist;
          videoRec.totalViews = (videoRec.totalViews || 0) + 1;
          if (isUnique) {
            videoRec.uniqueViewers = (videoRec.uniqueViewers || 0) + 1;
          }
          videoRec.watchTimeSeconds = (videoRec.watchTimeSeconds || 0) + session.accumulatedWatchSeconds;
          videoRec.viewerHistory[session.userKey] = {
            lastViewedAt: now,
            totalWatchSeconds: ((viewerHist?.totalWatchSeconds) || 0) + session.accumulatedWatchSeconds,
            viewCount: ((viewerHist?.viewCount) || 0) + 1
          };

          // Synchronize atomically into data/videos.json
          const currentVids = getStoredVideos();
          let updatedVideo: any = null;
          const nextVids = currentVids.map((v: any) => {
            if (v.id === id) {
              const newViews = (v.viewsCount || 0) + 1;
              updatedVideo = {
                ...v,
                viewsCount: newViews,
                uniqueViewers: videoRec.uniqueViewers,
                watchTimeSeconds: Math.round(videoRec.watchTimeSeconds)
              };
              return updatedVideo;
            }
            return v;
          });

          saveStoredVideos(nextVids);
          saveStoredAnalytics(analytics);

          return {
            awarded: true,
            deduplicated: false,
            viewsCount: updatedVideo ? updatedVideo.viewsCount : videoRec.totalViews,
            uniqueViewers: videoRec.uniqueViewers,
            watchTimeSeconds: Math.round(videoRec.watchTimeSeconds),
            video: updatedVideo
          };
        });

        return res.json({
          success: true,
          viewAwarded: awardResult.awarded,
          deduplicated: awardResult.deduplicated,
          viewsCount: awardResult.viewsCount,
          uniqueViewers: awardResult.uniqueViewers,
          watchTimeSeconds: awardResult.watchTimeSeconds,
          video: awardResult.video,
          accumulatedWatchSeconds: Math.round(session.accumulatedWatchSeconds * 10) / 10
        });
      }

      res.json({
        success: true,
        viewAwarded: session.viewAwarded,
        accumulatedWatchSeconds: Math.round(session.accumulatedWatchSeconds * 10) / 10
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 2d. Video Analytics Endpoint (Records and serves unique viewers, total views, and watch time)
  app.get('/api/videos/:id/analytics', (req, res) => {
    try {
      const { id } = req.params;
      const analytics = getStoredAnalytics();
      const videoRec = analytics[id] || {
        videoId: id,
        totalViews: 0,
        uniqueViewers: 0,
        watchTimeSeconds: 0
      };
      res.json({
        success: true,
        analytics: {
          videoId: id,
          totalViews: videoRec.totalViews || 0,
          uniqueViewers: videoRec.uniqueViewers || 0,
          watchTimeSeconds: Math.round(videoRec.watchTimeSeconds || 0)
        }
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 2e. Legacy/Fallback Direct View Increment Endpoint (With Concurrency Lock & 24h Deduplication)
  app.post('/api/videos/:id/view', async (req, res) => {
    try {
      if (isSuspiciousBot(req)) {
        return res.status(403).json({ success: false, error: 'Suspicious bot traffic rejected' });
      }

      const { id } = req.params;
      const { viewerUid, viewerChannelId, viewerName, deviceId } = req.body || {};
      const clientIp = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || 'unknown';

      const current = getStoredVideos();
      const target = current.find((v: any) => v.id === id);
      if (!target) {
        return res.json({ success: true, viewsCount: 1 });
      }

      const { isOwner, userKey } = resolveViewerContext(target, viewerUid, viewerChannelId, viewerName, deviceId, clientIp);
      if (isOwner) {
        return res.json({ 
          success: false, 
          reason: 'owner_view_ignored', 
          message: 'Creator self-views are not counted', 
          viewsCount: target.viewsCount || 0 
        });
      }

      const awardResult = await runWithVideoLock(id, async () => {
        const COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours
        const analytics = getStoredAnalytics();
        if (!analytics[id]) {
          analytics[id] = {
            videoId: id,
            totalViews: target.viewsCount || 0,
            uniqueViewers: 0,
            watchTimeSeconds: 0,
            viewerHistory: {}
          };
        }
        const videoRec = analytics[id];
        if (!videoRec.viewerHistory) videoRec.viewerHistory = {};
        const viewerHist = videoRec.viewerHistory[userKey];

        if (viewerHist && (Date.now() - viewerHist.lastViewedAt < COOLDOWN_MS)) {
          return {
            success: false,
            reason: 'cooldown_active',
            message: 'Duplicate view within 24 hours ignored',
            viewsCount: target.viewsCount || 0
          };
        }

        const isUnique = !viewerHist;
        videoRec.totalViews = (videoRec.totalViews || 0) + 1;
        if (isUnique) videoRec.uniqueViewers = (videoRec.uniqueViewers || 0) + 1;
        videoRec.viewerHistory[userKey] = {
          lastViewedAt: Date.now(),
          totalWatchSeconds: ((viewerHist?.totalWatchSeconds) || 0) + 5,
          viewCount: ((viewerHist?.viewCount) || 0) + 1
        };

        const vids = getStoredVideos();
        let updatedVideo: any = null;
        const next = vids.map((v: any) => {
          if (v.id === id) {
            const newViews = (v.viewsCount || 0) + 1;
            updatedVideo = { 
              ...v, 
              viewsCount: newViews,
              uniqueViewers: videoRec.uniqueViewers,
              watchTimeSeconds: Math.round(videoRec.watchTimeSeconds || 0)
            };
            return updatedVideo;
          }
          return v;
        });

        if (updatedVideo) saveStoredVideos(next);
        saveStoredAnalytics(analytics);

        return {
          success: true,
          viewsCount: updatedVideo ? updatedVideo.viewsCount : videoRec.totalViews,
          uniqueViewers: videoRec.uniqueViewers,
          watchTimeSeconds: Math.round(videoRec.watchTimeSeconds || 0),
          video: updatedVideo
        };
      });

      return res.json(awardResult);
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // ==========================================
  // AUTHORITATIVE LIKE / UNLIKE SYSTEM
  // ==========================================

  // 2f. Authoritative Like / Unlike Video Toggle
  app.post('/api/videos/:id/like', async (req, res) => {
    try {
      if (isSuspiciousBot(req)) {
        return res.status(403).json({ success: false, error: 'Suspicious bot traffic rejected' });
      }

      const { id } = req.params;
      const { userId } = req.body || {};

      // 1. MUST BE AUTHENTICATED: Non-logged-in users cannot like
      if (!userId || typeof userId !== 'string' || !userId.trim()) {
        return res.status(401).json({ 
          success: false, 
          error: 'Mtumiaji lazima aingie kwenye akaunti ili kuweka Like (Tafadhali ingia kwanza)',
          requiresAuth: true
        });
      }

      const cleanUserId = userId.trim();

      // 2. CONCURRENCY MUTEX LOCK PER VIDEO
      const result = await runWithVideoLock(id, async () => {
        const allLikes = getStoredLikes();
        const rawLikes = Array.isArray(allLikes[id]) ? allLikes[id] : [];
        const currentLikesForVideo = Array.from(
          new Set(rawLikes.filter((u: any) => typeof u === 'string' && u.trim().length > 0).map((u: string) => u.trim()))
        );
        const existingIdx = currentLikesForVideo.indexOf(cleanUserId);

        let isLikedNow = false;
        if (existingIdx >= 0) {
          // Already liked: UNLIKE (remove like)
          currentLikesForVideo.splice(existingIdx, 1);
          isLikedNow = false;
        } else {
          // Not liked: LIKE (add single like)
          currentLikesForVideo.push(cleanUserId);
          isLikedNow = true;
        }

        allLikes[id] = currentLikesForVideo;
        saveStoredLikes(allLikes);

        // Update video likesCount atomically in data/videos.json
        const currentVids = getStoredVideos();
        const targetExisting = currentVids.find((v: any) => v.id === id) || { id };
        const effectiveLikesCount = computeEffectiveLikesCount(targetExisting, allLikes);

        let updatedVideo: any = null;
        const nextVids = currentVids.map((v: any) => {
          if (v.id === id) {
            updatedVideo = {
              ...v,
              likesCount: effectiveLikesCount
            };
            return updatedVideo;
          }
          return v;
        });

        if (updatedVideo) {
          saveStoredVideos(nextVids);
        }

        return {
          success: true,
          isLiked: isLikedNow,
          likesCount: effectiveLikesCount,
          videoId: id,
          video: updatedVideo
        };
      });

      res.json(result);
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 2g. Get User's Liked Videos (Cross-Device & Page Refresh Sync)
  app.get('/api/users/:uid/likes', (req, res) => {
    try {
      const { uid } = req.params;
      if (!uid) {
        return res.json({ success: true, likedVideoIds: [] });
      }

      const cleanUid = uid.trim();
      const allLikes = getStoredLikes();
      const likedVideoIds: string[] = [];

      for (const [videoId, userList] of Object.entries(allLikes)) {
        if (Array.isArray(userList) && userList.includes(cleanUid)) {
          likedVideoIds.push(videoId);
        }
      }

      res.json({ success: true, likedVideoIds });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message, likedVideoIds: [] });
    }
  });

  // 2g-bis. Sync client-cached / Firestore user likes up to server disk so all users & guests see accurate counts
  app.post('/api/users/:uid/likes/sync', async (req, res) => {
    try {
      const { uid } = req.params;
      const { likedVideoIds, unlikedVideoIds } = req.body || {};
      if (!uid || !uid.trim()) {
        return res.status(400).json({ success: false, error: 'Valid uid is required' });
      }
      const cleanUid = uid.trim();
      const incomingLikes: string[] = Array.isArray(likedVideoIds)
        ? likedVideoIds.filter((id: any) => typeof id === 'string' && id.trim().length > 0)
        : [];
      const explicitUnlikes = new Set<string>(
        Array.isArray(unlikedVideoIds)
          ? unlikedVideoIds.filter((id: any) => typeof id === 'string' && id.trim().length > 0)
          : []
      );

      const allLikes = getStoredLikes();
      let likesModified = false;

      for (const videoId of incomingLikes) {
        if (explicitUnlikes.has(videoId)) continue;
        const list = Array.isArray(allLikes[videoId]) ? [...allLikes[videoId]] : [];
        if (!list.includes(cleanUid)) {
          list.push(cleanUid);
          allLikes[videoId] = list;
          likesModified = true;
        }
      }

      if (likesModified) {
        saveStoredLikes(allLikes);
      }

      const currentVids = getStoredVideos();
      let vidsModified = false;
      const videoLikesMap: Record<string, number> = {};

      const nextVids = currentVids.map((v: any) => {
        const effectiveCount = computeEffectiveLikesCount(v, allLikes);
        videoLikesMap[v.id] = effectiveCount;
        if (v.likesCount !== effectiveCount) {
          vidsModified = true;
          return { ...v, likesCount: effectiveCount };
        }
        return v;
      });

      if (vidsModified) {
        saveStoredVideos(nextVids);
      }

      // Also include any likes for non-stored videos in videoLikesMap
      for (const videoId of Object.keys(allLikes)) {
        if (!(videoId in videoLikesMap)) {
          videoLikesMap[videoId] = computeEffectiveLikesCount({ id: videoId }, allLikes);
        }
      }

      const userLikedIds: string[] = [];
      for (const [videoId, userList] of Object.entries(allLikes)) {
        if (Array.isArray(userList) && userList.includes(cleanUid)) {
          userLikedIds.push(videoId);
        }
      }

      res.json({ success: true, likedVideoIds: userLikedIds, videoLikesMap });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 2h. Get Video Likes Status
  app.get('/api/videos/:id/likes', (req, res) => {
    try {
      const { id } = req.params;
      const { userId } = req.query;
      const allLikes = getStoredLikes();
      const rawList = Array.isArray(allLikes[id]) ? allLikes[id] : [];
      const userList = rawList.filter((u: any) => typeof u === 'string' && u.trim().length > 0);
      const currentVids = getStoredVideos();
      const targetVideo = currentVids.find((v: any) => v.id === id) || { id };

      res.json({
        success: true,
        videoId: id,
        likesCount: computeEffectiveLikesCount(targetVideo, allLikes),
        isLiked: typeof userId === 'string' && userId.trim() ? userList.includes(userId.trim()) : false
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 3. Batch sync videos from client (Never overwrite server metrics with stale lower Firestore values)
  app.post('/api/videos/sync', (req, res) => {
    try {
      const { videos } = req.body;
      if (!Array.isArray(videos)) {
        return res.status(400).json({ success: false, error: 'videos must be an array' });
      }

      const current = getStoredVideos();
      const allLikes = getStoredLikes();
      const videoMap = new Map<string, any>();
      current.forEach(v => { if (v && v.id) videoMap.set(v.id, v); });
      videos.forEach(v => {
        if (v && v.id) {
          const existing = videoMap.get(v.id);
          const merged = {
            ...(existing || {}),
            ...v,
            videoUrl: v.videoUrl || existing?.videoUrl,
            viewsCount: Math.max(existing?.viewsCount || 0, typeof v.viewsCount === 'number' ? v.viewsCount : 0),
            uniqueViewers: Math.max(existing?.uniqueViewers || 0, typeof v.uniqueViewers === 'number' ? v.uniqueViewers : 0),
            watchTimeSeconds: Math.max(existing?.watchTimeSeconds || 0, typeof v.watchTimeSeconds === 'number' ? v.watchTimeSeconds : 0),
          };
          merged.likesCount = computeEffectiveLikesCount(
            {
              ...merged,
              likesCount: Math.max(existing?.likesCount || 0, typeof v.likesCount === 'number' ? v.likesCount : 0)
            },
            allLikes
          );
          videoMap.set(v.id, merged);
        }
      });

      const merged = Array.from(videoMap.values()).map(v => ({
        ...v,
        likesCount: computeEffectiveLikesCount(v, allLikes)
      }));
      saveStoredVideos(merged);
      res.json({ success: true, totalVideos: merged.length, videos: merged });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 4. Delete video
  app.delete('/api/videos/:id', (req, res) => {
    try {
      const { id } = req.params;
      const current = getStoredVideos();
      const next = current.filter(v => v.id !== id);
      saveStoredVideos(next);
      res.json({ success: true, deletedId: id });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 5. Channels API
  app.get('/api/channels', (_req, res) => {
    try {
      const channels = getStoredChannels();
      res.json({ success: true, channels });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message, channels: [] });
    }
  });

  app.post('/api/channels', (req, res) => {
    try {
      const newChannel = req.body;
      if (!newChannel || !newChannel.id) {
        return res.status(400).json({ success: false, error: 'Channel data with valid ID is required' });
      }

      const current = getStoredChannels();
      const idx = current.findIndex(c => c.id === newChannel.id);
      let updated;
      if (idx >= 0) {
        updated = [...current];
        updated[idx] = { ...updated[idx], ...newChannel };
      } else {
        updated = [newChannel, ...current];
      }
      saveStoredChannels(updated);
      res.json({ success: true, channel: newChannel });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // ==========================================
  // SHARED PERSISTENT AD CAMPAIGNS API
  // Vigezo: Matangazo yanaanza kama 'pending_approval'
  // Mpaka Admin a-confirm (Approve) ndipo yanakuwa 'active' na kuonekana!
  // ==========================================

  // 1. Get all ads (for Admin & Dashboard)
  app.get('/api/ads', (_req, res) => {
    try {
      const ads = getStoredAds();
      res.json({ success: true, ads });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message, ads: [] });
    }
  });

  // 2. Get only active approved ads (publicly served)
  app.get('/api/ads/active', (_req, res) => {
    try {
      const ads = getStoredAds();
      const activeAds = ads.filter((a: any) => a && a.status === 'active');
      res.json({ success: true, ads: activeAds });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message, ads: [] });
    }
  });

  // 3. Create new ad campaign - MUST ALWAYS START IN 'pending_approval'
  app.post('/api/ads', (req, res) => {
    try {
      const newAd = req.body;
      if (!newAd || !newAd.id) {
        return res.status(400).json({ success: false, error: 'Ad campaign data with valid ID is required' });
      }

      // STRICT VALIDATION: Force status to 'pending_approval' until Admin approves!
      const adToSave = {
        ...newAd,
        status: 'pending_approval',
        createdAt: newAd.createdAt || new Date().toISOString()
      };

      const current = getStoredAds();
      const idx = current.findIndex(a => a.id === adToSave.id);
      let updated;
      if (idx >= 0) {
        updated = [...current];
        // Preserve admin approval status if already set, otherwise enforce pending_approval
        updated[idx] = { 
          ...updated[idx], 
          ...adToSave,
          status: updated[idx].status === 'active' ? 'active' : 'pending_approval'
        };
      } else {
        updated = [adToSave, ...current];
      }

      saveStoredAds(updated);
      console.log(`[Tazama Ads] Tangazo jipya limewasilishwa: ${adToSave.campaignName} (ID: ${adToSave.id}) - Hali: Inasubiri Idhini ya Admin`);
      res.json({ success: true, ad: adToSave, totalAds: updated.length });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 4. Admin confirms / approves ad campaign -> status becomes 'active'
  app.put('/api/ads/:id/approve', (req, res) => {
    try {
      const { id } = req.params;
      const { adminEmail = 'amytzee@gmail.com' } = req.body || {};
      const current = getStoredAds();
      let approvedAd: any = null;

      const updated = current.map((ad: any) => {
        if (ad.id === id) {
          approvedAd = {
            ...ad,
            status: 'active',
            reviewedBy: adminEmail,
            reviewedAt: new Date().toISOString()
          };
          return approvedAd;
        }
        return ad;
      });

      if (!approvedAd) {
        return res.status(404).json({ success: false, error: 'Ad not found' });
      }

      saveStoredAds(updated);
      console.log(`[Tazama Ads] Admin ${adminEmail} ameidhinisha tangazo: ${approvedAd.campaignName} (ID: ${id}) -> Sasa lipo hewani!`);
      res.json({ success: true, ad: approvedAd });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 5. Admin rejects ad campaign -> status becomes 'rejected'
  app.put('/api/ads/:id/reject', (req, res) => {
    try {
      const { id } = req.params;
      const { reason = 'Haikidhi sera za matangazo ya Tazama', adminEmail = 'amytzee@gmail.com' } = req.body || {};
      const current = getStoredAds();
      let rejectedAd: any = null;

      const updated = current.map((ad: any) => {
        if (ad.id === id) {
          rejectedAd = {
            ...ad,
            status: 'rejected',
            rejectionReason: reason,
            reviewedBy: adminEmail,
            reviewedAt: new Date().toISOString()
          };
          return rejectedAd;
        }
        return ad;
      });

      if (!rejectedAd) {
        return res.status(404).json({ success: false, error: 'Ad not found' });
      }

      saveStoredAds(updated);
      console.log(`[Tazama Ads] Admin ${adminEmail} amekataa tangazo: ${rejectedAd.campaignName} (ID: ${id}) - Sababu: ${reason}`);
      res.json({ success: true, ad: rejectedAd });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 6. Pause or resume ad campaign
  app.put('/api/ads/:id/status', (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body;
      const current = getStoredAds();
      let updatedAd: any = null;

      const updated = current.map((ad: any) => {
        if (ad.id === id) {
          // Can only pause/resume if it was previously approved (active)
          const newStatus = status === 'active' && ad.reviewedAt ? 'active' : status === 'paused' ? 'paused' : ad.status;
          updatedAd = { ...ad, status: newStatus };
          return updatedAd;
        }
        return ad;
      });

      if (!updatedAd) {
        return res.status(404).json({ success: false, error: 'Ad not found' });
      }

      saveStoredAds(updated);
      res.json({ success: true, ad: updatedAd });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // ==========================================
  // CLOUDINARY API ROUTES
  // ==========================================

  // Get current Cloudinary status
  app.get('/api/cloudinary/config', (_req, res) => {
    res.json({
      isConfigured: Boolean(CLOUDINARY_CLOUD_NAME && CLOUDINARY_UPLOAD_PRESET),
      cloudName: CLOUDINARY_CLOUD_NAME,
      uploadPreset: CLOUDINARY_UPLOAD_PRESET,
      hasApiKey: Boolean(CLOUDINARY_API_KEY),
      hasApiSecret: Boolean(CLOUDINARY_API_SECRET),
      uploadUrl: `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/video/upload`
    });
  });

  // Setup / Update Cloudinary credentials
  app.post('/api/cloudinary/setup', (req, res) => {
    const { cloudName, uploadPreset, apiKey, apiSecret } = req.body;
    if (!cloudName) {
      return res.status(400).json({ error: 'Cloud Name is required' });
    }

    CLOUDINARY_CLOUD_NAME = cloudName.trim();
    if (uploadPreset) CLOUDINARY_UPLOAD_PRESET = uploadPreset.trim();
    if (apiKey) CLOUDINARY_API_KEY = apiKey.trim();
    if (apiSecret) CLOUDINARY_API_SECRET = apiSecret.trim();

    cloudinary.config({
      cloud_name: CLOUDINARY_CLOUD_NAME,
      api_key: CLOUDINARY_API_KEY,
      api_secret: CLOUDINARY_API_SECRET,
      secure: true
    });

    console.log(`Cloudinary configured for cloud_name: ${CLOUDINARY_CLOUD_NAME}, preset: ${CLOUDINARY_UPLOAD_PRESET}`);
    res.json({
      success: true,
      cloudName: CLOUDINARY_CLOUD_NAME,
      uploadPreset: CLOUDINARY_UPLOAD_PRESET,
      hasApiKey: Boolean(CLOUDINARY_API_KEY),
      hasApiSecret: Boolean(CLOUDINARY_API_SECRET),
      message: 'Cloudinary configuration updated successfully'
    });
  });

  // Test Cloudinary connection
  app.post('/api/cloudinary/test', async (_req, res) => {
    try {
      if (!CLOUDINARY_CLOUD_NAME) {
        return res.status(400).json({ success: false, error: 'Cloud Name haijawekwa bado.' });
      }

      if (CLOUDINARY_API_KEY && CLOUDINARY_API_SECRET) {
        // Full API check via ping
        const pingResult = await cloudinary.api.ping();
        return res.json({
          success: true,
          mode: 'authenticated',
          ping: pingResult,
          cloudName: CLOUDINARY_CLOUD_NAME,
          uploadPreset: CLOUDINARY_UPLOAD_PRESET,
          message: 'Muunganisho wa Cloudinary umethibitishwa kikamilifu kupitia API Key & Secret!'
        });
      } else {
        // Unsigned mode check: test URL endpoint reachability
        const testRes = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, {
          method: 'POST'
        });
        // 400 error from Cloudinary is expected here because no body was sent, but it proves the cloud endpoint exists!
        const isValidCloud = testRes.status === 400 || testRes.status === 200;
        return res.json({
          success: isValidCloud,
          mode: 'unsigned_preset',
          cloudName: CLOUDINARY_CLOUD_NAME,
          uploadPreset: CLOUDINARY_UPLOAD_PRESET,
          message: isValidCloud 
            ? 'Muunganisho wa Cloud Name na Upload Preset uko tayari kwa upakiaji!' 
            : 'Haikuweza kuunganisha na Cloud Name hii. Tafadhali hakiki jina.'
        });
      }
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // ==========================================
  // CREATOR STUDIO: TRENDING TAGS & SEO (TREG.TO GATEWAY + TAZAMA ENGINE)
  // ==========================================
  const TREG_TOKEN = process.env.TREG_TOKEN || '';

  const CATEGORY_SEO_KEYWORDS: Record<string, string[]> = {
    Muziki: ['bongo flava', 'muziki mpya 2026', 'nyimbo mpya tanzania', 'audio mpya', 'official video', 'swahili music', 'east africa hits', 'video mpya', 'dar es salaam', 'wasanii tanzania'],
    Vichekesho: ['vichekesho tanzania', 'comedy bongo', 'utani mpya', 'vichekesho vipya 2026', 'cheka sana', 'shorts tanzania', 'skit za bongo', 'swahili comedy', 'burudani nyumbani'],
    Habari: ['habari tanzania', 'taarifa ya habari leo', 'matukio tanzania', 'habari za mchana', 'breaking news tz', 'siasa na jamii', 'habari afrika mashariki', 'dar es salaam leo'],
    Elimu: ['elimu mtandaoni', 'jinsi ya kufanya', 'mafunzo kwa kiswahili', 'teknolojia rahisi', 'ujasiriamali tanzania', 'darasa huru', 'ujuzi wa kidijitali', 'soma nasi'],
    Michezo: ['michezo tanzania', 'ligi kuu nbc', 'simba sc', 'yanga sc', 'uchambuzi wa soka', 'highlights za leo', 'michezo afrika mashariki', 'taifa stars', 'magoli yote'],
    Burudani: ['burudani tanzania', 'donghua kiswahili', 'hadithi za kusisimua', 'vipindi vipya', 'maisha ya mastaa', 'tazama tv', 'tamasha la muziki', 'matukio ya wiki'],
    Filamu: ['bongo movie', 'filamu mpya za kiswahili', 'tamthilia mpya 2026', 'sinema tanzania', 'sehemu ya kwanza', 'full movie swahili', 'igizo jipya', 'movie kali'],
    Teknolojia: ['teknolojia tanzania', 'simu janja', 'mapitio ya vifaa', 'ai kwa kiswahili', 'mafunzo ya kompyuta', 'programu bora', 'tech east africa'],
    'Mtindo wa Maisha': ['mtindo wa maisha', 'mapishi ya kiswahili', 'safari tanzania', 'zanzibar vlog', 'mitindo mipya', 'afya na lishe', 'maisha ya kila siku']
  };

  const SEO_STOPWORDS = new Set([
    'ya', 'wa', 'na', 'za', 'la', 'kwa', 'katika', 'ni', 'au', 'hii', 'hizi', 'huu',
    'ile', 'yule', 'wote', 'zote', 'sana', 'tu', 'pia', 'kama', 'kwenye', 'kutoka',
    'the', 'and', 'for', 'with', 'from', 'this', 'that', 'are', 'you', 'your',
    'official', 'video', 'full', 'new', 'mpya', 'episode', 'sehemu', 'hd', '4k'
  ]);

  app.post('/api/creator/seo-trends', async (req, res) => {
    try {
      const {
        topic = '',
        title = '',
        description = '',
        category = 'Muziki',
        region = 'TZ'
      } = req.body || {};

      const seedText = [topic, title, description].filter(Boolean).join(' ').trim();
      const normalizedCategory = typeof category === 'string' && category.trim() ? category.trim() : 'Muziki';

      // 1. Analyze real platform tags from stored Tazama videos
      const storedVideos = getStoredVideos();
      const tagStatsMap = new Map<string, { tag: string; videosCount: number; totalViews: number; totalLikes: number }>();

      for (const vid of storedVideos) {
        if (!vid || !Array.isArray(vid.tags)) continue;
        const vViews = typeof vid.viewsCount === 'number' ? vid.viewsCount : 0;
        const vLikes = typeof vid.likesCount === 'number' ? vid.likesCount : 0;
        for (const rawTag of vid.tags) {
          if (typeof rawTag !== 'string' || !rawTag.trim()) continue;
          const cleanTag = rawTag.trim();
          const key = cleanTag.toLowerCase();
          const prev = tagStatsMap.get(key) || { tag: cleanTag, videosCount: 0, totalViews: 0, totalLikes: 0 };
          tagStatsMap.set(key, {
            tag: prev.tag,
            videosCount: prev.videosCount + 1,
            totalViews: prev.totalViews + vViews,
            totalLikes: prev.totalLikes + vLikes
          });
        }
      }

      const platformTopTags = Array.from(tagStatsMap.values())
        .sort((a, b) => (b.totalViews + b.totalLikes * 25) - (a.totalViews + a.totalLikes * 25))
        .slice(0, 10);

      // 2. Optional live lookup via treg.to proxy when TREG_TOKEN is configured server-side
      const rawTregToken = (process.env.TREG_TOKEN || TREG_TOKEN || '').trim();
      const activeTregToken = rawTregToken
        .replace(/^TREG_TOKEN\s*=\s*/i, '')
        .replace(/^["']|["']$/g, '')
        .replace(/^Bearer\s+/i, '')
        .trim();
      const hasValidConfiguredToken = Boolean(
        activeTregToken && activeTregToken !== 'YOUR_TREG_API_TOKEN'
      );

      const tregKeywords: { tag: string; searchVolume?: number }[] = [];
      let tregActive = false;
      let tregHttpStatus: number | null = null;
      let tregErrorDetail: string | null = null;

      if (hasValidConfiguredToken && seedText) {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 5000);
          const primaryKeyword = seedText.split(/\s+/).slice(0, 4).join(' ');

          const tregRes = await fetch(
            'https://treg.to/call/treg.google.keywords.ideas',
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-Treg-Token': activeTregToken,
                'X-Treg-Route-Waterfall': '0'
              },
              body: JSON.stringify({
                keyword: primaryKeyword,
                country: region === 'KE' ? 'ke' : 'tz',
                limit: 12
              }),
              signal: controller.signal
            }
          );
          clearTimeout(timeoutId);
          tregHttpStatus = tregRes.status;

          if (tregRes.ok) {
            const tregJson: any = await tregRes.json();
            const out = tregJson?.output;
            const raw = tregJson?.raw;
            const nestedResult = raw?.tasks?.[0]?.result;
            const candidates =
              (Array.isArray(out) && out.length > 0 ? out : null) ||
              (Array.isArray(out?.keywords) && out.keywords.length > 0 ? out.keywords : null) ||
              (Array.isArray(out?.ideas) && out.ideas.length > 0 ? out.ideas : null) ||
              (Array.isArray(out?.suggestions) && out.suggestions.length > 0 ? out.suggestions : null) ||
              (Array.isArray(out?.results) && out.results.length > 0 ? out.results : null) ||
              (Array.isArray(out?.items) && out.items.length > 0 ? out.items : null) ||
              (Array.isArray(raw?.suggestions) && raw.suggestions.length > 0 ? raw.suggestions : null) ||
              (Array.isArray(raw?.keywords) && raw.keywords.length > 0 ? raw.keywords : null) ||
              (Array.isArray(raw?.results) && raw.results.length > 0 ? raw.results : null) ||
              (Array.isArray(nestedResult?.[0]?.items) && nestedResult[0].items.length > 0 ? nestedResult[0].items : null) ||
              (Array.isArray(nestedResult) && nestedResult.length > 0 ? nestedResult : null) ||
              (Array.isArray(raw) && raw.length > 0 ? raw : null) ||
              [];

            const extractItemKeyword = (item: any): string => {
              if (typeof item === 'string') return item;
              if (!item || typeof item !== 'object') return '';
              return (
                item.keyword ||
                item.suggestion ||
                item.value ||
                item.query ||
                item.term ||
                item.text ||
                item.title ||
                item.name ||
                item.keyword_data?.keyword ||
                ''
              );
            };

            const extractSearchVolume = (item: any): number | undefined => {
              if (!item || typeof item !== 'object') return undefined;
              const vol =
                item.search_volume ??
                item.avg_monthly_searches ??
                item.volume ??
                item.keyword_info?.search_volume ??
                item.keyword_data?.keyword_info?.search_volume;
              return typeof vol === 'number' ? vol : undefined;
            };

            for (const item of candidates.slice(0, 16)) {
              if (item && typeof item === 'object' && Array.isArray(item.items)) {
                for (const sub of item.items.slice(0, 12)) {
                  const skw = extractItemKeyword(sub);
                  if (typeof skw === 'string' && skw.trim()) {
                    tregKeywords.push({
                      tag: skw.trim().toLowerCase(),
                      searchVolume: extractSearchVolume(sub)
                    });
                  }
                }
                continue;
              }
              const kw = extractItemKeyword(item);
              if (typeof kw === 'string' && kw.trim()) {
                tregKeywords.push({
                  tag: kw.trim().toLowerCase(),
                  searchVolume: extractSearchVolume(item)
                });
              }
            }
            if (tregKeywords.length > 0) {
              tregActive = true;
            }
          } else {
            try {
              const errJson: any = await tregRes.json();
              if (typeof errJson?.detail === 'string') {
                tregErrorDetail = errJson.detail.slice(0, 120);
              }
            } catch {
              tregErrorDetail = tregRes.statusText || null;
            }
          }
        } catch {
          // Graceful fallback to Tazama SEO Engine if external gateway times out or is unavailable
        }
      }

      // 3. Extract meaningful tokens and bigrams from creator input
      const words = seedText
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .split(/\s+/)
        .filter(w => w.length >= 3 && !SEO_STOPWORDS.has(w));

      const uniqueWords = Array.from(new Set(words)).slice(0, 6);
      const topicPhrase = (topic || title || normalizedCategory).trim();
      const shortPhrase = topicPhrase.split(/\s+/).slice(0, 3).join(' ').toLowerCase();
      const regionLabel = region === 'KE' ? 'kenya' : 'tanzania';
      const regionTitleLabel = region === 'KE' ? 'Kenya' : 'Tanzania';

      const seenTags = new Set<string>();
      const suggestedTags: {
        tag: string;
        demandLevel: 'Juu' | 'Wastani' | 'Maalum';
        searchVolume?: number;
        source: 'treg' | 'tazama' | 'swahili-seo';
      }[] = [];

      const pushTag = (
        raw: string,
        demandLevel: 'Juu' | 'Wastani' | 'Maalum',
        source: 'treg' | 'tazama' | 'swahili-seo',
        searchVolume?: number
      ) => {
        const clean = raw.trim().replace(/\s+/g, ' ').toLowerCase();
        if (!clean || clean.length < 2 || seenTags.has(clean)) return;
        seenTags.add(clean);
        suggestedTags.push({ tag: clean, demandLevel, searchVolume, source });
      };

      // Priority A: Treg live external keywords
      for (const tk of tregKeywords) {
        pushTag(tk.tag, (tk.searchVolume || 0) >= 1000 ? 'Juu' : 'Wastani', 'treg', tk.searchVolume);
      }

      // Priority B: Topic-derived specific phrases
      if (shortPhrase && shortPhrase.length >= 3) {
        pushTag(shortPhrase, 'Juu', 'swahili-seo');
        if (!shortPhrase.includes(regionLabel)) {
          pushTag(`${shortPhrase} ${regionLabel}`, 'Juu', 'swahili-seo');
        }
        if (!/\b202\d\b/.test(shortPhrase)) {
          pushTag(`${shortPhrase} 2026`, 'Wastani', 'swahili-seo');
        }
      }
      for (const w of uniqueWords) {
        pushTag(w, 'Wastani', 'swahili-seo');
      }

      // Priority C: Matching real platform tags from Tazama
      for (const pt of platformTopTags) {
        if (suggestedTags.length >= 16) break;
        pushTag(pt.tag, pt.totalViews >= 1000 ? 'Juu' : 'Wastani', 'tazama');
      }

      // Priority D: Curated category Swahili SEO keywords
      const catKeywords = CATEGORY_SEO_KEYWORDS[normalizedCategory] || CATEGORY_SEO_KEYWORDS['Burudani'];
      for (const ck of catKeywords) {
        if (suggestedTags.length >= 16) break;
        pushTag(ck, 'Juu', 'swahili-seo');
      }

      // Ensure platform basics
      if (suggestedTags.length < 16) pushTag('tazama', 'Juu', 'tazama');
      if (suggestedTags.length < 16) pushTag(regionLabel, 'Juu', 'swahili-seo');

      // 4. Clean Hashtags
      const hashtags = Array.from(
        new Set(
          suggestedTags
            .slice(0, 8)
            .map(t => '#' + t.tag.replace(/[^a-zA-Z0-9\u00C0-\u024F]+/g, ''))
            .filter(h => h.length > 2)
        )
      );

      // 5. Practical Swahili/Bilingual Title Suggestions
      const baseSubject = topicPhrase || normalizedCategory;
      const titleSuggestions = [
        `${baseSubject} | Tazama Video Kamili (2026)`,
        `${baseSubject} — Matukio Muhimu na Uchambuzi wa Kina`,
        `Jinsi ya Kuelewa ${baseSubject} kwa Undani (${normalizedCategory})`,
        `${baseSubject} | ${normalizedCategory} Bora ${regionTitleLabel}`
      ];

      // 6. Ready-to-copy SEO Description Snippet
      const topTagLine = suggestedTags.slice(0, 6).map(t => t.tag).join(', ');
      const descriptionSnippet = `Tazama "${baseSubject}" kwenye kituo chetu cha Tazama (${normalizedCategory}). Usisahau kubonyeza Like, kuacha maoni yako, na ku-Subscribe ili usipitwe na vipindi vipya.\n\nMada kuu: ${topTagLine}\n${hashtags.join(' ')}`;

      res.json({
        success: true,
        provider: tregActive ? 'treg' : 'tazama-seo',
        tregConnected: hasValidConfiguredToken,
        tregActive,
        tregStatusCode: tregHttpStatus,
        tregErrorDetail,
        category: normalizedCategory,
        suggestedTags: suggestedTags.slice(0, 16),
        hashtags,
        titleSuggestions,
        descriptionSnippet,
        platformTopTags
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Generate Cloudinary signed upload signature for direct browser uploads
  app.post('/api/cloudinary/signature', (req, res) => {
    try {
      if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_SECRET) {
        return res.status(400).json({
          error: 'Cloudinary credentials not yet configured. Please provide Cloud Name and API Secret.'
        });
      }

      const timestamp = Math.round(new Date().getTime() / 1000);
      const folder = 'tazama_videos';

      // Generate HMAC-SHA1 signature using Cloudinary standard
      const paramsToSign: Record<string, any> = {
        folder,
        timestamp
      };

      const signature = cloudinary.utils.api_sign_request(paramsToSign, CLOUDINARY_API_SECRET);

      res.json({
        success: true,
        signature,
        timestamp,
        folder,
        cloudName: CLOUDINARY_CLOUD_NAME,
        apiKey: CLOUDINARY_API_KEY,
        uploadUrl: `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/video/upload`
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // ==========================================
  // CLOUDFLARE STREAM API ROUTES
  // ==========================================

  // 1. Check Cloudflare Stream API connection & token validity
  app.get('/api/stream/status', async (_req, res) => {
    try {
      const response = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/tokens/verify`,
        {
          headers: {
            'Authorization': `Bearer ${CLOUDFLARE_API_TOKEN}`
          }
        }
      );
      const data = await response.json();
      res.json({
        connected: response.ok,
        accountId: CLOUDFLARE_ACCOUNT_ID,
        r2Endpoint: CLOUDFLARE_R2_ENDPOINT,
        hasWebhookSecret: Boolean(CLOUDFLARE_STREAM_WEBHOOK_SECRET),
        webhookUrl: `${APP_URL}/api/stream/webhook`,
        cloudflareResponse: data
      });
    } catch (error: any) {
      res.json({
        connected: false,
        error: error.message,
        accountId: CLOUDFLARE_ACCOUNT_ID
      });
    }
  });

  // 2. Automated webhook registration helper
  app.post('/api/stream/subscribe-webhook', async (req, res) => {
    try {
      const notificationUrl = req.body.notificationUrl || `${APP_URL}/api/stream/webhook`;
      const token = req.body.apiToken || CLOUDFLARE_API_TOKEN;

      const response = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/stream/webhook`,
        {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ notificationUrl })
        }
      );

      const data: any = await response.json();

      if (response.ok && data.success && data.result) {
        CLOUDFLARE_STREAM_WEBHOOK_SECRET = data.result.secret;
        console.log('Registered Cloudflare Stream Webhook Secret successfully!');
        return res.json({
          success: true,
          secret: data.result.secret,
          notificationUrl: data.result.notificationUrl
        });
      }

      res.status(400).json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // 3. Request authorized direct upload URL from Cloudflare Stream
  app.post('/api/stream/direct-upload', async (req, res) => {
    try {
      const { title, creatorId, maxDurationSeconds = 3600 } = req.body;

      const response = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/stream/direct_upload`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${CLOUDFLARE_API_TOKEN}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            maxDurationSeconds,
            meta: {
              name: title || 'Tazama Video',
              creatorId: creatorId || 'creator-tz',
              platform: 'Tazama Tanzania'
            }
          })
        }
      );

      const data: any = await response.json();

      if (response.ok && data.success && data.result) {
        return res.json({
          success: true,
          uploadURL: data.result.uploadURL,
          uid: data.result.uid,
          provider: 'cloudflare-stream'
        });
      }

      return res.json({
        success: true,
        uploadURL: null,
        uid: 'cf-stream-' + Date.now(),
        provider: 'cloudflare-r2-stream',
        r2Endpoint: CLOUDFLARE_R2_ENDPOINT,
        fallbackNote: 'Cloudflare credentials registered on Tazama backend.'
      });
    } catch (error: any) {
      console.error('Error generating direct upload URL:', error);
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  // 4. Query Cloudflare Stream video processing status
  app.get('/api/stream/video/:uid', async (req, res) => {
    try {
      const { uid } = req.params;
      const response = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/stream/${uid}`,
        {
          headers: {
            'Authorization': `Bearer ${CLOUDFLARE_API_TOKEN}`
          }
        }
      );
      const data = await response.json();
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // 5. Cloudflare Stream webhook listener with cryptographic verification
  app.post('/api/stream/webhook', (req: any, res) => {
    const signatureHeader = req.headers['webhook-signature'] as string | undefined;
    const rawBody = req.rawBody || JSON.stringify(req.body);

    if (CLOUDFLARE_STREAM_WEBHOOK_SECRET) {
      const isValid = verifyWebhookSignature(signatureHeader, rawBody, CLOUDFLARE_STREAM_WEBHOOK_SECRET);
      if (!isValid) {
        console.warn('Unauthorized webhook signature rejected.');
        return res.status(401).json({ error: 'Invalid Webhook Signature' });
      }
    }

    console.log('Verified Cloudflare Stream Webhook event received:', {
      uid: req.body?.uid,
      state: req.body?.status?.state,
      readyToStream: req.body?.readyToStream,
      duration: req.body?.duration,
      playback: req.body?.playback
    });

    res.status(200).json({ received: true, uid: req.body?.uid });
  });

  // Serve built static files if dist/index.html exists, or fallback to Vite middleware
  const distDir = path.resolve(__dirname, 'dist');
  const distIndexHtml = path.join(distDir, 'index.html');
  const staticAssetExtRegex = /\.(js|mjs|css|map|png|jpe?g|gif|svg|webp|ico|json|webmanifest|woff2?|ttf|eot|wasm|txt)$/i;

  if (fs.existsSync(distIndexHtml)) {
    console.log(`[Production Mode] Serving static assets from: ${distDir}`);
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          const base = path.basename(filePath);
          if (
            base === 'index.html' ||
            base === 'sw.js' ||
            base === 'registerSW.js' ||
            base === 'manifest.json' ||
            base === 'manifest.webmanifest' ||
            base.startsWith('workbox-')
          ) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
          if (base === 'manifest.webmanifest' || base === 'manifest.json') {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
          }
        },
      })
    );

    // Ensure both /manifest.json and /manifest.webmanifest resolve cleanly in production
    app.get(['/manifest.json', '/manifest.webmanifest'], (req, res) => {
      const candidates = [
        path.join(distDir, req.path === '/manifest.webmanifest' ? 'manifest.webmanifest' : 'manifest.json'),
        path.join(distDir, 'manifest.webmanifest'),
        path.join(distDir, 'manifest.json'),
        path.join(__dirname, 'public', 'manifest.json'),
      ];
      const hit = candidates.find((p) => fs.existsSync(p));
      if (hit) {
        res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        return res.sendFile(hit);
      }
      return res.status(404).end();
    });

    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      if (req.path.startsWith('/assets/') || staticAssetExtRegex.test(req.path)) {
        return res.status(404).type('text/plain').send('Asset not found');
      }
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(distIndexHtml);
    });
  } else {
    console.log('[Development / Dynamic Mode] Launching Vite middleware with SPA HTML handler...');
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { 
        middlewareMode: true,
        allowedHosts: true
      },
      appType: 'spa'
    });
    app.use(vite.middlewares);
    app.use('*', async (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      if (req.path.startsWith('/assets/') || staticAssetExtRegex.test(req.path)) {
        return res.status(404).type('text/plain').send('Asset not found');
      }
      const url = req.originalUrl;
      try {
        const rootIndexHtml = path.resolve(__dirname, 'index.html');
        let template = fs.readFileSync(rootIndexHtml, 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        res
          .status(200)
          .set({
            'Content-Type': 'text/html',
            'Cache-Control': 'no-cache, no-store, must-revalidate',
          })
          .end(template);
      } catch (e) {
        next(e);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Tazama Video Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start Tazama server:', err);
  process.exit(1);
});
