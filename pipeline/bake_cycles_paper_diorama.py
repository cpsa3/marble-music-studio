#!/usr/bin/env python3
"""
V10.1 Paradigm ② Masterpiece — Architectural Travertine Archway & Bentwood Acoustic Gallery
(`pipeline/bake_cycles_paper_diorama.py`).

Inspired by Andreas Wannerstedt (kinetic birch/terrazzo/brass loops) + Six N. Five (surreal
warm architectural window grids & sunset orbs) + David C. Roy (museum walnut mechanics):
  - ZERO cartoon clouds, ZERO flat plastic sun rings, ZERO primitive egg-sphere birds, ZERO paper pinwheels!
  - 3-Tier Real-Depth Sculpted Cream-Travertine Architectural Facade:
      1. Upper Grand Arched Window Portal pierced cleanly through a 0.65m thick stone wall, framed by
         slender Smoked-Walnut vertical mullions revealing a Six N. Five atmospheric horizon sky, smooth
         curved sandstone dune & frosted 3D luminous Sunset Orb!
      2. Mid Asymmetric Terracotta-Plaster Roman Arch Niche + Monolithic Cantilever Shelf & Fluted Relief!
      3. Lower Monolithic Stepped Travertine Amphitheater Terraces reaching Z = -19.0m (zero seams!).
  - Dual-Mood Architectural Lighting:
      • `verse`  : Crisp Afternoon Architectural Louver Sunbeams (cool sky shadows + warm cream stone)
      • `climax` : Six N. Five Twilight Sunset Gallery (peach-to-periwinkle sky behind mullions, glowing
                   frosted amber orb, 2700K hidden archway cove washes & cool twilight slate shadow fill!)
  - 9 Modular Wannerstedt-Grade Sculpted Kitbash Props (Terrazzo/Birch Plaques, Bentwood Marimba,
    Brushed-Brass Eccentric Gyro-Ring Chimes, Concentric Stone-Brass Eclipse Gong, Kinetic Gold Dart).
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


# ======================== Architectural Geometry Builders ========================

def create_pierced_arch_wall(
    name: str,
    x_min: float, x_max: float,
    z_min: float, z_max: float,
    y_front: float, y_back: float,
    arch_cx: float, arch_bot_z: float, arch_spring_z: float, arch_r: float,
    mat, col, segs: int = 36,
):
    """
    Build a spotless, water-tight thick architectural wall with a true semicircular arched opening
    (ZERO booleans, ZERO n-gon shading glitches — pure clean radial quad rings + crisp bevels!).
    """
    bm = bmesh.new()

    # Build arch boundary points from left base -> spring left -> top arc -> spring right -> right base
    # Paired with exact corresponding outer rectangle points so every strip is a clean convex quad!
    arch_pts = []
    outer_pts = []

    # 1. Left vertical jamb (arch_bot_z -> arch_spring_z)
    n_jamb = 6
    for i in range(n_jamb):
        u = i / n_jamb
        z = arch_bot_z + (arch_spring_z - arch_bot_z) * u
        arch_pts.append((arch_cx - arch_r, z))
        outer_pts.append((x_min, z))

    # 2. Upper semicircular arch (pi -> 0) mapped radially onto outer rect [x_min..x_max, z_max]
    for i in range(segs + 1):
        ang = math.pi * (1.0 - i / segs)  # pi -> 0
        ax = arch_cx + math.cos(ang) * arch_r
        az = arch_spring_z + math.sin(ang) * arch_r
        arch_pts.append((ax, az))

        # Project ray from (arch_cx, arch_spring_z) outward to the outer bounding rectangle
        dx = math.cos(ang)
        dz = math.sin(ang)
        t_best = 1e9
        if dx < -1e-5:
            t_best = min(t_best, (x_min - arch_cx) / dx)
        elif dx > 1e-5:
            t_best = min(t_best, (x_max - arch_cx) / dx)
        if dz > 1e-5:
            t_best = min(t_best, (z_max - arch_spring_z) / dz)
        ox = max(x_min, min(x_max, arch_cx + dx * t_best))
        oz = max(arch_spring_z, min(z_max, arch_spring_z + dz * t_best))
        outer_pts.append((ox, oz))

    # 3. Right vertical jamb (arch_spring_z -> arch_bot_z)
    for i in range(1, n_jamb + 1):
        u = i / n_jamb
        z = arch_spring_z - (arch_spring_z - arch_bot_z) * u
        arch_pts.append((arch_cx + arch_r, z))
        outer_pts.append((x_max, z))

    # Create front & back ring vertices
    vf_in = [bm.verts.new((x, y_front, z)) for (x, z) in arch_pts]
    vf_out = [bm.verts.new((x, y_front, z)) for (x, z) in outer_pts]
    vb_in = [bm.verts.new((x, y_back, z)) for (x, z) in arch_pts]
    vb_out = [bm.verts.new((x, y_back, z)) for (x, z) in outer_pts]

    n_pts = len(arch_pts)
    for i in range(n_pts - 1):
        # Front wall face
        bm.faces.new((vf_out[i], vf_in[i], vf_in[i + 1], vf_out[i + 1]))
        # Back wall face
        bm.faces.new((vb_out[i], vb_out[i + 1], vb_in[i + 1], vb_in[i]))
        # Inner arch soffit / jamb reveal (visible architectural thickness!)
        bm.faces.new((vf_in[i], vb_in[i], vb_in[i + 1], vf_in[i + 1]))
        # Outer perimeter cap
        bm.faces.new((vf_out[i], vf_out[i + 1], vb_out[i + 1], vb_out[i]))

    # Lower sill wall below arch_bot_z -> z_min (if z_min < arch_bot_z)
    if z_min < arch_bot_z - 1e-4:
        # Sill cap across bottom of arch opening
        bm.faces.new((vf_in[0], vf_in[-1], vb_in[-1], vb_in[0]))
        # Solid lower spandrel slab from arch_bot_z down to z_min
        vfl = bm.verts.new((x_min, y_front, z_min))
        vfr = bm.verts.new((x_max, y_front, z_min))
        vbl = bm.verts.new((x_min, y_back, z_min))
        vbr = bm.verts.new((x_max, y_back, z_min))
        # Front lower spandrel (3 clean quads matching vf_out[0], vf_in[0], vf_in[-1], vf_out[-1])
        vfl_i = bm.verts.new((arch_cx - arch_r, y_front, z_min))
        vfr_i = bm.verts.new((arch_cx + arch_r, y_front, z_min))
        vbl_i = bm.verts.new((arch_cx - arch_r, y_back, z_min))
        vbr_i = bm.verts.new((arch_cx + arch_r, y_back, z_min))
        bm.faces.new((vfl, vfl_i, vf_in[0], vf_out[0]))
        bm.faces.new((vfl_i, vfr_i, vf_in[-1], vf_in[0]))
        bm.faces.new((vfr_i, vfr, vf_out[-1], vf_in[-1]))
        bm.faces.new((vbl, vb_out[0], vb_in[0], vbl_i))
        bm.faces.new((vbl_i, vb_in[0], vb_in[-1], vbr_i))
        bm.faces.new((vbr_i, vb_in[-1], vb_out[-1], vbr))
        bm.faces.new((vfl, vbl, vb_out[0], vf_out[0]))
        bm.faces.new((vfr, vf_out[-1], vb_out[-1], vbr))
        bm.faces.new((vfl, vfr, vbr, vbl))
    else:
        # Close bottom edge cleanly
        bm.faces.new((vf_out[0], vb_out[0], vb_in[0], vf_in[0]))
        bm.faces.new((vf_in[-1], vb_in[-1], vb_out[-1], vf_out[-1]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)
    if mat:
        obj.data.materials.append(mat)
    add_bevel(obj, width=0.032, segments=3, angle_deg=32.0)
    smooth_shade(obj)
    return obj


def create_smooth_dune_horizon(name: str, y_plane: float, z_base: float, x_min: float, x_max: float, height_fn, depth: float, mat, col, segs: int = 56):
    """Sculpt a sleek monolithic curved sandstone dune silhouette (Six N. Five horizon ridge)."""
    bm = bmesh.new()
    yf = y_plane - depth * 0.5
    yb = y_plane + depth * 0.5
    ft, fb, bt, bb = [], [], [], []
    for i in range(segs + 1):
        u = i / segs
        x = x_min + (x_max - x_min) * u
        zt = height_fn(x, u)
        ft.append(bm.verts.new((x, yf, zt)))
        fb.append(bm.verts.new((x, yf, z_base)))
        bt.append(bm.verts.new((x, yb, zt)))
        bb.append(bm.verts.new((x, yb, z_base)))
    for i in range(segs):
        bm.faces.new((fb[i], fb[i + 1], ft[i + 1], ft[i]))
        bm.faces.new((bb[i], bt[i], bt[i + 1], bb[i + 1]))
        bm.faces.new((ft[i], ft[i + 1], bt[i + 1], bt[i]))
        bm.faces.new((fb[i], bb[i], bb[i + 1], fb[i + 1]))
    bm.faces.new((fb[0], ft[0], bt[0], bb[0]))
    bm.faces.new((fb[-1], bb[-1], bt[-1], ft[-1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)
    if mat:
        obj.data.materials.append(mat)
    add_bevel(obj, width=0.025, segments=2, angle_deg=35.0)
    smooth_shade(obj)
    return obj


def create_partial_arc_ring(
    name: str,
    r_inner: float, r_outer: float,
    half_thick: float,
    ang_start: float, ang_end: float,
    mat, col, segs: int = 44, bevel: float = 0.015,
):
    """Build a precision beveled open C-arc metallic ring standing in Blender XZ plane (Wannerstedt gyro-ring!)."""
    bm = bmesh.new()
    rings = []
    for i in range(segs + 1):
        a = ang_start + (ang_end - ang_start) * (i / segs)
        ca, sa = math.cos(a), math.sin(a)
        v0 = bm.verts.new((ca * r_inner, -half_thick, sa * r_inner))
        v1 = bm.verts.new((ca * r_outer, -half_thick, sa * r_outer))
        v2 = bm.verts.new((ca * r_outer,  half_thick, sa * r_outer))
        v3 = bm.verts.new((ca * r_inner,  half_thick, sa * r_inner))
        rings.append((v0, v1, v2, v3))
    for i in range(segs):
        a0, a1, a2, a3 = rings[i]
        b0, b1, b2, b3 = rings[i + 1]
        bm.faces.new((a0, a1, b1, b0))
        bm.faces.new((a1, a2, b2, b1))
        bm.faces.new((a2, a3, b3, b2))
        bm.faces.new((a3, a0, b0, b3))
    # End caps
    bm.faces.new((rings[0][0], rings[0][3], rings[0][2], rings[0][1]))
    bm.faces.new((rings[-1][0], rings[-1][1], rings[-1][2], rings[-1][3]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)
    if mat:
        obj.data.materials.append(mat)
    if bevel > 0:
        add_bevel(obj, width=bevel, segments=2, angle_deg=32.0)
    smooth_shade(obj)
    return obj


# ======================== High-Design Material Library (Wannerstedt × Six N. Five) ========================

def build_materials():
    mats = {}

    def make_stucco_stone(name, col_a, col_b, vein_scale, pore_scale, rough_lo, rough_hi, bump_str):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

        tc = nt.nodes.new("ShaderNodeTexCoord")
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (1.0, 1.0, 2.2)  # subtle horizontal travertine bedding
        nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])

        n_vein = nt.nodes.new("ShaderNodeTexNoise")
        n_vein.inputs["Scale"].default_value = vein_scale
        n_vein.inputs["Detail"].default_value = 9.0
        n_vein.inputs["Roughness"].default_value = 0.62
        nt.links.new(mp.outputs["Vector"], n_vein.inputs["Vector"])

        n_pore = nt.nodes.new("ShaderNodeTexNoise")
        n_pore.inputs["Scale"].default_value = pore_scale
        n_pore.inputs["Detail"].default_value = 12.0
        n_pore.inputs["Roughness"].default_value = 0.72
        nt.links.new(tc.outputs["Object"], n_pore.inputs["Vector"])

        cr = nt.nodes.new("ShaderNodeValToRGB")
        cr.color_ramp.elements[0].position = 0.30
        cr.color_ramp.elements[0].color = (*col_a, 1.0)
        cr.color_ramp.elements[1].position = 0.72
        cr.color_ramp.elements[1].color = (*col_b, 1.0)
        nt.links.new(n_vein.outputs["Fac"], cr.inputs["Fac"])
        nt.links.new(cr.outputs["Color"], bsdf.inputs["Base Color"])

        rm = nt.nodes.new("ShaderNodeMapRange")
        rm.inputs["To Min"].default_value = rough_lo
        rm.inputs["To Max"].default_value = rough_hi
        nt.links.new(n_pore.outputs["Fac"], rm.inputs["Value"])
        nt.links.new(rm.outputs["Result"], bsdf.inputs["Roughness"])

        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = bump_str
        bump.inputs["Distance"].default_value = 0.008
        nt.links.new(n_pore.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
        return m

    # 1. Warm Cream Italian Travertine / Micro-Cement (Main Architectural Facade)
    mats["travertine_cream"] = make_stucco_stone(
        "Mat_Travertine_Cream", (0.72, 0.66, 0.57), (0.84, 0.79, 0.71),
        vein_scale=1.6, pore_scale=28.0, rough_lo=0.62, rough_hi=0.80, bump_str=0.045
    )

    # 2. Deeper Warm Sand Limestone (Recessed Arch Reveals, Lower Stepped Terraces)
    mats["travertine_sand"] = make_stucco_stone(
        "Mat_Travertine_Sand", (0.56, 0.49, 0.41), (0.68, 0.61, 0.52),
        vein_scale=1.9, pore_scale=32.0, rough_lo=0.66, rough_hi=0.84, bump_str=0.055
    )

    # 3. Six N. Five Signature Muted Terracotta Lime-Plaster (Hero Arch Niche + Counterweight Accent)
    mats["terracotta_plaster"] = make_stucco_stone(
        "Mat_Terracotta_Plaster", (0.50, 0.23, 0.16), (0.63, 0.32, 0.22),
        vein_scale=2.2, pore_scale=34.0, rough_lo=0.72, rough_hi=0.88, bump_str=0.052
    )

    # 4. Honed Architectural Sage-Slate Stone (Monolithic Lower Plinth + Gyro Counterweight)
    mats["sage_stone"] = make_stucco_stone(
        "Mat_Sage_Stone", (0.28, 0.36, 0.33), (0.38, 0.47, 0.43),
        vein_scale=2.4, pore_scale=30.0, rough_lo=0.58, rough_hi=0.74, bump_str=0.040
    )

    # 5. Curved Dune Warm Sandstone (Behind Tall Mullioned Window)
    mats["dune_sandstone"] = make_stucco_stone(
        "Mat_Dune_Sandstone", (0.28, 0.23, 0.22), (0.42, 0.34, 0.29),
        vein_scale=1.4, pore_scale=42.0, rough_lo=0.76, rough_hi=0.90, bump_str=0.048
    )

    # 6. Pale Nordic / Japanese Bentwood Birch (Wannerstedt Curved Ramps & Marimba)
    def make_wood(name, col_a, col_b, scale_vec, rough_lo, rough_hi, coat):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
        tc = nt.nodes.new("ShaderNodeTexCoord")
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = scale_vec
        nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
        wave = nt.nodes.new("ShaderNodeTexWave")
        wave.wave_type = 'BANDS'
        wave.inputs["Scale"].default_value = 4.2
        wave.inputs["Distortion"].default_value = 6.2
        wave.inputs["Detail"].default_value = 6.0
        nt.links.new(mp.outputs["Vector"], wave.inputs["Vector"])
        cr = nt.nodes.new("ShaderNodeValToRGB")
        cr.color_ramp.elements[0].position = 0.22
        cr.color_ramp.elements[0].color = (*col_a, 1.0)
        cr.color_ramp.elements[1].position = 0.78
        cr.color_ramp.elements[1].color = (*col_b, 1.0)
        nt.links.new(wave.outputs["Fac"], cr.inputs["Fac"])
        nt.links.new(cr.outputs["Color"], bsdf.inputs["Base Color"])
        rm = nt.nodes.new("ShaderNodeMapRange")
        rm.inputs["To Min"].default_value = rough_lo
        rm.inputs["To Max"].default_value = rough_hi
        nt.links.new(wave.outputs["Fac"], rm.inputs["Value"])
        nt.links.new(rm.outputs["Result"], bsdf.inputs["Roughness"])
        set_bsdf(bsdf, "Coat Weight", coat)
        set_bsdf(bsdf, "Coat Roughness", 0.16)
        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.032
        bump.inputs["Distance"].default_value = 0.006
        nt.links.new(wave.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
        return m

    mats["pale_birch"] = make_wood(
        "Mat_Pale_Birch", (0.50, 0.34, 0.20), (0.68, 0.50, 0.33),
        (5.2, 1.2, 1.2), 0.30, 0.46, 0.16
    )
    mats["smoked_walnut"] = make_wood(
        "Mat_Smoked_Walnut", (0.095, 0.058, 0.038), (0.19, 0.12, 0.075),
        (1.6, 1.4, 5.5), 0.36, 0.54, 0.18
    )

    # 7. Authentic Italian Cream Terrazzo (Wannerstedt Signature Material: mineral flecks in warm ivory!)
    m_ter = bpy.data.materials.new("Mat_Italian_Terrazzo")
    m_ter.use_nodes = True
    nt = m_ter.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    tc = nt.nodes.new("ShaderNodeTexCoord")

    vor1 = nt.nodes.new("ShaderNodeTexVoronoi")
    vor1.inputs["Scale"].default_value = 18.0
    nt.links.new(tc.outputs["Object"], vor1.inputs["Vector"])

    # Create discrete speckled terrazzo stone chips over warm cream mineral binder
    cr_chip = nt.nodes.new("ShaderNodeValToRGB")
    cr_chip.color_ramp.interpolation = 'CONSTANT'
    cr_chip.color_ramp.elements[0].position = 0.0
    cr_chip.color_ramp.elements[0].color = (0.80, 0.75, 0.68, 1.0)  # warm cream binder (majority)
    e1 = cr_chip.color_ramp.elements.new(0.76)
    e1.color = (0.56, 0.28, 0.20, 1.0)  # terracotta chip
    e2 = cr_chip.color_ramp.elements.new(0.84)
    e2.color = (0.34, 0.44, 0.40, 1.0)  # sage stone chip
    e3 = cr_chip.color_ramp.elements.new(0.92)
    e3.color = (0.68, 0.54, 0.34, 1.0)  # ochre sandstone chip
    nt.links.new(vor1.outputs["Color"], cr_chip.inputs["Fac"])
    nt.links.new(cr_chip.outputs["Color"], bsdf.inputs["Base Color"])
    set_bsdf(bsdf, "Roughness", 0.36)
    set_bsdf(bsdf, "Coat Weight", 0.22)
    set_bsdf(bsdf, "Coat Roughness", 0.14)
    mats["terrazzo"] = m_ter

    # 8. Satin Brushed 18K Champagne-Brass (Kinetic Gyro-Rings, Bezels, Eclipse Gong)
    m_br = bpy.data.materials.new("Mat_Brushed_Brass")
    m_br.use_nodes = True
    nt = m_br.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    set_bsdf(bsdf, "Base Color", (0.82, 0.62, 0.28, 1.0))
    set_bsdf(bsdf, "Metallic", 0.90)
    set_bsdf(bsdf, "Roughness", 0.22)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    n_br = nt.nodes.new("ShaderNodeTexNoise")
    n_br.inputs["Scale"].default_value = 95.0
    n_br.inputs["Detail"].default_value = 8.0
    nt.links.new(tc.outputs["Object"], n_br.inputs["Vector"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.020
    bump.inputs["Distance"].default_value = 0.004
    nt.links.new(n_br.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    mats["brass"] = m_br

    # 9. Six N. Five Procedural Atmospheric Horizon Sky Gradient (behind tall mullioned arch window!)
    # Uses world Z coordinate cleanly so verse = serene afternoon mist-blue -> pearl,
    # climax = twilight periwinkle-indigo -> dusty rose -> glowing apricot-amber horizon!
    m_sky = bpy.data.materials.new("Mat_SixNFive_Sky")
    m_sky.use_nodes = True
    nt = m_sky.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    geom = nt.nodes.new("ShaderNodeNewGeometry")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(geom.outputs["Position"], sep.inputs["Vector"])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value = 2.4
    mr.inputs["From Max"].default_value = 9.0
    mr.inputs["To Min"].default_value = 0.0
    mr.inputs["To Max"].default_value = 1.0
    nt.links.new(sep.outputs["Z"], mr.inputs["Value"])

    cr_sky = nt.nodes.new("ShaderNodeValToRGB")
    cr_sky.name = "Sky_Gradient_Ramp"
    cr_sky.color_ramp.elements[0].position = 0.05
    cr_sky.color_ramp.elements[0].color = (0.94, 0.87, 0.77, 1.0)
    e_mid = cr_sky.color_ramp.elements.new(0.46)
    e_mid.color = (0.76, 0.82, 0.88, 1.0)
    cr_sky.color_ramp.elements[1].position = 0.96
    cr_sky.color_ramp.elements[1].color = (0.48, 0.62, 0.78, 1.0)
    nt.links.new(mr.outputs["Result"], cr_sky.inputs["Fac"])

    nt.links.new(cr_sky.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(cr_sky.outputs["Color"], bsdf.inputs["Emission Color"])
    set_bsdf(bsdf, "Emission Strength", 1.1)
    set_bsdf(bsdf, "Roughness", 0.95)
    mats["sky_gradient"] = m_sky

    # 10. Six N. Five Frosted Luminous Horizon Sun/Moon Orb (3D Translucent Alabaster Sphere with soft vertical glow!)
    m_orb = bpy.data.materials.new("Mat_Sunset_Orb")
    m_orb.use_nodes = True
    nt = m_orb.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    cr_orb = nt.nodes.new("ShaderNodeValToRGB")
    cr_orb.name = "Orb_Gradient_Ramp"
    cr_orb.color_ramp.elements[0].position = 0.15
    cr_orb.color_ramp.elements[0].color = (1.0, 0.92, 0.74, 1.0)
    cr_orb.color_ramp.elements[1].position = 0.88
    cr_orb.color_ramp.elements[1].color = (0.98, 0.82, 0.62, 1.0)
    nt.links.new(sep.outputs["Z"], cr_orb.inputs["Fac"])
    nt.links.new(cr_orb.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(cr_orb.outputs["Color"], bsdf.inputs["Emission Color"])
    set_bsdf(bsdf, "Emission Strength", 1.6)
    set_bsdf(bsdf, "Roughness", 0.65)
    mats["sunset_orb"] = m_orb

    # 11. Warm Architectural Hidden 2700K Cove Strip
    m_cove = bpy.data.materials.new("Mat_Arch_Cove")
    m_cove.use_nodes = True
    bsdf = m_cove.node_tree.nodes["Principled BSDF"]
    set_bsdf(bsdf, "Base Color", (1.0, 0.86, 0.68, 1.0))
    set_bsdf(bsdf, "Emission Color", (1.0, 0.74, 0.36, 1.0))
    set_bsdf(bsdf, "Emission Strength", 0.8)
    mats["arch_cove"] = m_cove

    # 12. Warm Frosted Alabaster Core (for Eclipse Gong Center)
    m_ala = bpy.data.materials.new("Mat_Alabaster_Core")
    m_ala.use_nodes = True
    bsdf = m_ala.node_tree.nodes["Principled BSDF"]
    set_bsdf(bsdf, "Base Color", (0.95, 0.88, 0.76, 1.0))
    set_bsdf(bsdf, "Roughness", 0.34)
    set_bsdf(bsdf, "Emission Color", (1.0, 0.78, 0.44, 1.0))
    set_bsdf(bsdf, "Emission Strength", 0.9)
    mats["alabaster"] = m_ala

    # 13. Beauty Demo Ramune Sea-Glass Marble
    m_ram = bpy.data.materials.new("Mat_Beauty_Ramune")
    m_ram.use_nodes = True
    bsdf = m_ram.node_tree.nodes["Principled BSDF"]
    set_bsdf(bsdf, "Base Color", (0.28, 0.76, 0.74, 1.0))
    set_bsdf(bsdf, "Roughness", 0.04)
    set_bsdf(bsdf, "Coat Weight", 1.0)
    set_bsdf(bsdf, "IOR", 1.52)
    set_bsdf(bsdf, "Transmission Weight", 0.55)
    mats["beauty_ramune"] = m_ram

    # 14. Invisible Architectural Louver Gobo Matte Black
    m_gb = bpy.data.materials.new("Mat_Gobo")
    m_gb.use_nodes = True
    set_bsdf(m_gb.node_tree.nodes["Principled BSDF"], "Base Color", (0.01, 0.01, 0.01, 1.0))
    mats["gobo"] = m_gb

    return mats


def set_metal_proxy(mats, bake_mode: bool):
    set_metallic_bake_proxy([(mats["brass"], 0.90, 0.16)], bake_mode)


# ======================== Architectural Stage & 9 Wannerstedt Kitbash Props ========================

def build_shadowbox_stage(mats):
    col_box = make_collection("ShadowBox_Stage")

    # ---- 1. ARCHITECTURAL GALLERY PILASTER FRAME (`ShadowBox_Cabinet`, full 38m height, seals 100% of perspective corners!) ----
    cab_parts = []
    for side, sx in (("L", -6.42), ("R", 6.42)):
        sgn = 1.0 if side == "L" else -1.0
        # Sleek smoked-walnut architectural side frame pilaster (outer edge +-7.36 seals bottom perspective edges cleanly!)
        cab_parts.append(create_box(
            f"Gallery_Pilaster_{side}", sx, 0.35, 0.0, 1.88, 3.00, 38.0, mats["smoked_walnut"], col_box, bevel=0.045, segs=3
        ))
        # Inner stepped warm travertine shadow-gap reveal trim
        cab_parts.append(create_box(
            f"Gallery_Trim_{side}", sx + sgn * 0.96, 0.68, 0.0, 0.18, 2.15, 37.5, mats["travertine_sand"], col_box, bevel=0.020, segs=2
        ))
        # Slender recessed vertical brushed-brass pinstripe inlay along inner reveal
        cab_parts.append(create_box(
            f"Gallery_BrassLine_{side}", sx + sgn * 0.92, -0.38, 0.0, 0.045, 0.06, 37.0, mats["brass"], col_box, bevel=0.008, segs=2
        ))
        # Hidden 2700K architectural vertical wall-wash LED strip tucked behind the travertine reveal!
        cab_parts.append(create_box(
            f"Gallery_Cove_{side}", sx + sgn * 1.08, 1.15, 0.0, 0.08, 0.12, 36.0, mats["arch_cove"], col_box, bevel=0.0
        ))
    shadowbox_cabinet = join_objects(cab_parts, "ShadowBox_Cabinet", col_box)

    # ---- 2. 3-TIER SCULPTURAL TRAVERTINE ARCHWAY & MULLIONED WINDOW FACADE (`ShadowBox_Landscape`) ----
    land_parts = []

    # TIER 1 (UPPER, Z = +1.0 .. +19.0): Pierced 0.62m-thick Cream-Travertine Grand Arch Window Wall!
    land_parts.append(create_pierced_arch_wall(
        "ArchWall_Upper_Grand",
        x_min=-6.4, x_max=6.4, z_min=1.0, z_max=19.0,
        y_front=1.18, y_back=1.82,
        arch_cx=0.35, arch_bot_z=1.55, arch_spring_z=5.65, arch_r=3.35,
        mat=mats["travertine_cream"], col=col_box, segs=40
    ))
    # Full-width intentional architectural stringcourse molding at Z=1.02 (seals upper/mid tier cleanly!)
    land_parts.append(create_box(
        "ArchWall_Stringcourse", 0.0, 1.14, 1.04, 12.8, 0.44, 0.18, mats["travertine_cream"], col_box, bevel=0.024, segs=3
    ))
    # Sculpted overhanging sandstone windowsill ledge beneath the Grand Arch (`Z = 1.48`)
    land_parts.append(create_box(
        "ArchWall_Sill_Ledge", 0.35, 1.20, 1.46, 7.60, 0.90, 0.22, mats["travertine_sand"], col_box, bevel=0.028, segs=3
    ))
    # Brushed-brass hairline sill accent strip
    land_parts.append(create_box(
        "ArchWall_Sill_Brass", 0.35, 0.76, 1.46, 7.45, 0.04, 0.042, mats["brass"], col_box, bevel=0.006, segs=2
    ))

    # Six N. Five Signature Slender Smoked-Walnut Architectural Window Mullion Grid inside the Grand Arch!
    # Positioned cleanly at Y = 1.92 IN FRONT of dunes & Sunset Orb so dark window bars frame the glowing orb!
    mullion_y = 1.92
    for mx in (-2.05, -0.85, 0.35, 1.55, 2.75):
        land_parts.append(create_box(
            f"Window_Mullion_V_{mx}", mx, mullion_y, 5.45, 0.088, 0.15, 7.90, mats["smoked_walnut"], col_box, bevel=0.010, segs=2
        ))
    for mz in (3.45, 5.65):
        land_parts.append(create_box(
            f"Window_Mullion_H_{mz}", 0.35, mullion_y, mz, 7.10, 0.15, 0.088, mats["smoked_walnut"], col_box, bevel=0.010, segs=2
        ))

    # Deep Atmospheric Horizon Room behind the Mullioned Arch Window (`Y = 2.65..5.45` — zero clipping!)
    land_parts.append(create_box(
        "Window_Sky_Backdrop", 0.35, 5.45, 6.00, 11.5, 0.14, 12.0, mats["sky_gradient"], col_box, bevel=0.0
    ))
    # Smooth minimalist sculpted curved sandstone dunes framing the frosted Sunset Orb (Six N. Five `Dreamscapes`!)
    land_parts.append(create_smooth_dune_horizon(
        "Window_Dune_Far", 4.65, 1.00, -5.2, 6.0,
        lambda x, u: 3.10 + 0.62 * math.sin((x + 1.5) * 0.42) + 0.18 * math.cos(x * 0.80),
        0.28, mats["dune_sandstone"], col_box, segs=48
    ))
    land_parts.append(create_smooth_dune_horizon(
        "Window_Dune_Near", 2.62, 1.00, -5.2, 6.0,
        lambda x, u: 2.55 + 0.48 * math.cos((x - 0.8) * 0.48) + 0.16 * math.sin(x * 0.90),
        0.26, mats["dune_sandstone"], col_box, segs=48
    ))
    # Six N. Five Signature Frosted 3D Luminous Horizon Orb cleanly BEHIND mullions (1.92) & near dune (2.62)!
    bm_orb = bmesh.new()
    bmesh.ops.create_uvsphere(bm_orb, u_segments=48, v_segments=32, radius=1.22)
    m_o = bpy.data.meshes.new("Window_Sunset_Orb")
    bm_orb.to_mesh(m_o)
    bm_orb.free()
    orb = bpy.data.objects.new("Window_Sunset_Orb", m_o)
    link_obj(orb, col_box)
    orb.location = (1.95, 3.92, 3.65)
    orb.data.materials.append(mats["sunset_orb"])
    smooth_shade(orb)
    land_parts.append(orb)

    # TIER 2 (MID, Z = -6.2 .. +1.0): Asymmetric Sculpted Terracotta Roman Arch Niche (left) + Stepped Travertine Cantilever (right)!
    land_parts.append(create_pierced_arch_wall(
        "ArchWall_Mid_NicheFacade",
        x_min=-6.4, x_max=6.4, z_min=-6.2, z_max=1.0,
        y_front=1.18, y_back=1.78,
        arch_cx=-2.05, arch_bot_z=-5.65, arch_spring_z=-1.85, arch_r=1.82,
        mat=mats["travertine_cream"], col=col_box, segs=36
    ))
    # Recessed rich Muted-Terracotta Lime-Plaster backing inside the left Roman Arch Niche!
    land_parts.append(create_box(
        "Niche_Terracotta_Back", -2.05, 1.92, -2.65, 4.30, 0.24, 6.80, mats["terracotta_plaster"], col_box, bevel=0.0
    ))
    # Minimalist sculpted cream-travertine plinth bench inside the terracotta arch niche
    land_parts.append(create_box(
        "Niche_Inner_Plinth", -2.05, 1.62, -5.28, 3.55, 0.56, 0.68, mats["travertine_sand"], col_box, bevel=0.025, segs=3
    ))
    # Hidden warm arch cove bar tucked right inside top of terracotta arch reveal
    land_parts.append(create_box(
        "Niche_Cove_Bar", -2.05, 1.62, -0.08, 1.85, 0.08, 0.08, mats["arch_cove"], col_box, bevel=0.0
    ))

    # Right Mid-Zone Architectural Relief: Fluted Vertical Limestone Rib Panel + Monolithic Cantilever Ledges!
    for r_i in range(9):
        rx = 1.15 + r_i * 0.42
        rib = create_cylinder(
            f"Fluted_Rib_{r_i}", rx, 1.16, -2.55, 0.145, 0.145, 5.80,
            mats["travertine_sand"], col_box, segs=18, bevel=0.015
        )
        land_parts.append(rib)
    # Crisp architectural horizontal cantilever lintels framing the fluted relief panel
    land_parts.append(create_box(
        "Relief_Lintel_Top", 2.85, 1.06, 0.42, 4.20, 0.52, 0.22, mats["travertine_cream"], col_box, bevel=0.024, segs=3
    ))
    land_parts.append(create_box(
        "Relief_Lintel_Bot", 2.85, 1.06, -5.52, 4.20, 0.52, 0.22, mats["travertine_cream"], col_box, bevel=0.024, segs=3
    ))
    # Subtle monolithic sage-stone sculptural accent cylinder resting cleanly on the lower niche bench (Wannerstedt touch!)
    land_parts.append(create_cylinder(
        "Niche_Sage_Sculpture", -2.65, 1.56, -4.45, 0.44, 0.44, 0.98, mats["sage_stone"], col_box, segs=32, bevel=0.032
    ))
    land_parts.append(create_box(
        "Niche_Brass_RingAccent", -2.65, 1.56, -3.95, 0.86, 0.14, 0.055, mats["brass"], col_box, bevel=0.010, segs=2
    ))

    # TIER 3 (LOWER, Z = -19.0 .. -6.2): Monolithic Stepped Travertine & Honed Sage-Stone Architectural Terraces!
    land_parts.append(create_box(
        "Lower_Travertine_Wall", 0.0, 1.48, -12.6, 13.0, 0.60, 12.8, mats["travertine_sand"], col_box, bevel=0.0
    ))
    # Broad architectural stepped ledges creating crisp horizontal chiaroscuro bands down to -19m!
    for st_i, (sz, sy, sh, mat_k) in enumerate([
        (-6.28, 1.12, 0.34, "travertine_cream"),
        (-7.60, 1.24, 1.60, "sage_stone"),
        (-9.80, 1.16, 2.20, "travertine_cream"),
        (-13.80, 1.22, 5.80, "travertine_sand"),
        (-17.80, 1.14, 2.60, "sage_stone"),
    ]):
        land_parts.append(create_box(
            f"Lower_Terrace_{st_i}", 0.0, sy, sz, 12.8, 0.52, sh, mats[mat_k], col_box, bevel=0.030, segs=3
        ))
    # Sleek hidden architectural floor cove strip right beneath the mid-tier cornice (`Z = -6.48`)
    land_parts.append(create_box(
        "Lower_Cornice_Cove", 0.0, 1.20, -6.48, 10.6, 0.08, 0.08, mats["arch_cove"], col_box, bevel=0.0
    ))

    shadowbox_landscape = join_objects(land_parts, "ShadowBox_Landscape", col_box)
    return [shadowbox_cabinet, shadowbox_landscape]


def build_modular_kitbash_props(mats):
    col_kit = make_collection("Kitbash_Props")

    # 1. Hero_Letterpress_Tile (`charTile`): Museum Cream-Terrazzo & Pale Birch Gallery Plaque + Slim Brushed-Brass Bezel!
    t_parts = [
        create_box("Tile_Birch_Back", 0.0, 0.04, 0.0, 1.38, 0.24, 1.08, mats["pale_birch"], col_kit, bevel=0.030, segs=3),
        # Ultra-crisp brushed 18K brass perimeter frame (gallery exhibition plaque feel!)
        create_box("Tile_Brass_Top",  0.0, -0.105,  0.505, 1.40, 0.11, 0.065, mats["brass"], col_kit, bevel=0.012, segs=2),
        create_box("Tile_Brass_Bot",  0.0, -0.105, -0.505, 1.40, 0.11, 0.065, mats["brass"], col_kit, bevel=0.012, segs=2),
        create_box("Tile_Brass_L",  -0.665, -0.105,  0.00, 0.065, 0.11, 0.96, mats["brass"], col_kit, bevel=0.012, segs=2),
        create_box("Tile_Brass_R",   0.665, -0.105,  0.00, 0.065, 0.11, 0.96, mats["brass"], col_kit, bevel=0.012, segs=2),
        # Top curved pale-birch strike bumper cap
        create_box("Tile_Strike_Lip", 0.0, -0.01, 0.56, 1.34, 0.28, 0.065, mats["terrazzo"], col_kit, bevel=0.022, segs=3),
        # Clean cylindrical smoked-walnut architectural wall standoff behind plaque
        create_cylinder("Tile_Standoff", 0.0, 0.24, 0.0, 0.26, 0.26, 0.20, mats["smoked_walnut"], col_kit, segs=24, bevel=0.016),
    ]
    t_parts[-1].rotation_euler = (math.pi * 0.5, 0.0, 0.0)
    t_parts[-1].location = (0.0, 0.22, 0.0)
    hero_tile = join_objects(t_parts, "Hero_Letterpress_Tile", col_kit)

    # 2. Hero_Marimba_Box (`guzhengString` / `chimeBar`): Wannerstedt Curved Pale-Birch Bentwood Resonator Trough!
    mb_parts = [
        create_box("Marimba_Body", 0.0, 0.02, 0.0, 1.86, 0.40, 0.40, mats["pale_birch"], col_kit, bevel=0.042, segs=4),
        create_box("Marimba_Brass_Trim", 0.0, -0.19, 0.12, 1.76, 0.032, 0.035, mats["brass"], col_kit, bevel=0.008, segs=2),
        create_box("Marimba_Stone_Base", 0.0, 0.02, -0.19, 1.74, 0.36, 0.07, mats["smoked_walnut"], col_kit, bevel=0.016, segs=2),
    ]
    for sx in (-0.91, 0.91):
        mb_parts.append(create_box(f"Marimba_Cheek_{sx}", sx, 0.02, 0.0, 0.10, 0.44, 0.44, mats["terrazzo"], col_kit, bevel=0.024, segs=3))
        bolt = create_cylinder(f"Marimba_Bolt_{sx}", 0, 0, 0, 0.045, 0.038, 0.055, mats["brass"], col_kit, segs=16, bevel=0.008)
        bolt.rotation_euler = (math.pi * 0.5, 0.0, 0.0)
        bolt.location = (sx, -0.21, 0.0)
        mb_parts.append(bolt)
    for sl_x in (-0.52, 0.0, 0.52):
        mb_parts.append(create_box(f"Marimba_Port_{sl_x}", sl_x, -0.18, -0.05, 0.34, 0.035, 0.08, mats["smoked_walnut"], col_kit, bevel=0.008, segs=2))
    hero_marimba_box = join_objects(mb_parts, "Hero_Marimba_Box", col_kit)

    # 3. Hero_Marimba_Key: Italian Cream-Terrazzo Acoustic Key Bar with Flush Brass Pins!
    mk_parts = [
        create_box("Key_Bar", 0.0, 0.0, 0.0, 0.33, 0.34, 0.125, mats["terrazzo"], col_kit, bevel=0.026, segs=3),
        create_cylinder("Key_Pin_F", 0.0, -0.095, 0.068, 0.032, 0.028, 0.032, mats["brass"], col_kit, segs=16, bevel=0.006),
        create_cylinder("Key_Pin_B", 0.0,  0.095, 0.068, 0.032, 0.028, 0.032, mats["brass"], col_kit, segs=16, bevel=0.006),
    ]
    hero_marimba_key = join_objects(mk_parts, "Hero_Marimba_Key", col_kit)

    # 4. Hero_Pinwheel_Hub + Hero_Pinwheel_Blades (UPGRADED -> Wannerstedt Brushed-Brass Eccentric Kinetic Gyro-Ring!)
    ph_parts = []
    rosette = create_cylinder("Gyro_Wall_Rosette", 0, 0, 0, 0.28, 0.32, 0.22, mats["smoked_walnut"], col_kit, segs=32, bevel=0.024)
    rosette.rotation_euler = (math.pi * 0.5, 0.0, 0.0)
    rosette.location = (0.0, 0.16, 0.0)
    ph_parts.append(rosette)
    axle = create_cylinder("Gyro_Brass_Axle", 0, 0, 0, 0.085, 0.085, 0.30, mats["brass"], col_kit, segs=24, bevel=0.012)
    axle.rotation_euler = (math.pi * 0.5, 0.0, 0.0)
    axle.location = (0.0, 0.02, 0.0)
    ph_parts.append(axle)
    hero_pinwheel_hub = join_objects(ph_parts, "Hero_Pinwheel_Hub", col_kit)

    pb_parts = []
    # Sculpted open 265° brushed-brass outer crescent gyro-ring (Wannerstedt iconic kinetic silhouette!)
    pb_parts.append(create_partial_arc_ring(
        "Gyro_Brass_Arc", 0.44, 0.60, 0.065, -math.pi * 0.18, math.pi * 1.28,
        mats["brass"], col_kit, segs=44, bevel=0.016
    ))
    # Slender diagonal pale-birch balance crossbar spanning the ring
    bar = create_box("Gyro_Birch_Arm", 0.0, 0.0, 0.0, 1.06, 0.075, 0.075, mats["pale_birch"], col_kit, bevel=0.014, segs=2)
    bar.rotation_euler = (0.0, -0.45, 0.0)
    pb_parts.append(bar)
    # Tactile matte Terracotta-Plaster spherical counterweight on one tip
    bm_w1 = bmesh.new()
    bmesh.ops.create_uvsphere(bm_w1, u_segments=28, v_segments=20, radius=0.165)
    m_w1 = bpy.data.meshes.new("Gyro_Terracotta_Orb")
    bm_w1.to_mesh(m_w1)
    bm_w1.free()
    w1 = bpy.data.objects.new("Gyro_Terracotta_Orb", m_w1)
    link_obj(w1, col_kit)
    w1.location = (0.48 * math.cos(0.45), -0.02, 0.48 * math.sin(0.45))
    w1.data.materials.append(mats["terracotta_plaster"])
    smooth_shade(w1)
    pb_parts.append(w1)
    # Honed Sage-Stone cylindrical counterweight on opposite tip
    w2 = create_cylinder("Gyro_Sage_Weight", 0, 0, 0, 0.135, 0.135, 0.20, mats["sage_stone"], col_kit, segs=24, bevel=0.022)
    w2.rotation_euler = (math.pi * 0.5, 0.0, 0.0)
    w2.location = (-0.48 * math.cos(0.45), -0.02, -0.48 * math.sin(0.45))
    pb_parts.append(w2)
    # Central brushed-brass boss cap
    cap = create_cylinder("Gyro_Center_Cap", 0, 0, 0, 0.16, 0.13, 0.13, mats["brass"], col_kit, segs=28, bevel=0.020)
    cap.rotation_euler = (math.pi * 0.5, 0.0, 0.0)
    cap.location = (0.0, -0.07, 0.0)
    pb_parts.append(cap)
    hero_pinwheel_blades = join_objects(pb_parts, "Hero_Pinwheel_Blades", col_kit)

    # 5. Hero_Sunburst_Medallion (`splitPrism` @ climax!): Concentric Travertine & 18K Brass Eclipse Gong!
    sb_parts = []
    outer_stone = create_profile_ring(
        "Eclipse_Stone_Ring",
        [(0.62, -0.14), (0.94, -0.14), (0.94, 0.14), (0.80, 0.22), (0.62, 0.16)],
        56, mats["travertine_cream"], col_kit, bevel=0.022
    )
    outer_stone.rotation_euler = (math.pi * 0.5, 0.0, 0.0)
    sb_parts.append(outer_stone)
    mid_brass = create_profile_ring(
        "Eclipse_Brass_Ring",
        [(0.44, -0.18), (0.58, -0.18), (0.58, 0.12), (0.44, 0.12)],
        48, mats["brass"], col_kit, bevel=0.016
    )
    mid_brass.rotation_euler = (math.pi * 0.5, 0.0, 0.0)
    sb_parts.append(mid_brass)
    # Warm glowing frosted alabaster core orb
    core_c = create_cylinder("Eclipse_Alabaster_Core", 0, 0, 0, 0.42, 0.42, 0.24, mats["alabaster"], col_kit, segs=40, bevel=0.032)
    core_c.rotation_euler = (math.pi * 0.5, 0.0, 0.0)
    sb_parts.append(core_c)
    # 4 minimalist cardinal brushed-brass architectural bridge studs (zero cartoon spikes!)
    for r_i in range(4):
        ang = (r_i / 4) * math.tau + math.pi * 0.25
        stud = create_box(
            f"Eclipse_Stud_{r_i}", math.cos(ang) * 0.78, -0.02, math.sin(ang) * 0.78,
            0.40, 0.22, 0.085, mats["brass"], col_kit, bevel=0.014, segs=2
        )
        stud.rotation_euler = (0.0, -ang, 0.0)
        sb_parts.append(stud)
    hero_sunburst = join_objects(sb_parts, "Hero_Sunburst_Medallion", col_kit)

    # 6. Hero_Cuboro_Tie: Sleek Pale Birch & Brushed-Brass Curved Rail Sleeper
    tie_parts = [
        create_box("Tie_Birch", 0.0, 0.0, 0.0, 0.11, 0.48, 0.075, mats["smoked_walnut"], col_kit, bevel=0.014, segs=2),
        create_box("Tie_Brass", 0.0, 0.0, 0.038, 0.045, 0.34, 0.018, mats["brass"], col_kit, bevel=0.004, segs=2),
    ]
    hero_cuboro_tie = join_objects(tie_parts, "Hero_Cuboro_Tie", col_kit)

    # 7. Hero_Origami_Plane: Wannerstedt Sculpted Brushed-Gold & Alabaster Kinetic Dart Wing!
    op_parts = []
    for side in (-1.0, 1.0):
        bm = bmesh.new()
        w_pts = [(0.66, 0.00, 0.00), (-0.44, side * 0.46, 0.10), (-0.24, side * 0.03, 0.02)]
        w_pts_b = [(x, y, z - 0.034) for (x, y, z) in w_pts]
        vt = [bm.verts.new(p) for p in w_pts]
        vb = [bm.verts.new(p) for p in w_pts_b]
        bm.faces.new((vt[0], vt[1], vt[2]))
        bm.faces.new((vb[0], vb[2], vb[1]))
        for k in range(3):
            k1 = (k + 1) % 3
            bm.faces.new((vt[k], vb[k], vb[k1], vt[k1]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        m_w = bpy.data.meshes.new(f"Dart_Wing_{side}")
        bm.to_mesh(m_w)
        bm.free()
        wo = bpy.data.objects.new(f"Dart_Wing_{side}", m_w)
        link_obj(wo, col_kit)
        wo.data.materials.append(mats["brass"])
        add_bevel(wo, width=0.008, segments=2, angle_deg=35.0)
        smooth_shade(wo)
        op_parts.append(wo)
    op_parts.append(create_box("Dart_Alabaster_Keel", 0.04, 0.0, -0.075, 0.88, 0.042, 0.15, mats["alabaster"], col_kit, bevel=0.010, segs=2))
    hero_origami_plane = join_objects(op_parts, "Hero_Origami_Plane", col_kit)

    # 8. Hero_Star_Chime: Suspended Brushed-Brass Acoustic Ring + Sculpted Terracotta Drop!
    sc_parts = []
    ring = create_profile_ring(
        "Chime_Brass_Halo", [(0.34, -0.028), (0.42, -0.028), (0.42, 0.028), (0.34, 0.028)], 36, mats["brass"], col_kit, bevel=0.008
    )
    ring.rotation_euler = (math.pi * 0.5, 0.0, 0.0)
    sc_parts.append(ring)
    bm_d = bmesh.new()
    bmesh.ops.create_uvsphere(bm_d, u_segments=24, v_segments=18, radius=0.17)
    m_d = bpy.data.meshes.new("Chime_Terracotta_Orb")
    bm_d.to_mesh(m_d)
    bm_d.free()
    d_obj = bpy.data.objects.new("Chime_Terracotta_Orb", m_d)
    link_obj(d_obj, col_kit)
    d_obj.data.materials.append(mats["terracotta_plaster"])
    smooth_shade(d_obj)
    sc_parts.append(d_obj)
    hero_star_chime = join_objects(sc_parts, "Hero_Star_Chime", col_kit)

    return [
        hero_tile, hero_marimba_box, hero_marimba_key,
        hero_pinwheel_hub, hero_pinwheel_blades, hero_sunburst,
        hero_cuboro_tie, hero_origami_plane, hero_star_chime,
    ]


# ======================== Dual-Mood Afternoon Louver Sun ↔ Six N. Five Twilight Sunset ========================

def create_lighting_rig(mats):
    col_l = make_collection("Lighting")

    # 1. Focused Low-Angle Afternoon Architectural Sun (casts crisp soft-penumbra louver shafts!)
    key_d = bpy.data.lights.new("Key_WindowSun", type='AREA')
    key_d.shape = 'RECTANGLE'
    key_d.size = 1.05
    key_d.size_y = 1.05
    key_d.energy = 9800.0
    key_d.color = (1.0, 0.94, 0.84)
    key_o = bpy.data.objects.new("Key_WindowSun", key_d)
    link_obj(key_o, col_l)
    key_o.location = (-10.5, -14.0, 12.2)
    key_o.rotation_euler = (Vector((0.0, 1.2, 0.0)) - key_o.location).to_track_quat('-Z', 'Y').to_euler()

    # Invisible Architectural Window-Louver Gobos carving clean diagonal sunbeams across travertine arches!
    gobo_slats = []
    for g_i in range(-2, 4):
        slat = create_box(
            f"Arch_Louver_Gobo_{g_i}", -4.8, -6.4, 5.4 + g_i * 2.15,
            15.0, 0.30, 0.68, mats["gobo"], col_l, bevel=0.0
        )
        slat.rotation_euler = (0.10, -0.34, -0.52)
        slat.visible_camera = False
        slat.visible_glossy = False
        slat.visible_diffuse = False
        gobo_slats.append(slat)

    # 2. Cool Sky Bounce Fill (crisp pale afternoon blue in verse -> dreamy Six N. Five twilight periwinkle in climax!)
    fill_d = bpy.data.lights.new("Fill_SkyBounce", type='AREA')
    fill_d.shape = 'RECTANGLE'
    fill_d.size = 14.0
    fill_d.size_y = 18.0
    fill_d.energy = 2600.0
    fill_d.color = (0.86, 0.92, 1.0)
    fill_o = bpy.data.objects.new("Fill_SkyBounce", fill_d)
    link_obj(fill_o, col_l)
    fill_o.location = (9.2, -14.5, 3.5)
    fill_o.rotation_euler = (Vector((0.0, 1.2, 0.0)) - fill_o.location).to_track_quat('-Z', 'Y').to_euler()

    # 3. Uniform Studio Sunset Rim (ONLY for Pass B isolated Kitbash baking -> 100% uniform across all 9 props!)
    kb_rim_d = bpy.data.lights.new("Kitbash_Uniform_SunsetRim", type='AREA')
    kb_rim_d.shape = 'RECTANGLE'
    kb_rim_d.size = 20.0
    kb_rim_d.size_y = 18.0
    kb_rim_d.energy = 0.0
    kb_rim_d.color = (1.0, 0.50, 0.22)
    kb_rim_o = bpy.data.objects.new("Kitbash_Uniform_SunsetRim", kb_rim_d)
    link_obj(kb_rim_o, col_l)
    kb_rim_o.location = (8.5, -10.5, -4.5)
    kb_rim_o.rotation_euler = (Vector((0.0, 0.0, 0.0)) - kb_rim_o.location).to_track_quat('-Z', 'Y').to_euler()

    # 4. Warm Horizon Orb Backlight (glows warmly from behind the dunes through the walnut mullions!)
    orb_d = bpy.data.lights.new("Sunset_Orb_Glow", type='POINT')
    orb_d.energy = 450.0
    orb_d.shadow_soft_size = 1.8
    orb_d.color = (1.0, 0.56, 0.18)
    orb_o = bpy.data.objects.new("Sunset_Orb_Glow", orb_d)
    link_obj(orb_o, col_l)
    orb_o.location = (1.95, 2.95, 3.85)

    # 5. Hidden 2700K Architectural Cove Wash Lights (tucked inside terracotta niche, under cornice & side pilasters!)
    cove_lights = []
    cove_coords = [
        (-2.05, 1.55, -0.35),   # Terracotta Roman Arch Niche internal wash
        (0.0,   1.05, -6.58),   # Lower Cornice architectural wall-wash
        (-5.10, 0.95,  4.0),    # Left Pilaster Upper
        (-5.10, 0.95, -3.5),    # Left Pilaster Mid
        ( 5.10, 0.95,  4.0),    # Right Pilaster Upper
        ( 5.10, 0.95, -3.5),    # Right Pilaster Mid
    ]
    for idx, pos in enumerate(cove_coords):
        cd = bpy.data.lights.new(f"Arch_Cove_Light_{idx}", type='POINT')
        cd.energy = 25.0
        cd.shadow_soft_size = 1.4
        cd.color = (1.0, 0.54, 0.20)
        co = bpy.data.objects.new(f"Arch_Cove_Light_{idx}", cd)
        link_obj(co, col_l)
        co.location = pos
        cove_lights.append(cd)

    world = bpy.data.worlds.new("ArchGallery_World")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.44, 0.45, 0.46, 1.0)
    bg.inputs["Strength"].default_value = 0.24

    return {
        "key": key_d,
        "fill": fill_d,
        "kb_rim": kb_rim_d,
        "orb": orb_d,
        "coves": cove_lights,
        "gobos": gobo_slats,
        "world_bg": bg,
    }


def apply_mood(mood: str, lights, mats, use_gobos: bool = True, kitbash_stage: bool = False):
    cove_bsdf = mats["arch_cove"].node_tree.nodes["Principled BSDF"]
    ala_bsdf = mats["alabaster"].node_tree.nodes["Principled BSDF"]
    sky_bsdf = mats["sky_gradient"].node_tree.nodes["Principled BSDF"]
    sky_ramp = mats["sky_gradient"].node_tree.nodes["Sky_Gradient_Ramp"].color_ramp
    orb_bsdf = mats["sunset_orb"].node_tree.nodes["Principled BSDF"]
    orb_ramp = mats["sunset_orb"].node_tree.nodes["Orb_Gradient_Ramp"].color_ramp

    for g in lights["gobos"]:
        g.hide_render = not (use_gobos and mood == "verse" and not kitbash_stage)

    if kitbash_stage:
        # Pass B: 100% uniform broad studio illumination across all 9 modular Kitbash slots!
        lights["key"].size = 8.0
        lights["key"].size_y = 8.0
        lights["orb"].energy = 0.0
        for cl in lights["coves"]:
            cl.energy = 0.0
        if mood == "verse":
            lights["key"].energy = 8200.0
            lights["key"].color = (1.0, 0.95, 0.86)
            lights["fill"].energy = 3200.0
            lights["fill"].color = (0.86, 0.93, 1.0)
            lights["kb_rim"].energy = 1100.0
            lights["kb_rim"].color = (1.0, 0.90, 0.74)
            set_bsdf(ala_bsdf, "Emission Color", (1.0, 0.88, 0.64, 1.0))
            set_bsdf(ala_bsdf, "Emission Strength", 1.2)
            lights["world_bg"].inputs["Color"].default_value = (0.48, 0.48, 0.48, 1.0)
            lights["world_bg"].inputs["Strength"].default_value = 0.28
        else:
            # Six N. Five Twilight Contrast: warm peach-amber rim + cool periwinkle twilight shadow fill!
            lights["key"].energy = 3600.0
            lights["key"].color = (1.0, 0.60, 0.30)
            lights["fill"].energy = 1750.0
            lights["fill"].color = (0.46, 0.50, 0.82)
            lights["kb_rim"].energy = 5800.0
            lights["kb_rim"].color = (1.0, 0.50, 0.18)
            set_bsdf(ala_bsdf, "Emission Color", (1.0, 0.58, 0.20, 1.0))
            set_bsdf(ala_bsdf, "Emission Strength", 6.5)
            lights["world_bg"].inputs["Color"].default_value = (0.20, 0.16, 0.26, 1.0)
            lights["world_bg"].inputs["Strength"].default_value = 0.22
        return

    lights["kb_rim"].energy = 0.0
    if mood == "verse":
        # Crisp Serene Japanese/Mediterranean Afternoon Architectural Sunlight!
        lights["key"].size = 1.05
        lights["key"].size_y = 1.05
        lights["key"].energy = 9800.0
        lights["key"].color = (1.0, 0.94, 0.84)
        lights["fill"].energy = 2650.0
        lights["fill"].color = (0.84, 0.92, 1.0)
        lights["orb"].energy = 260.0
        lights["orb"].color = (1.0, 0.92, 0.78)
        for cl in lights["coves"]:
            cl.energy = 20.0
        set_bsdf(cove_bsdf, "Emission Color", (1.0, 0.88, 0.68, 1.0))
        set_bsdf(cove_bsdf, "Emission Strength", 0.6)
        set_bsdf(ala_bsdf, "Emission Color", (1.0, 0.88, 0.64, 1.0))
        set_bsdf(ala_bsdf, "Emission Strength", 1.2)
        # Afternoon Sky: sunlit pearl horizon -> crisp serene Mediterranean cerulean sky zenith!
        sky_ramp.elements[0].color = (0.94, 0.89, 0.82, 1.0)
        sky_ramp.elements[1].color = (0.58, 0.74, 0.88, 1.0)
        sky_ramp.elements[2].color = (0.22, 0.44, 0.72, 1.0)
        set_bsdf(sky_bsdf, "Emission Strength", 1.35)
        # Soft warm ivory daylight sun orb tucked gracefully behind the sandstone dune
        orb_ramp.elements[0].color = (1.0, 0.90, 0.70, 1.0)
        orb_ramp.elements[1].color = (0.98, 0.82, 0.64, 1.0)
        set_bsdf(orb_bsdf, "Emission Strength", 1.55)
        lights["world_bg"].inputs["Color"].default_value = (0.46, 0.48, 0.50, 1.0)
        lights["world_bg"].inputs["Strength"].default_value = 0.24
        bpy.context.scene.view_settings.exposure = 0.05
    else:
        # "climax": Six N. Five Dreamscapes Golden-Hour Sunset & Twilight Periwinkle Contrast!
        lights["key"].size = 4.8
        lights["key"].size_y = 6.2
        lights["key"].energy = 1450.0
        lights["key"].color = (1.0, 0.54, 0.24)
        lights["fill"].energy = 1550.0
        lights["fill"].color = (0.30, 0.38, 0.76)  # Signature Six N. Five cool twilight-indigo shadow contrast!
        lights["orb"].energy = 3800.0
        lights["orb"].color = (1.0, 0.46, 0.12)
        for idx, cl in enumerate(lights["coves"]):
            cl.energy = 680.0 if idx < 2 else 520.0
            cl.color = (1.0, 0.50, 0.16)
        set_bsdf(cove_bsdf, "Emission Color", (1.0, 0.56, 0.20, 1.0))
        set_bsdf(cove_bsdf, "Emission Strength", 9.5)
        set_bsdf(ala_bsdf, "Emission Color", (1.0, 0.58, 0.20, 1.0))
        set_bsdf(ala_bsdf, "Emission Strength", 7.2)
        # Six N. Five Sunset Sky: molten tangerine-coral horizon -> dusty rose -> deep twilight indigo!
        sky_ramp.elements[0].color = (0.98, 0.46, 0.18, 1.0)
        sky_ramp.elements[1].color = (0.52, 0.26, 0.42, 1.0)
        sky_ramp.elements[2].color = (0.09, 0.13, 0.32, 1.0)
        set_bsdf(sky_bsdf, "Emission Strength", 1.75)
        # Luminous frosted glowing molten-amber orb nestled behind the dark sandstone dunes (exact Six N. Five look!)
        orb_ramp.elements[0].color = (1.0, 0.62, 0.16, 1.0)
        orb_ramp.elements[1].color = (0.96, 0.32, 0.10, 1.0)
        set_bsdf(orb_bsdf, "Emission Strength", 2.35)
        lights["world_bg"].inputs["Color"].default_value = (0.12, 0.10, 0.19, 1.0)
        lights["world_bg"].inputs["Strength"].default_value = 0.18
        bpy.context.scene.view_settings.exposure = 0.14


def arrange_beauty_showcase(kit_objs, mats):
    (
        hero_tile, hero_marimba_box, hero_marimba_key,
        hero_pinwheel_hub, hero_pinwheel_blades, hero_sunburst,
        hero_cuboro_tie, hero_origami_plane, hero_star_chime,
    ) = kit_objs

    hero_tile.location = (-2.05, -0.25, 2.55)
    hero_tile.rotation_euler = (0.0, 0.16, 0.0)

    hero_marimba_box.location = (1.95, -0.25, 0.35)
    hero_marimba_box.rotation_euler = (0.0, -0.14, 0.0)
    hero_marimba_key.location = (1.95, -0.25, 0.64)
    hero_marimba_key.rotation_euler = (0.0, -0.14, 0.0)

    hero_pinwheel_hub.location = (-2.05, -0.25, -1.95)
    hero_pinwheel_blades.location = (-2.05, -0.25, -1.95)

    hero_sunburst.location = (1.85, -0.25, -3.45)
    hero_cuboro_tie.location = (0.0, -0.25, -0.65)
    hero_origami_plane.location = (-2.15, -0.55, 5.15)
    hero_origami_plane.rotation_euler = (0.30, -0.22, 0.0)
    hero_star_chime.location = (2.65, -0.35, 4.45)

    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=36, v_segments=24, radius=0.31)
    m_b = bpy.data.meshes.new("Beauty_Demo_Ramune")
    bm.to_mesh(m_b)
    bm.free()
    ball = bpy.data.objects.new("Beauty_Demo_Ramune", m_b)
    bpy.context.scene.collection.objects.link(ball)
    ball.location = (1.25, -0.25, 1.45)
    ball.data.materials.append(mats["beauty_ramune"])
    smooth_shade(ball)
    return ball


def arrange_isolated_kitbash_stage(kit_objs):
    """Spread every modular Kitbash prop wide apart (4.5m grid, zero cross-shadows!) for clean Cycles baking."""
    coords = [
        (-4.5, 0.0,  4.2), ( 0.0, 0.0,  4.2), ( 4.5, 0.0,  4.2),
        (-4.5, 0.0,  0.0), ( 0.0, 0.0,  0.0), ( 4.5, 0.0,  0.0),
        (-4.5, 0.0, -4.2), ( 0.0, 0.0, -4.2), ( 4.5, 0.0, -4.2),
    ]
    for obj, loc in zip(kit_objs, coords):
        obj.hide_render = False
        obj.location = loc
        obj.rotation_euler = (0.0, 0.0, 0.0)


def main():
    root = Path(__file__).resolve().parent.parent
    out_dir = root / "assets" / "baked" / "paper_diorama_v9"
    preview_dir = root / ".cache" / "cycles_paper_diorama_v9"
    out_dir.mkdir(parents=True, exist_ok=True)
    preview_dir.mkdir(parents=True, exist_ok=True)

    print("[1/6] Initializing Blender 5.0 scene & Wannerstedt × Six N. Five Travertine/Bentwood PBR library...")
    clear_scene()
    mats = build_materials()

    print("[2/6] Building 3-Tier Sculpted Travertine Archway Gallery + 9 Modular Kinetic Kitbash Props...")
    box_objs = build_shadowbox_stage(mats)
    kit_objs = build_modular_kitbash_props(mats)

    print("[3/6] Setting up Cycles GPU & Afternoon Louver ↔ Six N. Five Twilight Sunset Lighting...")
    setup_cycles_gpu(samples=96)
    lights = create_lighting_rig(mats)
    create_lookat_camera("Beauty_Cam", location=(0.0, -25.8, 12.2), target=(0.0, 0.0, 0.0), lens_mm=44.0)

    demo_ball = arrange_beauty_showcase(kit_objs, mats)
    set_metal_proxy(mats, bake_mode=False)

    print("[4/6] Rendering Cycles 9:16 Beauty Previews (Afternoon Louver Sun vs Six N. Five Twilight Sunset)...")
    apply_mood("verse", lights, mats, use_gobos=True)
    render_beauty_still(preview_dir / "cycles_beauty_verse.jpg", res_x=720, res_y=1280)

    apply_mood("climax", lights, mats, use_gobos=False)
    render_beauty_still(preview_dir / "cycles_beauty_climax.jpg", res_x=720, res_y=1280)

    if "--beauty-only" in sys.argv:
        print(f"\n[BEAUTY-ONLY DONE!] Previews -> {preview_dir}")
        return

    demo_ball.hide_render = True

    print("[5/6] Unwrapping dedicated UV groups & baking Paradigm ② Dual-Mood 2K HDR Atlases...")
    unwrap_group_shared_uv(box_objs, margin=0.008)
    unwrap_group_shared_uv(kit_objs, margin=0.010)

    bpy.context.scene.cycles.samples = 48
    set_metal_proxy(mats, bake_mode=True)

    # Pass A: Bake Architectural Travertine Archway Stage (ALL Kitbash props hidden -> ZERO stray prop shadows!)
    for o in kit_objs:
        o.hide_render = True
    for o in box_objs:
        o.hide_render = False

    apply_mood("verse", lights, mats, use_gobos=True)
    bake_group_atlas(box_objs, out_dir / "atlas_box_verse.jpg", size=2048, exposure=0.68)
    apply_mood("climax", lights, mats, use_gobos=False)
    bake_group_atlas(box_objs, out_dir / "atlas_box_climax.jpg", size=2048, exposure=0.66)

    # Pass B: Bake Modular Kitbash Hero Props on isolated uniform studio grid
    for o in box_objs:
        o.hide_render = True
    arrange_isolated_kitbash_stage(kit_objs)

    apply_mood("verse", lights, mats, use_gobos=False, kitbash_stage=True)
    bake_group_atlas(kit_objs, out_dir / "atlas_kitbash_verse.jpg", size=2048, exposure=0.72)
    apply_mood("climax", lights, mats, use_gobos=False, kitbash_stage=True)
    bake_group_atlas(kit_objs, out_dir / "atlas_kitbash_climax.jpg", size=2048, exposure=0.70)

    # Reset ALL modular Kitbash props cleanly to origin (0,0,0) before Draco GLB export!
    for o in kit_objs:
        o.location = (0.0, 0.0, 0.0)
        o.rotation_euler = (0.0, 0.0, 0.0)
    for o in box_objs:
        o.hide_render = False
    set_metal_proxy(mats, bake_mode=False)

    print("[6/6] Exporting Draco-compressed Paradigm ② Modular GLB...")
    export_draco_glb(
        {
            "Atlas_ShadowBox": box_objs,
            "Atlas_Kitbash": kit_objs,
        },
        out_dir / "paper_diorama_v9_draco.glb",
    )
    print(f"\n[ALL DONE!] Assets -> {out_dir}")


if __name__ == "__main__":
    main()
