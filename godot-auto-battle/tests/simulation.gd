extends SceneTree
const Battle = preload("res://battle.gd")

func _initialize():
	var game = Battle.new()
	var trials = [Battle.DEFAULT, [[0,1,0,0,0,0],[0,0,0,0,1,0]], [[0,0,0,0,6,0],[0,0,0,0,6,0]], [[0,0,0,0,0,1],[6,0,0,0,0,0]],[[3,3,3,3,3,3],[3,3,3,3,3,3]]]
	for teams in trials:
		game.setup(teams)
		var until = 4600
		while game.winner < 0 and until > 0:
			game.tick(Battle.STEP)
			until -= 1
		print("winner=",game.winner," at ",snappedf(game.elapsed,.01)," casts=",game.casts," alive=",game.alive," healed=",game.healed," absorbed=",game.blocked)
		if until == 0 or game.health.min() < -0.001:
			quit(1)
			return
		if teams == Battle.DEFAULT and (game.casts.min()==0 or game.healed.min() <= 0 or game.blocked.min() <= 0):
			quit(2)
			return
	quit(0)
