import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  Camera,
  Check,
  ChevronRight,
  Cloud,
  Info,
  Pencil,
  RotateCcw,
  Settings,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { APP_EDITION_NAME, APP_VERSION, SUPPORT_EMAIL } from '../services/appInfo';
import { useSubBackHandler } from '../services/navigationStack';
import { resizeImageFileToAvatarDataUrl, validateUsername } from '../services/profileUtils';
import { UserProfile } from '../types/tool';

interface ProfileMenuProps {
  open: boolean;
  profile: UserProfile;
  unreadNotifCount: number;
  animationsEnabled?: boolean;
  focusUsernameSetup?: boolean;
  onClose: () => void;
  onUpdateProfile: (next: UserProfile) => void;
  onResetProfile: () => void;
  onOpenMyProfile: () => void;
  onOpenAccount?: () => void;
  onOpenNotifications: () => void;
  onOpenAppSettings: () => void;
}

export const ProfileMenu: React.FC<ProfileMenuProps> = ({
  open,
  profile,
  unreadNotifCount,
  animationsEnabled = true,
  focusUsernameSetup = false,
  onClose,
  onUpdateProfile,
  onResetProfile,
  onOpenMyProfile,
  onOpenAccount,
  onOpenNotifications,
  onOpenAppSettings,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const [isEditingName, setIsEditingName] = useState(false);
  const [draftName, setDraftName] = useState(profile.username);
  const [nameError, setNameError] = useState<string | null>(null);

  const [pendingAvatarUrl, setPendingAvatarUrl] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [isReadingImage, setIsReadingImage] = useState(false);

  const [showAbout, setShowAbout] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useSubBackHandler('profile-menu', open, () => {
    if (!open) return false;
    if (pendingAvatarUrl) {
      setPendingAvatarUrl(null);
      return true;
    }
    if (isEditingName && profile.username) {
      setIsEditingName(false);
      setNameError(null);
      return true;
    }
    onClose();
    return true;
  });

  useEffect(() => {
    if (!open) {
      setPendingAvatarUrl(null);
      setAvatarError(null);
      setNameError(null);
      setConfirmReset(false);
      return;
    }
    setDraftName(profile.username);
    const shouldStartEditing = focusUsernameSetup || !profile.username.trim();
    setIsEditingName(shouldStartEditing);
    if (focusUsernameSetup) {
      requestAnimationFrame(() => {
        nameInputRef.current?.focus();
      });
    }
  }, [open, profile.username, focusUsernameSetup]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleSaveName = (e?: React.FormEvent) => {
    e?.preventDefault();
    const check = validateUsername(draftName);
    if (!check.valid) {
      setNameError(check.error || 'Invalid username.');
      return;
    }
    setNameError(null);
    onUpdateProfile({
      ...profile,
      username: check.normalized,
    });
    setIsEditingName(false);
  };

  const handleSelectImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAvatarError(null);
    setIsReadingImage(true);
    try {
      const dataUrl = await resizeImageFileToAvatarDataUrl(file);
      setPendingAvatarUrl(dataUrl);
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : 'Unable to load selected image.');
    } finally {
      setIsReadingImage(false);
    }
  };

  const handleConfirmSaveAvatar = () => {
    if (!pendingAvatarUrl) return;
    onUpdateProfile({
      ...profile,
      avatarDataUrl: pendingAvatarUrl,
    });
    setPendingAvatarUrl(null);
    setAvatarError(null);
  };

  const handleRemoveAvatar = () => {
    setPendingAvatarUrl(null);
    setAvatarError(null);
    onUpdateProfile({
      ...profile,
      avatarDataUrl: undefined,
    });
  };

  const hasSavedProfile = Boolean(profile.username.trim() || profile.avatarDataUrl);

  const springTransition = animationsEnabled
    ? { type: 'spring' as const, stiffness: 380, damping: 30 }
    : { duration: 0 };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[65] flex items-start justify-start p-3 sm:p-5 pt-[calc(env(safe-area-inset-top)+70px)]"
          role="dialog"
          aria-modal="true"
          aria-label="Profile Menu"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={animationsEnabled ? { duration: 0.16 } : { duration: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 dark:bg-black/65 backdrop-blur-sm"
          />

          {/* Hidden File Input for Gallery Upload */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleSelectImageFile}
            className="hidden"
            aria-hidden="true"
          />

          {/* Monochrome Glass Panel */}
          <motion.div
            initial={
              animationsEnabled
                ? { opacity: 0, y: -12, scale: 0.96 }
                : { opacity: 1 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              animationsEnabled
                ? { opacity: 0, y: -10, scale: 0.96 }
                : { opacity: 0 }
            }
            transition={springTransition}
            className="relative z-10 w-full max-w-[370px] max-h-[calc(100dvh-96px)] overflow-y-auto overscroll-contain rounded-3xl border border-black/15 dark:border-white/18 bg-white/90 dark:bg-[#0B0B0D]/90 text-black dark:text-white shadow-[0_24px_60px_rgba(0,0,0,0.28)] dark:shadow-[0_24px_64px_rgba(0,0,0,0.82)] backdrop-blur-2xl"
          >
            {/* Top Subtle Specular Rim */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/60 dark:via-white/35 to-transparent"
            />

            {/* Header Row */}
            <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-black/8 dark:border-white/10">
              <div className="text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500 dark:text-neutral-400">
                Account & Profile
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close profile menu"
                className="vyc-bounce w-8 h-8 rounded-full flex items-center justify-center border border-black/10 dark:border-white/14 bg-black/[0.04] dark:bg-white/[0.06] text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Avatar + Username Card */}
              <div className="rounded-2xl border border-black/10 dark:border-white/12 bg-black/[0.03] dark:bg-white/[0.04] p-4 space-y-4">
                <div className="flex items-center gap-3.5">
                  {/* Circular Profile Picture Frame (Natural Colors Preserved) */}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    aria-label={
                      profile.avatarDataUrl ? 'Change profile picture' : 'Upload profile picture'
                    }
                    className="vyc-bounce relative w-16 h-16 rounded-full shrink-0 overflow-hidden border border-black/15 dark:border-white/25 bg-black/[0.06] dark:bg-white/[0.08] flex items-center justify-center shadow-[inset_0_1px_2px_rgba(255,255,255,0.4)] group"
                  >
                    {profile.avatarDataUrl ? (
                      <img
                        src={profile.avatarDataUrl}
                        alt={profile.username ? `${profile.username} profile photo` : 'Profile photo'}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User className="w-7 h-7 text-neutral-700 dark:text-neutral-200" strokeWidth={1.8} />
                    )}
                    <span className="absolute inset-x-0 bottom-0 h-5 bg-black/55 text-white flex items-center justify-center opacity-85 group-hover:opacity-100 transition-opacity">
                      <Camera className="w-3 h-3" />
                    </span>
                  </button>

                  {/* Display Name & Quick Trigger */}
                  <div className="min-w-0 flex-1">
                    {profile.username ? (
                      <>
                        <div className="text-[11px] uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                          Signed in locally as
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <span className="text-base font-bold truncate text-black dark:text-white">
                            {profile.username}
                          </span>
                          {!isEditingName && (
                            <button
                              type="button"
                              onClick={() => {
                                setDraftName(profile.username);
                                setNameError(null);
                                setIsEditingName(true);
                                requestAnimationFrame(() => nameInputRef.current?.focus());
                              }}
                              aria-label="Edit username"
                              className="vyc-bounce p-1.5 rounded-lg text-neutral-500 hover:text-black dark:text-neutral-400 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </>
                    ) : (
                      <div>
                        <div className="text-sm font-semibold text-black dark:text-white">
                          Create your username
                        </div>
                        <div className="text-xs text-neutral-500 dark:text-neutral-400">
                          Personalize your home workspace.
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Profile Picture Upload / Change / Remove Actions */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isReadingImage}
                    onClick={() => fileInputRef.current?.click()}
                    className="vyc-bounce inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-black/14 dark:border-white/18 bg-white/80 dark:bg-white/[0.08] text-xs font-medium text-black dark:text-white hover:border-black/35 dark:hover:border-white/35 disabled:opacity-50"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>
                      {isReadingImage
                        ? 'Loading...'
                        : profile.avatarDataUrl
                        ? 'Change Profile Picture'
                        : 'Upload Profile Picture'}
                    </span>
                  </button>

                  {profile.avatarDataUrl && (
                    <button
                      type="button"
                      onClick={handleRemoveAvatar}
                      className="vyc-bounce inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-black/12 dark:border-white/14 text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white hover:border-black/30 dark:hover:border-white/30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>

                {avatarError && (
                  <div className="text-xs text-neutral-700 dark:text-neutral-300 bg-black/[0.05] dark:bg-white/[0.07] border border-black/15 dark:border-white/15 rounded-xl px-3 py-2">
                    {avatarError}
                  </div>
                )}

                {/* Pending Profile Photo Preview Before Saving */}
                {pendingAvatarUrl && (
                  <div className="rounded-2xl border border-black/18 dark:border-white/22 bg-white/95 dark:bg-black/70 p-3 space-y-2.5">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full overflow-hidden border border-black/15 dark:border-white/25 shrink-0">
                        <img
                          src={pendingAvatarUrl}
                          alt="Profile preview"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-black dark:text-white">
                          Preview Profile Photo
                        </div>
                        <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                          Looks crisp in your header & profile.
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleConfirmSaveAvatar}
                        className="vyc-bounce flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-black text-white dark:bg-white dark:text-black text-xs font-semibold"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Save Photo</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingAvatarUrl(null)}
                        className="vyc-bounce px-3 py-1.5 rounded-xl border border-black/12 dark:border-white/14 text-xs font-medium text-neutral-600 dark:text-neutral-300"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Inline Username Setup / Edit Form */}
                {isEditingName && (
                  <form onSubmit={handleSaveName} className="space-y-2 pt-1 border-t border-black/8 dark:border-white/10">
                    <label
                      htmlFor="vyc-username-input"
                      className="block text-[11px] font-medium uppercase tracking-wider text-neutral-500 dark:text-neutral-400"
                    >
                      {profile.username ? 'Edit Username' : 'Username Setup'}
                    </label>
                    <input
                      id="vyc-username-input"
                      ref={nameInputRef}
                      type="text"
                      value={draftName}
                      maxLength={32}
                      placeholder="Enter your name (e.g., Rishi)"
                      onChange={(e) => {
                        setDraftName(e.target.value);
                        if (nameError) setNameError(null);
                      }}
                      className="w-full px-3.5 py-2 rounded-xl border border-black/18 dark:border-white/22 bg-white dark:bg-black/80 text-sm text-black dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-black dark:focus:border-white"
                    />
                    {nameError && (
                      <p className="text-xs text-neutral-700 dark:text-neutral-300">
                        {nameError}
                      </p>
                    )}
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        className="vyc-bounce flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-black text-white dark:bg-white dark:text-black text-xs font-semibold"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Save Username</span>
                      </button>
                      {profile.username && (
                        <button
                          type="button"
                          onClick={() => {
                            setDraftName(profile.username);
                            setNameError(null);
                            setIsEditingName(false);
                          }}
                          className="vyc-bounce px-3 py-2 rounded-xl border border-black/12 dark:border-white/14 text-xs font-medium text-neutral-600 dark:text-neutral-300"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>
                )}
              </div>

              {/* Navigation Menu Items */}
              <nav className="space-y-1.5" aria-label="Profile options">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenMyProfile();
                  }}
                  className="vyc-bounce w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border border-transparent hover:border-black/12 dark:hover:border-white/14 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] text-left transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-xl bg-black/[0.06] dark:bg-white/[0.08] flex items-center justify-center">
                      <User className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="text-sm font-medium">My Profile</div>
                      <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        Stats, customization & data controls
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-neutral-400" />
                </button>

                {onOpenAccount && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAccount();
                    }}
                    className="vyc-bounce w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border border-transparent hover:border-black/12 dark:hover:border-white/14 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] text-left transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-xl bg-black/[0.06] dark:bg-white/[0.08] flex items-center justify-center">
                        <Cloud className="w-4 h-4" />
                      </span>
                      <div>
                        <div className="text-sm font-medium">Account &amp; Sign In</div>
                        <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                          Optional cloud sync, backup &amp; recovery
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-400" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenNotifications();
                  }}
                  className="vyc-bounce w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border border-transparent hover:border-black/12 dark:hover:border-white/14 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] text-left transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-xl bg-black/[0.06] dark:bg-white/[0.08] flex items-center justify-center">
                      <Bell className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="text-sm font-medium">Notifications</div>
                      <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        History, reminders & alert preferences
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {unreadNotifCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-black text-white dark:bg-white dark:text-black text-[11px] font-mono font-bold tabular-nums">
                        {unreadNotifCount > 99 ? '99+' : unreadNotifCount}
                      </span>
                    )}
                    <ChevronRight className="w-4 h-4 text-neutral-400" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAppSettings();
                  }}
                  className="vyc-bounce w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border border-transparent hover:border-black/12 dark:hover:border-white/14 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] text-left transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-xl bg-black/[0.06] dark:bg-white/[0.08] flex items-center justify-center">
                      <Settings className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="text-sm font-medium">App Settings</div>
                      <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        Glass presets, fonts & motion
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-neutral-400" />
                </button>

                <button
                  type="button"
                  onClick={() => setShowAbout((prev) => !prev)}
                  aria-expanded={showAbout}
                  className="vyc-bounce w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border border-transparent hover:border-black/12 dark:hover:border-white/14 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] text-left transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-xl bg-black/[0.06] dark:bg-white/[0.08] flex items-center justify-center">
                      <Info className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="text-sm font-medium">About VYC VERSA</div>
                      <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        v{APP_VERSION} · {APP_EDITION_NAME} · 130+ utility tools
                      </div>
                    </div>
                  </div>
                  <ChevronRight
                    className={`w-4 h-4 text-neutral-400 transition-transform ${
                      showAbout ? 'rotate-90' : ''
                    }`}
                  />
                </button>

                {showAbout && (
                  <div className="mx-1.5 rounded-2xl border border-black/10 dark:border-white/12 bg-black/[0.03] dark:bg-white/[0.04] p-3.5 text-xs space-y-1.5 text-neutral-600 dark:text-neutral-300">
                    <div className="font-semibold text-black dark:text-white">
                      VYC VERSA v{APP_VERSION} ({APP_EDITION_NAME})
                    </div>
                    <p className="leading-relaxed">
                      All-in-one monochrome utility workspace with 130+ offline & online tools engineered for speed and privacy.
                    </p>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      Developer: P. Ganesh · {SUPPORT_EMAIL}
                    </p>
                  </div>
                )}
              </nav>

              {/* Reset Profile Option (Preserves Favorites, History, & Tools) */}
              {hasSavedProfile && (
                <div className="pt-2 border-t border-black/8 dark:border-white/10">
                  {!confirmReset ? (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="vyc-bounce w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-2xl border border-black/12 dark:border-white/14 text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Profile Name & Photo</span>
                    </button>
                  ) : (
                    <div className="rounded-2xl border border-black/15 dark:border-white/18 bg-black/[0.04] dark:bg-white/[0.05] p-3 space-y-2">
                      <div className="text-xs text-neutral-600 dark:text-neutral-300">
                        Clear your saved username and profile picture? Your favorites and tool data stay safe.
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onResetProfile();
                            setConfirmReset(false);
                          }}
                          className="vyc-bounce flex-1 px-3 py-1.5 rounded-xl bg-black text-white dark:bg-white dark:text-black text-xs font-semibold"
                        >
                          Confirm Reset
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="vyc-bounce px-3 py-1.5 rounded-xl border border-black/12 dark:border-white/14 text-xs font-medium"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
