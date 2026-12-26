extends Control
var rows: Array = []
var failed := false
func check(condition: bool, message: String) -> void:
	if not condition:
		failed = true
		push_error(message)

func make_control(component: String):
	var scene = load("res://addons/full_stack_ds/components/%s/%s.tscn" % [component, component])
	return scene.instantiate()

func input_key(code: Key, character: String = "") -> void:
	for pressed in [true, false]:
		var event := InputEventKey.new()
		event.pressed = pressed
		event.keycode = code
		event.unicode = character.unicode_at(0) if character else 0
		get_viewport().push_input(event)
	await get_tree().process_frame
	await get_tree().process_frame

func verify_input_editor() -> void:
	var field = make_control("Input")
	add_child(field)
	await get_tree().process_frame
	field.set_contract_prop("value", "owned")
	var requests: Array[String] = []
	var owners: Array[String] = []
	var accept := func(next: String) -> void:
		owners.append(field.get_contract_prop("value"))
		requests.append(next)
		field.set_contract_prop("value", next)
	field.value_requested.connect(accept)
	field.grab_focus()
	field.edit()
	field.caret_column = 5
	await get_tree().process_frame
	var expected: Array[String] = []
	for step in [
		[KEY_C, "c", "ownedc", 6],
		[KEY_D, "d", "ownedcd", 7],
		["undo", "", "ownedc", 6],
		["redo", "", "ownedcd", 7],
		[KEY_BACKSPACE, "", "ownedc", 6],
		[KEY_X, "x", "owxnedc", 3],
		[KEY_Y, "y", "owxynedc", 4],
		[KEY_Z, "z", "ozynedc", 2],
		[KEY_E, "é", "ozéynedc", 3],
	]:
		match step[0]:
			"undo", "redo":
				field.menu_option(LineEdit.MENU_UNDO if step[0] == "undo" else LineEdit.MENU_REDO)
				await get_tree().process_frame
			_:
				if step[0] == KEY_X:
					field.caret_column = 2
				if step[0] == KEY_Z:
					field.select(1, 3)
					field.caret_column = 3
				await input_key(step[0], step[1])
		expected.append(step[2])
		print("EDITOR ", JSON.stringify([field.text, field.caret_column, field.has_focus(), requests, owners]))
		check(field.has_focus() and field.text == step[2] and field.caret_column == step[3], "Native edit failed at " + step[2])
		check(field.get_contract_prop("value") == step[2] and requests == expected, "Controlled requests diverged at " + step[2])
		check(owners == ["owned"] + expected.slice(0, -1), "Owner changed before accepting " + step[2])
	field.value_requested.disconnect(accept)
	field.value_requested.connect(func(next: String) -> void: requests.append(next))
	field.set_contract_prop("value", "reset")
	field.caret_column = 5
	await input_key(KEY_A, "a")
	expected.append("reseta")
	check(field.text == "reset" and field.get_contract_prop("value") == "reset" and requests == expected, "Refused input or silent reset failed")
	check(field.caret_column == 5, "Refused append lost the caret")
	field.caret_column = 2
	await input_key(KEY_X, "x")
	expected.append("rexset")
	check(field.text == "reset" and field.caret_column == 2 and requests == expected, "Refusal lost the insertion point")
	field.value_requested.connect(func(_next: String) -> void: field.set_contract_prop("value", "normalized"), CONNECT_ONE_SHOT)
	await input_key(KEY_Y, "y")
	expected.append("reyset")
	check(field.text == "normalized" and field.get_contract_prop("value") == "normalized" and requests == expected, "Owner rewrite lost or echoed")
	field.set_contract_prop("value", "reset")
	field.set_contract_prop("disabled", true)
	await input_key(KEY_B, "b")
	check(not field.has_focus() and field.text == "reset" and requests == expected, "Disabled input changed")
	field.queue_free()
	await get_tree().process_frame

func _ready() -> void:
	await verify_input_editor()
	var trace = JSON.parse_string(FileAccess.get_file_as_string("res://traces.json"))
	for case in trace.cases:
		var control = make_control(case.component)
		add_child(control)
		control.controlled = case.get("controlled", false)
		if case.component in ["Accordion", "Tabs"]:
			control.collapsible = true
			for key in ["a", "b", "locked"]:
				var body := Label.new()
				body.text = "Panel " + key
				control.add_item(key, key, body, key == "locked")
		var states: Array = []
		for command in case.commands:
			match command.op:
				"activate": control.activate(command.get("value", ""))
				"disable": control.disabled = true
				"commit": control.value = command.value
			states.append(control.value)
		check(states == case.expected, "Trace mismatch: " + case.id)
		rows.append({"id":case.id,"states":states})
		control.queue_free()
		await get_tree().process_frame
	var probe = make_control("TokenProbe")
	add_child(probe)
	check(probe.theme.get_color("font_color", "Button").is_equal_approx(Color("#123456")), "Changed token did not reach Theme")
	probe.queue_free()
	var prose = make_control("Text")
	add_child(prose)
	prose.content = "Parity sentence"
	prose.variant = "display"
	check(prose.rendered is Label, "Static text did not create a Label")
	if prose.rendered is Label:
		check(prose.rendered.text == "Parity sentence", "Text content was not rendered")
		check(prose.rendered.get_theme_font_size("font_size") == 60, "Display typography did not render at its token size")
		var display_font = prose.rendered.get_theme_font("font")
		check(display_font is FontVariation and display_font.base_font is SystemFont and display_font.base_font.font_weight == 700, "Display font weight did not reach rendered label")
	prose.variant = "caption"
	check(prose.rendered is Label, "Text variant update lost its rendered Label")
	if prose.rendered is Label:
		check(prose.rendered.get_theme_font_size("font_size") == 12, "Caption typography did not change the rendered size")
		check(prose.rendered.get_theme_font("font") is SystemFont and prose.rendered.get_theme_font("font").font_weight == 400, "Caption font weight did not reach rendered label")
		check(prose.rendered.get_theme_constant("line_spacing") == 2, "Caption line height did not reach rendered label")
	rows.append({"id":"text-variant","displayPx":60,"captionPx":12})
	prose.queue_free()
	var divider = make_control("Divider")
	add_child(divider)
	check(divider.rendered is ColorRect, "Rule did not create a rendered rectangle")
	if divider.rendered is ColorRect:
		check(divider.rendered.color.is_equal_approx(Color("#d0d0d0")), "Divider color did not reach rendered rule")
		check(is_equal_approx(divider.rendered.custom_minimum_size.y, 1.0), "Horizontal rule thickness mismatch")
		check(divider.host is MarginContainer and divider.host.get_theme_constant("margin_top") == 8, "Horizontal rule spacing mismatch")
	divider.orientation = "vertical"
	divider.thickness = "4px"
	check(divider.rendered is ColorRect, "Vertical rule update lost its rendered rectangle")
	if divider.rendered is ColorRect:
		check(is_equal_approx(divider.rendered.custom_minimum_size.x, 4.0), "Vertical rule thickness mismatch")
	divider.thickness = "0.5px"
	check(divider.rendered is ColorRect, "Fractional rule update lost its rendered rectangle")
	if divider.rendered is ColorRect:
		check(is_equal_approx(divider.rendered.custom_minimum_size.x, 0.5), "Fractional rule thickness was clamped")
	divider.thickness = "0px"
	check(divider.rendered is ColorRect, "Zero-width rule update lost its rendered rectangle")
	if divider.rendered is ColorRect:
		check(is_equal_approx(divider.rendered.custom_minimum_size.x, 0.0), "Zero-width rule thickness was clamped")
	rows.append({"id":"rule-orientation","verticalPx":4})
	divider.queue_free()
	var tall_frame := Control.new()
	tall_frame.size = Vector2(200, 80)
	add_child(tall_frame)
	var tall_rule = make_control("Divider")
	tall_frame.add_child(tall_rule)
	tall_rule.size = Vector2(200, 80)
	tall_rule.orientation = "vertical"
	tall_rule.thickness = "4px"
	for i in range(2): await get_tree().process_frame
	check(tall_rule.rendered is ColorRect, "Sized vertical rule did not create a rendered rectangle")
	if tall_rule.rendered is ColorRect:
		check(is_equal_approx(tall_rule.rendered.size.x, 4.0), "Vertical rule stretched across its container")
		check(is_equal_approx(tall_rule.rendered.size.y, 80.0), "Vertical rule did not stretch along its container")
	rows.append({"id":"rule-sized-layout","widthPx":tall_rule.rendered.size.x,"heightPx":tall_rule.rendered.size.y})
	tall_frame.queue_free()
	var changed_rule = make_control("RuleProbe")
	add_child(changed_rule)
	check(changed_rule.rendered is ColorRect, "Changed-token rule did not create a rendered rectangle")
	if changed_rule.rendered is ColorRect:
		check(changed_rule.rendered.color.is_equal_approx(Color("#123456")), "Changed token did not reach rendered rule")
	rows.append({"id":"rule-token","color":"#123456"})
	changed_rule.queue_free()
	var action = make_control("Button")
	add_child(action)
	action.content = "Activate"
	action.aria_label = "Activate item"
	action.title = "Opens the item"
	var calls := [0]
	action.activated.connect(func(): calls[0] += 1)
	check(action.rendered is Button and action.rendered.text == "Activate", "Action text was not rendered")
	check(action.rendered.accessibility_name == "Activate item", "Action accessible name did not reach Button")
	check(action.rendered.tooltip_text == "Opens the item", "Action title did not reach Button tooltip")
	check(action.rendered.get_theme_stylebox("normal") is StyleBoxFlat, "Action style did not reach Button")
	check(action.rendered.get_theme_stylebox("normal").bg_color.is_equal_approx(Color("#0566fe")), "Action default background mismatch")
	check(action.rendered.get_theme_stylebox("hover").bg_color.is_equal_approx(Color("#034fd6")), "Action hover token did not reach native state")
	check(action.rendered.get_theme_stylebox("pressed").bg_color.is_equal_approx(Color("#013ab0")), "Action pressed token did not reach native state")
	check(action.rendered.get_theme_stylebox("disabled").bg_color.is_equal_approx(Color("#b8b8b8")), "Action disabled token did not reach native state")
	action.rendered.pressed.emit()
	check(calls[0] == 1, "Action did not emit exactly one activation")
	action.rendered.grab_focus()
	var press := InputEventAction.new()
	press.action = "ui_accept"
	press.pressed = true
	Input.parse_input_event(press)
	await get_tree().process_frame
	var release := InputEventAction.new()
	release.action = "ui_accept"
	release.pressed = false
	Input.parse_input_event(release)
	await get_tree().process_frame
	check(calls[0] == 2, "Focused action did not activate once from ui_accept")
	action.variant = "secondary"
	check(action.rendered.get_theme_stylebox("normal").bg_color.is_equal_approx(Color("#fafafa")), "Action intent did not change background")
	check(action.rendered.get_theme_color("font_color").is_equal_approx(Color("#141414")), "Action intent did not change foreground")
	action.size_axis = "large"
	check(action.rendered.get_theme_font_size("font_size") == 18, "Action size did not change text geometry")
	check(is_equal_approx(action.rendered.custom_minimum_size.y, 48), "Action size did not change minimum height")
	action.token_overrides = {"button.color.background.default":"#123456"}
	check(action.rendered.get_theme_stylebox("normal").bg_color.is_equal_approx(Color("#123456")), "Action token override did not reach rendered Button")
	action.token_overrides = {"button.color.background.default":"#123456", "background-color":"#456789"}
	check(action.rendered.get_theme_stylebox("normal").bg_color.is_equal_approx(Color("#456789")), "Action property override did not outrank token override")
	action.token_overrides = {"button.color.background.default":"#123456", "background-color":"#456789", "button.design.root.background.fill":"#654321"}
	check(action.rendered.get_theme_stylebox("normal").bg_color.is_equal_approx(Color("#654321")), "Action design-slot override did not outrank property and token overrides")
	action.token_overrides = {"button.color.background.default":"#123456"}
	action.loading = true
	check(action.rendered.disabled and action.rendered.text.is_empty() and action.loading_indicator.visible, "Loading did not replace and suppress action")
	action.rendered.pressed.emit()
	check(calls[0] == 2, "Loading action activated")
	action.loading = false
	action.disabled = true
	action.rendered.pressed.emit()
	check(calls[0] == 2 and action.rendered.disabled, "Disabled action activated")
	rows.append({"id":"action-content","activations":calls[0],"largePx":18,"tokenColor":"#123456","precedence":["design-slot","property","token"]})
	action.queue_free()
	var defaulted_action = make_control("DefaultedAction")
	add_child(defaulted_action)
	check(defaulted_action.disabled and defaulted_action.loading, "Authored action defaults did not initialize native state")
	check(defaulted_action.rendered.disabled and defaulted_action.loading_indicator.visible, "Authored action defaults did not reach rendered control")
	defaulted_action.disabled = false
	defaulted_action.loading = false
	check(not defaulted_action.rendered.disabled and not defaulted_action.loading_indicator.visible, "Explicit consumer values did not override authored defaults")
	rows.append({"id":"action-defaults","initialDisabled":true,"initialLoading":true,"consumerOverride":true})
	defaulted_action.queue_free()
	var card_preview = make_control("Card")
	card_preview.position = Vector2(650, 24)
	card_preview.custom_minimum_size.x = 250
	add_child(card_preview)
	var composed_title = make_control("Text")
	card_preview.get_part("header").add_child(composed_title)
	composed_title.content = "Composed heading"
	composed_title.variant = "headline"
	var composed_body = make_control("Text")
	card_preview.get_part("content").add_child(composed_body)
	composed_body.content = "Retained native content"
	var composed_badge = make_control("Badge")
	card_preview.get_part("badge").add_child(composed_badge)
	composed_badge.content = "Ready"
	composed_badge.intent = "danger"
	composed_badge.size_axis = "lg"
	var glyph := ColorRect.new()
	glyph.color = Color("#123456")
	glyph.custom_minimum_size = Vector2(10, 10)
	composed_badge.get_part("icon").add_child(glyph)
	var composed_action = make_control("Button")
	card_preview.get_part("actions").add_child(composed_action)
	composed_action.content = "Use item"
	var composed_calls := [0]
	composed_action.activated.connect(func(): composed_calls[0] += 1)
	var title_id = composed_title.get_instance_id()
	var badge_id = composed_badge.get_instance_id()
	var action_id = composed_action.get_instance_id()
	var glyph_id = glyph.get_instance_id()
	check(card_preview.chrome.get_theme_stylebox("panel").content_margin_left == 16, "Card default padding did not reach native stylebox")
	card_preview.density = "inset"
	check(card_preview.chrome.get_theme_stylebox("panel").content_margin_left == 8, "Card density did not change native padding")
	check(card_preview._properties("root", card_preview._active_rules()).color == "#141414", "A child-part token override leaked into Card root color")
	card_preview.token_overrides = {"card.color.background.default":"#123456"}
	check(card_preview.chrome.get_theme_stylebox("panel").bg_color.is_equal_approx(Color("#123456")), "Card token override did not reach native stylebox")
	card_preview.token_overrides = {"card.color.background.default":"#123456", "background-color":"#456789"}
	check(card_preview.chrome.get_theme_stylebox("panel").bg_color.is_equal_approx(Color("#456789")), "Card property override did not outrank token override")
	card_preview.token_overrides = {"card.color.background.default":"#123456", "background-color":"#456789", "card.design.root.background.fill":"#654321"}
	check(card_preview.chrome.get_theme_stylebox("panel").bg_color.is_equal_approx(Color("#654321")), "Card design slot did not outrank property and token overrides")
	card_preview.token_overrides = {"card.color.background.default":"#123456"}
	check(card_preview.get_part("header").get_child(0).get_instance_id() == title_id, "Card restyle replaced title content")
	check(card_preview.get_part("badge").get_child(0).get_instance_id() == badge_id, "Card restyle replaced Badge")
	check(card_preview.get_part("actions").get_child(0).get_instance_id() == action_id, "Card restyle replaced action")
	check(composed_badge.get_part("icon").get_child(0).get_instance_id() == glyph_id, "Badge restyle replaced composed icon")
	check(composed_badge.chrome.get_theme_stylebox("panel").bg_color.is_equal_approx(Color("#fac2c2")), "Badge danger intent did not change native background")
	composed_badge.intent = "success"
	check(composed_badge.chrome.get_theme_stylebox("panel").bg_color.is_equal_approx(Color("#b3dba7")), "Badge intent update did not change native background")
	composed_badge.intent = "danger"
	check(composed_badge.get_part("icon").get_child(0).get_instance_id() == glyph_id, "Badge intent update replaced composed icon")
	check(composed_badge.content_label.text == "Ready" and composed_badge.content_label.get_theme_font_size("font_size") == 14, "Badge content or large typography did not render")
	check(is_equal_approx(composed_badge.chrome.custom_minimum_size.y, 32), "Badge large minimum height did not render")
	composed_badge.token_overrides = {"badge.color.background.default":"#654321"}
	check(composed_badge.chrome.get_theme_stylebox("panel").bg_color.is_equal_approx(Color("#654321")), "Badge token override did not reach native background")
	composed_action.rendered.pressed.emit()
	check(composed_calls[0] == 1, "Nested action did not reach consumer exactly once")
	check(composed_title.content == "Composed heading" and composed_body.content == "Retained native content", "Card restyle lost nested Text state")
	rows.append({"id":"composed-parts","titleRetained":true,"badgeRetained":true,"actionRetained":true,"actionCalls":composed_calls[0],"insetPadding":8,"badgeLargePx":14,"precedence":["design-slot","property","token"]})
	var plain_badge = make_control("Badge")
	add_child(plain_badge)
	plain_badge.content = "Plain"
	var icon_panel = plain_badge.get_node("Chrome/Body/Part_icon")
	var content_panel = plain_badge.get_node("Chrome/Body/Part_content")
	var plain_label_id = plain_badge.content_label.get_instance_id()
	check(not icon_panel.visible and content_panel.visible, "Badge without an icon reserved an icon layout host")
	var transient_icon := ColorRect.new()
	transient_icon.custom_minimum_size = Vector2(10, 10)
	plain_badge.get_part("icon").add_child(transient_icon)
	check(icon_panel.visible, "Adding an icon did not reveal its persistent host")
	plain_badge.get_part("icon").remove_child(transient_icon)
	transient_icon.free()
	await get_tree().process_frame
	check(not icon_panel.visible and plain_badge.content_label.get_instance_id() == plain_label_id, "Removing an icon retained spacing or replaced content")
	var badge_icon_hidden = not icon_panel.visible
	plain_badge.queue_free()
	var sparse_card = make_control("Card")
	add_child(sparse_card)
	var sparse_header := Label.new()
	sparse_header.text = "Heading"
	sparse_card.get_part("header").add_child(sparse_header)
	var sparse_action := Button.new()
	sparse_action.text = "Action"
	sparse_card.get_part("actions").add_child(sparse_action)
	await get_tree().process_frame
	var visible_parts := 0
	for part in sparse_card.configuration.parts:
		if sparse_card.get_node("Chrome/Body/Part_%s" % part).visible:
			visible_parts += 1
	var header_panel = sparse_card.get_node("Chrome/Body/Part_header")
	var actions_panel = sparse_card.get_node("Chrome/Body/Part_actions")
	var actual_gap = actions_panel.position.y - header_panel.position.y - header_panel.size.y
	check(visible_parts == 2 and is_equal_approx(actual_gap, sparse_card.body.get_theme_constant("separation")), "Sparse Card reserved gaps for empty parts")
	rows.append({"id":"optional-part-layout","badgeIconHidden":badge_icon_hidden,"cardVisibleParts":visible_parts,"cardGap":actual_gap})
	sparse_card.queue_free()
	var saved_card = load("res://composed-roundtrip.tscn").instantiate()
	saved_card.position = Vector2(650, 410)
	saved_card.custom_minimum_size.x = 250
	add_child(saved_card)
	var saved_badge = saved_card.get_part("badge").get_node("Badge")
	var saved_action = saved_card.get_part("actions").get_node("Button")
	var saved_glyph = saved_badge.get_part("icon").get_node_or_null("SavedGlyph")
	check(saved_card.get_part("header").get_node("Text").content == "Saved heading" and saved_badge.content == "Saved status" and saved_glyph != null, "Serialized composite content did not render after reload")
	var saved_calls := [0]
	saved_action.activated.connect(func(): saved_calls[0] += 1)
	saved_action.rendered.pressed.emit()
	check(saved_calls[0] == 1, "Reloaded nested action did not reach the consumer exactly once")
	saved_card.token_overrides = {"card.color.background.default":"#334455"}
	check(saved_card.chrome.get_theme_stylebox("panel").bg_color.is_equal_approx(Color("#334455")), "Reloaded Card token override did not reach native stylebox")
	rows.append({"id":"saved-composed","actionCalls":saved_calls[0],"iconRetained":saved_glyph != null})
	var passive = load("res://passive-roundtrip.tscn").instantiate()
	passive.position = Vector2(650, 640)
	add_child(passive)
	check(load("res://verification/passive.gd").serialized_settings_match(passive), "Passive nondefault settings did not survive scene save/load")
	var saved_text = passive.get_node("SavedText")
	for i in range(3): await get_tree().process_frame
	check(saved_text.rendered is Label, "Reloaded Text did not create a Label")
	check(saved_text.rendered.text == "SAVED MIXED CASE SENTENCE TOO LONG FOR ONE NARROW LINE", "Reloaded uppercase transform did not render")
	check(saved_text.rendered.horizontal_alignment == HORIZONTAL_ALIGNMENT_RIGHT, "Reloaded Text alignment did not reach Label")
	check(saved_text.rendered.get_theme_font_size("font_size") == 18, "Reloaded size axis did not override headline typography")
	var saved_font = saved_text.rendered.get_theme_font("font")
	check(saved_font is FontVariation and saved_font.base_font.font_weight == 600, "Reloaded weight axis did not override headline typography")
	check(saved_text.rendered.autowrap_mode == TextServer.AUTOWRAP_OFF and saved_text.rendered.text_overrun_behavior == TextServer.OVERRUN_TRIM_ELLIPSIS, "Reloaded truncation settings did not reach Label")
	var natural_width: float = saved_font.get_string_size(saved_text.rendered.text, HORIZONTAL_ALIGNMENT_LEFT, -1, 18).x
	check(natural_width > 220 and saved_text.rendered.size.x <= 220 and saved_text.rendered.get_line_count() == 1, "Truncated Text did not retain one constrained line shorter than its natural width")
	saved_text.align = "center"
	saved_text.transform = "lowercase"
	saved_text.truncate = false
	check(saved_text.rendered.text == "saved mixed case sentence too long for one narrow line" and saved_text.rendered.horizontal_alignment == HORIZONTAL_ALIGNMENT_CENTER, "Live Text transform/alignment update did not reach Label")
	check(saved_text.rendered.autowrap_mode == TextServer.AUTOWRAP_WORD_SMART and saved_text.rendered.text_overrun_behavior == TextServer.OVERRUN_NO_TRIMMING, "Disabling truncation retained one-line ellipsis settings")
	saved_text.transform = "none"
	check(saved_text.rendered.text == saved_text.content, "Clearing transform did not restore retained source content")
	saved_text.transform = "uppercase"
	saved_text.truncate = true
	var saved_horizontal = passive.get_node("SavedHorizontal")
	var saved_vertical = passive.get_node("SavedVertical")
	for i in range(3): await get_tree().process_frame
	check(saved_horizontal.rendered.size.is_equal_approx(Vector2(220, 4)), "Reloaded horizontal Divider did not fill width at custom thickness")
	check(saved_vertical.rendered.size.is_equal_approx(Vector2(4, 48)), "Reloaded vertical Divider did not fill height at custom thickness")
	check(saved_horizontal.host.get_theme_constant("margin_top") == 8 and saved_horizontal.host.get_theme_constant("margin_left") == 0, "Horizontal Divider spacing reached the wrong axis")
	check(saved_vertical.host.get_theme_constant("margin_left") == 8 and saved_vertical.host.get_theme_constant("margin_top") == 0, "Vertical Divider spacing reached the wrong axis")
	check(saved_horizontal.host.get_tooltip() == "Saved horizontal separator" and saved_vertical.host.get_tooltip() == "Saved vertical separator", "Reloaded Divider title did not reach native tooltip host")
	check(saved_horizontal.host.get_mouse_filter_with_override() == Control.MOUSE_FILTER_PASS and saved_vertical.host.get_mouse_filter_with_override() == Control.MOUSE_FILTER_PASS, "Titled Divider host cannot receive tooltip hover")
	check(saved_horizontal.rendered.mouse_filter == Control.MOUSE_FILTER_IGNORE and saved_vertical.rendered.mouse_filter == Control.MOUSE_FILTER_IGNORE, "Divider paint captured tooltip hover")
	rows.append({"id":"saved-passive","textNaturalWidth":natural_width,"textWidth":saved_text.rendered.size.x,"horizontalSize":[saved_horizontal.rendered.size.x,saved_horizontal.rendered.size.y],"verticalSize":[saved_vertical.rendered.size.x,saved_vertical.rendered.size.y]})
	var column := VBoxContainer.new()
	column.position = Vector2(24, 24)
	column.size.x = 580
	column.add_theme_constant_override("separation", 16)
	add_child(column)
	var heading := Label.new()
	heading.text = "Full Stack DS · Godot comparison"
	column.add_child(heading)
	var action_preview = null
	for component in ["Switch", "Accordion", "Tabs", "Popover", "Text", "Divider", "Button"]:
		var control = make_control(component)
		if component == "Text":
			var text_panel := PanelContainer.new()
			var text_surface := StyleBoxFlat.new()
			text_surface.bg_color = Color("#f7f7f7")
			text_surface.content_margin_left = 12
			text_surface.content_margin_right = 12
			text_surface.content_margin_top = 8
			text_surface.content_margin_bottom = 8
			text_panel.add_theme_stylebox_override("panel", text_surface)
			column.add_child(text_panel)
			text_panel.add_child(control)
			control.content = "Contract-projected text"
			control.variant = "headline"
		else:
			column.add_child(control)
		if component == "Button":
			control.content = "Contract-derived action"
			control.token_overrides = {"button.color.background.default":"#123456"}
			action_preview = control
		if component in ["Accordion", "Tabs"]:
			for key in ["Overview", "Inventory"]:
				var body := Label.new()
				body.text = "Your " + key.to_lower() + " content."
				control.add_item(key, key, body)
		elif component == "Popover":
			var body := Label.new()
			body.text = "Shared contract, Godot scene tree."
			control.content.add_child(body)
		var expected := Color(control.configuration.theme_color)
		check(control.theme.get_color("font_color", "Button").is_equal_approx(expected), "Theme projection mismatch")
	var loading_preview = make_control("Button")
	column.add_child(loading_preview)
	loading_preview.content = "Loading action"
	loading_preview.loading = true
	check(loading_preview.loading_indicator.visible, "Loading preview lost its indeterminate affordance")
	for i in range(5): await get_tree().process_frame
	await RenderingServer.frame_post_draw
	var out := OS.get_environment("FSDS_ENGINE_OUT")
	if out.is_empty(): return
	var frame := get_viewport().get_texture().get_image()
	for rule in [saved_horizontal, saved_vertical]:
		var inside: Vector2 = rule.rendered.global_position + rule.rendered.size / 2.0
		var outside: Vector2 = inside + (Vector2(0, 5) if rule.orientation == "horizontal" else Vector2(5, 0))
		var rule_pixel: Color = frame.get_pixelv(Vector2i(inside))
		check(rule_pixel.is_equal_approx(Color("#d0d0d0")), "Reloaded " + rule.orientation + " Divider did not paint its token color")
		check(not frame.get_pixelv(Vector2i(outside)).is_equal_approx(Color("#d0d0d0")), "Reloaded " + rule.orientation + " Divider paint exceeded its custom thickness")
		rows.append({"id":"saved-rule-pixel-" + rule.orientation,"color":rule_pixel.to_html(false)})
	var pixel_point: Vector2 = action_preview.rendered.global_position + Vector2(action_preview.rendered.size.x / 2.0, 5)
	var painted: Color = frame.get_pixelv(Vector2i(pixel_point))
	check(painted.is_equal_approx(Color("#123456")), "Action token override did not paint expected viewport pixel")
	rows.append({"id":"action-pixel","color":painted.to_html(false)})
	var card_pixel: Color = frame.get_pixelv(Vector2i(card_preview.chrome.global_position + Vector2(5, 5)))
	check(card_pixel.is_equal_approx(Color("#123456")), "Card token override did not paint expected viewport pixel")
	rows.append({"id":"composite-pixel","color":card_pixel.to_html(false)})
	var badge_point: Vector2 = composed_badge.chrome.global_position + Vector2(composed_badge.chrome.size.x - 12, composed_badge.chrome.size.y / 2.0)
	var badge_pixel: Color = frame.get_pixelv(Vector2i(badge_point))
	check(badge_pixel.is_equal_approx(Color("#654321")), "Badge token override did not paint expected viewport pixel")
	rows.append({"id":"badge-pixel","color":badge_pixel.to_html(false)})
	var saved_pixel: Color = frame.get_pixelv(Vector2i(saved_card.chrome.global_position + Vector2(5, 5)))
	check(saved_pixel.is_equal_approx(Color("#334455")), "Reloaded Card token override did not paint expected viewport pixel")
	rows.append({"id":"saved-composed-pixel","color":saved_pixel.to_html(false)})
	# Disclosure family: structural ARIA projection, roving/manual focus and the
	# declared dismissal triggers. Each row exercises one realized behaviour on a
	# generated disclosure scene. Structural projection only — Godot's
	# accessibility tree is not populated, so these are not AT-delivery proofs.
	var disclosure_tabs = make_control("Tabs")
	add_child(disclosure_tabs)
	for key in ["a", "b", "c"]:
		var tab_body := Label.new()
		tab_body.text = "Tab " + key
		disclosure_tabs.add_item(key, key, tab_body)
	await get_tree().process_frame
	disclosure_tabs.activate("b")
	await get_tree().process_frame
	check(disclosure_tabs.items[1].button.get_meta("aria_selected", false), "Selected tab did not project aria-selected")
	check(not disclosure_tabs.items[0].button.get_meta("aria_selected", true), "Unselected tab kept aria-selected")
	disclosure_tabs.items[0].button.grab_focus()
	var next_key := InputEventKey.new()
	next_key.keycode = KEY_RIGHT
	next_key.physical_keycode = KEY_RIGHT
	next_key.pressed = true
	Input.parse_input_event(next_key)
	await get_tree().process_frame
	check(get_viewport().gui_get_focus_owner() == disclosure_tabs.items[1].button, "Roving focus did not advance horizontally")
	disclosure_tabs.items[2].button.grab_focus()
	Input.parse_input_event(next_key)
	await get_tree().process_frame
	check(get_viewport().gui_get_focus_owner() == disclosure_tabs.items[0].button, "Roving focus did not wrap")
	check(disclosure_tabs.value == "a", "Automatic activation did not follow the wrapped focus ring")
	rows.append({"id":"disclosure-roving-focus","advanced":"b","wrapped":"a"})
	disclosure_tabs.queue_free()
	await get_tree().process_frame

	var disclosure_accordion = make_control("Accordion")
	add_child(disclosure_accordion)
	for key in ["one", "two"]:
		var panel_body := Label.new()
		panel_body.text = "Panel " + key
		disclosure_accordion.add_item(key, key, panel_body)
	await get_tree().process_frame
	disclosure_accordion.activate("one")
	await get_tree().process_frame
	check(disclosure_accordion.items[0].button.get_meta("aria_expanded", false), "Expanded accordion item did not project aria-expanded")
	check(not disclosure_accordion.items[1].button.get_meta("aria_expanded", true), "Collapsed accordion item kept aria-expanded")
	disclosure_accordion.items[0].button.grab_focus()
	var down_key := InputEventKey.new()
	down_key.keycode = KEY_DOWN
	down_key.physical_keycode = KEY_DOWN
	down_key.pressed = true
	Input.parse_input_event(down_key)
	await get_tree().process_frame
	check(get_viewport().gui_get_focus_owner() == disclosure_accordion.items[1].button, "Manual focus did not advance vertically")
	rows.append({"id":"disclosure-aria-expanded","expanded":"one"})
	disclosure_accordion.queue_free()
	await get_tree().process_frame

	var disclosure_popover = make_control("Popover")
	add_child(disclosure_popover)
	await get_tree().process_frame
	disclosure_popover.value = "true"
	await get_tree().process_frame
	check(disclosure_popover.aria_expanded, "Open surface did not project aria-expanded")
	var outside := InputEventMouseButton.new()
	outside.button_index = MOUSE_BUTTON_LEFT
	outside.pressed = true
	outside.position = Vector2(4, 4)
	get_viewport().push_input(outside)
	await get_tree().process_frame
	check(disclosure_popover.value == "false", "Outside click did not dismiss the surface")
	check(not disclosure_popover.aria_expanded, "Dismissed surface kept aria-expanded")
	disclosure_popover.close_on_outside_click = false
	disclosure_popover.value = "true"
	await get_tree().process_frame
	get_viewport().push_input(outside)
	await get_tree().process_frame
	check(disclosure_popover.value == "true", "closeOnOutsideClick=false was not honoured")
	disclosure_popover.close_on_outside_click = true
	var cancel_key := InputEventKey.new()
	cancel_key.keycode = KEY_ESCAPE
	cancel_key.physical_keycode = KEY_ESCAPE
	cancel_key.pressed = true
	Input.parse_input_event(cancel_key)
	await get_tree().process_frame
	check(disclosure_popover.value == "false", "Escape did not dismiss the surface")
	rows.append({"id":"disclosure-dismissal","outsideClick":true,"gated":true,"escape":true})
	disclosure_popover.queue_free()
	await get_tree().process_frame

	# Projected control styles: the contract's unconditional typography is applied
	# to the native trigger and to the text the consumer mounts under an item body.
	var styled_accordion = make_control("Accordion")
	add_child(styled_accordion)
	var styled_body := Label.new()
	styled_body.text = "Styled body"
	styled_accordion.add_item("one", "One", styled_body)
	await get_tree().process_frame
	check(styled_accordion.trigger.get_theme_font_size("font_size") == 16, "Projected font size did not reach the trigger")
	check(styled_accordion.trigger.get_theme_color("font_color").is_equal_approx(Color("#141414")), "Projected text color did not reach the trigger")
	check(styled_accordion.items[0].button.get_theme_font_size("font_size") == 16, "Projected font size did not reach the item button")
	check(styled_body.get_theme_constant("line_spacing") == 29, "Projected content line height did not reach the item body text")
	rows.append({"id":"disclosure-style-projection","fontSize":16,"lineSpacing":29,"color":"#141414"})
	styled_accordion.queue_free()
	await get_tree().process_frame

	# Accessibility projection: the accessible name, the authored part relations
	# and the declared state-to-ARIA mapping on native controls. Structural
	# projection only — Godot's accessibility tree delivery is not verified here.
	var accessible_accordion = make_control("Accordion")
	add_child(accessible_accordion)
	accessible_accordion.label = "Sections"
	var accessible_body := Label.new()
	accessible_body.text = "Accessible body"
	accessible_accordion.add_item("one", "One", accessible_body)
	await get_tree().process_frame
	check(accessible_accordion.trigger.accessibility_name == "Sections", "Accessible name did not project onto the trigger")
	check(accessible_accordion.trigger.accessibility_controls_nodes.size() == 1, "aria-controls relation did not wire to the item content")
	check(accessible_accordion.items[0].body.accessibility_labeled_by_nodes.size() == 1, "aria-labelledby relation did not wire from the content")
	var accessible_focus: StyleBox = accessible_accordion.trigger.get_theme_stylebox("focus")
	check(accessible_focus is StyleBoxFlat, "Focus ring did not project a focus StyleBox")
	if accessible_focus is StyleBoxFlat:
		check(accessible_focus.border_width_left == 2, "Focus ring width did not reach the native StyleBox")
		check(accessible_focus.border_color.is_equal_approx(Color("#0566fe")), "Focus ring colour did not reach the native StyleBox")
	var accessible_tabs = make_control("Tabs")
	add_child(accessible_tabs)
	for key in ["a", "b"]:
		var tab_body := Label.new()
		tab_body.text = "Tab " + key
		accessible_tabs.add_item(key, key, tab_body)
	await get_tree().process_frame
	accessible_tabs.activate("b")
	await get_tree().process_frame
	check(accessible_tabs.items[1].button.get_meta("aria_selected", false), "Projected state mapping lost aria-selected")
	check(accessible_tabs.items[0].button.get_meta("aria_disabled", true) == false, "Projected availability state lost aria-disabled")
	rows.append({"id":"disclosure-accessibility","name":"Sections","focusRingWidth":2,"relations":2})
	accessible_accordion.queue_free()
	accessible_tabs.queue_free()
	await get_tree().process_frame

	# Disclosure completion: activation mode and the anatomy-hosted focus ring.
	var mode_tabs = make_control("Tabs")
	add_child(mode_tabs)
	for key in ["a", "b", "c"]:
		var mode_body := Label.new()
		mode_body.text = "Mode " + key
		mode_tabs.add_item(key, key, mode_body)
	await get_tree().process_frame
	mode_tabs.items[0].button.grab_focus()
	var advance := InputEventKey.new()
	advance.keycode = KEY_RIGHT
	advance.physical_keycode = KEY_RIGHT
	advance.pressed = true
	Input.parse_input_event(advance)
	await get_tree().process_frame
	check(mode_tabs.value == "b", "Automatic activation did not follow the focus ring")
	mode_tabs.activation_mode = "manual"
	mode_tabs.items[0].button.grab_focus()
	Input.parse_input_event(advance)
	await get_tree().process_frame
	check(get_viewport().gui_get_focus_owner() == mode_tabs.items[1].button, "Manual activation did not move focus")
	check(mode_tabs.value == "b", "Manual activation changed the selection without an explicit activation")
	rows.append({"id":"disclosure-activation-mode","automatic":"b","manualFocusOnly":true})
	mode_tabs.queue_free()
	await get_tree().process_frame

	var ringed_details = make_control("Details")
	add_child(ringed_details)
	await get_tree().process_frame
	var summary_host = ringed_details.get_part("summary")
	check(summary_host != null, "Details summary host is missing")
	if summary_host != null:
		check(summary_host.focus_mode == Control.FOCUS_ALL, "Projected focus part is not focusable")
		summary_host.grab_focus()
		await get_tree().process_frame
		check(ringed_details.has_focus_ring(), "Anatomy focus ring did not activate on the focused part")
		summary_host.release_focus()
		await get_tree().process_frame
		check(not ringed_details.has_focus_ring(), "Anatomy focus ring did not clear on focus exit")
	rows.append({"id":"disclosure-focus-ring","focusable":true,"ringOnFocus":true,"cleared":true})
	ringed_details.queue_free()
	await get_tree().process_frame

	# Surface labeling props: the declared ariaLabelledby / ariaDescribedby props
	# are wired onto Godot's native accessibility relations. Structural projection
	# only — the accessibility tree delivery is not verified here.
	var aria_title := Label.new()
	aria_title.text = "Dialog title"
	add_child(aria_title)
	var aria_description := Label.new()
	aria_description.text = "Dialog description"
	add_child(aria_description)
	var aria_dialog = make_control("Dialog")
	add_child(aria_dialog)
	aria_dialog.set_contract_prop("ariaLabelledby", aria_title.get_path())
	aria_dialog.set_contract_prop("ariaDescribedby", aria_description.get_path())
	await get_tree().process_frame
	check(aria_dialog.accessibility_labeled_by_nodes.has(aria_title.get_path()), "ariaLabelledby prop did not wire a labeled-by relation")
	check(aria_dialog.accessibility_described_by_nodes.has(aria_description.get_path()), "ariaDescribedby prop did not wire a described-by relation")
	check(aria_dialog.modality() == "blocking", "Dialog surface lost its declared modality fact")
	rows.append({"id":"surface-aria-labeling","labelled":1,"described":1,"modality":"blocking"})
	aria_dialog.queue_free()
	aria_title.queue_free()
	aria_description.queue_free()
	await get_tree().process_frame

	# Form controls: the declared validation state is projected structurally and the
	# aria labeling props wire native relations. Validation itself is not executed
	# by the runtime — the consumer owns it.
	var form_label := Label.new()
	form_label.text = "Agree to terms"
	add_child(form_label)
	var form_checkbox = make_control("Checkbox")
	add_child(form_checkbox)
	await get_tree().process_frame
	form_checkbox.required = true
	form_checkbox.invalid = true
	form_checkbox.aria_labelledby = str(form_label.get_path())
	await get_tree().process_frame
	check(form_checkbox.trigger.get_meta("aria_required", false), "required did not project aria_required")
	check(form_checkbox.trigger.get_meta("aria_invalid", false), "invalid did not project aria_invalid")
	check(form_checkbox.trigger.accessibility_labeled_by_nodes.has(form_label.get_path()), "ariaLabelledby prop did not wire a labeled-by relation")
	rows.append({"id":"form-checkbox-aria-validation","required":true,"invalid":true,"labelled":1})
	var form_input = make_control("Input")
	var native_label = make_control("Label")
	add_child(form_input)
	add_child(native_label)
	await get_tree().process_frame
	check(form_input is LineEdit, "Generated text input is not a native LineEdit")
	check(native_label is Label, "Generated associated label is not a native Label")
	check(form_input.set_contract_prop("defaultValue", "seed") and form_input.text == "seed", "Uncontrolled default did not initialize native text")
	form_input.set_contract_prop("placeholder", "Find a setting")
	check(form_input.placeholder_text == "Find a setting", "Placeholder did not reach native text edition")
	var requested: Array[String] = []
	form_input.value_requested.connect(func(next: String) -> void: requested.append(next))
	form_input.text = "edited"
	form_input.text_changed.emit("edited")
	check(form_input.get_contract_prop("value") == "edited" and requested == ["edited"], "Uncontrolled native edit did not commit and notify once")
	form_input.set_contract_prop("value", "owned")
	form_input.text = "refused"
	form_input.text_changed.emit("refused")
	check(form_input.text == "owned" and requested == ["edited", "refused"], "Controlled edit changed native text before owner commit")
	form_input.set_contract_prop("invalid", true)
	check((form_input.get_theme_stylebox("normal") as StyleBoxFlat).border_color.is_equal_approx(Color("#b31b1b")), "Invalid state did not paint the authored border color")
	check(form_input.get_meta("aria_invalid", false), "Native input invalid did not retain structural aria_invalid")
	check(form_input.set_contract_prop("required", true), "Native input refused structural required state")
	check(form_input.get_meta("aria_required", false), "Native input required did not retain structural aria_required")
	check(form_input.set_contract_prop("ariaLabelledby", form_label.get_path()), "Native input refused the structural label relation")
	check(form_input.accessibility_labeled_by_nodes.has(form_label.get_path()), "Native input lost its labeled-by relation")
	form_input.grab_focus()
	check(form_input.has_focus(), "Native input did not focus before the disable transition")
	form_input.set_contract_prop("disabled", true)
	check(form_input.focus_mode == Control.FOCUS_NONE and not form_input.has_focus(), "Disabled native input retained focus")
	check(form_input.get_theme_color("font_uneditable_color").is_equal_approx(Color("#727272")), "Disabled native foreground lost its authored color")
	check((form_input.get_theme_stylebox("focus") as StyleBoxFlat).border_color.is_equal_approx(Color("#b8b8b8")), "Disabled focus style retained an invalid or focus border")
	form_input.text = "disabled edit"
	form_input.text_changed.emit("disabled edit")
	check(form_input.text == "owned" and requested.size() == 2, "Disabled edit was not suppressed")
	check(not form_input.set_contract_prop("type", "email"), "Unsupported HTML input type was silently accepted")
	form_input.set_contract_prop("disabled", false)
	native_label.text = "Search"
	native_label.set_contract_prop("htmlFor", str(form_input.name))
	native_label.activate()
	check(get_viewport().gui_get_focus_owner() == form_input, "Associated label did not focus its native input")
	rows.append({"id":"native-form-input-label","default":"seed","edited":"edited","controlled":"owned","invalidBorder":"#b31b1b","disabledForeground":"#727272","disabledBorder":"#b8b8b8","required":true,"invalid":true,"labelled":1,"labelFocused":true})
	form_checkbox.queue_free()
	form_input.queue_free()
	native_label.queue_free()
	form_label.queue_free()
	await get_tree().process_frame

	# Media projection: a Texture or res:// source reaches the native media host and
	# alt becomes the accessibility description. Remote fetching is not claimed.
	var media_image = make_control("Image")
	add_child(media_image)
	await get_tree().process_frame
	var media_texture := ImageTexture.create_from_image(Image.create(4, 4, false, Image.FORMAT_RGBA8))
	media_image.set_contract_prop("src", media_texture)
	media_image.set_contract_prop("alt", "Sample product photo")
	await get_tree().process_frame
	var media_host: TextureRect = media_image if media_image is TextureRect else null
	if media_host == null:
		for child in media_image.get_children():
			if child is TextureRect: media_host = child
	check(media_host != null, "Media host is not a TextureRect")
	if media_host != null:
		check(media_host.texture == media_texture, "Media src did not reach the native texture")
	check(media_image.accessibility_description == "Sample product photo", "Media alt did not reach the accessibility description")
	rows.append({"id":"passive-media-projection","texture":true,"alt":"Sample product photo"})
	media_image.queue_free()
	await get_tree().process_frame

	# Catalog load: every admitted component scene must exist, parse and
	# instantiate. This is a structural admission witness only — it proves the
	# generated scene tree is loadable, not that its behavior is realized.
	var catalog_script = load("res://addons/full_stack_ds/components/catalog.gd")
	var admitted: Array = []
	if catalog_script != null:
		admitted = catalog_script.get_script_constant_map().get("COMPONENTS", [])
	var load_failures: Array = []
	for component in admitted:
		var scene_path := "res://addons/full_stack_ds/components/%s/%s.tscn" % [component, component]
		if not ResourceLoader.exists(scene_path):
			load_failures.append(component + ":missing-scene")
			continue
		var packed = load(scene_path)
		if packed == null:
			load_failures.append(component + ":unparseable")
			continue
		var instance = packed.instantiate()
		if instance == null:
			load_failures.append(component + ":uninstantiable")
			continue
		add_child(instance)
		await get_tree().process_frame
		instance.queue_free()
	check(load_failures.is_empty(), "Catalog load failed: " + ", ".join(load_failures))
	rows.append({"id":"catalog-load","admitted":admitted.size(),"failures":load_failures})
	frame.save_png(out.path_join("godot.png"))
	var file := FileAccess.open(out.path_join("godot.json"), FileAccess.WRITE)
	file.store_string(JSON.stringify({"runId":OS.get_environment("FSDS_ENGINE_RUN"),"engine":"godot","version":Engine.get_version_info().string,"exported":OS.has_feature("template"),"passed":not failed,"rows":rows}))
	file.close()
	get_tree().quit(1 if failed else 0)
