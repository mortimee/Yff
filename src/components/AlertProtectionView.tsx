import { CheckCheck, FlaskConical } from 'lucide-react';
import {
  AlertEvent,
  AlertPolicy,
  ManagedApp,
  PrivilegeMode,
} from '../types/security';

interface AlertProtectionViewProps {
  apps: ManagedApp[];
  alertEvents: AlertEvent[];
  privilegeMode: PrivilegeMode;
  alertGuardEnabled: boolean;
  onChangeAlertPolicy: (appId: string, policy: AlertPolicy) => void;
  onAcknowledgeEvent: (eventId: string) => void;
  onAcknowledgeAll: () => void;
  onSimulateAlert: () => void;
}

const ACTION_LABELS: Record<AlertEvent['actionTaken'], string> = {
  auto_dismissed: 'Auto-dismissed',
  logged: 'Logged for review',
  permission_revoked: 'AppOps revoked',
  allowed: 'Allowed',
};

const TYPE_LABELS: Record<AlertEvent['alertType'], string> = {
  full_screen_intent: 'Full-screen intent',
  overlay_popup: 'Overlay pop-up',
  high_priority_spam: 'High-priority notification',
};

export function AlertProtectionView({
  apps,
  alertEvents,
  privilegeMode,
  alertGuardEnabled,
  onChangeAlertPolicy,
  onAcknowledgeEvent,
  onAcknowledgeAll,
  onSimulateAlert,
}: AlertProtectionViewProps) {
  const alertApps = apps.filter(
    (app) => app.fullScreenIntent || app.overlayPermission || app.alertPolicy !== 'allow'
  );
  const unreadCount = alertEvents.filter((e) => !e.acknowledged).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 dark:border-slate-800 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            NotificationListenerService {alertGuardEnabled ? 'enabled' : 'paused'} ·{' '}
            {privilegeMode === 'standard'
              ? 'Dismissal mode (revocation requires Shizuku or Root)'
              : `Elevated revocation via ${privilegeMode === 'root' ? 'Magisk Root' : 'Shizuku'}`}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            Full-screen alert protection
          </h1>
          <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            Identify apps using <code className="rounded bg-slate-100 px-1 py-0.5 text-xs dark:bg-slate-800">USE_FULL_SCREEN_INTENT</code> or <code className="rounded bg-slate-100 px-1 py-0.5 text-xs dark:bg-slate-800">SYSTEM_ALERT_WINDOW</code> to force pop-ups and lock-screen ads.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSimulateAlert}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <FlaskConical className="h-3.5 w-3.5" />
            <span>Test pop-up policy</span>
          </button>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onAcknowledgeAll}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 whitespace-nowrap"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>Mark all reviewed</span>
            </button>
          )}
        </div>
      </div>

      {/* App policy table */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Alert-capable applications
        </h2>
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-4 py-3">Application</th>
                <th className="px-4 py-3">Permissions detected</th>
                <th className="px-4 py-3">Risk</th>
                <th className="px-4 py-3">Response policy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {alertApps.map((app) => (
                <tr key={app.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900 dark:text-slate-100">{app.name}</div>
                    <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      {app.packageName}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                    {[
                      app.fullScreenIntent ? 'Full-screen intent' : null,
                      app.overlayPermission ? 'Draw over apps' : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Standard notifications'}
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
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Alert policy for ${app.name}`}
                      value={app.alertPolicy}
                      onChange={(e) =>
                        onChangeAlertPolicy(app.id, e.target.value as AlertPolicy)
                      }
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-emerald-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                    >
                      <option value="allow">Allow</option>
                      <option value="audit">Audit only</option>
                      <option value="auto_dismiss">Auto-dismiss</option>
                      <option value="revoke" disabled={privilegeMode === 'standard'}>
                        Revoke appops {privilegeMode === 'standard' ? '(Shizuku/Root)' : ''}
                      </option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Captured alert feed */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Intercepted alert log
        </h2>
        <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {alertEvents.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No intrusive alert events recorded yet. Use &ldquo;Test pop-up policy&rdquo; above to simulate enforcement.
            </div>
          ) : (
            alertEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {ev.appName}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {TYPE_LABELS[ev.alertType]} · {ACTION_LABELS[ev.actionTaken]}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{ev.summary}</p>
                  <div className="font-mono text-xs text-slate-400 tabular-nums">
                    {ev.timestamp} · {ev.packageName}
                  </div>
                </div>
                <div className="shrink-0">
                  {ev.acknowledged ? (
                    <span className="text-xs font-medium text-slate-400">Reviewed</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onAcknowledgeEvent(ev.id)}
                      className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      Mark reviewed
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
