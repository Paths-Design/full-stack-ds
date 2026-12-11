extends VBoxContainer

var artifact: Dictionary

func present(output: Dictionary) -> void:
	for child in get_children():
		remove_child(child)
		child.queue_free()
	artifact = output
	if output.get("kind") not in ["composite-metric", "composite-readback"]:
		_message(str(output.get("kind", "unsupported")) + ": " + str(output.get("reason", "No output")))
		return
	if output.carrier.version != 1 or output.carrier.judgment.verdict.kind != "retained":
		_message("unsupported: Unrecognized or unretained carrier")
		return
	var heading := Label.new()
	heading.name = "Standing"
	heading.text = "retained / " + output.kind
	add_child(heading)
	if output.kind == "composite-metric":
		var scale := Label.new()
		scale.name = "Scale"
		scale.text = "position = %s + %s × value; viewport origin = %s" % [output.scale.origin, output.scale.unitsPerValue, output.viewport.x]
		add_child(scale)
	_visit(output.carrier.composition, [], null)

func _message(text: String) -> void:
	var label := Label.new()
	label.name = "Disposition"
	label.text = text
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	label.custom_minimum_size.x = 900
	label.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	add_child(label)

func _verdict(path: Array) -> Dictionary:
	if path.is_empty():
		return artifact.carrier.judgment.verdict
	for part: Dictionary in artifact.carrier.judgment.parts:
		if part.path.map(func(index): return int(index)) == path:
			return part.verdict
	return {}

func _contains(key: Array, allowed: Array) -> bool:
	for serialized: String in allowed:
		var candidate: Array = JSON.parse_string(serialized)
		if candidate.size() != key.size():
			continue
		var matches := true
		for pair: Dictionary in key:
			if not candidate.any(func(other): return other.field == pair.field and typeof(other.value) == typeof(pair.value) and other.value == pair.value):
				matches = false
		if matches:
			return true
	return false

func _visit(node: Dictionary, path: Array, allowed: Variant) -> void:
	var verdict := _verdict(path)
	if verdict.get("kind") != "retained":
		_message("unsupported: Missing retained composition")
		return
	if node.combinator == "facet":
		for panel: Dictionary in verdict.panels:
			var label := Label.new()
			label.text = node.partition + " = " + JSON.stringify(panel.value)
			label.set_meta("panel", panel.value)
			add_child(label)
			var keys: Array = panel.keys.filter(func(key): return allowed == null or key in allowed)
			for index in node.parts.size():
				if node.parts[index].kind == "composite":
					_visit(node.parts[index].composite, path + [index], keys)
	elif node.combinator == "layer":
		for index in node.parts.size():
			var part: Dictionary = node.parts[index]
			if part.kind == "composite":
				_visit(part.composite, path + [index], allowed)
			else:
				var dataset: Dictionary = artifact.carrier.datasets.filter(func(d): return d.id == part.dataset)[0]
				var bounds: Dictionary = dataset.result.fieldFacts[part.field].bounds
				for observation: Dictionary in dataset.result.observations:
					if allowed == null or _contains(observation.key, allowed):
						_row(part, path + [index], dataset, observation, bounds)
	else:
		_message("unsupported: This consumer supports facet and layer")

func _value(observation: Dictionary, field: String) -> Variant:
	if artifact.kind == "composite-metric":
		if field in observation.positions:
			return (observation.positions[field] - artifact.scale.origin) / artifact.scale.unitsPerValue
		return observation.text.get(field)
	return observation.values.get(field)

func _row(part: Dictionary, path: Array, dataset: Dictionary, observation: Dictionary, bounds: Dictionary) -> void:
	var row := VBoxContainer.new()
	row.set_meta("transfer_row", true)
	row.set_meta("dataset", part.dataset)
	row.set_meta("view", path)
	row.set_meta("field", part.field)
	row.set_meta("key", observation.key)
	var key := Label.new()
	key.name = "Key"
	key.text = JSON.stringify(observation.key)
	row.add_child(key)
	var label := Label.new()
	label.name = "Value"
	label.text = "%s: %s %s; %s=%s; %s=%s" % [part.field, _value(observation, part.field), dataset.result.fields[part.field].unit.units[0], bounds.lower, _value(observation, bounds.lower), bounds.upper, _value(observation, bounds.upper)]
	row.add_child(label)
	if artifact.kind == "composite-metric":
		var strip := Control.new()
		strip.name = "Position"
		strip.custom_minimum_size = Vector2(artifact.viewport.width, 12)
		strip.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
		var lower: float = observation.positions[bounds.lower] - artifact.viewport.x
		var upper: float = observation.positions[bounds.upper] - artifact.viewport.x
		var span := ColorRect.new()
		span.name = "Span"
		span.position = Vector2(lower, 5)
		span.size = Vector2(upper - lower, 2)
		span.color = Color(0.65, 0.7, 0.75)
		strip.add_child(span)
		for item in [["Lower", lower], ["Upper", upper]]:
			var endpoint := ColorRect.new()
			endpoint.name = item[0]
			endpoint.position = Vector2(item[1] - 0.5, 1)
			endpoint.size = Vector2(1, 10)
			strip.add_child(endpoint)
		var point := ColorRect.new()
		point.name = "Point"
		point.position = Vector2(observation.positions[part.field] - artifact.viewport.x - 3, 0)
		point.size = Vector2(6, 12)
		point.color = Color(0.25, 0.7, 0.85)
		strip.add_child(point)
		row.add_child(strip)
	add_child(row)
