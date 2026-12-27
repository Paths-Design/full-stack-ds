package com.fullstackds.components.calendar

import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertIsNotSelected
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onChild
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import com.fullstackds.date.FsdsDate
import com.fullstackds.date.FsdsDateGrid
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.ZoneId
import java.util.Date
import kotlin.test.BeforeTest
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/**
 * Drives the generated Calendar through its semantics tree: the grid is
 * derived from the month channel, the nav controls move it, day names and
 * the caption follow the locale, and selection is Compose `selected` state.
 * March 1, 2031 is a Saturday.
 */
@OptIn(ExperimentalTestApi::class)
class CalendarSemanticsTest {
    private val zone = ZoneId.of("UTC")

    @BeforeTest
    fun pinZone() {
        FsdsDate.zone = zone
    }

    private fun day(year: Int, month: Int, dayOfMonth: Int): Date =
        Date.from(LocalDate.of(year, month, dayOfMonth).atStartOfDay(zone).toInstant())

    @Test
    fun rtlKeyboardMovesFocusAndRespectsControlledMonthAndSelection() = runComposeUiTest {
        val changes = mutableListOf<Date>()
        val months = mutableListOf<Date>()
        var accept by mutableStateOf(false)
        var month by mutableStateOf(day(2031, 3, 1))
        setContent {
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                Calendar(
                    previousMonthLabel = "Back", nextMonthLabel = "Next", locale = "en-US",
                    month = month, minDate = day(2031, 3, 5), value = day(2031, 3, 10),
                    onMonthChange = { months += it; if (accept) month = it },
                    onChange = { changes += requireNotNull(it) },
                )
            }
        }
        fun press(key: Key) {
            onRoot().performKeyInput { pressKey(key) }
            waitForIdle()
        }
        press(Key.Tab)
        onNodeWithContentDescription("Next").assertIsFocused()
        press(Key.Tab)
        onNodeWithContentDescription("Monday, March 10, 2031").assertIsFocused().assertIsSelected()
        press(Key.DirectionLeft)
        val next = onNodeWithContentDescription("Tuesday, March 11, 2031")
        next.assertIsFocused().assertIsNotSelected()
        press(Key.PageDown)
        next.assertIsFocused()
        assertEquals(listOf(day(2031, 4, 1)), months)
        assertTrue(changes.isEmpty())
        press(Key.Spacebar)
        assertEquals(listOf(day(2031, 3, 11)), changes)
        next.assertIsNotSelected()
        runOnIdle { accept = true }
        press(Key.PageDown)
        onNodeWithContentDescription("Friday, April 11, 2031").assertIsFocused()
        assertEquals(List(2) { day(2031, 4, 1) }, months)
        assertEquals(listOf(day(2031, 3, 11)), changes)
    }

    @Test
    fun theNavControlsMoveTheMonthChannel() = runComposeUiTest {
        val months = mutableListOf<Date>()
        setContent { Calendar(previousMonthLabel = "Mois précédent", nextMonthLabel = "Mois suivant", defaultMonth = day(2031, 3, 1), onMonthChange = { months += it }) }
        onNodeWithText("March 2031").assert(SemanticsMatcher.expectValue(SemanticsProperties.LiveRegion, LiveRegionMode.Polite))
        onNodeWithContentDescription("Mois suivant").performClick()
        onNodeWithText("April 2031").assertExists()
        onNodeWithContentDescription("Mois précédent").performClick()
        onNodeWithContentDescription("Mois précédent").performClick()
        onNodeWithText("February 2031").assertExists()
        assertEquals(listOf(day(2031, 4, 1), day(2031, 3, 1), day(2031, 2, 1)), months)
    }

    @Test
    fun localizedWeekdaysFitAndStayOverTheirDayColumns() = runComposeUiTest {
        val month = day(2031, 3, 1)
        var tag by mutableStateOf("en-US")
        var scale by mutableStateOf(1f)
        lateinit var measurer: TextMeasurer
        val seen = mutableSetOf<Boolean>()
        setContent {
            CompositionLocalProvider(
                LocalDensity provides Density(1f, scale),
                LocalLayoutDirection provides if (tag == "ar-EG") LayoutDirection.Rtl else LayoutDirection.Ltr,
            ) {
                measurer = rememberTextMeasurer()
                Calendar(previousMonthLabel = "Back", nextMonthLabel = "Next", month = month, locale = tag)
            }
        }
        for (locale in listOf("ar-EG", "fr-FR", "en-US", "ja-JP")) {
            for (fontScale in listOf(1f, 1.5f, 1f)) {
                runOnIdle { tag = locale; scale = fontScale }
                waitForIdle()
                val grid = FsdsDateGrid.compute(emptyList(), month, false, locale)
                assertEquals(7, grid.weekdays.size)
                grid.weekdays.forEachIndexed { column, weekday ->
                    val cell = onNodeWithContentDescription(weekday.long).fetchSemanticsNode().boundsInRoot
                    val first = grid.weeks.first().days[column]
                    val dayBounds = onNodeWithContentDescription(first.fullLabel).fetchSemanticsNode().boundsInRoot
                    // Narrow names can repeat. Locate the text within its named column.
                    val label = onNodeWithContentDescription(weekday.long, useUnmergedTree = true).onChild()
                    val layouts = mutableListOf<TextLayoutResult>()
                    label.performSemanticsAction(SemanticsActions.GetTextLayoutResult) { assertTrue(it(layouts)) }
                    val layout = layouts.single()
                    val text = label.fetchSemanticsNode().boundsInRoot
                    val narrow = grid.weekdays.any {
                        val probe = measurer.measure(it.short, layout.layoutInput.style, constraints = Constraints(maxWidth = cell.width.toInt()))
                        probe.lineCount != 1 || probe.didOverflowWidth
                    }
                    seen += narrow
                    val expected = if (narrow) {
                        DateTimeFormatter.ofPattern("ccccc", FsdsDateGrid.locale(locale)).format(DayOfWeek.valueOf(weekday.key))
                    } else weekday.short
                    val context = "$locale $fontScale ${weekday.short} $text $cell"
                    assertEquals(dayBounds.center.x, cell.center.x, 1f, context)
                    assertTrue(cell.bottom <= dayBounds.top, context)
                    assertEquals(expected, layout.layoutInput.text.text, context)
                    assertEquals(1, layout.lineCount, context)
                    assertEquals(expected.length, layout.getLineEnd(0, visibleEnd = true), context)
                    assertEquals(fontScale, layout.layoutInput.density.fontScale, context)
                    // Skia rounds individual line positions independently of the measured paragraph.
                    assertTrue(!layout.didOverflowHeight && !layout.multiParagraph.didExceedMaxLines, context)
                    assertTrue(layout.multiParagraph.height <= text.height, context)
                    assertTrue(text.top + layout.getLineBottom(layout.lineCount - 1) <= dayBounds.top, context)
                    assertTrue(text.left >= cell.left && text.right <= cell.right, context)
                    for (line in 0 until layout.lineCount) {
                        assertTrue(layout.getLineLeft(line) >= 0f && layout.getLineRight(line) <= text.width, context)
                    }
                    assertTrue(text.top >= cell.top && text.bottom <= cell.bottom, context)
                }
            }
        }
        assertEquals(setOf(false, true), seen)
    }

    @Test
    fun theGridIsSixWeeksOfSevenNamedDays() = runComposeUiTest {
        setContent { Calendar(previousMonthLabel = "Mois précédent", nextMonthLabel = "Mois suivant", defaultMonth = day(2031, 3, 1)) }
        val grid = onNodeWithContentDescription("March 2031").fetchSemanticsNode()
        val info = grid.config[SemanticsProperties.CollectionInfo]
        assertEquals(6 to 7, info.rowCount to info.columnCount)
        onNodeWithContentDescription("Sunday").assertExists()
        // The en-US grid opens on the Sunday before March 1 and closes on April 5.
        onNodeWithContentDescription("Sunday, February 23, 2031").assertExists()
        onNodeWithContentDescription("Saturday, April 5, 2031").assertExists()
    }

    @Test
    fun activationSelectsADayAndReportsIt() = runComposeUiTest {
        val values = mutableListOf<Date?>()
        setContent { Calendar(previousMonthLabel = "Mois précédent", nextMonthLabel = "Mois suivant", defaultMonth = day(2031, 3, 1), onChange = { values += it }) }
        val tenth = onNodeWithContentDescription("Monday, March 10, 2031")
        tenth.assertIsNotSelected()
        tenth.performClick()
        tenth.assertIsSelected()
        onNodeWithContentDescription("Tuesday, March 11, 2031").assertIsNotSelected()
        assertEquals(listOf<Date?>(day(2031, 3, 10)), values)
    }

    @Test
    fun aControlledNullIsAClearedSelection() = runComposeUiTest {
        // The parent starts empty, accepts a tap, then clears; the tapped day
        // must not reappear from uncontrolled state when the value is null again.
        var selected by mutableStateOf<Date?>(null)
        setContent { Calendar(previousMonthLabel = "Mois précédent", nextMonthLabel = "Mois suivant", value = selected, defaultMonth = day(2031, 3, 1), onChange = { selected = it }) }
        val tenth = onNodeWithContentDescription("Monday, March 10, 2031")
        tenth.performClick()
        tenth.assertIsSelected()
        selected = null
        tenth.assertIsNotSelected()
    }

    @Test
    fun aControlledNullHidesTheDefault() = runComposeUiTest {
        setContent { Calendar(previousMonthLabel = "Mois précédent", nextMonthLabel = "Mois suivant", value = null, defaultValue = day(2031, 3, 10), defaultMonth = day(2031, 3, 1)) }
        onNodeWithContentDescription("Monday, March 10, 2031").assertIsNotSelected()
    }

    @Test
    fun aRangePairsTwoActivationsIntoASelectedSpan() = runComposeUiTest {
        val ranges = mutableListOf<List<Date>>()
        setContent {
            Calendar(previousMonthLabel = "Mois précédent", nextMonthLabel = "Mois suivant", defaultMonth = day(2031, 3, 1), mode = CalendarMode.Range, onValuesChange = { ranges += it })
        }
        onNodeWithContentDescription("Wednesday, March 12, 2031").performClick()
        onNodeWithContentDescription("Monday, March 10, 2031").performClick()
        for (label in listOf("Monday, March 10, 2031", "Tuesday, March 11, 2031", "Wednesday, March 12, 2031")) {
            onNodeWithContentDescription(label).assertIsSelected()
        }
        onNodeWithContentDescription("Thursday, March 13, 2031").assertIsNotSelected()
        assertEquals(listOf(listOf(day(2031, 3, 12)), listOf(day(2031, 3, 10), day(2031, 3, 12))), ranges)
    }

    @Test
    fun selectingAnOutsideDayShowsItsMonth() = runComposeUiTest {
        val months = mutableListOf<Date>()
        setContent { Calendar(previousMonthLabel = "Mois précédent", nextMonthLabel = "Mois suivant", defaultMonth = day(2031, 3, 1), onMonthChange = { months += it }) }
        onNodeWithContentDescription("Friday, February 28, 2031").performClick()
        onNodeWithText("February 2031").assertExists()
        assertEquals(listOf(day(2031, 2, 1)), months)
    }

    @Test
    fun boundsDisableTheDaysAndNavigationBeyondThem() = runComposeUiTest {
        setContent {
            Calendar(previousMonthLabel = "Mois précédent", nextMonthLabel = "Mois suivant", defaultMonth = day(2031, 3, 1), minDate = day(2031, 3, 5), maxDate = day(2031, 4, 2))
        }
        onNodeWithContentDescription("Mois précédent").assertIsNotEnabled()
        onNodeWithContentDescription("Mois suivant").assertIsEnabled()
        onNodeWithContentDescription("Tuesday, March 4, 2031").assertIsNotEnabled()
        onNodeWithContentDescription("Wednesday, March 5, 2031").assertIsEnabled()
    }

    @Test
    fun labelsFollowTheLocale() = runComposeUiTest {
        setContent { Calendar(previousMonthLabel = "Mois précédent", nextMonthLabel = "Mois suivant", defaultMonth = day(2031, 3, 1), locale = "de-DE") }
        onNodeWithText("März 2031").assertExists()
        onNodeWithContentDescription("Montag").assertExists()
        // The de-DE week opens on Monday, so the grid starts on February 24.
        onNodeWithContentDescription("Montag, 24. Februar 2031").assertExists()
        onNodeWithContentDescription("Montag, 10. März 2031").assertExists()
    }
}
