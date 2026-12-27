package com.fullstackds.focus

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.selectable
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.*
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.fullstackds.date.FsdsDate
import com.fullstackds.date.FsdsDateGrid
import java.time.LocalDate
import java.util.Date
import kotlin.test.Test
import kotlin.test.assertEquals

@OptIn(ExperimentalTestApi::class)
class DateGridFocusTest {
    private fun date(iso: String) = Date.from(LocalDate.parse(iso).atStartOfDay(FsdsDate.zone).toInstant())

    @Test
    fun calendarArithmeticClampsShortMonthsYearsAndBounds() {
        fun move(iso: String, key: Key, shift: Boolean = false) =
            moveDay(LocalDate.parse(iso), key, shift, false, 0, null, null)?.toString()
        assertEquals("2032-02-29", move("2032-01-31", Key.PageDown))
        assertEquals("2031-02-28", move("2032-02-29", Key.PageUp, true))
        assertEquals("2033-02-28", move("2032-02-29", Key.PageDown, true))
        assertEquals(null, move("2032-02-29", Key.Tab))
        val day = LocalDate.parse("2031-03-10")
        assertEquals(day.plusDays(2), moveDay(day, Key.DirectionDown, false, false, 1, null, day.plusDays(2)))
        assertEquals(day, moveDay(day, Key.DirectionUp, false, false, 1, day, null))
    }

    @Test
    fun entrySkipsUnavailableDaysWithoutSuppressingTheirEnabledNeighbors() = runComposeUiTest {
        var minimum by mutableStateOf(date("2031-03-05"))
        val selected = mutableListOf<String>()
        setContent {
            val grid = FsdsDateGrid.compute(
                listOf(date("2031-03-03")), date("2031-03-01"), false, "fr-FR",
                minDate = minimum, today = LocalDate.parse("2031-03-12"),
            )
            val focus = rememberDateGridFocus(grid, minimum, null, { error("Unexpected month") }, { error("Unexpected key activation") })
            Column {
                Box(Modifier.testTag("start").size(12.dp).selectable(false) {})
                for (week in grid.weeks) {
                    Row {
                        week.days.forEachIndexed { column, day ->
                            Box(Modifier.testTag(day.key).size(12.dp).then(focus(day, column))
                                .selectable(day.selected, enabled = !day.disabled) { selected.add(day.key) })
                        }
                    }
                }
                Box(Modifier.testTag("end").size(12.dp).selectable(false) {})
            }
        }
        fun press(key: Key, expected: String, reverse: Boolean = false) {
            onRoot().performKeyInput {
                if (reverse) keyDown(Key.ShiftLeft)
                pressKey(key)
                if (reverse) keyUp(Key.ShiftLeft)
            }
            waitForIdle()
            onNodeWithTag(expected).assertIsFocused()
        }
        press(Key.Tab, "start")
        press(Key.Tab, "2031-03-12")
        press(Key.MoveHome, "2031-03-10")
        press(Key.MoveEnd, "2031-03-16")
        press(Key.Tab, "end")
        runOnIdle { minimum = date("2031-03-18") }
        press(Key.Tab, "2031-03-18", reverse = true)
        press(Key.Tab, "end")
        onNodeWithTag("2031-03-19").performTouchInput { click() }
        waitForIdle()
        assertEquals(listOf("2031-03-19"), selected)
        runOnIdle { minimum = date("2031-04-01") }
        onNodeWithTag("2031-04-01").assertIsEnabled()
        press(Key.Tab, "start", reverse = true)
    }

    @Test
    fun keyboardFocusFollowsCommittedMonthsAndExpiresOnRefusal() = runComposeUiTest {
        var month by mutableStateOf(date("2031-03-01"))
        var accept = false
        var rtl by mutableStateOf(false)
        var disabled by mutableStateOf(false)
        val events = mutableListOf<String>()
        setContent {
            CompositionLocalProvider(LocalLayoutDirection provides if (rtl) LayoutDirection.Rtl else LayoutDirection.Ltr) {
                val min = date("2031-03-05")
                val grid = FsdsDateGrid.compute(
                    listOf(date("2031-03-10")), month, false, "en-US", minDate = min,
                    disabled = disabled, today = LocalDate.parse("2031-03-12"),
                )
                val focus = rememberDateGridFocus(grid, min, null, { target ->
                    events.add("month " + FsdsDate.dayOf(target))
                    if (accept) month = target
                }, { events.add("select " + it.key) })
                Column {
                    Box(Modifier.testTag("before").size(12.dp).selectable(false) {})
                    for (week in grid.weeks) {
                        Row {
                            week.days.forEachIndexed { column, day ->
                                Box(Modifier.testTag(day.key).size(12.dp).then(focus(day, column))
                                    .selectable(day.selected, enabled = !day.disabled) {})
                            }
                        }
                    }
                    Box(Modifier.testTag("after").size(12.dp).selectable(false) {})
                }
            }
        }
        fun stroke(key: Key, tag: String, shift: Boolean = false) {
            onRoot().performKeyInput {
                if (shift) keyDown(Key.ShiftLeft)
                pressKey(key)
                if (shift) keyUp(Key.ShiftLeft)
            }
            waitForIdle()
            onNodeWithTag(tag).assertIsFocused()
            println("KEY $key focus=$tag events=$events")
        }
        stroke(Key.Tab, "before")
        stroke(Key.Tab, "2031-03-10")
        stroke(Key.DirectionRight, "2031-03-11")
        stroke(Key.DirectionDown, "2031-03-18")
        stroke(Key.MoveHome, "2031-03-16")
        stroke(Key.MoveEnd, "2031-03-22")
        stroke(Key.PageDown, "2031-03-22")
        assertEquals(listOf("month 2031-04-22"), events)
        stroke(Key.PageUp, "2031-03-05", shift = true)
        stroke(Key.DirectionLeft, "2031-03-05")
        stroke(Key.Tab, "after")
        runOnIdle { month = date("2031-04-01") }
        waitForIdle()
        onNodeWithTag("after").assertIsFocused()
        stroke(Key.Tab, "2031-04-01", shift = true)
        runOnIdle { accept = true; rtl = true }
        stroke(Key.DirectionLeft, "2031-04-02")
        stroke(Key.DirectionRight, "2031-04-01")
        stroke(Key.DirectionUp, "2031-03-25")
        stroke(Key.PageDown, "2031-04-25")
        onRoot().performKeyInput {
            pressKey(Key.DirectionRight)
            pressKey(Key.DirectionRight)
        }
        waitForIdle()
        onNodeWithTag("2031-04-23").assertIsFocused()
        stroke(Key.DirectionLeft, "2031-04-24")
        stroke(Key.DirectionLeft, "2031-04-25")
        stroke(Key.Enter, "2031-04-25")
        stroke(Key.Spacebar, "2031-04-25")
        assertEquals(listOf("month 2031-04-22", "month 2031-03-25", "month 2031-04-25",
            "select 2031-04-25", "select 2031-04-25"), events)
        stroke(Key.Tab, "after")
        runOnIdle { disabled = true }
        stroke(Key.Tab, "before", shift = true)
    }
}
