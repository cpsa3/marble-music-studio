#!/usr/bin/env python3
"""
V9.0 Benchmark — Blender 5.0 Metal GPU Cycles Sculptural Mechanical Astrolabe & Dual-Mood Baker
(`pipeline/bake_cycles_astrolabe.py`).

Applies our dual-state Cycles studio baking & real-time WebGL2 playback pipeline:
  1. True Catmull-Clark Subdivision + Millimeter Bevel sculpted architecture (ZERO raw code blocks!):
     - American Walnut planked observatory bench + dark brass perimeter inlays
     - Stepped 16-sided Honed Pietra-Grey / Charcoal veined marble plinth with recessed 3000K LED cove trough
     - Sculpted recessed dark-slate star-dial well with physical milled grooves & 24 inlaid brass meridians
     - 12 architectural chamfered outer hour-pillars + 4 monumental horological compass buttresses
     - Monumental stepped satin-brass outer gimbal bezel (60 milled minute notches + 12 gold batons + 12 sapphires)
     - 4 sweeping openwork Swiss watchmaker balance-cock bridge arches + ruby jewel bearings
     - 3 separate precision-machined toothed concentric brass orbital tracks (R=2.65, 4.30, 5.95m)
     - Central recessed Tourbillon pedestal + sculpted reusable jewel-chaton Star-Node template
     - Warm architectural dark travertine studio cyclorama backdrop (ZERO pitch-black void!)
  2. Dual-Mood Apple Silicon Metal GPU Cycles 32-bit HDR 2K Baking + ACES Filmic Tone Mapping:
     - `verse`  : Quiet Moonlight Horology Atelier (sculptural grazing key light + whisper-warm 2800K cove)
     - `climax` : Grand Golden Eclipse Illumination (recessed 3000K marble cove & Tourbillon well IGNITE!)
  3. Zero-black-seam `distance_transform_edt` alpha dilation + 2K WebP/JPG atlases + Draco `.glb` export!
  4. Renders two 9:16 portrait Cycles Beauty shots (`cycles_beauty_verse.jpg`, `cycles_beauty_climax.jpg`)
     for direct human eye inspection BEFORE Three.js integration!
"""

import math
import sys
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from cycles_bake_lib import (
    clear_scene,
    set_bsdf,
    make_collection,
    link_obj,
    smooth_shade,
    create_box,
    create_cylinder,
    create_profile_ring,
    join_objects,
    setup_cycles_gpu,
    create_lookat_camera,
    render_beauty_still,
    set_metallic_bake_proxy,
    unwrap_group_shared_uv,
    bake_group_atlas,
    export_draco_glb,
)

ASTROLABE_RINGS = [2.65, 4.30, 5.95]
OUTER_BEZEL_R = 6.46


# ======================== Luxury Procedural PBR Materials ========================

def build_materials():
    mats = {}

    # 1. Boutique Patek-Philippe Salon Honey-Walnut Tabletop (luminous woodgrain that catches warm GI & soft shadows!)
    m = bpy.data.materials.new("Mat_Walnut_Wood")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (0.28, 1.8, 1.0)
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 3.8
    noise.inputs["Detail"].default_value = 10.0
    noise.inputs["Roughness"].default_value = 0.60
    noise.inputs["Distortion"].default_value = 1.8
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.22
    ramp.color_ramp.elements[0].color = (0.16, 0.095, 0.048, 1.0)
    ramp.color_ramp.elements[1].position = 0.78
    ramp.color_ramp.elements[1].color = (0.39, 0.25, 0.135, 1.0)
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.07
    bump.inputs["Distance"].default_value = 0.010
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    set_bsdf(bsdf, "Roughness", 0.44)
    set_bsdf(bsdf, "Coat Weight", 0.10)
    mats["walnut"] = m

    # 2. Architectural Honed Warm Limestone / Pietra-Grey Plinth (fine mineral stone + ultra-delicate hairline veins!)
    m = bpy.data.materials.new("Mat_Honed_Marble")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    # Subtle fine travertine mineral grain
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 3.2
    noise.inputs["Detail"].default_value = 9.0
    noise.inputs["Roughness"].default_value = 0.62
    ramp_base = nt.nodes.new("ShaderNodeValToRGB")
    ramp_base.color_ramp.elements[0].position = 0.25
    ramp_base.color_ramp.elements[0].color = (0.31, 0.295, 0.272, 1.0)
    ramp_base.color_ramp.elements[1].position = 0.78
    ramp_base.color_ramp.elements[1].color = (0.42, 0.402, 0.372, 1.0)
    # Ultra-delicate hairline calcite mineral veins (sharp thin streak, never blotchy clouds!)
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = 'BANDS'
    wave.bands_direction = 'DIAGONAL'
    wave.inputs["Scale"].default_value = 0.82
    wave.inputs["Distortion"].default_value = 9.5
    wave.inputs["Detail"].default_value = 8.0
    wave.inputs["Detail Scale"].default_value = 2.6
    ramp_vein = nt.nodes.new("ShaderNodeValToRGB")
    ramp_vein.color_ramp.elements[0].position = 0.87
    ramp_vein.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    ramp_vein.color_ramp.elements[1].position = 0.96
    ramp_vein.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    mix_col = nt.nodes.new("ShaderNodeMix")
    mix_col.data_type = 'RGBA'
    mix_col.inputs["B"].default_value = (0.60, 0.57, 0.51, 1.0)
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.045
    bump.inputs["Distance"].default_value = 0.005
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp_base.inputs["Fac"])
    nt.links.new(wave.outputs["Fac"], ramp_vein.inputs["Fac"])
    nt.links.new(ramp_vein.outputs["Color"], mix_col.inputs["Factor"])
    nt.links.new(ramp_base.outputs["Color"], mix_col.inputs["A"])
    nt.links.new(mix_col.outputs["Result"], bsdf.inputs["Base Color"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    set_bsdf(bsdf, "Roughness", 0.48)
    set_bsdf(bsdf, "Coat Weight", 0.10)
    mats["marble"] = m

    # 3. Recessed Deep Celestial Prussian-Blue Slate Dial (royal contrast for 18K brass + visible Cycles groove AO!)
    m = bpy.data.materials.new("Mat_Dial_Slate")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 2.6
    noise.inputs["Detail"].default_value = 9.0
    noise.inputs["Roughness"].default_value = 0.56
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.22
    ramp.color_ramp.elements[0].color = (0.052, 0.084, 0.142, 1.0)
    ramp.color_ramp.elements[1].position = 0.80
    ramp.color_ramp.elements[1].color = (0.115, 0.168, 0.255, 1.0)
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.04
    bump.inputs["Distance"].default_value = 0.005
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    set_bsdf(bsdf, "Roughness", 0.44)
    set_bsdf(bsdf, "Coat Weight", 0.14)
    mats["dial_slate"] = m

    # 4. Outer Honed Travertine Architectural Salon Floor Surround (seamless 360° warm architectural framing!)
    m = bpy.data.materials.new("Mat_Gallery_Wall")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.5
    brick.inputs["Scale"].default_value = 0.24
    brick.inputs["Mortar Size"].default_value = 0.008
    brick.inputs["Mortar Smooth"].default_value = 0.30
    brick.inputs["Brick Width"].default_value = 1.0
    brick.inputs["Row Height"].default_value = 1.0
    brick.inputs["Color1"].default_value = (0.28, 0.26, 0.23, 1.0)
    brick.inputs["Color2"].default_value = (0.25, 0.23, 0.20, 1.0)
    brick.inputs["Mortar"].default_value = (0.16, 0.15, 0.13, 1.0)
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.06
    bump.inputs["Distance"].default_value = 0.008
    nt.links.new(tc.outputs["Object"], brick.inputs["Vector"])
    nt.links.new(brick.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(brick.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    set_bsdf(bsdf, "Roughness", 0.58)
    mats["gallery_wall"] = m

    # 5. Deep Museum-Grade Brushed 18K Antique Champagne Brass (rich saturated gold, never pale butter!)
    m = bpy.data.materials.new("Mat_Satin_Brass")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 14.0
    noise.inputs["Detail"].default_value = 9.0
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.22
    ramp.color_ramp.elements[0].color = (0.38, 0.24, 0.085, 1.0)
    ramp.color_ramp.elements[1].position = 0.78
    ramp.color_ramp.elements[1].color = (0.74, 0.51, 0.19, 1.0)
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.04
    bump.inputs["Distance"].default_value = 0.004
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    set_bsdf(bsdf, "Metallic", 0.90)
    set_bsdf(bsdf, "Roughness", 0.24)
    mats["brass"] = m

    # 6. Rich 18K Rose-Gold Horological Accents (baton markers, screws, bridge inlays)
    m = bpy.data.materials.new("Mat_Rose_Gold")
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    set_bsdf(bsdf, "Base Color", (0.78, 0.49, 0.23, 1.0))
    set_bsdf(bsdf, "Metallic", 0.94)
    set_bsdf(bsdf, "Roughness", 0.16)
    mats["rose_gold"] = m

    # 7. Brushed Dark Gunmetal Titanium (horological structural chassis & recess collars)
    m = bpy.data.materials.new("Mat_Gunmetal")
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    set_bsdf(bsdf, "Base Color", (0.14, 0.17, 0.22, 1.0))
    set_bsdf(bsdf, "Metallic", 0.84)
    set_bsdf(bsdf, "Roughness", 0.30)
    mats["gunmetal"] = m

    # 8. Deep Horological Ruby Jewel Bearings & Cobalt Sapphire Cabochons
    m = bpy.data.materials.new("Mat_Ruby_Jewel")
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    set_bsdf(bsdf, "Base Color", (0.58, 0.04, 0.11, 1.0))
    set_bsdf(bsdf, "Roughness", 0.06)
    set_bsdf(bsdf, "Coat Weight", 1.0)
    mats["ruby"] = m

    m = bpy.data.materials.new("Mat_Sapphire_Stud")
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    set_bsdf(bsdf, "Base Color", (0.06, 0.22, 0.58, 1.0))
    set_bsdf(bsdf, "Roughness", 0.05)
    set_bsdf(bsdf, "Coat Weight", 1.0)
    mats["sapphire"] = m

    # 9. Hidden Architectural 3000K Warm Cove LED Strip (recessed perimeter grazing glow)
    m = bpy.data.materials.new("Mat_Cove_LED")
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    set_bsdf(bsdf, "Base Color", (1.0, 0.82, 0.56, 1.0))
    set_bsdf(bsdf, "Emission Color", (1.0, 0.72, 0.36, 1.0))
    set_bsdf(bsdf, "Emission Strength", 2.4)
    mats["cove_led"] = m

    # 10. Central Tourbillon Well Cove Accent LED (cool moonlight -> warm amber gold at climax!)
    m = bpy.data.materials.new("Mat_Core_LED")
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    set_bsdf(bsdf, "Base Color", (0.65, 0.85, 1.0, 1.0))
    set_bsdf(bsdf, "Emission Color", (0.45, 0.78, 1.0, 1.0))
    set_bsdf(bsdf, "Emission Strength", 2.2)
    mats["core_led"] = m

    # 11. Real Optical Beveled Sapphire Crystal Rim Glass (for Beauty renders; runtime uses Fresnel PhysicalMat!)
    m = bpy.data.materials.new("Mat_Crystal_Glass")
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    set_bsdf(bsdf, "Base Color", (0.86, 0.94, 1.0, 1.0))
    set_bsdf(bsdf, "Roughness", 0.03)
    set_bsdf(bsdf, "IOR", 1.76)
    set_bsdf(bsdf, "Transmission Weight", 0.94)
    mats["crystal_glass"] = m

    return mats


def set_metal_bake_proxy(mats, bake_mode: bool):
    set_metallic_bake_proxy([
        (mats["brass"], 0.90, 0.16),
        (mats["rose_gold"], 0.94, 0.18),
        (mats["gunmetal"], 0.84, 0.14),
    ], bake_mode)


# ======================== Sculptural 3D Horology Diorama Geometry ========================

def build_scene_geometry(mats):
    col_stage = make_collection("Arch_Stage")
    col_mech = make_collection("Brass_Mechanism")
    col_dyn = make_collection("Dynamic_Parts")

    # ---- GROUP A: ARCHITECTURAL HOROLOGY SALON TABLETOP + STEPPED TRAVERTINE PLINTH + PRUSSIAN SLATE DIAL ----
    table_parts = []
    # Sculpted Honey-Walnut Architectural Display Console (9 individual beveled planks + mitered perimeter rail!)
    plank_w = 2.24
    for i in range(-4, 5):
        px = i * (plank_w + 0.025)
        p = create_box(
            f"Walnut_Plank_{i}", px, 0.0, -1.48,
            plank_w, 20.4, 0.66, mats["walnut"], col_stage, bevel=0.022, segs=2
        )
        table_parts.append(p)
    # Bespoke Geneva Museum Mitered Walnut Picture-Frame Trim Borders wrapping all 4 console sides!
    frame_span = 22.0
    frame_w = 0.92
    frame_off = 10.62
    for name, fx, fy, sx, sy in [
        ("Console_Frame_N", 0.0,  frame_off, frame_span, frame_w),
        ("Console_Frame_S", 0.0, -frame_off, frame_span, frame_w),
        ("Console_Frame_E",  frame_off, 0.0, frame_w, frame_span - frame_w * 2.0),
        ("Console_Frame_W", -frame_off, 0.0, frame_w, frame_span - frame_w * 2.0),
    ]:
        table_parts.append(create_box(name, fx, fy, -1.46, sx, sy, 0.72, mats["walnut"], col_stage, bevel=0.032, segs=3))
    # Flush-inlaid satin-brass circular accent molding seated cleanly INSIDE the walnut surface!
    trim_ring = create_profile_ring(
        "Walnut_Brass_Inlay",
        [(9.24, -1.18), (9.42, -1.18), (9.42, -1.142), (9.24, -1.142)],
        96, mats["brass"], col_stage, bevel=0.005
    )
    table_parts.append(trim_ring)
    # 4 Flush Beveled Brass Corner Medallions inlaid into the console corners
    for sx in (-9.65, 9.65):
        for sy in (-9.65, 9.65):
            table_parts.append(create_cylinder(
                f"Corner_Medallion_{sx}_{sy}", sx, sy, -1.155,
                0.48, 0.44, 0.055, mats["brass"], col_stage, segs=24, bevel=0.012
            ))
    walnut_table = join_objects(table_parts, "Walnut_Bench", col_stage)

    # Stepped 16-Sided Honed Marble Plinth + Recessed 3000K Cove Light Groove!
    plinth_parts = []
    # Lower heavy architectural stone plinth step (16-gon, R=8.65 -> 8.45, Z=-1.16 .. -0.68)
    plinth_parts.append(create_cylinder(
        "Plinth_Lower", 0, 0, -0.92, 8.68, 8.46, 0.48, mats["marble"], col_stage, segs=16, bevel=0.045, bev_segs=3
    ))
    # Middle shadow-gap bronze collar between marble tiers (creates architectural floating shadow line!)
    plinth_parts.append(create_cylinder(
        "Plinth_Shadow_Collar", 0, 0, -0.64, 7.92, 7.92, 0.14, mats["gunmetal"], col_stage, segs=64, bevel=0.015
    ))
    # Upper sculpted circular honed-marble instrument deck with milled recessed LED cove lip!
    plinth_profile = [
        (6.34, -0.62), (7.88, -0.62), (7.88, -0.34), (7.52, -0.28),
        (7.24, -0.28), (7.20, -0.44), (6.94, -0.44), (6.90, -0.22),
        (6.34, -0.22)
    ]
    plinth_parts.append(create_profile_ring("Plinth_Upper_Deck", plinth_profile, 96, mats["marble"], col_stage, bevel=0.018))
    # Hidden 3000K Warm Cove LED Strip nestled inside the marble trough (R = 7.07, Z = -0.41)!
    cove_led_ring = create_profile_ring(
        "Marble_Cove_LED",
        [(6.97, -0.43), (7.17, -0.43), (7.17, -0.38), (6.97, -0.38)],
        96, mats["cove_led"], col_stage, bevel=0.0
    )
    plinth_parts.append(cove_led_ring)
    marble_plinth = join_objects(plinth_parts, "Marble_Plinth", col_stage)

    # Recessed Slate Astronomical Dial Well with Physical Milled Orbital Grooves + 24 Inlaid Brass Meridians!
    dial_parts = []
    dial_profile = [
        (0.05, -0.42), (6.38, -0.42), (6.38, -0.22),
        # Outer orbital groove (R=5.95)
        (6.14, -0.22), (6.10, -0.31), (5.80, -0.31), (5.76, -0.22),
        # Mid orbital groove (R=4.30)
        (4.48, -0.22), (4.44, -0.31), (4.16, -0.31), (4.12, -0.22),
        # Inner orbital groove (R=2.65)
        (2.82, -0.22), (2.78, -0.31), (2.52, -0.31), (2.48, -0.22),
        # Central Tourbillon well step
        (1.06, -0.22), (1.02, -0.36), (0.05, -0.36)
    ]
    dial_parts.append(create_profile_ring("Dial_Stone_Deck", dial_profile, 112, mats["dial_slate"], col_stage, bevel=0.012))

    # 24 Physical Raised Satin-Brass Meridian Ribs inlaid into the dark slate dial!
    for i in range(24):
        ang = (i / 24) * math.tau
        is_maj = (i % 2 == 0)
        r_start = 1.12
        r_end = 6.26
        r_mid = (r_start + r_end) * 0.5
        length = r_end - r_start
        rib_w = 0.042 if is_maj else 0.020
        rib = create_box(
            f"Dial_Meridian_{i}",
            math.cos(ang) * r_mid, math.sin(ang) * r_mid, -0.225,
            length, rib_w, 0.024, mats["brass"] if is_maj else mats["gunmetal"],
            col_stage, rot_z=ang, bevel=0.005, segs=2
        )
        dial_parts.append(rib)

    # 2 Subtle Eccentric Brass Ecliptic Inlay Rings sunk flush into the dial face!
    for idx, (ox, oy, er) in enumerate([(0.65, -0.45, 3.65), (-0.52, 0.38, 3.15)]):
        ecl = create_profile_ring(
            f"Dial_Ecliptic_{idx}",
            [(er - 0.018, -0.225), (er + 0.018, -0.225), (er + 0.018, -0.205), (er - 0.018, -0.205)],
            96, mats["rose_gold"], col_stage, bevel=0.004
        )
        ecl.location = (ox, oy, 0.0)
        dial_parts.append(ecl)

    # Central Tourbillon Well Hidden Accent LED Ring!
    core_led_ring = create_profile_ring(
        "Core_Well_LED",
        [(0.78, -0.35), (0.98, -0.35), (0.98, -0.31), (0.78, -0.31)],
        64, mats["core_led"], col_stage, bevel=0.0
    )
    dial_parts.append(core_led_ring)
    dial_well = join_objects(dial_parts, "Dial_Star_Well", col_stage)

    # Expansive Honed-Travertine Salon Floor Deck (R = 88m -> ZERO visible horizon edge at any 3/4 camera angle!)
    floor_parts = []
    floor_parts.append(create_cylinder(
        "Salon_Floor_Deck", 0, 0, -2.18, 88.0, 88.0, 0.74, mats["gallery_wall"], col_stage, segs=64, bevel=0.0
    ))
    # Sleek recessed gunmetal architectural shadow-plinth beneath the walnut console
    floor_parts.append(create_box(
        "Console_Shadow_Base", 0, 0, -1.80, 21.8, 21.8, 0.30, mats["gunmetal"], col_stage, bevel=0.04, segs=2
    ))
    gallery_wall = join_objects(floor_parts, "Salon_Floor", col_stage)

    # ---- GROUP B: SCULPTED BRASS MECHANISM (Outer Bezel + 4 Bridge Arches + Center Tourbillon Pedestal) ----
    bezel_parts = []
    # Monumental Multi-Step Chamfered Swiss Watch Outer Gimbal Bezel (R = 6.20 .. 6.84, Z = -0.24 .. +0.16)
    bezel_profile = [
        (6.20, -0.24), (6.84, -0.24), (6.84, -0.02),
        (6.74, 0.12), (6.52, 0.16), (6.30, 0.14), (6.20, 0.02)
    ]
    bezel_parts.append(create_profile_ring("Outer_Bezel_Body", bezel_profile, 112, mats["brass"], col_mech, bevel=0.018))

    # Inner dark-gunmetal stepped rehaut chapter ring
    rehaut_profile = [
        (6.08, -0.22), (6.24, -0.22), (6.24, 0.04), (6.15, 0.08), (6.08, 0.02)
    ]
    bezel_parts.append(create_profile_ring("Outer_Rehaut", rehaut_profile, 96, mats["gunmetal"], col_mech, bevel=0.010))

    # 60 Real 3D Machined Minute/Degree Ticks + 12 Sculpted Baton Indices + 12 Cabochon Sapphires!
    for i in range(60):
        ang = (i / 60) * math.tau
        is_hr = (i % 5 == 0)
        is_card = (i % 15 == 0)
        if is_hr:
            # Sculpted beveled gold baton index perched on the outer bezel
            baton = create_box(
                f"Bezel_Baton_{i}",
                math.cos(ang) * 6.50, math.sin(ang) * 6.50, 0.18,
                0.42 if is_card else 0.30, 0.13 if is_card else 0.095, 0.085,
                mats["rose_gold"], col_mech, rot_z=ang, bevel=0.016, segs=2
            )
            bezel_parts.append(baton)
            # Cabochon Sapphire stud set in a gold bezel ring on the plinth flank
            stud_col = create_cylinder(
                f"Stud_Collar_{i}", math.cos(ang) * 7.36, math.sin(ang) * 7.36, -0.20,
                0.18, 0.15, 0.16, mats["brass"], col_mech, segs=20, bevel=0.016
            )
            bezel_parts.append(stud_col)
            stud_gem = create_cylinder(
                f"Stud_Sapphire_{i}", math.cos(ang) * 7.36, math.sin(ang) * 7.36, -0.10,
                0.12, 0.08, 0.10, mats["sapphire"], col_mech, segs=18, bevel=0.025
            )
            bezel_parts.append(stud_gem)
        else:
            tick = create_box(
                f"Bezel_Tick_{i}",
                math.cos(ang) * 6.54, math.sin(ang) * 6.54, 0.155,
                0.16, 0.032, 0.035, mats["gunmetal"], col_mech, rot_z=ang, bevel=0.005, segs=2
            )
            bezel_parts.append(tick)

    # 4 Monumental Horological Compass Buttress Clamps (N/E/S/W bolting bezel down to marble plinth!)
    for i in range(4):
        ang = (i / 4) * math.tau
        ca, sa = math.cos(ang), math.sin(ang)
        lug = create_box(
            f"Compass_Buttress_{i}", ca * 7.12, sa * 7.12, -0.06,
            1.12, 0.56, 0.42, mats["brass"], col_mech, rot_z=ang, bevel=0.038, segs=3
        )
        bezel_parts.append(lug)
        # Dual machined watchmaker blued/gunmetal hex bolts + ruby jewel inset
        for side in (-0.16, 0.16):
            bx = ca * 7.38 - sa * side
            by = sa * 7.38 + ca * side
            bolt = create_cylinder(
                f"Buttress_Bolt_{i}_{side}", bx, by, 0.17,
                0.065, 0.065, 0.06, mats["gunmetal"], col_mech, segs=12, bevel=0.010
            )
            bezel_parts.append(bolt)
        ruby_cap = create_cylinder(
            f"Buttress_Ruby_{i}", ca * 6.90, sa * 6.90, 0.16,
            0.11, 0.09, 0.08, mats["ruby"], col_mech, segs=16, bevel=0.018
        )
        bezel_parts.append(ruby_cap)

    # 4 Sweeping Swiss Openwork Balance-Cock Bridge Arches (tucked cleanly beneath marble plane Z=-0.09..0.0!)
    for i in range(4):
        ang = (i / 4) * math.tau + math.pi * 0.25
        ca, sa = math.cos(ang), math.sin(ang)
        # Tapered radial architectural bridge beam connecting central well to outer bezel
        arm = create_box(
            f"Bridge_Arm_{i}", ca * 3.60, sa * 3.60, -0.17,
            5.05, 0.20, 0.09, mats["brass"], col_mech, rot_z=ang, bevel=0.018, segs=2
        )
        bezel_parts.append(arm)
        # Ruby jewel bearing in gold chaton at mid-bridge intersection
        for jr in (1.78, 3.48, 5.12):
            chaton = create_cylinder(
                f"Bridge_Chaton_{i}_{jr}", ca * jr, sa * jr, -0.11,
                0.16, 0.14, 0.09, mats["rose_gold"], col_mech, segs=18, bevel=0.012
            )
            bezel_parts.append(chaton)
            gem = create_cylinder(
                f"Bridge_Ruby_{i}_{jr}", ca * jr, sa * jr, -0.07,
                0.085, 0.075, 0.06, mats["ruby"], col_mech, segs=16, bevel=0.012
            )
            bezel_parts.append(gem)

    # Central Recessed Tourbillon Pedestal & Machined Escapement Crown (R = 1.05m, Z = -0.34..+0.02)
    bezel_parts.append(create_cylinder(
        "Core_Pedestal_Base", 0, 0, -0.26, 0.96, 0.86, 0.20, mats["gunmetal"], col_mech, segs=48, bevel=0.022
    ))
    bezel_parts.append(create_profile_ring(
        "Core_Crown_Rim",
        [(0.72, -0.18), (1.06, -0.18), (1.06, -0.04), (0.96, 0.04), (0.78, 0.04), (0.72, -0.06)],
        64, mats["brass"], col_mech, bevel=0.014
    ))
    # 16 tiny escapement gear teeth around central crown
    for t_idx in range(16):
        ta = (t_idx / 16) * math.tau
        tooth = create_box(
            f"Core_Tooth_{t_idx}", math.cos(ta) * 1.08, math.sin(ta) * 1.08, -0.10,
            0.12, 0.075, 0.11, mats["rose_gold"], col_mech, rot_z=ta, bevel=0.012, segs=2
        )
        bezel_parts.append(tooth)

    outer_brass_assembly = join_objects(bezel_parts, "Brass_Bezel_And_Bridges", col_mech)

    # ---- GROUP C: 3 SEPARATE ROTATING PRECISION-MACHINED BRASS GEAR RINGS (R = 2.65, 4.30, 5.95m!) ----
    rotating_rings = []
    ring_specs = [
        ("Harmonic_Ring_Inner", ASTROLABE_RINGS[0], 0.18, 24, mats["rose_gold"]),
        ("Harmonic_Ring_Mid",   ASTROLABE_RINGS[1], 0.20, 36, mats["brass"]),
        ("Harmonic_Ring_Outer", ASTROLABE_RINGS[2], 0.22, 48, mats["brass"]),
    ]
    for r_name, rad, half_w, teeth_n, r_mat in ring_specs:
        r_parts = []
        hw = half_w * 0.5
        # Sculpted flat-top chamfered horological rail track (sits cleanly inside milled dial grooves!)
        prof = [
            (rad - hw - 0.03, -0.16), (rad + hw + 0.03, -0.16),
            (rad + hw, -0.03), (rad + hw * 0.72, 0.01),
            (rad - hw * 0.72, 0.01), (rad - hw, -0.03)
        ]
        r_parts.append(create_profile_ring(f"{r_name}_Body", prof, 96, r_mat, col_mech, bevel=0.010))
        # Real interior machined watchmaker gear teeth along inner circumference!
        for k in range(teeth_n):
            ang = (k / teeth_n) * math.tau
            tr = rad - hw - 0.055
            tooth = create_box(
                f"{r_name}_T_{k}", math.cos(ang) * tr, math.sin(ang) * tr, -0.10,
                0.11, 0.075, 0.07, mats["gunmetal"] if k % 2 else r_mat,
                col_mech, rot_z=ang, bevel=0.010, segs=2
            )
            r_parts.append(tooth)
        # Tiny watchmaker cardinal index pins along top edge
        for p in range(0, teeth_n, max(1, teeth_n // 12)):
            ang = (p / teeth_n) * math.tau
            pin = create_cylinder(
                f"{r_name}_Pin_{p}", math.cos(ang) * rad, math.sin(ang) * rad, 0.025,
                0.048, 0.036, 0.04, mats["rose_gold"], col_mech, segs=12, bevel=0.008
            )
            r_parts.append(pin)
        rotating_rings.append(join_objects(r_parts, r_name, col_mech))

    # ---- GROUP D: SCULPTED REUSABLE HOROLOGICAL JEWEL-CHATON STAR-NODE TEMPLATE (At origin, cloned in Three.js!) ----
    node_parts = []
    node_parts.append(create_cylinder("Node_Foot", 0, 0, -0.02, 0.34, 0.30, 0.14, mats["gunmetal"], col_mech, segs=24, bevel=0.016))
    node_parts.append(create_profile_ring(
        "Node_Collar",
        [(0.20, 0.02), (0.31, 0.02), (0.31, 0.14), (0.24, 0.18), (0.20, 0.14)],
        28, mats["rose_gold"], col_mech, bevel=0.010
    ))
    for p in range(4):
        pa = (p / 4) * math.tau + math.pi * 0.25
        prong = create_box(
            f"Node_Prong_{p}", math.cos(pa) * 0.23, math.sin(pa) * 0.23, 0.22,
            0.065, 0.065, 0.16, mats["brass"], col_mech, rot_z=pa, bevel=0.012, segs=2
        )
        node_parts.append(prong)
    star_node_template = join_objects(node_parts, "Star_Node_Chaton", col_mech)
    # Move template temporarily under the table during baking so it gets clean indirect bounce without blocking dial!
    star_node_template.location = (0.0, 0.0, 0.0)

    # ---- GROUP E: DYNAMIC OPTICAL SAPPHIRE CRYSTAL RIM RING (Beauty render refraction + Three.js Fresnel!) ----
    glass_ring = create_profile_ring(
        "Sapphire_Crystal_Rim",
        [(5.95, 0.22), (6.72, 0.16), (6.72, 0.28), (6.02, 0.34)],
        96, mats["crystal_glass"], col_dyn, bevel=0.015
    )

    # Demo Hero Star-Marble ONLY for Cycles Beauty Render verification (hidden during baking & export!)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=32, radius=0.32)
    m_ball = bpy.data.meshes.new("Beauty_Demo_Marble")
    bm.to_mesh(m_ball)
    bm.free()
    demo_ball = bpy.data.objects.new("Beauty_Demo_Marble", m_ball)
    link_obj(demo_ball, col_dyn)
    demo_ball.location = (-2.15, -3.72, 0.36)
    demo_ball.data.materials.append(mats["sapphire"])
    smooth_shade(demo_ball)

    stage_objs = [walnut_table, marble_plinth, dial_well]
    floor_objs = [gallery_wall]
    mech_objs = [outer_brass_assembly, *rotating_rings, star_node_template]
    return stage_objs, floor_objs, mech_objs, [glass_ring, demo_ball]


# ======================== Cycles Metal GPU Engine & Dual-Mood Lighting ========================

def create_lighting_rig():
    col_l = make_collection("Lighting")

    # 1. Sculptural 45° Studio Softbox Key Area Light (warm champagne ivory -> carves deep bevel contrast!)
    key_d = bpy.data.lights.new("Key_Softbox", type='AREA')
    key_d.shape = 'RECTANGLE'
    key_d.size = 7.5
    key_d.size_y = 4.2
    key_d.energy = 2600.0
    key_d.color = (1.0, 0.93, 0.82)
    key_o = bpy.data.objects.new("Key_Softbox", key_d)
    link_obj(key_o, col_l)
    key_o.location = (-9.5, -8.5, 11.5)
    key_o.rotation_euler = (Vector((0, 0, 0)) - key_o.location).to_track_quat('-Z', 'Y').to_euler()

    # 2. Cool Sapphire Architectural Rim Light Blade (defines opposite brass & marble chamfers!)
    rim_d = bpy.data.lights.new("Rim_Sapphire", type='AREA')
    rim_d.shape = 'RECTANGLE'
    rim_d.size = 9.0
    rim_d.size_y = 3.2
    rim_d.energy = 1150.0
    rim_d.color = (0.64, 0.82, 1.0)
    rim_o = bpy.data.objects.new("Rim_Sapphire", rim_d)
    link_obj(rim_o, col_l)
    rim_o.location = (10.8, 9.2, 7.8)
    rim_o.rotation_euler = (Vector((0, 0, -0.3)) - rim_o.location).to_track_quat('-Z', 'Y').to_euler()

    # 3. Subtle Overhead Horology Bench Fill Strip (keeps walnut grain legible without flattening shadows!)
    fill_d = bpy.data.lights.new("Fill_Top", type='AREA')
    fill_d.shape = 'DISK'
    fill_d.size = 11.0
    fill_d.energy = 520.0
    fill_d.color = (0.94, 0.90, 0.84)
    fill_o = bpy.data.objects.new("Fill_Top", fill_d)
    link_obj(fill_o, col_l)
    fill_o.location = (1.2, -1.5, 15.5)

    # 4. Warm Gallery Wall Grazing Uplight (gently reveals dark fluted travertine behind the walnut bench!)
    wall_d = bpy.data.lights.new("Wall_Grazer", type='AREA')
    wall_d.shape = 'RECTANGLE'
    wall_d.size = 14.0
    wall_d.size_y = 2.2
    wall_d.energy = 900.0
    wall_d.color = (1.0, 0.82, 0.60)
    wall_o = bpy.data.objects.new("Wall_Grazer", wall_d)
    link_obj(wall_o, col_l)
    wall_o.location = (0.0, 12.2, 1.8)
    wall_o.rotation_euler = (Vector((0, 17.5, 5.2)) - wall_o.location).to_track_quat('-Z', 'Y').to_euler()

    # 5. Central Tourbillon Well Point Light (cool moonlight in Verse -> warm 3000K golden blaze in Climax!)
    core_d = bpy.data.lights.new("Core_Well_Light", type='POINT')
    core_d.energy = 140.0
    core_d.shadow_soft_size = 0.55
    core_d.color = (0.42, 0.78, 1.0)
    core_o = bpy.data.objects.new("Core_Well_Light", core_d)
    link_obj(core_o, col_l)
    core_o.location = (0.0, 0.0, 0.25)

    # 6. Four Warm 3000K Perimeter Cove Wash Lights (quiet in Verse -> ignite marble & walnut in Climax!)
    cove_lights = []
    for i in range(4):
        ang = (i / 4) * math.tau + math.pi * 0.25
        cd = bpy.data.lights.new(f"Cove_Wash_{i}", type='POINT')
        cd.energy = 60.0
        cd.shadow_soft_size = 1.2
        cd.color = (1.0, 0.68, 0.30)
        co = bpy.data.objects.new(f"Cove_Wash_{i}", cd)
        link_obj(co, col_l)
        co.location = (math.cos(ang) * 7.15, math.sin(ang) * 7.15, -0.05)
        cove_lights.append(cd)

    world = bpy.data.worlds.new("Observatory_World")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.08, 0.11, 0.16, 1.0)
    bg.inputs["Strength"].default_value = 0.10

    return {
        "key": key_d, "rim": rim_d, "fill": fill_d, "wall": wall_d,
        "core": core_d, "coves": cove_lights, "world_bg": bg,
    }


def apply_mood(mood: str, lights, mats):
    cove_bsdf = mats["cove_led"].node_tree.nodes["Principled BSDF"]
    core_bsdf = mats["core_led"].node_tree.nodes["Principled BSDF"]
    if mood == "verse":
        # Boutique Morning/Daylight Watch Salon: sculptural grazing side sun + calm recessed shadows
        lights["key"].size = 6.2
        lights["key"].size_y = 4.0
        lights["key"].energy = 5200.0
        lights["key"].color = (1.0, 0.94, 0.85)
        lights["rim"].energy = 1850.0
        lights["rim"].color = (0.76, 0.89, 1.0)
        lights["fill"].energy = 950.0
        lights["wall"].energy = 0.0
        lights["core"].energy = 260.0
        lights["core"].color = (0.45, 0.80, 1.0)
        for cl in lights["coves"]:
            cl.energy = 85.0
        set_bsdf(cove_bsdf, "Emission Color", (1.0, 0.76, 0.42, 1.0))
        set_bsdf(cove_bsdf, "Emission Strength", 2.8)
        set_bsdf(core_bsdf, "Emission Color", (0.38, 0.74, 1.0, 1.0))
        set_bsdf(core_bsdf, "Emission Strength", 2.0)
        lights["world_bg"].inputs["Color"].default_value = (0.36, 0.40, 0.46, 1.0)
        lights["world_bg"].inputs["Strength"].default_value = 0.20
        bpy.context.scene.view_settings.exposure = 0.20
    else:  # "climax" — Night Horology Salon & 3000K Golden Cove Full Illumination (dramatic nocturnal contrast)
        lights["key"].size = 8.0
        lights["key"].size_y = 5.0
        lights["key"].energy = 1100.0
        lights["key"].color = (0.52, 0.70, 1.0)  # quiet moonlight key
        lights["rim"].energy = 1200.0
        lights["rim"].color = (0.46, 0.74, 1.0)
        lights["fill"].energy = 260.0
        lights["wall"].energy = 0.0
        lights["core"].energy = 820.0
        lights["core"].color = (1.0, 0.66, 0.24)
        for cl in lights["coves"]:
            cl.energy = 1050.0
            cl.color = (1.0, 0.65, 0.22)
        set_bsdf(cove_bsdf, "Emission Color", (1.0, 0.68, 0.26, 1.0))
        set_bsdf(cove_bsdf, "Emission Strength", 11.5)
        set_bsdf(core_bsdf, "Emission Color", (1.0, 0.72, 0.28, 1.0))
        set_bsdf(core_bsdf, "Emission Strength", 5.8)
        lights["world_bg"].inputs["Color"].default_value = (0.07, 0.10, 0.17, 1.0)
        lights["world_bg"].inputs["Strength"].default_value = 0.15
        bpy.context.scene.view_settings.exposure = 0.24


def setup_beauty_camera():
    """9:16 Portrait Luxury Watchmaking 3/4 Oblique Macro Camera (38mm lens, ~43° elevation, zero horizon clip!)."""
    return create_lookat_camera(
        "Beauty_Cam",
        location=(-8.2, -20.6, 20.4),
        target=(0.0, 0.0, -0.35),
        lens_mm=38.0,
    )


def main():
    root = Path(__file__).resolve().parent.parent
    out_dir = root / "assets" / "baked" / "astrolabe_v9"
    preview_dir = root / ".cache" / "cycles_astrolabe_v9"
    out_dir.mkdir(parents=True, exist_ok=True)
    preview_dir.mkdir(parents=True, exist_ok=True)

    print("[1/6] Initializing Blender 5.0 scene & Horology PBR material library...")
    clear_scene()
    mats = build_materials()

    print("[2/6] Building sculpted beveled Walnut/Marble Observatory & Patek-grade Brass Astrolabe...")
    stage_objs, floor_objs, mech_objs, dyn_objs = build_scene_geometry(mats)
    glass_obj, demo_ball = dyn_objs
    star_node_tpl = mech_objs[-1]

    print("[3/6] Setting up Cycles GPU & Dual-Mood Horology Lighting...")
    setup_cycles_gpu(samples=96)
    lights = create_lighting_rig()
    setup_beauty_camera()

    # Position the sample Star_Node_Chaton visibly on the mid ring for the Beauty renders
    star_node_tpl.location = (2.15, -3.72, 0.0)
    demo_ball.hide_render = False
    glass_obj.hide_render = False
    set_metal_bake_proxy(mats, bake_mode=False)

    print("[4/6] Rendering Cycles 9:16 Beauty Previews (Verse Daylight vs Climax Golden Cove)...")
    apply_mood("verse", lights, mats)
    render_beauty_still(preview_dir / "cycles_beauty_verse.jpg", res_x=720, res_y=1280)

    apply_mood("climax", lights, mats)
    render_beauty_still(preview_dir / "cycles_beauty_climax.jpg", res_x=720, res_y=1280)

    if "--beauty-only" in sys.argv:
        print(f"\n[BEAUTY-ONLY DONE!] Previews -> {preview_dir}")
        return

    # Restore Star_Node_Chaton to clean side spot (so it doesn't cast a stray shadow onto center dial during bake!)
    star_node_tpl.location = (0.0, 0.0, 0.0)
    star_node_tpl.hide_render = True
    demo_ball.hide_render = True
    glass_obj.hide_render = True

    print("[5/6] Unwrapping dedicated UV atlases & baking Cycles 32-bit HDR Dual-Mood Lightmaps...")
    # Dedicated UV groups: Hero Stage (2K) + Brass Mechanism (2K) + Salon Floor (1K) -> maximum texel sharpness!
    star_node_tpl.hide_render = False
    unwrap_group_shared_uv(stage_objs, margin=0.008)
    unwrap_group_shared_uv(floor_objs, margin=0.008)
    unwrap_group_shared_uv(mech_objs, margin=0.008)

    # 48 samples + OpenImageDenoise on M5 Pro Metal GPU = spotless 2K HDR bake in ~3 min!
    bpy.context.scene.cycles.samples = 48
    set_metal_bake_proxy(mats, bake_mode=True)

    apply_mood("verse", lights, mats)
    star_node_tpl.hide_render = True
    bake_group_atlas(stage_objs, out_dir / "atlas_stage_verse.jpg", size=2048, exposure=0.96)
    bake_group_atlas(floor_objs, out_dir / "atlas_floor_verse.jpg", size=1024, exposure=0.98)
    # Place Star_Node_Chaton safely off-ring at (0, -8.3, 0.4) during mech bake so it NEVER casts a shadow spot onto Harmonic_Ring_Mid!
    star_node_tpl.hide_render = False
    star_node_tpl.location = (0.0, -8.30, 0.40)
    bake_group_atlas(mech_objs, out_dir / "atlas_mech_verse.jpg", size=2048, exposure=0.86)

    apply_mood("climax", lights, mats)
    star_node_tpl.hide_render = True
    bake_group_atlas(stage_objs, out_dir / "atlas_stage_climax.jpg", size=2048, exposure=1.18)
    bake_group_atlas(floor_objs, out_dir / "atlas_floor_climax.jpg", size=1024, exposure=1.18)
    star_node_tpl.hide_render = False
    star_node_tpl.location = (0.0, -8.30, 0.40)
    bake_group_atlas(mech_objs, out_dir / "atlas_mech_climax.jpg", size=2048, exposure=0.96)

    # Reset star_node_tpl cleanly back to origin (0,0,0) before exporting GLB so Three.js clones sit cleanly at (wx, 0, wz)!
    star_node_tpl.location = (0.0, 0.0, 0.0)
    set_metal_bake_proxy(mats, bake_mode=False)

    print("[6/6] Exporting Draco-compressed Cycles-baked GLB...")
    export_draco_glb(
        {
            "Atlas_Stage": stage_objs,
            "Atlas_Floor": floor_objs,
            "Atlas_Mech": mech_objs,
            "Mat_Crystal_Runtime": [glass_obj],
        },
        out_dir / "astrolabe_v9_draco.glb",
    )
    print(f"\n[ALL DONE!] Assets -> {out_dir}")


if __name__ == "__main__":
    main()
