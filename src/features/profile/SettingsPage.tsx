import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, CheckCircle2, LogOut, Save, Shield, Volume2 } from 'lucide-react';
import { AVATAR_OPTIONS, Avatar } from '../../components/Avatar';
import { Layout } from '../../components/Layout';
import { api, ApiError } from '../../services/api';
import { useAuthStore } from '../../store/useAuthStore';
import { useSettingsStore } from '../../store/useSettingsStore';

export function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const resetAuth = useAuthStore((s) => s.reset);

  const {
    soundEnabled,
    notificationsEnabled,
    theme,
    toggleSound,
    toggleNotifications,
    setTheme,
  } = useSettingsStore();

  const [username, setUsername] = useState(user?.username || '');
  const [avatar, setAvatar] = useState(user?.avatar || 'prism-gold');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setError(null);
    setSaving(true);
    try {
      const res = await api.updateProfile({ username: username.trim(), avatar });
      setUser(res.user);
      setMessage('Profile updated successfully.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await api.logout().catch(() => {});
    resetAuth();
    navigate('/login', { replace: true });
  };

  return (
    <Layout>
      <div className="max-w-2xl mx-auto space-y-6">
        <h1 className="text-2xl font-extrabold text-white">Settings</h1>

        {/* Profile Edit */}
        <form onSubmit={handleSaveProfile} className="glass-card rounded-2xl p-6 space-y-5">
          <h2 className="font-bold text-white">Profile Customization</h2>

          {message && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              {message}
            </div>
          )}
          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Choose Avatar
            </label>
            <div className="flex flex-wrap gap-3">
              {AVATAR_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setAvatar(opt)}
                  className={`rounded-full p-1 transition-all cursor-pointer ${
                    avatar === opt ? 'ring-2 ring-amber-400 scale-110' : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  <Avatar avatar={opt} username={username || 'Player'} size="md" />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              Display Username
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={24}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:brightness-110 disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>

        {/* Preferences */}
        <div className="glass-card rounded-2xl p-6 space-y-4">
          <h2 className="font-bold text-white">App Preferences</h2>

          <div className="flex items-center justify-between py-2">
            <div className="flex items-center gap-3">
              <Volume2 className="h-5 w-5 text-amber-400" />
              <div>
                <p className="text-sm font-semibold text-white">Sound Effects</p>
                <p className="text-xs text-slate-400">Play subtle audio cues on clicks and wins</p>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleSound}
              className={`h-6 w-11 rounded-full transition-colors cursor-pointer ${
                soundEnabled ? 'bg-emerald-500' : 'bg-slate-700'
              }`}
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white transition-transform ${
                  soundEnabled ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between py-2 border-t border-slate-800/80">
            <div className="flex items-center gap-3">
              <Bell className="h-5 w-5 text-amber-400" />
              <div>
                <p className="text-sm font-semibold text-white">Round Alerts</p>
                <p className="text-xs text-slate-400">Highlight round transitions and rewards</p>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleNotifications}
              className={`h-6 w-11 rounded-full transition-colors cursor-pointer ${
                notificationsEnabled ? 'bg-emerald-500' : 'bg-slate-700'
              }`}
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white transition-transform ${
                  notificationsEnabled ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between py-2 border-t border-slate-800/80">
            <div>
              <p className="text-sm font-semibold text-white">Theme Contrast</p>
              <p className="text-xs text-slate-400">Choose your preferred dark arena tone</p>
            </div>
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value as 'dark' | 'midnight' | 'light')}
              className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
            >
              <option value="dark">Deep Navy (Default)</option>
              <option value="midnight">Midnight Charcoal</option>
              <option value="light">Crisp Light Mode</option>
            </select>
          </div>
        </div>

        {/* Legal & Session */}
        <div className="glass-card rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap gap-4 text-xs text-slate-400">
            <Link to="/legal/privacy" className="hover:text-white inline-flex items-center gap-1">
              <Shield className="h-3.5 w-3.5 text-emerald-400" /> Privacy Policy
            </Link>
            <Link to="/legal/terms" className="hover:text-white">
              Terms &amp; Conditions
            </Link>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 py-3 text-sm font-bold text-rose-300 hover:bg-rose-500/20 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </div>
    </Layout>
  );
}
