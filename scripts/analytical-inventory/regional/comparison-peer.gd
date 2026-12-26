extends SceneTree

func _initialize() -> void:
	call_deferred("_run")

func present(host: GridContainer, projection: Dictionary, spacing: int) -> void:
	for child in host.get_children():
		host.remove_child(child)
		child.queue_free()
	host.add_theme_constant_override("v_separation", spacing)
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
	root.add_child(host)
	var results := {}
	for sample in inputs:
		present(host, sample.projection, sample.spacing)
		await process_frame
		await process_frame
		var cells := []
		for label in host.get_children():
			cells.append({"text": label.text, "visible": label.is_visible_in_tree(),
				"x": label.position.x, "y": label.position.y, "w": label.size.x, "h": label.size.y})
		results[sample.id] = cells
	var file := FileAccess.open(args[1], FileAccess.WRITE)
	file.store_string(JSON.stringify({"version": Engine.get_version_info().string, "cases": results}, "  "))
	file.close()
	quit(0)
