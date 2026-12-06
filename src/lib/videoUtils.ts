/**
 * Video URL Parsing and Detection Utilities for Tazama
 * Supports Direct MP4/WebM/HLS streams, YouTube, Vimeo, and Cloudinary links.
 */

export interface ParsedVideoSource {
  originalUrl: string;
  sourceType: 'direct' | 'youtube' | 'vimeo' | 'embed' | 'unknown';
  providerName?: string;
  videoId?: string;
  embedUrl?: string;
  streamUrl: string;
  suggestedThumbnail?: string;
  isEmbeddable: boolean;
}

/**
 * Extracts a URL from an iframe embed snippet if the user pasted <iframe src="...">
 */
export function extractIframeSrc(input: string): string | null {
  if (!input) return null;
  const match = input.match(/<iframe[^>]+src=["']([^"']+)["']/i);
  return match ? match[1] : null;
}

export function extractYouTubeId(url: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const regExp = /(?:youtube\.com\/(?:[^\/\n\s]+\/\S+\/|(?:v|e(?:mbed)?)\/|\S*?[?&]v=)|youtu\.be\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/i;
  const match = trimmed.match(regExp);
  return match ? match[1] : null;
}

export function extractVimeoId(url: string): string | null {
  if (!url) return null;
  const match = url.trim().match(/(?:vimeo\.com\/)(\d+)/i);
  return match ? match[1] : null;
}

export function parseVideoSource(rawUrl: string): ParsedVideoSource {
  let url = (rawUrl || '').trim();
  if (!url) {
    return {
      originalUrl: '',
      sourceType: 'unknown',
      streamUrl: '',
      isEmbeddable: false
    };
  }

  // Auto-extract src from pasted raw iframe HTML
  if (url.includes('<iframe') && url.includes('src=')) {
    const extracted = extractIframeSrc(url);
    if (extracted) {
      url = extracted.trim();
    }
  }

  // 1. YouTube Detection
  const ytId = extractYouTubeId(url);
  if (ytId) {
    return {
      originalUrl: rawUrl,
      sourceType: 'youtube',
      providerName: 'YouTube',
      videoId: ytId,
      embedUrl: `https://www.youtube.com/embed/${ytId}`,
      streamUrl: `https://www.youtube.com/embed/${ytId}`,
      suggestedThumbnail: `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`,
      isEmbeddable: true
    };
  }

  // 2. Vimeo Detection
  const vmId = extractVimeoId(url);
  if (vmId) {
    return {
      originalUrl: rawUrl,
      sourceType: 'vimeo',
      providerName: 'Vimeo',
      videoId: vmId,
      embedUrl: `https://player.vimeo.com/video/${vmId}`,
      streamUrl: `https://player.vimeo.com/video/${vmId}`,
      isEmbeddable: true
    };
  }

  // 3. Streamtape Detection (e.g. streamtape.com/v/XYZ/ or /e/XYZ/)
  const streamtapeMatch = url.match(/(?:streamtape\.com|streamta\.pe)\/(?:v|e)\/([a-zA-Z0-9_-]+)/i);
  if (streamtapeMatch && streamtapeMatch[1]) {
    const tapeId = streamtapeMatch[1];
    const embed = `https://streamtape.com/e/${tapeId}`;
    return {
      originalUrl: rawUrl,
      sourceType: 'embed',
      providerName: 'Streamtape',
      videoId: tapeId,
      embedUrl: embed,
      streamUrl: embed,
      isEmbeddable: true
    };
  }

  // 4. DoodStream Detection (dood.to, doodstream.com, dood.so, dood.ws, ds2play.com, etc.)
  const doodMatch = url.match(/(?:doodstream\.com|dood\.(?:to|so|ws|pm|cx|la|watch|sh)|ds2play\.com)\/(?:e|d)\/([a-zA-Z0-9]+)/i);
  if (doodMatch && doodMatch[1]) {
    const doodId = doodMatch[1];
    const embed = `https://dood.to/e/${doodId}`;
    return {
      originalUrl: rawUrl,
      sourceType: 'embed',
      providerName: 'DoodStream',
      videoId: doodId,
      embedUrl: embed,
      streamUrl: embed,
      isEmbeddable: true
    };
  }

  // 5. Filemoon Detection (filemoon.sx, filemoon.to, filemoon.wf)
  const filemoonMatch = url.match(/(?:filemoon\.(?:sx|to|wf|nl|in))\/(?:e|d)\/([a-zA-Z0-9_-]+)/i);
  if (filemoonMatch && filemoonMatch[1]) {
    const moonId = filemoonMatch[1];
    const embed = `https://filemoon.sx/e/${moonId}`;
    return {
      originalUrl: rawUrl,
      sourceType: 'embed',
      providerName: 'Filemoon',
      videoId: moonId,
      embedUrl: embed,
      streamUrl: embed,
      isEmbeddable: true
    };
  }

  // 6. Mp4Upload Detection (mp4upload.com/embed-XYZ.html or mp4upload.com/XYZ)
  const mp4UploadMatch = url.match(/(?:mp4upload\.com)\/(?:embed-)?([a-zA-Z0-9]+)(?:\.html)?/i);
  if (mp4UploadMatch && mp4UploadMatch[1]) {
    const mpId = mp4UploadMatch[1];
    const embed = `https://www.mp4upload.com/embed-${mpId}.html`;
    return {
      originalUrl: rawUrl,
      sourceType: 'embed',
      providerName: 'Mp4Upload',
      videoId: mpId,
      embedUrl: embed,
      streamUrl: embed,
      isEmbeddable: true
    };
  }

  // 7. LuciferDonghua direct page or embed detection
  if (url.includes('luciferdonghua.in')) {
    return {
      originalUrl: rawUrl,
      sourceType: 'embed',
      providerName: 'LuciferDonghua',
      embedUrl: url,
      streamUrl: url,
      isEmbeddable: true
    };
  }

  // 8. General Third-Party Embeds (Megacloud, Rapidcloud, Vidcloud, etc.)
  if (url.includes('/embed') || url.includes('/e/') || url.includes('player') || url.includes('megacloud.tv') || url.includes('rapid-cloud.co')) {
    return {
      originalUrl: rawUrl,
      sourceType: 'embed',
      providerName: 'Video Streaming Embed',
      embedUrl: url,
      streamUrl: url,
      isEmbeddable: true
    };
  }

  // 9. TeraBox Cloud Storage Share Link or Local TeraBox Stream/HLS Proxy
  if (url.startsWith('/api/terabox/stream') || url.startsWith('/api/terabox/hls')) {
    return {
      originalUrl: rawUrl,
      sourceType: 'direct',
      providerName: 'TeraBox',
      streamUrl: url,
      isEmbeddable: false
    };
  }

  try {
    const parsedHost = new URL(url).hostname.toLowerCase();
    const isTeraBoxHost = /(?:^|\.)(?:terabox\.app|terabox\.com|teraboxapp\.com|1024terabox\.com|1024tera\.com|1024tera\.cn|dubox\.com|teraboxshare\.com|teraboxlink\.com|terasharelink\.com|terasharefile\.com|teraboxurl\.com|freeterabox\.com|mirrobox\.com|nephobox\.com|4funbox\.com|momerybox\.com|tibibox\.com)$/i.test(parsedHost);
    if (isTeraBoxHost) {
      const tbUrl = new URL(url);
      const surl =
        tbUrl.searchParams.get('surl') ||
        (tbUrl.pathname.match(/\/s\/([a-zA-Z0-9_-]+)/)?.[1] ?? '');
      if (surl) {
        return {
          originalUrl: rawUrl,
          sourceType: 'direct',
          providerName: 'TeraBox',
          videoId: surl,
          streamUrl: `/api/terabox/stream?url=${encodeURIComponent(url)}`,
          isEmbeddable: false
        };
      }
    }
  } catch {
    // Ignore invalid URL parse and continue fallback chain
  }

  // 10. Google Drive View link conversion to stream/download
  if (url.includes('drive.google.com/file/d/')) {
    const fileIdMatch = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
    if (fileIdMatch && fileIdMatch[1]) {
      const fileId = fileIdMatch[1];
      return {
        originalUrl: rawUrl,
        sourceType: 'direct',
        streamUrl: `https://drive.google.com/uc?export=download&id=${fileId}`,
        isEmbeddable: false
      };
    }
  }

  // 11. Direct video URL (MP4, WebM, HLS m3u8, Cloudinary, AWS S3, etc.)
  const isDirectFile = /\.(mp4|webm|m3u8|mov|ogg)($|\?)/i.test(url) || url.includes('cloudinary.com') || url.includes('r2.cloudflarestorage.com');
  if (isDirectFile) {
    return {
      originalUrl: rawUrl,
      sourceType: 'direct',
      streamUrl: url,
      isEmbeddable: false
    };
  }

  // Default fallback: If it's a web link without a clear extension, treat as universal streaming embed so it renders cleanly in iframe
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return {
      originalUrl: rawUrl,
      sourceType: 'embed',
      providerName: 'Web Stream / Embed',
      embedUrl: url,
      streamUrl: url,
      isEmbeddable: true
    };
  }

  return {
    originalUrl: rawUrl,
    sourceType: 'direct',
    streamUrl: url,
    isEmbeddable: false
  };
}

/**
 * Extracts the underlying TeraBox share URL from either a raw share link or our proxy URL.
 */
export function extractTeraBoxShareUrl(urlOrProxy: string): string | null {
  const raw = (urlOrProxy || '').trim();
  if (!raw) return null;
  if (raw.startsWith('/api/terabox/stream') || raw.startsWith('/api/terabox/hls')) {
    try {
      const q = raw.split('?')[1] || '';
      const inner = new URLSearchParams(q).get('url');
      return inner ? inner.trim() : null;
    } catch {
      return null;
    }
  }
  const parsed = parseVideoSource(raw);
  if (parsed.providerName === 'TeraBox') {
    if (parsed.streamUrl.startsWith('/api/terabox/')) {
      return extractTeraBoxShareUrl(parsed.streamUrl);
    }
    return raw;
  }
  return null;
}

export function buildTeraBoxHlsUrl(shareUrl: string, quality?: string): string {
  const params = new URLSearchParams({ url: shareUrl });
  if (quality && quality !== 'Auto') {
    params.set('quality', quality);
  }
  return `/api/terabox/hls?${params.toString()}`;
}

const playbackPositions = new Map<string, number>();

export function savePlaybackPosition(videoId: string, seconds: number): void {
  if (!videoId || !Number.isFinite(seconds) || seconds < 0) return;
  playbackPositions.set(videoId, seconds);
}

export function getPlaybackPosition(videoId: string): number {
  if (!videoId) return 0;
  return playbackPositions.get(videoId) || 0;
}

/**
 * Compresses a user-selected image file to a 640x360 JPEG data URI (<~60KB)
 * so custom thumbnails remain lightweight for Firestore storage and fast card loads.
 */
export function compressImageFileToThumbnail(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format'));
      img.onload = () => {
        const targetW = 640;
        const targetH = 360;
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.fillStyle = '#0B0F17';
        ctx.fillRect(0, 0, targetW, targetH);

        const scale = Math.max(targetW / img.width, targetH / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        const dx = (targetW - drawW) / 2;
        const dy = (targetH - drawH) / 2;
        ctx.drawImage(img, dx, dy, drawW, drawH);

        try {
          resolve(canvas.toDataURL('image/jpeg', 0.8));
        } catch (err) {
          reject(err);
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Extracts a JPEG thumbnail data URI from a local video File plus its exact duration.
 */
export function extractVideoFileMetadata(
  file: File
): Promise<{ durationSeconds: number | null; thumbnailDataUri: string | null }> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const vid = document.createElement('video');
    vid.muted = true;
    vid.playsInline = true;
    vid.preload = 'metadata';

    let settled = false;
    const finish = (durationSeconds: number | null, thumbnailDataUri: string | null) => {
      if (settled) return;
      settled = true;
      try {
        vid.pause();
        vid.removeAttribute('src');
        vid.load();
      } catch {}
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {}
      resolve({ durationSeconds, thumbnailDataUri });
    };

    const timeout = window.setTimeout(() => finish(null, null), 7000);

    vid.onloadedmetadata = () => {
      const dur = Number.isFinite(vid.duration) && vid.duration > 0 ? Math.round(vid.duration) : null;
      const seekTarget = dur ? Math.min(2, Math.max(0.2, dur * 0.12)) : 0.5;
      try {
        vid.currentTime = seekTarget;
      } catch {
        window.clearTimeout(timeout);
        finish(dur, null);
      }
    };

    vid.onseeked = () => {
      window.clearTimeout(timeout);
      const dur = Number.isFinite(vid.duration) && vid.duration > 0 ? Math.round(vid.duration) : null;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 640;
        canvas.height = 360;
        const ctx = canvas.getContext('2d');
        if (!ctx || !vid.videoWidth || !vid.videoHeight) {
          finish(dur, null);
          return;
        }
        ctx.fillStyle = '#0B0F17';
        ctx.fillRect(0, 0, 640, 360);
        const scale = Math.max(640 / vid.videoWidth, 360 / vid.videoHeight);
        const dw = vid.videoWidth * scale;
        const dh = vid.videoHeight * scale;
        ctx.drawImage(vid, (640 - dw) / 2, (360 - dh) / 2, dw, dh);
        finish(dur, canvas.toDataURL('image/jpeg', 0.8));
      } catch {
        finish(dur, null);
      }
    };

    vid.onerror = () => {
      window.clearTimeout(timeout);
      finish(null, null);
    };

    vid.src = objectUrl;
  });
}
