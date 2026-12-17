extends VBoxContainer

func _text(parent: Control, title: String, value: String) -> Label:
	var label := Label.new()
	label.name = title
	label.text = value
	parent.add_child(label)
	return label

func present(outputs: Array, row_gap := 4) -> void:
	for child in get_children():
		remove_child(child)
		child.queue_free()
	if outputs.is_empty():
		_text(self, "Disposition", "No selected projection")
	for output: Dictionary in outputs:
		match output.get("kind"):
			"metric":
				_plot(output)
			"readback":
				_table(output, row_gap)
			"unavailable":
				_text(self, "Disposition", output.reason)
			_:
				_text(self, "Disposition", "Unsupported output")

func _plot(output: Dictionary) -> void:
	_text(self, "Horizontal", "%s · %s px per unit" % [output.domainUnit, str(output.scaleX).trim_suffix(".0")])
	_text(self, "Vertical", "%s · %s px per unit" % [output.label, str(output.scaleY).trim_suffix(".0")])
	var plot := Control.new()
	plot.name = "Plot"
	var extent := Vector2(0, output.scaleY)
	for bar: Dictionary in output.bars:
		extent.x = maxf(extent.x, bar.left + bar.width)
		extent.y = maxf(extent.y, bar.height)
	plot.custom_minimum_size = extent
	plot.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	add_child(plot)
	for bar: Dictionary in output.bars:
		var mark := ColorRect.new()
		mark.color = Color(0.04, 0.41, 0.37) if plot.get_child_count() % 2 == 0 else Color(0.22, 0.48, 0.70)
		mark.position = Vector2(bar.left, extent.y - bar.height)
		mark.size = Vector2(bar.width, bar.height)
		mark.tooltip_text = bar.interval
		plot.add_child(mark)
		_text(self, "Value%d" % plot.get_child_count(), "%s · %s %s" % [bar.interval, str(bar.value), output.label])

func _table(output: Dictionary, gap: int) -> void:
	var table := VBoxContainer.new()
	table.name = "Table"
	table.add_theme_constant_override("separation", gap)
	add_child(table)
	var lines: Array = [output.columns]
	lines.append_array(output.rows)
	for cells: Array in lines:
		var row := HBoxContainer.new()
		row.name = "Line%d" % table.get_child_count()
		if table.get_child_count() > 0:
			row.focus_mode = Control.FOCUS_ALL
		table.add_child(row)
		for cell: String in cells:
			var column := row.get_child_count()
			var label := _text(row, "Cell%d" % column, cell)
			label.custom_minimum_size.x = [170, 190, 380, 190][column]
