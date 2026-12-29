export type PrivilegeMode = 'standard' | 'shizuku' | 'root';

export type AppCategory = 'user' | 'system';

export type RiskLevel = 'low' | 'moderate' | 'high';

export type BackgroundPolicy = 'unrestricted' | 'optimized' | 'restricted' | 'force_stopped';

export type AlertPolicy = 'allow' | 'audit' | 'auto_dismiss' | 'revoke';

export type NavSection =
  | 'overview'
  | 'firewall'
  | 'alerts'
  | 'system'
  | 'builder';

export interface ManagedApp {
  id: string;
  name: string;
  packageName: string;
  category: AppCategory;
  version: string;
  risk: RiskLevel;
  riskReason: string;
  wifiAllowed: boolean;
  mobileAllowed: boolean;
  backgroundPolicy: BackgroundPolicy;
  bootStartEnabled: boolean;
  hasBootReceiver: boolean;
  fullScreenIntent: boolean;
  overlayPermission: boolean;
  alertPolicy: AlertPolicy;
  blockedDataMb: number;
  lastActive: string;
  userDisabled: boolean;
}

export interface AlertEvent {
  id: string;
  appId: string;
  appName: string;
  packageName: string;
  timestamp: string;
  alertType: 'full_screen_intent' | 'overlay_popup' | 'high_priority_spam';
  summary: string;
  actionTaken: 'auto_dismissed' | 'logged' | 'permission_revoked' | 'allowed';
  acknowledged: boolean;
}

export interface SystemEvent {
  id: string;
  timestamp: string;
  type: 'install' | 'permission' | 'boot' | 'background' | 'setting';
  title: string;
  packageName?: string;
  detail: string;
  severity: 'info' | 'warning' | 'critical';
  resolved: boolean;
}

export interface SensitiveSetting {
  id: string;
  name: string;
  androidKey: string;
  description: string;
  guarded: boolean;
  currentState: string;
  recommendedState: string;
  minPrivilege: PrivilegeMode;
}

export interface ApkBuildConfig {
  appName: string;
  packageId: string;
  targetDevice: string;
  androidTargetLabel: string;
  compileSdk: number;
  targetSdk: number;
  minSdk: number;
  versionName: string;
  versionCode: number;
  defaultPrivilege: PrivilegeMode;
  enableShizuku: boolean;
  enableMagiskRoot: boolean;
  enableVpnFirewall: boolean;
  enableAlertGuard: boolean;
  enableBootMonitor: boolean;
  vpnSubnet: string;
  buildVariant: 'debug' | 'release';
}

export interface GeneratedFile {
  path: string;
  label: string;
  language: string;
  description: string;
  content: string;
}

export interface GuardState {
  privilegeMode: PrivilegeMode;
  vpnEnabled: boolean;
  alertGuardEnabled: boolean;
  bootMonitorEnabled: boolean;
  autoBlockNewInstalls: boolean;
  lastAuditTime: string;
  apps: ManagedApp[];
  alertEvents: AlertEvent[];
  systemEvents: SystemEvent[];
  sensitiveSettings: SensitiveSetting[];
  buildConfig: ApkBuildConfig;
}
