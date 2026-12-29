package com.fullstackds.focus

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.isShiftPressed
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import com.fullstackds.date.FsdsDate
import com.fullstackds.date.FsdsDateGridDay
import com.fullstackds.date.FsdsDateGridState
import java.time.LocalDate
import java.util.Date

/** Use calendar arithmetic, including at DST transitions and the last day of a month. */
internal fun moveDay(
    from: LocalDate,
    key: Key,
    shift: Boolean,
    rtl: Boolean,
    weekOffset: Int,
    minimum: LocalDate?,
    maximum: LocalDate?,
): LocalDate? {
    val target = when (key) {
        Key.DirectionLeft -> from.plusDays(if (rtl) 1 else -1)
        Key.DirectionRight -> from.plusDays(if (rtl) -1 else 1)
        Key.DirectionUp -> from.minusWeeks(1)
        Key.DirectionDown -> from.plusWeeks(1)
        Key.MoveHome -> from.minusDays(weekOffset.toLong())
        Key.MoveEnd -> from.plusDays(6L - weekOffset)
        Key.PageUp -> from.minusMonths(if (shift) 12 else 1)
        Key.PageDown -> from.plusMonths(if (shift) 12 else 1)
        else -> return null
    }
    return target.coerceIn(minimum, maximum)
}

/**
 * Attach the returned modifier before each day's selectable focus target.
 * The week column comes from the locale-ordered grid, independent of visual RTL.
 */
@Composable
internal fun rememberDateGridFocus(
    grid: FsdsDateGridState,
    minDate: Date?,
    maxDate: Date?,
    showMonth: (Date) -> Unit,
    select: (FsdsDateGridDay) -> Unit,
): (FsdsDateGridDay, Int) -> Modifier {
    val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
    var anchor by remember { mutableStateOf<String?>(null) }
    var pending by remember { mutableStateOf<LocalDate?>(null) }
    val requester = remember { FocusRequester() }
    val enabled = grid.weeks.flatMap { it.days }.filter { !it.outsideMonth && !it.disabled }
    val requested = pending
    val destination = requested?.let { date -> enabled.find { it.key == date.toString() } }
    val stop = destination ?: enabled.find { it.key == anchor }
        ?: enabled.find { it.selected } ?: enabled.find { it.isToday } ?: enabled.firstOrNull()

    // The first committed grid resolves the request. Refusing a controlled
    // month must not leave a request that can steal focus on a later render.
    LaunchedEffect(requested) {
        if (requested != null) {
            if (destination != null) {
                anchor = destination.key
                requester.requestFocus()
            }
            pending = null
        }
    }

    return { day, column ->
        if (day.key != stop?.key) {
            Modifier.focusProperties { canFocus = false }
        } else {
            Modifier.focusRequester(requester)
                .onFocusChanged { if (it.isFocused) anchor = day.key }
                .onPreviewKeyEvent { event ->
                    if (event.key == Key.Enter || event.key == Key.Spacebar) {
                        if (event.type == KeyEventType.KeyDown) select(day)
                        true
                    } else {
                        val from = FsdsDate.dayOf(day.date)
                        val target = moveDay(
                            from, event.key, event.isShiftPressed, rtl, column,
                            minDate?.let(FsdsDate::dayOf), maxDate?.let(FsdsDate::dayOf),
                        )
                        if (target != null && event.type == KeyEventType.KeyDown && target != from) {
                            pending = target
                            if (target.withDayOfMonth(1) != from.withDayOfMonth(1)) {
                                showMonth(Date.from(target.atStartOfDay(FsdsDate.zone).toInstant()))
                            }
                        }
                        target != null
                    }
                }
        }
    }
}
