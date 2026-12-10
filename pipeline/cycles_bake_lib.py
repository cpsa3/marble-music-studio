#!/usr/bin/env python3
"""
V9.0 Reusable Blender Cycles Sculpting & Dual-Mood HDR Baking Library
(`pipeline/cycles_bake_lib.py`).

Shared engineering foundation distilled from the V9.0 Astrolabe dual-state Cycles baking workflow:
  - Millimeter-beveled procedural mesh primitives (zero raw sharp-edged code blocks)
  - Cross-platform GPU Cycles configuration (`OPTIX -> CUDA -> HIP -> METAL -> ONEAPI -> CPU`, AgX Punchy + OpenImageDenoise)
  - Generic metallic bake-proxy switcher (solves pitch-black metallic baking under `use_pass_glossy=False`)
  - Shared-group UV packing & 32-bit Float HDR `distance_transform_edt` zero-seam ACES Filmic baking
  - Draco-compressed `.glb` exporter with per-group runtime atlas material assignment
  - Rapid 9:16 / 16:9 Cycles Beauty preview renderer (`--beauty-only` 10-second visual sign-off)

Usage in any new style baker (S4 / S5 / S6 / S7 / ...):
    from cycles_bake_lib import (
        clear_scene, set_bsdf, make_collection, link_obj, smooth_shade, add_bevel,
        create_box, create_cylinder, create_profile_ring, join_objects,
        setup_cycles_gpu, create_lookat_camera, render_beauty_still,
        set_metallic_bake_proxy, unwrap_group_shared_uv, bake_group_atlas, export_draco_glb,
    )
"""

from __future__ import annotations

import math
import os
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Sequence, Tuple

try:
    import bpy
    import bmesh
    from mathutils import Vector
except ImportError:  # Allows importing backend-selection helpers outside Blender
    bpy = None  # type: ignore
    bmesh = None  # type: ignore
    Vector = None  # type: ignore

try:
    import numpy as np
    from PIL import Image
    from scipy.ndimage import distance_transform_edt
except ImportError:
    np = None  # type: ignore
    Image = None  # type: ignore
    distance_transform_edt = None  # type: ignore


# ======================== Scene & Collection Utilities ========================

def clear_scene():
    """Reset Blender to a spotless empty scene."""
    bpy.ops.wm.read_factory_settings(use_empty=True)


def set_bsdf(bsdf, name: str, value):
    """Safely assign a Principled BSDF socket across Blender 4.x / 5.x naming."""
    if name in bsdf.inputs:
        bsdf.inputs[name].default_value = value


def make_collection(name: str, parent=None):
    col = bpy.data.collections.new(name)
    if parent is None:
        bpy.context.scene.collection.children.link(col)
    else:
        parent.children.link(col)
    return col


def link_obj(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


def smooth_shade(obj):
    if obj.type != 'MESH':
        return
    for p in obj.data.polygons:
        p.use_smooth = True


def add_bevel(obj, width: float = 0.025, segments: int = 3, angle_deg: float = 32.0):
    """Apply real millimeter chamfer edges so grazing softbox lights carve physical highlights."""
    mod = obj.modifiers.new("Bevel", 'BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE'
    mod.angle_limit = math.radians(angle_deg)
    return mod


# ======================== Beveled Architectural Primitives ========================

def create_box(
    name: str,
    cx: float, cy: float, cz: float,
    sx: float, sy: float, sz: float,
    mat, col,
    rot_z: float = 0.0,
    bevel: float = 0.025,
    segs: int = 3,
):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)
    obj.location = (cx, cy, cz)
    obj.rotation_euler = (0.0, 0.0, rot_z)
    if mat:
        obj.data.materials.append(mat)
    if bevel > 0:
        add_bevel(obj, width=bevel, segments=segs)
    smooth_shade(obj)
    return obj


def create_cylinder(
    name: str,
    cx: float, cy: float, cz: float,
    r1: float, r2: float, depth: float,
    mat, col,
    segs: int = 64,
    bevel: float = 0.022,
    bev_segs: int = 3,
):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs,
        radius1=r1, radius2=r2, depth=depth,
    )
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)
    obj.location = (cx, cy, cz)
    if mat:
        obj.data.materials.append(mat)
    if bevel > 0:
        add_bevel(obj, width=bevel, segments=bev_segs)
    smooth_shade(obj)
    return obj


def create_profile_ring(
    name: str,
    profile_rz: Sequence[Tuple[float, float]],
    segments: int,
    mat, col,
    z_offset: float = 0.0,
    bevel: float = 0.014,
):
    """Revolve a closed 2D `(radius, z)` molding profile 360° around the Z axis."""
    bm = bmesh.new()
    ring_loops = []
    n_p = len(profile_rz)
    for s in range(segments):
        ang = (s / segments) * math.tau
        ca, sa = math.cos(ang), math.sin(ang)
        loop = []
        for r, z in profile_rz:
            v = bm.verts.new((r * ca, r * sa, z + z_offset))
            loop.append(v)
        ring_loops.append(loop)
    bm.verts.ensure_lookup_table()
    for s in range(segments):
        l0 = ring_loops[s]
        l1 = ring_loops[(s + 1) % segments]
        for k in range(n_p):
            k1 = (k + 1) % n_p
            bm.faces.new((l0[k], l1[k], l1[k1], l0[k1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)
    if mat:
        obj.data.materials.append(mat)
    if bevel > 0:
        add_bevel(obj, width=bevel, segments=2, angle_deg=35.0)
    smooth_shade(obj)
    return obj


def join_objects(objs: Sequence, new_name: str, col):
    """Apply all bevel/subsurf modifiers and merge into a single named runtime mesh node."""
    mesh_objs = []
    for o in objs:
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.convert(target='MESH')
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        mesh_objs.append(bpy.context.active_object)

    bpy.ops.object.select_all(action='DESELECT')
    for o in mesh_objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = mesh_objs[0]
    if len(mesh_objs) > 1:
        bpy.ops.object.join()
    res = bpy.context.active_object
    res.name = new_name
    res.data.name = new_name
    link_obj(res, col)
    return res


# ======================== Cross-Platform Cycles GPU & Beauty Preview ========================

ROOT_DIR = Path(__file__).resolve().parent.parent
CYCLES_BACKEND_PRIORITY: Tuple[str, ...] = ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI")


def load_local_env(root: Path = ROOT_DIR) -> Dict[str, str]:
    env_path = root / ".env.local"
    out: Dict[str, str] = {}
    if not env_path.is_file():
        return out
    for raw in env_path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k, v = k.strip(), v.strip()
        if len(v) >= 2 and ((v[0] == '"' and v[-1] == '"') or (v[0] == "'" and v[-1] == "'")):
            v = v[1:-1]
        if k:
            out[k] = v
    return out


def resolve_cycles_backend_order(
    preferred_backend: Optional[str] = None,
    root: Path = ROOT_DIR,
) -> List[str]:
    """
    Return ordered Cycles GPU compute backends to probe before falling back to CPU.

    Priority: explicit `preferred_backend` -> `CYCLES_BACKEND` env var -> `.env.local` -> `AUTO`.
      - `AUTO` / unset -> `['OPTIX', 'CUDA', 'HIP', 'METAL', 'ONEAPI']`
      - `CPU` / `NONE` -> `[]` (force CPU)
      - Explicit backend (`OPTIX`, `CUDA`, `HIP`, `METAL`, `ONEAPI`) -> `[backend]`
    """
    if preferred_backend is not None:
        raw = preferred_backend
    elif "CYCLES_BACKEND" in os.environ:
        raw = os.environ["CYCLES_BACKEND"]
    else:
        raw = load_local_env(root).get("CYCLES_BACKEND", "AUTO")
    raw = raw.strip().upper()
    if raw in ("", "AUTO"):
        return list(CYCLES_BACKEND_PRIORITY)
    if raw in ("CPU", "NONE"):
        return []
    if raw in CYCLES_BACKEND_PRIORITY:
        return [raw]
    raise ValueError(
        f"Unsupported CYCLES_BACKEND='{raw}'. Expected one of AUTO, CPU, {', '.join(CYCLES_BACKEND_PRIORITY)}."
    )


def setup_cycles_gpu(
    samples: int = 96,
    max_bounces: int = 8,
    diffuse_bounces: int = 4,
    glossy_bounces: int = 4,
    transmission_bounces: int = 6,
    adaptive_threshold: float = 0.015,
    exposure: float = 0.0,
    preferred_backend: Optional[str] = None,
) -> str:
    """Configure Blender Cycles across NVIDIA OptiX/CUDA, AMD HIP, Apple Metal, Intel oneAPI, or CPU."""
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = adaptive_threshold
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = max_bounces
    scene.cycles.diffuse_bounces = diffuse_bounces
    scene.cycles.glossy_bounces = glossy_bounces
    scene.cycles.transmission_bounces = transmission_bounces

    device_used = 'CPU'
    backend_order = resolve_cycles_backend_order(preferred_backend)
    if backend_order:
        try:
            prefs = bpy.context.preferences.addons['cycles'].preferences
            for backend in backend_order:
                try:
                    prefs.compute_device_type = backend
                    prefs.get_devices()
                except Exception:
                    continue
                gpu_ok = False
                for d in prefs.devices:
                    if d.type == backend:
                        d.use = True
                        gpu_ok = True
                    else:
                        d.use = False
                if gpu_ok:
                    scene.cycles.device = 'GPU'
                    device_used = f'{backend} GPU'
                    break
        except Exception as e:
            print(f"  [Info] Cycles GPU auto-detection fallback to CPU: {e}")

    if device_used == 'CPU':
        try:
            prefs = bpy.context.preferences.addons['cycles'].preferences
            prefs.compute_device_type = 'NONE'
        except Exception:
            pass
        scene.cycles.device = 'CPU'

    try:
        scene.view_settings.view_transform = 'AgX'
        scene.view_settings.look = 'AgX - Punchy'
    except Exception:
        scene.view_settings.view_transform = 'Filmic'
    scene.view_settings.exposure = exposure
    print(f"  [Cycles] Device={device_used} | Samples={samples} | Color={scene.view_settings.view_transform}")
    return device_used


# Backwards-compatible alias for earlier scripts
setup_cycles_metal_gpu = setup_cycles_gpu


def create_lookat_camera(
    name: str,
    location: Tuple[float, float, float],
    target: Tuple[float, float, float] = (0.0, 0.0, 0.0),
    lens_mm: float = 38.0,
    sensor_width: float = 36.0,
):
    cam_d = bpy.data.cameras.new(name)
    cam_d.lens = lens_mm
    cam_d.sensor_width = sensor_width
    cam_o = bpy.data.objects.new(name, cam_d)
    bpy.context.scene.collection.objects.link(cam_o)
    cam_o.location = location
    cam_o.rotation_euler = (Vector(target) - cam_o.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = cam_o
    return cam_o


def render_beauty_still(
    out_path: Path,
    res_x: int = 720,
    res_y: int = 1280,
    quality: int = 94,
):
    """Render a rapid Cycles Beauty still for pre-bake human aesthetic inspection."""
    scene = bpy.context.scene
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.image_settings.file_format = 'JPEG'
    scene.render.image_settings.quality = quality
    scene.render.filepath = str(out_path)
    bpy.ops.render.render(write_still=True)


# ======================== Metallic Proxy, Shared UV & Zero-Seam HDR Bake ========================

def set_metallic_bake_proxy(
    metal_specs: Sequence[Tuple[object, float, float]],
    bake_mode: bool,
):
    """
    Switch pure metallic PBR materials to satin bake proxies during Cycles Diffuse+Indirect baking.

    Why: With `use_pass_glossy=False`, pure metals (`Metallic >= 0.85`) have near-zero diffuse albedo
    and bake black! Dropping Metallic to `proxy_metallic` (`0.14..0.18`) during baking preserves
    multi-bounce golden/titanium GI + contact AO, while Three.js (`cyclesBakedKit.js`) reconstructs
    view-dependent anisotropic metallic specular + Fresnel at 60fps.

    Args:
        metal_specs: iterable of `(material, beauty_metallic, bake_proxy_metallic)` tuples.
        bake_mode: True before `bake_group_atlas`, False for Beauty renders and GLB export.
    """
    for mat, beauty_m, proxy_m in metal_specs:
        if mat and mat.use_nodes and "Principled BSDF" in mat.node_tree.nodes:
            set_bsdf(mat.node_tree.nodes["Principled BSDF"], "Metallic", proxy_m if bake_mode else beauty_m)


def unwrap_group_shared_uv(objs: Sequence, margin: float = 0.008, angle_deg: float = 66.0):
    """Pack a logical UV group into a single dedicated `[0..1]` UV atlas (keep huge floors separate!)."""
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    for o in objs:
        if not o.data.uv_layers:
            o.data.uv_layers.new(name="UVMap")
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(
        angle_limit=math.radians(angle_deg),
        island_margin=margin,
        area_weight=0.0,
        correct_aspect=True,
        scale_to_bounds=True,
    )
    bpy.ops.object.mode_set(mode='OBJECT')


def aces_filmic_srgb(linear_rgb: np.ndarray, exposure: float = 1.0) -> np.ndarray:
    """Krzysztof Narkowicz ACES Filmic tone mapping + sRGB OETF -> crisp uint8 [0..255]."""
    x = np.maximum(linear_rgb * exposure, 0.0)
    mapped = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)
    mapped = np.clip(mapped, 0.0, 1.0)
    srgb = np.where(mapped <= 0.0031308, mapped * 12.92, 1.055 * np.power(mapped, 1.0 / 2.4) - 0.055)
    return np.clip(srgb * 255.0 + 0.5, 0, 255).astype(np.uint8)


def bake_group_atlas(
    objs: Sequence,
    out_path: Path,
    size: int = 2048,
    exposure: float = 1.0,
    webp_quality: int = 88,
    jpg_quality: int = 94,
) -> Path:
    """
    Bake Cycles 32-bit Float HDR Diffuse + Indirect + Emit atlas for `objs`,
    dilate invalid border texels across the full image with `distance_transform_edt` (ZERO UV seams!),
    apply ACES Filmic tone mapping, and save both `.jpg` (inspection) and `.webp` (runtime).
    """
    img_name = out_path.stem
    if img_name in bpy.data.images:
        bpy.data.images.remove(bpy.data.images[img_name])
    img = bpy.data.images.new(img_name, width=size, height=size, alpha=True, float_buffer=True)
    img.generated_color = (0.0, 0.0, 0.0, 0.0)

    temp_nodes = []
    seen_mats = set()
    for o in objs:
        for slot in o.material_slots:
            mat = slot.material
            if mat and mat.use_nodes and mat.name not in seen_mats:
                seen_mats.add(mat.name)
                nt = mat.node_tree
                node = nt.nodes.new("ShaderNodeTexImage")
                node.image = img
                node.select = True
                nt.nodes.active = node
                temp_nodes.append((nt, node))

    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

    bake = bpy.context.scene.render.bake
    bake.use_pass_direct = True
    bake.use_pass_indirect = True
    bake.use_pass_diffuse = True
    bake.use_pass_glossy = False
    bake.use_pass_emit = True
    bake.margin = 16
    if hasattr(bake, "margin_type"):
        bake.margin_type = 'EXTEND'
    bake.use_clear = True

    print(f"  [Bake HDR] Cycles 32-bit HDR baking {out_path.name} ({size}x{size}, exp={exposure})...")
    bpy.ops.object.bake(type='COMBINED')

    px = np.array(img.pixels[:], dtype=np.float32).reshape((size, size, 4))
    px = np.flipud(px)
    rgb = px[:, :, :3]
    alpha = px[:, :, 3]

    valid = alpha >= 0.98
    if valid.any() and not valid.all():
        _, indices = distance_transform_edt(~valid, return_indices=True)
        rgb = rgb[indices[0], indices[1]]

    srgb_u8 = aces_filmic_srgb(rgb, exposure=exposure)
    pil_img = Image.fromarray(srgb_u8, mode="RGB")
    pil_img.save(out_path, format="JPEG", quality=jpg_quality, subsampling=0)
    webp_path = out_path.with_suffix(".webp")
    pil_img.save(webp_path, format="WEBP", quality=webp_quality, method=6)
    print(
        f"    -> Saved zero-seam ACES atlas: {webp_path.name} "
        f"({round(webp_path.stat().st_size / 1024, 1)} KB) | mean RGB={srgb_u8.mean(axis=(0, 1)).round(1)}"
    )

    for nt, node in temp_nodes:
        nt.nodes.remove(node)

    return webp_path


def export_draco_glb(
    group_material_map: Dict[str, Sequence],
    out_glb: Path,
    compression_level: int = 6,
) -> Path:
    """
    Assign lightweight named placeholder materials per atlas group and export Draco-compressed `.glb`.

    Args:
        group_material_map: e.g. `{"Atlas_Stage": stage_objs, "Atlas_Mech": mech_objs, "Mat_Glass": [glass]}`
        out_glb: output `.glb` path.
    """
    all_export: List = []
    for mat_name, objs in group_material_map.items():
        mat = bpy.data.materials.new(mat_name)
        mat.use_nodes = True
        for o in objs:
            o.data.materials.clear()
            o.data.materials.append(mat)
            o.hide_render = False
            o.hide_viewport = False
            all_export.append(o)

    bpy.ops.object.select_all(action='DESELECT')
    for o in all_export:
        o.select_set(True)

    bpy.ops.export_scene.gltf(
        filepath=str(out_glb),
        export_format='GLB',
        use_selection=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
        export_apply=True,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=compression_level,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
    )
    total_faces = sum(len(o.data.polygons) for o in all_export if o.type == 'MESH')
    print(
        f"  [Export] Draco GLB saved: {out_glb.name} "
        f"({round(out_glb.stat().st_size / 1024, 1)} KB | {total_faces:,} sculpted faces)"
    )
    return out_glb
