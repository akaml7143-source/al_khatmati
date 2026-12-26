package PACKAGE_NAME

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Bookmark
import androidx.compose.material.icons.outlined.BookmarkAdd
import androidx.compose.material.icons.outlined.MoreVert
import android.app.Activity
import android.os.Looper
import android.view.ViewGroup
import android.webkit.WebView
import android.widget.FrameLayout
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.MutableState
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.ComposeView
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.ViewCompositionStrategy
import androidx.compose.ui.res.painterResource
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

private val MushafNight = Color(0xFF171411)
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
                    isDone = completedState.value,
                    bookmarks = bookmarksState.value,
                    onPageChanged = { pageNumber -> sendEvent("page", pageNumber) },
                    onBookmark = { pageNumber -> sendEvent("bookmark", pageNumber) },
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
    isDone: Boolean,
    bookmarks: Set<Int>,
    onPageChanged: (Int) -> Unit,
    onBookmark: (Int) -> Unit,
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

    var sliderValue by remember { mutableFloatStateOf(initialPage.toFloat()) }
    var menuExpanded by remember { mutableStateOf(false) }
    var dialog by remember { mutableStateOf("") }
    var pageInput by remember { mutableStateOf(initialPage.toString()) }
    var searchInput by remember { mutableStateOf("") }
    var searchStatus by remember { mutableStateOf("") }
    var searchBusy by remember { mutableStateOf(false) }

    LaunchedEffect(currentPage) {
        sliderValue = currentPage.toFloat()
        onPageChanged(currentPage)
    }
    BackHandler { onClose(currentPage) }

    val firstAyah = pageAyahs.firstOrNull()
    val surahName = firstAyah?.let { Quran.surah(it.surah).nameArabic } ?: ""
    val juz = firstAyah?.juz ?: 1
    val isBookmarked = currentPage in bookmarks

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MushafNight)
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
                    .padding(top = 44.dp, bottom = 35.dp),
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
                        .padding(horizontal = 7.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        modifier = Modifier.weight(1f),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.Start
                    ) {
                        IconButton(onClick = { onBookmark(currentPage) }) {
                            androidx.compose.material3.Icon(
                                imageVector = if (isBookmarked) {
                                    androidx.compose.material.icons.Icons.Outlined.Bookmark
                                } else {
                                    androidx.compose.material.icons.Icons.Outlined.BookmarkAdd
                                },
                                contentDescription = "علامة الصفحة",
                                tint = if (isBookmarked) MushafGold else MushafInk,
                                modifier = Modifier.size(22.dp)
                            )
                        }
                        Box {
                            IconButton(onClick = { menuExpanded = true }) {
                                androidx.compose.material3.Icon(
                                    imageVector = androidx.compose.material.icons.Icons.Outlined.MoreVert,
                                    contentDescription = "القائمة",
                                    tint = MushafInk,
                                    modifier = Modifier.size(22.dp)
                                )
                            }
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
                                    text = { Text("العلامات المرجعية", fontFamily = SanaArabicFont) },
                                    onClick = { menuExpanded = false; dialog = "bookmarks" }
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
                            maxLines = 1
                        )
                    }
                }
            }

            Box(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .offset(y = (-25).dp)
                    .size(66.dp)
                    .clip(CircleShape)
                    .background(MushafColors.Light.paper)
                    .border(2.dp, MushafGold, CircleShape)
                    .padding(3.dp),
                contentAlignment = Alignment.Center
            ) {
                androidx.compose.foundation.Image(
                    painter = painterResource(id = R.drawable.mushaf_logo),
                    contentDescription = "القرآن الكريم",
                    modifier = Modifier
                        .fillMaxSize()
                        .clip(CircleShape),
                    contentScale = ContentScale.Crop
                )
            }

            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                Box(
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .fillMaxWidth()
                        .height(35.dp)
                        .padding(horizontal = 10.dp, vertical = 3.dp)
                ) {
                    Text(
                        text = "الجزء " + juzArabicOrdinal(juz),
                        color = Color(0xFF5A472D),
                        fontFamily = SanaArabicFont,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier.align(Alignment.CenterStart)
                    )
                    Box(
                        modifier = Modifier
                            .align(Alignment.Center)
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
        }

        androidx.compose.foundation.layout.Spacer(Modifier.height(5.dp))

        Button(
            onClick = { onComplete(currentPage) },
            enabled = !isDone,
            modifier = Modifier.height(43.dp),
            shape = CircleShape,
            colors = ButtonDefaults.buttonColors(
                containerColor = MushafPetrol,
                disabledContainerColor = Color(0xFF385D59),
                contentColor = Color.White,
                disabledContentColor = Color.White
            ),
            contentPadding = PaddingValues(horizontal = 19.dp, vertical = 5.dp)
        ) {
            Text(
                text = if (isDone) "تم إنجاز الصفحة" else "أتممت القراءة",
                fontFamily = SanaArabicFont,
                fontSize = 16.sp,
                fontWeight = FontWeight.Bold
            )
            androidx.compose.foundation.layout.Spacer(Modifier.size(10.dp))
            Box(
                modifier = Modifier
                    .size(22.dp)
                    .border(2.dp, Color.White, CircleShape),
                contentAlignment = Alignment.Center
            ) {
                Text("✓", color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.Bold)
            }
        }

        Slider(
            value = sliderValue.coerceIn(1f, Quran.PAGE_COUNT.toFloat()),
            onValueChange = { sliderValue = it },
            onValueChangeFinished = {
                scope.launch {
                    pagerState.animateScrollToPage(
                        sliderValue.toInt().coerceIn(1, Quran.PAGE_COUNT) - 1
                    )
                }
            },
            valueRange = 1f..Quran.PAGE_COUNT.toFloat(),
            colors = SliderDefaults.colors(
                thumbColor = MushafPetrol,
                activeTrackColor = MushafGold,
                inactiveTrackColor = Color(0xFFE5E1D7)
            ),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp)
                .height(30.dp)
        )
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
        "bookmarks" -> AlertDialog(
            onDismissRequest = { dialog = "" },
            title = { Text("العلامات المرجعية", fontFamily = SanaArabicFont) },
            text = {
                if (bookmarks.isEmpty()) {
                    Text("لا توجد صفحات محفوظة.", fontFamily = SanaArabicFont)
                } else {
                    LazyColumn(modifier = Modifier.heightIn(max = 360.dp)) {
                        items(bookmarks.sorted()) { page ->
                            TextButton(
                                onClick = {
                                    dialog = ""
                                    scope.launch { pagerState.animateScrollToPage(page - 1) }
                                },
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(
                                    text = "الصفحة " + toArabicDigits(page),
                                    fontFamily = SanaArabicFont,
                                    modifier = Modifier.fillMaxWidth(),
                                    textAlign = TextAlign.Right,
                                    color = MushafInk
                                )
                            }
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
