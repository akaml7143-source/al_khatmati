from pathlib import Path
import json
import re
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
CONFIG = json.loads((ROOT / "capacitor.config.json").read_text(encoding="utf-8"))
APP_ID = CONFIG.get("appId", "").strip()
if not APP_ID or not re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)+", APP_ID):
    raise SystemExit("capacitor.config.json contains an invalid appId")

ANDROID = ROOT / "android" / "app" / "src" / "main"
MANIFEST = ANDROID / "AndroidManifest.xml"
JAVA_ROOT = ANDROID / "java" / Path(*APP_ID.split("."))
if not MANIFEST.is_file():
    raise SystemExit("AndroidManifest.xml was not generated")
if not JAVA_ROOT.is_dir():
    raise SystemExit(f"Android Java package folder is missing: {JAVA_ROOT}")

ET.register_namespace("android", "http://schemas.android.com/apk/res/android")
ANDROID_NS = "http://schemas.android.com/apk/res/android"
tree = ET.parse(MANIFEST)
manifest = tree.getroot()
permission_name = "android.permission.VIBRATE"
notification_permission_name = "android.permission.POST_NOTIFICATIONS"
boot_permission_name = "android.permission.RECEIVE_BOOT_COMPLETED"
has_permission = any(
    element.tag.endswith("uses-permission")
    and element.attrib.get(f"{{{ANDROID_NS}}}name") == permission_name
    for element in list(manifest)
)
if not has_permission:
    permission = ET.Element("uses-permission")
    permission.set(f"{{{ANDROID_NS}}}name", permission_name)
    application = next((item for item in list(manifest) if item.tag.endswith("application")), None)
    if application is None:
        raise SystemExit("Android manifest has no application element")
    manifest.insert(list(manifest).index(application), permission)

if not any(
    element.tag.endswith("uses-permission")
    and element.attrib.get(f"{{{ANDROID_NS}}}name") == notification_permission_name
    for element in list(manifest)
):
    notification_permission = ET.Element("uses-permission")
    notification_permission.set(f"{{{ANDROID_NS}}}name", notification_permission_name)
    application_for_permission = next((item for item in list(manifest) if item.tag.endswith("application")), None)
    if application_for_permission is None:
        raise SystemExit("Android manifest has no application element")
    manifest.insert(list(manifest).index(application_for_permission), notification_permission)

if not any(
    element.tag.endswith("uses-permission")
    and element.attrib.get(f"{{{ANDROID_NS}}}name") == boot_permission_name
    for element in list(manifest)
):
    boot_permission = ET.Element("uses-permission")
    boot_permission.set(f"{{{ANDROID_NS}}}name", boot_permission_name)
    application_for_boot = next((item for item in list(manifest) if item.tag.endswith("application")), None)
    if application_for_boot is None:
        raise SystemExit("Android manifest has no application element")
    manifest.insert(list(manifest).index(application_for_boot), boot_permission)
# Keep the activity's WebView viewport fixed instead of resizing or panning when the keyboard appears.
launcher_activity = None
for activity in manifest.iter():
    if not activity.tag.endswith("activity"):
        continue
    has_launcher = False
    for intent_filter in activity:
        if not intent_filter.tag.endswith("intent-filter"):
            continue
        actions = {
            item.attrib.get(f"{{{ANDROID_NS}}}name")
            for item in intent_filter
            if item.tag.endswith("action")
        }
        categories = {
            item.attrib.get(f"{{{ANDROID_NS}}}name")
            for item in intent_filter
            if item.tag.endswith("category")
        }
        if "android.intent.action.MAIN" in actions and "android.intent.category.LAUNCHER" in categories:
            has_launcher = True
            break
    if has_launcher:
        launcher_activity = activity
        break
if launcher_activity is None:
    raise SystemExit("Android launcher activity was not found")
launcher_activity.set(f"{{{ANDROID_NS}}}windowSoftInputMode", "adjustNothing")
# This app is designed as a full-screen single-pane reader/attendance workspace.
# Prevent Android/Samsung multi-window and pop-up resizing from shrinking the WebView
# to half width, which leaves the rest of the phone as an empty system background.
launcher_activity.set(f"{{{ANDROID_NS}}}resizeableActivity", "false")
launcher_activity.set(f"{{{ANDROID_NS}}}supportsPictureInPicture", "false")


# Expose only the app-private backup folder through Android's secure content URI mechanism.
application = next((item for item in list(manifest) if item.tag.endswith("application")), None)
if application is None:
    raise SystemExit("Android manifest has no application element")
# Keep the app-private backup files out of Android cloud/device auto-backup.
application.set(f"{{{ANDROID_NS}}}allowBackup", "false")
# Apply the non-resizable policy at application level too. Some Android builds
# inherit the root activity's setting across the task stack.
application.set(f"{{{ANDROID_NS}}}resizeableActivity", "false")
# Android 14+ manufacturer compatibility overrides can otherwise force the
# activity to be resizable even when resizeableActivity is false.
resize_override_property = "android.window.PROPERTY_COMPAT_ALLOW_RESIZEABLE_ACTIVITY_OVERRIDES"
existing_resize_property = next(
    (item for item in list(application)
     if item.tag.endswith("property")
     and item.attrib.get(f"{{{ANDROID_NS}}}name") == resize_override_property),
    None
)
if existing_resize_property is None:
    existing_resize_property = ET.SubElement(application, "property")
existing_resize_property.set(f"{{{ANDROID_NS}}}name", resize_override_property)
existing_resize_property.set(f"{{{ANDROID_NS}}}value", "false")
# Keep multi-window disabled, but allow real configuration-size changes.
# This prevents size-compat letterboxing on devices that apply
# FORCE_NON_RESIZE_APP compatibility behavior.
size_changes_metadata = "android.supports_size_changes"
existing_size_metadata = next(
    (item for item in list(application)
     if item.tag.endswith("meta-data")
     and item.attrib.get(f"{{{ANDROID_NS}}}name") == size_changes_metadata),
    None
)
if existing_size_metadata is None:
    existing_size_metadata = ET.SubElement(application, "meta-data")
existing_size_metadata.set(f"{{{ANDROID_NS}}}name", size_changes_metadata)
existing_size_metadata.set(f"{{{ANDROID_NS}}}value", "true")
provider_authority = f"{APP_ID}.fileprovider"
provider = next(
    (item for item in list(application)
     if item.tag.endswith("provider")
     and item.attrib.get(f"{{{ANDROID_NS}}}authorities") == provider_authority),
    None
)
if provider is None:
    provider = ET.SubElement(application, "provider")
provider.set(f"{{{ANDROID_NS}}}name", "androidx.core.content.FileProvider")
provider.set(f"{{{ANDROID_NS}}}authorities", provider_authority)
provider.set(f"{{{ANDROID_NS}}}exported", "false")
provider.set(f"{{{ANDROID_NS}}}grantUriPermissions", "true")
for child in list(provider):
    if child.tag.endswith("meta-data") and child.attrib.get(f"{{{ANDROID_NS}}}name") == "android.support.FILE_PROVIDER_PATHS":
        provider.remove(child)
metadata = ET.SubElement(provider, "meta-data")
metadata.set(f"{{{ANDROID_NS}}}name", "android.support.FILE_PROVIDER_PATHS")
metadata.set(f"{{{ANDROID_NS}}}resource", "@xml/khatma_backup_paths")

receiver_name = f"{APP_ID}.KhatmaBackupActionReceiver"
receiver = next(
    (item for item in list(application)
     if item.tag.endswith("receiver")
     and item.attrib.get(f"{{{ANDROID_NS}}}name") == receiver_name),
    None
)
if receiver is None:
    receiver = ET.SubElement(application, "receiver")
receiver.set(f"{{{ANDROID_NS}}}name", receiver_name)
receiver.set(f"{{{ANDROID_NS}}}enabled", "true")
receiver.set(f"{{{ANDROID_NS}}}exported", "false")

schedule_receiver_name = f"{APP_ID}.KhatmaBackupScheduleReceiver"
schedule_receiver = next(
    (item for item in list(application)
     if item.tag.endswith("receiver")
     and item.attrib.get(f"{{{ANDROID_NS}}}name") == schedule_receiver_name),
    None
)
if schedule_receiver is None:
    schedule_receiver = ET.SubElement(application, "receiver")
schedule_receiver.set(f"{{{ANDROID_NS}}}name", schedule_receiver_name)
schedule_receiver.set(f"{{{ANDROID_NS}}}enabled", "true")
schedule_receiver.set(f"{{{ANDROID_NS}}}exported", "false")
for child in list(schedule_receiver):
    if child.tag.endswith("intent-filter"):
        schedule_receiver.remove(child)
schedule_filter = ET.SubElement(schedule_receiver, "intent-filter")
for action_name in (
    "android.intent.action.TIME_SET",
    "android.intent.action.TIMEZONE_CHANGED",
    "android.intent.action.BOOT_COMPLETED",
    "android.intent.action.MY_PACKAGE_REPLACED",
):
    action = ET.SubElement(schedule_filter, "action")
    action.set(f"{{{ANDROID_NS}}}name", action_name)

resources = ANDROID / "res" / "xml"
resources.mkdir(parents=True, exist_ok=True)
paths_xml = resources / "khatma_backup_paths.xml"
paths_xml.write_text(
    '<?xml version="1.0" encoding="utf-8"?>\n'
    '<paths xmlns:android="http://schemas.android.com/apk/res/android">'
    '<files-path name="private_backups" path="backups/"/>'
    '</paths>\n',
    encoding="utf-8"
)

tree.write(MANIFEST, encoding="utf-8", xml_declaration=True)

# WorkManager runs the weekly encrypted snapshot even when the app UI is closed.
gradle_app = ROOT / "android" / "app" / "build.gradle"
if not gradle_app.is_file():
    raise SystemExit("Android app Gradle file was not generated")
gradle_text = gradle_app.read_text(encoding="utf-8")
if "androidx.work:work-runtime" not in gradle_text:
    if not re.search(r"(?m)^dependencies\s*\{", gradle_text):
        raise SystemExit("Android dependencies block was not found")
    gradle_text = re.sub(
        r"(?m)^dependencies\s*\{",
        'dependencies {\n    implementation "androidx.work:work-runtime:2.9.1"',
        gradle_text,
        count=1
    )
    gradle_app.write_text(gradle_text, encoding="utf-8")

main_activity = JAVA_ROOT / "MainActivity.java"
existing = main_activity.read_text(encoding="utf-8") if main_activity.is_file() else ""
package_match = re.search(r"(?m)^\s*package\s+([A-Za-z0-9_.]+)\s*;", existing)
package_name = package_match.group(1) if package_match else APP_ID

activity_source = f'''package {package_name};

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.OutcomeReceiver;
import android.util.Log;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {{
    private boolean fullscreenRequestPending = false;
    private boolean activityTopResumed = false;
    private int fullscreenRequestAttempts = 0;

    @Override
    public void onTopResumedActivityChanged(boolean isTopResumedActivity) {{
        super.onTopResumedActivityChanged(isTopResumedActivity);
        activityTopResumed = isTopResumedActivity;
        if (isTopResumedActivity) requestFullScreenIfPossible("top-resumed");
    }}

    private void requestFullScreenIfPossible(String source) {{
        if (Build.VERSION.SDK_INT < 34
            || !activityTopResumed
            || !isInMultiWindowMode()
            || fullscreenRequestPending
            || fullscreenRequestAttempts >= 3) {{
            return;
        }}
        fullscreenRequestPending = true;
        fullscreenRequestAttempts++;
        Log.i("KhatmaWindowMode", "Requesting full-screen; source=" + source + "; attempt=" + fullscreenRequestAttempts);
        requestFullscreenMode(Activity.FULLSCREEN_MODE_REQUEST_ENTER, new OutcomeReceiver<Void, Throwable>() {{
            @Override
            public void onResult(Void result) {{
                fullscreenRequestPending = false;
                Log.i("KhatmaWindowMode", "Android approved the full-screen request.");
            }}
            @Override
            public void onError(Throwable error) {{
                fullscreenRequestPending = false;
                Log.w("KhatmaWindowMode", "Android rejected the full-screen request: " + error.getMessage(), error);
            }}
        }});
    }}

    // Called from the actual Backup-menu tap in the WebView.
    private final class KhatmaWindowModeBridge {{
        @JavascriptInterface
        public void requestFullscreenFromUserGesture() {{
            runOnUiThread(() -> requestFullScreenIfPossible("backup-page-user-tap"));
        }}
    }}

    public void requestWeeklyBackupNotificationPermission() {{
        if (Build.VERSION.SDK_INT >= 33
            && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {{
            requestPermissions(new String[]{{Manifest.permission.POST_NOTIFICATIONS}}, 8217);
        }}
    }}

    public void openAppNotificationSettings() {{
        Intent intent;
        if (Build.VERSION.SDK_INT >= 26) {{
            intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
        }} else {{
            intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:" + getPackageName()));
        }}
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        startActivity(intent);
    }}

    @Override
    public void onCreate(Bundle savedInstanceState) {{
        super.onCreate(savedInstanceState);
        try {{
            KhatmaWeeklyBackupWorker.reschedule(this);
        }} catch (RuntimeException error) {{
            Log.w("KhatmaBackup", "Could not refresh the weekly reminder schedule.", error);
        }}
        Window window = getWindow();
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING);

        // Draw the artwork behind Android status/navigation bars (edge-to-edge).
        window.clearFlags(WindowManager.LayoutParams.FLAG_TRANSLUCENT_STATUS
            | WindowManager.LayoutParams.FLAG_TRANSLUCENT_NAVIGATION);
        window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {{
            window.setStatusBarContrastEnforced(false);
            window.setNavigationBarContrastEnforced(false);
        }}
        View decor = window.getDecorView();
        decor.setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
        );

        WebView webView = getBridge().getWebView();
        webView.setHapticFeedbackEnabled(true);
        webView.addJavascriptInterface(new KhatmaHapticsBridge(this, webView), "KhatmaHaptics");
        webView.addJavascriptInterface(new KhatmaBackupBridge(this, webView), "KhatmaBackup");
        webView.addJavascriptInterface(new KhatmaWindowModeBridge(), "KhatmaWindowMode");
        // addJavascriptInterface becomes visible to page scripts after a page load.
        webView.post(webView::reload);
    }}
}}
'''
main_activity.write_text(activity_source, encoding="utf-8")

bridge_source = f'''package {package_name};

import android.app.Activity;
import android.os.Build;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.webkit.JavascriptInterface;

public final class KhatmaHapticsBridge {{
    private final Activity activity;
    private final View targetView;

    public KhatmaHapticsBridge(Activity activity, View targetView) {{
        this.activity = activity;
        this.targetView = targetView;
        this.targetView.setHapticFeedbackEnabled(true);
    }}

    @JavascriptInterface
    public void pulse(int durationMs) {{
        final int duration = Math.max(10, Math.min(90, durationMs));
        if (Looper.myLooper() == Looper.getMainLooper()) {{
            pulseOnUiThread(duration);
        }} else {{
            activity.runOnUiThread(() -> pulseOnUiThread(duration));
        }}
    }}

    private void pulseOnUiThread(int durationMs) {{
        if (activity.isFinishing() || activity.isDestroyed()) return;
        try {{
            int feedbackConstant = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1
                ? HapticFeedbackConstants.KEYBOARD_TAP
                : HapticFeedbackConstants.VIRTUAL_KEY;
            if (targetView.performHapticFeedback(
                feedbackConstant, HapticFeedbackConstants.FLAG_IGNORE_VIEW_SETTING
            )) return;
        }} catch (RuntimeException ignored) {{
            // Fall back to the device vibrator if view feedback is unavailable.
        }}

        try {{
            Vibrator vibrator = (Vibrator) activity.getSystemService(Activity.VIBRATOR_SERVICE);
            if (vibrator == null || !vibrator.hasVibrator()) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {{
                vibrator.vibrate(VibrationEffect.createOneShot(
                    durationMs, VibrationEffect.DEFAULT_AMPLITUDE
                ));
            }} else {{
                vibrator.vibrate(durationMs);
            }}
        }} catch (RuntimeException ignored) {{
            // Vibration is device-dependent and may be disabled by system settings.
        }}
    }}
}}
'''
(JAVA_ROOT / "KhatmaHapticsBridge.java").write_text(bridge_source, encoding="utf-8")

backup_bridge_source = r'''package PACKAGE_NAME;

import android.content.ClipData;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Intent;
import android.content.ActivityNotFoundException;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.AtomicFile;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.Arrays;
import java.util.Comparator;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONObject;

public final class KhatmaBackupBridge {
    private static final Pattern FILE_PATTERN = Pattern.compile("khatmati_backup_[A-Za-z0-9_-]{1,80}\\.khatmati");
    private static final int MAX_BACKUPS = 10;
    private static final int MAX_BYTES = 25 * 1024 * 1024;
    private final MainActivity activity;
    private final WebView webView;

    public KhatmaBackupBridge(MainActivity activity, WebView webView) {
        this.activity = activity;
        this.webView = webView;
    }

    private void deliverShareResult(String result) {
        if (webView == null) return;
        String script = "if (typeof window.__khatmaBackupShareResult === 'function') {"
            + "window.__khatmaBackupShareResult('" + result + "');}";
        webView.post(() -> {
            try {
                if (!activity.isFinishing() && !activity.isDestroyed()) {
                    webView.evaluateJavascript(script, null);
                }
            } catch (RuntimeException ignored) {
                // The chooser result is best-effort if the WebView is already closing.
            }
        });
    }

    private File backupDirectory() throws IOException {
        File directory = new File(activity.getFilesDir(), "backups");
        if (!directory.exists() && !directory.mkdirs()) throw new IOException("Cannot create backup folder");
        if (!directory.isDirectory()) throw new IOException("Backup path is not a directory");
        return directory;
    }

    private boolean validName(String name) {
        return name != null && FILE_PATTERN.matcher(name).matches();
    }

    private File backupFile(String name) throws IOException {
        if (!validName(name)) throw new IOException("Invalid backup file name");
        return new File(backupDirectory(), name);
    }

    @JavascriptInterface
    public String saveBackupFile(String fileName, String base64Data) {
        AtomicFile atomic = null;
        FileOutputStream output = null;
        try {
            if (!validName(fileName) || base64Data == null) return "ERROR";
            byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
            if (bytes.length < 32 || bytes.length > MAX_BYTES) return "ERROR";
            recoverInterruptedBackupFiles();
            File target = backupFile(fileName);
            atomic = new AtomicFile(target);
            output = atomic.startWrite();
            output.write(bytes);
            output.flush();
            output.getFD().sync();
            atomic.finishWrite(output);
            output = null;
            // A cleanup failure must not report a failed backup after the new file is safely committed.
            try { pruneOldBackups(); } catch (IOException ignored) { }
            return "OK";
        } catch (Exception error) {
            if (atomic != null && output != null) {
                try { atomic.failWrite(output); } catch (RuntimeException ignored) { }
            }
            return "ERROR";
        }
    }

    private void pruneOldBackups() throws IOException {
        File[] files = backupDirectory().listFiles((directory, name) -> validName(name));
        if (files == null || files.length <= MAX_BACKUPS) return;
        Arrays.sort(files, Comparator.comparingLong(File::lastModified).reversed());
        for (int index = MAX_BACKUPS; index < files.length; index++) {
            if (files[index].exists()) files[index].delete();
        }
    }

    @JavascriptInterface
    public String deleteBackupFile(String fileName) {
        try {
            File file = backupFile(fileName);
            if (!file.isFile()) return "NOT_FOUND";
            return file.delete() ? "OK" : "ERROR";
        } catch (Exception error) {
            return "ERROR";
        }
    }

    private void recoverInterruptedBackupFiles() throws IOException {
        File directory = backupDirectory();
        File[] interrupted = directory.listFiles((folder, name) ->
            name.endsWith(".bak") && validName(name.substring(0, name.length() - 4)));
        if (interrupted != null) {
            for (File backup : interrupted) {
                String targetName = backup.getName().substring(0, backup.getName().length() - 4);
                File target = new File(directory, targetName);
                try (FileInputStream recovered = new AtomicFile(target).openRead()) {
                    // AtomicFile restores the last complete version before exposing the stream.
                }
            }
        }
        File[] oldTemporaryFiles = directory.listFiles((folder, name) ->
            name.endsWith(".tmp") && validName(name.substring(0, name.length() - 4)));
        if (oldTemporaryFiles != null) {
            for (File temporary : oldTemporaryFiles) {
                // A .tmp file is never a committed backup; remove interrupted temporary files.
                if (temporary.isFile()) temporary.delete();
            }
        }
    }

    @JavascriptInterface
    public String listBackupFiles() {
        try {
            recoverInterruptedBackupFiles();
            File[] files = backupDirectory().listFiles((directory, name) -> validName(name));
            JSONArray result = new JSONArray();
            if (files == null) return result.toString();
            Arrays.sort(files, Comparator.comparingLong(File::lastModified).reversed());
            for (File file : files) {
                JSONObject item = new JSONObject();
                item.put("name", file.getName());
                item.put("size", file.length());
                item.put("modifiedAt", file.lastModified());
                result.put(item);
            }
            return result.toString();
        } catch (Exception error) {
            return "[]";
        }
    }

    @JavascriptInterface
    public String readBackupFile(String fileName) {
        try {
            recoverInterruptedBackupFiles();
            File file = backupFile(fileName);
            try (FileInputStream input = new AtomicFile(file).openRead()) {
                long length = file.length();
                if (length < 32 || length > MAX_BYTES) return "";
                byte[] bytes = new byte[(int) length];
                int offset = 0;
                while (offset < bytes.length) {
                    int count = input.read(bytes, offset, bytes.length - offset);
                    if (count < 0) throw new IOException("Unexpected end of backup");
                    offset += count;
                }
                return Base64.encodeToString(bytes, Base64.NO_WRAP);
            }
        } catch (Exception error) {
            return "";
        }
    }

    @JavascriptInterface
    public String downloadBackupFile(String fileName) {
        Uri pendingUri = null;
        try {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return "UNSUPPORTED";
            File file = backupFile(fileName);
            if (!file.isFile() || file.length() < 32 || file.length() > MAX_BYTES) return "ERROR";

            String relativePath = Environment.DIRECTORY_DOWNLOADS + "/Al-Khatmati/";
            String finalName = "Al-Khatmati-Backup.khatmati";
            Uri collection = MediaStore.Downloads.EXTERNAL_CONTENT_URI;
            ContentValues createValues = new ContentValues();
            createValues.put(MediaStore.MediaColumns.DISPLAY_NAME, finalName + ".pending");
            createValues.put(MediaStore.MediaColumns.MIME_TYPE, "application/octet-stream");
            createValues.put(MediaStore.MediaColumns.RELATIVE_PATH, relativePath);
            createValues.put(MediaStore.MediaColumns.IS_PENDING, 1);
            pendingUri = activity.getContentResolver().insert(collection, createValues);
            if (pendingUri == null) throw new IOException("Cannot create Downloads item");

            try (FileInputStream input = new FileInputStream(file);
                 OutputStream output = activity.getContentResolver().openOutputStream(pendingUri, "w")) {
                if (output == null) throw new IOException("Cannot open Downloads output");
                byte[] buffer = new byte[8192];
                int count;
                while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
                output.flush();
            }

            ContentValues publishValues = new ContentValues();
            publishValues.put(MediaStore.MediaColumns.DISPLAY_NAME, finalName);
            publishValues.put(MediaStore.MediaColumns.IS_PENDING, 0);
            if (activity.getContentResolver().update(pendingUri, publishValues, null, null) <= 0) {
                throw new IOException("Cannot publish downloaded backup");
            }

            long ownId = ContentUris.parseId(pendingUri);
            String selection = MediaStore.MediaColumns.DISPLAY_NAME + "=? AND "
                + MediaStore.MediaColumns.RELATIVE_PATH + "=?";
            String[] selectionArgs = new String[]{finalName, relativePath};
            try (Cursor cursor = activity.getContentResolver().query(
                collection, new String[]{MediaStore.MediaColumns._ID}, selection, selectionArgs, null
            )) {
                if (cursor == null) throw new IOException("Cannot verify downloaded backup");
                while (cursor.moveToNext()) {
                    long id = cursor.getLong(0);
                    if (id != ownId) {
                        Uri oldUri = ContentUris.withAppendedId(collection, id);
                        if (activity.getContentResolver().delete(oldUri, null, null) <= 0) {
                            throw new IOException("Cannot replace previous downloaded backup");
                        }
                    }
                }
            }
            return "OK";
        } catch (Exception error) {
            if (pendingUri != null) {
                try { activity.getContentResolver().delete(pendingUri, null, null); }
                catch (Exception ignored) { }
            }
            return "ERROR";
        }
    }

    @JavascriptInterface
    public String shareBackupFile(String fileName) {
        final File file;
        try {
            recoverInterruptedBackupFiles();
            file = backupFile(fileName);
        } catch (Exception error) {
            return "FILE_NOT_FOUND";
        }
        if (!file.isFile() || file.length() < 32 || file.length() > MAX_BYTES) return "FILE_NOT_FOUND";

        final Uri uri;
        try {
            // Resolve the authority from the installed package instead of relying on a duplicated literal.
            uri = FileProvider.getUriForFile(activity, activity.getPackageName() + ".fileprovider", file);
        } catch (IllegalArgumentException error) {
            return "URI_ERROR";
        } catch (RuntimeException error) {
            return "URI_ERROR";
        }

        // Android WebView JavaScript bridges run on a private background thread.
        // Queue the chooser on the Activity UI thread and report its real launch result
        // asynchronously to JavaScript instead of blocking that bridge thread with a latch.
        activity.runOnUiThread(() -> {
            try {
                if (activity.isFinishing() || activity.isDestroyed()) {
                    deliverShareResult("LAUNCH_ERROR");
                    return;
                }
                Intent send = new Intent(Intent.ACTION_SEND);
                send.setType("application/octet-stream");
                send.putExtra(Intent.EXTRA_STREAM, uri);
                send.putExtra(Intent.EXTRA_SUBJECT, "نسخة احتياطية مشفّرة للختمة القرآنية الفردية");
                send.putExtra(Intent.EXTRA_TEXT, "ملف نسخة احتياطية مشفّر. يلزم إدخال كلمة المرور داخل التطبيق لاستعادته.");
                ClipData clipData = ClipData.newUri(activity.getContentResolver(), "نسخة الختمة الاحتياطية", uri);
                send.setClipData(clipData);
                send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

                Intent chooser = Intent.createChooser(send, "مشاركة النسخة الاحتياطية");
                chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                activity.startActivity(chooser);
                deliverShareResult("OK");
            } catch (ActivityNotFoundException error) {
                deliverShareResult("NO_TARGET");
            } catch (SecurityException error) {
                deliverShareResult("PERMISSION_ERROR");
            } catch (RuntimeException error) {
                deliverShareResult("LAUNCH_ERROR");
            }
        });
        return "QUEUED";
    }

    @JavascriptInterface
    public String requestNotificationPermission() {
        if (Build.VERSION.SDK_INT >= 33
            && activity.checkSelfPermission("android.permission.POST_NOTIFICATIONS")
                != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            activity.runOnUiThread(activity::requestWeeklyBackupNotificationPermission);
            return "REQUESTED";
        }
        activity.runOnUiThread(activity::openAppNotificationSettings);
        return "SETTINGS";
    }

    @JavascriptInterface
    public String updateWeeklyBackupSnapshot(String storageJson) {
        try {
            return KhatmaWeeklyBackupWorker.saveSnapshot(activity, storageJson) ? "OK" : "ERROR";
        } catch (Exception error) {
            return "ERROR";
        }
    }

    @JavascriptInterface
    public String configureWeeklyBackup(String saltBase64, String keyBase64) {
        try {
            if (!KhatmaWeeklyBackupWorker.configure(activity, saltBase64, keyBase64)) return "ERROR";
            activity.runOnUiThread(activity::requestWeeklyBackupNotificationPermission);
            return "OK";
        } catch (Exception error) {
            return "ERROR";
        }
    }

    @JavascriptInterface
    public String disableWeeklyBackup() {
        try {
            KhatmaWeeklyBackupWorker.disable(activity);
            return "OK";
        } catch (Exception error) {
            return "ERROR";
        }
    }

    @JavascriptInterface
    public String getWeeklyBackupStatus() {
        return KhatmaWeeklyBackupWorker.status(activity);
    }

    @JavascriptInterface
    public String isWeeklyBackupEnabled() {
        return KhatmaWeeklyBackupWorker.isEnabled(activity) ? "YES" : "NO";
    }

}
'''
backup_bridge_source = backup_bridge_source.replace("PACKAGE_NAME", package_name).replace("APP_ID", APP_ID)
(JAVA_ROOT / "KhatmaBackupBridge.java").write_text(backup_bridge_source, encoding="utf-8")

weekly_worker_source = r'''package PACKAGE_NAME;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.util.AtomicFile;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.work.Data;
import androidx.work.ExistingWorkPolicy;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.text.SimpleDateFormat;
import java.util.Arrays;
import java.util.Calendar;
import java.util.Comparator;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.json.JSONObject;

public final class KhatmaWeeklyBackupWorker extends Worker {
    private static final String PREFS = "khatma_weekly_backup";
    private static final String KEY_ALIAS = "khatma_weekly_backup_master_v1";
    private static final String WORK_NAME = "khatma_weekly_cumulative_backup";
    private static final String SNAPSHOT_FILE = "weekly_backup_snapshot.bin";
    private static final String WRAPPED_KEY_FILE = "weekly_backup_key.bin";
    private static final int MAX_BACKUPS = 10;
    private static final int MAX_BYTES = 25 * 1024 * 1024;
    private static final String CHANNEL_ID = "khatma_weekly_backup";
    private static final Pattern BACKUP_PATTERN = Pattern.compile("khatmati_backup_[A-Za-z0-9_-]{1,80}\\.khatmati");

    public KhatmaWeeklyBackupWorker(Context context, WorkerParameters parameters) {
        super(context, parameters);
    }

    private static File privateFile(Context context, String name) {
        return new File(context.getFilesDir(), name);
    }

    private static SecretKey masterKey() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if (store.containsAlias(KEY_ALIAS)) return (SecretKey) store.getKey(KEY_ALIAS, null);
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(
            KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT
        ).setBlockModes(KeyProperties.BLOCK_MODE_GCM)
         .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
         .setRandomizedEncryptionRequired(true)
         .build());
        return generator.generateKey();
    }

    private static byte[] protect(byte[] clear) throws Exception {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, masterKey());
        byte[] iv = cipher.getIV();
        byte[] encrypted = cipher.doFinal(clear);
        byte[] result = new byte[1 + iv.length + encrypted.length];
        result[0] = (byte) iv.length;
        System.arraycopy(iv, 0, result, 1, iv.length);
        System.arraycopy(encrypted, 0, result, 1 + iv.length, encrypted.length);
        return result;
    }

    private static byte[] unprotect(byte[] protectedBytes) throws Exception {
        if (protectedBytes == null || protectedBytes.length < 30) throw new IllegalStateException("Protected data is missing");
        int ivLength = protectedBytes[0] & 0xff;
        if (ivLength != 12 || protectedBytes.length <= 1 + ivLength + 16) throw new IllegalStateException("Protected data is invalid");
        byte[] iv = Arrays.copyOfRange(protectedBytes, 1, 1 + ivLength);
        byte[] encrypted = Arrays.copyOfRange(protectedBytes, 1 + ivLength, protectedBytes.length);
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, masterKey(), new GCMParameterSpec(128, iv));
        return cipher.doFinal(encrypted);
    }

    private static byte[] read(File file) throws Exception {
        try (FileInputStream input = new AtomicFile(file).openRead()) {
            long length = file.length();
            if (length < 30 || length > MAX_BYTES + 64) throw new IllegalStateException("Protected file unavailable");
            byte[] result = new byte[(int) length];
            int offset = 0;
            while (offset < result.length) {
                int count = input.read(result, offset, result.length - offset);
                if (count < 0) throw new IllegalStateException("Unexpected end of protected file");
                offset += count;
            }
            return result;
        }
    }

    private static void writeAtomic(File target, byte[] bytes) throws Exception {
        AtomicFile atomic = new AtomicFile(target);
        FileOutputStream output = null;
        try {
            output = atomic.startWrite();
            output.write(bytes);
            output.flush();
            output.getFD().sync();
            atomic.finishWrite(output);
        } catch (Exception error) {
            if (output != null) atomic.failWrite(output);
            throw error;
        }
    }

    public static boolean saveSnapshot(Context context, String storageJson) {
        try {
            if (storageJson == null || storageJson.getBytes(StandardCharsets.UTF_8).length > MAX_BYTES) return false;
            JSONObject storage = new JSONObject(storageJson);
            if (!storage.has("khatma_students_cards_v1")) return false;
            writeAtomic(privateFile(context, SNAPSHOT_FILE), protect(storageJson.getBytes(StandardCharsets.UTF_8)));
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                .putLong("snapshot_updated_at", System.currentTimeMillis()).apply();
            return true;
        } catch (Exception error) {
            return false;
        }
    }

    public static boolean configure(Context context, String saltBase64, String keyBase64) {
        try {
            byte[] salt = Base64.decode(saltBase64, Base64.DEFAULT);
            byte[] key = Base64.decode(keyBase64, Base64.DEFAULT);
            if (salt.length != 16 || key.length != 32) return false;
            writeAtomic(privateFile(context, WRAPPED_KEY_FILE), protect(key));
            WorkManager.getInstance(context).cancelUniqueWork(WORK_NAME);
            WorkManager.getInstance(context).cancelAllWorkByTag("khatma_backup_prompt");
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                .putString("salt", Base64.encodeToString(salt, Base64.NO_WRAP))
                .putBoolean("enabled", true)
                .apply();
            schedule(context);
            return true;
        } catch (Exception error) {
            return false;
        }
    }

    public static boolean isEnabled(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("enabled", false);
    }

    public static void reschedule(Context context) {
        if (isEnabled(context)) schedule(context);
    }

    public static String status(Context context) {
        try {
            android.content.SharedPreferences preferences = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            JSONObject result = new JSONObject();
            result.put("enabled", preferences.getBoolean("enabled", false));
            result.put("snapshotUpdatedAt", preferences.getLong("snapshot_updated_at", 0L));
            boolean notificationsAllowed = Build.VERSION.SDK_INT < 33
                || context.checkSelfPermission("android.permission.POST_NOTIFICATIONS") == PackageManager.PERMISSION_GRANTED;
            NotificationManager notificationManager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (notificationManager == null || !notificationManager.areNotificationsEnabled()) notificationsAllowed = false;
            if (Build.VERSION.SDK_INT >= 26 && notificationManager != null) {
                NotificationChannel channel = notificationManager.getNotificationChannel(CHANNEL_ID);
                if (channel != null && channel.getImportance() == NotificationManager.IMPORTANCE_NONE) notificationsAllowed = false;
            }
            result.put("notificationsAllowed", notificationsAllowed);
            return result.toString();
        } catch (Exception error) {
            return "{\"enabled\":false,\"snapshotUpdatedAt\":0,\"notificationsAllowed\":false}";
        }
    }

    public static void disable(Context context) {
        WorkManager.getInstance(context).cancelUniqueWork(WORK_NAME);
        WorkManager.getInstance(context).cancelAllWorkByTag("khatma_backup_prompt");
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply();
        privateFile(context, SNAPSHOT_FILE).delete();
        privateFile(context, WRAPPED_KEY_FILE).delete();
    }

    private static void schedule(Context context) {
        Calendar now = Calendar.getInstance();
        Calendar next = null;
        int[] days = new int[] { Calendar.MONDAY, Calendar.WEDNESDAY, Calendar.SATURDAY };
        for (int offset = 0; offset <= 7 && next == null; offset++) {
            Calendar candidate = (Calendar) now.clone();
            candidate.add(Calendar.DAY_OF_YEAR, offset);
            candidate.set(Calendar.HOUR_OF_DAY, 20);
            candidate.set(Calendar.MINUTE, 0);
            candidate.set(Calendar.SECOND, 0);
            candidate.set(Calendar.MILLISECOND, 0);
            for (int day : days) {
                if (candidate.get(Calendar.DAY_OF_WEEK) == day && candidate.after(now)) {
                    next = candidate;
                    break;
                }
            }
        }
        if (next == null) return;
        long delay = Math.max(1000L, next.getTimeInMillis() - now.getTimeInMillis());
        String name = WORK_NAME + "_" + new java.text.SimpleDateFormat("yyyyMMdd", Locale.US).format(next.getTime());
        Data input = new Data.Builder().putString("mode", "prompt").build();
        OneTimeWorkRequest request = new OneTimeWorkRequest.Builder(KhatmaWeeklyBackupWorker.class)
            .setInputData(input).setInitialDelay(delay, TimeUnit.MILLISECONDS)
            .addTag("khatma_backup_prompt").build();
        WorkManager.getInstance(context).enqueueUniqueWork(name, ExistingWorkPolicy.REPLACE, request);
    }

    private static File backupDirectory(Context context) throws Exception {
        File directory = new File(context.getFilesDir(), "backups");
        if (!directory.exists() && !directory.mkdirs()) throw new IllegalStateException("Cannot create backup folder");
        return directory;
    }

    private static void pruneBackups(Context context) throws Exception {
        File[] files = backupDirectory(context).listFiles((directory, name) -> BACKUP_PATTERN.matcher(name).matches());
        if (files == null || files.length <= MAX_BACKUPS) return;
        Arrays.sort(files, Comparator.comparingLong(File::lastModified).reversed());
        for (int index = MAX_BACKUPS; index < files.length; index++) files[index].delete();
    }

    private static String isoUtcNow() {
        SimpleDateFormat format = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
        format.setTimeZone(TimeZone.getTimeZone("UTC"));
        return format.format(new Date());
    }

    private static PendingIntent promptAction(Context context, String action, int requestCode) {
        Intent intent = new Intent(context, KhatmaBackupActionReceiver.class).setAction(action);
        return PendingIntent.getBroadcast(context, requestCode, intent,
            PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0));
    }

    private static void ensureNotificationChannel(Context context) {
        if (Build.VERSION.SDK_INT >= 33 && context.checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) return;
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "تذكير النسخ الاحتياطي", NotificationManager.IMPORTANCE_HIGH);
            channel.setDescription("تنبيه النسخ الاحتياطي للختمة الفردية.");
            manager.createNotificationChannel(channel);
        }
    }

    private static void showBackupPromptNotification(Context context) {
        if (Build.VERSION.SDK_INT >= 33 && context.checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) return;
        ensureNotificationChannel(context);
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;
        NotificationCompat.Builder notification = new NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(context.getApplicationInfo().icon)
            .setContentTitle("هل تريد نسخة احتياطية؟")
            .setContentText("الختمة الفردية — اضغط «نسخ الآن» لحفظ نسخة مشفّرة.")
            .setStyle(new NotificationCompat.BigTextStyle().bigText("حان موعد النسخ الاحتياطي. يمكن حفظ النسخة على الجهاز دون الحاجة إلى الإنترنت."))
            .addAction(0, "نسخ الآن", promptAction(context, KhatmaBackupActionReceiver.ACTION_ACCEPT, 8272))
            .addAction(0, "لاحقاً", promptAction(context, KhatmaBackupActionReceiver.ACTION_LATER, 8273))
            .setAutoCancel(true).setPriority(NotificationCompat.PRIORITY_HIGH);
        manager.notify(8271, notification.build());
    }

    private static void showCompletedNotification(Context context) {
        if (Build.VERSION.SDK_INT >= 33 && context.checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) return;
        ensureNotificationChannel(context);
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;
        NotificationCompat.Builder notification = new NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(context.getApplicationInfo().icon)
            .setContentTitle("اكتمل النسخ الاحتياطي")
            .setContentText("حُفظت نسخة مشفّرة كاملة على الجهاز. يمكن تنزيلها من صفحة النسخ الاحتياطي.")
            .setAutoCancel(true).setPriority(NotificationCompat.PRIORITY_DEFAULT);
        manager.notify(8274, notification.build());
    }
    @NonNull
    @Override
    public Result doWork() {
        Context context = getApplicationContext();
        try {
            if (!isEnabled(context)) return Result.success();
            if ("prompt".equals(getInputData().getString("mode"))) {
                showBackupPromptNotification(context);
                schedule(context);
                return Result.success();
            }
            byte[] storageBytes = unprotect(read(privateFile(context, SNAPSHOT_FILE)));
            JSONObject storage = new JSONObject(new String(storageBytes, StandardCharsets.UTF_8));
            if (!storage.has("khatma_students_cards_v1")) return Result.retry();
            String salt = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("salt", "");
            if (salt.isEmpty()) return Result.failure();
            byte[] derivedKey = unprotect(read(privateFile(context, WRAPPED_KEY_FILE)));
            if (derivedKey.length != 32) return Result.failure();

            JSONObject payload = new JSONObject();
            payload.put("format", "AL_KHATMATI_BACKUP_DATA");
            payload.put("schemaVersion", 1);
            payload.put("appId", "com.akaml7143.alkhatmati");
            payload.put("createdAt", isoUtcNow());
            payload.put("backupStartDate", "2026-12-15");
            payload.put("backupMode", "FULL_CUMULATIVE_SNAPSHOT");
            payload.put("storage", storage);

            byte[] iv = new byte[12];
            new java.security.SecureRandom().nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(derivedKey, "AES"), new GCMParameterSpec(128, iv));
            byte[] encrypted = cipher.doFinal(payload.toString().getBytes(StandardCharsets.UTF_8));
            JSONObject envelope = new JSONObject();
            envelope.put("format", "AL_KHATMATI_ENCRYPTED_BACKUP");
            envelope.put("version", 1);
            envelope.put("kdf", "PBKDF2-SHA256");
            envelope.put("iterations", 310000);
            envelope.put("cipher", "AES-256-GCM");
            envelope.put("salt", salt);
            envelope.put("iv", Base64.encodeToString(iv, Base64.NO_WRAP));
            envelope.put("ciphertext", Base64.encodeToString(encrypted, Base64.NO_WRAP));
            byte[] fileBytes = envelope.toString().getBytes(StandardCharsets.UTF_8);
            if (fileBytes.length > MAX_BYTES) return Result.failure();

            String stamp = new SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(new Date());
            String name = "khatmati_backup_auto_" + stamp + "_" + UUID.randomUUID().toString().substring(0, 8) + ".khatmati";
            writeAtomic(new File(backupDirectory(context), name), fileBytes);
            pruneBackups(context);
            showCompletedNotification(context);
            return Result.success();
        } catch (Exception error) {
            return Result.retry();
        }
    }
}
'''
weekly_worker_source = weekly_worker_source.replace("PACKAGE_NAME", package_name)
(JAVA_ROOT / "KhatmaWeeklyBackupWorker.java").write_text(weekly_worker_source, encoding="utf-8")

receiver_source = r'''package PACKAGE_NAME;

import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import androidx.work.Data;
import androidx.work.ExistingWorkPolicy;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkManager;

public final class KhatmaBackupActionReceiver extends BroadcastReceiver {
    public static final String ACTION_ACCEPT = "com.akhatmati.backup.ACCEPT";
    public static final String ACTION_LATER = "com.akhatmati.backup.LATER";
    @Override public void onReceive(Context context, Intent intent) {
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager != null) manager.cancel(8271);
        if (intent == null || !ACTION_ACCEPT.equals(intent.getAction())) return;
        Data input = new Data.Builder().putString("mode", "backup").build();
        OneTimeWorkRequest request = new OneTimeWorkRequest.Builder(KhatmaWeeklyBackupWorker.class).setInputData(input).addTag("khatma_backup_accepted").build();
        WorkManager.getInstance(context).enqueueUniqueWork("khatma_backup_accepted_" + System.currentTimeMillis(), ExistingWorkPolicy.REPLACE, request);
    }
}
''' .replace("PACKAGE_NAME", package_name)
(JAVA_ROOT / "KhatmaBackupActionReceiver.java").write_text(receiver_source, encoding="utf-8")


# Read back manifest and generated sources to catch missing native wiring before Gradle.
check_root = ET.parse(MANIFEST).getroot()
if not any(
    element.tag.endswith("uses-permission")
    and element.attrib.get(f"{{{ANDROID_NS}}}name") == permission_name
    for element in list(check_root)
):
    raise SystemExit("Android VIBRATE permission was not added")
if not main_activity.is_file() or "KhatmaHaptics" not in main_activity.read_text(encoding="utf-8"):
    raise SystemExit("MainActivity did not install the haptics bridge")
main_activity_text = main_activity.read_text(encoding="utf-8")
if not all(token in main_activity_text for token in (
    "onTopResumedActivityChanged", "isInMultiWindowMode()",
    "requestFullscreenMode(Activity.FULLSCREEN_MODE_REQUEST_ENTER",
    "Build.VERSION.SDK_INT < 34", "KhatmaWindowMode"
)):
    raise SystemExit("MainActivity does not request Android 14+ full-screen when launched inside multi-window")
if "SOFT_INPUT_ADJUST_NOTHING" not in main_activity.read_text(encoding="utf-8"):
    raise SystemExit("MainActivity does not preserve the display viewport while the keyboard is open")
checked_launcher = next(
    activity for activity in check_root.iter()
    if activity.tag.endswith("activity") and activity.attrib.get(f"{{{ANDROID_NS}}}windowSoftInputMode") == "adjustNothing"
)
if checked_launcher is None:
    raise SystemExit("Android launcher activity does not use adjustNothing")
if checked_launcher.attrib.get(f"{{{ANDROID_NS}}}resizeableActivity") != "false":
    raise SystemExit("Android launcher activity may open in a half-width multi-window; full-screen mode is required")
if checked_launcher.attrib.get(f"{{{ANDROID_NS}}}supportsPictureInPicture") != "false":
    raise SystemExit("Android launcher activity must not enter picture-in-picture mode")
if checked_root_application := check_root.find("application"):
    if checked_root_application.attrib.get(f"{{{ANDROID_NS}}}resizeableActivity") != "false":
        raise SystemExit("Android application-level resizability must be disabled")
    checked_property = next(
        (item for item in list(checked_root_application)
         if item.tag.endswith("property")
         and item.attrib.get(f"{{{ANDROID_NS}}}name") == "android.window.PROPERTY_COMPAT_ALLOW_RESIZEABLE_ACTIVITY_OVERRIDES"),
        None
    )
    if checked_property is None or checked_property.attrib.get(f"{{{ANDROID_NS}}}value") != "false":
        raise SystemExit("Android manufacturer resizability overrides are not disabled")
    checked_metadata = next(
        (item for item in list(checked_root_application)
         if item.tag.endswith("meta-data")
         and item.attrib.get(f"{{{ANDROID_NS}}}name") == "android.supports_size_changes"),
        None
    )
    if checked_metadata is None or checked_metadata.attrib.get(f"{{{ANDROID_NS}}}value") != "true":
        raise SystemExit("Android supports_size_changes must be true to prevent size-compat letterboxing")
else:
    raise SystemExit("Android application manifest node is missing")
if not (JAVA_ROOT / "KhatmaHapticsBridge.java").is_file():
    raise SystemExit("Khatma haptics bridge class was not generated")
if not (JAVA_ROOT / "KhatmaWeeklyBackupWorker.java").is_file():
    raise SystemExit("Khatma weekly backup worker was not generated")
if not (JAVA_ROOT / "KhatmaBackupActionReceiver.java").is_file():
    raise SystemExit("Khatma backup notification receiver was not generated")

schedule_receiver_source = r'''package PACKAGE_NAME;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public final class KhatmaBackupScheduleReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) {
        if (intent == null || !KhatmaWeeklyBackupWorker.isEnabled(context)) return;
        String action = intent.getAction();
        if (Intent.ACTION_TIME_CHANGED.equals(action)
            || Intent.ACTION_TIMEZONE_CHANGED.equals(action)
            || Intent.ACTION_BOOT_COMPLETED.equals(action)
            || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            KhatmaWeeklyBackupWorker.reschedule(context);
        }
    }
}
'''.replace("PACKAGE_NAME", package_name)
(JAVA_ROOT / "KhatmaBackupScheduleReceiver.java").write_text(schedule_receiver_source, encoding="utf-8")
if not (JAVA_ROOT / "KhatmaBackupScheduleReceiver.java").is_file():
    raise SystemExit("Khatma backup schedule receiver was not generated")
if not any(item.tag.endswith("receiver") and item.attrib.get(f"{{{ANDROID_NS}}}name") == receiver_name for item in list(check_root.find("application"))):
    raise SystemExit("Khatma backup notification receiver is not registered")
if not any(item.tag.endswith("receiver") and item.attrib.get(f"{{{ANDROID_NS}}}name") == schedule_receiver_name for item in list(check_root.find("application"))):
    raise SystemExit("Khatma backup schedule receiver is not registered")
if not any(
    element.tag.endswith("uses-permission")
    and element.attrib.get(f"{{{ANDROID_NS}}}name") == boot_permission_name
    for element in list(check_root)
):
    raise SystemExit("Android boot receiver permission was not added")
schedule_receiver_check = (JAVA_ROOT / "KhatmaBackupScheduleReceiver.java").read_text(encoding="utf-8")
if not all(token in schedule_receiver_check for token in ["ACTION_TIME_CHANGED", "ACTION_TIMEZONE_CHANGED", "ACTION_BOOT_COMPLETED", "ACTION_MY_PACKAGE_REPLACED", "reschedule(context)"]):
    raise SystemExit("Weekly reminder rescheduling triggers are incomplete")
worker_check = (JAVA_ROOT / "KhatmaWeeklyBackupWorker.java").read_text(encoding="utf-8")
if "AtomicFile atomic = new AtomicFile(target)" not in worker_check or "public static void reschedule(Context context)" not in worker_check:
    raise SystemExit("Atomic snapshot writes or public reminder rescheduling are missing")
if not all(token in worker_check for token in ["Calendar.MONDAY", "Calendar.WEDNESDAY", "Calendar.SATURDAY", "set(Calendar.HOUR_OF_DAY, 20)", "هل تريد نسخة احتياطية؟", "نسخ الآن"]):
    raise SystemExit("Backup reminder schedule or actions are missing")
if "androidx.work:work-runtime:2.9.1" not in gradle_app.read_text(encoding="utf-8"):
    raise SystemExit("Android WorkManager dependency was not installed")
if not any(
    element.tag.endswith("uses-permission")
    and element.attrib.get(f"{{{ANDROID_NS}}}name") == notification_permission_name
    for element in list(check_root)
):
    raise SystemExit("Android notification permission was not added")

backup_bridge = JAVA_ROOT / "KhatmaBackupBridge.java"
if not backup_bridge.is_file() or "FileProvider.getUriForFile" not in backup_bridge.read_text(encoding="utf-8"):
    raise SystemExit("Khatma encrypted backup/share bridge was not generated")
if not paths_xml.is_file() or "private_backups" not in paths_xml.read_text(encoding="utf-8"):
    raise SystemExit("Secure FileProvider backup paths were not generated")
if not any(item.tag.endswith("provider") and item.attrib.get(f"{{{ANDROID_NS}}}authorities") == provider_authority for item in list(check_root.find("application"))):
    raise SystemExit("Secure backup FileProvider was not registered in the manifest")
print("Configured haptics, secure backup sharing, WorkManager weekly cumulative backups, and Android notifications.")
