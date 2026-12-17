extends SceneTree

const IntervalView = preload("res://interval_view.gd")

func _initialize() -> void:
	call_deferred("_run")

func _children(parent: Node) -> Array:
	var inventory := []
	for child in parent.get_children():
		inventory.append([child.get_class(), _children(child)])
	return inventory

func _observe(view: Control) -> Dictionary:
	var obs := {"labels": {}, "bars": [], "lines": [], "positions": [], "focus": [], "visible": true}
	obs.tree = _children(view)
	for child in view.get_children():
		if child is Label:
			obs.labels[child.name] = child.text
			obs.visible = obs.visible and child.is_visible_in_tree() and child.size.y > 0
		elif child.name == &"Plot":
			var bounds: Rect2 = child.get_global_rect()
			for mark in child.get_children():
				var box: Rect2 = mark.get_global_rect()
				obs.bars.append([box.position.x - bounds.position.x, box.size.x, box.size.y, box.end.y - bounds.end.y, mark.tooltip_text])
				obs.visible = obs.visible and mark.is_visible_in_tree() and mark.color.a > 0
		elif child.name == &"Table":
			for row in child.get_children():
				var cells := []
				for cell in row.get_children():
					cells.append(cell.text)
					obs.visible = obs.visible and cell.is_visible_in_tree() and cell.size.y > 0 and cell.size.x > 0
				obs.lines.append(cells)
				obs.positions.append(row.global_position.y)
			if child.is_visible_in_tree() and child.get_child_count() > 1:
				child.get_child(1).grab_focus()
				for i in range(1, child.get_child_count()):
					var focused := root.gui_get_focus_owner()
					if focused == null or focused.get_parent() != child:
						break
					obs.focus.append(focused.get_child(0).text)
					var next := focused.find_next_valid_focus()
					if next == null:
						break
					next.grab_focus()
	return obs

func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() != 2:
		quit(2)
		return
	var cases = JSON.parse_string(FileAccess.get_file_as_string(args[0]))
	if not cases is Array or cases.is_empty():
		quit(2)
		return
	var view := IntervalView.new()
	root.add_child(view)
	view.size = Vector2(1200, 850)
	var report := {"version": Engine.get_version_info().string, "observed": {}}
	for item: Dictionary in cases:
		view.present(item.outputs, item.gap)
		await process_frame
		await process_frame
		match item.name:
			"stale":
				var stale := ColorRect.new()
				stale.name = "PreviousMark"
				stale.custom_minimum_size = Vector2(48, 60)
				view.add_child(stale)
			"shift":
				view.get_node("Plot").get_child(0).position.y -= 8
			"swap":
				var a := view.get_node("Table/Line1/Cell3") as Label
				var b := view.get_node("Table/Line2/Cell3") as Label
				var original := a.text
				a.text = b.text
				b.text = original
			"hidden":
				view.get_node("Table").hide()
		await process_frame
		report.observed[item.name] = _observe(view)
		if item.name == "stale":
			print("Stale control visible: ", view.get_node("PreviousMark").is_visible_in_tree(), " bounds ", view.get_node("PreviousMark").get_global_rect())
	var file := FileAccess.open(args[1], FileAccess.WRITE)
	if file == null:
		quit(2)
		return
	file.store_string(JSON.stringify(report, "  "))
	file.close()
	print("Observed transitions: ", report.observed.size())
	quit(0)
