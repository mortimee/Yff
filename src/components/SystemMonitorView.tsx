import { Check } from 'lucide-react';
import { useState } from 'react';
import {
  ManagedApp,
  PrivilegeMode,
  SensitiveSetting,
  SystemEvent,
} from '../types/security';

interface SystemMonitorViewProps {
  apps: ManagedApp[];
  systemEvents: SystemEvent[];
  sensitiveSettings: SensitiveSetting[];
  privilegeMode: PrivilegeMode;
  onToggleBootStart: (appId: string) => void;
  onResolveEvent: (eventId: string) => void;
  onToggleSettingGuard: (settingId: string) => void;
}

type SystemTab = 'boot' | 'events' | 'settings';

export function SystemMonitorView({
  apps,
  systemEvents,
  sensitiveSettings,
  privilegeMode,
  onToggleBootStart,
  onResolveEvent,
  onToggleSettingGuard,
}: SystemMonitorViewProps) {
  const [tab, setTab] = useState<SystemTab>('boot');
  const bootApps = apps.filter((a) => a.hasBootReceiver);

  const privilegeRank: Record<PrivilegeMode, number> = {
    standard: 0,
    shizuku: 1,
    root: 2,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 dark:border-slate-800 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Boot monitor · Installation &amp; permission watcher · Sensitive settings guard
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            System &amp; boot monitoring
          </h1>
          <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            Control which packages auto-launch after restart, review permission escalations, and guard sensitive Android settings on your Galaxy A07.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
          {(
            [
              { id: 'boot', label: 'Boot-start apps' },
              { id: 'events', label: 'Installs & permissions' },
              { id: 'settings', label: 'Sensitive settings' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === item.id
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'boot' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-4 py-3">Application</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Enforcement method</th>
                <th className="px-4 py-3 text-right">Boot-start</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {bootApps.map((app) => (
                <tr key={app.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900 dark:text-slate-100">{app.name}</div>
                    <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      {app.packageName}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                    {app.category === 'system' ? 'System' : 'User'}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                    {privilegeMode === 'root'
                      ? 'Component disable via Magisk'
                      : privilegeMode === 'shizuku'
                        ? 'Standby bucket lock via Shizuku'
                        : 'Audit & manual restriction reminder'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onToggleBootStart(app.id)}
                      className={`inline-flex min-w-[90px] items-center justify-center rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        app.bootStartEnabled
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/70 dark:bg-emerald-950/30 dark:text-emerald-400'
                          : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {app.bootStartEnabled ? 'Allowed' : 'Suppressed'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'events' && (
        <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {systemEvents.map((ev) => (
            <div
              key={ev.id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {ev.title}
                  </span>
                  <span
                    className={`text-xs font-medium ${
                      ev.severity === 'critical'
                        ? 'text-red-700 dark:text-red-400'
                        : ev.severity === 'warning'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {ev.type.charAt(0).toUpperCase() + ev.type.slice(1)} ·{' '}
                    {ev.severity === 'critical'
                      ? 'High priority'
                      : ev.severity === 'warning'
                        ? 'Review'
                        : 'Info'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">{ev.detail}</p>
                <div className="font-mono text-xs text-slate-400 tabular-nums">
                  {ev.timestamp}
                  {ev.packageName ? ` · ${ev.packageName}` : ''}
                </div>
              </div>
              <div className="shrink-0">
                {ev.resolved ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Resolved</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onResolveEvent(ev.id)}
                    className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    Mark resolved
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'settings' && (
        <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {sensitiveSettings.map((setting) => {
            const supported = privilegeRank[privilegeMode] >= privilegeRank[setting.minPrivilege];
            return (
              <div
                key={setting.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {setting.name}
                    </span>
                    <span className="font-mono text-xs text-slate-400">
                      {setting.androidKey}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {setting.description}
                  </p>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Status: {supported ? setting.currentState : `Requires ${setting.minPrivilege}`} · Recommended: {setting.recommendedState}
                  </div>
                </div>
                <div className="shrink-0">
                  <button
                    type="button"
                    disabled={!supported}
                    onClick={() => onToggleSettingGuard(setting.id)}
                    className={`rounded-md border px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50 ${
                      setting.guarded && supported
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/70 dark:bg-emerald-950/30 dark:text-emerald-400'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    {supported ? (setting.guarded ? 'Guarded' : 'Paused') : 'Unavailable'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
