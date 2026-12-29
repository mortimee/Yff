import { ArrowRight, Check, Minus, RefreshCw } from 'lucide-react';
import { GuardState, NavSection, PrivilegeMode } from '../types/security';

interface OverviewViewProps {
  state: GuardState;
  onChangePrivilege: (mode: PrivilegeMode) => void;
  onToggleCoreFlag: (
    key: 'vpnEnabled' | 'alertGuardEnabled' | 'bootMonitorEnabled' | 'autoBlockNewInstalls'
  ) => void;
  onRunAudit: () => void;
  onNavigate: (section: NavSection) => void;
}

const PRIVILEGE_OPTIONS: {
  id: PrivilegeMode;
  label: string;
  subtitle: string;
  summary: string;
}[] = [
  {
    id: 'standard',
    label: 'Standard APK',
    subtitle: 'Not rooted · No Shizuku',
    summary: 'Runs local VPN firewall, notification listener alert dismissal, and install monitoring.',
  },
  {
    id: 'shizuku',
    label: 'Shizuku (ADB)',
    subtitle: 'No root · Recommended',
    summary: 'Adds appops revocation for full-screen intents, overlays, and standby bucket locking.',
  },
  {
    id: 'root',
    label: 'Magisk Root',
    subtitle: 'Rooted device',
    summary: 'Enables hard package freezes, deep boot receiver control, and optional shell firewall rules.',
  },
];

const CAPABILITY_MATRIX: {
  capability: string;
  standard: string;
  shizuku: string;
  root: string;
}[] = [
  {
    capability: 'Per-app Wi-Fi & mobile firewall',
    standard: 'VPN sinkhole',
    shizuku: 'VPN sinkhole',
    root: 'VPN + iptables',
  },
  {
    capability: 'Full-screen alert protection',
    standard: 'Detect & dismiss',
    shizuku: 'Revoke appops',
    root: 'Revoke + freeze',
  },
  {
    capability: 'Background execution control',
    standard: 'User prompt',
    shizuku: 'Standby bucket',
    root: 'Force-stop & freeze',
  },
  {
    capability: 'Boot-start suppression',
    standard: 'Audit only',
    shizuku: 'Bucket lock',
    root: 'Component disable',
  },
  {
    capability: 'New install & permission watch',
    standard: 'Active',
    shizuku: 'Active + auto-revoke',
    root: 'Active + auto-freeze',
  },
  {
    capability: 'Samsung Knox privileges',
    standard: 'Not available',
    shizuku: 'Not available',
    root: 'Not available',
  },
];

export function OverviewView({
  state,
  onChangePrivilege,
  onToggleCoreFlag,
  onRunAudit,
  onNavigate,
}: OverviewViewProps) {
  const blockedWifiCount = state.apps.filter((a) => !a.wifiAllowed).length;
  const blockedMobileCount = state.apps.filter((a) => !a.mobileAllowed).length;
  const highRiskApps = state.apps.filter((a) => a.risk === 'high').length;
  const totalBlockedMb = state.apps.reduce((sum, a) => sum + a.blockedDataMb, 0);
  const protectedAlertsCount = state.apps.filter(
    (a) => a.alertPolicy === 'auto_dismiss' || a.alertPolicy === 'revoke'
  ).length;
  const unresolvedEvents = state.systemEvents.filter((e) => !e.resolved).length;

  const coreSwitches: {
    key: 'vpnEnabled' | 'alertGuardEnabled' | 'bootMonitorEnabled' | 'autoBlockNewInstalls';
    label: string;
    description: string;
    enabled: boolean;
  }[] = [
    {
      key: 'vpnEnabled',
      label: 'VPN-based app firewall',
      description: 'Routes blocked packages into a local sinkhole without root access.',
      enabled: state.vpnEnabled,
    },
    {
      key: 'alertGuardEnabled',
      label: 'Full-screen alert guard',
      description: 'Monitors notification listener events for intrusive pop-ups and overlays.',
      enabled: state.alertGuardEnabled,
    },
    {
      key: 'bootMonitorEnabled',
      label: 'Boot-start monitor',
      description: 'Tracks BOOT_COMPLETED receivers and re-applies restrictions after reboot.',
      enabled: state.bootMonitorEnabled,
    },
    {
      key: 'autoBlockNewInstalls',
      label: 'Quarantine new sideloads',
      description: 'Automatically restricts network access for newly installed third-party APKs.',
      enabled: state.autoBlockNewInstalls,
    },
  ];

  const activeModeMeta =
    PRIVILEGE_OPTIONS.find((opt) => opt.id === state.privilegeMode) ?? PRIVILEGE_OPTIONS[0];

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 dark:border-slate-800 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {state.buildConfig.targetDevice} · Option C Maximum Security · Last audit {state.lastAuditTime}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            Device protection overview
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Configure firewall rules, full-screen alert guards, and boot-start restrictions here, then export the complete Android Kotlin and GitHub Actions APK project with your rules baked in.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onRunAudit}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Run audit</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('builder')}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 whitespace-nowrap"
          >
            <span>Open APK builder</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Key metrics strip */}
      <div className="grid grid-cols-2 divide-y divide-slate-200 border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-4 sm:divide-x sm:divide-y-0 rounded-xl">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active privilege tier
          </div>
          <div className="mt-1.5 text-xl font-semibold text-slate-900 dark:text-slate-100">
            {activeModeMeta.label}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Auto-fallback enabled
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Blocked connections
          </div>
          <div className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {blockedWifiCount} Wi-Fi / {blockedMobileCount} Data
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {totalBlockedMb.toFixed(1)} MB suppressed
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Alert guards active
          </div>
          <div className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {protectedAlertsCount} apps
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {highRiskApps} flagged high risk
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Open system items
          </div>
          <div className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {unresolvedEvents}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {state.vpnEnabled ? 'Firewall rule active' : 'Firewall paused'}
          </div>
        </div>
      </div>

      {/* Privilege selector */}
      <section className="space-y-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Galaxy A07 privilege profile
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Select how your Samsung Galaxy A07 is configured. The console and exported APK adapt automatically.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {PRIVILEGE_OPTIONS.map((opt) => {
            const selected = state.privilegeMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangePrivilege(opt.id)}
                className={`flex h-full flex-col justify-between rounded-xl border p-5 text-left transition-colors ${
                  selected
                    ? 'border-emerald-700 bg-emerald-50/50 dark:border-emerald-500 dark:bg-emerald-950/25'
                    : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      {opt.label}
                    </span>
                    <span
                      className={`text-xs font-medium ${
                        selected
                          ? 'text-emerald-800 dark:text-emerald-400'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {selected ? 'Selected' : 'Select'}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {opt.subtitle}
                  </p>
                  <p className="pt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {opt.summary}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Core controls & Recent activity split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-6 space-y-3">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Protection switches
          </h2>
          <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {coreSwitches.map((sw) => (
              <div key={sw.key} className="flex items-center justify-between gap-4 p-4">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {sw.label}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {sw.description}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={sw.enabled}
                  aria-label={sw.label}
                  onClick={() => onToggleCoreFlag(sw.key)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                    sw.enabled ? 'bg-emerald-700 dark:bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-150 ${
                      sw.enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Recent events
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('system')}
              className="text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400 whitespace-nowrap"
            >
              View system log
            </button>
          </div>
          <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {state.systemEvents.slice(0, 4).map((ev) => (
              <div key={ev.id} className="space-y-1 p-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                    {ev.title}
                  </span>
                  <span className="shrink-0 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                    {ev.timestamp.split(' ')[1]}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">{ev.detail}</p>
                <div className="text-xs text-slate-500 dark:text-slate-500">
                  {ev.packageName ? `${ev.packageName} · ` : ''}
                  <span
                    className={
                      ev.severity === 'critical'
                        ? 'text-red-700 dark:text-red-400'
                        : ev.severity === 'warning'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-slate-500 dark:text-slate-400'
                    }
                  >
                    {ev.severity === 'critical'
                      ? 'High priority'
                      : ev.severity === 'warning'
                        ? 'Review'
                        : 'Info'}
                  </span>
                  {' · '}
                  {ev.resolved ? 'Handled' : 'Needs action'}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Capability enforcement matrix */}
      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Enforcement comparison by privilege tier
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            An ordinary Android APK cannot acquire Samsung Knox privileges or block every system alert unconditionally. This matrix reflects real Android API boundaries.
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-4 py-3">Capability</th>
                <th
                  className={`px-4 py-3 ${
                    state.privilegeMode === 'standard' ? 'text-emerald-800 dark:text-emerald-400 font-semibold' : ''
                  }`}
                >
                  Standard APK
                </th>
                <th
                  className={`px-4 py-3 ${
                    state.privilegeMode === 'shizuku' ? 'text-emerald-800 dark:text-emerald-400 font-semibold' : ''
                  }`}
                >
                  Shizuku (ADB)
                </th>
                <th
                  className={`px-4 py-3 ${
                    state.privilegeMode === 'root' ? 'text-emerald-800 dark:text-emerald-400 font-semibold' : ''
                  }`}
                >
                  Magisk Root
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {CAPABILITY_MATRIX.map((row) => (
                <tr key={row.capability} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                    {row.capability}
                  </td>
                  {(['standard', 'shizuku', 'root'] as const).map((tier) => {
                    const value = row[tier];
                    const unavailable = value === 'Not available';
                    const isSelectedTier = state.privilegeMode === tier;
                    return (
                      <td
                        key={tier}
                        className={`px-4 py-3 text-xs ${
                          isSelectedTier
                            ? 'bg-emerald-50/40 font-medium text-slate-900 dark:bg-emerald-950/20 dark:text-slate-100'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          {unavailable ? (
                            <Minus className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          ) : (
                            <Check className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-500" aria-hidden="true" />
                          )}
                          <span>{value}</span>
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
