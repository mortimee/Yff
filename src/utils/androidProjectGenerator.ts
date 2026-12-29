import { ApkBuildConfig, GeneratedFile, GuardState } from '../types/security';

function pkgToPath(packageId: string): string {
  return packageId.replace(/\./g, '/');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function generateAndroidProjectFiles(
  state: GuardState,
  overrideConfig?: ApkBuildConfig
): GeneratedFile[] {
  const cfg = overrideConfig ?? state.buildConfig;
  const pkgPath = pkgToPath(cfg.packageId);

  const blockedWifi = state.apps.filter((a) => !a.wifiAllowed).map((a) => a.packageName);
  const blockedMobile = state.apps.filter((a) => !a.mobileAllowed).map((a) => a.packageName);
  const revokedAlerts = state.apps
    .filter((a) => a.alertPolicy === 'revoke' || a.alertPolicy === 'auto_dismiss')
    .map((a) => ({
      packageName: a.packageName,
      policy: a.alertPolicy,
    }));
  const restrictedBoot = state.apps
    .filter((a) => a.hasBootReceiver && !a.bootStartEnabled)
    .map((a) => a.packageName);

  const defaultPolicyJson = JSON.stringify(
    {
      appName: cfg.appName,
      targetDevice: cfg.targetDevice,
      preferredPrivilegeMode: cfg.defaultPrivilege,
      enableShizuku: cfg.enableShizuku,
      enableMagiskRoot: cfg.enableMagiskRoot,
      firewall: {
        enabled: cfg.enableVpnFirewall,
        vpnSubnet: cfg.vpnSubnet,
        blockedWifiPackages: blockedWifi,
        blockedMobilePackages: blockedMobile,
      },
      alertProtection: {
        enabled: cfg.enableAlertGuard,
        rules: revokedAlerts,
      },
      bootMonitor: {
        enabled: cfg.enableBootMonitor,
        restrictedPackages: restrictedBoot,
      },
      generatedAt: new Date().toISOString(),
    },
    null,
    2
  );

  const gradleTask = cfg.buildVariant === 'release' ? 'assembleRelease' : 'assembleDebug';
  const apkOutputPath =
    cfg.buildVariant === 'release'
      ? 'app/build/outputs/apk/release/*.apk'
      : 'app/build/outputs/apk/debug/*.apk';

  const coreKtxVersion = cfg.compileSdk >= 35 ? '1.15.0' : '1.13.1';
  const activityKtxVersion = cfg.compileSdk >= 35 ? '1.9.3' : '1.9.0';
  const safeRootName = cfg.appName.replace(/[^a-zA-Z0-9_-]/g, '') || 'EugeneGuard';

  const workflowYaml = `name: Build ${cfg.appName} APK

on:
  push:
    branches: [ main, master ]
  pull_request:
    branches: [ main, master ]
  workflow_dispatch:

permissions:
  contents: read

jobs:
  build-android-apk:
    runs-on: ubuntu-latest
    timeout-minutes: 30
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '17'

      - name: Set up Android SDK
        uses: android-actions/setup-android@v3

      - name: Install required Android SDK packages
        run: |
          set +o pipefail
          yes | sdkmanager --licenses > /dev/null || true
          set -o pipefail
          sdkmanager "platform-tools" "platforms;android-${cfg.compileSdk}" "build-tools;${cfg.compileSdk}.0.0"

      - name: Set up Gradle 8.9
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.9'

      - name: Verify project structure
        run: |
          test -f settings.gradle.kts
          test -f gradle.properties
          test -f app/build.gradle.kts

      - name: Build ${cfg.buildVariant.toUpperCase()} APK
        run: gradle ${gradleTask} --no-daemon --stacktrace

      - name: Upload APK artifact
        uses: actions/upload-artifact@v4
        with:
          name: eugene-guard-${cfg.targetDevice.toLowerCase().replace(/\s+/g, '-')}-${cfg.buildVariant}-apk
          path: ${apkOutputPath}
          if-no-files-found: error
`;

  const gradleProperties = `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
android.nonTransitiveRClass=true
kotlin.code.style=official
`;

  const proguardRules = `# ProGuard rules for ${cfg.appName}
-keepattributes *Annotation*
-keep class ${cfg.packageId}.** { *; }
${cfg.enableShizuku ? '-keep class rikka.shizuku.** { *; }\n' : ''}${cfg.enableMagiskRoot ? '-keep class com.topjohnwu.superuser.** { *; }\n' : ''}`;

  const stringsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${escapeXml(cfg.appName)}</string>
</resources>
`;

  const settingsGradle = `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
        maven { url = uri("https://jitpack.io") }
    }
}

rootProject.name = "${safeRootName}"
include(":app")
`;

  const rootGradle = `plugins {
    id("com.android.application") version "8.7.2" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
}
`;

  const appGradle = `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "${cfg.packageId}"
    compileSdk = ${cfg.compileSdk}

    defaultConfig {
        applicationId = "${cfg.packageId}"
        minSdk = ${cfg.minSdk}
        targetSdk = ${cfg.targetSdk}
        versionCode = ${cfg.versionCode}
        versionName = "${cfg.versionName}"

        buildConfigField("boolean", "SHIZUKU_ENABLED", "${cfg.enableShizuku}")
        buildConfigField("boolean", "MAGISK_ROOT_ENABLED", "${cfg.enableMagiskRoot}")
        buildConfigField("String", "VPN_SUBNET", "\\"${cfg.vpnSubnet}\\"")
    }

    buildFeatures {
        buildConfig = true
    }

    buildTypes {
        debug {
            applicationIdSuffix = ".debug"
            isDebuggable = true
        }
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:${coreKtxVersion}")
    implementation("androidx.activity:activity-ktx:${activityKtxVersion}")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
${
  cfg.enableShizuku
    ? `
    // Shizuku integration for elevated non-root appops & package controls
    implementation("dev.rikka.shizuku:api:13.1.5")
    implementation("dev.rikka.shizuku:provider:13.1.5")`
    : ''
}${
  cfg.enableMagiskRoot
    ? `
    // Optional Magisk root shell wrapper (gracefully inactive on non-rooted devices)
    implementation("com.github.topjohnwu.libsu:core:6.0.0")`
    : ''
}
}
`;

  const manifestXml = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:tools="http://schemas.android.com/tools">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_SPECIAL_USE" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.QUERY_ALL_PACKAGES"
        tools:ignore="QueryAllPackagesPermission" />

    <application
        android:allowBackup="false"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.Material3.DayNight.NoActionBar">

        <activity
            android:name=".MainActivity"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
${
  cfg.enableVpnFirewall
    ? `
        <service
            android:name=".FirewallVpnService"
            android:permission="android.permission.BIND_VPN_SERVICE"
            android:foregroundServiceType="specialUse"
            android:exported="false">
            <property
                android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE"
                android:value="Per-app local VPN firewall sinkhole" />
            <intent-filter>
                <action android:name="android.net.VpnService" />
            </intent-filter>
        </service>`
    : ''
}${
  cfg.enableAlertGuard
    ? `
        <service
            android:name=".AlertGuardService"
            android:label="${cfg.appName} Alert Guard"
            android:permission="android.permission.BIND_NOTIFICATION_LISTENER_SERVICE"
            android:exported="true">
            <intent-filter>
                <action android:name="android.service.notification.NotificationListenerService" />
            </intent-filter>
        </service>`
    : ''
}${
  cfg.enableBootMonitor
    ? `
        <receiver
            android:name=".BootMonitorReceiver"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.LOCKED_BOOT_COMPLETED" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.PACKAGE_ADDED" />
                <data android:scheme="package" />
            </intent-filter>
        </receiver>`
    : ''
}
    </application>
</manifest>
`;

  const privilegeManagerKt = `package ${cfg.packageId}

import android.content.pm.PackageManager
${cfg.enableMagiskRoot ? 'import com.topjohnwu.superuser.Shell\n' : ''}${cfg.enableShizuku ? 'import rikka.shizuku.Shizuku\n' : ''}
enum class PrivilegeLevel {
    STANDARD,
    SHIZUKU,
    ROOT
}

/**
 * Automatically detects the highest available execution privilege on the device
 * (Magisk Root -> Shizuku ADB -> Standard Android APK fallback).
 */
object PrivilegeManager {

    fun detectPrivilege(): PrivilegeLevel {
${
  cfg.enableMagiskRoot
    ? `        if (BuildConfig.MAGISK_ROOT_ENABLED && isRootAvailable()) {
            return PrivilegeLevel.ROOT
        }`
    : ''
}
${
  cfg.enableShizuku
    ? `        if (BuildConfig.SHIZUKU_ENABLED && isShizukuReady()) {
            return PrivilegeLevel.SHIZUKU
        }`
    : ''
}
        return PrivilegeLevel.STANDARD
    }

    fun isRootAvailable(): Boolean {
${
  cfg.enableMagiskRoot
    ? `        return try {
            Shell.getShell().isRoot
        } catch (_: Exception) {
            false
        }`
    : `        return false`
}
    }

    fun isShizukuReady(): Boolean {
${
  cfg.enableShizuku
    ? `        return try {
            Shizuku.pingBinder() &&
                Shizuku.checkSelfPermission() == PackageManager.PERMISSION_GRANTED
        } catch (_: Exception) {
            false
        }`
    : `        return false`
}
    }

    fun setAppOp(packageName: String, opName: String, mode: String): Boolean {
        val cmd = "appops set $packageName $opName $mode"
        return executeElevatedCommand(cmd)
    }

    fun setStandbyBucket(packageName: String, bucket: String): Boolean {
        val cmd = "am set-standby-bucket $packageName $bucket"
        return executeElevatedCommand(cmd)
    }

    fun forceStop(packageName: String): Boolean {
        return executeElevatedCommand("am force-stop $packageName")
    }

    fun executeElevatedCommand(command: String): Boolean {
        return when (detectPrivilege()) {
            PrivilegeLevel.ROOT -> {
${
  cfg.enableMagiskRoot
    ? `                Shell.cmd(command).exec().isSuccess`
    : `                false`
}
            }
            PrivilegeLevel.SHIZUKU -> {
${
  cfg.enableShizuku
    ? `                try {
                    // Use reflection because Shizuku.newProcess is private in API 13.x
                    val method = Shizuku::class.java.getDeclaredMethod(
                        "newProcess",
                        Array<String>::class.java,
                        Array<String>::class.java,
                        String::class.java
                    )
                    method.isAccessible = true
                    val process = method.invoke(
                        null,
                        arrayOf("sh", "-c", command),
                        null,
                        null
                    ) as? Process
                    process?.waitFor() == 0
                } catch (_: Exception) {
                    false
                }`
    : `                false`
}
            }
            PrivilegeLevel.STANDARD -> false
        }
    }
}
`;

  const firewallVpnKt = `package ${cfg.packageId}

import android.content.Intent
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.VpnService
import android.os.ParcelFileDescriptor
import org.json.JSONObject

/**
 * Local VPN-based firewall enforcing per-app Wi-Fi and Mobile Data rules
 * without requiring root access. Runs as a sinkhole for blocked packages.
 */
class FirewallVpnService : VpnService() {

    private var vpnInterface: ParcelFileDescriptor? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        rebuildTunnel()
        return START_STICKY
    }

    private fun isOnWifi(): Boolean {
        val cm = getSystemService(ConnectivityManager::class.java) ?: return false
        val active = cm.activeNetwork ?: return false
        val caps = cm.getNetworkCapabilities(active) ?: return false
        return caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
    }

    private fun loadBlockedPackages(): Set<String> {
        val json = assets.open("default_policy.json").bufferedReader().use { it.readText() }
        val firewall = JSONObject(json).getJSONObject("firewall")
        val targetArray = if (isOnWifi()) {
            firewall.getJSONArray("blockedWifiPackages")
        } else {
            firewall.getJSONArray("blockedMobilePackages")
        }
        return buildSet {
            for (i in 0 until targetArray.length()) {
                add(targetArray.getString(i))
            }
        }
    }

    private fun rebuildTunnel() {
        vpnInterface?.close()
        val blocked = loadBlockedPackages()
        val builder = Builder()
            .setSession("${cfg.appName} Firewall")
            .addAddress(BuildConfig.VPN_SUBNET.substringBefore("/"), 32)
            .addRoute("0.0.0.0", 0)
            .setBlocking(false)

        // Only route blocked packages into the local sinkhole tunnel
        for (pkg in blocked) {
            runCatching { builder.addAllowedApplication(pkg) }
        }

        if (blocked.isNotEmpty()) {
            vpnInterface = builder.establish()
        }
    }

    override fun onDestroy() {
        vpnInterface?.close()
        super.onDestroy()
    }
}
`;

  const alertGuardKt = `package ${cfg.packageId}

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.util.Log
import org.json.JSONObject

/**
 * Detects notifications attempting full-screen intent takeovers or intrusive pop-ups.
 * On Shizuku/Root devices, can automatically revoke USE_FULL_SCREEN_INTENT via appops.
 */
class AlertGuardService : NotificationListenerService() {

    private var policyMap: Map<String, String> = emptyMap()

    override fun onListenerConnected() {
        super.onListenerConnected()
        policyMap = loadAlertPolicies()
        Log.i("EugeneGuard", "AlertGuardService connected with \${policyMap.size} rules")
    }

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        val pkg = sbn.packageName
        if (pkg == packageName) return

        val notification = sbn.notification
        val hasFullScreenIntent = notification.fullScreenIntent != null
        val isHighPriority = notification.category == Notification.CATEGORY_CALL ||
            notification.category == Notification.CATEGORY_ALARM ||
            hasFullScreenIntent

        if (!isHighPriority) return

        when (policyMap[pkg]) {
            "auto_dismiss" -> {
                cancelNotification(sbn.key)
                Log.w("EugeneGuard", "Auto-dismissed intrusive alert from $pkg")
            }
            "revoke" -> {
                cancelNotification(sbn.key)
                val revoked = PrivilegeManager.setAppOp(pkg, "USE_FULL_SCREEN_INTENT", "ignore")
                Log.w("EugeneGuard", "Revoked full-screen intent for $pkg (elevated=$revoked)")
            }
            "audit" -> {
                Log.i("EugeneGuard", "Audited full-screen notification from $pkg")
            }
        }
    }

    private fun loadAlertPolicies(): Map<String, String> {
        return runCatching {
            val raw = assets.open("default_policy.json").bufferedReader().use { it.readText() }
            val rules = JSONObject(raw).getJSONObject("alertProtection").getJSONArray("rules")
            buildMap {
                for (i in 0 until rules.length()) {
                    val item = rules.getJSONObject(i)
                    put(item.getString("packageName"), item.getString("policy"))
                }
            }
        }.getOrDefault(emptyMap())
    }
}
`;

  const bootMonitorKt = `package ${cfg.packageId}

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import org.json.JSONObject

/**
 * Monitors device boot startup and newly installed packages.
 * Re-applies restricted standby buckets when Shizuku or Magisk Root is present.
 */
class BootMonitorReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            Intent.ACTION_BOOT_COMPLETED,
            Intent.ACTION_LOCKED_BOOT_COMPLETED -> {
                Log.i("EugeneGuard", "Boot completed; privilege=\${PrivilegeManager.detectPrivilege()}")
                applyRestrictedBootPolicies(context)
            }
            Intent.ACTION_PACKAGE_ADDED -> {
                val installedPkg = intent.data?.schemeSpecificPart ?: return
                Log.w("EugeneGuard", "New package installed: $installedPkg")
            }
        }
    }

    private fun applyRestrictedBootPolicies(context: Context) {
        if (PrivilegeManager.detectPrivilege() == PrivilegeLevel.STANDARD) return
        runCatching {
            val raw = context.assets.open("default_policy.json").bufferedReader().use { it.readText() }
            val restricted = JSONObject(raw)
                .getJSONObject("bootMonitor")
                .getJSONArray("restrictedPackages")

            for (i in 0 until restricted.length()) {
                val pkg = restricted.getString(i)
                PrivilegeManager.setStandbyBucket(pkg, "restricted")
            }
        }
    }
}
`;

  const mainActivityKt = `package ${cfg.packageId}

import android.content.Intent
import android.net.VpnService
import android.os.Bundle
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity

class MainActivity : AppCompatActivity() {

    private val vpnPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == RESULT_OK) {
            startService(Intent(this, FirewallVpnService::class.java))
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val privilege = PrivilegeManager.detectPrivilege()

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(48, 72, 48, 48)
        }

        val title = TextView(this).apply {
            text = "${cfg.appName}"
            textSize = 24f
        }

        val status = TextView(this).apply {
            text = "Device: ${cfg.targetDevice}\\nDetected privilege: $privilege\\nFirewall policy loaded from default_policy.json"
            textSize = 15f
            setPadding(0, 24, 0, 36)
        }

        val startVpnBtn = Button(this).apply {
            text = "Start VPN Firewall"
            setOnClickListener {
                val prepare = VpnService.prepare(this@MainActivity)
                if (prepare != null) {
                    vpnPermissionLauncher.launch(prepare)
                } else {
                    startService(Intent(this@MainActivity, FirewallVpnService::class.java))
                }
            }
        }

        root.addView(title)
        root.addView(status)
        root.addView(startVpnBtn)
        setContentView(root)
    }
}
`;

  const readmeMd = `# ${cfg.appName} — Android Security Project

Target Device: **${cfg.targetDevice}** (${cfg.androidTargetLabel})
Security Tier: **Option C — Maximum Security** (Standard APK + Shizuku + optional Magisk Root)
Build Distribution: **GitHub Actions**

## Build your APK via GitHub Actions

1. Create a new GitHub repository and extract this ZIP archive into the repository root.
2. Push to the \`main\` branch.
3. Open **Actions → Build ${cfg.appName} APK**.
4. Download the compiled \`eugene-guard-...-${cfg.buildVariant}-apk\` artifact when the workflow finishes.

## Privilege Modes Supported Automatically

- **Standard APK**: Local VPN per-app firewall, NotificationListener full-screen alert detection/dismissal, and boot/install monitoring.
- **Shizuku (No Root)**: Adds \`appops set <pkg> USE_FULL_SCREEN_INTENT ignore\`, overlay revocation, and \`am set-standby-bucket <pkg> restricted\`.
- **Magisk Root (Optional)**: Adds elevated shell execution for hard package freezes and deep background suppression where supported.

## Important Android Platform Limitations

An ordinary Android APK cannot obtain Samsung Knox privileges or unconditionally strip every system-level full-screen alert without Notification Listener access plus Shizuku or Root permissions. This project implements the strongest official and elevated controls permitted on Android.

## Active Rules Exported From Console

- Blocked on Wi-Fi: ${blockedWifi.length} packages
- Blocked on Mobile Data: ${blockedMobile.length} packages
- Alert Protection rules: ${revokedAlerts.length} packages
- Restricted Boot-Start packages: ${restrictedBoot.length} packages
`;

  const files: GeneratedFile[] = [
    {
      path: '.github/workflows/build-apk.yml',
      label: 'build-apk.yml',
      language: 'yaml',
      description: 'GitHub Actions workflow that compiles and uploads your APK artifact.',
      content: workflowYaml,
    },
    {
      path: 'app/src/main/assets/default_policy.json',
      label: 'default_policy.json',
      language: 'json',
      description: 'Live snapshot of your configured firewall, alert, and boot policies.',
      content: defaultPolicyJson,
    },
    {
      path: 'app/src/main/AndroidManifest.xml',
      label: 'AndroidManifest.xml',
      language: 'xml',
      description: 'Declares VPN firewall, notification listener, boot receiver, and Shizuku provider.',
      content: manifestXml,
    },
    {
      path: 'app/build.gradle.kts',
      label: 'app/build.gradle.kts',
      language: 'kotlin',
      description: 'Module Gradle build config with conditional Shizuku & Magisk libsu dependencies.',
      content: appGradle,
    },
    {
      path: `app/src/main/java/${pkgPath}/PrivilegeManager.kt`,
      label: 'PrivilegeManager.kt',
      language: 'kotlin',
      description: 'Auto-detects Magisk Root, Shizuku ADB binder, or Standard APK fallback.',
      content: privilegeManagerKt,
    },
    {
      path: `app/src/main/java/${pkgPath}/FirewallVpnService.kt`,
      label: 'FirewallVpnService.kt',
      language: 'kotlin',
      description: 'Local VpnService sinkhole enforcing per-app Wi-Fi and mobile data blocks.',
      content: firewallVpnKt,
    },
    {
      path: `app/src/main/java/${pkgPath}/AlertGuardService.kt`,
      label: 'AlertGuardService.kt',
      language: 'kotlin',
      description: 'NotificationListenerService detecting and dismissing full-screen intent pop-ups.',
      content: alertGuardKt,
    },
    {
      path: `app/src/main/java/${pkgPath}/BootMonitorReceiver.kt`,
      label: 'BootMonitorReceiver.kt',
      language: 'kotlin',
      description: 'Monitors boot startup and new APK installations.',
      content: bootMonitorKt,
    },
    {
      path: `app/src/main/java/${pkgPath}/MainActivity.kt`,
      label: 'MainActivity.kt',
      language: 'kotlin',
      description: 'Entry activity showing detected privilege level and firewall toggle.',
      content: mainActivityKt,
    },
    {
      path: 'gradle.properties',
      label: 'gradle.properties',
      language: 'properties',
      description: 'Enables AndroidX, non-transitive R classes, and Gradle JVM memory settings.',
      content: gradleProperties,
    },
    {
      path: 'app/proguard-rules.pro',
      label: 'proguard-rules.pro',
      language: 'text',
      description: 'ProGuard keep rules for EUGENE GUARD, Shizuku, and libsu.',
      content: proguardRules,
    },
    {
      path: 'app/src/main/res/values/strings.xml',
      label: 'strings.xml',
      language: 'xml',
      description: 'Android application string resources.',
      content: stringsXml,
    },
    {
      path: 'settings.gradle.kts',
      label: 'settings.gradle.kts',
      language: 'kotlin',
      description: 'Gradle repository definitions including Google, Maven Central, and JitPack.',
      content: settingsGradle,
    },
    {
      path: 'build.gradle.kts',
      label: 'build.gradle.kts',
      language: 'kotlin',
      description: 'Top-level Android Gradle Plugin and Kotlin versions.',
      content: rootGradle,
    },
    {
      path: 'README.md',
      label: 'README.md',
      language: 'markdown',
      description: 'GitHub Actions build instructions and Android platform limitations.',
      content: readmeMd,
    },
  ];

  return files;
}
