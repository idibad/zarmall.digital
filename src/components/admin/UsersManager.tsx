import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Pencil,
  RefreshCw,
  Shield,
  ShieldCheck,
  UserCheck,
  UserPlus,
  UserX,
} from 'lucide-react';
import { DashboardUser, TeamRole } from '../../types';
import {
  AdminUser,
  createDashboardUser,
  sendUserPasswordReset,
  updateDashboardUser,
} from '../../lib/dataService';
import { formatDateShort } from '../../lib/format';

interface UsersManagerProps {
  currentUser: AdminUser;
  users: DashboardUser[];
  rulesNeeded: boolean;
}

const ROLE_META: Record<
  TeamRole,
  { label: string; description: string; badgeBg: string; badgeText: string }
> = {
  owner: {
    label: 'Owner',
    description: 'Full access — orders, slips, coupons, products, team users & store settings.',
    badgeBg: 'bg-[#e8f2ea]',
    badgeText: 'text-[#345837]',
  },
  manager: {
    label: 'Manager',
    description: 'Store operations — orders, COD slips, coupons, customers & product catalog.',
    badgeBg: 'bg-[#eef2f6]',
    badgeText: 'text-[#334e68]',
  },
  staff: {
    label: 'Staff',
    description: 'Fulfillment desk — view/confirm COD orders, print courier slips & lookup customers.',
    badgeBg: 'bg-[#f4efe4]',
    badgeText: 'text-[#876424]',
  },
};

function generateStrongPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  const digits = Math.floor(100 + Math.random() * 900);
  return `Zrm${digits}-${suffix}`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ZM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const UsersManager: React.FC<UsersManagerProps> = ({
  currentUser,
  users,
  rulesNeeded,
}) => {
  const isOwner = currentUser.role === 'owner';

  // Full-page mode: 'list' | 'create' | 'edit' (zero popups)
  const [mode, setMode] = useState<'list' | 'create' | 'edit'>('list');
  const [editingUser, setEditingUser] = useState<DashboardUser | null>(null);

  // Create form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(true);
  const [role, setRole] = useState<TeamRole>('staff');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // List feedback & newly created credentials handoff
  const [createdCredentials, setCreatedCredentials] = useState<{
    name: string;
    email: string;
    password: string;
    role: TeamRole;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [toast, setToast] = useState<string>('');
  const [listError, setListError] = useState<string>('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const stats = useMemo(() => {
    const active = users.filter((u) => u.active).length;
    const owners = users.filter((u) => u.active && u.role === 'owner').length;
    const team = users.filter((u) => u.active && u.role !== 'owner').length;
    return { total: users.length, active, owners, team };
  }, [users]);

  const openCreateView = () => {
    setFormError('');
    setName('');
    setEmail('');
    setPassword(generateStrongPassword());
    setShowPassword(true);
    setRole('staff');
    setMode('create');
    window.scrollTo({ top: 0 });
  };

  const openEditView = (u: DashboardUser) => {
    setFormError('');
    setEditingUser(u);
    setName(u.name);
    setRole(u.role);
    setMode('edit');
    window.scrollTo({ top: 0 });
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      const created = await createDashboardUser({
        name,
        email,
        password,
        role,
        createdBy: currentUser.email,
      });
      setCreatedCredentials({
        name: created.name,
        email: created.email,
        password,
        role: created.role,
      });
      setCopiedCreds(false);
      setMode('list');
      window.scrollTo({ top: 0 });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not create user.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    if (!editingUser) return;
    e.preventDefault();
    setFormError('');

    if (
      editingUser.uid === currentUser.uid &&
      role !== 'owner' &&
      stats.owners <= 1
    ) {
      setFormError('At least one active Owner is required so you cannot lock yourself out.');
      return;
    }

    setSubmitting(true);
    try {
      await updateDashboardUser(editingUser.uid, { name, role });
      setMode('list');
      setEditingUser(null);
      showToast(`Updated ${name.trim()}'s role & details.`);
      window.scrollTo({ top: 0 });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not update user.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (target: DashboardUser) => {
    if (target.uid === currentUser.uid) return;
    setListError('');
    const nextActive = !target.active;
    const confirmed = window.confirm(
      nextActive
        ? `Restore dashboard access for ${target.name} (${target.email})?`
        : `Disable dashboard access for ${target.name} (${target.email})? They will be signed out and blocked immediately.`
    );
    if (!confirmed) return;

    setBusyUid(target.uid);
    try {
      await updateDashboardUser(target.uid, { active: nextActive });
      showToast(
        nextActive
          ? `Restored access for ${target.name}.`
          : `Disabled dashboard access for ${target.name}.`
      );
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'Failed to update access status.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleSendReset = async (target: DashboardUser) => {
    setListError('');
    setBusyUid(target.uid);
    try {
      await sendUserPasswordReset(target.email);
      showToast(`Password reset email sent to ${target.email}.`);
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'Could not send password reset email.');
    } finally {
      setBusyUid(null);
    }
  };

  const copyNewCredentials = async () => {
    if (!createdCredentials) return;
    const adminUrl = `${window.location.origin}${window.location.pathname}#/admin`;
    const text = [
      `ZARMALL Dashboard Login (${ROLE_META[createdCredentials.role].label})`,
      `Portal: ${adminUrl}`,
      `Email: ${createdCredentials.email}`,
      `Password: ${createdCredentials.password}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCreds(true);
      setTimeout(() => setCopiedCreds(false), 2500);
    } catch {
      // Fallback
    }
  };

  // ==================== FULL-PAGE CREATE VIEW ====================
  if (mode === 'create') {
    return (
      <div className="max-w-2xl space-y-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMode('list')}
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#dedcd6] bg-white text-[#2e2e2e] hover:border-[#2e2e2e]"
            aria-label="Back to users list"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h2 className="font-editorial text-3xl font-medium text-[#2e2e2e]">
              Add Dashboard User
            </h2>
            <p className="text-xs text-[#62605b]">
              Creates a real login account directly in ZARMALL — no Firebase Console needed.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleCreateSubmit}
          className="space-y-5 rounded-[24px] border border-[#dedcd6] bg-white p-5 sm:p-6"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold tracking-[0.06em] uppercase">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Hamza Ali"
                className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0] px-4 py-3 text-base outline-none focus:border-[#345837] focus:bg-white sm:text-sm"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold tracking-[0.06em] uppercase">
                Login Email *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="hamza@zarmall.digital"
                className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0] px-4 py-3 text-base outline-none focus:border-[#345837] focus:bg-white sm:text-sm"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold tracking-[0.06em] uppercase">
                Temporary Password *
              </label>
              <button
                type="button"
                onClick={() => setPassword(generateStrongPassword())}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#345837] hover:underline"
              >
                <RefreshCw className="h-3 w-3" />
                Generate Strong Password
              </button>
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0] py-3 pr-12 pl-4 font-mono text-base outline-none focus:border-[#345837] focus:bg-white sm:text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer rounded-lg p-1.5 text-[#62605b] hover:text-[#2e2e2e]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="mt-1 text-[11px] text-[#62605b]">
              You’ll stay signed in as Owner. Share these credentials or send a reset link anytime.
            </p>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold tracking-[0.06em] uppercase">
              Dashboard Role & Permissions
            </label>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {(['staff', 'manager', 'owner'] as TeamRole[]).map((r) => {
                const meta = ROLE_META[r];
                const selected = role === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`cursor-pointer rounded-2xl border p-3.5 text-left transition ${
                      selected
                        ? 'border-[#345837] bg-[#e8f2ea]/60 ring-1 ring-[#345837]'
                        : 'border-[#dedcd6] bg-[#f6f4f0]/60 hover:border-[#345837]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#2e2e2e]">{meta.label}</span>
                      {selected && <CheckCircle2 className="h-4 w-4 text-[#345837]" />}
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-[#62605b]">
                      {meta.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {formError && (
            <div className="rounded-xl bg-[#f5e7e6] px-4 py-3 text-xs font-medium text-[#8a322d]">
              {formError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setMode('list')}
              className="min-h-[44px] cursor-pointer rounded-full border border-[#dedcd6] px-5 py-2.5 text-xs font-medium text-[#2e2e2e] hover:border-[#2e2e2e]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || rulesNeeded}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-[#345837] px-6 py-2.5 text-xs font-semibold text-[#f6f4f0] hover:bg-[#2a472c] disabled:opacity-50"
            >
              <UserPlus className="h-4 w-4" />
              {submitting ? 'Creating Account...' : 'Create Dashboard User'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  // ==================== FULL-PAGE EDIT VIEW ====================
  if (mode === 'edit' && editingUser) {
    return (
      <div className="max-w-2xl space-y-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setMode('list');
              setEditingUser(null);
            }}
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#dedcd6] bg-white text-[#2e2e2e] hover:border-[#2e2e2e]"
            aria-label="Back to users list"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h2 className="font-editorial text-3xl font-medium text-[#2e2e2e]">
              Edit Team Member
            </h2>
            <p className="text-xs text-[#62605b]">{editingUser.email}</p>
          </div>
        </div>

        <form
          onSubmit={handleEditSubmit}
          className="space-y-5 rounded-[24px] border border-[#dedcd6] bg-white p-5 sm:p-6"
        >
          <div>
            <label className="mb-1.5 block text-xs font-semibold tracking-[0.06em] uppercase">
              Full Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0] px-4 py-3 text-base outline-none focus:border-[#345837] focus:bg-white sm:text-sm"
            />
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold tracking-[0.06em] uppercase">
              Role & Permissions
            </label>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {(['staff', 'manager', 'owner'] as TeamRole[]).map((r) => {
                const meta = ROLE_META[r];
                const selected = role === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`cursor-pointer rounded-2xl border p-3.5 text-left transition ${
                      selected
                        ? 'border-[#345837] bg-[#e8f2ea]/60 ring-1 ring-[#345837]'
                        : 'border-[#dedcd6] bg-[#f6f4f0]/60 hover:border-[#345837]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#2e2e2e]">{meta.label}</span>
                      {selected && <CheckCircle2 className="h-4 w-4 text-[#345837]" />}
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-[#62605b]">
                      {meta.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {formError && (
            <div className="rounded-xl bg-[#f5e7e6] px-4 py-3 text-xs font-medium text-[#8a322d]">
              {formError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                setMode('list');
                setEditingUser(null);
              }}
              className="min-h-[44px] cursor-pointer rounded-full border border-[#dedcd6] px-5 py-2.5 text-xs font-medium text-[#2e2e2e] hover:border-[#2e2e2e]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-[#345837] px-6 py-2.5 text-xs font-semibold text-[#f6f4f0] hover:bg-[#2a472c] disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
              {submitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  // ==================== MAIN TEAM USERS LIST VIEW ====================
  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-editorial text-3xl font-medium text-[#2e2e2e] sm:text-4xl">
            Dashboard Users
          </h2>
          <p className="text-xs text-[#62605b]">
            Create staff & manager logins, send password resets, and revoke access right from here.
          </p>
        </div>

        {isOwner && (
          <button
            type="button"
            onClick={openCreateView}
            disabled={rulesNeeded}
            className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 self-start rounded-full bg-[#345837] px-5 py-2.5 text-xs font-semibold text-[#f6f4f0] shadow-sm transition hover:bg-[#2a472c] disabled:opacity-50 sm:self-auto"
          >
            <UserPlus className="h-4 w-4" />
            Add User
          </button>
        )}
      </div>

      {/* Firestore Rules Publish Notice (only shown if rules not updated yet) */}
      {rulesNeeded && (
        <div className="rounded-[22px] border border-[#c49231]/40 bg-[#f4efe4] p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#876424]" />
            <div className="space-y-1.5 text-xs text-[#4f4d48]">
              <div className="font-semibold text-[#2e2e2e]">
                One-time step: Publish updated Firestore Rules
              </div>
              <p className="leading-relaxed">
                To add and manage dashboard users directly from here, open{' '}
                <strong>Firebase Console → Firestore Database → Rules</strong>, paste the updated{' '}
                <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[11px]">
                  firestore.rules
                </code>{' '}
                file from your repo, and click <strong>Publish</strong>. Then refresh this page —
                your Owner account will register automatically.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Newly Created Credentials Card (1-tap WhatsApp copy) */}
      {createdCredentials && (
        <div className="rounded-[22px] border border-[#3a8241]/35 bg-[#e8f2ea] p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1.5 text-xs">
              <div className="inline-flex items-center gap-1.5 font-semibold text-[#345837]">
                <CheckCircle2 className="h-4 w-4" />
                Account created for {createdCredentials.name} ({ROLE_META[createdCredentials.role].label})
              </div>
              <div className="rounded-xl bg-white/85 px-3.5 py-2.5 font-mono text-[11px] text-[#2e2e2e]">
                <div>Email: {createdCredentials.email}</div>
                <div>Password: {createdCredentials.password}</div>
              </div>
              <p className="text-[11px] text-[#4f4d48]">
                Copy these details now to send to your team member — the password is not stored in
                plain text after you close this box.
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={copyNewCredentials}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full bg-[#345837] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2a472c]"
              >
                {copiedCreds ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedCreds ? 'Copied!' : 'Copy Login'}
              </button>
              <button
                type="button"
                onClick={() => setCreatedCredentials(null)}
                className="min-h-[38px] cursor-pointer rounded-full border border-[#345837]/30 bg-white/70 px-3.5 py-2 text-xs font-medium text-[#2e2e2e]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#3a8241]/30 bg-[#e8f2ea] px-4 py-3 text-xs font-medium text-[#345837]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {toast}
        </div>
      )}

      {listError && (
        <div className="rounded-2xl bg-[#f5e7e6] px-4 py-3 text-xs font-medium text-[#8a322d]">
          {listError}
        </div>
      )}

      {/* Compact KPI Strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-[20px] border border-[#dedcd6] bg-white p-3.5 sm:p-4">
          <div className="text-[11px] text-[#62605b]">Active Logins</div>
          <div className="mt-1 text-xl font-bold text-[#2e2e2e] sm:text-2xl">{stats.active}</div>
        </div>
        <div className="rounded-[20px] border border-[#dedcd6] bg-white p-3.5 sm:p-4">
          <div className="text-[11px] text-[#62605b]">Owners</div>
          <div className="mt-1 text-xl font-bold text-[#345837] sm:text-2xl">{stats.owners}</div>
        </div>
        <div className="rounded-[20px] border border-[#dedcd6] bg-white p-3.5 sm:p-4">
          <div className="text-[11px] text-[#62605b]">Managers & Staff</div>
          <div className="mt-1 text-xl font-bold text-[#2e2e2e] sm:text-2xl">{stats.team}</div>
        </div>
      </div>

      {/* Team Directory */}
      <div className="space-y-3">
        {users.length === 0 ? (
          <div className="rounded-[24px] border border-[#dedcd6] bg-white p-8 text-center">
            <ShieldCheck className="mx-auto h-8 w-8 text-[#345837]/60" />
            <p className="mt-3 text-sm font-medium text-[#2e2e2e]">
              {rulesNeeded
                ? 'Waiting for Firestore rules publish'
                : 'No dashboard users listed yet'}
            </p>
            <p className="mt-1 text-xs text-[#62605b]">
              {rulesNeeded
                ? 'Publish firestore.rules in Firebase Console and refresh this page.'
                : 'Click "Add User" above to create your first staff or manager account.'}
            </p>
          </div>
        ) : (
          users.map((u) => {
            const roleMeta = ROLE_META[u.role] || ROLE_META.staff;
            const isSelf = u.uid === currentUser.uid;
            const busy = busyUid === u.uid;

            return (
              <div
                key={u.uid}
                className={`rounded-[22px] border bg-white p-4 transition sm:p-5 ${
                  u.active ? 'border-[#dedcd6]' : 'border-[#dedcd6]/70 bg-[#f6f4f0]/60 opacity-80'
                }`}
              >
                <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        u.active
                          ? 'bg-[#345837] text-[#f6f4f0]'
                          : 'bg-[#dedcd6] text-[#62605b]'
                      }`}
                    >
                      {getInitials(u.name)}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-[#2e2e2e]">
                          {u.name}
                        </span>
                        {isSelf && (
                          <span className="rounded-full bg-[#2e2e2e] px-2 py-0.5 text-[10px] font-semibold text-white">
                            You
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${roleMeta.badgeBg} ${roleMeta.badgeText}`}
                        >
                          {roleMeta.label}
                        </span>
                        {!u.active && (
                          <span className="rounded-full bg-[#f5e7e6] px-2.5 py-0.5 text-[10px] font-semibold text-[#8a322d]">
                            Disabled
                          </span>
                        )}
                      </div>

                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-[#62605b]">
                        <span className="inline-flex items-center gap-1 truncate">
                          <Mail className="h-3 w-3 shrink-0" />
                          {u.email}
                        </span>
                        <span className="text-[11px] text-[#62605b]/80">
                          Added {formatDateShort(u.createdAt)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {isOwner && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => openEditView(u)}
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border border-[#dedcd6] bg-[#f6f4f0] px-3.5 py-1.5 text-xs font-medium text-[#2e2e2e] hover:border-[#2e2e2e] disabled:opacity-50"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleSendReset(u)}
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border border-[#dedcd6] bg-white px-3.5 py-1.5 text-xs font-medium text-[#2e2e2e] hover:border-[#345837] hover:text-[#345837] disabled:opacity-50"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        Reset Password
                      </button>

                      {!isSelf && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleToggleActive(u)}
                          className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium disabled:opacity-50 ${
                            u.active
                              ? 'border-[#e5c9c7] bg-[#f5e7e6]/70 text-[#8a322d] hover:bg-[#f5e7e6]'
                              : 'border-[#3a8241]/40 bg-[#e8f2ea] text-[#345837] hover:bg-[#d8ebdc]'
                          }`}
                        >
                          {u.active ? (
                            <>
                              <UserX className="h-3.5 w-3.5" />
                              Disable
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3.5 w-3.5" />
                              Restore
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Role Permissions Legend */}
      <div className="rounded-[22px] border border-[#dedcd6] bg-white p-4 sm:p-5">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.06em] text-[#2e2e2e] uppercase">
          <Shield className="h-4 w-4 text-[#345837]" />
          Role Access Summary
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {(['owner', 'manager', 'staff'] as TeamRole[]).map((r) => (
            <div key={r} className="rounded-xl bg-[#f6f4f0] p-3 text-xs">
              <span
                className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${ROLE_META[r].badgeBg} ${ROLE_META[r].badgeText}`}
              >
                {ROLE_META[r].label}
              </span>
              <p className="mt-1.5 leading-relaxed text-[#62605b]">{ROLE_META[r].description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
