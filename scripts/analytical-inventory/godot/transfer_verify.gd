extends SceneTree

const View = preload("res://transfer_view.gd")
var failures: Array[String] = []
var observations := {}
var expectation: Dictionary
var image_directory: String
var control: String

func _initialize() -> void:
	call_deferred("_run")

func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() != 4:
		printerr("Supply artifact JSON, expectation JSON, output directory and baseline/wrongPosition/wrongIdentity/noMetric")
		quit(2)
		return
	var outputs: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(args[0]))
	expectation = JSON.parse_string(FileAccess.get_file_as_string(args[1]))
	image_directory = args[2]
	control = args[3]
	root.size = Vector2i(1000, 800)
	root.title = "FSDS — composite position transfer"
	root.position = Vector2i(120, 80)
	var title := Label.new()
	title.position = Vector2(24, 20)
	title.add_theme_font_size_override("font_size", 22)
	root.add_child(title)
	var view := View.new()
	view.position = Vector2(24, 68)
	view.add_theme_constant_override("separation", 8)
	root.add_child(view)
	for name in ["metric", "readback", "neither", "aboveCeiling", "missingPopulation"]:
		title.text = "Composite position transfer — " + name
		view.present(outputs[name])
		await process_frame
		await process_frame
		var rows: Array[Node] = view.get_children().filter(func(node): return node.has_meta("transfer_row"))
		if name == "metric" and control == "wrongPosition":
			rows[0].get_node("Position/Point").position.x += 3
		if name == "metric" and control == "wrongIdentity":
			var key: Array = rows[0].get_meta("key").duplicate(true)
			for pair: Dictionary in key:
				if pair.field == "run":
					pair.value = str(pair.value)
			rows[0].set_meta("key", key)
			rows[0].get_node("Key").text = JSON.stringify(key)
		if name == "readback" and control == "noMetric":
			var fake := Control.new()
			fake.name = "Position"
			rows[0].add_child(fake)
		await process_frame
		var record := _observe(view)
		observations[name] = record
		if name in ["metric", "readback"]:
			_assert_rows(name, record)
		else:
			var expected: String = {"neither":"unsupported", "aboveCeiling":"refused", "missingPopulation":"unproven"}[name]
			if not record.rows.is_empty() or not record.disposition.begins_with(expected + ": ") or not record.dispositionVisible:
				failures.append(name + ": terminal disposition or stale population mismatch")
			var bounds: Array = record.dispositionBounds
			if bounds.size() != 4 or bounds[0] < 0 or bounds[1] < 0 or bounds[0] + bounds[2] > root.size.x or bounds[1] + bounds[3] > root.size.y:
				failures.append(name + ": terminal message outside viewport")
		if DisplayServer.get_name() != "headless":
			await create_timer(0.5).timeout
			await RenderingServer.frame_post_draw
			var file: String = image_directory + "/" + str(name) + ".png"
			var saved := root.get_texture().get_image().save_png(file)
			record.frame = file
			if saved != OK or not root.visible:
				failures.append(name + ": visible capture failed")
	var output := FileAccess.open(image_directory + "/observed.json", FileAccess.WRITE)
	output.store_string(JSON.stringify({"engine":Engine.get_version_info().string,"display":DisplayServer.get_name(),"control":control,"observations":observations,"failures":failures}, "  "))
	output.close()
	for failure in failures:
		printerr(failure)
	quit(0 if failures.is_empty() else 1)

func _observe(view: Control) -> Dictionary:
	var rows := []
	var panels := []
	var enclosing_panel: Variant = null
	for node in view.get_children():
		if node.has_meta("panel"):
			enclosing_panel = JSON.parse_string(node.text.substr(node.text.find(" = ") + 3))
			panels.append({"value":node.get_meta("panel"),"text":node.text,"visible":node.is_visible_in_tree()})
		if not node.has_meta("transfer_row"):
			continue
		var strip: Control = node.get_node_or_null("Position")
		var positions := {}
		if strip != null:
			for name in ["Point", "Lower", "Upper"]:
				var mark: Control = strip.get_node_or_null(name)
				positions[name] = null if mark == null else {"x":mark.global_position.x + mark.size.x / 2 - strip.global_position.x,"y":mark.global_position.y,"width":mark.size.x,"height":mark.size.y,"visible":mark.is_visible_in_tree()}
		rows.append({"panel":enclosing_panel,"dataset":node.get_meta("dataset"),"view":node.get_meta("view"),"field":node.get_meta("field"),"key":JSON.parse_string(node.get_node("Key").text),"keyLabel":node.get_node("Key").text,"valueLabel":node.get_node("Value").text,"visible":node.get_node("Key").is_visible_in_tree() and node.get_node("Value").is_visible_in_tree(),"positions":positions,"positionNode":strip != null})
	var disposition: Label = view.get_node_or_null("Disposition")
	var scale: Label = view.get_node_or_null("Scale")
	return {"rows":rows,"panels":panels,"scale":"" if scale == null else scale.text,"disposition":"" if disposition == null else disposition.text,"dispositionVisible":false if disposition == null else disposition.is_visible_in_tree(),"dispositionBounds":[] if disposition == null else [disposition.global_position.x,disposition.global_position.y,disposition.size.x,disposition.size.y]}

func _typed_equal(a: Variant, b: Variant) -> bool:
	return typeof(a) == typeof(b) and a == b

func _assert_rows(name: String, record: Dictionary) -> void:
	if record.rows.size() != expectation.expected.size() * 2:
		failures.append(name + ": view population mismatch")
		return
	if record.panels.map(func(p): return p.value) != ["North", "South"] or record.panels.any(func(p): return not p.visible):
		failures.append(name + ": panel membership or visibility mismatch")
	if name == "metric" and record.scale != "position = 40.0 + 8.0 × value; viewport origin = 10.0":
		failures.append(name + ": visible scale mismatch")
	var seen := {}
	for row: Dictionary in record.rows:
		var key := {}
		for pair: Dictionary in row.key:
			key[pair.field] = pair.value
		var expected: Array = []
		for fact: Array in expectation.expected:
			if key.get("station") == fact[0] and _typed_equal(key.get("run"), fact[1]):
				expected = fact
		if expected.is_empty():
			failures.append(name + ": typed identity mismatch")
			continue
		if row.panel != key.station:
			failures.append(name + ": visible panel association mismatch")
		var field: String = row.field
		if field not in ["alpha", "beta"] or row.dataset != "d0" or row.view != [0, 0 if field == "alpha" else 1]:
			failures.append(name + ": dataset or view association mismatch")
			continue
		var identity := JSON.stringify([key.station, key.run, field])
		if identity in seen:
			failures.append(name + ": duplicate typed identity")
		seen[identity] = true
		var value: float = expected[3 if field == "alpha" else 4]
		var text := "%s: %s %s; floor=%s; ceiling=%s" % [field, value, expectation.unit, expected[2], expected[5]]
		if row.valueLabel != text or not row.visible:
			failures.append(name + ": visible label or value mismatch")
		if name == "readback":
			if row.positionNode:
				failures.append("readback: unexpected position node without capability")
			continue
		for pair in [["Point", value], ["Lower", expected[2]], ["Upper", expected[5]]]:
			var actual: Variant = row.positions.get(pair[0])
			if actual == null or not actual.visible or not is_equal_approx(actual.x + 10, 40 + 8 * pair[1]) or actual.height <= 0:
				failures.append(name + ": visible position mismatch")
	if seen.size() != expectation.expected.size() * 2:
		failures.append(name + ": complete typed population mismatch")
