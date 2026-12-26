extends SceneTree
## Optional standalone document check. This is not the game's rules engine.
## Historical V1.5 only. Run from docs/checks/legacy with the adjacent original fixture.
## Supports only the three payment types used in the two fixed, single-player fixtures.

const CHAIN := ["輕", "中", "重"]
const BASE := [2, 3, 5]

func _initialize() -> void:
	var raw := FileAccess.get_file_as_string("res://openings.json")
	var parsed: Variant = JSON.parse_string(raw)
	if not (parsed is Dictionary) or not parsed.has("cases") or parsed.cases.size() != 2:
		printerr("Expected openings.json with two scenarios.")
		quit(1)
		return
	var count := 0
	for scenario in parsed.cases:
		var error := replay(parsed, scenario)
		if not error.is_empty():
			printerr("FAIL ", scenario.id, " - ", error)
			quit(1)
			return
		count += scenario.steps.size()
	if count != 19:
		printerr("Expected 19 steps.")
		quit(1)
		return
	print("PASS 2 cases / 19 steps")
	quit(0)

func replay(data: Dictionary, scenario: Dictionary) -> String:
	var init: Dictionary = data.initial
	var hand: Array = init.player.hand.duplicate()
	var cap := int(init.capacity)
	var p_hp := int(init.player.hp)
	var b_hp := int(init.boss.hp)
	var p_t := int(init.player.time)
	var b_t := int(init.boss.time)
	var b_cards := int(init.boss.hand_size)
	var rotation: Array = data.boss_rotation
	var chain := 0
	var attacks := 0
	var step := 0
	for expected in scenario.steps:
		step += 1
		var name_of_move := str(expected[0])
		var fail_at := "step %d (%s): " % [step, name_of_move]
		if p_hp <= 0 or b_hp <= 0:
			return fail_at + "action after combat ended"
		var draw := 0
		var overflow := 0
		if p_t > b_t:
			if name_of_move != "王" + str(attacks + 1):
				return fail_at + "boss must act"
			var hit: Dictionary = rotation[attacks % rotation.size()]
			attacks += 1
			if b_cards < int(hit.pay):
				return fail_at + "boss cannot pay"
			b_cards -= int(hit.pay)
			b_t += int(hit.cost_time)
			draw = int(hit.draw_to_player)
			overflow = maxi(0, hand.size() + draw - cap)
			for i in range(draw - overflow):
				hand.append(init.new_card)
			p_hp = maxi(0, p_hp - overflow)
		elif name_of_move == "凝氣":
			draw = 5
			if hand.size() + draw > cap:
				return fail_at + "illegal focus"
			for i in range(draw):
				hand.append(init.new_card)
			p_t += 3
		else:
			if name_of_move.left(1) != CHAIN[chain] or name_of_move.length() != chain + 2:
				return fail_at + "wrong stage or card count"
			draw = BASE[chain]
			var cost: int = BASE[chain]
			for i in range(1, name_of_move.length()):
				var card := name_of_move.substr(i, 1)
				if not hand.has(card):
					return fail_at + "card not in hand"
				hand.erase(card)
				match card:
					"火":
						draw += 2
						cost += 1
					"冰":
						draw -= 1
						cost -= 1
					"物":
						draw += 1
					_:
						return fail_at + "unsupported fixture card"
			p_t += maxi(1, cost)
			overflow = maxi(0, b_cards + draw - cap)
			b_cards = mini(cap, b_cards + draw)
			b_hp = maxi(0, b_hp - overflow)
			chain = (chain + 1) % 3
		var actual := [p_t, b_t, hand.size(), b_cards, p_hp, b_hp, draw, overflow]
		if expected.size() != actual.size() + 1:
			return fail_at + "wrong column count"
		for idx in range(actual.size()):
			if actual[idx] != expected[idx + 1]:
				return fail_at + "%s expected %s got %s" % [data.columns[idx + 1], expected[idx + 1], actual[idx]]
	var result := "victory" if b_hp == 0 else ("defeat" if p_hp == 0 else "incomplete")
	if result != scenario.result:
		return "unexpected result " + result
	print(scenario.id, "  ", result, "  player=", p_hp, "  boss=", b_hp)
	return ""
