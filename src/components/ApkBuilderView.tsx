import JSZip from 'jszip';
import { Check, Copy, Download, FileCode2, FolderArchive } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ApkBuildConfig, GuardState, PrivilegeMode } from '../types/security';
import { generateAndroidProjectFiles } from '../utils/androidProjectGenerator';

interface ApkBuilderViewProps {
  state: GuardState;
  onUpdateBuildConfig: (patch: Partial<ApkBuildConfig>) => void;
}

export function ApkBuilderView({ state, onUpdateBuildConfig }: ApkBuilderViewProps) {
  const cfg = state.buildConfig;
  const files = useMemo(() => generateAndroidProjectFiles(state, cfg), [state, cfg]);
  const [selectedPath, setSelectedPath] = useState<string>(files[0]?.path ?? '');
  const [copied, setCopied] = useState(false);
  const [exportingZip, setExportingZip] = useState(false);

  const activeFile = files.find((f) => f.path === selectedPath) ?? files[0];

  async function handleCopyFile() {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  function handleDownloadSingleFile() {
    if (!activeFile) return;
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = activeFile.label;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  async function handleDownloadZip() {
    setExportingZip(true);
    try {
      const zip = new JSZip();
      for (const file of files) {
        zip.file(file.path, file.content);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `eugene-guard-${cfg.targetDevice.toLowerCase().replace(/\s+/g, '-')}-android.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } finally {
      setExportingZip(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 dark:border-slate-800 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            GitHub Actions · Kotlin + Gradle DSL · Option C Maximum Security
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            APK build studio
          </h1>
          <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            Export the complete Android project with your current firewall, alert, and boot rules bundled in <code className="rounded bg-slate-100 px-1 py-0.5 text-xs dark:bg-slate-800">default_policy.json</code>, ready to compile into an APK via GitHub Actions.
          </p>
        </div>
        <div className="shrink-0">
          <button
            type="button"
            disabled={exportingZip}
            onClick={handleDownloadZip}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800 disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500 whitespace-nowrap"
          >
            <FolderArchive className="h-4 w-4" />
            <span>{exportingZip ? 'Packaging ZIP...' : 'Download Android project (.zip)'}</span>
          </button>
        </div>
      </div>

      {/* Build configuration */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-slate-100">
          Build configuration
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">App name</span>
            <input
              type="text"
              value={cfg.appName}
              onChange={(e) => onUpdateBuildConfig({ appName: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Package ID</span>
            <input
              type="text"
              value={cfg.packageId}
              onChange={(e) => onUpdateBuildConfig({ packageId: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Target device</span>
            <input
              type="text"
              value={cfg.targetDevice}
              onChange={(e) => onUpdateBuildConfig({ targetDevice: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Default privilege</span>
            <select
              value={cfg.defaultPrivilege}
              onChange={(e) =>
                onUpdateBuildConfig({ defaultPrivilege: e.target.value as PrivilegeMode })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="standard">Standard APK</option>
              <option value="shizuku">Shizuku (ADB)</option>
              <option value="root">Magisk Root</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Build variant</span>
            <select
              value={cfg.buildVariant}
              onChange={(e) =>
                onUpdateBuildConfig({ buildVariant: e.target.value as 'debug' | 'release' })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="debug">Debug APK</option>
              <option value="release">Release APK</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">VPN subnet</span>
            <input
              type="text"
              value={cfg.vpnSubnet}
              onChange={(e) => onUpdateBuildConfig({ vpnSubnet: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Compile / Target SDK</span>
            <input
              type="number"
              min={33}
              max={37}
              value={cfg.targetSdk}
              onChange={(e) => {
                const sdk = Number(e.target.value) || 35;
                onUpdateBuildConfig({ compileSdk: sdk, targetSdk: sdk });
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-emerald-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Version</span>
            <input
              type="text"
              value={cfg.versionName}
              onChange={(e) => onUpdateBuildConfig({ versionName: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </label>
        </div>

        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2.5 border-t border-slate-200 pt-4 text-xs dark:border-slate-800">
          {(
            [
              { key: 'enableShizuku', label: 'Include Shizuku API' },
              { key: 'enableMagiskRoot', label: 'Include optional Magisk libsu' },
              { key: 'enableVpnFirewall', label: 'VPN firewall service' },
              { key: 'enableAlertGuard', label: 'Alert guard listener' },
              { key: 'enableBootMonitor', label: 'Boot monitor receiver' },
            ] as const
          ).map((item) => (
            <label
              key={item.key}
              className="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-700 dark:text-slate-300"
            >
              <input
                type="checkbox"
                checked={cfg[item.key]}
                onChange={(e) => onUpdateBuildConfig({ [item.key]: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 accent-emerald-700"
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
      </section>

      {/* File explorer + code viewer */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="px-2 pb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            Generated project files ({files.length})
          </div>
          <div className="space-y-0.5">
            {files.map((file) => {
              const selected = activeFile?.path === file.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => {
                    setSelectedPath(file.path);
                    setCopied(false);
                  }}
                  className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                    selected
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 font-medium'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <FileCode2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate font-mono">{file.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-8 flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <div className="min-w-0">
              <div className="truncate font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                {activeFile?.path}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activeFile?.description}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={handleCopyFile}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadSingleFile}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download</span>
              </button>
            </div>
          </div>
          <pre className="max-h-[520px] flex-1 overflow-auto bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
            <code>{activeFile?.content}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
