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
print("Configured the native Android haptics bridge, VIBRATE permission, and transparent edge-to-edge system bars.")
