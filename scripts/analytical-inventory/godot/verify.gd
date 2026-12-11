extends SceneTree

const InventoryView = preload("res://inventory_view.gd")
const MONDAY := [["West", "Seattle", 100], ["West", "Portland", 80], ["East", "Boston", 60]]
const TUESDAY := [["West", "Seattle", 120], ["West", "Portland", 90], ["East", "Boston", 70]]
const TYPED := [["West", 1, 2], ["West", "1", 3]]

var failures: Array[String] = []

func _initialize() -> void:
	call_deferred("_run")

func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() != 2 or not FileAccess.file_exists(args[0]):
		printerr("Expected an existing case JSON path and an observation output path after --")
		quit(2)
		return
	var decoder := JSON.new()
	if decoder.parse(FileAccess.get_file_as_string(args[0])) != OK or not decoder.data is Array:
		printerr("Expected inventory case array: ", decoder.get_error_message())
		quit(2)
		return

	var view := InventoryView.new()
	view.position = Vector2(16, 16)
	view.add_theme_constant_override("separation", 8)
	root.add_child(view)
	var observations := {}
	var cases := {}
	for source: Variant in decoder.data:
		if not _validate_case(source) or cases.has(source.name):
			failures.append("Invalid carrier or duplicate case name: %s" % JSON.stringify(source))
			continue
		cases[source.name] = source
		view.present(source)
		await process_frame
		await process_frame
		observations[source.name] = _observe(view)

	_assert_selected(observations, "Monday", MONDAY, true)
	_assert_selected(observations, "Tuesday", TUESDAY, true)
	_assert_selected(observations, "Ascending", [TUESDAY[2], TUESDAY[1], TUESDAY[0]], true)
	_assert_selected(observations, "West", [TUESDAY[0], TUESDAY[1]], true)
	_assert_selected(observations, "Readback", TUESDAY, false)
	_assert_selected(observations, "Typed", TYPED, true)
	_assert_disposition(observations, cases, "Invalid", "refused")
	_assert_disposition(observations, cases, "Missing", "unproven")
	_assert_disposition(observations, cases, "Empty", "empty")
	_assert_disposition(observations, cases, "Unsupported", "unsupported")

	var transitions := {}
	if cases.has("Tuesday") and cases.has("Readback") and cases.has("Unsupported"):
		for case_name in ["Tuesday", "Readback", "Unsupported"]:
			view.present(cases[case_name])
			await process_frame
			await process_frame
			transitions[case_name] = _observe(view)
		_assert_selected(transitions, "Tuesday", TUESDAY, true)
		_assert_selected(transitions, "Readback", TUESDAY, false)
		_assert_disposition(transitions, cases, "Unsupported", "unsupported")

	var report := FileAccess.open(args[1], FileAccess.WRITE)
	if report == null:
		printerr("Cannot write Godot observations: ", FileAccess.get_open_error())
		quit(2)
		return
	report.store_line(JSON.stringify({
		"engine": Engine.get_version_info().string,
		"display": DisplayServer.get_name(),
		"cases": observations,
		"transitions": transitions,
		"failures": failures,
	}, "  "))
	report.close()
	for failure in failures:
		printerr(failure)
	quit(0 if failures.is_empty() else 1)

func _validate_case(source: Variant) -> bool:
	if not source is Dictionary or not source.get("name") is String:
		return false
	if source.get("status") not in ["selected", "refused", "unproven", "unsupported", "empty"]:
		return false
	if not source.get("reason") is String or not source.get("metric") is bool:
		return false
	if not source.get("rows") is Array:
		return false
	if source.status != "selected":
		return not source.metric and source.rows.is_empty() and not source.reason.is_empty()
	if source.rows.is_empty():
		return false
	for row: Variant in source.rows:
		if not row is Dictionary or not row.get("region") is String or not row.get("text") is String:
			return false
		if not row.get("key") is String and not row.get("key") is float:
			return false
		if not row.get("extent") is float or not is_finite(row.extent) or row.extent < 0.0:
			return false
	return true

func _observe(view: VBoxContainer) -> Dictionary:
	var disposition: Label = view.get_node_or_null("Disposition")
	if disposition != null:
		return {"message": disposition.text, "visible": _visible(disposition), "rowCount": view.get_child_count() - 1}
	var rows := []
	for item: VBoxContainer in view.get_children():
		var label: Label = item.get_node("Readback")
		var bar: ColorRect = item.get_node_or_null("Metric")
		var key: Variant = item.get_meta("key")
		var observed := {
			"region": item.get_meta("region"),
			"key": key,
			"keyType": "string" if key is String else "number",
			"text": label.text,
			"labelVisible": _visible(label),
			"labelY": label.global_position.y,
			"metric": null,
		}
		if bar != null:
			observed.metric = {
				"visible": _visible(bar),
				"width": bar.size.x,
				"height": bar.size.y,
				"x": bar.global_position.x,
				"y": bar.global_position.y,
			}
		rows.append(observed)
	return {"rows": rows}

func _visible(control: Control) -> bool:
	return control.is_visible_in_tree() and control.size.x > 0.0 and control.size.y > 0.0

func _assert_selected(observations: Dictionary, name: String, expected: Array, metric: bool) -> void:
	var rows: Array = observations.get(name, {}).get("rows", [])
	if rows.size() != expected.size():
		failures.append("%s: expected %d visible rows, observed %d" % [name, expected.size(), rows.size()])
		return
	var previous_y := -1.0
	for index in expected.size():
		var row: Dictionary = rows[index]
		var fact: Array = expected[index]
		var expected_kind := "string" if fact[1] is String else "number"
		var display_key: Variant = fact[1]
		if name == "Typed":
			display_key = "%s %s" % [expected_kind, fact[1]]
		var expected_text := "%s / %s: %s items" % [fact[0], display_key, fact[2]]
		if row.region != fact[0] or row.keyType != expected_kind or row.key != fact[1]:
			failures.append("%s[%d]: analytical identity changed: %s" % [name, index, JSON.stringify(row)])
		if row.text != expected_text or not row.labelVisible or row.labelY <= previous_y:
			failures.append("%s[%d]: readback text, visibility or order changed: %s" % [name, index, JSON.stringify(row)])
		previous_y = row.labelY
		if metric:
			var mark: Variant = row.metric
			if mark == null or not mark.visible or mark.height != 12.0 or not is_equal_approx(mark.width * mark.height, fact[2] * 24.0) or mark.x != 16.0 or mark.y <= row.labelY:
				failures.append("%s[%d]: metric extent, baseline, visibility or association changed: %s" % [name, index, JSON.stringify(row)])
			else:
				previous_y = mark.y + mark.height
		elif row.metric != null:
			failures.append("%s[%d]: metric node appeared without capability" % [name, index])

func _assert_disposition(observations: Dictionary, cases: Dictionary, name: String, status: String) -> void:
	var observed: Dictionary = observations.get(name, {})
	var source: Dictionary = cases.get(name, {})
	var message := "%s: %s" % [status, source.get("reason", "")]
	if not observed.get("visible", false) or observed.get("rowCount") != 0 or observed.get("message") != message:
		failures.append("%s: expected only visible %s disposition, observed %s" % [name, status, JSON.stringify(observed)])
