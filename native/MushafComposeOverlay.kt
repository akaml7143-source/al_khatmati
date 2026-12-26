package PACKAGE_NAME

import android.app.Activity
import android.os.Looper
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
import android.widget.Toast
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.ComposeView
import androidx.compose.ui.platform.LocalContext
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
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray

private val MushafGold = Color(0xFFB99A5E)
private val MushafPetrol = Color(0xFF13465E)
private val MushafInk = Color(0xFF29241D)
private val SanaArabicFont = FontFamily(
    Font(R.font.sana_alexandria, weight = FontWeight.Normal),
    Font(R.font.sana_alexandria, weight = FontWeight.Bold)
)

object KhatmaMushafComposeOverlay {
    private var currentView: ComposeView? = null
    private var activeWebView: WebView? = null
    private var activeActivity: Activity? = null
    private val completedState: MutableState<Boolean> = mutableStateOf(false)
    private val bookmarksState: MutableState<Set<Int>> = mutableStateOf(emptySet())

    @JvmStatic
    fun show(activity: Activity, webView: WebView, page: Int, done: Boolean, bookmarksJson: String) {
        if (Looper.myLooper() != Looper.getMainLooper()) {
            activity.runOnUiThread { show(activity, webView, page, done, bookmarksJson) }
            return
        }

        removeCurrentView()
        activeActivity = activity
        activeWebView = webView
        completedState.value = done
        bookmarksState.value = parseBookmarks(bookmarksJson)

        val view = ComposeView(activity)
        view.setViewCompositionStrategy(ViewCompositionStrategy.DisposeOnDetachedFromWindow)
        view.setContent {
            MaterialTheme(
                colorScheme = lightColorScheme(
                    primary = MushafPetrol,
                    secondary = MushafGold,
                    surface = MushafColors.Light.paper,
                    onSurface = MushafInk
                )
            ) {
                NativeMushafScreen(
                    initialPage = page.coerceIn(1, Quran.PAGE_COUNT),
                    onPageChanged = { pageNumber -> sendEvent("page", pageNumber) },
                    onComplete = { pageNumber ->
                        sendEvent("complete", pageNumber)
                        removeCurrentView()
                    },
                    onClose = { pageNumber ->
                        sendEvent("close", pageNumber)
                        removeCurrentView()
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
    fun updateDone(done: Boolean) {
        val activity = activeActivity ?: return
        activity.runOnUiThread { completedState.value = done }
    }

    @JvmStatic
    fun updateBookmarks(bookmarksJson: String) {
        val activity = activeActivity ?: return
        activity.runOnUiThread { bookmarksState.value = parseBookmarks(bookmarksJson) }
    }

    @JvmStatic
    fun closeFromWeb() {
        val activity = activeActivity ?: return
        activity.runOnUiThread { removeCurrentView() }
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

    private fun removeCurrentView() {
        val old = currentView
        (old?.parent as? ViewGroup)?.removeView(old)
        currentView = null
        activeWebView = null
        activeActivity = null
    }
}

@Composable
private fun NativeMushafScreen(
    initialPage: Int,
    onPageChanged: (Int) -> Unit,
    onComplete: (Int) -> Unit,
    onClose: (Int) -> Unit
) {
    val context = LocalContext.current
    val pagerState = rememberMushafPagerState(initialPage)
    val currentPage by remember { derivedStateOf { pagerState.currentPage + 1 } }
    val scope = rememberCoroutineScope()
    val pageAyahs by produceState(
        initialValue = emptyList<Ayah>(),
        key1 = currentPage
    ) {
        value = Quran.load(context).filter { it.page == currentPage }
    }

    var menuExpanded by remember { mutableStateOf(false) }
    var dialog by remember { mutableStateOf("") }
    var pageInput by remember { mutableStateOf(initialPage.toString()) }
    var searchInput by remember { mutableStateOf("") }
    var searchStatus by remember { mutableStateOf("") }
    var searchBusy by remember { mutableStateOf(false) }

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
            .background(MushafColors.Light.paper)
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .padding(horizontal = 7.dp, vertical = 3.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .border(BorderStroke(1.5.dp, MushafGold))
                .background(MushafColors.Light.paper)
        ) {
            MushafPager(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(top = 44.dp, bottom = 44.dp),
                state = pagerState,
                tajweed = false,
                naturalMadd = false,
                colors = MushafColors.Light,
                showHeaders = false,
                pagePadding = PaddingValues(horizontal = 4.dp, vertical = 2.dp)
            )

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
                        color = Color(0xFF5A472D),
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
                            color = Color(0xFF5A472D),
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
                        .border(1.dp, MushafGold, CircleShape)
                        .background(MushafColors.Light.paper)
                        .padding(horizontal = 14.dp, vertical = 2.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = toArabicDigits(currentPage),
                        color = MushafInk,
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
                .height(56.dp)
                .background(MushafColors.Light.paper),
            contentAlignment = Alignment.Center
        ) {
            val buttonWidth = minOf(170.dp, ((maxWidth - 28.dp) / 2).coerceAtLeast(120.dp))
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 8.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp, Alignment.CenterHorizontally),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Button(
                        onClick = { onClose(currentPage) },
                        modifier = Modifier
                            .width(buttonWidth)
                            .height(34.dp),
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, Color(0x3D13465E)),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = Color.White,
                            contentColor = MushafPetrol
                        ),
                        elevation = ButtonDefaults.buttonElevation(
                            defaultElevation = 3.dp,
                            pressedElevation = 1.dp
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

                    Button(
                        onClick = {
                            Toast.makeText(context, "تمت قراءة الصفحة", Toast.LENGTH_SHORT).show()
                            onComplete(currentPage)
                        },
                        modifier = Modifier
                            .width(buttonWidth)
                            .height(34.dp),
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, Color(0x3D13465E)),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = Color.White,
                            contentColor = MushafPetrol
                        ),
                        elevation = ButtonDefaults.buttonElevation(
                            defaultElevation = 3.dp,
                            pressedElevation = 1.dp
                        ),
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 0.dp)
                    ) {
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
                TextButton(onClick = {
                    val page = parseArabicNumber(pageInput)
                    if (page in 1..Quran.PAGE_COUNT) {
                        scope.launch { pagerState.animateScrollToPage(page - 1) }
                        dialog = ""
                    }
                }) { Text("انتقال", fontFamily = SanaArabicFont) }
            },
            dismissButton = {
                TextButton(onClick = { dialog = "" }) { Text("إلغاء", fontFamily = SanaArabicFont) }
            }
        )
        "surahs" -> AlertDialog(
            onDismissRequest = { dialog = "" },
            title = { Text("فهرس السور", fontFamily = SanaArabicFont) },
            text = {
                LazyColumn(modifier = Modifier.heightIn(max = 490.dp)) {
                    items(Quran.surahs) { surah ->
                        TextButton(
                            onClick = {
                                dialog = ""
                                scope.launch { pagerState.animateScrollToPage(surah.startPage - 1) }
                            },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = surah.nameArabic + "   ·   " + toArabicDigits(surah.startPage),
                                fontFamily = SanaArabicFont,
                                modifier = Modifier.fillMaxWidth(),
                                textAlign = TextAlign.Right,
                                color = MushafInk
                            )
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { dialog = "" }) { Text("إغلاق", fontFamily = SanaArabicFont) }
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
                            color = MushafPetrol,
                            fontSize = 12.sp,
                            fontFamily = SanaArabicFont
                        )
                    }
                }
            },
            confirmButton = {
                TextButton(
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
                TextButton(onClick = { dialog = "" }) { Text("إلغاء", fontFamily = SanaArabicFont) }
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
