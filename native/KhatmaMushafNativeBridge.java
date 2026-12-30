package PACKAGE_NAME;

import android.webkit.JavascriptInterface;
import android.webkit.WebView;

public final class KhatmaMushafNativeBridge {
    private final MainActivity activity;
    private final WebView webView;

    public KhatmaMushafNativeBridge(MainActivity activity, WebView webView) {
        this.activity = activity;
        this.webView = webView;
    }

    @JavascriptInterface
    public void open(
        int page,
        boolean done,
        String bookmarksJson,
        String studentId,
        String highlightColor,
        String marksJson,
        String accentColor,
        boolean nightMode,
        boolean startWithPen
    ) {
        activity.runOnUiThread(() ->
            KhatmaMushafComposeOverlay.show(
                activity, webView, page, done, bookmarksJson, studentId,
                highlightColor, marksJson, accentColor, nightMode, startWithPen
            )
        );
    }

    @JavascriptInterface
    public void setAccentColor(String accentColor) {
        KhatmaMushafComposeOverlay.updateAccentColor(accentColor);
    }

    @JavascriptInterface
    public void setDone(boolean done) {
        KhatmaMushafComposeOverlay.updateDone(done);
    }

    @JavascriptInterface
    public void setBookmarks(String bookmarksJson) {
        KhatmaMushafComposeOverlay.updateBookmarks(bookmarksJson);
    }

    @JavascriptInterface
    public void goToPage(int page, boolean done) {
        KhatmaMushafComposeOverlay.goToPage(page, done);
    }

    @JavascriptInterface
    public void close() {
        KhatmaMushafComposeOverlay.closeFromWeb();
    }
}
