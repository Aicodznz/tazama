import React, { useState, useEffect } from 'react';
import {
  Search,
  Copy,
  Check,
  Plus,
  RefreshCw,
  TrendingUp,
  ArrowUpRight,
  AlertCircle,
  Tag
} from 'lucide-react';
import { VideoCategory, VideoItem } from '../../types';

export interface SuggestedSeoTag {
  tag: string;
  demandLevel: 'Juu' | 'Wastani' | 'Maalum';
  searchVolume?: number;
  source: 'treg' | 'tazama' | 'swahili-seo';
}

export interface PlatformTopTag {
  tag: string;
  videosCount: number;
  totalViews: number;
  totalLikes: number;
}

export interface SeoTrendsResponse {
  success: boolean;
  provider: 'treg' | 'tazama-seo';
  tregConnected: boolean;
  tregActive: boolean;
  tregStatusCode?: number | null;
  tregErrorDetail?: string | null;
  category: string;
  suggestedTags: SuggestedSeoTag[];
  hashtags: string[];
  titleSuggestions: string[];
  descriptionSnippet: string;
  platformTopTags: PlatformTopTag[];
}

const CATEGORIES: VideoCategory[] = [
  'Muziki',
  'Vichekesho',
  'Habari',
  'Elimu',
  'Michezo',
  'Burudani',
  'Filamu',
  'Teknolojia',
  'Mtindo wa Maisha'
];

export const mergeTagsCsv = (existingCsv: string, additions: string[]): string => {
  const existing = existingCsv
    .split(',')
    .map(t => t.trim())
    .filter(Boolean);
  const existingLower = new Set(existing.map(t => t.toLowerCase()));
  const next = [...existing];
  for (const raw of additions) {
    const clean = raw.trim();
    if (clean && !existingLower.has(clean.toLowerCase())) {
      existingLower.add(clean.toLowerCase());
      next.push(clean);
    }
  }
  return next.join(', ');
};

interface SeoTagSuggesterBarProps {
  title: string;
  category: string;
  description?: string;
  currentTagsCsv: string;
  onUpdateTagsCsv: (nextCsv: string) => void;
}

export const SeoTagSuggesterBar: React.FC<SeoTagSuggesterBarProps> = ({
  title,
  category,
  description = '',
  currentTagsCsv,
  onUpdateTagsCsv
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<SuggestedSeoTag[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const currentTagSet = new Set(
    currentTagsCsv
      .split(',')
      .map(t => t.trim().toLowerCase())
      .filter(Boolean)
  );

  const handleFetchSuggestions = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    setIsOpen(true);
    try {
      const res = await fetch('/api/creator/seo-trends', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: title || category,
          title,
          description,
          category
        })
      });
      const data: SeoTrendsResponse = await res.json();
      if (!data.success) {
        throw new Error('Imeshindikana kupata mapendekezo ya lebo.');
      }
      setSuggestions(Array.isArray(data.suggestedTags) ? data.suggestedTags.slice(0, 10) : []);
    } catch {
      setErrorMsg('Imeshindwa kuvuta mapendekezo ya SEO. Jaribu tena.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleTag = (tag: string) => {
    const clean = tag.trim();
    if (!clean) return;
    const list = currentTagsCsv
      .split(',')
      .map(t => t.trim())
      .filter(Boolean);
    const exists = list.some(t => t.toLowerCase() === clean.toLowerCase());
    if (exists) {
      onUpdateTagsCsv(list.filter(t => t.toLowerCase() !== clean.toLowerCase()).join(', '));
    } else {
      onUpdateTagsCsv([...list, clean].join(', '));
    }
  };

  const handleAddAll = () => {
    onUpdateTagsCsv(
      mergeTagsCsv(
        currentTagsCsv,
        suggestions.map(s => s.tag)
      )
    );
  };

  return (
    <div className="mt-2 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleFetchSuggestions}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2E384D] bg-white dark:bg-[#161C2C] hover:border-[#FF3040] text-slate-800 dark:text-white text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
        >
          {isLoading ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#FF3040]" />
          ) : (
            <TrendingUp className="w-3.5 h-3.5 text-[#FF3040]" />
          )}
          <span>{isLoading ? 'Inatafuta lebo...' : 'Pendekeza Lebo (SEO)'}</span>
        </button>

        {isOpen && suggestions.length > 0 && !isLoading && (
          <button
            type="button"
            onClick={handleAddAll}
            className="text-[11px] font-semibold text-[#FF3040] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ongeza zote ({suggestions.length})
          </button>
        )}
      </div>

      {errorMsg && (
        <p className="text-[11px] text-red-600 dark:text-red-400">{errorMsg}</p>
      )}

      {isOpen && suggestions.length > 0 && (
        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#10131B] border border-slate-200 dark:border-[#262E3E] flex flex-wrap gap-1.5">
          {suggestions.map(item => {
            const isSelected = currentTagSet.has(item.tag.toLowerCase());
            return (
              <button
                key={item.tag}
                type="button"
                onClick={() => handleToggleTag(item.tag)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-white dark:bg-[#191E29] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-[#2A3347] hover:border-[#FF3040]'
                }`}
              >
                {isSelected ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                <span>{item.tag}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface SeoTrendsStudioTabProps {
  creatorVideos: VideoItem[];
  onApplyToUploadStudio: (payload: {
    title?: string;
    category?: VideoCategory;
    tagsCsv?: string;
    description?: string;
  }) => void;
}

export const SeoTrendsStudioTab: React.FC<SeoTrendsStudioTabProps> = ({
  creatorVideos,
  onApplyToUploadStudio
}) => {
  const defaultVideo = creatorVideos[0];
  const [topicInput, setTopicInput] = useState<string>(defaultVideo?.title || 'Bongo Flava Tanzania');
  const [selectedCategory, setSelectedCategory] = useState<VideoCategory>(
    (defaultVideo?.category as VideoCategory) || 'Muziki'
  );
  const [selectedVideoId, setSelectedVideoId] = useState<string>(defaultVideo?.id || '');
  const [region, setRegion] = useState<'TZ' | 'KE'>('TZ');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<SeoTrendsResponse | null>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const runAnalysis = async (params?: { topic?: string; category?: VideoCategory; description?: string }) => {
    const activeTopic = (params?.topic ?? topicInput).trim() || selectedCategory;
    const activeCategory = params?.category ?? selectedCategory;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/creator/seo-trends', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: activeTopic,
          title: activeTopic,
          description: params?.description || '',
          category: activeCategory,
          region
        })
      });
      const data: SeoTrendsResponse = await res.json();
      if (!data.success) {
        throw new Error('Haikuweza kukamilisha uchambuzi wa SEO.');
      }
      setResult(data);
      setSelectedTags((data.suggestedTags || []).slice(0, 8).map(t => t.tag));
    } catch {
      setErrorMsg('Imeshindikana kuvuta data za Trending Tags & SEO. Tafadhali jaribu tena.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    runAnalysis();
  }, [region]);

  const handlePickExistingVideo = (vidId: string) => {
    setSelectedVideoId(vidId);
    const found = creatorVideos.find(v => v.id === vidId);
    if (found) {
      setTopicInput(found.title);
      if (CATEGORIES.includes(found.category as VideoCategory)) {
        setSelectedCategory(found.category as VideoCategory);
      }
      runAnalysis({
        topic: found.title,
        category: (found.category as VideoCategory) || selectedCategory,
        description: found.description
      });
    }
  };

  const toggleTag = (tag: string) => {
    setSelectedTags(prev =>
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
  };

  const copyText = (key: string, value: string) => {
    try {
      navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey(prev => (prev === key ? null : prev));
      }, 2000);
    } catch {}
  };

  const activeTagsCsv = (
    selectedTags.length > 0
      ? selectedTags
      : (result?.suggestedTags || []).map(t => t.tag)
  ).join(', ');

  return (
    <div className="space-y-6">
      {/* Header & Controls Panel */}
      <section className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#121622] border border-slate-200 dark:border-[#262E3E] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-[#262E3E]">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
              Trending Tags &amp; SEO Studio
            </h2>
            <p className="text-xs text-slate-600 dark:text-[#A7B0C0] mt-1">
              Tafuta maneno yanayotafutwa sana, tengeneza lebo bora na vichwa vya video vinavyovutia watazamaji Afrika Mashariki.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center p-1 rounded-lg bg-slate-100 dark:bg-[#191E29]">
              <button
                type="button"
                onClick={() => setRegion('TZ')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  region === 'TZ'
                    ? 'bg-white dark:bg-[#262E3E] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-[#A7B0C0] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Tanzania
              </button>
              <button
                type="button"
                onClick={() => setRegion('KE')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  region === 'KE'
                    ? 'bg-white dark:bg-[#262E3E] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-[#A7B0C0] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Kenya
              </button>
            </div>
          </div>
        </div>

        {/* Search & Filter Row */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runAnalysis();
          }}
          className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-[#A7B0C0] mb-1.5">
              Mada au Kichwa cha Video
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={topicInput}
                onChange={(e) => setTopicInput(e.target.value)}
                placeholder="Mfano: Simba vs Yanga highlights, Bongo Flava..."
                className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-slate-50 dark:bg-[#10131B] border border-slate-200 dark:border-[#262E3E] text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#FF3040]"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 dark:text-[#A7B0C0] mb-1.5">
              Kundi la Maudhui
            </label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value as VideoCategory)}
              className="w-full px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-[#10131B] border border-slate-200 dark:border-[#262E3E] text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#FF3040]"
            >
              {CATEGORIES.map(c => (
                <option key={c} value={c} className="bg-white text-slate-900 dark:bg-[#10131B] dark:text-white">
                  {c}
                </option>
              ))}
            </select>
          </div>

          {creatorVideos.length > 0 && (
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#A7B0C0] mb-1.5">
                Kutoka Video Zako
              </label>
              <select
                value={selectedVideoId}
                onChange={(e) => handlePickExistingVideo(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-[#10131B] border border-slate-200 dark:border-[#262E3E] text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#FF3040]"
              >
                <option value="">Chagua video...</option>
                {creatorVideos.slice(0, 12).map(v => (
                  <option key={v.id} value={v.id} className="bg-white text-slate-900 dark:bg-[#10131B] dark:text-white">
                    {v.title.slice(0, 42)}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className={creatorVideos.length > 0 ? 'md:col-span-2' : 'md:col-span-4'}>
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2.5 px-4 rounded-lg bg-[#FF3040] hover:bg-[#E02635] text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 flex items-center justify-center gap-1.5"
            >
              {isLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <TrendingUp className="w-3.5 h-3.5" />}
              <span>{isLoading ? 'Inachambua...' : 'Tafuta Lebo'}</span>
            </button>
          </div>
        </form>

        {result && (
          <div className="space-y-1.5 pt-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-[#A7B0C0]">
              <span>Chanzo: {result.tregActive ? 'Treg.to Live Keywords & Tazama' : 'Tazama SEO Engine'}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{result.suggestedTags.length} mapendekezo ya lebo</span>
              <span aria-hidden="true">·</span>
              <span>Eneo: {region === 'TZ' ? 'Tanzania' : 'Kenya'}</span>
            </div>
            {result.tregConnected && !result.tregActive && result.tregStatusCode === 402 && (
              <p className="text-xs text-amber-700 dark:text-amber-300">
                Treg imeunganishwa, lakini salio la treg.to limekwisha — ongeza salio kwenye treg.to ili kuvuta takwimu za search volume.
              </p>
            )}
            {result.tregConnected && !result.tregActive && result.tregStatusCode === 401 && (
              <p className="text-xs text-amber-700 dark:text-amber-300">
                Tokeni ya Treg haijathibitishwa — hakikisha umetumia API key hai kutoka treg.to (au tengeneza key mpya na uiweke upya).
              </p>
            )}
          </div>
        )}
      </section>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 flex items-center justify-between gap-3 text-xs text-red-700 dark:text-red-300">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => runAnalysis()}
            className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Jaribu Tena
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {isLoading && !result && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-64 rounded-2xl bg-white dark:bg-[#121622] border border-slate-200 dark:border-[#262E3E] animate-pulse" />
          <div className="lg:col-span-5 h-64 rounded-2xl bg-white dark:bg-[#121622] border border-slate-200 dark:border-[#262E3E] animate-pulse" />
        </div>
      )}

      {/* Populated Results */}
      {result && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 cols: Tags + Title Ideas + Description */}
          <div className="lg:col-span-7 space-y-6">
            {/* Suggested Tags */}
            <section className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#121622] border border-slate-200 dark:border-[#262E3E] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-[#262E3E]">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Lebo Zinazopendekezwa (Bofya kuchagua)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-[#A7B0C0] mt-0.5">
                    {selectedTags.length} zimechaguliwa kwa kunakili au kupakia
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copyText('tags', activeTagsCsv)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#262E3E] hover:border-[#FF3040] text-xs font-semibold text-slate-700 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'tags' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === 'tags' ? 'Imenakiliwa' : 'Nakili Lebo'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onApplyToUploadStudio({
                        title: topicInput,
                        category: selectedCategory,
                        tagsCsv: activeTagsCsv,
                        description: result.descriptionSnippet
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FF3040] hover:bg-[#E02635] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Tumia Kwenye Upload</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {result.suggestedTags.map(item => {
                  const isSelected = selectedTags.includes(item.tag);
                  return (
                    <button
                      key={item.tag}
                      type="button"
                      onClick={() => toggleTag(item.tag)}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isSelected
                          ? 'bg-slate-900 border-slate-900 text-white dark:bg-white dark:border-white dark:text-slate-900'
                          : 'bg-slate-50 dark:bg-[#10131B] border-slate-200 dark:border-[#262E3E] text-slate-800 dark:text-slate-200 hover:border-[#FF3040]'
                      }`}
                    >
                      {isSelected ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                      <span>{item.tag}</span>
                      <span
                        className={`text-[10px] tabular-nums ${
                          isSelected
                            ? 'text-white/75 dark:text-slate-600'
                            : 'text-slate-500 dark:text-[#A7B0C0]'
                        }`}
                      >
                        {typeof item.searchVolume === 'number'
                          ? `${item.searchVolume.toLocaleString()}/mwezi`
                          : item.demandLevel}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-[#262E3E] flex items-center justify-between gap-2 text-xs">
                <p className="text-slate-600 dark:text-[#A7B0C0] truncate">
                  Hashtags: <span className="text-slate-900 dark:text-white font-medium">{result.hashtags.join(' ')}</span>
                </p>
                <button
                  type="button"
                  onClick={() => copyText('hashtags', result.hashtags.join(' '))}
                  className="text-xs font-semibold text-[#FF3040] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedKey === 'hashtags' ? 'Imenakiliwa' : 'Nakili Hashtags'}
                </button>
              </div>
            </section>

            {/* Title Ideas */}
            <section className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#121622] border border-slate-200 dark:border-[#262E3E] space-y-3">
              <div className="pb-2 border-b border-slate-200 dark:border-[#262E3E]">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Mapendekezo ya Vichwa vya Video (SEO Titles)
                </h3>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-[#262E3E]">
                {result.titleSuggestions.map((suggestedTitle, idx) => (
                  <div
                    key={idx}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <span className="text-slate-800 dark:text-slate-100 font-medium">
                      {suggestedTitle}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => copyText(`title-${idx}`, suggestedTitle)}
                        className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-[#262E3E] text-slate-700 dark:text-[#A7B0C0] hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {copiedKey === `title-${idx}` ? 'Imenakiliwa' : 'Nakili'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onApplyToUploadStudio({
                            title: suggestedTitle,
                            category: selectedCategory,
                            tagsCsv: activeTagsCsv
                          })
                        }
                        className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-[#191E29] text-slate-900 dark:text-white font-semibold hover:bg-[#FF3040] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Tumia
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* SEO Description Snippet */}
            <section className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#121622] border border-slate-200 dark:border-[#262E3E] space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-[#262E3E]">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Kiolezo cha Maelezo ya Video (Description SEO)
                </h3>
                <button
                  type="button"
                  onClick={() => copyText('desc', result.descriptionSnippet)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#262E3E] hover:border-[#FF3040] text-xs font-semibold text-slate-700 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedKey === 'desc' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'desc' ? 'Imenakiliwa' : 'Nakili Maelezo'}</span>
                </button>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-[#10131B] p-3.5 rounded-xl border border-slate-200 dark:border-[#262E3E]">
                {result.descriptionSnippet}
              </pre>
            </section>
          </div>

          {/* Right 5 cols: Real Platform Trending Tags Table */}
          <section className="lg:col-span-5 p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#121622] border border-slate-200 dark:border-[#262E3E] space-y-4">
            <div className="pb-3 border-b border-slate-200 dark:border-[#262E3E]">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Lebo Zinazofanya Vizuri Kwenye Tazama
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#A7B0C0] mt-0.5">
                Takwimu halisi kutoka video zilizopakiwa kwenye jukwaa
              </p>
            </div>

            {result.platformTopTags.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <Tag className="w-6 h-6 text-slate-400 mx-auto" />
                <p className="text-xs text-slate-500 dark:text-[#A7B0C0]">
                  Bado hakuna lebo za kutosha kwenye video zilizochapishwa.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-[#262E3E] text-slate-500 dark:text-[#A7B0C0]">
                      <th className="py-2 text-left font-semibold">Lebo (Tag)</th>
                      <th className="py-2 text-right font-semibold">Video</th>
                      <th className="py-2 text-right font-semibold">Views</th>
                      <th className="py-2 text-right font-semibold">Hatua</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#262E3E]/60">
                    {result.platformTopTags.map(pt => {
                      const alreadySelected = selectedTags.includes(pt.tag.toLowerCase()) || selectedTags.includes(pt.tag);
                      return (
                        <tr key={pt.tag} className="hover:bg-slate-50 dark:hover:bg-[#191E29]/60">
                          <td className="py-2.5 pr-2 font-medium text-slate-900 dark:text-white">
                            #{pt.tag}
                          </td>
                          <td className="py-2.5 px-2 text-right tabular-nums text-slate-600 dark:text-[#A7B0C0]">
                            {pt.videosCount}
                          </td>
                          <td className="py-2.5 px-2 text-right tabular-nums font-mono text-slate-800 dark:text-slate-200">
                            {pt.totalViews.toLocaleString()}
                          </td>
                          <td className="py-2.5 pl-2 text-right">
                            <button
                              type="button"
                              onClick={() => toggleTag(pt.tag)}
                              className="text-[11px] font-semibold text-[#FF3040] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              {alreadySelected ? 'Ondoa' : 'Chagua'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
