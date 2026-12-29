import { Download, Menu } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AlertProtectionView } from './components/AlertProtectionView';
import { ApkBuilderView } from './components/ApkBuilderView';
import { FirewallView } from './components/FirewallView';
import { OverviewView } from './components/OverviewView';
import { Sidebar } from './components/Sidebar';
import { SystemMonitorView } from './components/SystemMonitorView';
import { INITIAL_GUARD_STATE } from './data/initialState';
import {
  AlertPolicy,
  ApkBuildConfig,
  BackgroundPolicy,
  GuardState,
  NavSection,
  PrivilegeMode,
  RiskLevel,
} from './types/security';

const STORAGE_KEY = 'eugene_guard_state_v1';
const THEME_KEY = 'eugene_guard_theme';

const SECTION_LABELS: Record<NavSection, string> = {
  overview: 'Overview',
  firewall: 'App Firewall',
  alerts: 'Alert Protection',
  system: 'System & Boot',
  builder: 'APK Build Studio',
};

function formatNow(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function loadInitialState(): GuardState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_GUARD_STATE;
    const parsed = JSON.parse(raw) as GuardState;
    if (!parsed || !Array.isArray(parsed.apps) || !parsed.buildConfig) {
      return INITIAL_GUARD_STATE;
    }
    return parsed;
  } catch {
    return INITIAL_GUARD_STATE;
  }
}

export default function App() {
  const [state, setState] = useState<GuardState>(loadInitialState);
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 2800);
  }

  function handleChangePrivilege(mode: PrivilegeMode) {
    setState((prev) => ({
      ...prev,
      privilegeMode: mode,
      buildConfig: {
        ...prev.buildConfig,
        defaultPrivilege: mode,
        enableShizuku: mode === 'shizuku' ? true : prev.buildConfig.enableShizuku,
        enableMagiskRoot: mode === 'root' ? true : prev.buildConfig.enableMagiskRoot,
      },
      apps: prev.apps.map((app) => ({
        ...app,
        backgroundPolicy:
          mode === 'standard' && app.backgroundPolicy === 'force_stopped'
            ? 'restricted'
            : app.backgroundPolicy,
        alertPolicy:
          mode === 'standard' && app.alertPolicy === 'revoke'
            ? 'auto_dismiss'
            : app.alertPolicy,
      })),
    }));
    const label =
      mode === 'root' ? 'Magisk Root' : mode === 'shizuku' ? 'Shizuku (ADB)' : 'Standard APK';
    notify(`Privilege profile switched to ${label}.`);
  }

  function handleToggleCoreFlag(
    key: 'vpnEnabled' | 'alertGuardEnabled' | 'bootMonitorEnabled' | 'autoBlockNewInstalls'
  ) {
    setState((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  }

  function handleRunAudit() {
    const now = formatNow();
    const highRiskCount = state.apps.filter((a) => a.risk === 'high').length;
    setState((prev) => ({
      ...prev,
      lastAuditTime: now,
      systemEvents: [
        {
          id: `se-${Date.now()}`,
          timestamp: now,
          type: 'setting',
          title: 'Security posture audit completed',
          detail: `Scanned ${prev.apps.length} packages under ${prev.privilegeMode.toUpperCase()} profile (${highRiskCount} high-risk flagged).`,
          severity: highRiskCount > 0 ? 'warning' : 'info',
          resolved: true,
        },
        ...prev.systemEvents,
      ],
    }));
    notify(`Audit completed — ${highRiskCount} high-risk apps reviewed.`);
  }

  function handleToggleWifi(id: string) {
    setState((prev) => ({
      ...prev,
      apps: prev.apps.map((a) => (a.id === id ? { ...a, wifiAllowed: !a.wifiAllowed } : a)),
    }));
  }

  function handleToggleMobile(id: string) {
    setState((prev) => ({
      ...prev,
      apps: prev.apps.map((a) => (a.id === id ? { ...a, mobileAllowed: !a.mobileAllowed } : a)),
    }));
  }

  function handleChangeBackground(id: string, policy: BackgroundPolicy) {
    setState((prev) => ({
      ...prev,
      apps: prev.apps.map((a) => (a.id === id ? { ...a, backgroundPolicy: policy } : a)),
    }));
  }

  function handleBlockFlagged() {
    setState((prev) => ({
      ...prev,
      apps: prev.apps.map((a) =>
        a.risk === 'high'
          ? {
              ...a,
              wifiAllowed: false,
              mobileAllowed: false,
              backgroundPolicy: prev.privilegeMode === 'standard' ? 'restricted' : 'force_stopped',
              bootStartEnabled: false,
              alertPolicy: prev.privilegeMode === 'standard' ? 'auto_dismiss' : 'revoke',
            }
          : a
      ),
    }));
    notify('All high-risk apps blocked on Wi-Fi and mobile data.');
  }

  function handleAllowAll() {
    setState((prev) => ({
      ...prev,
      apps: prev.apps.map((a) => ({ ...a, wifiAllowed: true, mobileAllowed: true })),
    }));
    notify('Restored Wi-Fi and mobile data access for all apps.');
  }

  function handleAddApp(newApp: {
    name: string;
    packageName: string;
    category: 'user' | 'system';
    risk: RiskLevel;
  }) {
    const id = `app-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      apps: [
        {
          id,
          name: newApp.name,
          packageName: newApp.packageName,
          category: newApp.category,
          version: '1.0.0',
          risk: newApp.risk,
          riskReason: 'Added manually via EUGENE GUARD console.',
          wifiAllowed: newApp.risk !== 'high',
          mobileAllowed: newApp.risk === 'low',
          backgroundPolicy: newApp.risk === 'high' ? 'restricted' : 'optimized',
          bootStartEnabled: newApp.risk === 'low',
          hasBootReceiver: true,
          fullScreenIntent: newApp.risk === 'high',
          overlayPermission: false,
          alertPolicy: newApp.risk === 'high' ? 'auto_dismiss' : 'audit',
          blockedDataMb: 0,
          lastActive: 'Just added',
          userDisabled: false,
        },
        ...prev.apps,
      ],
    }));
    notify(`Added rule for ${newApp.name}.`);
  }

  function handleRemoveApp(id: string) {
    setState((prev) => ({
      ...prev,
      apps: prev.apps.filter((a) => a.id !== id),
    }));
  }

  function handleChangeAlertPolicy(appId: string, policy: AlertPolicy) {
    setState((prev) => ({
      ...prev,
      apps: prev.apps.map((a) => (a.id === appId ? { ...a, alertPolicy: policy } : a)),
    }));
  }

  function handleAcknowledgeEvent(eventId: string) {
    setState((prev) => ({
      ...prev,
      alertEvents: prev.alertEvents.map((e) =>
        e.id === eventId ? { ...e, acknowledged: true } : e
      ),
    }));
  }

  function handleAcknowledgeAll() {
    setState((prev) => ({
      ...prev,
      alertEvents: prev.alertEvents.map((e) => ({ ...e, acknowledged: true })),
    }));
    notify('All alert events marked reviewed.');
  }

  function handleSimulateAlert() {
    const candidate =
      state.apps.find((a) => a.risk === 'high' && a.fullScreenIntent) ?? state.apps[0];
    if (!candidate) return;
    const actionMap: Record<AlertPolicy, 'auto_dismissed' | 'logged' | 'permission_revoked' | 'allowed'> = {
      allow: 'allowed',
      audit: 'logged',
      auto_dismiss: 'auto_dismissed',
      revoke: state.privilegeMode === 'standard' ? 'auto_dismissed' : 'permission_revoked',
    };
    const actionTaken = actionMap[candidate.alertPolicy];
    const now = formatNow();
    setState((prev) => ({
      ...prev,
      alertEvents: [
        {
          id: `al-${Date.now()}`,
          appId: candidate.id,
          appName: candidate.name,
          packageName: candidate.packageName,
          timestamp: now,
          alertType: 'full_screen_intent',
          summary: `Simulated lock-screen pop-up test against current policy (${candidate.alertPolicy}).`,
          actionTaken,
          acknowledged: false,
        },
        ...prev.alertEvents,
      ],
    }));
    notify(`Simulated pop-up from ${candidate.name}: ${actionTaken.replace('_', ' ')}.`);
  }

  function handleToggleBootStart(appId: string) {
    setState((prev) => ({
      ...prev,
      apps: prev.apps.map((a) =>
        a.id === appId ? { ...a, bootStartEnabled: !a.bootStartEnabled } : a
      ),
    }));
  }

  function handleResolveEvent(eventId: string) {
    setState((prev) => ({
      ...prev,
      systemEvents: prev.systemEvents.map((e) =>
        e.id === eventId ? { ...e, resolved: true } : e
      ),
    }));
  }

  function handleToggleSettingGuard(settingId: string) {
    setState((prev) => ({
      ...prev,
      sensitiveSettings: prev.sensitiveSettings.map((s) =>
        s.id === settingId ? { ...s, guarded: !s.guarded } : s
      ),
    }));
  }

  function handleUpdateBuildConfig(patch: Partial<ApkBuildConfig>) {
    setState((prev) => ({
      ...prev,
      buildConfig: {
        ...prev.buildConfig,
        ...patch,
      },
    }));
  }

  function handleResetState() {
    setState(INITIAL_GUARD_STATE);
    localStorage.removeItem(STORAGE_KEY);
    notify('Restored default Samsung Galaxy A07 security policy.');
  }

  const unacknowledgedAlerts = state.alertEvents.filter((e) => !e.acknowledged).length;

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        unacknowledgedAlerts={unacknowledgedAlerts}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onResetState={handleResetState}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="truncate text-sm">
              <span className="text-slate-500 dark:text-slate-400">EUGENE GUARD</span>
              <span className="mx-2 text-slate-300 dark:text-slate-600">/</span>
              <span className="font-medium text-slate-900 dark:text-slate-100">
                {SECTION_LABELS[activeSection]}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveSection('builder')}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export APK project</span>
          </button>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
          {activeSection === 'overview' && (
            <OverviewView
              state={state}
              onChangePrivilege={handleChangePrivilege}
              onToggleCoreFlag={handleToggleCoreFlag}
              onRunAudit={handleRunAudit}
              onNavigate={setActiveSection}
            />
          )}
          {activeSection === 'firewall' && (
            <FirewallView
              apps={state.apps}
              privilegeMode={state.privilegeMode}
              vpnEnabled={state.vpnEnabled}
              onToggleWifi={handleToggleWifi}
              onToggleMobile={handleToggleMobile}
              onChangeBackground={handleChangeBackground}
              onBlockFlagged={handleBlockFlagged}
              onAllowAll={handleAllowAll}
              onAddApp={handleAddApp}
              onRemoveApp={handleRemoveApp}
            />
          )}
          {activeSection === 'alerts' && (
            <AlertProtectionView
              apps={state.apps}
              alertEvents={state.alertEvents}
              privilegeMode={state.privilegeMode}
              alertGuardEnabled={state.alertGuardEnabled}
              onChangeAlertPolicy={handleChangeAlertPolicy}
              onAcknowledgeEvent={handleAcknowledgeEvent}
              onAcknowledgeAll={handleAcknowledgeAll}
              onSimulateAlert={handleSimulateAlert}
            />
          )}
          {activeSection === 'system' && (
            <SystemMonitorView
              apps={state.apps}
              systemEvents={state.systemEvents}
              sensitiveSettings={state.sensitiveSettings}
              privilegeMode={state.privilegeMode}
              onToggleBootStart={handleToggleBootStart}
              onResolveEvent={handleResolveEvent}
              onToggleSettingGuard={handleToggleSettingGuard}
            />
          )}
          {activeSection === 'builder' && (
            <ApkBuilderView state={state} onUpdateBuildConfig={handleUpdateBuildConfig} />
          )}
        </main>
      </div>

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-lg border border-slate-200 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg dark:border-slate-700 dark:bg-slate-100 dark:text-slate-900"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
