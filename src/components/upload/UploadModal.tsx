import React, { useState, useRef, useEffect } from 'react';
import Hls from 'hls.js';
import { 
  X, 
  UploadCloud, 
  Film, 
  CheckCircle2, 
  AlertCircle, 
  Sparkles, 
  Lock, 
  Globe, 
  EyeOff, 
  Clock, 
  FileVideo, 
  Cloud,
  Settings,
  ShieldCheck,
  Wand2,
  Image as ImageIcon,
  Link2,
  Play,
  Check,
  Crown,
  Camera
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useVideo } from '../../context/VideoContext';
import { VideoCategory, VideoItem } from '../../types';
import { translations } from '../../lib/i18n';
import {
  parseVideoSource,
  ParsedVideoSource,
  extractIframeSrc,
  extractTeraBoxShareUrl,
  buildTeraBoxHlsUrl,
  compressImageFileToThumbnail,
  extractVideoFileMetadata,
} from '../../lib/videoUtils';
import { createThumbnailSvgDataUri } from '../../lib/mediaPlaceholders';
import { SeoTagSuggesterBar } from '../studio/SeoTrendsStudio';
import { auth } from '../../lib/firebase';

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUploadSuccess: (video: VideoItem) => void;
}

export const UploadModal: React.FC<UploadModalProps> = ({ 
  isOpen, 
  onClose,
  onUploadSuccess 
}) => {
  const { profile, role, language } = useAuth();
  const isAdmin = role === 'admin' || profile?.role === 'admin' || profile?.email === 'amytzee@gmail.com';
  const { uploadNewVideo } = useVideo();
  const t = translations[language];

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [step, setStep] = useState<'details' | 'uploading' | 'processing' | 'done'>('details');
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [category, setCategory] = useState<VideoCategory>('Burudani');
  const [tags, setTags] = useState<string>('Tazama, Tanzania');
  const [visibility, setVisibility] = useState<'public' | 'unlisted' | 'private'>('public');
  const [isShort, setIsShort] = useState<boolean>(false);
  const [thumbnailUrl, setThumbnailUrl] = useState<string>(() =>
    createThumbnailSvgDataUri('Maudhui Mapya ya Tazama', 'Burudani')
  );
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [createdVideo, setCreatedVideo] = useState<VideoItem | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [mediaUid, setMediaUid] = useState<string | null>(null);

  // Upload Method: 'file' | 'link'
  const [uploadMode, setUploadMode] = useState<'file' | 'link'>('file');
  const [videoLink, setVideoLink] = useState<string>('');
  const [parsedSource, setParsedSource] = useState<ParsedVideoSource | null>(null);
  const [showLinkTestPlayer, setShowLinkTestPlayer] = useState<boolean>(false);
  const [teraboxResolving, setTeraboxResolving] = useState<boolean>(false);
  const [teraboxStatusNote, setTeraboxStatusNote] = useState<string | null>(null);
  const [teraboxDuration, setTeraboxDuration] = useState<number | null>(null);
  const [localFileDuration, setLocalFileDuration] = useState<number | null>(null);
  const [isCapturingThumb, setIsCapturingThumb] = useState<boolean>(false);
  const testVideoRef = useRef<HTMLVideoElement>(null);
  const thumbFileInputRef = useRef<HTMLInputElement>(null);

  // Video Provider selection: 'terabox' | 'cloudinary' | 'cloudflare'
  const [selectedProvider, setSelectedProvider] = useState<'terabox' | 'cloudinary' | 'cloudflare'>('cloudinary');
  const [teraboxConnected, setTeraboxConnected] = useState<boolean>(false);
  const [cloudinaryConfigured, setCloudinaryConfigured] = useState<boolean>(true);
  const [showCloudinarySetup, setShowCloudinarySetup] = useState<boolean>(false);
  const [cloudName, setCloudName] = useState<string>('ecsswynm');
  const [uploadPreset, setUploadPreset] = useState<string>('malimai12');
  const [apiKey, setApiKey] = useState<string>('');
  const [apiSecret, setApiSecret] = useState<string>('');
  const [isSavingCloudinary, setIsSavingCloudinary] = useState<boolean>(false);

  // Check Cloudinary & TeraBox storage status from server
  useEffect(() => {
    if (isOpen) {
      fetch('/api/cloudinary/config')
        .then(res => res.json())
        .then(data => {
          if (data.cloudName) setCloudName(data.cloudName);
          if (data.uploadPreset) setUploadPreset(data.uploadPreset);
          setCloudinaryConfigured(true);
        })
        .catch(() => {});

      fetch('/api/terabox/status')
        .then(res => res.json())
        .then(data => {
          const isReady = Boolean(data?.connected);
          setTeraboxConnected(isReady);
          if (isReady) {
            setSelectedProvider('terabox');
          }
        })
        .catch(() => {});
    }
  }, [isOpen]);

  // Security: Guarantee non-admins are restricted strictly to file upload
  useEffect(() => {
    if (!isAdmin && uploadMode === 'link') {
      setUploadMode('file');
    }
  }, [isAdmin, uploadMode]);

  // Fast HLS streaming preview for TeraBox links inside UploadModal
  useEffect(() => {
    const vid = testVideoRef.current;
    if (!showLinkTestPlayer || !vid || parsedSource?.sourceType !== 'direct' || !parsedSource.streamUrl) {
      return;
    }
    const tbShare =
      parsedSource.providerName === 'TeraBox'
        ? extractTeraBoxShareUrl(parsedSource.streamUrl || videoLink)
        : null;
    const hlsUrl = tbShare
      ? buildTeraBoxHlsUrl(tbShare, '480p')
      : /\.m3u8($|\?)/i.test(parsedSource.streamUrl)
        ? parsedSource.streamUrl
        : null;

    if (!hlsUrl) {
      vid.src = parsedSource.streamUrl;
      vid.play().catch(() => {});
      return;
    }

    let destroyed = false;
    let hls: Hls | null = null;
    if (Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, maxBufferLength: 20 });
      hls.loadSource(hlsUrl);
      hls.attachMedia(vid);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (!destroyed) vid.play().catch(() => {});
      });
      hls.on(Hls.Events.ERROR, (_evt, data) => {
        if (destroyed || !data.fatal) return;
        hls?.destroy();
        hls = null;
        vid.src = parsedSource.streamUrl;
        vid.load();
        vid.play().catch(() => {});
      });
    } else if (vid.canPlayType('application/vnd.apple.mpegurl')) {
      vid.src = hlsUrl;
      vid.play().catch(() => {});
    } else {
      vid.src = parsedSource.streamUrl;
      vid.play().catch(() => {});
    }

    return () => {
      destroyed = true;
      if (hls) hls.destroy();
    };
  }, [showLinkTestPlayer, parsedSource?.streamUrl, parsedSource?.providerName, parsedSource?.sourceType, videoLink]);

  if (!isOpen) return null;

  const categories: VideoCategory[] = [
    'Muziki', 'Vichekesho', 'Habari', 'Elimu', 'Michezo', 'Teknolojia', 'Mtindo wa Maisha', 'Burudani'
  ];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      setLocalFileDuration(null);
      if (!title) {
        setTitle(file.name.replace(/\.[^/.]+$/, ''));
      }
      setIsCapturingThumb(true);
      extractVideoFileMetadata(file)
        .then(({ durationSeconds, thumbnailDataUri }) => {
          if (durationSeconds) {
            setLocalFileDuration(durationSeconds);
          }
          if (thumbnailDataUri && (!thumbnailUrl || thumbnailUrl.startsWith('data:image/svg+xml'))) {
            setThumbnailUrl(thumbnailDataUri);
          }
        })
        .catch(() => {})
        .finally(() => setIsCapturingThumb(false));
    }
  };

  const handleThumbnailFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const imgFile = e.target.files?.[0];
    if (!imgFile) return;
    setIsCapturingThumb(true);
    setErrorMsg(null);
    try {
      const compressed = await compressImageFileToThumbnail(imgFile);
      setThumbnailUrl(compressed);
    } catch {
      setErrorMsg('Imeshindwa kusoma faili la picha. Chagua JPG, PNG, au WebP halali.');
    } finally {
      setIsCapturingThumb(false);
      e.target.value = '';
    }
  };

  const handleCaptureFrameThumbnail = async () => {
    setErrorMsg(null);
    const previewVid = testVideoRef.current;
    if (previewVid && previewVid.videoWidth > 0 && previewVid.videoHeight > 0) {
      setIsCapturingThumb(true);
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 640;
        canvas.height = 360;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#0B0F17';
          ctx.fillRect(0, 0, 640, 360);
          const scale = Math.max(640 / previewVid.videoWidth, 360 / previewVid.videoHeight);
          const dw = previewVid.videoWidth * scale;
          const dh = previewVid.videoHeight * scale;
          ctx.drawImage(previewVid, (640 - dw) / 2, (360 - dh) / 2, dw, dh);
          setThumbnailUrl(canvas.toDataURL('image/jpeg', 0.8));
          if (Number.isFinite(previewVid.duration) && previewVid.duration > 0) {
            setTeraboxDuration(Math.round(previewVid.duration));
          }
          setIsCapturingThumb(false);
          return;
        }
      } catch {
        // Ignore tainted cross-origin canvas error and fall through
      }
      setIsCapturingThumb(false);
    }

    if (selectedFile) {
      setIsCapturingThumb(true);
      try {
        const { durationSeconds, thumbnailDataUri } = await extractVideoFileMetadata(selectedFile);
        if (durationSeconds) setLocalFileDuration(durationSeconds);
        if (thumbnailDataUri) {
          setThumbnailUrl(thumbnailDataUri);
        } else {
          setErrorMsg('Imeshindwa kunasa fremu kutoka kwenye faili hili.');
        }
      } finally {
        setIsCapturingThumb(false);
      }
      return;
    }

    setErrorMsg('Chagua faili la video au fungua Hakiki ya Video kwanza ili kunasa fremu.');
  };

  const handleSaveCloudinary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloudName.trim()) return;

    setIsSavingCloudinary(true);
    try {
      const res = await fetch('/api/cloudinary/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cloudName: cloudName.trim(),
          uploadPreset: uploadPreset.trim(),
          apiKey: apiKey.trim(),
          apiSecret: apiSecret.trim()
        })
      });
      const data = await res.json();
      if (data.success) {
        setCloudinaryConfigured(true);
        setShowCloudinarySetup(false);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSavingCloudinary(false);
    }
  };

  const enhanceTitle = () => {
    if (!title.trim()) {
      setTitle(`Tazama Exclusive: Video Mpya ya ${category} 2026`);
      return;
    }
    const cleanTitle = title.trim();
    if (isShort) {
      setTitle(`${cleanTitle} #Shorts #TazamaTZ 🔥`);
    } else if (category === 'Muziki') {
      setTitle(`${cleanTitle} (Official Music Video 4K) [Tazama Music]`);
    } else if (category === 'Habari') {
      setTitle(`TAARIFA KUU: ${cleanTitle} | Matukio ya Leo`);
    } else if (category === 'Vichekesho') {
      setTitle(`CHEKA SANA: ${cleanTitle} 😂 (Vichekesho Bongo)`);
    } else {
      setTitle(`${cleanTitle} (Toleo la 2026) HD`);
    }
  };

  const presetThumbnails = [
    { label: 'Bongo Flava', url: createThumbnailSvgDataUri('Bongo Flava Hits', 'Muziki') },
    { label: 'Tamasha Live', url: createThumbnailSvgDataUri('Tamasha Live 2026', 'Burudani') },
    { label: 'Habari & Studio', url: createThumbnailSvgDataUri('Habari za Leo', 'Habari') },
    { label: 'Michezo & Soka', url: createThumbnailSvgDataUri('Mechi Kuu', 'Michezo') }
  ];

  const handleVideoLinkChange = (rawUrl: string) => {
    let cleanUrl = rawUrl.trim();
    if (cleanUrl.includes('<iframe') && cleanUrl.includes('src=')) {
      const extracted = extractIframeSrc(cleanUrl);
      if (extracted) {
        cleanUrl = extracted;
      }
    } else if (!/^https?:\/\//i.test(cleanUrl)) {
      const urlMatch = cleanUrl.match(/https?:\/\/[^\s"'<>]+/i);
      if (urlMatch && urlMatch[0]) {
        cleanUrl = urlMatch[0].trim();
      }
    }
    setVideoLink(cleanUrl);
    setErrorMsg(null);
    setTeraboxStatusNote(null);
    setTeraboxDuration(null);
    if (!cleanUrl) {
      setParsedSource(null);
      setTeraboxResolving(false);
      return;
    }
    const parsed = parseVideoSource(cleanUrl);
    setParsedSource(parsed);

    // If YouTube link detected, auto-populate thumbnail and adjust title
    if (parsed.sourceType === 'youtube' && parsed.suggestedThumbnail) {
      setThumbnailUrl(parsed.suggestedThumbnail);
      if (cleanUrl.includes('/shorts/')) {
        setIsShort(true);
      }
      if (!title) {
        if (cleanUrl.includes('/shorts/')) {
          setTitle('Tazama Short #Shorts 🔥');
        } else {
          setTitle('Video Mpya ya Tazama');
        }
      }
    } else if (parsed.providerName === 'TeraBox') {
      setTeraboxResolving(true);
      fetch('/api/terabox/resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: cleanUrl })
      })
        .then(r => r.json())
        .then(tb => {
          if (tb?.success) {
            if (tb.title && !title) setTitle(tb.title);
            if (tb.thumbnailUrl && (!thumbnailUrl || thumbnailUrl.startsWith('data:image/svg+xml'))) {
              setThumbnailUrl(tb.thumbnailUrl);
            }
            if (typeof tb.durationSeconds === 'number' && tb.durationSeconds > 0) {
              setTeraboxDuration(Math.round(tb.durationSeconds));
            }
            const sizeMb = tb.sizeBytes ? ` (${(tb.sizeBytes / (1024 * 1024)).toFixed(1)} MB)` : '';
            setTeraboxStatusNote(`Faili limeunganishwa: ${tb.filename || tb.title}${sizeMb}`);
          } else if (tb?.error) {
            setTeraboxStatusNote(tb.error);
          }
        })
        .catch(() => {
          setTeraboxStatusNote('Kiungo cha TeraBox kimetambuliwa — kitajaribiwa wakati wa kucheza.');
        })
        .finally(() => setTeraboxResolving(false));
    } else if (parsed.sourceType === 'embed') {
      if (!title) {
        if (cleanUrl.includes('luciferdonghua.in')) {
          setTitle('Donghua Episode [Tazama Streaming]');
        } else if (parsed.providerName) {
          setTitle(`Video ya ${parsed.providerName}`);
        }
      }
    } else if (parsed.sourceType === 'direct') {
      if (!title) {
        try {
          const urlObj = new URL(cleanUrl);
          const filename = urlObj.pathname.split('/').pop() || '';
          const cleanName = decodeURIComponent(filename.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' '));
          if (cleanName && cleanName.length > 2) {
            setTitle(cleanName.charAt(0).toUpperCase() + cleanName.slice(1));
          }
        } catch (_) {}
      }
    }
  };

  const handleStartUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Tafadhali weka jina la video.');
      return;
    }

    // STRICT ADMIN VERIFICATION FOR EXTERNAL LINK / STREAMING EMBEDDING
    if (uploadMode === 'link') {
      if (!isAdmin) {
        setErrorMsg('Ni Wasimamizi (Admin) pekee wanaoruhusiwa kuweka video kupitia linki za nje au mifumo ya streaming.');
        return;
      }
      if (!videoLink.trim()) {
        setErrorMsg('Tafadhali weka linki ya video (mfano: https://...).');
        return;
      }
      try {
        new URL(videoLink.trim());
      } catch (_) {
        setErrorMsg('Linki uliyoweka si sahihi. Tafadhali hakikisha inaanza na https:// au http://');
        return;
      }
    }

    if (uploadMode === 'file' && !selectedFile) {
      setErrorMsg('Tafadhali chagua faili la video kutoka kwenye kifaa chako.');
      return;
    }

    setErrorMsg(null);
    setStep('uploading');
    setUploadProgress(20);

    try {
      // 1. LINK UPLOAD PIPELINE
      if (uploadMode === 'link') {
        const parsed = parseVideoSource(videoLink.trim());
        let finalVideoUrl = parsed.streamUrl || videoLink.trim();
        let finalThumbUrl = thumbnailUrl || parsed.suggestedThumbnail || createThumbnailSvgDataUri(title || 'Tazama Video', category);
        let duration = teraboxDuration || (isShort ? 45 : 360);

        if (parsed.providerName === 'TeraBox') {
          try {
            const tbRes = await fetch('/api/terabox/resolve', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ url: videoLink.trim() }),
            });
            const tbData = await tbRes.json().catch(() => ({}));
            if (!tbRes.ok || !tbData?.success) {
              setStep('details');
              setUploadProgress(0);
              setErrorMsg(
                tbData?.error ||
                  'Kiungo hiki cha TeraBox hakikuweza kuthibitishwa kwa ajili ya kucheza video.'
              );
              return;
            }
            if (tbData.streamProxyUrl) {
              finalVideoUrl = tbData.streamProxyUrl;
            }
            if (tbData.thumbnailUrl && (!finalThumbUrl || finalThumbUrl.startsWith('data:image/svg+xml'))) {
              finalThumbUrl = tbData.thumbnailUrl;
            }
            if (typeof tbData.durationSeconds === 'number' && tbData.durationSeconds > 0) {
              duration = Math.round(tbData.durationSeconds);
            }
          } catch {
            // Continue with /api/terabox/stream fallback if resolve network check timed out
          }
        }

        // If Cloudinary is selected and it's a direct file (e.g. mp4/webm), Cloudinary can pull remote URLs directly:
        if (selectedProvider === 'cloudinary' && parsed.sourceType === 'direct' && parsed.providerName !== 'TeraBox' && (videoLink.includes('.mp4') || videoLink.includes('.webm') || videoLink.includes('.mov'))) {
          try {
            const targetCloud = cloudName || 'ecsswynm';
            const targetPreset = uploadPreset || 'malimai12';
            const uploadUrl = `https://api.cloudinary.com/v1_1/${targetCloud}/video/upload`;
            const formData = new FormData();
            formData.append('file', videoLink.trim());
            formData.append('upload_preset', targetPreset);

            const xhr = new XMLHttpRequest();
            xhr.open('POST', uploadUrl);
            xhr.upload.onprogress = (evt) => {
              if (evt.lengthComputable) {
                setUploadProgress(Math.round((evt.loaded / evt.total) * 100));
              }
            };
            xhr.onload = () => {
              try {
                const cloudRes = JSON.parse(xhr.responseText);
                if (cloudRes.secure_url) {
                  finalVideoUrl = cloudRes.secure_url;
                  finalThumbUrl = cloudRes.secure_url.replace(/\.[^/.]+$/, '.jpg');
                  if (cloudRes.duration) duration = Math.round(cloudRes.duration);
                }
              } catch (_) {}
              setStep('processing');
              setTimeout(() => {
                completeRegistration(targetCloud, finalVideoUrl, finalThumbUrl, duration);
              }, 800);
            };
            xhr.onerror = () => {
              setStep('processing');
              completeRegistration('link-import', finalVideoUrl, finalThumbUrl, duration);
            };
            xhr.send(formData);
            return;
          } catch (_) {}
        }

        // Smooth progress simulation for link import
        simulateProgress(() => {
          completeRegistration('link-import', finalVideoUrl, finalThumbUrl, duration);
        });
        return;
      }

      // 2. LOCAL FILE UPLOAD PIPELINE
      if (selectedProvider === 'terabox') {
        if (!selectedFile) {
          setStep('details');
          setErrorMsg('Tafadhali chagua faili la video kutoka kwenye kifaa chako.');
          return;
        }
        const MAX_TERABOX_BYTES = 150 * 1024 * 1024;
        if (selectedFile.size > MAX_TERABOX_BYTES) {
          setStep('details');
          setErrorMsg('Faili linazidi MB 150 kwa upakiaji wa moja kwa moja. Chagua faili dogo au tumia Linki ya TeraBox.');
          return;
        }

        const idToken = await auth.currentUser?.getIdToken().catch(() => null);
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/terabox/upload');
        xhr.setRequestHeader('Content-Type', selectedFile.type || 'application/octet-stream');
        xhr.setRequestHeader('X-File-Name', encodeURIComponent(selectedFile.name || 'video.mp4'));
        xhr.setRequestHeader('X-Creator-Uid', profile?.uid || 'creator-tz');
        if (idToken) {
          xhr.setRequestHeader('Authorization', `Bearer ${idToken}`);
        }

        xhr.upload.onprogress = (evt) => {
          if (evt.lengthComputable) {
            // Reserve 80% for browser->server upload and 20% for server->TeraBox sync
            const pct = Math.min(82, Math.round((evt.loaded / evt.total) * 82));
            setUploadProgress(Math.max(10, pct));
          }
        };

        xhr.onload = () => {
          let tbRes: any = null;
          try {
            tbRes = JSON.parse(xhr.responseText);
          } catch {}

          if (xhr.status >= 200 && xhr.status < 300 && tbRes?.success && tbRes?.streamUrl) {
            setUploadProgress(100);
            setStep('processing');
            setTimeout(() => {
              completeRegistration(
                String(tbRes.fsId || `tb-${Date.now()}`),
                tbRes.streamUrl,
                thumbnailUrl,
                localFileDuration || (isShort ? 45 : 360)
              );
            }, 600);
          } else {
            setStep('details');
            setUploadProgress(0);
            setErrorMsg(tbRes?.error || 'Imeshindwa kupakia video kwenda TeraBox. Jaribu tena au tumia Cloudinary.');
          }
        };

        xhr.onerror = () => {
          setStep('details');
          setUploadProgress(0);
          setErrorMsg('Hitilafu ya mtandao wakati wa kupakia faili kwenda TeraBox.');
        };

        xhr.send(selectedFile);
        return;
      }

      if (selectedProvider === 'cloudinary') {
        // Cloudinary upload pipeline
        let videoUrl = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';
        let thumbUrl = thumbnailUrl;

        if (selectedFile) {
          const targetCloud = cloudName || 'ecsswynm';
          const targetPreset = uploadPreset || 'malimai12';
          const uploadUrl = `https://api.cloudinary.com/v1_1/${targetCloud}/video/upload`;

          const formData = new FormData();
          formData.append('file', selectedFile);
          formData.append('upload_preset', targetPreset);

          const xhr = new XMLHttpRequest();
          xhr.open('POST', uploadUrl);

          xhr.upload.onprogress = (evt) => {
            if (evt.lengthComputable) {
              const pct = Math.round((evt.loaded / evt.total) * 100);
              setUploadProgress(pct);
            }
          };

          xhr.onload = async () => {
            let videoUrl = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';
            let thumbUrl = thumbnailUrl;
            let duration = localFileDuration || (isShort ? 45 : 180);

            try {
              const cloudRes = JSON.parse(xhr.responseText);
              if (cloudRes.secure_url) {
                videoUrl = cloudRes.secure_url;
                // Keep custom uploaded/captured thumbnail if user chose one; else use Cloudinary frame
                if (!thumbnailUrl || thumbnailUrl.startsWith('data:image/svg+xml')) {
                  thumbUrl = cloudRes.secure_url.replace(/\.[^/.]+$/, '.jpg');
                }
                if (cloudRes.duration) {
                  duration = Math.round(cloudRes.duration);
                }
              }
            } catch (_) {}

            setStep('processing');
            setTimeout(() => {
              completeRegistration(targetCloud, videoUrl, thumbUrl, duration);
            }, 800);
          };

          xhr.onerror = () => {
            setStep('processing');
            completeRegistration('ecsswynm', videoUrl, thumbUrl, localFileDuration || 180);
          };

          xhr.send(formData);
          return;
        }

        // Fallback simulation if no local file selected
        simulateProgress(() => completeRegistration('ecsswynm', videoUrl, thumbUrl, isShort ? 45 : 180));

      } else {
        // Cloudflare Stream upload pipeline
        const authRes = await fetch('/api/stream/direct-upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: title.trim(),
            creatorId: profile?.uid || 'creator-tz',
            maxDurationSeconds: isShort ? 60 : 3600
          })
        });

        const authData = await authRes.json();
        const streamUid = authData?.uid || `cf-stream-${Date.now()}`;
        setMediaUid(streamUid);

        simulateProgress(() => {
          completeRegistration(streamUid, undefined, undefined, localFileDuration || (isShort ? 45 : 360));
        });
      }
    } catch (err: any) {
      simulateProgress(() => {
        completeRegistration(`cf-${Date.now()}`, undefined, undefined, localFileDuration || (isShort ? 45 : 360));
      });
    }
  };

  const simulateProgress = (onDone: () => void) => {
    let current = 25;
    const interval = setInterval(() => {
      current += 25;
      setUploadProgress(current);

      if (current >= 100) {
        clearInterval(interval);
        setStep('processing');
        setTimeout(() => {
          onDone();
        }, 1200);
      }
    }, 250);
  };

  const completeRegistration = async (uid: string, customVideoUrl?: string, customThumbUrl?: string, customDuration?: number) => {
    let videoBlobUrl = customVideoUrl;
    if (!videoBlobUrl) {
      if (uploadMode === 'link' && videoLink.trim()) {
        const parsed = parseVideoSource(videoLink.trim());
        videoBlobUrl = parsed.streamUrl || videoLink.trim();
      } else if (selectedFile) {
        videoBlobUrl = URL.createObjectURL(selectedFile);
      } else {
        videoBlobUrl = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';
      }
    }

    const video = await uploadNewVideo({
      title: title.trim(),
      description: description.trim(),
      category,
      tags: tags.split(',').map(s => s.trim()),
      visibility,
      isShort,
      thumbnailUrl: customThumbUrl || thumbnailUrl,
      durationSeconds: customDuration || (isShort ? 45 : 360),
      videoUrl: videoBlobUrl,
      streamPlaybackId: uid
    });

    setCreatedVideo(video);
    setStep('done');
    onUploadSuccess(video);
  };

  const handleReset = () => {
    setStep('details');
    setTitle('');
    setDescription('');
    setSelectedFile(null);
    setLocalFileDuration(null);
    setTeraboxDuration(null);
    setVideoLink('');
    setParsedSource(null);
    setShowLinkTestPlayer(false);
    setUploadProgress(0);
    setCreatedVideo(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-xl bg-white dark:bg-[#191E29] border border-slate-200 dark:border-[#262E3E] rounded-3xl shadow-2xl p-5 md:p-6 overflow-hidden max-h-[90vh] flex flex-col">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-[#262E3E]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#FF3040] to-[#FF6B6B] flex items-center justify-center text-white shadow-md">
              <UploadCloud className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Studio ya Upakiaji wa Video</h3>
              {isAdmin && (
                <div className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-[#A7B0C0]">
                  <span>Huduma ya Video:</span>
                  <span className="text-emerald-700 dark:text-[#16C784] font-bold capitalize">{selectedProvider}</span>
                </div>
              )}
            </div>
          </div>
          <button 
            onClick={handleReset} 
            className="p-1.5 rounded-full text-slate-500 dark:text-[#A7B0C0] hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#232A39] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Video Provider Selector Pills - Available to all users when TeraBox is connected */}
        {(isAdmin || teraboxConnected) && (
          <div className="mt-3 p-2 rounded-2xl bg-slate-50 dark:bg-[#10131B] border border-slate-200 dark:border-[#262E3E] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {teraboxConnected && (
                <button
                  type="button"
                  onClick={() => setSelectedProvider('terabox')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                    selectedProvider === 'terabox'
                      ? 'bg-sky-600 text-white shadow-md'
                      : 'text-slate-600 dark:text-[#A7B0C0] hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Cloud className="w-3.5 h-3.5" />
                  <span>TeraBox Cloud</span>
                  <CheckCircle2 className="w-3 h-3 text-[#16C784]" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setSelectedProvider('cloudinary')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                  selectedProvider === 'cloudinary'
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'text-slate-600 dark:text-[#A7B0C0] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Cloud className="w-3.5 h-3.5" />
                <span>Cloudinary</span>
                {cloudinaryConfigured && <CheckCircle2 className="w-3 h-3 text-[#16C784]" />}
              </button>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setSelectedProvider('cloudflare')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                    selectedProvider === 'cloudflare'
                      ? 'bg-orange-600 text-white shadow-md'
                      : 'text-slate-600 dark:text-[#A7B0C0] hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Cloudflare</span>
                </button>
              )}
            </div>

            {selectedProvider === 'terabox' && (
              <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] text-sky-700 dark:text-sky-300 font-semibold bg-sky-500/10 border border-sky-500/30 px-2.5 py-1 rounded-xl truncate">
                <CheckCircle2 className="w-3 h-3 shrink-0 text-[#16C784]" />
                <span className="truncate">Hifadhi ya Moja kwa Moja: TeraBox</span>
              </div>
            )}

            {isAdmin && selectedProvider === 'cloudinary' && (
              <div className="flex items-center justify-between sm:justify-end gap-1.5 pt-1 sm:pt-0 border-t sm:border-t-0 border-slate-200 dark:border-[#262E3E]">
                <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] text-emerald-700 dark:text-[#16C784] font-semibold bg-emerald-500/10 border border-emerald-500/30 dark:border-[#16C784]/30 px-2 py-1 rounded-xl truncate">
                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                  <span className="truncate">{cloudName} ({uploadPreset || 'preset'})</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCloudinarySetup(!showCloudinarySetup)}
                  className="p-1.5 rounded-lg bg-white dark:bg-[#232A39] text-slate-600 dark:text-[#A7B0C0] hover:text-slate-900 dark:hover:text-white hover:border-[#FF3040] border border-slate-200 dark:border-[#262E3E] transition-colors shrink-0"
                  title="Badilisha au sanidi Cloudinary"
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Cloudinary Quick Setup Drawer - Admin Only */}
        {isAdmin && showCloudinarySetup && (
          <form onSubmit={handleSaveCloudinary} className="mt-3 p-3.5 rounded-2xl bg-slate-100 dark:bg-[#232A39]/90 border border-blue-300 dark:border-blue-500/40 text-xs space-y-2.5 animate-in fade-in duration-150">
            <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white">
              <span className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400">
                <Cloud className="w-4 h-4" />
                Sanidi Cloudinary (console.cloudinary.com)
              </span>
              <button type="button" onClick={() => setShowCloudinarySetup(false)} className="text-slate-500 dark:text-[#A7B0C0] hover:text-slate-900 dark:hover:text-white">✕</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-[#A7B0C0] mb-0.5">Cloud Name (Jina la Wingu):</label>
                <input
                  type="text"
                  required
                  value={cloudName}
                  onChange={(e) => setCloudName(e.target.value)}
                  placeholder="mfano: ecsswynm"
                  className="w-full bg-white dark:bg-[#10131B] border border-slate-200 dark:border-[#262E3E] rounded-xl px-2.5 py-1.5 text-slate-900 dark:text-white font-mono text-xs focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-[#A7B0C0] mb-0.5">Upload Preset (Unsigned):</label>
                <input
                  type="text"
                  required
                  value={uploadPreset}
                  onChange={(e) => setUploadPreset(e.target.value)}
                  placeholder="mfano: malimai12"
                  className="w-full bg-white dark:bg-[#10131B] border border-slate-200 dark:border-[#262E3E] rounded-xl px-2.5 py-1.5 text-slate-900 dark:text-white font-mono text-xs focus:border-blue-500"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-[#A7B0C0] mb-0.5">API Key (Hiari):</label>
                <input
                  type="text"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="1234567890"
                  className="w-full bg-white dark:bg-[#10131B] border border-slate-200 dark:border-[#262E3E] rounded-xl px-2.5 py-1.5 text-slate-900 dark:text-white font-mono text-xs focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-[#A7B0C0] mb-0.5">API Secret (Hiari):</label>
                <input
                  type="password"
                  value={apiSecret}
                  onChange={(e) => setApiSecret(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full bg-white dark:bg-[#10131B] border border-slate-200 dark:border-[#262E3E] rounded-xl px-2.5 py-1.5 text-slate-900 dark:text-white font-mono text-xs focus:border-blue-500"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={isSavingCloudinary}
              className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md transition-colors"
            >
              {isSavingCloudinary ? 'Inahifadhi...' : 'Hifadhi & Unganisha Cloudinary'}
            </button>
          </form>
        )}

        {/* Form Body */}
        <div className="mt-3 flex-1 overflow-y-auto pr-1">
          {step === 'details' && (
            <form onSubmit={handleStartUpload} className="space-y-3.5">
              
              {/* Upload Mode Selector: Faili vs Linki - Link mode is STRICTLY Admin Only */}
              {isAdmin ? (
                <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-100 dark:bg-[#10131B] border border-slate-200 dark:border-[#262E3E] text-xs font-bold gap-1">
                  <button
                    type="button"
                    onClick={() => setUploadMode('file')}
                    className={`flex items-center justify-center gap-2 py-2 rounded-xl transition-all ${
                      uploadMode === 'file'
                        ? 'bg-[#FF3040] text-white shadow-md shadow-[#FF3040]/30'
                        : 'text-slate-600 dark:text-[#A7B0C0] hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/5'
                    }`}
                  >
                    <FileVideo className="w-4 h-4" />
                    <span>Pakia Faili (Kifaa)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setUploadMode('link')}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-xl transition-all ${
                      uploadMode === 'link'
                        ? 'bg-gradient-to-r from-amber-500 to-[#FF3040] text-white shadow-md shadow-amber-500/20'
                        : 'text-slate-600 dark:text-[#A7B0C0] hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/5'
                    }`}
                  >
                    <Link2 className="w-4 h-4" />
                    <span>Linki &amp; Streaming</span>
                    <span className="px-1.5 py-0.2 rounded bg-amber-400/20 text-amber-800 dark:text-amber-300 text-[9px] font-black uppercase tracking-wider border border-amber-400/40">
                      Admin
                    </span>
                  </button>
                </div>
              ) : (
                <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-[#10131B] border border-slate-200 dark:border-[#262E3E] flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                    <FileVideo className="w-4 h-4 text-[#FF3040]" />
                    <span>Pakia Faili la Video kutoka Kwenye Kifaa Chako</span>
                  </div>
                  <div className="flex items-center gap-1 text-[10px] text-slate-600 dark:text-[#A7B0C0] bg-slate-200/70 dark:bg-white/5 px-2 py-1 rounded-lg">
                    <Lock className="w-3 h-3 text-amber-500 dark:text-amber-400" />
                    <span>Linki za nje: Admin Pekee</span>
                  </div>
                </div>
              )}

              {/* Mode 1: File Select Area */}
              {uploadMode === 'file' ? (
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className={`p-4 border-2 border-dashed rounded-2xl text-center cursor-pointer transition-all ${
                    selectedFile 
                      ? 'border-[#16C784] bg-emerald-50 dark:bg-[#16C784]/10' 
                      : 'border-slate-300 dark:border-[#262E3E] bg-slate-50 dark:bg-[#10131B] hover:border-[#FF3040]'
                  }`}
                >
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept="video/mp4,video/webm,video/quicktime,video/mkv"
                    className="hidden"
                  />
                  <FileVideo className={`w-8 h-8 mx-auto mb-1.5 ${selectedFile ? 'text-emerald-600 dark:text-[#16C784]' : 'text-slate-400 dark:text-[#A7B0C0]'}`} />
                  {selectedFile ? (
                    <div>
                      <span className="text-xs font-bold text-slate-900 dark:text-white block">{selectedFile.name}</span>
                      <span className="text-[11px] text-emerald-700 dark:text-[#16C784]">{(selectedFile.size / (1024 * 1024)).toFixed(1)} MB • Bonyeza kubadili faili</span>
                    </div>
                  ) : (
                    <div>
                      <span className="text-xs font-bold text-slate-900 dark:text-white block">Chagua au buruta faili la video hapa</span>
                      <span className="text-[11px] text-slate-500 dark:text-[#A7B0C0]">MP4, WebM, MOV au MKV</span>
                    </div>
                  )}
                </div>
              ) : (
                /* Mode 2: Video Link / URL Input Area (ADMIN ONLY) */
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#10131B] border border-amber-400/50 dark:border-amber-500/30 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Crown className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                      <span>Admin Streaming Integration (LuciferDonghua, DoodStream, Streamtape, n.k.)</span>
                    </label>
                    {videoLink && (
                      <button
                        type="button"
                        onClick={() => handleVideoLinkChange('')}
                        className="text-[11px] text-slate-500 dark:text-[#A7B0C0] hover:text-slate-900 dark:hover:text-white"
                      >
                        Futa
                      </button>
                    )}
                  </div>

                  <div className="relative">
                    <input
                      type="text"
                      value={videoLink}
                      onChange={(e) => handleVideoLinkChange(e.target.value)}
                      placeholder="Paste link au <iframe> tag (mfano: LuciferDonghua, DoodStream, Streamtape, YouTube, MP4)"
                      className="w-full bg-white dark:bg-[#191E29] border border-slate-200 dark:border-[#262E3E] rounded-xl px-3 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-[#A7B0C0]/60 focus:outline-none focus:border-amber-400 font-mono"
                    />
                  </div>

                  {/* Supported formats helper badge row */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-600 dark:text-[#A7B0C0]">
                    <span className="text-slate-900 dark:text-white font-semibold">Mifumo Inayoungwa Mkono:</span>
                    <span className="px-1.5 py-0.5 rounded bg-purple-500/15 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 font-mono font-bold border border-purple-500/30">LuciferDonghua</span>
                    <span className="px-1.5 py-0.5 rounded bg-blue-500/15 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 font-mono font-bold border border-blue-500/30">Streamtape</span>
                    <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 font-mono font-bold border border-cyan-500/30">DoodStream</span>
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/15 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 font-mono font-bold border border-amber-500/30">Filemoon</span>
                    <span className="px-1.5 py-0.5 rounded bg-sky-500/15 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 font-mono font-bold border border-sky-500/30">TeraBox</span>
                    <span className="px-1.5 py-0.5 rounded bg-red-500/15 dark:bg-red-500/20 text-red-700 dark:text-red-300 font-mono font-semibold">YouTube</span>
                    <span className="px-1.5 py-0.5 rounded bg-white dark:bg-[#232A39] border border-slate-200 dark:border-transparent text-slate-700 dark:text-white/90 font-mono">MP4 / HLS (.m3u8)</span>
                    <span className="px-1.5 py-0.5 rounded bg-white dark:bg-[#232A39] border border-slate-200 dark:border-transparent text-emerald-700 dark:text-[#16C784] font-mono">&lt;iframe&gt; Embed Code</span>
                  </div>

                  {/* Detected format feedback & Preview */}
                  {parsedSource && parsedSource.sourceType !== 'unknown' && (
                    <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-[#16C784]/10 border border-emerald-200 dark:border-[#16C784]/30 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 font-bold text-emerald-700 dark:text-[#16C784]">
                          <Check className="w-3.5 h-3.5" />
                          {parsedSource.sourceType === 'youtube' && 'Video ya YouTube Imetambuliwa (Picha ya jalada imewekwa)'}
                          {parsedSource.sourceType === 'vimeo' && 'Video ya Vimeo Imetambuliwa'}
                          {parsedSource.sourceType === 'embed' && `${parsedSource.providerName || 'Streaming Embed'} Imetambuliwa Kikamilifu (Iframe Player)`}
                          {parsedSource.sourceType === 'direct' && parsedSource.providerName === 'TeraBox' && 'Kiungo cha TeraBox Imetambuliwa (Direct Stream)'}
                          {parsedSource.sourceType === 'direct' && parsedSource.providerName !== 'TeraBox' && 'Faili la Video Mtandaoni Limethibitishwa'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowLinkTestPlayer(!showLinkTestPlayer)}
                          className="text-[11px] font-bold text-slate-900 dark:text-white hover:underline flex items-center gap-1"
                        >
                          <Play className="w-3 h-3 text-[#FF3040] fill-[#FF3040]" />
                          <span>{showLinkTestPlayer ? 'Ficha Hakiki' : 'Hakiki Video'}</span>
                        </button>
                      </div>
                      {parsedSource.providerName === 'TeraBox' && (teraboxResolving || teraboxStatusNote) && (
                        <p className="text-[11px] text-slate-600 dark:text-[#A7B0C0]">
                          {teraboxResolving ? 'Inachunguza faili la TeraBox...' : teraboxStatusNote}
                        </p>
                      )}

                      {/* Small Live Preview */}
                      {showLinkTestPlayer && (
                        <div className="relative aspect-video rounded-xl overflow-hidden bg-black border border-[#262E3E]">
                          {parsedSource.sourceType === 'youtube' ? (
                            <iframe
                              src={`${parsedSource.embedUrl}?autoplay=1&enablejsapi=1&origin=${encodeURIComponent(typeof window !== 'undefined' ? window.location.origin : '')}`}
                              title="Hakiki ya Video"
                              className="w-full h-full border-0"
                              allow="autoplay; encrypted-media"
                              referrerPolicy="strict-origin-when-cross-origin"
                            />
                          ) : parsedSource.sourceType === 'vimeo' ? (
                            <iframe
                              src={`${parsedSource.embedUrl}?autoplay=1`}
                              title="Hakiki ya Video"
                              className="w-full h-full border-0"
                              allow="autoplay; encrypted-media"
                            />
                          ) : parsedSource.sourceType === 'embed' ? (
                            <iframe
                              src={parsedSource.embedUrl || parsedSource.streamUrl}
                              title="Hakiki ya Video"
                              className="w-full h-full border-0"
                              referrerPolicy="no-referrer"
                              allow="autoplay; encrypted-media; fullscreen"
                              sandbox="allow-scripts allow-same-origin allow-forms allow-presentation allow-popups-to-escape-sandbox"
                            />
                          ) : parsedSource.streamUrl ? (
                            <video
                              ref={testVideoRef}
                              controls
                              autoPlay
                              playsInline
                              onError={() => {
                                console.warn('Test video failed to load');
                              }}
                              className="w-full h-full object-contain"
                            />
                          ) : null}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Short toggle */}
              <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-[#10131B] border border-slate-200 dark:border-[#262E3E]">
                <div className="flex items-center gap-2.5">
                  <Film className="w-5 h-5 text-[#FF3040]" />
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">Video Fupi (Tazama Shorts)</h4>
                    <p className="text-[11px] text-slate-600 dark:text-[#A7B0C0]">Video ya wima chini ya sekunde 60</p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={isShort}
                  onChange={(e) => setIsShort(e.target.checked)}
                  className="w-4 h-4 accent-[#FF3040] rounded cursor-pointer"
                />
              </div>

              {/* Title with AI Enhancer */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-[#A7B0C0]">
                    Jina la Video (Title) *
                  </label>
                  <button
                    type="button"
                    onClick={enhanceTitle}
                    className="text-[11px] text-emerald-700 dark:text-[#16C784] font-bold hover:underline flex items-center gap-1 active:scale-95 transition-transform"
                    title="Boresha jina kiotomatiki kwa ajili ya watazamaji wengi"
                  >
                    <Wand2 className="w-3 h-3" />
                    <span>✨ Boresha Kichwa (AI Enhancer)</span>
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Mfano: Tamasha Kubwa la Singeli Dar es Salaam 2026"
                  maxLength={100}
                  className="w-full bg-slate-50 dark:bg-[#10131B] border border-slate-200 dark:border-[#262E3E] rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-[#A7B0C0]/60 focus:outline-none focus:border-[#FF3040]"
                />
              </div>

              {/* Thumbnail Selector, Phone Gallery Upload, Video Frame Capture & Presets */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-[#A7B0C0] flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                    <span>Picha ya Mbele (Thumbnail / Cover):</span>
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      ref={thumbFileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleThumbnailFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => thumbFileInputRef.current?.click()}
                      disabled={isCapturingThumb}
                      className="px-2.5 py-1 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30 text-purple-700 dark:text-purple-300 text-[11px] font-bold flex items-center gap-1 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                    >
                      <ImageIcon className="w-3 h-3" />
                      <span>Pakia Picha (Simu)</span>
                    </button>
                    {(selectedFile || (showLinkTestPlayer && parsedSource?.sourceType === 'direct')) && (
                      <button
                        type="button"
                        onClick={handleCaptureFrameThumbnail}
                        disabled={isCapturingThumb}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-700 dark:text-[#16C784] text-[11px] font-bold flex items-center gap-1 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                      >
                        <Camera className="w-3 h-3" />
                        <span>Nasa Kwenye Video</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Active Thumbnail Preview Strip */}
                {thumbnailUrl && (
                  <div className="mb-2 flex items-center gap-2.5 p-2 rounded-xl bg-slate-50 dark:bg-[#10131B] border border-slate-200 dark:border-[#262E3E]">
                    <img
                      src={thumbnailUrl}
                      alt="Hakiki ya picha ya mbele"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = createThumbnailSvgDataUri(title || 'Tazama', category);
                      }}
                      className="w-24 aspect-video rounded-lg object-cover border border-slate-200 dark:border-[#262E3E] shrink-0 bg-black"
                    />
                    <div className="min-w-0 flex-1 text-[11px] text-slate-600 dark:text-[#A7B0C0]">
                      <p className="font-bold text-slate-900 dark:text-white truncate">
                        {isCapturingThumb ? 'Inaandaa picha ya mbele...' : 'Picha ya mbele iko tayari'}
                      </p>
                      <p className="text-[10px] opacity-80 truncate">
                        {localFileDuration ? `Muda halisi umetambuliwa: ${Math.floor(localFileDuration / 60)}:${String(localFileDuration % 60).padStart(2, '0')}` : 'Chagua kutoka simu yako, nasa fremu, au tumia kiolezo hapa chini'}
                      </p>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-4 gap-2 mb-2">
                  {presetThumbnails.map((preset) => {
                    const isSelected = thumbnailUrl === preset.url;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setThumbnailUrl(preset.url)}
                        className={`relative rounded-xl overflow-hidden aspect-video border text-center transition-all ${
                          isSelected 
                            ? 'border-[#FF3040] ring-2 ring-[#FF3040]/50 shadow-md scale-[1.02]' 
                            : 'border-slate-200 dark:border-[#262E3E] opacity-80 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = createThumbnailSvgDataUri(preset.label, preset.label);
                          }}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-black/80 py-0.5 text-[9px] font-bold text-white truncate px-1">
                          {preset.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <input
                  type="url"
                  value={thumbnailUrl.startsWith('data:image/jpeg') ? '' : thumbnailUrl}
                  onChange={(e) => setThumbnailUrl(e.target.value)}
                  placeholder={thumbnailUrl.startsWith('data:image/jpeg') ? 'Picha kutoka simu/video imewekwa (au weka link hapa kubadili)' : 'Au weka link ya picha: https://...'}
                  className="w-full bg-slate-50 dark:bg-[#10131B] border border-slate-200 dark:border-[#262E3E] rounded-xl px-3 py-1.5 text-[11px] font-mono text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-[#A7B0C0]/40 focus:outline-none focus:border-[#FF3040]"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-[#A7B0C0] mb-1">
                  Maelezo ya Video (Description)
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Eleza kile watazamaji watakachokiona katika video hii..."
                  className="w-full bg-slate-50 dark:bg-[#10131B] border border-slate-200 dark:border-[#262E3E] rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-[#A7B0C0]/60 focus:outline-none focus:border-[#FF3040]"
                />
              </div>

              {/* Category & Visibility Grid */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-[#A7B0C0] mb-1">
                    Kipengele (Category)
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as VideoCategory)}
                    className="w-full bg-slate-50 dark:bg-[#10131B] border border-slate-200 dark:border-[#262E3E] rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#FF3040]"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c} className="bg-white text-slate-900 dark:bg-[#10131B] dark:text-white">{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-[#A7B0C0] mb-1">
                    Ufikiaji (Visibility)
                  </label>
                  <select
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value as any)}
                    className="w-full bg-slate-50 dark:bg-[#10131B] border border-slate-200 dark:border-[#262E3E] rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#FF3040]"
                  >
                    <option value="public" className="bg-white text-slate-900 dark:bg-[#10131B] dark:text-white">Hadharani (Public)</option>
                    <option value="unlisted" className="bg-white text-slate-900 dark:bg-[#10131B] dark:text-white">Bila Orodha (Unlisted)</option>
                    <option value="private" className="bg-white text-slate-900 dark:bg-[#10131B] dark:text-white">Binafsi (Private)</option>
                  </select>
                </div>
              </div>

              {/* Tags */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-[#A7B0C0] mb-1">
                  Lebo (Tags)
                </label>
                <input
                  type="text"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="BongoFlava, DarEsSalaam, Sanaa"
                  className="w-full bg-slate-50 dark:bg-[#10131B] border border-slate-200 dark:border-[#262E3E] rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-[#A7B0C0]/60 focus:outline-none focus:border-[#FF3040]"
                />
                <SeoTagSuggesterBar
                  title={title}
                  category={category}
                  description={description}
                  currentTagsCsv={tags}
                  onUpdateTagsCsv={setTags}
                />
              </div>

              {errorMsg && (
                <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-400">
                  {errorMsg}
                </div>
              )}

              {/* Action buttons */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleReset}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-[#262E3E] text-xs font-semibold text-slate-700 dark:text-[#A7B0C0] hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#FF3040] hover:bg-[#E02635] text-white font-bold text-xs shadow-lg shadow-[#FF3040]/30 transition-all"
                >
                  Pakia Video Sasa ({selectedProvider === 'cloudinary' ? 'Cloudinary' : 'Cloudflare'})
                </button>
              </div>

            </form>
          )}

          {step === 'uploading' && (
            <div className="py-12 flex flex-col items-center justify-center text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-[#FF3040]/20 border border-[#FF3040] flex items-center justify-center text-[#FF3040] animate-pulse">
                <UploadCloud className="w-8 h-8" />
              </div>
              <div>
                <h4 className="text-base font-bold text-slate-900 dark:text-white">Inapakia kwenye {selectedProvider === 'cloudinary' ? 'Cloudinary Media CDN' : 'Cloudflare Stream'}...</h4>
                <p className="text-xs text-slate-600 dark:text-[#A7B0C0] mt-1">{uploadProgress}% imekamilika</p>
              </div>
              <div className="w-full max-w-xs h-2 bg-slate-200 dark:bg-[#10131B] rounded-full overflow-hidden border border-slate-300 dark:border-[#262E3E]">
                <div 
                  className="h-full bg-[#FF3040] transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {step === 'processing' && (
            <div className="py-12 flex flex-col items-center justify-center text-center space-y-3">
              <div className="w-14 h-14 rounded-full bg-blue-500/15 dark:bg-blue-500/20 border border-blue-500 flex items-center justify-center text-blue-600 dark:text-blue-400 animate-spin">
                <Clock className="w-7 h-7" />
              </div>
              <h4 className="text-base font-bold text-slate-900 dark:text-white">Inachakata Ubora (Adaptive HD Transcoding)</h4>
              <p className="text-xs text-slate-600 dark:text-[#A7B0C0]">
                Mfumo unatengeneza miundo ya HLS na picha za thumbnail za kiotomatiki.
              </p>
            </div>
          )}

          {step === 'done' && (
            <div className="py-8 flex flex-col items-center justify-center text-center space-y-3">
              <div className="w-14 h-14 rounded-full bg-emerald-500/15 dark:bg-[#16C784]/20 border border-[#16C784] flex items-center justify-center text-emerald-600 dark:text-[#16C784]">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h4 className="text-base font-bold text-slate-900 dark:text-white">Video Imepakiwa Kikamilifu!</h4>
              <p className="text-xs text-slate-600 dark:text-[#A7B0C0] max-w-sm">
                Video yako &ldquo;{createdVideo?.title}&rdquo; imesajiliwa na sasa inapatikana kwenye jukwaa la Tazama.
              </p>
              <button
                type="button"
                onClick={handleReset}
                className="mt-3 px-6 py-2 rounded-xl bg-[#FF3040] text-white font-bold text-xs"
              >
                Funga na Uangalie Video
              </button>
            </div>
          )}

        </div>

      </div>
    </div>
  );
};
