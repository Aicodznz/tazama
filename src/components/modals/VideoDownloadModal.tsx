import React, { useEffect, useRef, useState } from 'react';
import { 
  Download, 
  CheckCircle2, 
  X, 
  WifiOff, 
  Loader2,
  AlertCircle
} from 'lucide-react';
import { VideoItem } from '../../types';
import { useVideo } from '../../context/VideoContext';
import { createThumbnailSvgDataUri } from '../../lib/mediaPlaceholders';
import { parseVideoSource } from '../../lib/videoUtils';

interface VideoDownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
  video: VideoItem;
  onGoToLibrary?: () => void;
}

const CHUNK_BYTES = 2 * 1024 * 1024; // Matches /api/terabox/stream 2MB Range cap
const MAX_IN_MEMORY_BYTES = 250 * 1024 * 1024; // 250MB browser safety ceiling

function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const VideoDownloadModal: React.FC<VideoDownloadModalProps> = ({
  isOpen,
  onClose,
  video,
  onGoToLibrary
}) => {
  const { downloadVideo, isDownloaded, removeDownload } = useVideo();
  const alreadyDownloaded = isDownloaded(video.id);

  const [quality, setQuality] = useState<'720p' | '480p' | '360p'>('720p');
  const [downloadState, setDownloadState] = useState<'idle' | 'downloading' | 'completed'>(
    alreadyDownloaded ? 'completed' : 'idle'
  );
  const [progress, setProgress] = useState<number>(0);
  const [bytesProgress, setBytesProgress] = useState<{ loaded: number; total: number | null }>({
    loaded: 0,
    total: null,
  });
  const [resolvedSizeBytes, setResolvedSizeBytes] = useState<number | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const parsedSource = parseVideoSource(video.videoUrl || '');
  const isTeraBox = parsedSource.providerName === 'TeraBox';

  useEffect(() => {
    setDownloadState(isDownloaded(video.id) ? 'completed' : 'idle');
    setProgress(0);
    setDownloadError(null);
    setBytesProgress({ loaded: 0, total: null });
    setResolvedSizeBytes(null);
  }, [video.id, isOpen]);

  // Fetch exact TeraBox file size when opening modal so user sees real MB size
  useEffect(() => {
    if (!isOpen || !isTeraBox || !video.videoUrl) return;
    let cancelled = false;
    fetch('/api/terabox/resolve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: video.videoUrl }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled && d?.success && typeof d.sizeBytes === 'number' && d.sizeBytes > 0) {
          setResolvedSizeBytes(d.sizeBytes);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen, isTeraBox, video.videoUrl]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  if (!isOpen) return null;

  const durFactor = Math.max(0.25, (video.durationSeconds || 180) / 180);
  const qualityOptions: Array<{
    id: '720p' | '480p' | '360p';
    name: string;
    size: string;
    bytes: number;
    desc: string;
  }> = isTeraBox && resolvedSizeBytes
    ? [
        {
          id: '720p',
          name: 'Faili Halisi la TeraBox (Original MP4)',
          size: formatMb(resolvedSizeBytes),
          bytes: resolvedSizeBytes,
          desc: 'Inapakua nakala kamili kwa ajili ya kutazama bila intaneti',
        },
      ]
    : [
        {
          id: '720p',
          name: 'Ubora wa Juu (720p HD)',
          size: formatMb(34.5 * 1024 * 1024 * durFactor),
          bytes: Math.round(34.5 * 1024 * 1024 * durFactor),
          desc: 'Inafaa kwa skrini kubwa na picha angavu',
        },
        {
          id: '480p',
          name: 'Ubora wa Wastani (480p)',
          size: formatMb(18.2 * 1024 * 1024 * durFactor),
          bytes: Math.round(18.2 * 1024 * 1024 * durFactor),
          desc: 'Sawia kati ya ubora mzuri na MB chache',
        },
        {
          id: '360p',
          name: 'Kubana Bando (360p)',
          size: formatMb(9.8 * 1024 * 1024 * durFactor),
          bytes: Math.round(9.8 * 1024 * 1024 * durFactor),
          desc: 'Inaokoa bando na kupakua haraka sana',
        },
      ];

  const selectedOpt = qualityOptions.find((q) => q.id === quality) || qualityOptions[0];

  const buildSafeFilename = () => {
    const cleanTitle = (video.title || 'tazama-video')
      .replace(/[^a-zA-Z0-9_\u00C0-\u017F\s-]/g, '')
      .trim()
      .slice(0, 35)
      .replace(/\s+/g, '_');
    return `Tazama_${cleanTitle || 'video'}_${isTeraBox ? 'HD' : quality}.mp4`;
  };

  const triggerDeviceDownload = (blob: Blob, fileName: string) => {
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 30000);
  };

  const cacheOfflineBlob = async (cacheKey: string, blob: Blob) => {
    if (typeof window !== 'undefined' && 'caches' in window && blob.size > 0) {
      try {
        const cache = await caches.open('tazama-offline-videos-v1');
        await cache.put(
          cacheKey,
          new Response(blob, {
            headers: { 'Content-Type': blob.type || 'video/mp4' },
          })
        );
      } catch {}
    }
  };

  const performChunkedOrStreamedDownload = async (signal: AbortSignal): Promise<Blob | null> => {
    const urlToDownload = parsedSource.streamUrl || video.videoUrl;
    if (!urlToDownload) return null;

    // First probe or range-fetch chunk 0
    const useChunkedRange = isTeraBox || urlToDownload.startsWith('/api/terabox/stream');
    if (useChunkedRange) {
      const chunks: Blob[] = [];
      let offset = 0;
      let totalBytes: number | null = resolvedSizeBytes;
      let mimeType = 'video/mp4';

      while (true) {
        if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
        const end = offset + CHUNK_BYTES - 1;
        const resp = await fetch(urlToDownload, {
          headers: { Range: `bytes=${offset}-${end}` },
          signal,
        });

        if (!resp.ok && resp.status !== 206) {
          throw new Error(`HTTP ${resp.status}`);
        }

        const ct = resp.headers.get('content-type');
        if (ct && (ct.startsWith('video/') || ct === 'application/octet-stream')) {
          mimeType = ct === 'application/octet-stream' ? 'video/mp4' : ct;
        }

        const contentRange = resp.headers.get('content-range');
        if (contentRange) {
          const m = contentRange.match(/bytes\s+\d+-\d+\/(\d+)/i);
          if (m?.[1]) {
            totalBytes = parseInt(m[1], 10);
          }
        } else if (resp.status === 200) {
          const cl = resp.headers.get('content-length');
          if (cl) totalBytes = parseInt(cl, 10);
        }

        if (totalBytes && totalBytes > MAX_IN_MEMORY_BYTES) {
          throw new Error('FILE_TOO_LARGE_FOR_CACHE');
        }

        const chunkBlob = await resp.blob();
        if (chunkBlob.size === 0) break;

        chunks.push(chunkBlob);
        offset += chunkBlob.size;

        if (offset > MAX_IN_MEMORY_BYTES) {
          throw new Error('FILE_TOO_LARGE_FOR_CACHE');
        }

        setBytesProgress({ loaded: offset, total: totalBytes });
        if (totalBytes && totalBytes > 0) {
          setProgress(Math.min(99, Math.round((offset / totalBytes) * 100)));
        } else {
          setProgress((p) => Math.min(95, p + 8));
        }

        if (resp.status === 200) break;
        if (totalBytes !== null && offset >= totalBytes) break;
        if (chunkBlob.size < CHUNK_BYTES && totalBytes === null) break;
      }

      return new Blob(chunks, { type: mimeType });
    }

    // Standard direct stream with live ReadableStream progress
    const response = await fetch(urlToDownload, { mode: 'cors', signal });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const contentLengthHeader = response.headers.get('content-length');
    const total = contentLengthHeader ? parseInt(contentLengthHeader, 10) : null;
    const reader = response.body?.getReader();

    if (!reader) {
      return await response.blob();
    }

    const parts: BlobPart[] = [];
    let loaded = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        parts.push(value);
        loaded += value.byteLength;
        setBytesProgress({ loaded, total });
        if (total && total > 0) {
          setProgress(Math.min(99, Math.round((loaded / total) * 100)));
        } else {
          setProgress((p) => Math.min(92, p + 5));
        }
      }
    }

    return new Blob(parts, { type: response.headers.get('content-type') || 'video/mp4' });
  };

  const handleStartDownload = async () => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setDownloadState('downloading');
    setProgress(2);
    setBytesProgress({ loaded: 0, total: resolvedSizeBytes });
    setDownloadError(null);

    const fileName = buildSafeFilename();
    let savedBytes = Math.round(selectedOpt.bytes);

    try {
      const blob = await performChunkedOrStreamedDownload(controller.signal);
      if (controller.signal.aborted) return;

      if (blob && blob.size > 0) {
        savedBytes = blob.size;
        setProgress(100);
        await cacheOfflineBlob(video.videoUrl, blob);
        triggerDeviceDownload(blob, fileName);
      }

      downloadVideo(video, {
        quality: isTeraBox ? '720p' : quality,
        fileSizeBytes: savedBytes,
      });
      setDownloadState('completed');
    } catch (err: any) {
      if (err?.name === 'AbortError' || controller.signal.aborted) {
        setDownloadState('idle');
        setProgress(0);
        return;
      }

      if (err?.message === 'FILE_TOO_LARGE_FOR_CACHE') {
        setDownloadState('idle');
        setProgress(0);
        setDownloadError(
          'Faili hili linazidi MB 250 kwa uhifadhi wa ndani ya kivinjari. Unaweza kulitazama moja kwa moja mtandaoni kwa kasi kupitia HLS.'
        );
        return;
      }

      // Cross-origin fallback for external MP4 links without CORS
      const fallbackUrl = parsedSource.streamUrl || video.videoUrl;
      if (fallbackUrl && !isTeraBox) {
        const link = document.createElement('a');
        link.href = fallbackUrl;
        link.download = fileName;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        downloadVideo(video, {
          quality,
          fileSizeBytes: savedBytes,
        });
        setDownloadState('completed');
        return;
      }

      setDownloadState('idle');
      setProgress(0);
      setDownloadError('Imeshindwa kupakua faili lote sasa hivi. Tafadhali jaribu tena.');
    }
  };

  const handleDownloadAgain = async () => {
    const fileName = buildSafeFilename();
    if (typeof window !== 'undefined' && 'caches' in window && video.videoUrl) {
      try {
        const cache = await caches.open('tazama-offline-videos-v1');
        const matched = await cache.match(video.videoUrl);
        if (matched) {
          const cachedBlob = await matched.blob();
          if (cachedBlob.size > 0) {
            triggerDeviceDownload(cachedBlob, fileName);
            return;
          }
        }
      } catch {}
    }
    handleStartDownload();
  };

  const handleCancelDownload = () => {
    abortControllerRef.current?.abort();
    setDownloadState('idle');
    setProgress(0);
    setBytesProgress({ loaded: 0, total: null });
  };

  const handleRemove = () => {
    removeDownload(video.id);
    setDownloadState('idle');
    setProgress(0);
  };

  const handleOpenOfflineLibrary = () => {
    onClose();
    if (onGoToLibrary) {
      onGoToLibrary();
    } else if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('tazama_navigate', {
          detail: { page: 'library', libraryTab: 'offline' }
        })
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 dark:bg-black/80 backdrop-blur-md animate-in fade-in duration-200 select-none">
      <div className="relative w-full max-w-md bg-white dark:bg-[#191E29] border border-slate-200 dark:border-[#262E3E] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom sm:zoom-in-95 duration-200 max-h-[90vh] flex flex-col">
        
        {/* Header */}
        <div className="bg-slate-50 dark:bg-[#121620] px-4 py-3.5 border-b border-slate-200 dark:border-[#262E3E] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 dark:bg-[#16C784]/20 text-emerald-700 dark:text-[#16C784] flex items-center justify-center">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">Pakua Video Kwenye Simu</h3>
              <p className="text-[11px] text-slate-600 dark:text-[#A7B0C0]">Hifadhi kwa ajili ya kutazama nje ya mtandao</p>
            </div>
          </div>
          <button 
            onClick={() => {
              abortControllerRef.current?.abort();
              onClose();
            }}
            className="p-1 rounded-full text-slate-500 dark:text-[#A7B0C0] hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 space-y-4 overflow-y-auto">
          
          {/* Video Preview Card */}
          <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-slate-50 dark:bg-[#10131B] border border-slate-200 dark:border-[#262E3E]">
            <img 
              src={video.thumbnailUrl || createThumbnailSvgDataUri(video.title, video.category)} 
              alt={video.title}
              referrerPolicy="no-referrer"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = createThumbnailSvgDataUri(video.title, video.category);
              }}
              className="w-20 h-14 object-cover rounded-xl shrink-0 border border-slate-200 dark:border-[#262E3E]" 
            />
            <div className="min-w-0 flex-1">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                {video.title}
              </h4>
              <p className="text-[11px] text-slate-600 dark:text-[#A7B0C0] truncate mt-0.5">
                {video.channelName}
              </p>
            </div>
          </div>

          {downloadError && (
            <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
              <span>{downloadError}</span>
            </div>
          )}

          {/* Downloading state with real byte progress bar & cancel */}
          {downloadState === 'downloading' && (
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#10131B] border border-slate-200 dark:border-[#262E3E] space-y-3">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-2 text-slate-900 dark:text-white">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-600 dark:text-[#16C784]" />
                  Inapakua faili kamili...
                </span>
                <span className="font-mono text-emerald-700 dark:text-[#16C784]">{progress}%</span>
              </div>
              
              {/* Progress Bar */}
              <div className="w-full h-2.5 bg-slate-200 dark:bg-[#232A39] rounded-full overflow-hidden p-0.5">
                <div 
                  className="h-full bg-gradient-to-r from-[#16C784] to-emerald-400 rounded-full transition-all duration-300 shadow-sm"
                  style={{ width: `${progress}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-[#A7B0C0]">
                <span className="font-mono">
                  {formatMb(bytesProgress.loaded)}
                  {bytesProgress.total ? ` / ${formatMb(bytesProgress.total)}` : ''}
                </span>
                <button
                  type="button"
                  onClick={handleCancelDownload}
                  className="text-red-600 dark:text-red-400 font-bold hover:underline cursor-pointer"
                >
                  Sitisha / Ghairi
                </button>
              </div>
            </div>
          )}

          {/* Completed state */}
          {downloadState === 'completed' && (
            <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-[#16C784]/15 border border-emerald-200 dark:border-[#16C784]/30 space-y-3 text-center">
              <div className="w-12 h-12 rounded-full bg-[#16C784] text-black flex items-center justify-center mx-auto shadow-lg shadow-[#16C784]/30">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div>
                <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">Video Imepakuliwa Kikamilifu!</h4>
                <p className="text-xs text-slate-600 dark:text-[#A7B0C0] mt-1">
                  Imehifadhiwa kwenye <strong>Maktaba ya Nje ya Mtandao</strong> ya Tazama tayari kutazamwa bila intaneti.
                </p>
              </div>

              <div className="flex flex-col gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleOpenOfflineLibrary}
                  className="w-full py-2.5 rounded-xl bg-[#16C784] hover:bg-[#13b376] text-black font-extrabold text-xs transition-all active:scale-95 flex items-center justify-center gap-2 shadow-md shadow-[#16C784]/20 cursor-pointer"
                >
                  <WifiOff className="w-4 h-4" />
                  <span>Fungua Kwenye Maktaba ya Nje ya Mtandao</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadAgain}
                  className="w-full py-2 rounded-xl bg-white dark:bg-[#232A39] hover:bg-slate-100 dark:hover:bg-[#2E3748] border border-slate-200 dark:border-transparent text-slate-900 dark:text-white font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-[#16C784]" />
                  <span>Pakua Faili Tena (Download Again)</span>
                </button>

                <button
                  type="button"
                  onClick={handleRemove}
                  className="text-[11px] text-red-600 dark:text-red-400 hover:underline pt-1 cursor-pointer"
                >
                  Ondoa video hii kwenye maktaba
                </button>
              </div>
            </div>
          )}

          {/* Idle: Select Quality */}
          {downloadState === 'idle' && (
            <div className="space-y-3">
              <label className="text-xs font-bold text-slate-600 dark:text-[#A7B0C0] uppercase tracking-wider block">
                {isTeraBox ? 'Maelezo ya Faili la Kupakua' : 'Chagua Ubora wa Video (Quality)'}
              </label>

              <div className="space-y-2">
                {qualityOptions.map((opt) => {
                  const isSelected = quality === opt.id || qualityOptions.length === 1;
                  return (
                    <div
                      key={opt.id}
                      onClick={() => setQuality(opt.id as any)}
                      className={`p-3 rounded-2xl border cursor-pointer transition-all flex items-center justify-between ${
                        isSelected 
                          ? 'bg-emerald-50 dark:bg-[#16C784]/15 border-[#16C784] shadow-md shadow-[#16C784]/10' 
                          : 'bg-slate-50 dark:bg-[#10131B] border-slate-200 dark:border-[#262E3E] hover:border-slate-300 dark:hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                          isSelected ? 'border-[#16C784] bg-[#16C784]' : 'border-slate-400 dark:border-[#A7B0C0]'
                        }`}>
                          {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-black" />}
                        </div>
                        <div>
                          <p className={`text-xs font-bold ${isSelected ? 'text-slate-900 dark:text-white' : 'text-slate-700 dark:text-[#A7B0C0]'}`}>
                            {opt.name}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-[#A7B0C0]/80">
                            {opt.desc}
                          </p>
                        </div>
                      </div>

                      <span className="text-xs font-mono font-bold text-emerald-700 dark:text-[#16C784] bg-emerald-500/10 px-2 py-0.5 rounded-lg border border-emerald-500/25 dark:border-[#16C784]/20">
                        {opt.size}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Offline perks banner */}
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#121620] border border-slate-200 dark:border-[#262E3E] flex items-center gap-2.5 text-xs text-slate-600 dark:text-[#A7B0C0]">
                <WifiOff className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
                <span>Utaweza kutazama video hii hata ukiwa bila intaneti au ukiwa safarini.</span>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-3 rounded-2xl bg-slate-100 dark:bg-[#10131B] hover:bg-slate-200 dark:hover:bg-[#232A39] border border-slate-200 dark:border-[#262E3E] text-xs font-bold text-slate-700 dark:text-white transition-all active:scale-95"
                >
                  Ghairi
                </button>
                <button
                  type="button"
                  onClick={handleStartDownload}
                  className="flex-[2] py-3 rounded-2xl bg-[#16C784] hover:bg-[#13b376] text-xs font-extrabold text-black transition-all active:scale-95 flex items-center justify-center gap-2 shadow-lg shadow-[#16C784]/30"
                >
                  <Download className="w-4 h-4" />
                  <span>Anza Kupakua Sasa</span>
                </button>
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  );
};
