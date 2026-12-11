extends VBoxContainer

const BAR_HEIGHT := 12.0

func present(projection: Dictionary) -> void:
	for child in get_children():
		remove_child(child)
		child.queue_free()

	if projection.status != "selected":
		var status := Label.new()
		status.name = "Disposition"
		status.text = "%s: %s" % [projection.status, projection.reason]
		add_child(status)
		return

	for row: Dictionary in projection.rows:
		var item := VBoxContainer.new()
		item.add_theme_constant_override("separation", 3)
		item.set_meta("region", row.region)
		item.set_meta("key", row.key)
		var label := Label.new()
		label.name = "Readback"
		label.text = row.text
		item.add_child(label)
		if projection.metric:
			var bar := ColorRect.new()
			bar.name = "Metric"
			bar.color = Color(0.26, 0.68, 0.84)
			bar.custom_minimum_size = Vector2(row.extent, BAR_HEIGHT)
			bar.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
			item.add_child(bar)
		add_child(item)
