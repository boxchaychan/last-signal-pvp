-- SharkBuilder (Last Signal, Roblox): the TIDE SHARK, an original chibi shark warrior,
-- built only from Roblox parts on an R15 rig so Roblox's own idle / walk / run / jump play.
-- In the place this file is the ModuleScript ServerStorage.SharkBuilder.
-- Rebuild from the command bar:  require(game.ServerStorage.SharkBuilder:Clone()).run()
-- Front of the character = -Z. Units = studs; in the builder's local space the ground is y = 0.

local M = {}

local C = {
	BLUE = Color3.fromRGB(66, 120, 200),
	BLUE_DK = Color3.fromRGB(36, 78, 156),
	PALE = Color3.fromRGB(214, 218, 238),
	RED = Color3.fromRGB(234, 84, 74),
	RED_DK = Color3.fromRGB(184, 46, 48),
	GOLD = Color3.fromRGB(248, 194, 66),
	GOLD_DK = Color3.fromRGB(222, 150, 34),
	INK = Color3.fromRGB(18, 24, 46),
	WHITE = Color3.fromRGB(255, 255, 255),
	IRIS = Color3.fromRGB(36, 156, 240),
	GEM = Color3.fromRGB(235, 50, 50),
	AQUA = Color3.fromRGB(90, 240, 255),
}
M.C = C

local V = Vector3.new
local rad = math.rad
local NEON = Enum.Material.Neon

local function newPart(className)
	local p = Instance.new(className)
	p.Anchored = true
	p.CanCollide = false
	p.CanTouch = false
	p.CanQuery = false
	p.Massless = true
	p.Material = Enum.Material.SmoothPlastic
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	return p
end

local function weld(base, part)
	local w = Instance.new("Weld")
	w.Part0 = base
	w.Part1 = part
	w.C0 = base.CFrame:Inverse() * part.CFrame
	w.Parent = part
end

-- a kit draws pieces in the local space O (ground = y 0) and welds each one to a named base part
local function kit(O, holder, getBase)
	local K = {}
	local count = 0
	local function put(b, p)
		count += 1
		p.Name = b .. "_" .. count
		p.Parent = holder
		weld(getBase(b), p)
		return p
	end
	-- local position + rotation in degrees (pitch x, yaw y, roll z; yaw applied last)
	function K.at(x, y, z, rx, ry, rz)
		return O * CFrame.new(x, y, z) * CFrame.fromEulerAnglesYXZ(rad(rx or 0), rad(ry or 0), rad(rz or 0))
	end
	-- ellipsoid
	function K.ell(b, col, cf, size, mat)
		local p = newPart("Part")
		p.Color = col
		p.Size = size
		p.CFrame = cf
		if mat then p.Material = mat end
		local m = Instance.new("SpecialMesh")
		m.MeshType = Enum.MeshType.Sphere
		m.Parent = p
		return put(b, p)
	end
	-- cylinder (axis = the part's X), optional mesh scale for oval rings
	function K.ring(b, col, cf, size, scale, mat)
		local p = newPart("Part")
		p.Color = col
		p.Size = size
		p.CFrame = cf
		if mat then p.Material = mat end
		local m = Instance.new("SpecialMesh")
		m.MeshType = Enum.MeshType.Cylinder
		if scale then m.Scale = scale end
		m.Parent = p
		return put(b, p)
	end
	function K.box(b, col, cf, size, mat)
		local p = newPart("Part")
		p.Color = col
		p.Size = size
		p.CFrame = cf
		if mat then p.Material = mat end
		return put(b, p)
	end
	function K.ball(b, col, cf, d, mat)
		local p = newPart("Part")
		p.Shape = Enum.PartType.Ball
		p.Color = col
		p.Size = V(d, d, d)
		p.CFrame = cf
		if mat then p.Material = mat end
		return put(b, p)
	end
	-- any triangle from two wedges (world points)
	function K.tri(b, col, a, bb, c, th, mat)
		th = th or 0.03
		local ab, ac, bc = bb - a, c - a, c - bb
		local abd, acd, bcd = ab:Dot(ab), ac:Dot(ac), bc:Dot(bc)
		if abd > acd and abd > bcd then
			c, a = a, c
		elseif acd > bcd and acd > abd then
			a, bb = bb, a
		end
		ab, ac, bc = bb - a, c - a, c - bb
		local right = ac:Cross(ab)
		if right.Magnitude < 1e-6 then return end
		right = right.Unit
		local up = bc:Cross(right).Unit
		local back = bc.Unit
		local height = math.abs(ab:Dot(up))
		if height < 1e-3 then return end
		local w1 = newPart("WedgePart")
		w1.Color = col
		if mat then w1.Material = mat end
		w1.Size = V(th, height, math.abs(ab:Dot(back)))
		w1.CFrame = CFrame.fromMatrix((a + bb) / 2, right, up, back)
		put(b, w1)
		local w2 = newPart("WedgePart")
		w2.Color = col
		if mat then w2.Material = mat end
		w2.Size = V(th, height, math.abs(ac:Dot(back)))
		w2.CFrame = CFrame.fromMatrix((a + c) / 2, -right, up, -back)
		put(b, w2)
	end
	-- flat polygon in cf's XY plane, pts = {{x, y}, ...}, fan from the first point
	function K.flat(b, col, cf, pts, th, mat)
		local w = {}
		for i, p in ipairs(pts) do
			w[i] = (cf * CFrame.new(p[1], p[2], 0)).Position
		end
		for i = 2, #w - 1 do
			K.tri(b, col, w[1], w[i], w[i + 1], th, mat)
		end
	end
	-- tapered blade (fins, spear heads): outline in cf's YZ plane, pts = {{halfThickness, y, z}, ...};
	-- thickness goes along cf's X; points with halfThickness 0 are sharp edges / tips
	function K.blade(b, col, cf, pts, mat)
		local n = #pts
		local L, R = {}, {}
		for i, p in ipairs(pts) do
			L[i] = (cf * CFrame.new(-p[1], p[2], p[3])).Position
			R[i] = (cf * CFrame.new(p[1], p[2], p[3])).Position
		end
		for i = 2, n - 1 do
			K.tri(b, col, L[1], L[i], L[i + 1], 0.02, mat)
			K.tri(b, col, R[1], R[i], R[i + 1], 0.02, mat)
		end
		for i = 1, n do
			local j = i % n + 1
			if pts[i][1] > 0 then K.tri(b, col, L[i], R[i], R[j], 0.02, mat) end
			if pts[j][1] > 0 then K.tri(b, col, L[i], R[j], L[j], 0.02, mat) end
		end
	end
	return K
end

-- the R15 skeleton: invisible base parts + rig attachments + Motor6D joints made here
-- (Humanoid:BuildRigFromAttachments made no joints when called from the MCP / edit mode)
local RIG = {
	-- name, size, centre (local, ground = 0), collides
	{ "HumanoidRootPart", V(2, 2, 1), V(0, 1.45, 0), true },
	{ "LowerTorso", V(1.7, 0.5, 1.2), V(0, 1.3, 0), true },
	{ "UpperTorso", V(1.8, 1.2, 1.3), V(0, 2.15, 0), true },
	{ "Head", V(2.8, 2.1, 2.8), V(0, 4.1, 0.15), true },
}
local HIP_HEIGHT = 0.45 -- root centre 1.45 = HipHeight + rootHeight / 2

function M.build(O, parent)
	local model = Instance.new("Model")
	model.Name = "TideShark"
	local P = {}
	local function rigPart(name, size, pos, collide)
		local p = Instance.new("Part")
		p.Name = name
		p.Size = size
		p.CFrame = O * CFrame.new(pos)
		p.Transparency = 1
		p.CanCollide = collide == true
		p.Anchored = true
		p.TopSurface = Enum.SurfaceType.Smooth
		p.BottomSurface = Enum.SurfaceType.Smooth
		p.Parent = model
		P[name] = p
	end
	for _, r in ipairs(RIG) do
		rigPart(r[1], r[2], r[3], r[4])
	end
	for _, s in ipairs({ -1, 1 }) do
		local S = s < 0 and "Left" or "Right"
		rigPart(S .. "UpperArm", V(0.65, 0.8, 0.65), V(1.33 * s, 2.22, 0))
		rigPart(S .. "LowerArm", V(0.6, 0.55, 0.6), V(1.4 * s, 1.67, 0))
		rigPart(S .. "Hand", V(0.6, 0.6, 0.6), V(1.45 * s, 1.15, 0))
		rigPart(S .. "UpperLeg", V(0.75, 0.45, 0.75), V(0.6 * s, 0.85, 0))
		rigPart(S .. "LowerLeg", V(0.7, 0.4, 0.7), V(0.6 * s, 0.47, 0))
		rigPart(S .. "Foot", V(0.85, 0.3, 1.1), V(0.62 * s, 0.15, -0.12))
	end

	local function att(partName, attName, pos, rot)
		local a = Instance.new("Attachment")
		a.Name = attName
		a.CFrame = P[partName].CFrame:Inverse() * (O * CFrame.new(pos) * (rot or CFrame.identity))
		a.Parent = P[partName]
		return a
	end
	-- R15 joint: matching rig attachments in both parts + the Motor6D Roblox's animations drive
	local function joint(attName, p0, p1, pos)
		local a0 = att(p0, attName, pos)
		local a1 = att(p1, attName, pos)
		local m = Instance.new("Motor6D")
		m.Name = attName:gsub("RigAttachment", "")
		m.Part0 = P[p0]
		m.Part1 = P[p1]
		m.C0 = a0.CFrame
		m.C1 = a1.CFrame
		m.Parent = P[p1]
	end
	joint("RootRigAttachment", "HumanoidRootPart", "LowerTorso", V(0, 1.3, 0))
	joint("WaistRigAttachment", "LowerTorso", "UpperTorso", V(0, 1.55, 0))
	joint("NeckRigAttachment", "UpperTorso", "Head", V(0, 2.9, 0))
	for _, s in ipairs({ -1, 1 }) do
		local S = s < 0 and "Left" or "Right"
		joint(S .. "ShoulderRigAttachment", "UpperTorso", S .. "UpperArm", V(1.3 * s, 2.6, 0))
		joint(S .. "ElbowRigAttachment", S .. "UpperArm", S .. "LowerArm", V(1.37 * s, 1.92, 0))
		joint(S .. "WristRigAttachment", S .. "LowerArm", S .. "Hand", V(1.43 * s, 1.42, 0))
		joint(S .. "HipRigAttachment", "LowerTorso", S .. "UpperLeg", V(0.6 * s, 1.08, 0))
		joint(S .. "KneeRigAttachment", S .. "UpperLeg", S .. "LowerLeg", V(0.6 * s, 0.67, 0))
		joint(S .. "AnkleRigAttachment", S .. "LowerLeg", S .. "Foot", V(0.6 * s, 0.3, 0))
		att(S .. "Hand", S .. "GripAttachment", V(1.45 * s, 1.05, 0), CFrame.Angles(rad(-90), 0, 0))
	end

	local hum = Instance.new("Humanoid")
	hum.RigType = Enum.HumanoidRigType.R15
	hum.AutomaticScalingEnabled = false
	hum.HipHeight = HIP_HEIGHT
	Instance.new("Animator").Parent = hum
	hum.Parent = model
	model.PrimaryPart = P.HumanoidRootPart
	model.Parent = parent

	local look = Instance.new("Model")
	look.Name = "Look"
	look.Parent = model
	local K = kit(O, look, function(n) return P[n] end)
	local at = K.at

	-- HEAD ------------------------------------------------------------------
	K.ell("Head", C.BLUE, at(0, 4.05, 0.15), V(3.0, 2.3, 2.6)) -- skull
	for _, s in ipairs({ -1, 1 }) do
		K.ell("Head", C.BLUE, at(0.85 * s, 3.75, 0.1), V(1.6, 1.3, 2.2)) -- wide lower corners
	end
	K.ell("Head", C.BLUE, at(0, 3.98, -0.75), V(1.9, 1.15, 1.9)) -- snout
	K.ell("Head", C.BLUE, at(0, 3.9, -1.2), V(1.2, 0.72, 1.2)) -- snout tip
	K.ell("Head", C.PALE, at(0, 3.5, -0.45), V(2.4, 1.1, 2.3)) -- pale jaw and face
	K.ell("Head", C.PALE, at(0, 3.0, -0.2), V(1.4, 0.6, 1.2)) -- throat
	for _, s in ipairs({ -1, 1 }) do
		-- eye: white, big blue iris looking ahead, pupil, glint, angry brow
		local eye = at(0.63 * s, 3.97, -1.34, 0, -34 * s, 0)
		K.ell("Head", C.WHITE, eye, V(0.62, 0.46, 0.3))
		K.ell("Head", C.IRIS, eye * CFrame.new(-0.07 * s, -0.03, -0.11), V(0.32, 0.36, 0.14))
		K.ell("Head", C.INK, eye * CFrame.new(-0.08 * s, -0.03, -0.17), V(0.15, 0.2, 0.06))
		K.ball("Head", C.WHITE, eye * CFrame.new(-0.03 * s, 0.04, -0.2), 0.07)
		K.box("Head", C.INK, eye * CFrame.new(0, 0.19, -0.02) * CFrame.Angles(rad(-20), 0, rad(18 * s)), V(0.72, 0.12, 0.16))
		-- nostril
		K.ell("Head", C.INK, at(0.2 * s, 3.62, -1.55, 0, 0, -20 * s), V(0.12, 0.06, 0.06))
		-- frown
		K.ell("Head", C.INK, at(0.19 * s, 3.29, -1.47, 0, -12 * s, -14 * s), V(0.42, 0.055, 0.07))
		-- gills
		for i = 0, 2 do
			K.ell("Head", C.INK, at((1.63 - i * 0.05) * s, 3.78, 0.05 + i * 0.27, 18, 0, 0), V(0.07, 0.55 - i * 0.07, 0.1))
		end
	end
	-- dorsal fin, swept back
	K.blade("Head", C.BLUE, at(0, 0, 0), {
		{ 0.6, 4.95, -0.3 }, { 0.32, 6.0, 0.4 }, { 0, 6.65, 1.55 }, { 0.12, 5.6, 1.15 }, { 0.5, 4.8, 1.0 },
	})

	-- BODY ------------------------------------------------------------------
	K.ell("UpperTorso", C.BLUE, at(0, 2.2, 0.05), V(1.95, 1.45, 1.45))
	K.ell("UpperTorso", C.BLUE, at(0, 2.75, 0.15), V(1.7, 0.8, 1.3)) -- neck / upper back
	K.ell("UpperTorso", C.PALE, at(0, 2.18, -0.3), V(1.15, 1.32, 0.95))
	for _, s in ipairs({ -1, 1 }) do
		K.ell("UpperTorso", C.BLUE, at(0.95 * s, 2.5, 0.03), V(0.85, 0.78, 0.88))
	end
	K.ell("LowerTorso", C.BLUE, at(0, 1.3, 0.05), V(1.75, 0.85, 1.3))
	K.ell("LowerTorso", C.PALE, at(0, 1.02, -0.22), V(0.62, 0.5, 0.7))
	-- sash, gold buckle with a red gem, bow loops, two ribbons
	K.ring("LowerTorso", C.RED, at(0, 1.43, 0.05, 0, 0, 90), V(0.44, 1.98, 1.98), V(1, 1, 0.72))
	K.ring("LowerTorso", C.RED_DK, at(0, 1.33, 0.05, 0, 0, 90), V(0.06, 2.0, 2.0), V(1, 1, 0.725))
	K.ring("LowerTorso", C.GOLD, at(0, 1.45, -0.68, 0, 90, 0), V(0.14, 0.5, 0.5), V(1, 1.25, 1))
	K.ring("LowerTorso", C.GOLD_DK, at(0, 1.45, -0.73, 0, 90, 0), V(0.08, 0.38, 0.38), V(1, 1.25, 1))
	K.ell("LowerTorso", C.GEM, at(0, 1.45, -0.77), V(0.24, 0.32, 0.12), NEON)
	K.ball("LowerTorso", C.WHITE, at(-0.05, 1.53, -0.83), 0.06)
	for _, s in ipairs({ -1, 1 }) do
		K.ell("LowerTorso", C.RED, at(0.42 * s, 1.47, -0.62, 0, -15 * s, -12 * s), V(0.55, 0.38, 0.25))
	end
	K.flat("LowerTorso", C.RED, at(0, 0, -0.7), { { 0.02, 1.32 }, { 0.3, 1.3 }, { 0.46, 0.45 }, { 0.3, 0.6 }, { 0.12, 0.4 } }, 0.06)
	K.flat("LowerTorso", C.RED, at(0, 0, -0.68), { { -0.02, 1.3 }, { -0.3, 1.28 }, { -0.42, 0.65 }, { -0.27, 0.78 }, { -0.12, 0.62 } }, 0.06)
	-- tail + crescent tail fin, curling a little to the right so it shows from the front
	local tf = at(0, 0, 0.35, 0, 38, 0) * CFrame.new(0, 0, -0.35)
	K.ell("LowerTorso", C.BLUE, tf * CFrame.new(0, 1.22, 0.72) * CFrame.Angles(rad(-12), 0, 0), V(0.92, 0.78, 1.15))
	K.ell("LowerTorso", C.BLUE, tf * CFrame.new(0, 1.1, 1.32) * CFrame.Angles(rad(-8), 0, 0), V(0.62, 0.54, 1.0))
	K.ell("LowerTorso", C.BLUE, tf * CFrame.new(0, 1.05, 1.82), V(0.36, 0.36, 0.72))
	K.blade("LowerTorso", C.BLUE, tf, {
		{ 0.1, 1.15, 1.95 }, { 0.06, 1.45, 2.3 }, { 0, 2.05, 2.75 }, { 0.03, 1.3, 2.45 },
		{ 0, 0.55, 2.7 }, { 0.06, 0.85, 2.4 }, { 0.1, 0.98, 1.98 },
	})

	-- ARMS + LEGS -------------------------------------------------------------
	for _, s in ipairs({ -1, 1 }) do
		local S = s < 0 and "Left" or "Right"
		local UA, LA, H = S .. "UpperArm", S .. "LowerArm", S .. "Hand"
		K.ell(UA, C.BLUE, at(1.33 * s, 2.22, 0), V(0.74, 0.9, 0.74))
		K.ring(UA, C.GOLD, at(1.34 * s, 2.2, 0, 0, 0, 90), V(0.3, 0.82, 0.82))
		K.ring(UA, C.GOLD_DK, at(1.34 * s, 2.36, 0, 0, 0, 90), V(0.07, 0.86, 0.86))
		K.ring(UA, C.GOLD_DK, at(1.34 * s, 2.04, 0, 0, 0, 90), V(0.07, 0.86, 0.86))
		for k = 0, 3 do -- blue wave marks on the arm band
			local a = rad(45 + 90 * k)
			K.ell(UA, C.BLUE_DK, at(1.34 * s + math.cos(a) * 0.405, 2.2, math.sin(a) * 0.405, 0, -math.deg(a), 0), V(0.05, 0.14, 0.22))
		end
		K.ell(LA, C.BLUE, at(1.4 * s, 1.67, 0), V(0.68, 0.7, 0.68))
		K.ring(LA, C.GOLD, at(1.41 * s, 1.55, 0, 0, 0, 90), V(0.26, 0.8, 0.8))
		for k = 0, 7 do -- studs on the wrist band
			local a = rad(22.5 + 45 * k)
			K.ball(LA, C.GOLD_DK, at(1.41 * s + math.cos(a) * 0.4, 1.55, math.sin(a) * 0.4), 0.1)
		end
		K.ell(H, C.BLUE, at(1.45 * s, 1.2, 0), V(0.62, 0.58, 0.66))
		for k = -1, 1 do
			K.ell(H, C.BLUE, at(1.47 * s, 0.93, k * 0.2), V(0.24, 0.44, 0.22))
		end
		K.ell(H, C.BLUE, at(1.36 * s, 1.07, -0.3, 35, 0, 0), V(0.22, 0.38, 0.22))

		local UL, LL, F = S .. "UpperLeg", S .. "LowerLeg", S .. "Foot"
		K.ell(UL, C.BLUE, at(0.6 * s, 0.9, 0.02), V(0.88, 0.85, 0.88))
		K.ell(UL, C.PALE, at(1.0 * s, 0.82, -0.12, 0, 0, -18 * s), V(0.12, 0.46, 0.24))
		K.ell(LL, C.BLUE, at(0.6 * s, 0.45, 0), V(0.8, 0.62, 0.8))
		K.ell(F, C.BLUE, at(0.62 * s, 0.22, -0.14), V(0.98, 0.44, 1.28))
		for k = -1, 1 do
			K.ell(F, C.PALE, at(0.62 * s + k * 0.3, 0.14, -0.66), V(0.3, 0.26, 0.36))
		end
	end

	-- comic outline round the whole silhouette
	local hl = Instance.new("Highlight")
	hl.FillTransparency = 1
	hl.OutlineColor = C.INK
	hl.OutlineTransparency = 0
	hl.DepthMode = Enum.HighlightDepthMode.Occluded
	hl.Parent = model
	return model
end

-- the golden trident as a Tool; local y 0 = the butt of the shaft, the hand holds it at y 1.9
function M.trident()
	local tool = Instance.new("Tool")
	tool.Name = "Trident"
	tool.ToolTip = "Tide Trident"
	tool.CanBeDropped = false
	tool.Grip = CFrame.new(0, -0.98, 0)
	local O = CFrame.new(0, 80, 0)
	local handle = newPart("Part")
	handle.Name = "Handle"
	handle.Size = V(0.3, 5.75, 0.3)
	handle.CFrame = O * CFrame.new(0, 2.875, 0)
	handle.Transparency = 1
	handle.Parent = tool
	local K = kit(O, tool, function() return handle end)
	local at = K.at
	local H = "Handle"
	K.ball(H, C.GOLD, at(0, 0.14, 0), 0.3)
	K.ring(H, C.GOLD, at(0, 0.3, 0, 0, 0, 90), V(0.1, 0.32, 0.32))
	K.ring(H, C.GOLD_DK, at(0, 1.95, 0, 0, 0, 90), V(3.3, 0.2, 0.2))
	K.ring(H, C.GOLD, at(0, 3.62, 0, 0, 0, 90), V(0.1, 0.34, 0.34))
	K.ring(H, C.GOLD, at(0, 3.76, 0, 0, 0, 90), V(0.16, 0.3, 0.3))
	for i = -1, 1 do
		K.ball(H, C.GOLD_DK, at(i * 0.09, 3.76, -0.14), 0.07)
	end
	K.ring(H, C.GOLD, at(0, 3.9, 0, 0, 0, 90), V(0.1, 0.36, 0.36))
	K.ell(H, C.GOLD, at(0, 4.02, 0), V(0.36, 0.22, 0.3))
	K.ell(H, C.GOLD, at(0, 4.25, 0), V(0.5, 0.5, 0.22))
	K.ell(H, C.AQUA, at(0, 4.27, -0.09), V(0.16, 0.24, 0.08), NEON)
	-- blades lie in the XY plane: with yaw 90 a blade point {h, y, z} lands at x = z, thickness along z
	local face = at(0, 0, 0, 0, 90, 0)
	K.blade(H, C.GOLD, face, { { 0, 5.75, 0 }, { 0.07, 4.85, 0.2 }, { 0.08, 4.4, 0.07 }, { 0.08, 4.4, -0.07 }, { 0.07, 4.85, -0.2 } })
	for _, s in ipairs({ -1, 1 }) do
		K.blade(H, C.GOLD, face, { { 0.07, 4.12, 0.2 * s }, { 0, 4.02, 0.64 * s }, { 0.05, 4.6, 0.7 * s }, { 0.04, 4.62, 0.38 * s }, { 0.07, 4.36, 0.12 * s } })
		K.blade(H, C.GOLD, face, { { 0.04, 4.62, 0.38 * s }, { 0.05, 4.6, 0.7 * s }, { 0, 5.25, 0.52 * s } })
	end
	return tool
end

local EQUIP_SRC = [[
-- gives the shark its trident in hand on every spawn
local char = script.Parent
local plr = game:GetService("Players"):GetPlayerFromCharacter(char)
local hum = char:WaitForChild("Humanoid")
if not plr then return end
local tool = plr:WaitForChild("Backpack"):WaitForChild("Trident", 10)
if tool then hum:EquipTool(tool) end
]]

local SWING_SRC = [[
-- click = swing the trident (Roblox's own tool slash animation)
local tool = script.Parent
local last = 0
tool.Activated:Connect(function()
	if os.clock() - last < 0.6 then return end
	last = os.clock()
	local v = Instance.new("StringValue")
	v.Name = "toolanim"
	v.Value = "Slash"
	v.Parent = tool
	game:GetService("Debris"):AddItem(v, 1)
end)
]]

local function setAnchored(root, on)
	for _, d in ipairs(root:GetDescendants()) do
		if d:IsA("BasePart") then d.Anchored = on end
	end
end

-- builds everything: a display statue in Workspace, the StarterCharacter, the Trident tool
function M.run()
	local SP = game:GetService("StarterPlayer")
	local pack = game:GetService("StarterPack")
	for _, old in ipairs({
		workspace:FindFirstChild("TideShark_Display"), workspace:FindFirstChild("Trident_Display"),
		SP:FindFirstChild("StarterCharacter"), pack:FindFirstChild("Trident"),
		SP.StarterCharacterScripts:FindFirstChild("EquipTrident"),
	}) do
		old:Destroy()
	end
	local base = workspace:FindFirstChild("Baseplate")
	local groundY = base and (base.Position.Y + base.Size.Y / 2) or 0
	local O = CFrame.new(0, groundY, 14)

	local shark = M.build(O, workspace)
	local char = shark:Clone()
	char.Name = "StarterCharacter"
	setAnchored(char, false)
	char.Parent = SP
	shark.Name = "TideShark_Display"
	shark.Humanoid:Destroy()

	local tool = M.trident()
	local swing = Instance.new("Script")
	swing.Name = "Swing"
	swing.Source = SWING_SRC
	swing.Parent = tool
	local shown = Instance.new("Model")
	shown.Name = "Trident_Display"
	for _, c in ipairs(tool:Clone():GetChildren()) do
		if c:IsA("BasePart") then c.Parent = shown end
	end
	shown.PrimaryPart = shown:FindFirstChild("Handle")
	shown:PivotTo(O * CFrame.new(2.9, 2.875, 0.3))
	shown.Parent = workspace
	setAnchored(tool, false)
	tool.Parent = pack

	local equip = Instance.new("Script")
	equip.Name = "EquipTrident"
	equip.Source = EQUIP_SRC
	equip.Parent = SP.StarterCharacterScripts
	SP.LoadCharacterAppearance = false
	return shark
end

return M
