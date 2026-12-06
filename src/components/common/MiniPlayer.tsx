import React, { useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import { Play, Pause, X, CheckCircle2, Volume2, VolumeX } from 'lucide-react';
import { VideoItem } from '../../types';
import { createThumbnailSvgDataUri } from '../../lib/mediaPlaceholders';
import {
  parseVideoSource,
  extractTeraBoxShareUrl,
  buildTeraBoxHlsUrl,
  getPlaybackPosition,
  savePlaybackPosition,
} from '../../lib/videoUtils';
import { formatDuration } from '../../lib/i18n';

interface MiniPlayerProps {
  video: VideoItem;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onExpand: () => void;
  onClose: () => void;
}

export const MiniPlayer: React.FC<MiniPlayerProps> = ({
  video,
  isPlaying,
  onTogglePlay,
  onExpand,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [hlsFallback, setHlsFallback] = useState<boolean>(false);
  const [isVideoReady, setIsVideoReady] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(() => getPlaybackPosition(video.id));
  const [duration, setDuration] = useState<number>(video.durationSeconds || 0);

  const parsedSource = useMemo(() => parseVideoSource(video.videoUrl), [video.videoUrl]);
  const isDirectVideo = parsedSource.sourceType === 'direct' && Boolean(parsedSource.streamUrl || video.videoUrl);
  const tbShareUrl = useMemo(
    () =>
      parsedSource.providerName === 'TeraBox'
        ? extractTeraBoxShareUrl(parsedSource.streamUrl || video.videoUrl)
        : null,
    [parsedSource.providerName, parsedSource.streamUrl, video.videoUrl]
  );

  const activeHlsUrl =
    isDirectVideo && tbShareUrl && !hlsFallback
      ? buildTeraBoxHlsUrl(tbShareUrl, '360p')
      : isDirectVideo && /\.m3u8($|\?)/i.test(parsedSource.streamUrl || '') && Hls.isSupported()
        ? parsedSource.streamUrl
        : null;

  useEffect(() => {
    setHlsFallback(false);
    setIsVideoReady(false);
    setCurrentTime(getPlaybackPosition(video.id));
    setDuration(video.durationSeconds || 0);
  }, [video.id, video.durationSeconds]);

  // Attach HLS or direct playback in MiniPlayer starting from saved timestamp
  useEffect(() => {
    const el = videoRef.current;
    if (!el || !isDirectVideo) return;

    const resumeAtSavedTime = () => {
      const saved = getPlaybackPosition(video.id);
      const maxDur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : video.durationSeconds || Infinity;
      if (saved > 1 && saved < maxDur - 2) {
        try {
          el.currentTime = saved;
        } catch {}
      }
    };

    const syncPlayState = () => {
      if (!isPlaying) {
        el.pause();
        return;
      }
      el.muted = isMuted;
      el.play().catch(() => {
        el.muted = true;
        setIsMuted(true);
        el.play().catch(() => {});
      });
    };

    if (!activeHlsUrl) {
      return;
    }

    let destroyed = false;
    let hls: Hls | null = null;
    if (Hls.isSupported()) {
      hls = new Hls({
        enableWorker: true,
        maxBufferLength: 20,
        startLevel: 0,
      });
      hlsRef.current = hls;
      hls.loadSource(activeHlsUrl);
      hls.attachMedia(el);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (destroyed) return;
        setIsVideoReady(true);
        resumeAtSavedTime();
        syncPlayState();
      });
      hls.on(Hls.Events.ERROR, (_evt, data) => {
        if (destroyed || !data.fatal) return;
        hls?.destroy();
        hlsRef.current = null;
        if (tbShareUrl && !hlsFallback) {
          setHlsFallback(true);
        }
      });
    } else if (!el.canPlayType('application/vnd.apple.mpegurl') && tbShareUrl && !hlsFallback) {
      setHlsFallback(true);
    }

    return () => {
      destroyed = true;
      if (hls) hls.destroy();
      if (hlsRef.current === hls) hlsRef.current = null;
    };
  }, [video.id, isDirectVideo, activeHlsUrl, hlsFallback, tbShareUrl]);

  // Keep play/pause & mute synchronized with parent controls
  useEffect(() => {
    const el = videoRef.current;
    if (!el || !isDirectVideo) return;
    el.muted = isMuted;
    if (isPlaying) {
      el.play().catch(() => {
        el.muted = true;
        setIsMuted(true);
        el.play().catch(() => {});
      });
    } else {
      el.pause();
    }
  }, [isPlaying, isMuted, isDirectVideo]);

  const progressPct =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  return (
    <div className="fixed bottom-16 sm:bottom-18 left-2 right-2 sm:left-4 sm:right-4 z-40 max-w-lg mx-auto bg-white/95 dark:bg-[#181C26]/95 backdrop-blur-xl border border-slate-200 dark:border-[#262E3E] rounded-2xl overflow-hidden shadow-xl dark:shadow-2xl animate-in slide-in-from-bottom duration-200 select-none">
      {/* Live MiniPlayer progress bar */}
      <div className="h-[2.5px] w-full bg-slate-200 dark:bg-white/10">
        <div
          className="h-full bg-[#FF3040] transition-[width] duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="p-2 sm:p-2.5 flex items-center gap-2.5 sm:gap-3">
        {/* Live Video Frame / Fallback Thumbnail */}
        <div
          onClick={onExpand}
          className="relative w-20 h-11 sm:w-24 sm:h-[54px] rounded-xl overflow-hidden bg-black shrink-0 cursor-pointer border border-slate-200 dark:border-[#262E3E]"
          title="Rudi kwenye video kubwa"
        >
          <img
            src={video.thumbnailUrl || createThumbnailSvgDataUri(video.title, video.category)}
            alt={video.title}
            referrerPolicy="no-referrer"
            onError={(e) => {
              (e.target as HTMLImageElement).src = createThumbnailSvgDataUri(video.title, video.category);
            }}
            className={`w-full h-full object-cover transition-opacity duration-200 ${
              isDirectVideo && isVideoReady ? 'opacity-0' : 'opacity-100'
            }`}
          />
          {isDirectVideo && (
            <video
              key={`${video.id}-${activeHlsUrl ? 'hls' : 'direct'}`}
              ref={videoRef}
              src={
                activeHlsUrl
                  ? Hls.isSupported()
                    ? undefined
                    : activeHlsUrl
                  : parsedSource.streamUrl || video.videoUrl
              }
              muted={isMuted}
              playsInline
              autoPlay={isPlaying}
              onLoadedMetadata={() => {
                const el = videoRef.current;
                if (!el) return;
                setIsVideoReady(true);
                if (Number.isFinite(el.duration) && el.duration > 0) {
                  setDuration(el.duration);
                }
                const saved = getPlaybackPosition(video.id);
                if (saved > 1 && saved < (el.duration || Infinity) - 2) {
                  try {
                    el.currentTime = saved;
                  } catch {}
                }
              }}
              onTimeUpdate={() => {
                const el = videoRef.current;
                if (!el) return;
                setCurrentTime(el.currentTime);
                if (el.currentTime > 0.5) {
                  savePlaybackPosition(video.id, el.currentTime);
                }
              }}
              className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-200 ${
                isVideoReady ? 'opacity-100' : 'opacity-0'
              }`}
            />
          )}
          {!isPlaying && (
            <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
              <div className="w-5 h-5 rounded-full bg-[#FF3040]/90 text-white flex items-center justify-center">
                <Play className="w-2.5 h-2.5 fill-white ml-0.5" />
              </div>
            </div>
          )}
        </div>

        {/* Info */}
        <div
          onClick={onExpand}
          className="flex-1 min-w-0 cursor-pointer"
        >
          <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate leading-snug">
            {video.title}
          </h4>
          <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-slate-600 dark:text-[#A7B0C0]">
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isPlaying ? 'bg-[#16C784] animate-pulse' : 'bg-slate-400'}`} />
            <span className="truncate">{video.channelName}</span>
            {video.isChannelVerified && (
              <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-[#16C784] shrink-0" />
            )}
            {duration > 0 && (
              <span className="font-mono text-[10px] opacity-75 shrink-0 ml-auto">
                {formatDuration(currentTime)}
              </span>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          {isDirectVideo && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsMuted((m) => !m);
              }}
              className="p-1.5 sm:p-2 rounded-full hover:bg-slate-100 dark:hover:bg-[#232A39] text-slate-700 dark:text-[#A7B0C0] active:scale-95 transition-all"
              title={isMuted ? 'Washa Sauti' : 'Zima Sauti'}
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-[#16C784]" />}
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTogglePlay();
            }}
            className="p-1.5 sm:p-2 rounded-full hover:bg-slate-100 dark:hover:bg-[#232A39] text-slate-800 dark:text-white active:scale-95 transition-all"
            title={isPlaying ? 'Sitisha (Pause)' : 'Cheza (Play)'}
          >
            {isPlaying ? (
              <Pause className="w-4.5 h-4.5 sm:w-5 sm:h-5 fill-slate-800 dark:fill-white" />
            ) : (
              <Play className="w-4.5 h-4.5 sm:w-5 sm:h-5 fill-slate-800 dark:fill-white ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="p-1.5 sm:p-2 rounded-full hover:bg-slate-100 dark:hover:bg-[#232A39] text-slate-500 hover:text-slate-900 dark:text-[#A7B0C0] dark:hover:text-white transition-colors"
            title="Funga"
          >
            <X className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
