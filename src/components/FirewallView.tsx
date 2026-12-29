import { Plus, Search, Trash2, Wifi, WifiOff } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import {
  BackgroundPolicy,
  ManagedApp,
  PrivilegeMode,
  RiskLevel,
} from '../types/security';

interface FirewallViewProps {
  apps: ManagedApp[];
  privilegeMode: PrivilegeMode;
  vpnEnabled: boolean;
  onToggleWifi: (id: string) => void;
  onToggleMobile: (id: string) => void;
  onChangeBackground: (id: string, policy: BackgroundPolicy) => void;
  onBlockFlagged: () => void;
  onAllowAll: () => void;
  onAddApp: (app: {
    name: string;
    packageName: string;
    category: 'user' | 'system';
    risk: RiskLevel;
  }) => void;
  onRemoveApp: (id: string) => void;
}

type FilterKey = 'all' | 'user' | 'system' | 'high_risk' | 'blocked';

const FILTER_OPTIONS: { id: FilterKey; label: string }[] = [
  { id: 'all', label: 'All apps' },
  { id: 'user', label: 'User' },
  { id: 'system', label: 'System' },
  { id: 'high_risk', label: 'High risk' },
  { id: 'blocked', label: 'Blocked' },
];

export function FirewallView({
  apps,
  privilegeMode,
  vpnEnabled,
  onToggleWifi,
  onToggleMobile,
  onChangeBackground,
  onBlockFlagged,
  onAllowAll,
  onAddApp,
  onRemoveApp,
}: FirewallViewProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newAppName, setNewAppName] = useState('');
  const [newPackageName, setNewPackageName] = useState('');
  const [newCategory, setNewCategory] = useState<'user' | 'system'>('user');
  const [newRisk, setNewRisk] = useState<RiskLevel>('moderate');
  const [formError, setFormError] = useState('');

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return apps.filter((app) => {
      const matchesSearch =
        !q ||
        app.name.toLowerCase().includes(q) ||
        app.packageName.toLowerCase().includes(q);
      if (!matchesSearch) return false;
      if (filter === 'user') return app.category === 'user';
      if (filter === 'system') return app.category === 'system';
      if (filter === 'high_risk') return app.risk === 'high';
      if (filter === 'blocked') return !app.wifiAllowed || !app.mobileAllowed;
      return true;
    });
  }, [apps, search, filter]);

  function handleAddSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanName = newAppName.trim();
    const cleanPkg = newPackageName.trim().toLowerCase();
    if (!cleanName || !cleanPkg) {
      setFormError('Enter both an application name and Android package ID.');
      return;
    }
    if (!/^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/.test(cleanPkg)) {
      setFormError('Package ID must look like com.example.appname.');
      return;
    }
    onAddApp({
      name: cleanName,
      packageName: cleanPkg,
      category: newCategory,
      risk: newRisk,
    });
    setNewAppName('');
    setNewPackageName('');
    setNewCategory('user');
    setNewRisk('moderate');
    setFormError('');
    setShowAddForm(false);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 dark:border-slate-800 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            VPN sinkhole {vpnEnabled ? 'active' : 'paused'} · {privilegeMode === 'root' ? 'VPN + iptables available' : 'Local VpnService mode'}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            App firewall &amp; background control
          </h1>
          <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            Control Wi-Fi, mobile data, and background activity per package. Every rule updates the exported <code className="rounded bg-slate-100 px-1 py-0.5 text-xs dark:bg-slate-800">default_policy.json</code> bundled inside your APK.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBlockFlagged}
            className="rounded-lg border border-red-300 bg-white px-3.5 py-2 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 dark:border-red-900 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/30 whitespace-nowrap"
          >
            Block flagged
          </button>
          <button
            type="button"
            onClick={onAllowAll}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            Allow all
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add package</span>
          </button>
        </div>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="mb-4 text-sm font-semibold text-slate-900 dark:text-slate-100">
            Add custom Android package rule
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">App name</span>
              <input
                type="text"
                value={newAppName}
                onChange={(e) => setNewAppName(e.target.value)}
                placeholder="e.g. News Reader"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Package ID</span>
              <input
                type="text"
                value={newPackageName}
                onChange={(e) => setNewPackageName(e.target.value)}
                placeholder="com.vendor.app"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Category</span>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as 'user' | 'system')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="user">User app</option>
                <option value="system">System app</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Initial risk</span>
              <select
                value={newRisk}
                onChange={(e) => setNewRisk(e.target.value as RiskLevel)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="low">Low</option>
                <option value="moderate">Moderate</option>
                <option value="high">High</option>
              </select>
            </label>
          </div>
          {formError && (
            <p className="mt-3 text-xs font-medium text-red-700 dark:text-red-400">{formError}</p>
          )}
          <div className="mt-4 flex items-center gap-2">
            <button
              type="submit"
              className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
            >
              Save rule
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAddForm(false);
                setFormError('');
              }}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Search + Segmented Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search app or package name"
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                filter === opt.id
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* High-density firewall table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[780px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <th className="px-4 py-3">Application</th>
              <th className="px-4 py-3">Risk</th>
              <th className="px-4 py-3 text-center">Wi-Fi</th>
              <th className="px-4 py-3 text-center">Mobile data</th>
              <th className="px-4 py-3">Background</th>
              <th className="px-4 py-3 text-right">Blocked</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredApps.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  No applications match your current filter.
                </td>
              </tr>
            ) : (
              filteredApps.map((app) => (
                <tr key={app.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {app.name}
                      <span className="ml-2 text-xs font-normal text-slate-400">
                        {app.category === 'system' ? 'System' : 'User'}
                      </span>
                    </div>
                    <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      {app.packageName}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs font-medium">
                    <span
                      className={
                        app.risk === 'high'
                          ? 'text-red-700 dark:text-red-400'
                          : app.risk === 'moderate'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                      }
                    >
                      {app.risk === 'high' ? 'High' : app.risk === 'moderate' ? 'Moderate' : 'Low'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      type="button"
                      onClick={() => onToggleWifi(app.id)}
                      className={`inline-flex min-w-[78px] items-center justify-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        app.wifiAllowed
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/70 dark:bg-emerald-950/30 dark:text-emerald-400'
                          : 'border-red-200 bg-red-50 text-red-800 hover:bg-red-100 dark:border-red-900/70 dark:bg-red-950/30 dark:text-red-400'
                      }`}
                    >
                      {app.wifiAllowed ? (
                        <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{app.wifiAllowed ? 'Allow' : 'Block'}</span>
                    </button>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      type="button"
                      onClick={() => onToggleMobile(app.id)}
                      className={`inline-flex min-w-[78px] items-center justify-center rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        app.mobileAllowed
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/70 dark:bg-emerald-950/30 dark:text-emerald-400'
                          : 'border-red-200 bg-red-50 text-red-800 hover:bg-red-100 dark:border-red-900/70 dark:bg-red-950/30 dark:text-red-400'
                      }`}
                    >
                      {app.mobileAllowed ? 'Allow' : 'Block'}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Background policy for ${app.name}`}
                      value={app.backgroundPolicy}
                      onChange={(e) =>
                        onChangeBackground(app.id, e.target.value as BackgroundPolicy)
                      }
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-emerald-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                    >
                      <option value="unrestricted">Unrestricted</option>
                      <option value="optimized">Optimized</option>
                      <option value="restricted">Restricted</option>
                      <option value="force_stopped" disabled={privilegeMode === 'standard'}>
                        Force-stop {privilegeMode === 'standard' ? '(Shizuku/Root)' : ''}
                      </option>
                    </select>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                    {app.blockedDataMb.toFixed(1)} MB
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onRemoveApp(app.id)}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-700 dark:hover:bg-slate-800 dark:hover:text-red-400"
                      title={`Remove ${app.name}`}
                      aria-label={`Remove ${app.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
