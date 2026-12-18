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


# Expose only the app-private backup folder through Android's secure content URI mechanism.
application = next((item for item in list(manifest) if item.tag.endswith("application")), None)
if application is None:
    raise SystemExit("Android manifest has no application element")
# Keep the app-private backup files out of Android cloud/device auto-backup.
application.set(f"{{{ANDROID_NS}}}allowBackup", "false")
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

main_activity = JAVA_ROOT / "MainActivity.java"
existing = main_activity.read_text(encoding="utf-8") if main_activity.is_file() else ""
package_match = re.search(r"(?m)^\s*package\s+([A-Za-z0-9_.]+)\s*;", existing)
package_name = package_match.group(1) if package_match else APP_ID

activity_source = f'''package {package_name};

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {{
    @Override
    public void onCreate(Bundle savedInstanceState) {{
        super.onCreate(savedInstanceState);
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
        webView.addJavascriptInterface(new KhatmaHapticsBridge(this), "KhatmaHaptics");
        webView.addJavascriptInterface(new KhatmaBackupBridge(this), "KhatmaBackup");
        // addJavascriptInterface becomes visible to page scripts after a page load.
        webView.post(webView::reload);
    }}
}}
'''
main_activity.write_text(activity_source, encoding="utf-8")

bridge_source = f'''package {package_name};

import android.content.Context;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.webkit.JavascriptInterface;

public final class KhatmaHapticsBridge {{
    private final Context context;

    public KhatmaHapticsBridge(Context context) {{
        this.context = context.getApplicationContext();
    }}

    @JavascriptInterface
    public void pulse(int durationMs) {{
        try {{
            Vibrator vibrator = (Vibrator) context.getSystemService(Context.VIBRATOR_SERVICE);
            if (vibrator == null || !vibrator.hasVibrator()) return;
            long duration = Math.max(10, Math.min(90, durationMs));
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {{
                vibrator.vibrate(VibrationEffect.createOneShot(
                    duration, VibrationEffect.DEFAULT_AMPLITUDE
                ));
            }} else {{
                vibrator.vibrate(duration);
            }}
        }} catch (RuntimeException ignored) {{
            // Vibration can be unavailable or disabled by the device's system settings.
        }}
    }}
}}
'''
(JAVA_ROOT / "KhatmaHapticsBridge.java").write_text(bridge_source, encoding="utf-8")

backup_bridge_source = r'''package PACKAGE_NAME;

import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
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

    public KhatmaBackupBridge(MainActivity activity) {
        this.activity = activity;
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
        File temporary = null;
        try {
            if (!validName(fileName) || base64Data == null) return "ERROR";
            byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
            if (bytes.length < 32 || bytes.length > MAX_BYTES) return "ERROR";
            File target = backupFile(fileName);
            temporary = new File(target.getParentFile(), fileName + ".tmp");
            try (FileOutputStream output = new FileOutputStream(temporary, false)) {
                output.write(bytes);
                output.flush();
                output.getFD().sync();
            }
            if (target.exists() && !target.delete()) throw new IOException("Cannot replace backup");
            if (!temporary.renameTo(target)) throw new IOException("Cannot finalize backup");
            pruneOldBackups();
            return "OK";
        } catch (Exception error) {
            if (temporary != null && temporary.exists()) temporary.delete();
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
    public String listBackupFiles() {
        try {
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
            File file = backupFile(fileName);
            if (!file.isFile() || file.length() < 32 || file.length() > MAX_BYTES) return "";
            byte[] bytes = new byte[(int) file.length()];
            try (FileInputStream input = new FileInputStream(file)) {
                int offset = 0;
                while (offset < bytes.length) {
                    int count = input.read(bytes, offset, bytes.length - offset);
                    if (count < 0) throw new IOException("Unexpected end of backup");
                    offset += count;
                }
            }
            return Base64.encodeToString(bytes, Base64.NO_WRAP);
        } catch (Exception error) {
            return "";
        }
    }

    @JavascriptInterface
    public String shareBackupFile(String fileName) {
        try {
            File file = backupFile(fileName);
            if (!file.isFile() || file.length() < 32 || file.length() > MAX_BYTES) return "ERROR";
            Uri uri = FileProvider.getUriForFile(activity, "APP_ID.fileprovider", file);
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("application/octet-stream");
            send.putExtra(Intent.EXTRA_STREAM, uri);
            send.putExtra(Intent.EXTRA_SUBJECT, "نسخة احتياطية مشفّرة للختمة القرآنية الفردية");
            send.putExtra(Intent.EXTRA_TEXT, "ملف نسخة احتياطية مشفّر. يلزم إدخال كلمة المرور داخل التطبيق لاستعادته.");
            send.setClipData(ClipData.newUri(activity.getContentResolver(), "نسخة الختمة الاحتياطية", uri));
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            activity.runOnUiThread(() -> {
                try {
                    Intent chooser = Intent.createChooser(send, "مشاركة النسخة الاحتياطية");
                    chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    activity.startActivity(chooser);
                } catch (RuntimeException ignored) {
                    // The app remains usable if the device has no compatible sharing target.
                }
            });
            return "OK";
        } catch (Exception error) {
            return "ERROR";
        }
    }
}
'''
backup_bridge_source = backup_bridge_source.replace("PACKAGE_NAME", package_name).replace("APP_ID", APP_ID)
(JAVA_ROOT / "KhatmaBackupBridge.java").write_text(backup_bridge_source, encoding="utf-8")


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
if "SOFT_INPUT_ADJUST_NOTHING" not in main_activity.read_text(encoding="utf-8"):
    raise SystemExit("MainActivity does not preserve the display viewport while the keyboard is open")
checked_launcher = next(
    activity for activity in check_root.iter()
    if activity.tag.endswith("activity") and activity.attrib.get(f"{{{ANDROID_NS}}}windowSoftInputMode") == "adjustNothing"
)
if checked_launcher is None:
    raise SystemExit("Android launcher activity does not use adjustNothing")
if not (JAVA_ROOT / "KhatmaHapticsBridge.java").is_file():
    raise SystemExit("Khatma haptics bridge class was not generated")

backup_bridge = JAVA_ROOT / "KhatmaBackupBridge.java"
if not backup_bridge.is_file() or "FileProvider.getUriForFile" not in backup_bridge.read_text(encoding="utf-8"):
    raise SystemExit("Khatma encrypted backup/share bridge was not generated")
if not paths_xml.is_file() or "private_backups" not in paths_xml.read_text(encoding="utf-8"):
    raise SystemExit("Secure FileProvider backup paths were not generated")
if not any(item.tag.endswith("provider") and item.attrib.get(f"{{{ANDROID_NS}}}authorities") == provider_authority for item in list(check_root.find("application"))):
    raise SystemExit("Secure backup FileProvider was not registered in the manifest")
print("Configured the native Android haptics bridge, VIBRATE permission, and transparent edge-to-edge system bars.")
