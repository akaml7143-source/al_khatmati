package PACKAGE_NAME

import android.app.Activity
import android.graphics.Paint as NativePaint
import android.os.Looper
import android.text.Layout as NativeTextLayout
import android.text.StaticLayout
import android.text.TextDirectionHeuristics
import android.text.TextPaint
import android.view.ViewGroup
import android.webkit.WebView
import android.widget.FrameLayout
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.lightColorScheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.MutableState
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.foundation.clickable
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.ComposeView
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.core.content.res.ResourcesCompat
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.ViewCompositionStrategy
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.sherifshabans.mushaf.Ayah
import io.github.sherifshabans.mushaf.MushafColors
import io.github.sherifshabans.mushaf.MushafPager
import io.github.sherifshabans.mushaf.Quran
import io.github.sherifshabans.mushaf.rememberMushafPagerState
import io.github.sherifshabans.mushaf.toArabicDigits
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

private val MushafAccentState: MutableState<Color> = mutableStateOf(Color(0xFF6B2638))
private val MushafGold: Color get() = MushafAccentState.value
private val MushafPetrol: Color get() = MushafAccentState.value
private fun parseMushafAccentColor(value: String): Color = try { Color(android.graphics.Color.parseColor(value)) } catch (_: Exception) { Color(0xFF6B2638) }
private val MushafInk = Color(0xFF171717)
private val MushafHighlightGreen = Color(0xFF35A853)
private const val MushafHighlightGreenHex = "#35A853"
private val SanaArabicFont = FontFamily(
    Font(R.font.sana_alexandria, weight = FontWeight.Normal),
    Font(R.font.sana_alexandria, weight = FontWeight.Bold)
)

private val quranAyahsCacheMutex = Mutex()
@Volatile
private var quranAyahsByPageCache: Map<Int, List<Ayah>>? = null

private suspend fun loadQuranAyahsByPage(context: android.content.Context): Map<Int, List<Ayah>> {
    quranAyahsByPageCache?.let { return it }
    return withContext(Dispatchers.IO) {
        quranAyahsByPageCache ?: run {
            quranAyahsCacheMutex.lock()
            try {
                quranAyahsByPageCache ?: Quran.load(context.applicationContext)
                    .groupBy { ayah -> ayah.page }
                    .also { ayahsByPage -> quranAyahsByPageCache = ayahsByPage }
            } finally {
                quranAyahsCacheMutex.unlock()
            }
        }
    }
}


private data class MushafMarkPoint(val x: Float, val y: Float)
private data class MushafMarkStroke(
    val tool: String,
    val color: String,
    val width: Float,
    val points: List<MushafMarkPoint>
)
private enum class MushafTool { Highlighter, Eraser }

private fun parseMushafMarks(json: String): Map<Int, List<MushafMarkStroke>> {
    return try {
        val root = JSONObject(json)
        val result = mutableMapOf<Int, List<MushafMarkStroke>>()
        val keys = root.keys()
        while (keys.hasNext()) {
            val page = keys.next().toIntOrNull() ?: continue
            if (page !in 1..Quran.PAGE_COUNT) continue
            val source = root.optJSONArray(page.toString()) ?: continue
            val strokes = mutableListOf<MushafMarkStroke>()
            for (index in 0 until minOf(source.length(), 400)) {
                val item = source.optJSONObject(index) ?: continue
                val tool = item.optString("tool", "highlighter")
                if (tool != "highlighter" && tool != "eraser") continue
                val color = item.optString("color", "#35A853")
                if (!Regex("^#[0-9A-Fa-f]{6}$").matches(color)) continue
                val width = item.optDouble("width", if (tool == "eraser") 34.0 else 23.0)
                    .toFloat().coerceIn(8f, 42f)
                val rawPoints = item.optJSONArray("points") ?: continue
                val points = mutableListOf<MushafMarkPoint>()
                for (pointIndex in 0 until minOf(rawPoints.length(), 3000)) {
                    val pair = rawPoints.optJSONArray(pointIndex) ?: continue
                    val x = pair.optDouble(0, Double.NaN).toFloat()
                    val y = pair.optDouble(1, Double.NaN).toFloat()
                    if (x.isFinite() && y.isFinite()) {
                        points.add(MushafMarkPoint(x.coerceIn(0f, 1f), y.coerceIn(0f, 1f)))
                    }
                }
                if (points.isNotEmpty()) strokes.add(MushafMarkStroke(tool, color, width, points))
            }
            if (strokes.isNotEmpty()) result[page] = strokes
        }
        result
    } catch (_: Exception) {
        emptyMap()
    }
}

private fun serializeMushafMarks(marks: Map<Int, List<MushafMarkStroke>>): String {
    val root = JSONObject()
    marks.forEach { (page, strokes) ->
        val items = JSONArray()
        strokes.forEach { stroke ->
            val points = JSONArray()
            stroke.points.forEach { point ->
                points.put(JSONArray().put(point.x.toDouble()).put(point.y.toDouble()))
            }
            items.put(
                JSONObject()
                    .put("tool", stroke.tool)
                    .put("color", stroke.color)
                    .put("width", stroke.width.toDouble())
                    .put("points", points)
            )
        }
        root.put(page.toString(), items)
    }
    return root.toString()
}

@Composable
private fun MushafPenButton(
    selected: Boolean,
    nightMode: Boolean,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .size(34.dp)
            .clip(RoundedCornerShape(9.dp))
            .background(MushafPetrol)
            .border(1.dp, MushafPetrol, RoundedCornerShape(9.dp))
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = "✏︎",
            color = Color.White,
            fontSize = 21.sp,
            fontWeight = FontWeight.Bold
        )
    }
}

@Composable
private fun MushafMoonButton(
    selected: Boolean,
    nightMode: Boolean,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .size(34.dp)
            .clip(RoundedCornerShape(9.dp))
            .background(MushafPetrol)
            .border(1.dp, MushafPetrol, RoundedCornerShape(9.dp))
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = if (selected) "☀" else "☾",
            color = Color.White,
            fontSize = 22.sp,
            fontWeight = FontWeight.Bold
        )
    }
}

object KhatmaMushafComposeOverlay {
    private var currentView: ComposeView? = null
    private var activeWebView: WebView? = null
    private var activeActivity: Activity? = null
    private var activeStudentId: String? = null
    private val completedState: MutableState<Boolean> = mutableStateOf(false)
    private val requestedPageState: MutableState<Int> = mutableStateOf(1)
    private val bookmarksState: MutableState<Set<Int>> = mutableStateOf(emptySet())

    @JvmStatic
    fun show(
        activity: Activity,
        webView: WebView,
        page: Int,
        done: Boolean,
        bookmarksJson: String,
        studentId: String,
        highlightColor: String,
        marksJson: String,
        accentColor: String,
        nightMode: Boolean,
        startWithPen: Boolean
    ) {
        if (Looper.myLooper() != Looper.getMainLooper()) {
            activity.runOnUiThread { show(activity, webView, page, done, bookmarksJson, studentId, highlightColor, marksJson, accentColor, nightMode, startWithPen) }
            return
        }

        removeCurrentView()
        activeActivity = activity
        activeWebView = webView
        activeStudentId = studentId
        completedState.value = done
        requestedPageState.value = page.coerceIn(1, Quran.PAGE_COUNT)
        bookmarksState.value = parseBookmarks(bookmarksJson)
        MushafAccentState.value = parseMushafAccentColor(accentColor)

        val view = ComposeView(activity)
        view.setViewCompositionStrategy(ViewCompositionStrategy.DisposeOnDetachedFromWindow)
        view.setContent {
            var liveNightMode by remember { mutableStateOf(nightMode) }
            val mushafPalette = if (liveNightMode) MushafColors.Dark else MushafColors.Light
            MaterialTheme(
                colorScheme = if (liveNightMode) {
                    darkColorScheme(
                        primary = MushafPetrol,
                        secondary = Color(0xFFD6B66F),
                        surface = mushafPalette.paper,
                        onSurface = Color(0xFFF1EEE7)
                    )
                } else {
                    lightColorScheme(
                        primary = MushafPetrol,
                        secondary = MushafGold,
                        surface = mushafPalette.paper,
                        onSurface = MushafInk
                    )
                }
            ) {
                NativeMushafScreen(
                    initialPage = page.coerceIn(1, Quran.PAGE_COUNT),
                    requestedPage = requestedPageState.value,
                    isPageCompleted = completedState.value,
                    highlightColor = highlightColor,
                    initialMarksJson = marksJson,
                    nightMode = liveNightMode,
                    startWithPen = startWithPen,
                    onMarksChanged = { json -> sendMarksEvent(studentId, json) },
                    onPenChanged = { enabled -> sendPreferenceEvent("pen", enabled) },
                    onNightModeChanged = { enabled ->
                        liveNightMode = enabled
                        sendPreferenceEvent("night", enabled)
                    },
                    onPageChanged = { pageNumber -> sendEvent("page", pageNumber) },
                    onComplete = { pageNumber ->
                        sendEvent("complete", pageNumber)
                    },
                    onClose = { pageNumber ->
                        sendEvent("close", pageNumber)
                        dismissCurrentViewAfterNavigation()
                    }
                )
            }
        }

        currentView = view
        activity.addContentView(
            view,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        )
        view.isFocusableInTouchMode = true
        view.requestFocus()
    }

    @JvmStatic
    fun updateAccentColor(accentColor: String) {
        val activity = activeActivity ?: return
        val color = parseMushafAccentColor(accentColor)
        activity.runOnUiThread { MushafAccentState.value = color }
    }

    @JvmStatic
    fun updateDone(done: Boolean) {
        val activity = activeActivity ?: return
        activity.runOnUiThread { completedState.value = done }
    }

    @JvmStatic
    fun goToPage(page: Int, done: Boolean) {
        val activity = activeActivity ?: return
        val safePage = page.coerceIn(1, Quran.PAGE_COUNT)
        activity.runOnUiThread {
            completedState.value = done
            requestedPageState.value = safePage
        }
    }

    @JvmStatic
    fun updateBookmarks(bookmarksJson: String) {
        val activity = activeActivity ?: return
        activity.runOnUiThread { bookmarksState.value = parseBookmarks(bookmarksJson) }
    }

    @JvmStatic
    fun closeFromWeb() {
        val activity = activeActivity ?: return
        activity.runOnUiThread { dismissCurrentViewAfterNavigation() }
    }

    private fun parseBookmarks(json: String): Set<Int> {
        return try {
            val array = JSONArray(json)
            buildSet {
                for (index in 0 until array.length()) {
                    val page = array.optInt(index, -1)
                    if (page in 1..Quran.PAGE_COUNT) add(page)
                }
            }
        } catch (_: Exception) {
            emptySet()
        }
    }

    private fun sendEvent(name: String, page: Int) {
        val webView = activeWebView ?: return
        webView.post {
            webView.evaluateJavascript(
                "window.khatmaMushafNativeEvent && window.khatmaMushafNativeEvent('" +
                    name + "'," + page.coerceIn(1, Quran.PAGE_COUNT) + ");",
                null
            )
        }
    }

    private fun sendPreferenceEvent(name: String, enabled: Boolean) {
        val webView = activeWebView ?: return
        val script = "window.khatmaMushafNativeEvent && window.khatmaMushafNativeEvent('preference'," +
            JSONObject.quote(name) + "," + enabled.toString() + ");"
        webView.post { webView.evaluateJavascript(script, null) }
    }

    private fun sendMarksEvent(studentId: String, marksJson: String) {
        if (activeStudentId != studentId) return
        val webView = activeWebView ?: return
        val payload = JSONObject()
            .put("studentId", studentId)
            .put("marks", marksJson)
            .toString()
        val quotedPayload = JSONObject.quote(payload)
        webView.post {
            webView.evaluateJavascript(
                "window.khatmaMushafNativeEvent && window.khatmaMushafNativeEvent('marks', " +
                    quotedPayload + ");",
                null
            )
        }
    }

    private fun dismissCurrentViewAfterNavigation() {
        val old = currentView ?: return
        old.isClickable = false
        old.visibility = android.view.View.INVISIBLE
        old.postOnAnimation {
            if (currentView === old) removeCurrentView()
        }
    }

    private fun removeCurrentView() {
        val old = currentView
        (old?.parent as? ViewGroup)?.removeView(old)
        currentView = null
        activeWebView = null
        activeActivity = null
        activeStudentId = null
    }
}

@Composable
private fun NativeMushafScreen(
    initialPage: Int,
    requestedPage: Int,
    isPageCompleted: Boolean,
    highlightColor: String,
    initialMarksJson: String,
    nightMode: Boolean,
    startWithPen: Boolean,
    onMarksChanged: (String) -> Unit,
    onPenChanged: (Boolean) -> Unit,
    onNightModeChanged: (Boolean) -> Unit,
    onPageChanged: (Int) -> Unit,
    onComplete: (Int) -> Unit,
    onClose: (Int) -> Unit
) {
    val context = LocalContext.current
    val pagerState = rememberMushafPagerState(initialPage)
    val currentPage by remember { derivedStateOf { pagerState.currentPage + 1 } }
    val scope = rememberCoroutineScope()
    val ayahsByPage by produceState(
        initialValue = emptyMap<Int, List<Ayah>>(),
        key1 = context.applicationContext
    ) {
        value = loadQuranAyahsByPage(context)
    }
    val pageAyahs = ayahsByPage[currentPage].orEmpty()
    val mushafPalette = if (nightMode) MushafColors.Dark else MushafColors.Light
    val pageInk = if (nightMode) Color(0xFFF2EEE5) else MushafInk
    val pageBorder = if (nightMode) Color(0xFF65737A) else MushafGold

    var menuExpanded by remember { mutableStateOf(false) }
    var dialog by remember { mutableStateOf("") }
    var pageInput by remember { mutableStateOf(initialPage.toString()) }
    var searchInput by remember { mutableStateOf("") }
    var searchStatus by remember { mutableStateOf("") }
    var searchBusy by remember { mutableStateOf(false) }
    var activeTool by remember(startWithPen) { mutableStateOf(if (startWithPen) MushafTool.Highlighter else null) }
    var penMode by remember(startWithPen) { mutableStateOf(if (startWithPen) MushafTool.Highlighter else null) }
    var mushafMarks by remember { mutableStateOf(parseMushafMarks(initialMarksJson)) }
    var liveStroke by remember { mutableStateOf<MushafMarkStroke?>(null) }
    // Keep the cursor in its last position after the finger is lifted.
    var penPosition by remember { mutableStateOf<Offset?>(null) }
    var penAngle by remember { mutableStateOf(38f) }
    val density = LocalDensity.current
    val markerInscriptionLayout = remember(context, density) {
        val phrase = "كامل الكميتي"
        val paint = TextPaint(NativePaint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.WHITE
            typeface = ResourcesCompat.getFont(context, R.font.khatma_thuluth)
            textSize = with(density) { 11.sp.toPx() }
        }
        StaticLayout.Builder.obtain(
            phrase, 0, phrase.length, paint, with(density) { 104.dp.roundToPx() }
        )
            .setTextDirection(TextDirectionHeuristics.RTL)
            .setAlignment(NativeTextLayout.Alignment.ALIGN_CENTER)
            .setIncludePad(false)
            .setMaxLines(1)
            .setBreakStrategy(NativeTextLayout.BREAK_STRATEGY_SIMPLE)
            .build()
    }

    LaunchedEffect(requestedPage) {
        val targetPage = requestedPage.coerceIn(1, Quran.PAGE_COUNT) - 1
        if (pagerState.currentPage != targetPage) {
            pagerState.scrollToPage(targetPage)
        }
    }
    LaunchedEffect(currentPage) {
        onPageChanged(currentPage)
    }
    BackHandler { onClose(currentPage) }

    val firstAyah = pageAyahs.firstOrNull()
    val surahName = firstAyah?.let { Quran.surah(it.surah).nameArabic } ?: ""
    val juz = firstAyah?.juz ?: 1

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(mushafPalette.paper)
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .padding(horizontal = 7.dp, vertical = 3.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .border(BorderStroke(1.5.dp, pageBorder))
                .background(mushafPalette.paper)
        ) {
            MushafPager(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(top = 44.dp, bottom = 44.dp),
                state = pagerState,
                tajweed = false,
                naturalMadd = false,
                colors = mushafPalette,
                showHeaders = false,
                pagePadding = PaddingValues(horizontal = 4.dp, vertical = 2.dp)
            )

            Canvas(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(top = 44.dp, bottom = 44.dp)
                    .graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen }
                    .pointerInput(activeTool, currentPage, mushafMarks) {
                        val selectedTool = activeTool
                        if (selectedTool != null) {
                            var gestureTool = penMode ?: selectedTool
                            detectDragGestures(
                                onDragStart = { offset ->
                                    val previousContact = penPosition
                                    if (previousContact != null) {
                                        val angle = Math.toRadians(penAngle.toDouble())
                                        val length = 184.dp.toPx()
                                        val direction = Offset(
                                            kotlin.math.cos(angle).toFloat() * length,
                                            kotlin.math.sin(angle).toFloat() * length
                                        )
                                        val nibPoint = if (penMode == MushafTool.Eraser) previousContact - direction else previousContact
                                        val eraserPoint = if (penMode == MushafTool.Eraser) previousContact else previousContact + direction
                                        fun distance(a: Offset, b: Offset): Float =
                                            kotlin.math.hypot(
                                                (a.x - b.x).toDouble(),
                                                (a.y - b.y).toDouble()
                                            ).toFloat()
                                        val radius = 48.dp.toPx()
                                        val grabsNib = distance(offset, nibPoint) <= radius
                                        val grabsEraser = distance(offset, eraserPoint) <= radius
                                        gestureTool = when {
                                            grabsEraser && !grabsNib -> MushafTool.Eraser
                                            grabsNib && !grabsEraser -> MushafTool.Highlighter
                                            else -> penMode ?: selectedTool
                                        }
                                    } else {
                                        gestureTool = penMode ?: selectedTool
                                    }
                                    penMode = gestureTool
                                    penPosition = offset
                                    val x = (offset.x / size.width.coerceAtLeast(1).toFloat()).coerceIn(0f, 1f)
                                    val y = (offset.y / size.height.coerceAtLeast(1).toFloat()).coerceIn(0f, 1f)
                                    liveStroke = MushafMarkStroke(
                                        tool = if (gestureTool == MushafTool.Eraser) "eraser" else "highlighter",
                                        color = MushafHighlightGreenHex,
                                        width = if (gestureTool == MushafTool.Eraser) 40f else 28f,
                                        points = listOf(MushafMarkPoint(x, y))
                                    )
                                },
                                onDrag = { change, _ ->
                                    change.consume()
                                    val previous = penPosition ?: change.position
                                    val raw = change.position
                                    val deltaX = raw.x - previous.x
                                    val deltaY = raw.y - previous.y
                                    val movementPx = kotlin.math.hypot(deltaX.toDouble(), deltaY.toDouble()).toFloat()
                                    // Reject sub-pixel tremor and ease ordinary movement without making the nib feel detached.
                                    // Keep the nib close to the finger while rejecting tiny hand tremors.
                                    val smoothingFactor = if (movementPx > 18.dp.toPx()) 0.94f else 0.84f
                                    val smoothedPosition = if (movementPx < 0.65.dp.toPx()) previous else Offset(
                                        previous.x + deltaX * smoothingFactor,
                                        previous.y + deltaY * smoothingFactor
                                    )
                                    val angleX = previous.x - smoothedPosition.x
                                    val angleY = previous.y - smoothedPosition.y
                                    val angleTravelPx = kotlin.math.hypot(angleX.toDouble(), angleY.toDouble()).toFloat()
                                    if (angleTravelPx > 2.dp.toPx()) {
                                        val targetAngle = Math.toDegrees(kotlin.math.atan2(angleY.toDouble(), angleX.toDouble())).toFloat()
                                        val angleDelta = ((targetAngle - penAngle + 540f) % 360f) - 180f
                                        penAngle += angleDelta.coerceIn(-30f, 30f) * 0.38f
                                    }
                                    penPosition = smoothedPosition
                                    val x = (smoothedPosition.x / size.width.coerceAtLeast(1).toFloat()).coerceIn(0f, 1f)
                                    val y = (smoothedPosition.y / size.height.coerceAtLeast(1).toFloat()).coerceIn(0f, 1f)
                                    val current = liveStroke
                                    if (current != null) {
                                        val point = MushafMarkPoint(x, y)
                                        val lastPoint = current.points.lastOrNull()
                                        val lastDistancePx = if (lastPoint == null) Float.POSITIVE_INFINITY else {
                                            val lastX = lastPoint.x * size.width
                                            val lastY = lastPoint.y * size.height
                                            kotlin.math.hypot(
                                                (smoothedPosition.x - lastX).toDouble(),
                                                (smoothedPosition.y - lastY).toDouble()
                                            ).toFloat()
                                        }
                                        if (lastDistancePx >= 0.8.dp.toPx()) {
                                            liveStroke = current.copy(points = current.points + point)
                                        }
                                    }
                                },
                                onDragEnd = {
                                    val finished = liveStroke
                                    if (finished != null) {
                                        val updated = mushafMarks.toMutableMap()
                                        updated[currentPage] = updated[currentPage].orEmpty() + finished
                                        mushafMarks = updated
                                        onMarksChanged(serializeMushafMarks(updated))
                                    }
                                    liveStroke = null
                                    // Keep penPosition so the pen remains resting on the page.
                                },
                                onDragCancel = {
                                    liveStroke = null
                                    // Keep the pen visible at the last contact point.
                                }
                            )
                        }
                    }
            ) {
                val visibleStrokes = mushafMarks[currentPage].orEmpty() + listOfNotNull(liveStroke)
                visibleStrokes.forEach { stroke ->
                    val points = stroke.points
                    if (points.isEmpty()) return@forEach
                    val erasing = stroke.tool == "eraser"
                    val blend = if (erasing) BlendMode.Clear else BlendMode.SrcOver
                    val color = if (erasing) Color.Transparent else MushafHighlightGreen.copy(alpha = 0.54f)
                    val lineWidth = stroke.width.dp.toPx()
                    if (points.size == 1) {
                        drawCircle(
                            color = color,
                            radius = lineWidth / 2f,
                            center = Offset(points[0].x * size.width, points[0].y * size.height),
                            blendMode = blend
                        )
                    } else {
                        val path = Path().apply {
                            moveTo(points.first().x * size.width, points.first().y * size.height)
                            points.drop(1).forEach { point ->
                                lineTo(point.x * size.width, point.y * size.height)
                            }
                        }
                        drawPath(
                            path = path,
                            color = color,
                            style = Stroke(width = lineWidth, cap = StrokeCap.Round, join = StrokeJoin.Round),
                            blendMode = blend
                        )
                    }
                }

                // Matte-black highlighter pen follows the finger; the light-red chisel nib paints the page.
                // The nib touches the pointer; the barrel and built-in rear eraser trail behind it.
                val markerContact = penPosition
                val eraserMode = penMode == MushafTool.Eraser
                val markerLengthPx = 184.dp.toPx()
                val markerAngle = Math.toRadians(penAngle.toDouble())
                val markerDirection = Offset(
                    kotlin.math.cos(markerAngle).toFloat() * markerLengthPx,
                    kotlin.math.sin(markerAngle).toFloat() * markerLengthPx
                )
                // For erasing, the blue rear end is the page-contact point; flip the barrel around it.
                val markerTip = if (eraserMode && markerContact != null) markerContact - markerDirection else markerContact
                if (penMode != null && markerTip != null) {
                    rotate(degrees = penAngle, pivot = markerTip) {
                        val markerHeight = 40.dp.toPx()
                        val barrelStart = 20.dp.toPx()
                        val barrelLength = 126.dp.toPx()
                        val capStart = barrelStart + barrelLength - 2.dp.toPx()
                        val capLength = 30.dp.toPx()
                        val barrel = Rect(
                            markerTip.x + barrelStart,
                            markerTip.y - markerHeight / 2f,
                            markerTip.x + barrelStart + barrelLength,
                            markerTip.y + markerHeight / 2f
                        )
                        val barrelTopLeft = Offset(barrel.left, barrel.top)
                        val barrelSize = Size(barrel.width, barrel.height)

                        // Matte-black pen body with a subtle shadow and gloss.
                        drawRoundRect(
                            color = Color.Black.copy(alpha = 0.42f),
                            topLeft = Offset(barrel.left + 1.2.dp.toPx(), barrel.top + 2.5.dp.toPx()),
                            size = barrelSize,
                            cornerRadius = CornerRadius(7.dp.toPx())
                        )
                        // Matte-black casing, as requested.
                        drawRoundRect(
                            color = Color(0xFF151515),
                            topLeft = barrelTopLeft,
                            size = barrelSize,
                            cornerRadius = CornerRadius(7.dp.toPx())
                        )
                        drawRoundRect(
                            color = Color(0xFF444444).copy(alpha = 0.92f),
                            topLeft = barrelTopLeft,
                            size = barrelSize,
                            cornerRadius = CornerRadius(7.dp.toPx()),
                            style = Stroke(width = 1.1.dp.toPx())
                        )
                        // Long glossy reflection and a subtle lower edge.
                        drawLine(
                            color = Color.White.copy(alpha = 0.28f),
                            start = Offset(barrel.left + 9.dp.toPx(), barrel.top + 4.5.dp.toPx()),
                            end = Offset(barrel.left + 104.dp.toPx(), barrel.top + 5.5.dp.toPx()),
                            strokeWidth = 2.dp.toPx(),
                            cap = StrokeCap.Round
                        )
                        drawLine(
                            color = Color(0xFF050505).copy(alpha = 0.9f),
                            start = Offset(barrel.left + 8.dp.toPx(), barrel.bottom - 3.dp.toPx()),
                            end = Offset(barrel.right - 5.dp.toPx(), barrel.bottom - 3.dp.toPx()),
                            strokeWidth = 1.5.dp.toPx(),
                            cap = StrokeCap.Round
                        )
                        // The full inscription uses the embedded Arabeyes Thuluth font.
                        val inscriptionCanvas = drawContext.canvas.nativeCanvas
                        val inscriptionSave = inscriptionCanvas.save()
                        inscriptionCanvas.translate(barrel.left + 8.dp.toPx(), markerTip.y - markerInscriptionLayout.height / 2f)
                        markerInscriptionLayout.draw(inscriptionCanvas)
                        inscriptionCanvas.restoreToCount(inscriptionSave)

                        // Exposed broad felt chisel nib at the finger tip.
                        val chiselTip = Path().apply {
                            moveTo(markerTip.x, markerTip.y)
                            lineTo(markerTip.x + barrelStart + 1.dp.toPx(), markerTip.y - markerHeight / 2f + 1.dp.toPx())
                            lineTo(markerTip.x + barrelStart + 1.dp.toPx(), markerTip.y + markerHeight / 2f - 1.dp.toPx())
                            close()
                        }
                        drawPath(chiselTip, color = Color(0xFF050505))
                        drawLine(
                            color = Color(0xFF777777),
                            start = Offset(markerTip.x + barrelStart, markerTip.y - markerHeight / 2f + 2.dp.toPx()),
                            end = Offset(markerTip.x + barrelStart, markerTip.y + markerHeight / 2f - 2.dp.toPx()),
                            strokeWidth = 1.5.dp.toPx()
                        )
                        drawLine(
                            color = Color.White.copy(alpha = 0.42f),
                            start = Offset(markerTip.x + 3.dp.toPx(), markerTip.y),
                            end = Offset(markerTip.x + barrelStart - 2.dp.toPx(), markerTip.y),
                            strokeWidth = 2.dp.toPx(),
                            cap = StrokeCap.Round
                        )

                        // Black removable rear cap with raised grip ribs.
                        drawRoundRect(
                            color = Color(0xFF050505),
                            topLeft = Offset(markerTip.x + capStart, markerTip.y - markerHeight / 2f - 1.dp.toPx()),
                            size = Size(capLength, markerHeight + 2.dp.toPx()),
                            cornerRadius = CornerRadius(5.dp.toPx())
                        )
                        drawRoundRect(
                            color = Color(0xFF292929),
                            topLeft = Offset(markerTip.x + capStart + 2.dp.toPx(), markerTip.y - markerHeight / 2f + 1.dp.toPx()),
                            size = Size(capLength - 4.dp.toPx(), markerHeight - 2.dp.toPx()),
                            cornerRadius = CornerRadius(4.dp.toPx())
                        )
                        for (rib in 0..7) {
                            val ribX = markerTip.x + capStart + 5.dp.toPx() + rib * 3.dp.toPx()
                            drawLine(
                                color = Color(0xFF111111),
                                start = Offset(ribX, markerTip.y - markerHeight / 2f + 3.dp.toPx()),
                                end = Offset(ribX, markerTip.y + markerHeight / 2f - 3.dp.toPx()),
                                strokeWidth = 1.4.dp.toPx(),
                                cap = StrokeCap.Round
                            )
                        }
                        drawLine(
                            color = Color(0xFF666666).copy(alpha = 0.82f),
                            start = Offset(markerTip.x + capStart + 4.dp.toPx(), markerTip.y - markerHeight / 2f + 3.dp.toPx()),
                            end = Offset(markerTip.x + capStart + 18.dp.toPx(), markerTip.y - markerHeight / 2f + 3.dp.toPx()),
                            strokeWidth = 1.dp.toPx(),
                            cap = StrokeCap.Round
                        )
                        // Integrated rubber end on the black cap: it faces the page when flipped.
                        if (eraserMode) {
                            val rubberStart = markerTip.x + capStart + capLength - 1.dp.toPx()
                            drawRoundRect(
                                color = Color(0xFFDDE4EA),
                                topLeft = Offset(rubberStart, markerTip.y - 7.dp.toPx()),
                                size = Size(9.dp.toPx(), 14.dp.toPx()),
                                cornerRadius = CornerRadius(3.dp.toPx())
                            )
                            drawRoundRect(
                                color = Color(0xFF8193A7).copy(alpha = 0.7f),
                                topLeft = Offset(rubberStart + 1.dp.toPx(), markerTip.y - 6.dp.toPx()),
                                size = Size(7.dp.toPx(), 12.dp.toPx()),
                                cornerRadius = CornerRadius(2.dp.toPx()),
                                style = Stroke(width = 0.8.dp.toPx())
                            )
                        }
                    }
                }
            }

            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                Row(
                    modifier = Modifier
                        .align(Alignment.TopCenter)
                        .fillMaxWidth()
                        .height(44.dp)
                        .padding(horizontal = 10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "الجزء " + juzArabicOrdinal(juz),
                        color = pageInk,
                        fontFamily = SanaArabicFont,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold,
                        textAlign = TextAlign.Start,
                        modifier = Modifier.weight(1f)
                    )
                    Box(
                        modifier = Modifier.weight(1f),
                        contentAlignment = Alignment.CenterEnd
                    ) {
                        Text(
                            text = if (surahName.isBlank()) "المصحف الشريف" else "سورة " + surahName,
                            color = pageInk,
                            fontFamily = SanaArabicFont,
                            fontSize = 18.sp,
                            fontWeight = FontWeight.Bold,
                            textAlign = TextAlign.End,
                            maxLines = 1,
                            modifier = Modifier.clickable { menuExpanded = true }
                        )
                        DropdownMenu(
                            expanded = menuExpanded,
                            onDismissRequest = { menuExpanded = false }
                        ) {
                            DropdownMenuItem(
                                text = { Text("فهرس السور", fontFamily = SanaArabicFont) },
                                onClick = { menuExpanded = false; dialog = "surahs" }
                            )
                            DropdownMenuItem(
                                text = { Text("الانتقال إلى صفحة", fontFamily = SanaArabicFont) },
                                onClick = {
                                    menuExpanded = false
                                    pageInput = currentPage.toString()
                                    dialog = "jump"
                                }
                            )
                            DropdownMenuItem(
                                text = { Text("البحث في القرآن الكريم", fontFamily = SanaArabicFont) },
                                onClick = {
                                    menuExpanded = false
                                    searchStatus = ""
                                    dialog = "search"
                                }
                            )
                        }
                    }
                }
            }

            Box(
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .fillMaxWidth()
                    .height(44.dp),
                contentAlignment = Alignment.Center
            ) {
                Box(
                    modifier = Modifier
                        .clip(CircleShape)
                        .border(1.dp, MushafPetrol, CircleShape)
                        .background(Color(0xFFF5F2E8))
                        .padding(horizontal = 14.dp, vertical = 2.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = toArabicDigits(currentPage),
                        color = Color(0xFF171717),
                        fontFamily = SanaArabicFont,
                        fontSize = 16.sp,
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        }

        androidx.compose.foundation.layout.Spacer(Modifier.height(5.dp))

        BoxWithConstraints(
            modifier = Modifier
                .fillMaxWidth()
                .height(50.dp)
                .background(mushafPalette.paper),
            contentAlignment = Alignment.Center
        ) {
            val buttonWidth = minOf(132.dp, ((maxWidth - 106.dp) / 2).coerceAtLeast(82.dp))
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 8.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Button(
                        onClick = { onClose(currentPage) },
                        modifier = Modifier
                            .width(buttonWidth)
                            .height(34.dp),
                        shape = RoundedCornerShape(9.dp),
                        border = BorderStroke(1.dp, MushafPetrol),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = MushafPetrol,
                            contentColor = Color.White
                        ),
                        elevation = ButtonDefaults.buttonElevation(
                            defaultElevation = 0.dp,
                            pressedElevation = 0.dp
                        ),
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 0.dp)
                    ) {
                        Text(
                            "الرجوع للقلوب",
                            fontFamily = SanaArabicFont,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1
                        )
                    }

                    Row(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        MushafPenButton(
                            selected = activeTool != null,
                            nightMode = nightMode,
                            onClick = {
                                val enablePen = activeTool == null
                                activeTool = if (enablePen) MushafTool.Highlighter else null
                                penMode = if (enablePen) MushafTool.Highlighter else null
                                penPosition = null
                                liveStroke = null
                                onPenChanged(enablePen)
                            }
                        )
                        MushafMoonButton(
                            selected = nightMode,
                            nightMode = nightMode,
                            onClick = { onNightModeChanged(!nightMode) }
                        )
                    }

                    Button(
                        enabled = true,
                        onClick = { onComplete(currentPage) },
                        modifier = Modifier
                            .width(buttonWidth)
                            .height(34.dp),
                        shape = RoundedCornerShape(9.dp),
                        border = BorderStroke(1.dp, MushafPetrol),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = MushafPetrol,
                            contentColor = Color.White
                        ),
                        elevation = ButtonDefaults.buttonElevation(
                            defaultElevation = 0.dp,
                            pressedElevation = 0.dp
                        ),
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 0.dp)
                    ) {
                        if (isPageCompleted) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(
                                    "الصفحة مقروءة",
                                    fontFamily = SanaArabicFont,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    maxLines = 1
                                )
                                androidx.compose.foundation.layout.Spacer(Modifier.width(4.dp))
                                Text(
                                    "✔",
                                    color = Color(0xFF16803D),
                                    fontSize = 15.sp,
                                    fontWeight = FontWeight.Black
                                )
                            }
                        } else {
                            Text(
                                "أتممت القراءة",
                                fontFamily = SanaArabicFont,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                maxLines = 1
                            )
                        }
                    }
                }
            }
        }
    }

    when (dialog) {
        "jump" -> AlertDialog(
            onDismissRequest = { dialog = "" },
            title = { Text("الانتقال إلى صفحة", fontFamily = SanaArabicFont) },
            text = {
                OutlinedTextField(
                    value = pageInput,
                    onValueChange = { pageInput = it },
                    label = { Text("رقم الصفحة من ١ إلى ٦٠٤", fontFamily = SanaArabicFont) },
                    singleLine = true
                )
            },
            confirmButton = {
                TextButton(
                    modifier = Modifier.background(MushafPetrol, RoundedCornerShape(8.dp)),
                    colors = ButtonDefaults.textButtonColors(contentColor = Color.White),
                    onClick = {
                    val page = parseArabicNumber(pageInput)
                    if (page in 1..Quran.PAGE_COUNT) {
                        scope.launch { pagerState.animateScrollToPage(page - 1) }
                        dialog = ""
                    }
                }) { Text("انتقال", fontFamily = SanaArabicFont) }
            },
            dismissButton = {
                TextButton(
                    modifier = Modifier.background(MushafPetrol, RoundedCornerShape(8.dp)),
                    colors = ButtonDefaults.textButtonColors(contentColor = Color.White),
                    onClick = { dialog = "" }) { Text("إلغاء", fontFamily = SanaArabicFont) }
            }
        )
        "surahs" -> AlertDialog(
            onDismissRequest = { dialog = "" },
            title = { Text("فهرس السور", fontFamily = SanaArabicFont) },
            text = {
                LazyColumn(modifier = Modifier.heightIn(max = 490.dp)) {
                    items(Quran.surahs) { surah ->
                        TextButton(
                            modifier = Modifier.fillMaxWidth().background(MushafPetrol, RoundedCornerShape(8.dp)),
                            colors = ButtonDefaults.textButtonColors(contentColor = Color.White),
                            onClick = {
                                dialog = ""
                                scope.launch { pagerState.animateScrollToPage(surah.startPage - 1) }
                            }
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = surah.nameArabic,
                                    fontFamily = SanaArabicFont,
                                    color = Color.White
                                )
                                Text(
                                    text = toArabicDigits(surah.startPage),
                                    fontFamily = SanaArabicFont,
                                    modifier = Modifier
                                        .background(Color(0xFFF5F2E8), CircleShape)
                                        .padding(horizontal = 8.dp, vertical = 3.dp),
                                    color = Color(0xFF171717),
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(
                    modifier = Modifier.background(MushafPetrol, RoundedCornerShape(8.dp)),
                    colors = ButtonDefaults.textButtonColors(contentColor = Color.White),
                    onClick = { dialog = "" }) { Text("إغلاق", fontFamily = SanaArabicFont) }
            }
        )
        "search" -> AlertDialog(
            onDismissRequest = { dialog = "" },
            title = { Text("البحث في القرآن الكريم", fontFamily = SanaArabicFont) },
            text = {
                Column {
                    OutlinedTextField(
                        value = searchInput,
                        onValueChange = { searchInput = it; searchStatus = "" },
                        label = { Text("كلمة أو عبارة قرآنية", fontFamily = SanaArabicFont) },
                        singleLine = true
                    )
                    if (searchStatus.isNotBlank()) {
                        Text(
                            searchStatus,
                            color = if (nightMode) Color(0xFF9CC5D2) else MushafPetrol,
                            fontSize = 12.sp,
                            fontFamily = SanaArabicFont
                        )
                    }
                }
            },
            confirmButton = {
                TextButton(
                    modifier = Modifier.background(MushafPetrol, RoundedCornerShape(8.dp)),
                    colors = ButtonDefaults.textButtonColors(contentColor = Color.White),
                    enabled = searchInput.isNotBlank() && !searchBusy,
                    onClick = {
                        searchBusy = true
                        scope.launch {
                            val query = normalizeArabic(searchInput.trim())
                            val found = withContext(Dispatchers.Default) {
                                Quran.load(context).firstOrNull { normalizeArabic(it.text).contains(query) }
                            }
                            searchBusy = false
                            if (found == null) {
                                searchStatus = "لم يتم العثور على العبارة."
                            } else {
                                dialog = ""
                                scope.launch { pagerState.animateScrollToPage(found.page - 1) }
                            }
                        }
                    }
                ) {
                    Text(if (searchBusy) "جارٍ البحث..." else "بحث", fontFamily = SanaArabicFont)
                }
            },
            dismissButton = {
                TextButton(
                    modifier = Modifier.background(MushafPetrol, RoundedCornerShape(8.dp)),
                    colors = ButtonDefaults.textButtonColors(contentColor = Color.White),
                    onClick = { dialog = "" }) { Text("إلغاء", fontFamily = SanaArabicFont) }
            }
        )
    }
}

private fun juzArabicOrdinal(number: Int): String {
    val names = listOf(
        "الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس",
        "السابع", "الثامن", "التاسع", "العاشر", "الحادي عشر", "الثاني عشر",
        "الثالث عشر", "الرابع عشر", "الخامس عشر", "السادس عشر", "السابع عشر",
        "الثامن عشر", "التاسع عشر", "العشرون", "الحادي والعشرون",
        "الثاني والعشرون", "الثالث والعشرون", "الرابع والعشرون",
        "الخامس والعشرون", "السادس والعشرون", "السابع والعشرون",
        "الثامن والعشرون", "التاسع والعشرون", "الثلاثون"
    )
    return names.getOrElse(number - 1) { toArabicDigits(number) }
}

private fun parseArabicNumber(value: String): Int {
    val latin = value.map { char ->
        when (char) {
            in '٠'..'٩' -> ('0'.code + (char.code - '٠'.code)).toChar()
            in '۰'..'۹' -> ('0'.code + (char.code - '۰'.code)).toChar()
            else -> char
        }
    }.joinToString("")
    return latin.toIntOrNull() ?: -1
}

private fun normalizeArabic(value: String): String {
    return value
        .replace(Regex("[\\u064B-\\u065F\\u0670\\u06D6-\\u06ED]"), "")
        .replace("ـ", "")
}
