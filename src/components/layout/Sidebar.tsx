import React, { useState } from 'react';
import { 
  Home, 
  Flame, 
  Tv, 
  Clock, 
  ThumbsUp, 
  Library, 
  Sparkles, 
  Music, 
  Trophy, 
  Laugh, 
  Newspaper, 
  GraduationCap, 
  ShieldAlert, 
  Gift, 
  Users, 
  Film,
  Plus,
  Crown,
  X,
  Settings,
  ShieldCheck,
  Compass,
  Radio,
  Download,
  Megaphone,
  LogOut
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { translations } from '../../lib/i18n';
import { PWAInstallModal } from '../modals/PWAInstallModal';
import { createAvatarSvgDataUri } from '../../lib/mediaPlaceholders';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface SidebarProps {
  isOpen: boolean;
  activePage: string;
  onNavigate: (page: string) => void;
  onOpenUpload: () => void;
  onOpenPremium?: (target?: 'viewer' | 'creator') => void;
  onClose?: () => void;
  onStartCreator?: () => void;
  onOpenCreateAd?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ 
  isOpen, 
  activePage, 
  onNavigate,
  onOpenUpload,
  onOpenPremium,
  onClose,
  onStartCreator,
  onOpenCreateAd
}) => {
  const { language, role, profile, upgradeToCreator, logout } = useAuth();
  const { isInstalled } = usePWAInstall();
  const [showPWAModal, setShowPWAModal] = useState(false);
  const t = translations[language];

  const mainNavItems = [
    { id: 'home', label: t.home, icon: Home },
    { id: 'live', label: 'Mubashara (Live)', icon: Radio, badge: 'LIVE' },
    { id: 'shorts', label: t.shorts, icon: Film, badge: '🔥' },
    { id: 'subscriptions', label: t.subscriptions, icon: Tv },
  ];

  const libraryItems = [
    { id: 'library', label: t.library, icon: Library },
    { id: 'history', label: t.history, icon: Clock },
    { id: 'liked', label: t.likedVideos, icon: ThumbsUp },
  ];

  const exploreItems = [
    { id: 'trending', label: t.trending, icon: Flame },
    { id: 'cat-music', label: t.music, icon: Music },
    { id: 'cat-sports', label: t.sports, icon: Trophy },
    { id: 'cat-comedy', label: t.comedy, icon: Laugh },
    { id: 'cat-news', label: t.news, icon: Newspaper },
    { id: 'cat-education', label: t.education, icon: GraduationCap },
  ];

  const creatorItems = [
    { id: 'studio', label: t.creatorStudio, icon: Sparkles, highlight: true },
    { id: 'gifts', label: 'Zawadi za Watayarishaji', icon: Gift },
    { id: 'memberships', label: 'Uanachama (Memberships)', icon: Users },
  ];

  const handleItemClick = (id: string) => {
    onNavigate(id);
    if (onClose) onClose();
  };

  return (
    <>
      {/* 1. Desktop & Tablet Sidebar */}
      <aside 
        className={`fixed left-0 top-[64px] bottom-0 z-30 transition-all duration-300 bg-white dark:bg-[#10131B] border-r border-slate-200 dark:border-[#262E3E] overflow-y-auto hidden md:block select-none ${
          isOpen ? 'w-[216px] px-2 py-2.5' : 'w-[68px] px-1.5 py-2.5'
        }`}
      >
        {/* Main Section */}
        <div className="space-y-0.5 pb-2 border-b border-slate-200 dark:border-[#262E3E]">
          {mainNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleItemClick(item.id)}
                className={`w-full flex items-center ${isOpen ? 'gap-2.5 px-2.5' : 'justify-center px-2'} py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  isActive 
                    ? 'bg-[#FF3040] text-white shadow-sm shadow-[#FF3040]/30' 
                    : 'text-slate-600 dark:text-[#A7B0C0] hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#191E29]'
                }`}
                title={item.label}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                {isOpen && (
                  <span className="truncate flex items-center justify-between flex-1 gap-1.5">
                    <span className="truncate">{item.label}</span>
                    {item.badge && <span className="text-[10px] shrink-0">{item.badge}</span>}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Creator Economy Section - Strictly guarded by role */}
        {profile && (role === 'creator' || role === 'admin') ? (
          <div className="py-2 border-b border-slate-200 dark:border-[#262E3E] space-y-0.5">
            {isOpen && (
              <p className="px-2.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-[#16C784]">
                {language === 'sw' ? 'Uchumi wa Waumbaji' : 'Creator Economy'}
              </p>
            )}
            {creatorItems.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleItemClick(item.id)}
                  className={`w-full flex items-center ${isOpen ? 'gap-2.5 px-2.5' : 'justify-center px-2'} py-1.5 rounded-xl text-xs font-semibold transition-all ${
                    isActive 
                      ? 'bg-emerald-600 dark:bg-[#16C784] text-white dark:text-black font-bold shadow-sm shadow-[#16C784]/20' 
                      : 'text-slate-600 dark:text-[#A7B0C0] hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#191E29]'
                  }`}
                  title={item.label}
                >
                  <Icon className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'text-white dark:text-black' : item.highlight ? 'text-emerald-600 dark:text-[#16C784]' : ''}`} />
                  {isOpen && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </div>
        ) : profile && role === 'viewer' && !profile.channelId ? (
          /* Logged-in Viewer: Trigger 6-Step Channel Creation */
          isOpen && (
            <div className="py-2 border-b border-slate-200 dark:border-[#262E3E]">
              <div className="p-2.5 rounded-xl bg-gradient-to-br from-emerald-50 to-slate-50 dark:from-[#191E29] dark:to-[#121622] border border-emerald-200 dark:border-[#262E3E] space-y-1.5">
                <div className="flex items-center gap-1.5 text-emerald-700 dark:text-[#16C784]">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-[#16C784]" />
                  <span className="text-xs font-bold text-slate-900 dark:text-white">Anza Kuwa Creator</span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-[#A7B0C0] leading-snug">
                  Fungua channel yako ya Tazama, weka kazi zako, linda hakimiliki na uanze kupata mapato.
                </p>
                <button
                  onClick={() => {
                    if (onStartCreator) onStartCreator();
                  }}
                  className="w-full py-1.5 px-2.5 rounded-lg bg-gradient-to-r from-[#16C784] to-[#13ab71] hover:brightness-110 text-black font-black text-xs transition-colors shadow-sm shadow-[#16C784]/20 flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 fill-black" />
                  <span>Anza Kuwa Creator</span>
                </button>
              </div>
            </div>
          )
        ) : (
          /* Unauthenticated Guest: Clean Creator Promo */
          isOpen && (
            <div className="py-2 border-b border-slate-200 dark:border-[#262E3E]">
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#191E29] border border-slate-200 dark:border-[#262E3E] space-y-1.5">
                <div className="flex items-center gap-1.5 text-emerald-700 dark:text-[#16C784]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span className="text-xs font-bold text-slate-900 dark:text-white">Wewe ni Muundaji?</span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-[#A7B0C0] leading-snug">
                  Pakia kazi zako, linda hakimiliki na COSOTA, na upokee mapato.
                </p>
                <button
                  onClick={() => handleItemClick('register')}
                  className="w-full py-1.5 px-2.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 dark:bg-[#16C784]/20 dark:hover:bg-[#16C784]/30 dark:border-[#16C784]/40 dark:text-[#16C784] font-bold text-xs transition-colors text-center"
                >
                  Jisajili kama Muundaji
                </button>
              </div>
            </div>
          )
        )}

        {/* Tazama Platform Premium & Ads Actions */}
        <div className="py-2 border-b border-slate-200 dark:border-[#262E3E] space-y-1.5">
          <button
            onClick={() => onOpenPremium && onOpenPremium(role === 'creator' ? 'creator' : 'viewer')}
            className={`w-full flex items-center ${isOpen ? 'gap-2.5 px-2.5' : 'justify-center px-2'} py-2 rounded-xl text-xs font-bold transition-all bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 hover:text-amber-950 dark:bg-gradient-to-r dark:from-amber-500/20 dark:to-amber-400/10 dark:border-amber-500/30 dark:text-amber-300 dark:hover:border-amber-400 dark:hover:text-white`}
            title="Tazama Premium Plans"
          >
            <Crown className="w-[18px] h-[18px] shrink-0 text-amber-600 dark:text-amber-400" />
            {isOpen && (
              <span className="truncate flex items-center justify-between flex-1 gap-1.5">
                <span className="truncate">Tazama Premium</span>
                <span className="text-[9px] bg-amber-400 text-black px-1.5 py-0.5 rounded font-extrabold uppercase shrink-0">VIP</span>
              </span>
            )}
          </button>

          <button
            onClick={() => {
              if (onOpenCreateAd) onOpenCreateAd();
              if (onClose) onClose();
            }}
            className={`w-full flex items-center ${isOpen ? 'gap-2.5 px-2.5' : 'justify-center px-2'} py-2 rounded-xl text-xs font-bold transition-all bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 hover:text-amber-950 dark:bg-gradient-to-r dark:from-amber-500/15 dark:to-amber-600/10 dark:border-amber-500/30 dark:text-amber-300 dark:hover:border-amber-400 dark:hover:text-white`}
            title="Weka Tangazo (Tazama Ads)"
          >
            <Megaphone className="w-[18px] h-[18px] shrink-0 text-amber-600 dark:text-amber-400" />
            {isOpen && (
              <span className="truncate flex items-center justify-between flex-1 gap-1.5">
                <span className="truncate">Weka Tangazo</span>
                <span className="text-[9px] bg-amber-400 text-black px-1.5 py-0.5 rounded font-extrabold uppercase shrink-0">Ads</span>
              </span>
            )}
          </button>
        </div>

        {/* Library Section */}
        <div className="py-2 border-b border-slate-200 dark:border-[#262E3E] space-y-0.5">
          {isOpen && (
            <p className="px-2.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#A7B0C0]">
              {language === 'sw' ? 'Wewe & Maktaba' : 'Library'}
            </p>
          )}
          {libraryItems.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleItemClick(item.id)}
                className={`w-full flex items-center ${isOpen ? 'gap-2.5 px-2.5' : 'justify-center px-2'} py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  isActive 
                    ? 'bg-[#FF3040] text-white' 
                    : 'text-slate-600 dark:text-[#A7B0C0] hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#191E29]'
                }`}
                title={item.label}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                {isOpen && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </div>

        {/* Explore Categories */}
        <div className="py-2 border-b border-slate-200 dark:border-[#262E3E] space-y-0.5">
          {isOpen && (
            <p className="px-2.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#A7B0C0]">
              {t.explore}
            </p>
          )}
          {exploreItems.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleItemClick(item.id)}
                className={`w-full flex items-center ${isOpen ? 'gap-2.5 px-2.5' : 'justify-center px-2'} py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  isActive 
                    ? 'bg-[#FF3040] text-white' 
                    : 'text-slate-600 dark:text-[#A7B0C0] hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#191E29]'
                }`}
                title={item.label}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                {isOpen && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </div>

        {/* Admin Section (Only for authenticated admin/moderators) */}
        {profile && (role === 'admin' || role === 'moderator' || role === 'finance') && (
          <div className="py-2 border-b border-slate-200 dark:border-[#262E3E] space-y-0.5">
            {isOpen && (
              <p className="px-2.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Usimamizi (Admin)
              </p>
            )}
            <button
              onClick={() => handleItemClick('admin')}
              className={`w-full flex items-center ${isOpen ? 'gap-2.5 px-2.5' : 'justify-center px-2'} py-1.5 rounded-xl text-xs font-semibold transition-all ${
                activePage === 'admin' 
                  ? 'bg-amber-500 text-black font-bold' 
                  : 'text-amber-700 hover:text-amber-950 hover:bg-amber-50 dark:text-amber-400 dark:hover:text-white dark:hover:bg-[#191E29]'
              }`}
              title="Jopo la Mkuu wa Mfumo"
            >
              <ShieldAlert className="w-[18px] h-[18px] shrink-0" />
              {isOpen && <span className="truncate">Admin Dashboard</span>}
            </button>
          </div>
        )}

        {/* Account & Login Section (Only shown when not logged in) */}
        {!profile && (
          <div className="py-2 border-b border-slate-200 dark:border-[#262E3E] space-y-0.5">
            {isOpen && (
              <p className="px-2.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#A7B0C0]">
                Akaunti &amp; Kuingia
              </p>
            )}
          <button
            onClick={() => handleItemClick('login')}
            className={`w-full flex items-center ${isOpen ? 'gap-2.5 px-2.5' : 'justify-center px-2'} py-1.5 rounded-xl text-xs font-semibold transition-all ${
              activePage === 'login' 
                ? 'bg-purple-600 text-white font-bold' 
                : 'text-slate-600 dark:text-[#A7B0C0] hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#191E29]'
            }`}
            title="Ingia Kwenye Akaunti Yako"
          >
            <Users className={`w-[18px] h-[18px] shrink-0 ${activePage === 'login' ? 'text-white' : 'text-purple-600 dark:text-purple-400'}`} />
            {isOpen && <span className="truncate">Kuingia (Login)</span>}
          </button>
          <button
            onClick={() => handleItemClick('register')}
            className={`w-full flex items-center ${isOpen ? 'gap-2.5 px-2.5' : 'justify-center px-2'} py-1.5 rounded-xl text-xs font-semibold transition-all ${
              activePage === 'register' 
                ? 'bg-blue-600 text-white font-bold' 
                : 'text-slate-600 dark:text-[#A7B0C0] hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#191E29]'
            }`}
            title="Tengeneza Akaunti Mpya"
          >
            <Crown className={`w-[18px] h-[18px] shrink-0 ${activePage === 'register' ? 'text-white' : 'text-blue-600 dark:text-blue-400'}`} />
            {isOpen && <span className="truncate">Kujisajili (Register)</span>}
          </button>
        </div>
      )}

        {/* Footer links in sidebar */}
        {isOpen && (
          <div className="pt-2.5 px-2.5 text-[11px] text-slate-500 dark:text-[#A7B0C0]/70 space-y-1">
            <div className="flex flex-wrap gap-x-2 gap-y-0.5">
              <button onClick={() => handleItemClick('policies')} className="hover:underline">Vigezo</button>
              <span>•</span>
              <button onClick={() => handleItemClick('policies')} className="hover:underline">Faragha</button>
              <span>•</span>
              <button onClick={() => handleItemClick('policies')} className="hover:underline">Hakimiliki</button>
              <span>•</span>
              <button onClick={() => handleItemClick('policies')} className="hover:underline">Miongozo</button>
            </div>
            <p className="text-[10px] text-slate-400 dark:text-[#A7B0C0]/50">
              © 2026 Tazama Platform TZ · Unda. Tazama. Pata.
            </p>
          </div>
        )}
      </aside>

      {/* 2. Mobile Slide-Over Drawer (Toggled by hamburger on Phone screen) */}
      {isOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex animate-in fade-in duration-200">
          {/* Dark Backdrop */}
          <div 
            onClick={onClose} 
            className="fixed inset-0 bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm transition-opacity" 
          />

          {/* Drawer Content */}
          <div className="relative w-[276px] max-w-[84vw] h-full bg-white dark:bg-[#10131B] border-r border-slate-200 dark:border-[#262E3E] shadow-2xl flex flex-col z-10 overflow-y-auto px-2.5 py-2.5 gap-2 animate-in slide-in-from-left duration-300">
            {/* Drawer Header */}
            <div className="flex items-center justify-between px-1 pb-2 border-b border-slate-200 dark:border-[#262E3E]">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-[#FF3040] to-[#FF6B6B] flex items-center justify-center shadow-md shadow-[#FF3040]/30 shrink-0">
                  <div className="w-0 h-0 border-y-[5px] border-y-transparent border-l-[8px] border-l-white ml-0.5" />
                </div>
                <div className="leading-tight">
                  <span className="text-base font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-1 leading-none">
                    TAZAMA
                    <span className="w-1.5 h-1.5 rounded-full bg-[#FF3040]" />
                  </span>
                  <span className="text-[9px] text-slate-500 dark:text-[#A7B0C0] uppercase font-semibold">Tanzania Stream</span>
                </div>
              </div>

              <button 
                onClick={onClose}
                className="p-1.5 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-[#A7B0C0] dark:hover:text-white dark:hover:bg-[#191E29] transition-colors"
                title="Funga Menyu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Profile status card or Guest login invitation */}
            {profile ? (
              <div className="px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-[#191E29] border border-slate-200 dark:border-[#262E3E] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <img 
                    src={profile.photoURL || createAvatarSvgDataUri(profile.displayName || 'Tazama')} 
                    alt={profile.displayName}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = createAvatarSvgDataUri(profile.displayName || 'Tazama');
                    }}
                    className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-[#262E3E] shrink-0 bg-slate-100 dark:bg-[#141824]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate leading-tight">{profile.displayName}</p>
                    <div className="flex items-center flex-wrap gap-1.5 mt-0.5">
                      <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded uppercase shrink-0 ${
                        role === 'admin' ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-400' : role === 'creator' ? 'bg-emerald-100 text-emerald-800 dark:bg-[#16C784]/20 dark:text-[#16C784]' : 'bg-purple-100 text-purple-800 dark:bg-purple-500/20 dark:text-purple-400'
                      }`}>
                        {role}
                      </span>
                      <span className="text-[10px] font-mono font-semibold text-emerald-700 dark:text-[#16C784] whitespace-nowrap">
                        TZS {(profile.balanceTZS || 0).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  onClick={async () => {
                    await logout();
                    if (onClose) onClose();
                  }}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:text-[#A7B0C0] dark:hover:text-red-400 dark:hover:bg-red-500/10 transition-colors shrink-0"
                  title="Toka (Logout)"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#191E29] border border-slate-200 dark:border-[#262E3E] space-y-2">
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">Karibu Tazama!</p>
                  <p className="text-[11px] text-slate-600 dark:text-[#A7B0C0] leading-snug mt-0.5">
                    Ingia au sajili akaunti kufurahia maudhui na kusimamia huduma zote.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleItemClick('login')}
                    className="flex-1 py-1.5 rounded-lg bg-[#FF3040] text-white font-bold text-xs text-center hover:bg-[#E02635] transition-colors shadow-sm shadow-[#FF3040]/25"
                  >
                    Kuingia
                  </button>
                  <button
                    onClick={() => handleItemClick('register')}
                    className="flex-1 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-900 dark:bg-[#232A39] dark:border-[#262E3E] dark:text-white font-semibold text-xs text-center dark:hover:bg-[#2E3748] transition-colors"
                  >
                    Kujisajili
                  </button>
                </div>
              </div>
            )}

            {/* Main Menu Links */}
            <div className="space-y-0.5 pb-2 border-b border-slate-200 dark:border-[#262E3E]">
              {mainNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleItemClick(item.id)}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                      isActive 
                        ? 'bg-[#FF3040] text-white font-bold' 
                        : 'text-slate-600 dark:text-[#A7B0C0] hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#191E29]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-[18px] h-[18px] shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge && <span className="text-[10px] shrink-0">{item.badge}</span>}
                  </button>
                );
              })}
            </div>

            {/* Tazama Premium & Ads Actions */}
            <div className="pb-2 border-b border-slate-200 dark:border-[#262E3E] space-y-1.5">
              <button
                onClick={() => {
                  if (onClose) onClose();
                  if (onOpenPremium) onOpenPremium(role === 'creator' ? 'creator' : 'viewer');
                }}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl bg-gradient-to-r from-amber-50 via-amber-50/70 to-rose-50 border border-amber-200 text-amber-800 dark:from-amber-500/20 dark:via-amber-500/10 dark:to-[#FF3040]/10 dark:border-amber-500/40 dark:text-amber-300 font-bold text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Crown className="w-[18px] h-[18px] text-amber-600 dark:text-amber-400 shrink-0" />
                  <span className="truncate">Vifurushi vya Premium</span>
                </div>
                <span className="text-[9px] bg-amber-400 text-black px-1.5 py-0.5 rounded font-extrabold uppercase shrink-0">VIP</span>
              </button>

              <button
                onClick={() => {
                  if (onClose) onClose();
                  if (onOpenCreateAd) onOpenCreateAd();
                }}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 dark:bg-amber-500/15 dark:border-amber-500/30 dark:text-amber-300 font-bold text-xs transition-all"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Megaphone className="w-[18px] h-[18px] text-amber-600 dark:text-amber-400 shrink-0" />
                  <span className="truncate">Weka Tangazo</span>
                </div>
                <span className="text-[9px] bg-amber-400 text-black px-1.5 py-0.5 rounded font-extrabold uppercase shrink-0">Ads</span>
              </button>

              {/* Install PWA App Button (suppressed when already in standalone mode) */}
              {!isInstalled && (
                <button
                  onClick={() => {
                    if (onClose) onClose();
                    setShowPWAModal(true);
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100 dark:bg-[#16C784]/15 dark:border-[#16C784]/30 dark:text-[#16C784] font-bold text-xs dark:hover:bg-[#16C784]/25 transition-all"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Download className="w-[18px] h-[18px] text-emerald-600 dark:text-[#16C784] shrink-0" />
                    <span className="truncate">Weka App kwenye Simu</span>
                  </div>
                  <span className="text-[9px] bg-[#16C784] text-black px-1.5 py-0.5 rounded font-extrabold uppercase shrink-0">BURE</span>
                </button>
              )}
            </div>

            {/* Creator Economy Mobile - Strictly guarded */}
            {profile && (role === 'creator' || role === 'admin') ? (
              <div className="space-y-0.5 pb-2 border-b border-slate-200 dark:border-[#262E3E]">
                <p className="px-2.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-[#16C784]">
                  Uchumi wa Waumbaji
                </p>
                {creatorItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activePage === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleItemClick(item.id)}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                        isActive 
                          ? 'bg-emerald-600 dark:bg-[#16C784] text-white dark:text-black font-bold' 
                          : 'text-slate-600 dark:text-[#A7B0C0] hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#191E29]'
                      }`}
                    >
                      <Icon className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'text-white dark:text-black' : 'text-emerald-600 dark:text-[#16C784]'}`} />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ) : profile && role === 'viewer' && !profile.channelId ? (
              <div className="pb-2 border-b border-slate-200 dark:border-[#262E3E]">
                <button
                  onClick={() => {
                    if (onClose) onClose();
                    if (onStartCreator) onStartCreator();
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100 dark:bg-[#16C784]/15 dark:border-[#16C784]/30 dark:text-[#16C784] font-bold text-xs dark:hover:bg-[#16C784]/25 transition-all"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Sparkles className="w-4 h-4 text-emerald-600 dark:text-[#16C784] shrink-0" />
                    <span className="truncate">Anza Kuwa Creator</span>
                  </div>
                  <span className="text-[9px] bg-[#16C784] text-black px-1.5 py-0.5 rounded font-black uppercase shrink-0">Fungua Channel</span>
                </button>
              </div>
            ) : !profile ? (
              <div className="pb-2 border-b border-slate-200 dark:border-[#262E3E]">
                <button
                  onClick={() => handleItemClick('register')}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-emerald-700 hover:bg-slate-100 dark:bg-[#191E29] dark:border-[#262E3E] dark:text-[#16C784] font-bold text-xs dark:hover:bg-[#232A39] transition-all"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Sparkles className="w-4 h-4 text-emerald-600 dark:text-[#16C784] shrink-0" />
                    <span className="truncate">Jiunge kama Muundaji</span>
                  </div>
                  <span className="text-[9px] bg-emerald-100 text-emerald-800 dark:bg-[#16C784]/20 dark:text-[#16C784] px-1.5 py-0.5 rounded font-semibold uppercase shrink-0">Pata Mapato</span>
                </button>
              </div>
            ) : null}

            {/* Admin Section (If admin/moderator) */}
            {profile && (role === 'admin' || role === 'moderator' || role === 'finance') && (
              <div className="space-y-0.5 pb-2 border-b border-slate-200 dark:border-[#262E3E]">
                <p className="px-2.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  Usimamizi wa Mfumo
                </p>
                <button
                  onClick={() => handleItemClick('admin')}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-bold transition-all ${
                    activePage === 'admin'
                      ? 'bg-amber-500 text-black'
                      : 'bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30'
                  }`}
                >
                  <ShieldAlert className="w-[18px] h-[18px] shrink-0" />
                  <span className="truncate">Admin Dashboard</span>
                </button>
              </div>
            )}

            {/* Library Links */}
            <div className="space-y-0.5 pb-2 border-b border-slate-200 dark:border-[#262E3E]">
              <p className="px-2.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#A7B0C0]">
                Maktaba Yako
              </p>
              {libraryItems.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleItemClick(item.id)}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold ${
                      isActive ? 'bg-[#FF3040] text-white' : 'text-slate-600 dark:text-[#A7B0C0] hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#191E29]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Explore categories */}
            <div className="space-y-1 pb-2 border-b border-slate-200 dark:border-[#262E3E]">
              <p className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#A7B0C0]">
                Maudhui &amp; Makundi
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {exploreItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleItemClick(item.id)}
                      className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 dark:bg-[#191E29] dark:hover:bg-[#232A39] dark:text-[#A7B0C0] dark:hover:text-white text-[11px] font-medium"
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Policy & Terms link */}
            <div className="px-1.5 pt-0.5 text-[10px] text-slate-500 dark:text-[#A7B0C0]/60 space-y-0.5">
              <button 
                onClick={() => handleItemClick('policies')} 
                className="hover:underline block text-left"
              >
                Vigezo, Faragha &amp; Hakimiliki COSOTA
              </button>
              <p>© 2026 Tazama Platform TZ</p>
            </div>
          </div>
        </div>
      )}

      {/* 3. Mobile Bottom Navigation Dock (Hidden on WatchPage for full immersive view) */}
      <nav className={`fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#121620]/95 backdrop-blur-xl border-t border-slate-200 dark:border-[#262E3E]/80 px-2 py-1.5 items-center justify-around md:hidden safe-area-pb shadow-lg dark:shadow-2xl ${
        activePage === 'watch' ? 'hidden' : 'flex'
      }`}>
        {/* Home */}
        <button
          onClick={() => handleItemClick('home')}
          className={`flex flex-col items-center justify-center min-h-[44px] min-w-[48px] py-1 text-[10px] font-semibold transition-colors ${
            activePage === 'home' ? 'text-[#FF3040] dark:text-white font-bold' : 'text-slate-500 hover:text-slate-900 dark:text-[#A7B0C0] dark:hover:text-white'
          }`}
        >
          <Home className={`w-5 h-5 mb-0.5 ${activePage === 'home' ? 'text-[#FF3040] dark:text-white stroke-[2.5]' : 'text-slate-500 dark:text-[#A7B0C0]'}`} />
          <span className="truncate">Home</span>
        </button>

        {/* Explore */}
        <button
          onClick={() => handleItemClick('explore')}
          className={`flex flex-col items-center justify-center min-h-[44px] min-w-[48px] py-1 text-[10px] font-semibold transition-colors ${
            activePage === 'explore' ? 'text-[#FF3040] dark:text-white font-bold' : 'text-slate-500 hover:text-slate-900 dark:text-[#A7B0C0] dark:hover:text-white'
          }`}
        >
          <Compass className={`w-5 h-5 mb-0.5 ${activePage === 'explore' ? 'text-[#FF3040] dark:text-white stroke-[2.5]' : 'text-slate-500 dark:text-[#A7B0C0]'}`} />
          <span className="truncate">Explore</span>
        </button>

        {/* Center Floating Plus Action (Upload Video / Short) */}
        <button
          onClick={() => {
            onOpenUpload();
            if (onClose) onClose();
          }}
          className="flex items-center justify-center -mt-5 w-12 h-12 rounded-full bg-[#FF3040] text-white shadow-xl shadow-[#FF3040]/50 active:scale-95 transition-transform"
          title="Unda Video / Short"
          aria-label="Upload Video"
        >
          <Plus className="w-6 h-6 stroke-[3]" />
        </button>

        {/* Channels */}
        <button
          onClick={() => handleItemClick('channels')}
          className={`flex flex-col items-center justify-center min-h-[44px] min-w-[48px] py-1 text-[10px] font-semibold transition-colors ${
            activePage === 'channels' ? 'text-[#FF3040] dark:text-white font-bold' : 'text-slate-500 hover:text-slate-900 dark:text-[#A7B0C0] dark:hover:text-white'
          }`}
        >
          <Users className={`w-5 h-5 mb-0.5 ${activePage === 'channels' ? 'text-[#FF3040] dark:text-white stroke-[2.5]' : 'text-slate-500 dark:text-[#A7B0C0]'}`} />
          <span className="truncate">Channels</span>
        </button>

        {/* Library */}
        <button
          onClick={() => handleItemClick('library')}
          className={`flex flex-col items-center justify-center min-h-[44px] min-w-[48px] py-1 text-[10px] font-semibold transition-colors ${
            activePage === 'library' ? 'text-[#FF3040] dark:text-white font-bold' : 'text-slate-500 hover:text-slate-900 dark:text-[#A7B0C0] dark:hover:text-white'
          }`}
        >
          <Library className={`w-5 h-5 mb-0.5 ${activePage === 'library' ? 'text-[#FF3040] dark:text-white stroke-[2.5]' : 'text-slate-500 dark:text-[#A7B0C0]'}`} />
          <span className="truncate">Library</span>
        </button>
      </nav>

      {/* PWA Install Guide Modal */}
      <PWAInstallModal 
        isOpen={showPWAModal} 
        onClose={() => setShowPWAModal(false)} 
      />
    </>
  );
};
