import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Ban,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Cpu,
  Database,
  FileText,
  Flag,
  Gauge,
  Globe,
  HardDrive,
  Lock,
  LogOut,
  MessageSquare,
  Moon,
  Radio,
  RefreshCw,
  Shield,
  ShieldOff,
  Sun,
  Timer,
  Trash2,
  Users,
} from 'lucide-react';
import type { ThemeMode } from '../hooks/useTheme';
import { AdminBtebResultPanel } from './AdminBtebResultPanel';
import { AdminBtebNoticesPanel } from './AdminBtebNoticesPanel';
import { getSeoSitemapHealthSummary } from '../shared/seoRoutes';
import {
  getWebVitalsSnapshot,
  subscribeWebVitals,
  type WebVitalRating,
  type WebVitalsSnapshot,
} from '../utils/webVitals';
import {
  formatAutoShieldLabel,
  formatSponsorPitchText,
  formatSponsorUptime,
  type SponsorProofSnapshot,
} from '../shared/sponsorProof';

interface AdminStats {
  onlineUsers: number;
  activeRooms: number;
  activeBans: number;
  totalReports: number;
  uptimeSec: number;
}

interface AdminBanRecord {
  ip: string;
  reason: string;
  source: 'auto_report' | 'strike_limit' | 'admin';
  bannedAt: number;
  expiresAt: number | null;
}

interface AdminReportMessage {
  senderRole: 'reporter' | 'reported';
  text: string;
  timestamp: number;
}

interface AdminReportRecord {
  id: string;
  createdAt: number;
  reason: string;
  reportedIp: string;
  isCurrentlyBanned: boolean;
  lastMessages: AdminReportMessage[];
}

interface AdminLatencyPercentiles {
  p50: number;
  p95: number;
  p99: number;
  samples: number;
}

interface AdminAutoShieldEvent {
  timestamp: number;
  action:
    | 'auto_engaged'
    | 'auto_extended'
    | 'auto_recovered'
    | 'manual_enabled'
    | 'manual_disabled'
    | 'manual_auto_resumed';
  mode: 'normal' | 'auto' | 'manual_on' | 'manual_off';
  reason: string;
  pressure60s: number;
}

interface AdminAutoShieldSnapshot {
  mode: 'normal' | 'auto' | 'manual_on' | 'manual_off';
  enabled: boolean;
  activatedAt: number | null;
  autoExpiresAt: number | null;
  threshold60s: number;
  recoveryThreshold60s: number;
  durationMs: number;
  pressure: {
    total: number;
    httpRateLimits: number;
    wsUpgradeBursts: number;
    malformedPayloads: number;
    windowSec: number;
  };
  recentEvents: AdminAutoShieldEvent[];
}

interface AdminServerHealth {
  status: 'ok';
  uptime: number;
  onlineCount: number;
  activeConnections: number;
  activeRooms: number;
  activeE2eeRooms?: number;
  activeP2pRooms?: number;
  activeTongTables?: number;
  tongUsers?: number;
  waitingQueueDepth: number;
  memory: {
    rssMb: number;
    heapUsedMb: number;
    heapTotalMb: number;
  };
  eventLoopLagMs: number;
  latencyMs?: {
    http: AdminLatencyPercentiles;
    ws: AdminLatencyPercentiles;
  };
  stateAdapter: 'in-memory' | 'redis';
  backpressureSkipped: number;
  maxConnectionsPerIp: number;
  maxTotalConnections?: number;
  highShieldMode?: boolean;
  highShieldActivatedAt?: number | null;
  autoShield?: AdminAutoShieldSnapshot;
}

interface AdminConfessionItem {
  id: string;
  text: string;
  institute: string;
  department: string | null;
  category: string;
  createdAt: number;
  expiresAt: number;
  totalReactions: number;
  reportCount: number;
  hidden: boolean;
  posterIp: string;
}

interface AdminOverview {
  stats: AdminStats;
  health?: AdminServerHealth;
  sponsorProof?: SponsorProofSnapshot;
  bans: AdminBanRecord[];
  reports: AdminReportRecord[];
  confessions?: AdminConfessionItem[];
}

interface AdminDashboardProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onBackToApp: () => void;
}

function formatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '';
  }
}

function formatExpiry(expiresAt: number | null): string {
  if (expiresAt === null) return 'Permanent';
  const remainingMs = expiresAt - Date.now();
  if (remainingMs <= 0) return 'Expiring';
  const totalMinutes = Math.ceil(remainingMs / 60_000);
  if (totalMinutes < 60) return `${totalMinutes}m left`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours}h ${mins}m left` : `${hours}h left`;
}

function formatSourceLabel(source: AdminBanRecord['source']): string {
  if (source === 'auto_report') return '2-Report Auto';
  if (source === 'strike_limit') return '3rd Strike';
  return 'Admin';
}

function formatUptime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const days = Math.floor(safe / 86_400);
  const hours = Math.floor((safe % 86_400) / 3_600);
  const mins = Math.floor((safe % 3_600) / 60);
  const secs = safe % 60;
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export function AdminDashboard({
  theme,
  onToggleTheme,
  onBackToApp,
}: AdminDashboardProps) {
  const [availability, setAvailability] = useState<
    'checking' | 'disabled' | 'ready'
  >('checking');
  // Stored strictly in memory (never localStorage or sessionStorage)
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [expandedReportId, setExpandedReportId] = useState<string | null>(null);

  // Manual ban form state
  const [manualIp, setManualIp] = useState('');
  const [manualDuration, setManualDuration] = useState<'24h' | 'permanent'>(
    '24h',
  );
  const [manualReason, setManualReason] = useState('');
  const [busyIp, setBusyIp] = useState<string | null>(null);
  const [togglingShield, setTogglingShield] = useState(false);

  // Admin-only live Core Web Vitals & SEO Sitemap Health state
  const [webVitals, setWebVitals] = useState<WebVitalsSnapshot>(() =>
    getWebVitalsSnapshot(),
  );
  const [copiedSitemap, setCopiedSitemap] = useState(false);
  const [copiedSponsorPitch, setCopiedSponsorPitch] = useState(false);

  useEffect(() => subscribeWebVitals(setWebVitals), []);

  useEffect(() => {
    if (!copiedSitemap) return;
    const timer = window.setTimeout(() => setCopiedSitemap(false), 2200);
    return () => window.clearTimeout(timer);
  }, [copiedSitemap]);

  useEffect(() => {
    if (!copiedSponsorPitch) return;
    const timer = window.setTimeout(() => setCopiedSponsorPitch(false), 2400);
    return () => window.clearTimeout(timer);
  }, [copiedSponsorPitch]);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/status', { cache: 'no-store' })
      .then((res) => {
        if (!active) return;
        if (res.status === 404) {
          setAvailability('disabled');
        } else if (res.ok) {
          setAvailability('ready');
        } else {
          setAvailability('disabled');
        }
      })
      .catch(() => {
        if (active) setAvailability('disabled');
      });
    return () => {
      active = false;
    };
  }, []);

  const fetchOverview = useCallback(async (token: string) => {
    setLoadingOverview(true);
    try {
      const res = await fetch('/api/admin/overview', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: 'no-store',
      });
      if (res.status === 401 || res.status === 404) {
        setSessionToken(null);
        setOverview(null);
        setAuthError(
          res.status === 404
            ? 'Admin moderation is disabled on this server.'
            : 'Session expired. Please sign in again.',
        );
        return;
      }
      if (!res.ok) {
        throw new Error('Failed to load moderation data');
      }
      const data = (await res.json()) as AdminOverview;
      setOverview(data);
      setActionError(null);
    } catch {
      setActionError('Could not refresh moderation stats. Please retry.');
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  useEffect(() => {
    if (!sessionToken) return;
    fetchOverview(sessionToken);
    const interval = window.setInterval(() => {
      fetchOverview(sessionToken);
    }, 10_000);
    return () => window.clearInterval(interval);
  }, [sessionToken, fetchOverview]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const secret = passwordInput.trim();
    if (!secret) return;
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        token?: string;
        error?: string;
      };
      if (res.status === 404) {
        setAvailability('disabled');
        return;
      }
      if (!res.ok || !body.token) {
        setAuthError(body.error ?? 'Invalid admin password.');
        return;
      }
      setPasswordInput('');
      setSessionToken(body.token);
    } catch {
      setAuthError('Network error while authenticating.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    const token = sessionToken;
    setSessionToken(null);
    setOverview(null);
    if (!token) return;
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      // Ignore logout network failures
    }
  };

  const handleToggleShieldMode = async (nextEnabled: boolean) => {
    if (!sessionToken) return;
    setTogglingShield(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await fetch('/api/admin/shield-mode', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ enabled: nextEnabled }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setActionError(body.error ?? 'Could not update High-Shield Mode.');
        return;
      }
      setActionNotice(
        nextEnabled
          ? 'Manual High-Shield engaged: per-IP caps and rate limits tightened by 50%.'
          : 'Manual override active: High-Shield disabled and Auto-Shield paused until resumed.',
      );
      await fetchOverview(sessionToken);
    } catch {
      setActionError('Network error while updating High-Shield Mode.');
    } finally {
      setTogglingShield(false);
    }
  };

  const handleResumeAutoShield = async () => {
    if (!sessionToken) return;
    setTogglingShield(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await fetch('/api/admin/shield-mode', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ mode: 'auto' }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setActionError(body.error ?? 'Could not restore Auto-Shield monitoring.');
        return;
      }
      setActionNotice(
        'Autonomous Auto-Shield restored: server will auto-mitigate floods and self-heal.',
      );
      await fetchOverview(sessionToken);
    } catch {
      setActionError('Network error while restoring Auto-Shield.');
    } finally {
      setTogglingShield(false);
    }
  };

  const handleBanIp = async (
    ip: string,
    duration: '24h' | 'permanent',
    reason?: string,
  ) => {
    if (!sessionToken) return;
    setBusyIp(ip);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await fetch('/api/admin/bans', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ ip, duration, reason }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setActionError(body.error ?? 'Could not apply IP ban.');
        return;
      }
      setActionNotice(
        `Banned ${ip} (${duration === 'permanent' ? 'Permanent' : '24 hours'}).`,
      );
      await fetchOverview(sessionToken);
    } catch {
      setActionError('Network error while banning IP.');
    } finally {
      setBusyIp(null);
    }
  };

  const handleUnbanIp = async (ip: string) => {
    if (!sessionToken) return;
    setBusyIp(ip);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await fetch(`/api/admin/bans/${encodeURIComponent(ip)}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${sessionToken}`,
        },
      });
      if (!res.ok) {
        setActionError('Could not unban IP address.');
        return;
      }
      setActionNotice(`Unbanned ${ip}.`);
      await fetchOverview(sessionToken);
    } catch {
      setActionError('Network error while unbanning IP.');
    } finally {
      setBusyIp(null);
    }
  };

  const handleManualBanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualIp.trim();
    if (!cleaned) return;
    await handleBanIp(
      cleaned,
      manualDuration,
      manualReason.trim() || undefined,
    );
    setManualIp('');
    setManualReason('');
  };

  const handleDeleteConfession = async (confessionId: string) => {
    if (!sessionToken) return;
    setBusyIp(confessionId);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await fetch(
        `/api/admin/confessions/${encodeURIComponent(confessionId)}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${sessionToken}`,
          },
        },
      );
      if (!res.ok) {
        setActionError('Could not delete confession.');
        return;
      }
      setActionNotice('Deleted confession from the 24h wall.');
      await fetchOverview(sessionToken);
    } catch {
      setActionError('Network error while deleting confession.');
    } finally {
      setBusyIp(null);
    }
  };

  return (
    <div
      data-testid="admin-dashboard"
      className="min-h-dvh bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 flex flex-col"
    >
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md">
        <div className="max-w-6xl mx-auto h-14 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Shield className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0" />
            <div className="flex items-center gap-1.5 text-sm min-w-0">
              <span className="font-display font-semibold truncate">
                Polytechnic Strangers
              </span>
              <span className="text-zinc-400">/</span>
              <span className="text-zinc-600 dark:text-zinc-300 font-medium truncate">
                Moderation
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {sessionToken && (
              <button
                type="button"
                onClick={() => fetchOverview(sessionToken)}
                disabled={loadingOverview}
                className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-0 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-stone-100 dark:hover:bg-zinc-800 text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loadingOverview ? 'animate-spin' : ''}`}
                />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle color theme"
              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            {sessionToken && (
              <button
                type="button"
                onClick={handleLogout}
                className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-0 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-stone-100 dark:hover:bg-zinc-800 text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            )}

            <button
              type="button"
              onClick={onBackToApp}
              className="min-h-[44px] sm:min-h-[38px] px-3 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Chat App</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {availability === 'checking' && (
          <div className="max-w-md mx-auto mt-16 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
            Checking moderation endpoint…
          </div>
        )}

        {availability === 'disabled' && (
          <div
            data-testid="admin-unavailable"
            className="max-w-md mx-auto mt-12 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-4"
          >
            <div className="flex items-center gap-2.5 text-amber-600 dark:text-amber-400">
              <ShieldOff className="w-5 h-5 shrink-0" />
              <h1 className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                404 — Admin Panel Disabled
              </h1>
            </div>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              The private moderation console is turned off because{' '}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-stone-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200">
                ADMIN_SECRET
              </code>{' '}
              is not configured on the server. Set a strong secret in your
              server <code className="font-mono text-xs">.env</code> file and
              restart to enable access.
            </p>
            <button
              type="button"
              onClick={onBackToApp}
              className="w-full min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-semibold cursor-pointer"
            >
              Return to Polytechnic Strangers
            </button>
          </div>
        )}

        {availability === 'ready' && !sessionToken && (
          <div
            data-testid="admin-login-card"
            className="max-w-md mx-auto mt-12 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-5"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-teal-600 dark:text-teal-400">
                <Lock className="w-4 h-4" />
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Private Access
                </span>
              </div>
              <h1 className="font-display text-xl font-bold">
                Moderation Sign In
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Enter your server admin secret to review live reports and manage
                IP bans.
              </p>
            </div>

            {authError && (
              <div
                role="alert"
                data-testid="admin-auth-error"
                className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-secret-input"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Admin Password
                </label>
                <input
                  id="admin-secret-input"
                  data-testid="admin-secret-input"
                  type="password"
                  autoComplete="current-password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Enter ADMIN_SECRET"
                  className="w-full min-h-[44px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 px-3.5 text-sm focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
                />
              </div>

              <button
                type="submit"
                data-testid="admin-login-submit"
                disabled={authLoading || passwordInput.trim().length === 0}
                className="w-full min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                {authLoading ? 'Verifying…' : 'Unlock Moderation Console'}
              </button>
            </form>
          </div>
        )}

        {availability === 'ready' && sessionToken && (
          <div data-testid="admin-console-body" className="space-y-6">
            {/* Feedback Alerts */}
            {actionNotice && (
              <div
                role="status"
                className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200 flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{actionNotice}</span>
              </div>
            )}
            {actionError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{actionError}</span>
              </div>
            )}

            {/* 4 Live KPI Metrics (Single-Elevation Grid, Tabular Numerals) */}
            <section
              aria-label="Live server statistics"
              className="grid grid-cols-2 lg:grid-cols-4 gap-3"
            >
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
                <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                  <span>Online Users</span>
                  <Users className="w-4 h-4 text-emerald-500" />
                </div>
                <p
                  data-testid="admin-stat-online"
                  className="mt-2 font-mono text-2xl font-bold tabular-nums"
                >
                  {overview?.stats.onlineUsers ?? '—'}
                </p>
              </div>

              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
                <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                  <span>Active Rooms</span>
                  <MessageSquare className="w-4 h-4 text-teal-500" />
                </div>
                <p
                  data-testid="admin-stat-rooms"
                  className="mt-2 font-mono text-2xl font-bold tabular-nums"
                >
                  {overview?.stats.activeRooms ?? '—'}
                </p>
              </div>

              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
                <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                  <span>Active IP Bans</span>
                  <Ban className="w-4 h-4 text-rose-500" />
                </div>
                <p
                  data-testid="admin-stat-bans"
                  className="mt-2 font-mono text-2xl font-bold tabular-nums"
                >
                  {overview?.stats.activeBans ?? '—'}
                </p>
              </div>

              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
                <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                  <span>Recent Reports (24h)</span>
                  <Flag className="w-4 h-4 text-amber-500" />
                </div>
                <p
                  data-testid="admin-stat-reports"
                  className="mt-2 font-mono text-2xl font-bold tabular-nums"
                >
                  {overview?.stats.totalReports ?? '—'}
                </p>
              </div>
            </section>

            {/* Autonomous Anti-DDoS Auto-Shield & Manual Override Control */}
            {overview?.health &&
              (() => {
                const shield = overview.health.autoShield;
                const shieldMode =
                  shield?.mode ??
                  (overview.health.highShieldMode ? 'manual_on' : 'normal');
                const isShieldActive = Boolean(overview.health.highShieldMode);
                const isManualOverride =
                  shieldMode === 'manual_on' || shieldMode === 'manual_off';
                const pressureTotal = shield?.pressure.total ?? 0;
                const threshold60s = shield?.threshold60s ?? 45;
                const pressurePct = Math.min(
                  100,
                  Math.round((pressureTotal / Math.max(1, threshold60s)) * 100),
                );
                const remainingAutoSec =
                  shieldMode === 'auto' && shield?.autoExpiresAt
                    ? Math.max(
                        0,
                        Math.ceil((shield.autoExpiresAt - Date.now()) / 1000),
                      )
                    : null;
                const modeLabel =
                  shieldMode === 'auto'
                    ? 'AUTO-SHIELD ACTIVE'
                    : shieldMode === 'manual_on'
                      ? 'MANUAL HIGH-SHIELD'
                      : shieldMode === 'manual_off'
                        ? 'AUTO-SHIELD PAUSED'
                        : 'AUTO-SHIELD ARMED';

                return (
                  <section
                    aria-label="Under Attack High-Shield Mode"
                    data-testid="admin-shield-card"
                    className={`rounded-xl border overflow-hidden transition-colors ${
                      isShieldActive
                        ? 'border-rose-300 dark:border-rose-500/35 bg-rose-50/75 dark:bg-[#19131a]'
                        : 'border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f]'
                    }`}
                  >
                    <div className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            isShieldActive
                              ? 'bg-rose-600 text-white'
                              : 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20'
                          }`}
                        >
                          <Shield className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="font-display text-sm font-semibold">
                              Autonomous Anti-DDoS Auto-Shield
                            </h2>
                            <span
                              data-testid="admin-shield-status-badge"
                              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold tracking-tight ${
                                isShieldActive
                                  ? 'bg-rose-600 text-white'
                                  : shieldMode === 'manual_off'
                                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                                    : 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/25'
                              }`}
                            >
                              {modeLabel}
                            </span>
                            {remainingAutoSec !== null && (
                              <span className="font-mono text-[11px] text-rose-700 dark:text-rose-300 tabular-nums">
                                Recovery check in {formatUptime(remainingAutoSec)}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                            {isShieldActive
                              ? `Flood defense engaged: per-IP cap halved to ${overview.health.maxConnectionsPerIp}/IP and API/WS/message rate limits tightened by 50%.`
                              : shieldMode === 'manual_off'
                                ? 'Manual override is holding Normal limits. Click Resume Auto to re-arm autonomous self-healing defense.'
                                : `Auto-engages High-Shield for ${Math.round((shield?.durationMs ?? 600_000) / 60_000)}m at ${threshold60s} flood signals/60s and auto-recovers below ${shield?.recoveryThreshold60s ?? 11}.`}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {isManualOverride && (
                          <button
                            type="button"
                            data-testid="admin-shield-resume-auto-btn"
                            disabled={togglingShield}
                            onClick={() => void handleResumeAutoShield()}
                            className="min-h-[44px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 border border-zinc-300 dark:border-white/[0.12] bg-white dark:bg-[#191e2a] hover:bg-zinc-50 dark:hover:bg-white/[0.06] text-zinc-800 dark:text-zinc-100 whitespace-nowrap cursor-pointer disabled:opacity-60"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Resume Auto</span>
                          </button>
                        )}

                        <button
                          type="button"
                          data-testid="admin-shield-toggle-btn"
                          disabled={togglingShield}
                          onClick={() =>
                            void handleToggleShieldMode(!isShieldActive)
                          }
                          className={`min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0 whitespace-nowrap transition-transform active:scale-[0.98] cursor-pointer disabled:opacity-60 ${
                            isShieldActive
                              ? 'bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-900'
                              : 'bg-rose-600 hover:bg-rose-700 text-white'
                          }`}
                        >
                          {isShieldActive ? (
                            <>
                              <ShieldOff className="w-4 h-4" />
                              <span>
                                {togglingShield
                                  ? 'Updating...'
                                  : 'Disable High-Shield'}
                              </span>
                            </>
                          ) : (
                            <>
                              <AlertTriangle className="w-4 h-4" />
                              <span>
                                {togglingShield
                                  ? 'Enabling...'
                                  : 'Enable High-Shield'}
                              </span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Rolling 60s Flood Pressure Telemetry Strip */}
                    {shield && (
                      <div className="px-4 py-3 border-t border-zinc-200 dark:border-white/[0.08] bg-stone-50/70 dark:bg-[#0f131b] space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                          <span className="text-zinc-600 dark:text-zinc-400">
                            60s Flood Pressure:{' '}
                            <strong
                              data-testid="admin-shield-pressure"
                              className={
                                pressureTotal >= threshold60s
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : pressureTotal > shield.recoveryThreshold60s
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-emerald-600 dark:text-emerald-400'
                              }
                            >
                              {pressureTotal} / {threshold60s}
                            </strong>
                          </span>
                          <span className="text-zinc-500 dark:text-zinc-400">
                            API 429: {shield.pressure.httpRateLimits} · WS
                            burst: {shield.pressure.wsUpgradeBursts} · Malformed:{' '}
                            {shield.pressure.malformedPayloads}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-zinc-200 dark:bg-white/[0.06] overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              pressureTotal >= threshold60s
                                ? 'bg-rose-500'
                                : pressureTotal > shield.recoveryThreshold60s
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-500'
                            }`}
                            style={{ width: `${pressurePct}%` }}
                          />
                        </div>

                        {/* Bounded 10-Event Auto-Shield Audit Ring Buffer (Zero PII) */}
                        {shield.recentEvents.length > 0 && (
                          <div className="pt-1.5 border-t border-zinc-200/80 dark:border-white/[0.06]">
                            <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-500 mb-1.5">
                              Recent Auto-Shield Transitions (Last{' '}
                              {shield.recentEvents.length} · Zero PII)
                            </p>
                            <div
                              data-testid="admin-shield-events"
                              className="max-h-32 overflow-y-auto space-y-1 pr-1"
                            >
                              {shield.recentEvents.map((ev, idx) => (
                                <div
                                  key={`${ev.timestamp}_${ev.action}_${idx}`}
                                  className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono px-2 py-1 rounded-md bg-white/80 dark:bg-[#191e2a]/80 border border-zinc-200/70 dark:border-white/[0.05]"
                                >
                                  <span className="text-zinc-700 dark:text-zinc-300 truncate">
                                    <span className="text-zinc-400 dark:text-zinc-500 tabular-nums mr-2">
                                      {formatTime(ev.timestamp)}
                                    </span>
                                    {ev.reason}
                                  </span>
                                  <span className="text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">
                                    {ev.pressure60s}/60s
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                );
              })()}

            {/* Live Server Health & Scaling Telemetry Card (NOC Studio Graphite) */}
            {overview?.health && (
              <section
                aria-label="Server health telemetry"
                data-testid="admin-server-health-card"
                className="rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-zinc-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <h2 className="font-display text-sm font-semibold">
                      Server Health &amp; Scaling Telemetry
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                    <span
                      data-testid="admin-health-adapter"
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-semibold ${
                        overview.health.stateAdapter === 'redis'
                          ? 'border-emerald-300 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#191e2a] text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      <Database className="w-3.5 h-3.5" />
                      <span>Adapter: {overview.health.stateAdapter}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-zinc-500 dark:text-zinc-400 tabular-nums">
                      <Timer className="w-3.5 h-3.5" />
                      <span>Up {formatUptime(overview.health.uptime)}</span>
                    </span>
                  </div>
                </div>

                {/* Row 1: Core Capacity & Runtime Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200 dark:divide-white/[0.08]">
                  <div className="p-3.5 space-y-1">
                    <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      Active WS
                    </p>
                    <p
                      data-testid="admin-health-ws"
                      className="font-mono text-base font-bold tabular-nums"
                    >
                      {overview.health.activeConnections}
                    </p>
                    <p className="text-[11px] text-zinc-400 dark:text-zinc-500 font-mono tabular-nums">
                      Cap {overview.health.maxConnectionsPerIp}/IP · Max{' '}
                      {overview.health.maxTotalConnections ?? 10000}
                    </p>
                  </div>

                  <div className="p-3.5 space-y-1">
                    <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      Active Rooms
                    </p>
                    <p
                      data-testid="admin-health-rooms"
                      className="font-mono text-base font-bold tabular-nums"
                    >
                      {overview.health.activeRooms}
                    </p>
                    <p className="text-[11px] text-zinc-400 dark:text-zinc-500 font-mono tabular-nums">
                      1:1 · {overview.health.activeTongTables ?? 0} Tong tables
                    </p>
                  </div>

                  <div className="p-3.5 space-y-1">
                    <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      Queue Depth
                    </p>
                    <p
                      data-testid="admin-health-queue"
                      className="font-mono text-base font-bold tabular-nums"
                    >
                      {overview.health.waitingQueueDepth}
                    </p>
                    <p className="text-[11px] text-zinc-400 dark:text-zinc-500">
                      Waiting match
                    </p>
                  </div>

                  <div className="p-3.5 space-y-1">
                    <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1">
                      <HardDrive className="w-3 h-3" />
                      <span>Memory RSS</span>
                    </p>
                    <p
                      data-testid="admin-health-rss"
                      className="font-mono text-base font-bold tabular-nums"
                    >
                      {overview.health.memory.rssMb} MB
                    </p>
                    <p className="text-[11px] text-zinc-400 dark:text-zinc-500 font-mono tabular-nums">
                      Heap {overview.health.memory.heapUsedMb}/
                      {overview.health.memory.heapTotalMb} MB
                    </p>
                  </div>

                  <div className="p-3.5 space-y-1">
                    <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1">
                      <Cpu className="w-3 h-3" />
                      <span>Event Loop Lag</span>
                    </p>
                    <p
                      data-testid="admin-health-lag"
                      className={`font-mono text-base font-bold tabular-nums ${
                        overview.health.eventLoopLagMs < 30
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : overview.health.eventLoopLagMs < 100
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {overview.health.eventLoopLagMs.toFixed(1)} ms
                    </p>
                    <p className="text-[11px] text-zinc-400 dark:text-zinc-500">
                      {overview.health.eventLoopLagMs < 30
                        ? 'Nominal'
                        : overview.health.eventLoopLagMs < 100
                          ? 'Elevated'
                          : 'High load'}
                    </p>
                  </div>

                  <div className="p-3.5 space-y-1">
                    <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      Backpressure
                    </p>
                    <p
                      data-testid="admin-health-backpressure"
                      className="font-mono text-base font-bold tabular-nums"
                    >
                      {overview.health.backpressureSkipped}
                    </p>
                    <p className="text-[11px] text-zinc-400 dark:text-zinc-500">
                      Slow frames skipped
                    </p>
                  </div>
                </div>

                {/* Row 2: Live p50 / p95 / p99 Latency & Deep-Tech Room Telemetry */}
                <div className="grid grid-cols-1 md:grid-cols-3 border-t border-zinc-200 dark:border-white/[0.08] divide-y md:divide-y-0 md:divide-x divide-zinc-200 dark:divide-white/[0.08] bg-stone-50/60 dark:bg-[#0f131b]">
                  <div
                    data-testid="admin-health-http-latency"
                    className="p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                        HTTP / API Latency
                      </span>
                      <span className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500 tabular-nums">
                        n={overview.health.latencyMs?.http.samples ?? 0}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
                      <div className="rounded-lg bg-white dark:bg-[#191e2a] border border-zinc-200/80 dark:border-white/[0.06] px-2.5 py-1.5">
                        <p className="text-[10px] text-zinc-400">p50</p>
                        <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                          {(overview.health.latencyMs?.http.p50 ?? 0).toFixed(1)}
                          ms
                        </p>
                      </div>
                      <div className="rounded-lg bg-white dark:bg-[#191e2a] border border-zinc-200/80 dark:border-white/[0.06] px-2.5 py-1.5">
                        <p className="text-[10px] text-zinc-400">p95</p>
                        <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-100">
                          {(overview.health.latencyMs?.http.p95 ?? 0).toFixed(1)}
                          ms
                        </p>
                      </div>
                      <div className="rounded-lg bg-white dark:bg-[#191e2a] border border-zinc-200/80 dark:border-white/[0.06] px-2.5 py-1.5">
                        <p className="text-[10px] text-zinc-400">p99</p>
                        <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-100">
                          {(overview.health.latencyMs?.http.p99 ?? 0).toFixed(1)}
                          ms
                        </p>
                      </div>
                    </div>
                  </div>

                  <div
                    data-testid="admin-health-ws-latency"
                    className="p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                        WebSocket Relay Latency
                      </span>
                      <span className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500 tabular-nums">
                        n={overview.health.latencyMs?.ws.samples ?? 0}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
                      <div className="rounded-lg bg-white dark:bg-[#191e2a] border border-zinc-200/80 dark:border-white/[0.06] px-2.5 py-1.5">
                        <p className="text-[10px] text-zinc-400">p50</p>
                        <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                          {(overview.health.latencyMs?.ws.p50 ?? 0).toFixed(1)}ms
                        </p>
                      </div>
                      <div className="rounded-lg bg-white dark:bg-[#191e2a] border border-zinc-200/80 dark:border-white/[0.06] px-2.5 py-1.5">
                        <p className="text-[10px] text-zinc-400">p95</p>
                        <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-100">
                          {(overview.health.latencyMs?.ws.p95 ?? 0).toFixed(1)}ms
                        </p>
                      </div>
                      <div className="rounded-lg bg-white dark:bg-[#191e2a] border border-zinc-200/80 dark:border-white/[0.06] px-2.5 py-1.5">
                        <p className="text-[10px] text-zinc-400">p99</p>
                        <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-100">
                          {(overview.health.latencyMs?.ws.p99 ?? 0).toFixed(1)}ms
                        </p>
                      </div>
                    </div>
                  </div>

                  <div
                    data-testid="admin-health-deeptech-rooms"
                    className="p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                        Deep-Tech Active Rooms
                      </span>
                      <span className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500">
                        Anonymized
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 font-mono tabular-nums">
                      <div className="rounded-lg bg-white dark:bg-[#191e2a] border border-zinc-200/80 dark:border-white/[0.06] px-2.5 py-1.5 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                          <Lock className="w-3 h-3 text-emerald-500" />
                          <span>E2E</span>
                        </span>
                        <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                          {overview.health.activeE2eeRooms ?? 0}
                        </span>
                      </div>
                      <div className="rounded-lg bg-white dark:bg-[#191e2a] border border-zinc-200/80 dark:border-white/[0.06] px-2.5 py-1.5 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                          <Radio className="w-3 h-3 text-emerald-500" />
                          <span>P2P</span>
                        </span>
                        <span className="text-sm font-bold text-zinc-800 dark:text-zinc-100">
                          {overview.health.activeP2pRooms ?? 0}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Admin-Only Live Core Web Vitals & Programmatic SEO Sitemap Health */}
            {(() => {
              const origin =
                typeof window !== 'undefined'
                  ? window.location.origin
                  : 'https://polytechnicstrangers.bd';
              const seoHealth = getSeoSitemapHealthSummary(origin);
              const badgeFor = (rating: WebVitalRating) => {
                if (rating === 'good') {
                  return {
                    label: 'Good',
                    cls: 'border-emerald-300 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
                  };
                }
                if (rating === 'needs-improvement') {
                  return {
                    label: 'Needs Work',
                    cls: 'border-amber-300 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300',
                  };
                }
                if (rating === 'poor') {
                  return {
                    label: 'Poor',
                    cls: 'border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300',
                  };
                }
                return {
                  label: 'Waiting',
                  cls: 'border-zinc-200 dark:border-white/[0.08] bg-stone-50 dark:bg-[#191e2a] text-zinc-500 dark:text-zinc-400',
                };
              };

              const lcpBadge = badgeFor(webVitals.lcpRating);
              const clsBadge = badgeFor(webVitals.clsRating);
              const inpBadge = badgeFor(webVitals.inpRating);

              const handleCopySitemapUrl = async () => {
                try {
                  await navigator.clipboard.writeText(seoHealth.sitemapUrl);
                  setCopiedSitemap(true);
                } catch {
                  setActionError('Could not copy sitemap URL to clipboard.');
                }
              };

              return (
                <section
                  aria-label="Core Web Vitals and SEO health"
                  data-testid="admin-cwv-seo-card"
                  className="rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] overflow-hidden"
                >
                  <div className="px-4 py-3 border-b border-zinc-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Gauge className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <h2 className="font-display text-sm font-semibold">
                        Core Web Vitals (Live) &amp; SEO Sitemap Health
                      </h2>
                    </div>
                    <button
                      type="button"
                      data-testid="admin-copy-sitemap-btn"
                      onClick={() => void handleCopySitemapUrl()}
                      className="min-h-[34px] px-3 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-stone-50 dark:bg-[#191e2a] hover:border-emerald-500/50 text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      {copiedSitemap ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                          <span>Sitemap URL Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-emerald-500" />
                          <span>Copy Sitemap URL</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200 dark:divide-white/[0.08]">
                    {/* Native PerformanceObserver Core Web Vitals */}
                    <div className="lg:col-span-6 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          Browser Native PerformanceObserver (0 KB)
                        </p>
                        <span className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500">
                          {webVitals.supported ? 'Active' : 'Unsupported'}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2.5">
                        <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.06] bg-stone-50/70 dark:bg-[#0f131b] p-3 space-y-1.5">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                              LCP
                            </span>
                            <span
                              className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded border ${lcpBadge.cls}`}
                            >
                              {lcpBadge.label}
                            </span>
                          </div>
                          <p
                            data-testid="admin-cwv-lcp"
                            className="font-mono text-base font-bold tabular-nums"
                          >
                            {webVitals.lcpMs !== null
                              ? `${webVitals.lcpMs} ms`
                              : '—'}
                          </p>
                          <p className="text-[10px] text-zinc-400 font-mono">
                            Target ≤ 2500ms
                          </p>
                        </div>

                        <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.06] bg-stone-50/70 dark:bg-[#0f131b] p-3 space-y-1.5">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                              CLS
                            </span>
                            <span
                              className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded border ${clsBadge.cls}`}
                            >
                              {clsBadge.label}
                            </span>
                          </div>
                          <p
                            data-testid="admin-cwv-cls"
                            className="font-mono text-base font-bold tabular-nums"
                          >
                            {webVitals.cls !== null
                              ? webVitals.cls.toFixed(3)
                              : '0.000'}
                          </p>
                          <p className="text-[10px] text-zinc-400 font-mono">
                            Target ≤ 0.100
                          </p>
                        </div>

                        <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.06] bg-stone-50/70 dark:bg-[#0f131b] p-3 space-y-1.5">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                              INP
                            </span>
                            <span
                              className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded border ${inpBadge.cls}`}
                            >
                              {inpBadge.label}
                            </span>
                          </div>
                          <p
                            data-testid="admin-cwv-inp"
                            className="font-mono text-base font-bold tabular-nums"
                          >
                            {webVitals.inpMs !== null
                              ? `${webVitals.inpMs} ms`
                              : '—'}
                          </p>
                          <p className="text-[10px] text-zinc-400 font-mono">
                            Target ≤ 200ms
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Programmatic SEO & Sitemap Coverage */}
                    <div className="lg:col-span-6 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1.5">
                          <Globe className="w-3.5 h-3.5 text-emerald-500" />
                          <span>Indexable Sitemap &amp; Schema Status</span>
                        </p>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded border border-emerald-300 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold">
                          Canonical + SSR Active
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center font-mono tabular-nums">
                        <div className="rounded-lg border border-zinc-200/80 dark:border-white/[0.06] bg-stone-50/70 dark:bg-[#0f131b] px-2.5 py-2">
                          <p className="text-[10px] text-zinc-400">Total URLs</p>
                          <p
                            data-testid="admin-seo-total-urls"
                            className="text-sm font-bold text-emerald-600 dark:text-emerald-400"
                          >
                            {seoHealth.totalUrls}
                          </p>
                        </div>
                        <div className="rounded-lg border border-zinc-200/80 dark:border-white/[0.06] bg-stone-50/70 dark:bg-[#0f131b] px-2.5 py-2">
                          <p className="text-[10px] text-zinc-400">Core/Tools</p>
                          <p className="text-sm font-bold">
                            {seoHealth.coreRoutesCount}
                          </p>
                        </div>
                        <div className="rounded-lg border border-zinc-200/80 dark:border-white/[0.06] bg-stone-50/70 dark:bg-[#0f131b] px-2.5 py-2">
                          <p className="text-[10px] text-zinc-400">Polytechnics</p>
                          <p className="text-sm font-bold">
                            {seoHealth.polytechnicCount}
                          </p>
                        </div>
                        <div className="rounded-lg border border-zinc-200/80 dark:border-white/[0.06] bg-stone-50/70 dark:bg-[#0f131b] px-2.5 py-2">
                          <p className="text-[10px] text-zinc-400">Depts</p>
                          <p className="text-sm font-bold">
                            {seoHealth.departmentCount}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                        <span className="truncate">
                          {seoHealth.sitemapUrl}
                        </span>
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 shrink-0">
                          {seoHealth.schemasEnabled.join(' · ')}
                        </span>
                      </div>
                    </div>
                  </div>
                </section>
              );
            })()}

            {/* Read-Only Zero-PII Sponsor Proof Snapshot (VPS Sponsor Pitch Panel) */}
            {overview?.sponsorProof && (() => {
              const proof = overview.sponsorProof;
              const shieldStatusText = formatAutoShieldLabel(proof.autoShield);
              const handleCopySponsorPitch = async () => {
                const pitchText = formatSponsorPitchText(proof, {
                  lcpMs: webVitals.lcpMs,
                  cls: webVitals.cls,
                  inpMs: webVitals.inpMs,
                  lcpRating: webVitals.lcpRating,
                  clsRating: webVitals.clsRating,
                  inpRating: webVitals.inpRating,
                });
                try {
                  await navigator.clipboard.writeText(pitchText);
                  setCopiedSponsorPitch(true);
                } catch {
                  setActionError('Could not copy Sponsor Pitch Stats to clipboard.');
                }
              };

              return (
                <section
                  aria-label="Sponsor Proof Snapshot"
                  data-testid="admin-sponsor-proof-card"
                  className="rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#12161f] overflow-hidden"
                >
                  <div className="px-4 py-3 border-b border-zinc-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Activity className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <h2 className="font-display text-sm font-semibold">
                          Sponsor Proof Snapshot
                        </h2>
                        <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                          · Zero-PII · {proof.dayKey} BST
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                        Read-only aggregated growth &amp; reliability metrics ready for VPS hosting sponsors (zero IPs, secrets, or tokens).
                      </p>
                    </div>

                    <button
                      type="button"
                      data-testid="admin-copy-sponsor-pitch-btn"
                      onClick={() => void handleCopySponsorPitch()}
                      className="min-h-[44px] sm:min-h-[36px] px-3.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/15 text-xs font-semibold text-emerald-800 dark:text-emerald-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      {copiedSponsorPitch ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Pitch Stats Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 shrink-0" />
                          <span>Copy Sponsor Pitch Stats</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Row 1: Growth & Academic Footprint */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 divide-x divide-zinc-200 dark:divide-white/[0.08]">
                    <div className="p-3.5 space-y-1">
                      <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                        Active Online Pulse
                      </p>
                      <p
                        data-testid="sponsor-proof-online"
                        className="font-mono text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400"
                      >
                        {proof.activeOnlinePulse.toLocaleString('en-US')}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-zinc-400 dark:text-zinc-500">
                        {proof.activeRooms.toLocaleString('en-US')} active rooms
                      </p>
                    </div>

                    <div className="p-3.5 space-y-1">
                      <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                        Peaceful Chats Today
                      </p>
                      <p
                        data-testid="sponsor-proof-peaceful-chats"
                        className="font-mono text-lg font-bold tabular-nums"
                      >
                        {proof.completedPeacefulChatsToday.toLocaleString('en-US')}
                      </p>
                      <p className="text-[11px] text-zinc-400 dark:text-zinc-500">
                        Verified ≥60s non-abusive
                      </p>
                    </div>

                    <div className="p-3.5 space-y-1">
                      <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                        Arcade Duels Today
                      </p>
                      <p
                        data-testid="sponsor-proof-arcade-duels"
                        className="font-mono text-lg font-bold tabular-nums"
                      >
                        {proof.arcadeDuelsPlayedToday.toLocaleString('en-US')}
                      </p>
                      <p className="text-[11px] text-zinc-400 dark:text-zinc-500">
                        Completed live matches
                      </p>
                    </div>

                    <div className="p-3.5 space-y-1">
                      <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                        Indexed BTEB Records
                      </p>
                      <p
                        data-testid="sponsor-proof-bteb-rolls"
                        className="font-mono text-lg font-bold tabular-nums"
                      >
                        {proof.totalIndexedBtebRolls.toLocaleString('en-US')}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-zinc-400 dark:text-zinc-500">
                        {proof.totalIndexedBtebSheets.toLocaleString('en-US')} official sheets
                      </p>
                    </div>
                  </div>

                  {/* Row 2: Reliability, Latency, CWV & Auto-Shield */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-zinc-200 dark:border-white/[0.08] divide-y sm:divide-y-0 sm:divide-x divide-zinc-200 dark:divide-white/[0.08] bg-stone-50/60 dark:bg-[#0f131b]">
                    <div className="p-3.5 space-y-1">
                      <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                        HTTP / WS Latency
                      </p>
                      <p className="font-mono text-xs font-semibold tabular-nums text-zinc-800 dark:text-zinc-100">
                        HTTP p50 {proof.httpLatencyMs.p50.toFixed(1)}ms · p95{' '}
                        {proof.httpLatencyMs.p95.toFixed(1)}ms
                      </p>
                      <p className="font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                        WS p50 {proof.wsLatencyMs.p50.toFixed(1)}ms · p95{' '}
                        {proof.wsLatencyMs.p95.toFixed(1)}ms
                      </p>
                    </div>

                    <div className="p-3.5 space-y-1">
                      <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                        Process Uptime
                      </p>
                      <p
                        data-testid="sponsor-proof-uptime"
                        className="font-mono text-sm font-bold tabular-nums text-zinc-900 dark:text-zinc-100"
                      >
                        {formatSponsorUptime(proof.uptimeSec)}
                      </p>
                      <p className="text-[11px] text-zinc-400 dark:text-zinc-500">
                        Single-VPS zero-downtime target
                      </p>
                    </div>

                    <div className="p-3.5 space-y-1">
                      <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                        Core Web Vitals Summary
                      </p>
                      <p className="font-mono text-xs font-semibold tabular-nums text-zinc-800 dark:text-zinc-100">
                        LCP {webVitals.lcpMs !== null ? `${webVitals.lcpMs}ms` : '—'} · CLS{' '}
                        {webVitals.cls !== null ? webVitals.cls.toFixed(3) : '0.000'}
                      </p>
                      <p className="font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                        INP {webVitals.inpMs !== null ? `${webVitals.inpMs}ms` : '—'} · 60fps Studio UI
                      </p>
                    </div>

                    <div className="p-3.5 space-y-1">
                      <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                        Auto-Shield Protection
                      </p>
                      <p
                        data-testid="sponsor-proof-shield"
                        className={`font-mono text-xs font-semibold ${
                          proof.autoShield.enabled
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {proof.autoShield.enabled ? 'SHIELD ENGAGED' : 'NOMINAL · READY'}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                        {shieldStatusText}
                      </p>
                    </div>
                  </div>
                </section>
              );
            })()}

            {/* Main 2-Column Moderation Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Recent Reported Chat Snippets */}
              <section className="lg:col-span-7 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
                <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                  <h2 className="font-display text-sm font-semibold">
                    Recent Reports (Last 20 Messages)
                  </h2>
                  <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {overview?.reports.length ?? 0} logged
                  </span>
                </div>

                {!overview || overview.reports.length === 0 ? (
                  <div className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
                    No reports in the last 24 hours. Reported chat transcripts
                    appear here temporarily in memory.
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {overview.reports.map((rep) => {
                      const isExpanded = expandedReportId === rep.id;
                      const canBan =
                        rep.reportedIp !== 'unknown' && !rep.isCurrentlyBanned;
                      return (
                        <div key={rep.id} className="p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="space-y-0.5 min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-semibold text-rose-600 dark:text-rose-400">
                                  {rep.reason}
                                </span>
                                <span className="text-zinc-400">·</span>
                                <span className="font-mono text-zinc-700 dark:text-zinc-300">
                                  {rep.reportedIp}
                                </span>
                                {rep.isCurrentlyBanned && (
                                  <span className="font-mono text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                    [BANNED]
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                                {formatTime(rep.createdAt)} ·{' '}
                                {rep.lastMessages.length} msg
                                {rep.lastMessages.length === 1 ? '' : 's'}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              {canBan && (
                                <>
                                  <button
                                    type="button"
                                    disabled={busyIp === rep.reportedIp}
                                    onClick={() =>
                                      handleBanIp(
                                        rep.reportedIp,
                                        '24h',
                                        `Reported: ${rep.reason}`,
                                      )
                                    }
                                    className="min-h-[44px] sm:min-h-[34px] px-3 sm:px-2.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-xs font-semibold hover:bg-amber-100 dark:hover:bg-amber-900/50 cursor-pointer whitespace-nowrap"
                                  >
                                    Ban 24h
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyIp === rep.reportedIp}
                                    onClick={() =>
                                      handleBanIp(
                                        rep.reportedIp,
                                        'permanent',
                                        `Permanent ban: ${rep.reason}`,
                                      )
                                    }
                                    className="min-h-[44px] sm:min-h-[34px] px-3 sm:px-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                                  >
                                    Permanent
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedReportId(
                                    isExpanded ? null : rep.id,
                                  )
                                }
                                className="min-h-[44px] sm:min-h-[34px] px-3 sm:px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium inline-flex items-center gap-1 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer whitespace-nowrap"
                              >
                                <span>{isExpanded ? 'Hide' : 'Transcript'}</span>
                                {isExpanded ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </div>

                          {isExpanded && (
                            <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 p-3 space-y-1.5 max-h-64 overflow-y-auto">
                              {rep.lastMessages.length === 0 ? (
                                <p className="text-xs text-zinc-500">
                                  No messages were sent before this report.
                                </p>
                              ) : (
                                rep.lastMessages.map((m, idx) => (
                                  <div
                                    key={`${rep.id}_${idx}`}
                                    className="text-xs flex items-baseline gap-2 leading-relaxed"
                                  >
                                    <span className="font-mono text-[10px] text-zinc-400 tabular-nums shrink-0">
                                      {formatTime(m.timestamp)}
                                    </span>
                                    <span
                                      className={`font-semibold shrink-0 ${
                                        m.senderRole === 'reported'
                                          ? 'text-rose-600 dark:text-rose-400'
                                          : 'text-teal-700 dark:text-teal-400'
                                      }`}
                                    >
                                      {m.senderRole === 'reported'
                                        ? 'Reported:'
                                        : 'Reporter:'}
                                    </span>
                                    <span className="break-words text-zinc-800 dark:text-zinc-200">
                                      {m.text}
                                    </span>
                                  </div>
                                ))
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Right: Active IP Bans + Manual IP Ban */}
              <section className="lg:col-span-5 space-y-4">
                {/* Manual Ban Form */}
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-3">
                  <h2 className="font-display text-sm font-semibold">
                    Quick IP Ban
                  </h2>
                  <form onSubmit={handleManualBanSubmit} className="space-y-2.5">
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        data-testid="admin-manual-ip-input"
                        value={manualIp}
                        onChange={(e) => setManualIp(e.target.value)}
                        placeholder="IPv4 or IPv6 (e.g. 203.0.113.42)"
                        className="flex-1 min-w-0 min-h-[44px] sm:min-h-[40px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 px-3 text-xs font-mono focus:outline-none focus:border-teal-600"
                      />
                      <select
                        value={manualDuration}
                        onChange={(e) =>
                          setManualDuration(
                            e.target.value === 'permanent'
                              ? 'permanent'
                              : '24h',
                          )
                        }
                        aria-label="Ban duration"
                        className="min-h-[44px] sm:min-h-[40px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 px-3 text-xs font-medium"
                      >
                        <option value="24h">24 Hours</option>
                        <option value="permanent">Permanent</option>
                      </select>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={manualReason}
                        onChange={(e) => setManualReason(e.target.value)}
                        placeholder="Optional reason"
                        maxLength={140}
                        className="flex-1 min-w-0 min-h-[44px] sm:min-h-[40px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 px-3 text-xs focus:outline-none focus:border-teal-600"
                      />
                      <button
                        type="submit"
                        data-testid="admin-manual-ban-btn"
                        disabled={!manualIp.trim() || busyIp !== null}
                        className="min-h-[44px] sm:min-h-[40px] px-4 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Ban IP
                      </button>
                    </div>
                  </form>
                </div>

                {/* Active IP Bans List */}
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
                  <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                    <h2 className="font-display text-sm font-semibold">
                      Active IP Bans
                    </h2>
                    <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {overview?.bans.length ?? 0} active
                    </span>
                  </div>

                  {!overview || overview.bans.length === 0 ? (
                    <div className="p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                      No active IP bans right now.
                    </div>
                  ) : (
                    <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {overview.bans.map((ban) => (
                        <div
                          key={ban.ip}
                          data-testid={`admin-ban-row-${ban.ip}`}
                          className="p-3.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-mono font-semibold truncate">
                                {ban.ip}
                              </span>
                              <span className="text-zinc-400">·</span>
                              <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                                {formatSourceLabel(ban.source)}
                              </span>
                            </div>
                            <p className="text-xs text-zinc-600 dark:text-zinc-400 truncate">
                              {ban.reason}
                            </p>
                            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              <span>{formatExpiry(ban.expiresAt)}</span>
                            </p>
                          </div>

                          <button
                            type="button"
                            data-testid={`admin-unban-btn-${ban.ip}`}
                            disabled={busyIp === ban.ip}
                            onClick={() => handleUnbanIp(ban.ip)}
                            className="min-h-[44px] sm:min-h-[36px] px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Unban
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            </div>

            {/* 24-Hour Campus Confessions Moderation */}
            <section
              aria-label="Campus confessions moderation"
              data-testid="admin-confessions-section"
              className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                  <h2 className="font-display text-sm font-semibold">
                    Campus Confessions (24h Ephemeral)
                  </h2>
                </div>
                <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {overview?.confessions?.length ?? 0} active
                </span>
              </div>

              {!overview?.confessions || overview.confessions.length === 0 ? (
                <div className="p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                  No active confessions in memory right now. Posts expire automatically after 24 hours.
                </div>
              ) : (
                <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {overview.confessions.map((conf) => (
                    <div
                      key={conf.id}
                      data-testid={`admin-confession-row-${conf.id}`}
                      className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1.5 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                          <span className="font-semibold text-teal-700 dark:text-teal-400">
                            {conf.category}
                          </span>
                          <span className="text-zinc-400">·</span>
                          <span className="text-zinc-700 dark:text-zinc-300 truncate max-w-[240px]">
                            {conf.institute}
                          </span>
                          {conf.department && (
                            <>
                              <span className="text-zinc-400">·</span>
                              <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                                {conf.department}
                              </span>
                            </>
                          )}
                          <span className="text-zinc-400">·</span>
                          <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                            {conf.posterIp}
                          </span>
                          {conf.reportCount > 0 && (
                            <span className="font-mono text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                              [{conf.reportCount} report{conf.reportCount === 1 ? '' : 's'}]
                            </span>
                          )}
                          {conf.hidden && (
                            <span className="font-mono text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                              [AUTO-HIDDEN]
                            </span>
                          )}
                        </div>

                        <p className="text-sm text-zinc-800 dark:text-zinc-200 whitespace-pre-wrap break-words leading-relaxed">
                          {conf.text}
                        </p>

                        <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                          {formatTime(conf.createdAt)} · {conf.totalReactions} reaction
                          {conf.totalReactions === 1 ? '' : 's'}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={busyIp === conf.id}
                        onClick={() => handleDeleteConfession(conf.id)}
                        data-testid={`admin-delete-confession-${conf.id}`}
                        className="min-h-[44px] sm:min-h-[36px] px-3.5 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* BTEB Result Sheets Uploader & Parser */}
            <AdminBtebResultPanel
              sessionToken={sessionToken}
              onNotice={(msg) => {
                setActionError(null);
                setActionNotice(msg);
              }}
              onError={(msg) => {
                setActionNotice(null);
                setActionError(msg);
              }}
            />

            {/* BTEB Exam Routine & Official Notice Board Manager */}
            <AdminBtebNoticesPanel
              sessionToken={sessionToken}
              onNotice={(msg) => {
                setActionError(null);
                setActionNotice(msg);
              }}
              onError={(msg) => {
                setActionNotice(null);
                setActionError(msg);
              }}
            />
          </div>
        )}
      </main>
    </div>
  );
}
