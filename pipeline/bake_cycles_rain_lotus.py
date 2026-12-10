#!/usr/bin/env python3
"""
V9.0 S5 Masterpiece — Blender 5.0 Metal GPU Cycles Sculptural Jiangnan Rain-Lotus Mirror Courtyard
(`pipeline/bake_cycles_rain_lotus.py`).

Built directly on `pipeline/cycles_bake_lib.py` (Track A: Bounded Architectural Diorama 1:1 Reuse):
  1. Suzhou Museum / Amanfayun-Grade Miniature Architectural Courtyard Pond:
     - `Courtyard_Paving` (1K atlas, R=88m): Seamless wet Suzhou dark-grey slate flagstones + architectural
       stepping-stone path (`青石汀步`) framing the top of 9:16 portrait canvas (zero horizon clip, zero dark void!)
     - `Stone_Pond_Basin` (2K Stage atlas): Individual beveled & jointed Suzhou bluestone coping blocks
       (7 chamfered stone blocks per side + corner quoins) + oiled dark-teak zen deck border + submerged
       celadon-slate pond bed with 3 physically milled harmonic stone/celadon/bronze rings (`R = 2.65, 4.30, 5.95m`),
       smooth river pebbles (`鹅卵石`), & hidden overhanging underwater perimeter cove LED strip!
     - `Garden_Lanterns_And_Bamboo` (2K Props atlas):
       * 4 Monumental Corner Carved Hexagonal Stone Garden Lanterns (`六角石灯笼`) with sweeping eaves,
         bronze lattice collars, & blazing 2700K warm candle cores!
       * 2 Hero-Scaled Sculpted Green-Bamboo Shishi-Odoshi Water-Spouts (`青竹惊鹿引水筒`) with bamboo nodes,
         bronze collars, carved dark granite splash bowls & mossy garden stones!
       * 2 Sculpted Courtyard Scholar Rocks (`太湖景石`) framing upper garden corners!
       * Central 2-Tier Sculpted Song Longquan Celadon Porcelain Lotus-Petal Dish (`龙泉青瓷莲瓣台`) at `(0, 0)`!
       * 8 Sculpted 16-Petal Floating Porcelain Lotus Lanterns (`浮水莲花灯`) + 4 Lotus Buds (`含苞荷花`)!
       * 16 Sculpted Undulating Botanical Rain-Wet Emerald Lotus Leaves (`雨洗翡翠荷叶`) with authentic V-notches!
       * Reusable Sculpted Botanical Lotus-Leaf Beat-Pad Template (`Lotus_Pad_Node`, cloned in Three.js!)
  2. Dual-Mood Apple Silicon Metal GPU Cycles 32-bit HDR 2K Baking + ACES Filmic Tone Mapping:
     - `verse`  : Misty Jiangnan Morning Rain Courtyard (soft silver-celadon rain sky + damp bluestone sheen)
     - `climax` : Moonlit Obsidian Mirror Pond + BLAZING 2700K Stone Lanterns, Floating Lotus Lanterns & Underwater Gold Glow!
"""

import math
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from cycles_bake_lib import (
    add_bevel,
    bake_group_atlas,
    clear_scene,
    create_box,
    create_cylinder,
    create_lookat_camera,
    create_profile_ring,
    export_draco_glb,
    join_objects,
    link_obj,
    make_collection,
    render_beauty_still,
    set_bsdf,
    set_metallic_bake_proxy,
    setup_cycles_gpu,
    smooth_shade,
    unwrap_group_shared_uv,
)

ORBIT_RINGS = [2.65, 4.30, 5.95]


# ======================== Organic Sculptural Builders ========================

def create_sculpted_lotus_leaf(
    name: str,
    cx: float, cy: float, cz: float,
    radius: float,
    rot_z: float,
    mat, col,
    cup_depth: float = 0.08,
    thickness: float = 0.028,
    segs: int = 28,
):
    """Build an authentic cupped botanical lotus leaf with wavy ruffled rim & natural V-notch slit."""
    bm = bmesh.new()
    rings = 4
    v_center_top = bm.verts.new((0.0, 0.0, 0.0))
    v_center_bot = bm.verts.new((0.0, 0.0, -thickness))

    top_grid = []
    bot_grid = []
    arc_span = math.radians(342.0)
    start_ang = math.radians(9.0)

    for r_i in range(1, rings + 1):
        frac = r_i / rings
        t_row = []
        b_row = []
        for s_i in range(segs + 1):
            u = s_i / segs
            ang = start_ang + u * arc_span
            lobe = 1.0 + 0.045 * math.sin(u * math.tau * 7.0) * (frac ** 1.4)
            notch_pinch = 1.0 - 0.10 * math.exp(-((u * 14.0) ** 2)) - 0.10 * math.exp(-(((1.0 - u) * 14.0) ** 2))
            rad = radius * frac * lobe * notch_pinch
            x = rad * math.cos(ang)
            y = rad * math.sin(ang)
            wave_z = 0.018 * radius * math.sin(u * math.tau * 9.0) * (frac ** 2.0)
            z_top = cup_depth * (frac ** 1.65) + wave_z
            z_bot = z_top - thickness * (1.0 - 0.35 * frac)
            t_row.append(bm.verts.new((x, y, z_top)))
            b_row.append(bm.verts.new((x, y, z_bot)))
        top_grid.append(t_row)
        bot_grid.append(b_row)

    bm.verts.ensure_lookup_table()
    for s_i in range(segs):
        bm.faces.new((v_center_top, top_grid[0][s_i], top_grid[0][s_i + 1]))
        bm.faces.new((v_center_bot, bot_grid[0][s_i + 1], bot_grid[0][s_i]))
    for r_i in range(rings - 1):
        for s_i in range(segs):
            bm.faces.new((top_grid[r_i][s_i], top_grid[r_i + 1][s_i], top_grid[r_i + 1][s_i + 1], top_grid[r_i][s_i + 1]))
            bm.faces.new((bot_grid[r_i][s_i], bot_grid[r_i][s_i + 1], bot_grid[r_i + 1][s_i + 1], bot_grid[r_i + 1][s_i]))
    for s_i in range(segs):
        bm.faces.new((top_grid[-1][s_i], bot_grid[-1][s_i], bot_grid[-1][s_i + 1], top_grid[-1][s_i + 1]))
    bm.faces.new((v_center_top, v_center_bot, bot_grid[0][0], top_grid[0][0]))
    bm.faces.new((v_center_top, top_grid[0][-1], bot_grid[0][-1], v_center_bot))
    for r_i in range(rings - 1):
        bm.faces.new((top_grid[r_i][0], bot_grid[r_i][0], bot_grid[r_i + 1][0], top_grid[r_i + 1][0]))
        bm.faces.new((top_grid[r_i][-1], top_grid[r_i + 1][-1], bot_grid[r_i + 1][-1], bot_grid[r_i][-1]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)
    obj.location = (cx, cy, cz)
    obj.rotation_euler = (0.0, 0.0, rot_z)
    if mat:
        obj.data.materials.append(mat)
    smooth_shade(obj)
    return obj


def create_curved_lotus_petal(
    name: str,
    cx: float, cy: float, cz: float,
    ang_z: float,
    length: float,
    width: float,
    lift_rad: float,
    mat, col,
    thick: float = 0.024,
):
    """Build a single sculpted 3D cupped porcelain lotus petal with pointed tip and curved belly."""
    bm = bmesh.new()
    u_steps = [0.0, 0.25, 0.56, 0.84, 1.0]
    w_prof = [0.30, 0.92, 1.00, 0.54, 0.06]
    cup_z = [0.0, 0.09, 0.15, 0.10, 0.02]

    top_rows = []
    bot_rows = []
    for i, u in enumerate(u_steps):
        r_dist = u * length
        z_curve = math.sin(u * math.pi * 0.55) * length * math.sin(lift_rad) + 0.05 * length * (u ** 2)
        hw = 0.5 * width * w_prof[i]
        cz_i = cup_z[i] * width
        t_row = [
            bm.verts.new((r_dist, -hw, z_curve + cz_i)),
            bm.verts.new((r_dist, 0.0, z_curve)),
            bm.verts.new((r_dist,  hw, z_curve + cz_i)),
        ]
        b_row = [
            bm.verts.new((r_dist, -hw, z_curve + cz_i - thick * 0.7)),
            bm.verts.new((r_dist, 0.0, z_curve - thick)),
            bm.verts.new((r_dist,  hw, z_curve + cz_i - thick * 0.7)),
        ]
        top_rows.append(t_row)
        bot_rows.append(b_row)

    bm.verts.ensure_lookup_table()
    for i in range(len(u_steps) - 1):
        for j in range(2):
            bm.faces.new((top_rows[i][j], top_rows[i + 1][j], top_rows[i + 1][j + 1], top_rows[i][j + 1]))
            bm.faces.new((bot_rows[i][j], bot_rows[i][j + 1], bot_rows[i + 1][j + 1], bot_rows[i + 1][j]))
        bm.faces.new((top_rows[i][0], bot_rows[i][0], bot_rows[i + 1][0], top_rows[i + 1][0]))
        bm.faces.new((top_rows[i][2], top_rows[i + 1][2], bot_rows[i + 1][2], bot_rows[i][2]))
    for j in range(2):
        bm.faces.new((top_rows[0][j], top_rows[0][j + 1], bot_rows[0][j + 1], bot_rows[0][j]))
        bm.faces.new((top_rows[-1][j], bot_rows[-1][j], bot_rows[-1][j + 1], top_rows[-1][j + 1]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)
    obj.location = (cx, cy, cz)
    obj.rotation_euler = (0.0, 0.0, ang_z)
    if mat:
        obj.data.materials.append(mat)
    smooth_shade(obj)
    return obj


def create_river_stone(name: str, cx: float, cy: float, cz: float, rx: float, ry: float, rz: float, rot_z: float, mat, col, seed: int = 1):
    """Build a smooth organically sculpted river boulder / scholar rock with subtle natural faceting."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0)
    for v in bm.verts:
        p = v.co
        # Smooth organic rock contour displacement
        n1 = math.sin(p.x * 2.4 + seed * 1.3) * math.cos(p.y * 2.1 - seed * 0.7) * 0.12
        n2 = math.sin(p.z * 3.1 + p.x * 1.8 + seed) * 0.07
        fac = 1.0 + n1 + n2
        v.co = Vector((p.x * rx * fac, p.y * ry * fac, p.z * rz * fac))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)
    obj.location = (cx, cy, cz)
    obj.rotation_euler = (0.0, 0.0, rot_z)
    if mat:
        obj.data.materials.append(mat)
    smooth_shade(obj)
    return obj


def build_floating_lotus_lantern(prefix: str, cx: float, cy: float, cz: float, scale: float, mats, col):
    """Build a sculpted 16-petal translucent porcelain floating lotus lantern with glowing 2700K candle core."""
    parts = []
    parts.append(create_sculpted_lotus_leaf(
        f"{prefix}_Coaster", cx, cy, cz - 0.02, 0.68 * scale, (cx + cy) * 0.7,
        mats["lotus_leaf"], col, cup_depth=0.045 * scale, thickness=0.024, segs=22
    ))
    for k in range(8):
        a = (k / 8) * math.tau + 0.15
        parts.append(create_curved_lotus_petal(
            f"{prefix}_OuterP_{k}", cx, cy, cz + 0.02, a,
            length=0.58 * scale, width=0.29 * scale, lift_rad=0.40,
            mat=mats["lotus_petal"], col=col
        ))
    for k in range(8):
        a = (k / 8) * math.tau + 0.15 + math.pi / 8.0
        parts.append(create_curved_lotus_petal(
            f"{prefix}_InnerP_{k}", cx, cy, cz + 0.05, a,
            length=0.42 * scale, width=0.23 * scale, lift_rad=0.78,
            mat=mats["lotus_petal_inner"], col=col
        ))
    parts.append(create_cylinder(
        f"{prefix}_Candle", cx, cy, cz + 0.16 * scale,
        0.13 * scale, 0.10 * scale, 0.16 * scale,
        mats["lantern_flame"], col, segs=18, bevel=0.02 * scale
    ))
    return parts


def build_lotus_bud(prefix: str, cx: float, cy: float, cz: float, scale: float, mats, col):
    """Build an upright closed blush-porcelain lotus bud rising gracefully on a slender green stem."""
    parts = []
    parts.append(create_cylinder(
        f"{prefix}_Stem", cx, cy, cz + 0.18 * scale, 0.03 * scale, 0.024 * scale, 0.44 * scale,
        mats["bamboo"], col, segs=10, bevel=0.0
    ))
    for k in range(6):
        a = (k / 6) * math.tau + 0.2
        parts.append(create_curved_lotus_petal(
            f"{prefix}_BudP_{k}", cx, cy, cz + 0.34 * scale, a,
            length=0.34 * scale, width=0.22 * scale, lift_rad=1.22,
            mat=mats["lotus_petal"], col=col, thick=0.018
        ))
    return parts


def build_stone_garden_lantern(prefix: str, cx: float, cy: float, base_z: float, mats, col):
    """Build a classic Suzhou / Kyoto carved hexagonal bluestone garden lantern (`六角石灯笼`)."""
    parts = []
    parts.append(create_cylinder(
        f"{prefix}_Base1", cx, cy, base_z + 0.16, 0.90, 0.78, 0.32, mats["bluestone"], col, segs=6, bevel=0.032
    ))
    parts.append(create_cylinder(
        f"{prefix}_Base2", cx, cy, base_z + 0.40, 0.64, 0.52, 0.20, mats["bluestone"], col, segs=6, bevel=0.024
    ))
    parts.append(create_cylinder(
        f"{prefix}_Shaft", cx, cy, base_z + 0.94, 0.34, 0.29, 0.92, mats["bluestone"], col, segs=6, bevel=0.022
    ))
    parts.append(create_cylinder(
        f"{prefix}_Tray", cx, cy, base_z + 1.50, 0.46, 0.72, 0.26, mats["bluestone"], col, segs=6, bevel=0.028
    ))
    fire_z = base_z + 1.98
    for i in range(6):
        ang = (i / 6) * math.tau
        px = cx + math.cos(ang) * 0.50
        py = cy + math.sin(ang) * 0.50
        parts.append(create_cylinder(
            f"{prefix}_Pillar_{i}", px, py, fire_z, 0.064, 0.060, 0.72, mats["bluestone"], col, segs=8, bevel=0.012
        ))
    parts.append(create_cylinder(
        f"{prefix}_GlowCore", cx, cy, fire_z, 0.34, 0.32, 0.60, mats["lantern_flame"], col, segs=18, bevel=0.0
    ))
    for rz in (fire_z - 0.30, fire_z + 0.30):
        ring_p = create_profile_ring(
            f"{prefix}_BronzeBand_{rz:.2f}",
            [(0.45, rz - 0.032), (0.52, rz - 0.032), (0.52, rz + 0.032), (0.45, rz + 0.032)],
            6, mats["bronze"], col, bevel=0.006
        )
        ring_p.location = (cx, cy, 0.0)
        parts.append(ring_p)
    roof_prof = [
        (0.06, base_z + 2.94), (0.45, base_z + 2.82), (1.04, base_z + 2.48),
        (1.16, base_z + 2.40), (1.08, base_z + 2.30), (0.56, base_z + 2.30), (0.06, base_z + 2.30)
    ]
    roof = create_profile_ring(f"{prefix}_Roof", roof_prof, 6, mats["bluestone"], col, bevel=0.024)
    roof.location = (cx, cy, 0.0)
    parts.append(roof)
    parts.append(create_cylinder(
        f"{prefix}_FinialBase", cx, cy, base_z + 3.02, 0.26, 0.15, 0.16, mats["bronze"], col, segs=16, bevel=0.018
    ))
    parts.append(create_cylinder(
        f"{prefix}_FinialTip", cx, cy, base_z + 3.22, 0.15, 0.02, 0.26, mats["bluestone"], col, segs=16, bevel=0.016
    ))
    return parts


def build_bamboo_shishi_odoshi(prefix: str, cx: float, cy: float, base_z: float, yaw: float, mats, col, sc: float = 1.50):
    """Build a hero-scaled sculpted Jiangnan bamboo water-spout (`青竹惊鹿引水筒`) + carved granite catch bowl."""
    parts = []
    ca, sa = math.cos(yaw), math.sin(yaw)

    def local_pt(lx, ly, lz):
        lx *= sc; ly *= sc; lz *= sc
        return (cx + lx * ca - ly * sa, cy + lx * sa + ly * ca, base_z + lz)

    # Carved dark granite hollow splash basin + 2 mossy stones beside it
    bx, by, bz = local_pt(0.45, 0.0, 0.12)
    basin_prof = [
        (0.04, bz - 0.12 * sc), (0.52 * sc, bz - 0.12 * sc), (0.58 * sc, bz + 0.14 * sc),
        (0.44 * sc, bz + 0.16 * sc), (0.38 * sc, bz + 0.02 * sc), (0.04, bz + 0.02 * sc),
    ]
    basin = create_profile_ring(f"{prefix}_GraniteBowl", basin_prof, 28, mats["bluestone"], col, bevel=0.018)
    basin.location = (bx, by, 0.0)
    parts.append(basin)

    # 2 smooth wet river stones flanking the bamboo fountain
    s1x, s1y, s1z = local_pt(-0.32, 0.56, 0.16)
    parts.append(create_river_stone(f"{prefix}_Stone1", s1x, s1y, s1z, 0.34 * sc, 0.26 * sc, 0.20 * sc, yaw + 0.4, mats["bluestone"], col, seed=7))
    s2x, s2y, s2z = local_pt(-0.12, -0.58, 0.12)
    parts.append(create_river_stone(f"{prefix}_Stone2", s2x, s2y, s2z, 0.28 * sc, 0.22 * sc, 0.15 * sc, yaw - 0.6, mats["bluestone"], col, seed=13))

    for side in (-0.34, 0.34):
        px, py, pz = local_pt(-0.18, side, 0.56)
        parts.append(create_cylinder(
            f"{prefix}_Post_{side}", px, py, pz, 0.078 * sc, 0.070 * sc, 1.12 * sc, mats["bamboo"], col, segs=18, bevel=0.012
        ))
        for nz in (0.34, 0.76):
            nx, ny, nzz = local_pt(-0.18, side, nz)
            parts.append(create_cylinder(
                f"{prefix}_PostNode_{side}_{nz}", nx, ny, nzz, 0.092 * sc, 0.092 * sc, 0.045 * sc, mats["bamboo"], col, segs=18, bevel=0.008
            ))
    hx, hy, hz = local_pt(-0.18, 0.0, 0.84)
    hbar = create_cylinder(f"{prefix}_Crossbar", 0, 0, 0, 0.055 * sc, 0.055 * sc, 0.92 * sc, mats["bamboo"], col, segs=16, bevel=0.008)
    hbar.rotation_euler = (math.pi * 0.5, 0.0, yaw)
    hbar.location = (hx, hy, hz)
    parts.append(hbar)

    pipe_x, pipe_y, pipe_z = local_pt(0.28, 0.0, 0.82)
    pipe = create_cylinder(f"{prefix}_Spout", 0, 0, 0, 0.115 * sc, 0.098 * sc, 1.65 * sc, mats["bamboo"], col, segs=20, bevel=0.014)
    pipe.rotation_euler = (0.0, math.radians(74.0), yaw)
    pipe.location = (pipe_x, pipe_y, pipe_z)
    parts.append(pipe)

    for d_off, is_bronze in [(-0.42, False), (-0.08, True), (0.32, False)]:
        rx, ry, rz = local_pt(0.28 + d_off * math.sin(math.radians(74.0)), 0.0, 0.82 - d_off * math.cos(math.radians(74.0)))
        ring = create_cylinder(
            f"{prefix}_SpoutRing_{d_off}", 0, 0, 0,
            (0.128 if is_bronze else 0.122) * sc, (0.128 if is_bronze else 0.122) * sc,
            (0.068 if is_bronze else 0.044) * sc,
            mats["bronze"] if is_bronze else mats["bamboo"], col, segs=20, bevel=0.008
        )
        ring.rotation_euler = (0.0, math.radians(74.0), yaw)
        ring.location = (rx, ry, rz)
        parts.append(ring)
    return parts


# ======================== Jiangnan Architectural PBR Material Library ========================

def build_materials():
    mats = {}

    # 1. Outer Suzhou Wet Bluestone Courtyard Flagstone Paving (seamless 88m surround, rich slate variation!)
    m = bpy.data.materials.new("Mat_Courtyard_Slate")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.5
    brick.inputs["Scale"].default_value = 0.26
    brick.inputs["Mortar Size"].default_value = 0.012
    brick.inputs["Mortar Smooth"].default_value = 0.35
    brick.inputs["Brick Width"].default_value = 1.30
    brick.inputs["Row Height"].default_value = 0.88
    brick.inputs["Color1"].default_value = (0.21, 0.235, 0.245, 1.0)
    brick.inputs["Color2"].default_value = (0.175, 0.198, 0.208, 1.0)
    brick.inputs["Mortar"].default_value = (0.10, 0.125, 0.112, 1.0)
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.08
    bump.inputs["Distance"].default_value = 0.010
    nt.links.new(tc.outputs["Object"], brick.inputs["Vector"])
    nt.links.new(brick.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(brick.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    set_bsdf(bsdf, "Roughness", 0.44)
    set_bsdf(bsdf, "Coat Weight", 0.24)
    mats["courtyard_slate"] = m

    # 2. Honed Architectural Suzhou Bluestone Coping & Carved Stone Lanterns
    m = bpy.data.materials.new("Mat_Bluestone_Coping")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 4.6
    noise.inputs["Detail"].default_value = 10.0
    noise.inputs["Roughness"].default_value = 0.64
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.22
    ramp.color_ramp.elements[0].color = (0.23, 0.26, 0.275, 1.0)
    ramp.color_ramp.elements[1].position = 0.80
    ramp.color_ramp.elements[1].color = (0.36, 0.39, 0.405, 1.0)
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.075
    bump.inputs["Distance"].default_value = 0.008
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    set_bsdf(bsdf, "Roughness", 0.46)
    set_bsdf(bsdf, "Coat Weight", 0.18)
    mats["bluestone"] = m

    # 3. Darker Wet Scholar Rock / Submerged River Pebbles
    m = bpy.data.materials.new("Mat_River_Pebble")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 5.2
    noise.inputs["Detail"].default_value = 9.0
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.25
    ramp.color_ramp.elements[0].color = (0.14, 0.17, 0.175, 1.0)
    ramp.color_ramp.elements[1].position = 0.78
    ramp.color_ramp.elements[1].color = (0.26, 0.285, 0.28, 1.0)
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    set_bsdf(bsdf, "Roughness", 0.34)
    set_bsdf(bsdf, "Coat Weight", 0.45)
    mats["pebble"] = m

    # 4. Submerged Deep Celadon-Jade Riverstone Pond Bed
    m = bpy.data.materials.new("Mat_Pond_Bed")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 2.6
    noise.inputs["Detail"].default_value = 9.0
    noise.inputs["Roughness"].default_value = 0.58
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.22
    ramp.color_ramp.elements[0].color = (0.048, 0.125, 0.122, 1.0)
    ramp.color_ramp.elements[1].position = 0.80
    ramp.color_ramp.elements[1].color = (0.110, 0.225, 0.212, 1.0)
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.06
    bump.inputs["Distance"].default_value = 0.006
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    set_bsdf(bsdf, "Roughness", 0.40)
    set_bsdf(bsdf, "Coat Weight", 0.20)
    mats["pond_bed"] = m

    # 5. Aged Oiled Jiangnan Dark-Teak Architectural Timber Deck
    m = bpy.data.materials.new("Mat_Dark_Teak")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (0.32, 2.2, 1.0)
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 4.2
    noise.inputs["Detail"].default_value = 9.0
    noise.inputs["Distortion"].default_value = 1.6
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.25
    ramp.color_ramp.elements[0].color = (0.145, 0.090, 0.055, 1.0)
    ramp.color_ramp.elements[1].position = 0.78
    ramp.color_ramp.elements[1].color = (0.30, 0.19, 0.115, 1.0)
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.06
    bump.inputs["Distance"].default_value = 0.008
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    set_bsdf(bsdf, "Roughness", 0.44)
    set_bsdf(bsdf, "Coat Weight", 0.16)
    mats["dark_teak"] = m

    # 6. Song Dynasty Longquan Celadon Porcelain Glaze (`天青龙泉青瓷`)
    m = bpy.data.materials.new("Mat_Celadon_Porcelain")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 3.5
    noise.inputs["Detail"].default_value = 6.0
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.24
    ramp.color_ramp.elements[0].color = (0.35, 0.56, 0.54, 1.0)
    ramp.color_ramp.elements[1].position = 0.80
    ramp.color_ramp.elements[1].color = (0.54, 0.72, 0.68, 1.0)
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    set_bsdf(bsdf, "Roughness", 0.18)
    set_bsdf(bsdf, "Coat Weight", 0.90)
    mats["celadon"] = m

    # 7. Deep Rain-Washed Botanical Emerald-Jade Lotus Leaf (`雨洗深翡翠荷叶`)
    m = bpy.data.materials.new("Mat_Lotus_Leaf")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 7.2
    noise.inputs["Detail"].default_value = 10.0
    noise.inputs["Roughness"].default_value = 0.58
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.20
    ramp.color_ramp.elements[0].color = (0.045, 0.175, 0.095, 1.0)
    ramp.color_ramp.elements[1].position = 0.80
    ramp.color_ramp.elements[1].color = (0.118, 0.295, 0.155, 1.0)
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.08
    bump.inputs["Distance"].default_value = 0.008
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    set_bsdf(bsdf, "Roughness", 0.34)
    set_bsdf(bsdf, "Coat Weight", 0.36)
    mats["lotus_leaf"] = m

    # 8. Translucent Porcelain Lotus Lantern Petals (soft blush-rose outer, warm ivory inner!)
    m = bpy.data.materials.new("Mat_Lotus_Petal")
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    set_bsdf(bsdf, "Base Color", (0.86, 0.69, 0.67, 1.0))
    set_bsdf(bsdf, "Roughness", 0.28)
    set_bsdf(bsdf, "Coat Weight", 0.28)
    mats["lotus_petal"] = m

    m = bpy.data.materials.new("Mat_Lotus_Petal_Inner")
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    set_bsdf(bsdf, "Base Color", (0.92, 0.84, 0.74, 1.0))
    set_bsdf(bsdf, "Roughness", 0.24)
    set_bsdf(bsdf, "Coat Weight", 0.28)
    mats["lotus_petal_inner"] = m

    # 9. Rain-Washed Jiangnan Green Bamboo (`青竹`)
    m = bpy.data.materials.new("Mat_Bamboo")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.8, 1.8, 0.25)
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 6.5
    noise.inputs["Detail"].default_value = 8.0
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.24
    ramp.color_ramp.elements[0].color = (0.14, 0.26, 0.115, 1.0)
    ramp.color_ramp.elements[1].position = 0.78
    ramp.color_ramp.elements[1].color = (0.29, 0.41, 0.185, 1.0)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    set_bsdf(bsdf, "Roughness", 0.30)
    set_bsdf(bsdf, "Coat Weight", 0.32)
    mats["bamboo"] = m

    # 10. Antique Patinated Temple Bronze
    m = bpy.data.materials.new("Mat_Antique_Bronze")
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    set_bsdf(bsdf, "Base Color", (0.50, 0.36, 0.18, 1.0))
    set_bsdf(bsdf, "Metallic", 0.86)
    set_bsdf(bsdf, "Roughness", 0.26)
    mats["bronze"] = m

    # 11. 2700K Warm Candle Flame Core (Stone Lanterns + 8 Floating Lotus Lanterns)
    m = bpy.data.materials.new("Mat_Lantern_Flame")
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    set_bsdf(bsdf, "Base Color", (1.0, 0.84, 0.56, 1.0))
    set_bsdf(bsdf, "Emission Color", (1.0, 0.68, 0.26, 1.0))
    set_bsdf(bsdf, "Emission Strength", 2.2)
    mats["lantern_flame"] = m

    # 12. Submerged Pond Rim Cove LED Strip
    m = bpy.data.materials.new("Mat_Underwater_Cove")
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    set_bsdf(bsdf, "Base Color", (0.72, 0.92, 0.90, 1.0))
    set_bsdf(bsdf, "Emission Color", (0.56, 0.88, 0.85, 1.0))
    set_bsdf(bsdf, "Emission Strength", 2.0)
    mats["underwater_cove"] = m

    # 13. Central Celadon Moon-Well LED
    m = bpy.data.materials.new("Mat_Core_Moon_LED")
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    set_bsdf(bsdf, "Base Color", (0.75, 0.95, 0.96, 1.0))
    set_bsdf(bsdf, "Emission Color", (0.52, 0.88, 0.92, 1.0))
    set_bsdf(bsdf, "Emission Strength", 2.2)
    mats["core_led"] = m

    # 14. Beauty-Preview ONLY Gently Rippled Mirror Pond Water & Aquamarine Raindrop (hidden during bake & GLB export!)
    m = bpy.data.materials.new("Mat_Beauty_Water")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = 'RINGS'
    wave.rings_direction = 'Z'
    wave.inputs["Scale"].default_value = 3.2
    wave.inputs["Distortion"].default_value = 1.4
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.035
    bump.inputs["Distance"].default_value = 0.012
    nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])
    nt.links.new(wave.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    set_bsdf(bsdf, "Base Color", (0.10, 0.28, 0.27, 1.0))
    set_bsdf(bsdf, "Roughness", 0.06)
    set_bsdf(bsdf, "IOR", 1.333)
    set_bsdf(bsdf, "Transmission Weight", 0.84)
    set_bsdf(bsdf, "Coat Weight", 1.0)
    mats["beauty_water"] = m

    m = bpy.data.materials.new("Mat_Beauty_Raindrop")
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    set_bsdf(bsdf, "Base Color", (0.52, 0.94, 0.98, 1.0))
    set_bsdf(bsdf, "Roughness", 0.02)
    set_bsdf(bsdf, "Coat Weight", 1.0)
    set_bsdf(bsdf, "Emission Color", (0.42, 0.92, 0.98, 1.0))
    set_bsdf(bsdf, "Emission Strength", 1.4)
    mats["beauty_drop"] = m

    return mats


def set_metal_proxy(mats, bake_mode: bool):
    set_metallic_bake_proxy([(mats["bronze"], 0.86, 0.18)], bake_mode)


# ======================== Sculptural Suzhou Rain-Lotus Pond Geometry ========================

def build_scene_geometry(mats):
    col_stage = make_collection("Pond_Stage")
    col_props = make_collection("Garden_Props")
    col_dyn = make_collection("Beauty_Only_Dynamic")

    # ---- GROUP A: SCULPTED SUZHOU BLUESTONE SQUARE POND BASIN (2K Stage Atlas) ----
    basin_parts = []

    # Recessed Submerged Deep Celadon-Jade Riverstone Pond Bed (`15.2m x 15.2m`)
    basin_parts.append(create_box(
        "Pond_Submerged_Bed", 0.0, 0.0, -0.58, 15.2, 15.2, 0.26, mats["pond_bed"], col_stage, bevel=0.02, segs=2
    ))

    # 4 Lower Heavy Stone Curb Walls supporting the overhanging cap slabs
    wall_len = 18.8
    wall_w = 2.15
    wall_off = 8.28
    for name, wx, wy, sx, sy in [
        ("Coping_N", 0.0,  wall_off, wall_len, wall_w),
        ("Coping_S", 0.0, -wall_off, wall_len, wall_w),
        ("Coping_E",  wall_off, 0.0, wall_w, wall_len - wall_w * 2.0),
        ("Coping_W", -wall_off, 0.0, wall_w, wall_len - wall_w * 2.0),
    ]:
        basin_parts.append(create_box(name, wx, wy, -0.17, sx, sy, 0.86, mats["bluestone"], col_stage, bevel=0.045, segs=3))

    # INDIVIDUAL JOINTED BEVELED BLUESTONE CAP SLABS (4 corner quoins + 6 individual chamfered blocks per side!)
    # Real 3cm chamfered mortar joints catch warm lantern light & eliminate "CG monolithic block" feel!
    corner_off = 8.22
    corner_sz = 2.42
    for sx_s in (-1, 1):
        for sy_s in (-1, 1):
            basin_parts.append(create_box(
                f"CapCorner_{sx_s}_{sy_s}", sx_s * corner_off, sy_s * corner_off, 0.34,
                corner_sz, corner_sz, 0.23, mats["bluestone"], col_stage, bevel=0.034, segs=3
            ))
    n_blocks = 6
    span_inner = (corner_off - corner_sz * 0.5) * 2.0  # ~14.02m
    block_len = span_inner / n_blocks - 0.035
    for b_i in range(n_blocks):
        pos = -span_inner * 0.5 + (b_i + 0.5) * (span_inner / n_blocks)
        for tag, bx, by, sx, sy in [
            ("N", pos,  corner_off, block_len, 2.38),
            ("S", pos, -corner_off, block_len, 2.38),
            ("E",  corner_off, pos, 2.38, block_len),
            ("W", -corner_off, pos, 2.38, block_len),
        ]:
            basin_parts.append(create_box(
                f"CapBlock_{tag}_{b_i}", bx, by, 0.34, sx, sy, 0.22,
                mats["bluestone"], col_stage, bevel=0.032, segs=3
            ))

    # Flush antique bronze architectural hairline trim inlaid near inner coping rim
    trim_span = 15.10
    trim_off = 7.55
    for tag, tx, ty, sx, sy in [
        ("Trim_N", 0.0,  trim_off, trim_span, 0.08),
        ("Trim_S", 0.0, -trim_off, trim_span, 0.08),
        ("Trim_E",  trim_off, 0.0, 0.08, trim_span),
        ("Trim_W", -trim_off, 0.0, 0.08, trim_span),
    ]:
        basin_parts.append(create_box(tag, tx, ty, 0.455, sx, sy, 0.025, mats["bronze"], col_stage, bevel=0.005, segs=2))

    # Warm Oiled Dark-Teak Individual Deck Planks wrapping the pond step (`Z = -0.34`)
    deck_len = 22.0
    deck_w = 0.78
    for row_i, row_off in enumerate([9.78, 10.60]):
        for tag, wx, wy, sx, sy in [
            ("N", 0.0,  row_off, deck_len - row_i * 0.0, deck_w),
            ("S", 0.0, -row_off, deck_len - row_i * 0.0, deck_w),
            ("E",  row_off, 0.0, deck_w, deck_len - 3.30),
            ("W", -row_off, 0.0, deck_w, deck_len - 3.30),
        ]:
            basin_parts.append(create_box(
                f"TeakPlank_{tag}_{row_i}", wx, wy, -0.34, sx, sy, 0.38, mats["dark_teak"], col_stage, bevel=0.024, segs=2
            ))

    # Hidden Underwater Perimeter Cove LED Strip tucked cleanly under overhanging bluestone lip (`±7.12m, Z=-0.22`)
    cove_span = 14.24
    cove_off = 7.12
    for tag, cx, cy, sx, sy in [
        ("Underwater_Cove_N", 0.0,  cove_off, cove_span, 0.14),
        ("Underwater_Cove_S", 0.0, -cove_off, cove_span, 0.14),
        ("Underwater_Cove_E",  cove_off, 0.0, 0.14, cove_span),
        ("Underwater_Cove_W", -cove_off, 0.0, 0.14, cove_span),
    ]:
        basin_parts.append(create_box(tag, cx, cy, -0.22, sx, sy, 0.10, mats["underwater_cove"], col_stage, bevel=0.0))

    # 8 Subtle Submerged Radial Bluestone Water-Channel Ribs + 3 Concentric Carved Celadon/Stone Harmony Rings!
    for i in range(8):
        ang = (i / 8) * math.tau
        r_mid = 3.85
        basin_parts.append(create_box(
            f"Pond_Channel_Rib_{i}", math.cos(ang) * r_mid, math.sin(ang) * r_mid, -0.42,
            5.30, 0.14, 0.08, mats["bluestone"], col_stage, rot_z=ang, bevel=0.014, segs=2
        ))
    for idx, rad in enumerate(ORBIT_RINGS):
        # Slightly raised submerged celadon-rimmed harmonic track rings (`Z = -0.45 .. -0.24`) clearly legible through mirror water!
        prof = [
            (rad - 0.18, -0.45), (rad + 0.18, -0.45),
            (rad + 0.13, -0.26), (rad - 0.13, -0.26),
        ]
        basin_parts.append(create_profile_ring(
            f"Submerged_Stone_Ring_{idx}", prof, 96, mats["celadon"] if idx != 2 else mats["bluestone"], col_stage, bevel=0.014
        ))
        b_prof = [
            (rad - 0.036, -0.26), (rad + 0.036, -0.26),
            (rad + 0.028, -0.225), (rad - 0.028, -0.225),
        ]
        basin_parts.append(create_profile_ring(f"Submerged_Bronze_Inlay_{idx}", b_prof, 96, mats["bronze"], col_stage, bevel=0.005))

    # 32 Smooth Sculpted River Pebbles (`鹅卵石`) scattered organically across the shallow submerged pond margins!
    for p_i in range(32):
        ang = (p_i / 32) * math.tau + (p_i % 3) * 0.14
        rad = 1.65 if (p_i % 3 == 0) else (3.45 if (p_i % 3 == 1) else 5.15)
        px = math.cos(ang) * rad + math.sin(p_i * 2.7) * 0.25
        py = math.sin(ang) * rad + math.cos(p_i * 3.1) * 0.25
        prx = 0.20 + (p_i % 5) * 0.055
        pry = 0.16 + ((p_i + 2) % 4) * 0.045
        basin_parts.append(create_river_stone(
            f"Submerged_Pebble_{p_i}", px, py, -0.43, prx, pry, 0.085, ang * 1.7, mats["pebble"], col_stage, seed=p_i + 20
        ))

    stone_pond_basin = join_objects(basin_parts, "Stone_Pond_Basin", col_stage)

    # ---- GROUP B: EXPANSIVE WET SUZHOU COURTYARD FLAGSTONES + GARDEN STEPPING PATH (1K Dedicated Atlas) ----
    floor_parts = [
        create_cylinder(
            "Courtyard_Slate_Deck", 0.0, 0.0, -0.92, 88.0, 88.0, 0.78, mats["courtyard_slate"], col_stage, segs=64, bevel=0.0
        )
    ]
    # Editorial Suzhou Garden Stepping-Stone Walkway (`青石汀步`) extending into the upper courtyard (frames top 25% of 9:16!)
    step_stones = [
        (-1.2, 13.0, 2.8, 1.35, 0.04),
        ( 1.4, 15.2, 2.6, 1.30, -0.05),
        (-0.8, 17.5, 2.9, 1.35, 0.03),
        ( 1.6, 19.8, 2.7, 1.30, -0.04),
        (13.2,  2.2, 1.4, 2.60, 0.05),
        (15.6, -0.6, 1.35, 2.50, -0.04),
    ]
    for idx, (sx, sy, sw, sh, srot) in enumerate(step_stones):
        floor_parts.append(create_box(
            f"Courtyard_StepStone_{idx}", sx, sy, -0.48, sw, sh, 0.14, mats["bluestone"], col_stage, rot_z=srot, bevel=0.03, segs=2
        ))
    courtyard_paving = join_objects(floor_parts, "Courtyard_Paving", col_stage)

    # ---- GROUP C: HERO JIANGNAN GARDEN PROPS (2K Dedicated Props Atlas) ----
    # 1) 4 Monumental Corner Stone Lanterns + 2 Hero-Scaled Bamboo Water-Spouts + 2 Courtyard Scholar Rocks!
    lantern_parts = []
    for idx, (lx, ly) in enumerate([(-8.22, 8.22), (8.22, 8.22), (-8.22, -8.22), (8.22, -8.22)]):
        lantern_parts.extend(build_stone_garden_lantern(f"StoneLantern_{idx}", lx, ly, 0.45, mats, col_props))

    # Hero-Scaled (`1.50x`) Sculpted Green-Bamboo Shishi-Odoshi Water-Spouts clearly legible on 9:16 mobile!
    lantern_parts.extend(build_bamboo_shishi_odoshi("BambooSpout_N", -2.35, 8.25, 0.45, -math.pi * 0.52, mats, col_props, sc=1.50))
    lantern_parts.extend(build_bamboo_shishi_odoshi("BambooSpout_W", -8.25, 2.05, 0.45, -0.08, mats, col_props, sc=1.42))

    # Sculpted Courtyard Scholar Rocks (`太湖景石`) flanking the upper garden stepstones!
    lantern_parts.append(create_river_stone("Scholar_Rock_NW1", -6.2, 13.4, 0.32, 1.55, 1.15, 0.92, 0.4, mats["pebble"], col_props, seed=41))
    lantern_parts.append(create_river_stone("Scholar_Rock_NW2", -4.6, 12.6, 0.08, 0.95, 0.78, 0.56, 1.2, mats["bluestone"], col_props, seed=42))
    lantern_parts.append(create_river_stone("Scholar_Rock_NE1",  7.6, 13.8, 0.36, 1.48, 1.22, 1.02, -0.5, mats["pebble"], col_props, seed=43))
    lantern_parts.append(create_river_stone("Scholar_Rock_NE2",  6.0, 12.9, 0.06, 0.88, 0.74, 0.52, 0.9, mats["bluestone"], col_props, seed=44))

    garden_architecture = join_objects(lantern_parts, "Garden_Lanterns_And_Bamboo", col_props)

    # 2) Central Graceful 2-Tier Sculpted Song Longquan Celadon Lotus-Petal Bowl (`龙泉青瓷双层莲瓣台`)
    center_parts = []
    ped_prof = [
        (0.06, -0.48), (1.16, -0.48), (1.22, -0.22), (1.08, -0.02),
        (0.96, 0.06), (0.86, 0.04), (0.80, -0.14), (0.06, -0.14),
    ]
    center_parts.append(create_profile_ring("Center_Celadon_Bowl", ped_prof, 72, mats["celadon"], col_props, bevel=0.016))
    # Subtle antique bronze rim lip crowning the Song celadon bowl
    center_parts.append(create_profile_ring(
        "Center_Bronze_Rim", [(0.87, 0.04), (0.96, 0.04), (0.95, 0.085), (0.88, 0.085)], 64, mats["bronze"], col_props, bevel=0.008
    ))
    # Graceful 2-tier overlapping wide cupped Song celadon lotus petals hugging the bowl!
    for k in range(10):
        ang = (k / 10) * math.tau
        center_parts.append(create_curved_lotus_petal(
            f"Center_OuterPetal_{k}", math.cos(ang) * 0.76, math.sin(ang) * 0.76, -0.18, ang,
            length=0.64, width=0.52, lift_rad=0.38, mat=mats["celadon"], col=col_props, thick=0.030
        ))
    for k in range(10):
        ang = (k / 10) * math.tau + math.pi / 10.0
        center_parts.append(create_curved_lotus_petal(
            f"Center_InnerPetal_{k}", math.cos(ang) * 0.72, math.sin(ang) * 0.72, -0.09, ang,
            length=0.46, width=0.40, lift_rad=0.72, mat=mats["celadon"], col=col_props, thick=0.024
        ))
    center_parts.append(create_profile_ring(
        "Center_Moon_Well_LED",
        [(0.50, -0.14), (0.76, -0.14), (0.76, -0.09), (0.50, -0.09)],
        48, mats["core_led"], col_props, bevel=0.0
    ))

    # 8 Sculpted Floating Porcelain Lotus Lanterns + 4 Graceful Closed Lotus Buds!
    floating_lantern_coords = [
        (-5.92,  5.92, 1.08), ( 5.92,  5.92, 1.02),
        (-5.92, -5.92, 1.04), ( 5.92, -5.92, 1.08),
        ( 0.00,  6.50, 0.94), ( 0.00, -6.50, 0.94),
        (-6.50,  0.00, 0.96), ( 6.50,  0.00, 0.96),
    ]
    for idx, (fx, fy, sc) in enumerate(floating_lantern_coords):
        center_parts.extend(build_floating_lotus_lantern(f"FloatLantern_{idx}", fx, fy, -0.02, sc, mats, col_props))

    bud_coords = [(-4.75, 6.45, 0.92), (6.42, 4.60, 0.88), (-6.35, -4.65, 0.90), (4.85, -6.38, 0.92)]
    for idx, (bx, by, bsc) in enumerate(bud_coords):
        center_parts.extend(build_lotus_bud(f"LotusBud_{idx}", bx, by, -0.04, bsc, mats, col_props))

    # 16 Sculpted Botanical Rain-Wet Emerald Lotus Leaves
    leaf_specs = [
        (-5.05,  6.35, 1.02,  0.6, 0.10), (-6.35,  4.85, 0.86,  2.1, 0.09),
        ( 4.95,  6.28, 0.96, -0.9, 0.10), ( 6.32,  4.75, 0.82,  1.2, 0.08),
        (-5.05, -6.30, 0.98,  2.4, 0.10), (-6.30, -4.75, 0.84, -1.5, 0.08),
        ( 5.05, -6.25, 0.98,  0.3, 0.10), ( 6.28, -4.85, 0.80,  3.0, 0.08),
        (-1.45,  6.35, 0.74,  1.4, 0.07), ( 1.55,  6.32, 0.76, -2.2, 0.07),
        (-1.55, -6.32, 0.76,  0.8, 0.07), ( 1.48, -6.35, 0.72, -0.5, 0.07),
        (-6.35, -1.48, 0.76,  2.7, 0.07), ( 6.35,  1.48, 0.78, -1.8, 0.07),
        (-6.35,  1.52, 0.72, -0.4, 0.07), ( 6.35, -1.52, 0.74,  1.6, 0.07),
    ]
    for idx, (lx, ly, lr, lrot, lcup) in enumerate(leaf_specs):
        center_parts.append(create_sculpted_lotus_leaf(
            f"Pond_LotusLeaf_{idx}", lx, ly, -0.03, lr, lrot,
            mats["lotus_leaf"], col_props, cup_depth=lcup, thickness=0.026, segs=26
        ))

    lotus_pond_ensemble = join_objects(center_parts, "Lotus_Pond_Ensemble", col_props)

    # 3) Reusable Sculpted Botanical Lotus-Leaf Beat-Pad Template (`Lotus_Pad_Node`, cloned in Three.js!)
    pad_parts = [
        create_sculpted_lotus_leaf(
            "Pad_Leaf_Base", 0.0, 0.0, -0.02, 0.54, 0.5,
            mats["lotus_leaf"], col_props, cup_depth=0.06, thickness=0.028, segs=26
        ),
        create_profile_ring(
            "Pad_Celadon_DewRing",
            [(0.18, 0.00), (0.29, 0.00), (0.29, 0.08), (0.22, 0.10), (0.18, 0.075)],
            28, mats["celadon"], col_props, bevel=0.008
        ),
    ]
    for p in range(6):
        pa = (p / 6) * math.tau
        pad_parts.append(create_cylinder(
            f"Pad_Stamen_{p}", math.cos(pa) * 0.235, math.sin(pa) * 0.235, 0.10,
            0.026, 0.020, 0.038, mats["bronze"], col_props, segs=10, bevel=0.006
        ))
    lotus_pad_template = join_objects(pad_parts, "Lotus_Pad_Node", col_props)
    lotus_pad_template.location = (0.0, 0.0, 0.0)

    # ---- GROUP D: BEAUTY-ONLY DYNAMIC PREVIEW PROPS (Hidden during bake & GLB export!) ----
    beauty_water = create_box(
        "Beauty_Demo_Water", 0.0, 0.0, -0.075, 14.36, 14.36, 0.03, mats["beauty_water"], col_dyn, bevel=0.0
    )
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=28, radius=0.30)
    m_drop = bpy.data.meshes.new("Beauty_Demo_Raindrop")
    bm.to_mesh(m_drop)
    bm.free()
    beauty_drop = bpy.data.objects.new("Beauty_Demo_Raindrop", m_drop)
    link_obj(beauty_drop, col_dyn)
    beauty_drop.location = (-2.15, -3.72, 0.34)
    beauty_drop.data.materials.append(mats["beauty_drop"])
    smooth_shade(beauty_drop)

    stage_objs = [stone_pond_basin]
    floor_objs = [courtyard_paving]
    props_objs = [garden_architecture, lotus_pond_ensemble, lotus_pad_template]
    return stage_objs, floor_objs, props_objs, [beauty_water, beauty_drop]


# ======================== Dual-Mood Jiangnan Rain Lighting Rig ========================

def create_lighting_rig():
    col_l = make_collection("Lighting")

    # 1. Soft Misty Jiangnan Overcast Sky-Window Key Light (disable raw glossy rect reflection on demo water!)
    key_d = bpy.data.lights.new("Key_RainSky", type='AREA')
    key_d.shape = 'RECTANGLE'
    key_d.size = 10.5
    key_d.size_y = 6.5
    key_d.energy = 4600.0
    key_d.color = (0.86, 0.94, 0.98)
    key_o = bpy.data.objects.new("Key_RainSky", key_d)
    link_obj(key_o, col_l)
    key_o.location = (-10.5, -8.5, 13.8)
    key_o.rotation_euler = (Vector((0, 0, -0.2)) - key_o.location).to_track_quat('-Z', 'Y').to_euler()
    key_o.visible_glossy = False

    # 2. Cool Celadon-Silver Rain Rim Light
    rim_d = bpy.data.lights.new("Rim_Celadon", type='AREA')
    rim_d.shape = 'RECTANGLE'
    rim_d.size = 11.5
    rim_d.size_y = 4.2
    rim_d.energy = 1950.0
    rim_d.color = (0.68, 0.88, 0.94)
    rim_o = bpy.data.objects.new("Rim_Celadon", rim_d)
    link_obj(rim_o, col_l)
    rim_o.location = (11.5, 10.5, 9.2)
    rim_o.rotation_euler = (Vector((0, 0, -0.2)) - rim_o.location).to_track_quat('-Z', 'Y').to_euler()
    rim_o.visible_glossy = False

    # 3. Gentle Overhead Misty Courtyard Fill (also softly illuminates upper stepping stones & scholar rocks!)
    fill_d = bpy.data.lights.new("Fill_Mist", type='AREA')
    fill_d.shape = 'DISK'
    fill_d.size = 16.0
    fill_d.energy = 980.0
    fill_d.color = (0.85, 0.92, 0.94)
    fill_o = bpy.data.objects.new("Fill_Mist", fill_d)
    link_obj(fill_o, col_l)
    fill_o.location = (0.5, 2.5, 17.0)
    fill_o.visible_glossy = False

    # 4. Subtle Upper-Courtyard Moon/Lantern Architectural Wash (prevents top 25% of 9:16 night frame going pitch black!)
    north_d = bpy.data.lights.new("North_Courtyard_Wash", type='AREA')
    north_d.shape = 'RECTANGLE'
    north_d.size = 16.0
    north_d.size_y = 5.0
    north_d.energy = 650.0
    north_d.color = (0.45, 0.72, 0.88)
    north_o = bpy.data.objects.new("North_Courtyard_Wash", north_d)
    link_obj(north_o, col_l)
    north_o.location = (0.0, 15.0, 9.5)
    north_o.rotation_euler = (Vector((0, 13.5, 0.0)) - north_o.location).to_track_quat('-Z', 'Y').to_euler()
    north_o.visible_glossy = False

    # 5. 4 Corner Stone-Lantern 2700K Warm Candle Point Lights (blazing amber pools in Climax!)
    corner_lights = []
    for idx, (lx, ly) in enumerate([(-8.22, 8.22), (8.22, 8.22), (-8.22, -8.22), (8.22, -8.22)]):
        ld = bpy.data.lights.new(f"CornerLantern_Light_{idx}", type='POINT')
        ld.energy = 110.0
        ld.shadow_soft_size = 0.55
        ld.color = (1.0, 0.62, 0.22)
        lo = bpy.data.objects.new(f"CornerLantern_Light_{idx}", ld)
        link_obj(lo, col_l)
        lo.location = (lx, ly, 2.42)
        corner_lights.append(ld)

    # 6. 8 Floating Lotus Lantern Warm Golden Pools nestled right inside each lotus blossom!
    lotus_lights = []
    floating_coords = [
        (-5.92,  5.92), ( 5.92,  5.92), (-5.92, -5.92), ( 5.92, -5.92),
        ( 0.00,  6.50), ( 0.00, -6.50), (-6.50,  0.00), ( 6.50,  0.00),
    ]
    for idx, (fx, fy) in enumerate(floating_coords):
        ld = bpy.data.lights.new(f"LotusLantern_Light_{idx}", type='POINT')
        ld.energy = 24.0
        ld.shadow_soft_size = 0.50
        ld.color = (1.0, 0.66, 0.24)
        lo = bpy.data.objects.new(f"LotusLantern_Light_{idx}", ld)
        link_obj(lo, col_l)
        lo.location = (fx, fy, 0.36)
        lo.visible_glossy = False
        lotus_lights.append(ld)

    # 7. Central Celadon Moon-Well Light
    core_d = bpy.data.lights.new("Core_Moon_Light", type='POINT')
    core_d.energy = 200.0
    core_d.shadow_soft_size = 0.60
    core_d.color = (0.55, 0.90, 0.92)
    core_o = bpy.data.objects.new("Core_Moon_Light", core_d)
    link_obj(core_o, col_l)
    core_o.location = (0.0, 0.0, 0.34)
    core_o.visible_glossy = False

    world = bpy.data.worlds.new("Jiangnan_World")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.28, 0.36, 0.40, 1.0)
    bg.inputs["Strength"].default_value = 0.24

    return {
        "key": key_d,
        "rim": rim_d,
        "fill": fill_d,
        "north": north_d,
        "corners": corner_lights,
        "lotuses": lotus_lights,
        "core": core_d,
        "world_bg": bg,
    }


def apply_mood(mood: str, lights, mats):
    flame_bsdf = mats["lantern_flame"].node_tree.nodes["Principled BSDF"]
    cove_bsdf = mats["underwater_cove"].node_tree.nodes["Principled BSDF"]
    core_bsdf = mats["core_led"].node_tree.nodes["Principled BSDF"]

    if mood == "verse":
        lights["key"].energy = 4900.0
        lights["key"].color = (0.88, 0.95, 0.98)
        lights["rim"].energy = 2050.0
        lights["rim"].color = (0.72, 0.90, 0.96)
        lights["fill"].energy = 1050.0
        lights["north"].energy = 900.0
        lights["north"].color = (0.76, 0.88, 0.92)
        lights["core"].energy = 220.0
        lights["core"].color = (0.55, 0.90, 0.94)
        for cl in lights["corners"]:
            cl.energy = 140.0
        for ll in lights["lotuses"]:
            ll.energy = 26.0
        set_bsdf(flame_bsdf, "Emission Color", (1.0, 0.78, 0.42, 1.0))
        set_bsdf(flame_bsdf, "Emission Strength", 2.8)
        set_bsdf(cove_bsdf, "Emission Color", (0.56, 0.88, 0.86, 1.0))
        set_bsdf(cove_bsdf, "Emission Strength", 2.0)
        set_bsdf(core_bsdf, "Emission Color", (0.52, 0.88, 0.92, 1.0))
        set_bsdf(core_bsdf, "Emission Strength", 2.2)
        lights["world_bg"].inputs["Color"].default_value = (0.30, 0.39, 0.42, 1.0)
        lights["world_bg"].inputs["Strength"].default_value = 0.25
        bpy.context.scene.view_settings.exposure = 0.16
    else:
        # "climax": Moonlit Obsidian Rain Pond + BLAZING 2700K Stone Lanterns & Golden Floating Lotus Lanterns!
        lights["key"].energy = 960.0
        lights["key"].color = (0.36, 0.64, 0.88)
        lights["rim"].energy = 1280.0
        lights["rim"].color = (0.32, 0.70, 0.88)
        lights["fill"].energy = 240.0
        lights["north"].energy = 580.0
        lights["north"].color = (0.30, 0.56, 0.76)
        lights["core"].energy = 780.0
        lights["core"].color = (1.0, 0.68, 0.22)
        for cl in lights["corners"]:
            cl.energy = 1280.0
            cl.color = (1.0, 0.58, 0.16)
        for ll in lights["lotuses"]:
            ll.energy = 380.0
            ll.color = (1.0, 0.64, 0.20)
        set_bsdf(flame_bsdf, "Emission Color", (1.0, 0.66, 0.20, 1.0))
        set_bsdf(flame_bsdf, "Emission Strength", 12.0)
        set_bsdf(cove_bsdf, "Emission Color", (1.0, 0.66, 0.22, 1.0))
        set_bsdf(cove_bsdf, "Emission Strength", 9.6)
        set_bsdf(core_bsdf, "Emission Color", (1.0, 0.72, 0.28, 1.0))
        set_bsdf(core_bsdf, "Emission Strength", 6.0)
        lights["world_bg"].inputs["Color"].default_value = (0.04, 0.09, 0.14, 1.0)
        lights["world_bg"].inputs["Strength"].default_value = 0.15
        bpy.context.scene.view_settings.exposure = 0.26


def main():
    root = Path(__file__).resolve().parent.parent
    out_dir = root / "assets" / "baked" / "rain_lotus_v9"
    preview_dir = root / ".cache" / "cycles_rain_lotus_v9"
    out_dir.mkdir(parents=True, exist_ok=True)
    preview_dir.mkdir(parents=True, exist_ok=True)

    print("[1/6] Initializing Blender 5.0 scene & Jiangnan Rain-Lotus architectural PBR library...")
    clear_scene()
    mats = build_materials()

    print("[2/6] Building sculpted Suzhou Bluestone Courtyard Pond, Stone Lanterns, Bamboo Spouts & Lotus Ensemble...")
    stage_objs, floor_objs, props_objs, beauty_dyn = build_scene_geometry(mats)
    beauty_water, beauty_drop = beauty_dyn
    lotus_pad_tpl = props_objs[-1]

    print("[3/6] Setting up Cycles GPU & Dual-Mood Jiangnan Rain Lighting...")
    setup_cycles_gpu(samples=96)
    lights = create_lighting_rig()
    create_lookat_camera("Beauty_Cam", location=(-8.6, -21.8, 21.0), target=(0.0, 0.0, -0.25), lens_mm=38.0)

    lotus_pad_tpl.location = (2.15, -3.72, -0.02)
    beauty_water.hide_render = False
    beauty_drop.hide_render = False
    set_metal_proxy(mats, bake_mode=False)

    print("[4/6] Rendering Cycles 9:16 Beauty Previews (Misty Morning Rain vs Night Lotus Lantern Mirror)...")
    apply_mood("verse", lights, mats)
    render_beauty_still(preview_dir / "cycles_beauty_verse.jpg", res_x=720, res_y=1280)

    apply_mood("climax", lights, mats)
    render_beauty_still(preview_dir / "cycles_beauty_climax.jpg", res_x=720, res_y=1280)

    if "--beauty-only" in sys.argv:
        print(f"\n[BEAUTY-ONLY DONE!] Previews -> {preview_dir}")
        return

    beauty_water.hide_render = True
    beauty_drop.hide_render = True

    print("[5/6] Unwrapping dedicated UV atlases & baking Cycles 32-bit HDR Dual-Mood Lightmaps...")
    lotus_pad_tpl.hide_render = False
    unwrap_group_shared_uv(stage_objs, margin=0.008)
    unwrap_group_shared_uv(floor_objs, margin=0.008)
    unwrap_group_shared_uv(props_objs, margin=0.008)

    bpy.context.scene.cycles.samples = 48
    set_metal_proxy(mats, bake_mode=True)

    apply_mood("verse", lights, mats)
    lotus_pad_tpl.hide_render = True
    bake_group_atlas(stage_objs, out_dir / "atlas_stage_verse.jpg", size=2048, exposure=0.96)
    bake_group_atlas(floor_objs, out_dir / "atlas_floor_verse.jpg", size=1024, exposure=0.98)
    # V9 Pitfall #3 Guard: Place reusable Lotus_Pad_Node safely OFF-POND so it NEVER casts a stray shadow onto the pond!
    lotus_pad_tpl.hide_render = False
    lotus_pad_tpl.location = (0.0, -9.60, 0.55)
    bake_group_atlas(props_objs, out_dir / "atlas_props_verse.jpg", size=2048, exposure=0.94)

    apply_mood("climax", lights, mats)
    lotus_pad_tpl.hide_render = True
    bake_group_atlas(stage_objs, out_dir / "atlas_stage_climax.jpg", size=2048, exposure=1.18)
    bake_group_atlas(floor_objs, out_dir / "atlas_floor_climax.jpg", size=1024, exposure=1.18)
    lotus_pad_tpl.hide_render = False
    lotus_pad_tpl.location = (0.0, -9.60, 0.55)
    bake_group_atlas(props_objs, out_dir / "atlas_props_climax.jpg", size=2048, exposure=1.06)

    lotus_pad_tpl.location = (0.0, 0.0, 0.0)
    set_metal_proxy(mats, bake_mode=False)

    print("[6/6] Exporting Draco-compressed Cycles-baked GLB...")
    export_draco_glb(
        {
            "Atlas_Stage": stage_objs,
            "Atlas_Floor": floor_objs,
            "Atlas_Props": props_objs,
        },
        out_dir / "rain_lotus_v9_draco.glb",
    )
    print(f"\n[ALL DONE!] Assets -> {out_dir}")


if __name__ == "__main__":
    main()
