extends SceneTree

func _initialize() -> void:
	call_deferred("_run")

func present(host: GridContainer, caption: Label, projection: Dictionary, spacing: int) -> void:
	for child in host.get_children():
		host.remove_child(child)
		child.queue_free()
	host.add_theme_constant_override("v_separation", spacing)
	caption.visible = projection.status == "selected"
	caption.text = projection.table.caption if caption.visible else ""
	if projection.status != "selected":
		add_label(host, projection.status + ": " + projection.reason)
		return
	host.columns = projection.table.headers.size()
	for header in projection.table.headers:
		add_label(host, header)
	for row in projection.table.rows:
		for text in row.cells:
			add_label(host, text)

func add_label(host: GridContainer, text: String) -> void:
	var label := Label.new()
	label.text = text
	host.add_child(label)

func _run() -> void:
	var args := OS.get_cmdline_user_args()
	var inputs = JSON.parse_string(FileAccess.get_file_as_string(args[0]))
	var host := GridContainer.new()
	var layout := VBoxContainer.new()
	var caption := Label.new()
	root.add_child(layout)
	layout.add_child(caption)
	layout.add_child(host)
	var captions := {}
	var results := {}
	for sample in inputs:
		present(host, caption, sample.projection, sample.spacing)
		await process_frame
		await process_frame
		captions[sample.id] = {"text": caption.text, "visible": caption.is_visible_in_tree(),
			"w": caption.size.x, "h": caption.size.y, "bottom": caption.global_position.y + caption.size.y} if caption.visible else null
		var cells := []
		for label in host.get_children():
			cells.append({"text": label.text, "visible": label.is_visible_in_tree(),
				"x": label.position.x, "y": label.global_position.y, "w": label.size.x, "h": label.size.y})
		results[sample.id] = cells
	var file := FileAccess.open(args[1], FileAccess.WRITE)
	file.store_string(JSON.stringify({"version": Engine.get_version_info().string, "cases": results, "captions": captions}, "  "))
	file.close()
	quit(0)
