"""
Ashfall Blender 5.2 Cycles OPTIX Studio Photography Pipeline.
Reads exact exported in-game Three.js meshes (.tmp-blender-studio/meshes/*.json),
rebuilds geometry + custom area-weighted normals + UVs + vertex colors + real
src/assets/*.webp PBR textures in Blender Cycles, photographs every item from a
curated close-up studio angle, and packs transparent RGBA WebP atlases + contact sheet.
"""

import json
import math
import os
import sys
import time
import bpy
from mathutils import Euler, Matrix, Vector

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
MESH_DIR = os.path.join(REPO_ROOT, '.tmp-blender-studio', 'meshes')
RENDER_DIR = os.path.join(REPO_ROOT, '.tmp-blender-studio', 'renders')
ASSETS_DIR = os.path.join(REPO_ROOT, 'src', 'assets')
os.makedirs(RENDER_DIR, exist_ok=True)

# Curated hero studio poses (rx, ry, rz in degrees in Blender Z-up space, plus framing fill & optional focus crop)
# Reminder: Three.js (+X right, +Y up, +Z toward viewer) became Blender (+X right, -Y front, +Z up).
# Camera sits on -Y looking toward +Y (at origin), slightly elevated.
ITEM_SHOTS = {
    # --- equipment.webp (2x2) ---
    'badge': {
        'rot': (10, -8, 18),         # Slight heroic 3/4 turn to catch forged Maltese bevels & rivets
        'cam_elev': 12,
        'fill': 0.86,
        'warm_rim': 1.0,
        'exposure': -0.14,
    },
    'flask': {
        'rot': (0, -8, -22),         # Slight 3/4 angle showing dark bronze wire cage + brass crown + luminous crimson blood-tincture
        'cam_elev': 14,
        'fill': 0.87,
        'backlight': (1.0, 0.16, 0.10, 9.5),
        'exposure': 0.04,
    },
    'lantern': {
        'rot': (4, 6, 26),           # Two gothic lancet faces visible, subtle hanging cant, translucent blue ghost-flame inside
        'cam_elev': 11,
        'fill': 0.88,
        'inner_light': ((0.0, 0.0, -0.02), (0.30, 0.78, 1.0), 8.5),
        'exposure': -0.08,
    },
    'axe': {
        # Halligan axe: blade pitched slightly toward 56mm lens (+rx -> -Y camera) on a clean 45 deg diagonal so the blazing blade & steel pick loom bold & lethal!
        'rot': (20, 42, -16),
        'cam_elev': 10,
        'lens': 56.0,
        'fill': 0.90,
        'warm_rim': 1.35,
        'key_mult': 1.15,
        'exposure': 0.08,
    },

    # --- relics.webp (2x2) ---
    'clue0': {
        'rot': (28, -14, 24),        # Elevated 3/4 angle showing cleaved weathered brass halves, inner screw threads & 6 lugs
        'cam_elev': 16,
        'fill': 0.86,
        'warm_rim': 0.95,
        'exposure': -0.16,
    },
    'clue1': {
        'rot': (6, -8, -14),         # Face-on slight 3/4 showing broken scarlet/gold cathedral glass fan & bronze cames
        'cam_elev': 8,
        'fill': 0.87,
        'backlight': (1.0, 0.48, 0.22, 12.0),
        'exposure': -0.18,
    },
    'clue2': {
        'rot': (20, 14, -26),        # Tabletop tilted charred copper coil bundle with iron eyelet & pale blue oxidation
        'cam_elev': 14,
        'fill': 0.87,
        'warm_rim': 1.0,
        'exposure': -0.14,
    },
    'sallet': {
        # Hero faces -Z in Three.js -> +Y in Blender -> rotate Z 148 deg for iconic Bloodborne 3/4 fire-sallet portrait
        'rot': (6, 0, 148),
        'cam_elev': 10,
        'fill': 0.87,
        'warm_rim': 0.90,
        'exposure': -0.18,
    },

    # --- armory.webp (3x3) ---
    'pike_pole': {
        # Full hooked Choir pike: crisp 45 deg diagonal with broadside hooked steel blade pitched gently toward 46mm lens (zero clipping!)
        'rot': (24, 42, 4),
        'cam_elev': 10,
        'lens': 46.0,
        'fill': 0.90,
        'key_mult': 1.45,
        'rim_mult': 1.50,
        'exposure': 0.16,
    },
    'sledge': {
        # Full Fiend flanged ember cathedral maul cleanly inside frame (zero clipped shaft!) matching axe's heroic 3/4 diagonal balance!
        'rot': (18, 44, -14),
        'cam_elev': 10,
        'lens': 58.0,
        'fill': 0.90,
        'warm_rim': 1.35,
        'key_mult': 1.50,
        'rim_mult': 1.60,
        'exposure': 0.20,
    },
    'thurible': {
        # Bell Keeper bossed swinging censer + draped bronze chain links
        'rot': (6, -8, 22),
        'cam_elev': 13,
        'fill': 0.88,
        'warm_rim': 1.05,
        'exposure': -0.14,
    },
    'coat_choir': {
        # Sluice Watchman oilskin surcoat, riveted copper intake collar, dial & coiled rope
        'rot': (4, 0, 158),
        'cam_elev': 12,
        'fill': 0.88,
        'warm_rim': 0.95,
        'exposure': -0.16,
    },
    'plate_bell': {
        # Choir Watchman layered riveted iron gorget, articulated pauldrons & brass sunburst chain
        'rot': (5, 0, 202),
        'cam_elev': 14,
        'fill': 0.88,
        'warm_rim': 0.95,
        'key_mult': 1.15,
        'rim_mult': 1.25,
        'exposure': -0.06,
    },
    'oil_vial': {
        'rot': (0, 8, 22),
        'cam_elev': 14,
        'fill': 0.87,
        'backlight': (0.28, 0.84, 1.0, 8.5),
        'exposure': 0.02,
    },
    'parish_key': {
        # Weathered forged pewter-iron Narthex passkey with St. Jude sun bow: strong studio catchlights for dark obsidian legibility!
        'rot': (14, 44, -22),
        'cam_elev': 10,
        'fill': 0.90,
        'warm_rim': 1.20,
        'key_mult': 1.45,
        'rim_mult': 1.55,
        'exposure': 0.14,
    },
    'remnant_fiend': {
        'rot': (8, 0, 154),
        'cam_elev': 8,
        'fill': 0.87,
        'warm_rim': 1.20,
        'exposure': -0.08,
    },
    'remnant_bell': {
        'rot': (-16, 8, 156),
        'cam_elev': -8,
        'fill': 0.86,
        'warm_rim': 0.85,
        'exposure': -0.30,
        'inner_light': ((0.0, 0.0, -0.22), (1.0, 0.54, 0.16), 11.0),
    },
}

IMAGE_CACHE = {}


def load_asset_image(name, colorspace='sRGB'):
    key = (name, colorspace)
    if key in IMAGE_CACHE:
        return IMAGE_CACHE[key]
    p = os.path.join(ASSETS_DIR, f'{name}.webp')
    if not os.path.exists(p):
        print(f'[WARN] Missing texture: {p}')
        return None
    img = bpy.data.images.load(p, check_existing=False)
    try:
        img.colorspace_settings.name = colorspace
    except Exception:
        pass
    IMAGE_CACHE[key] = img
    return img


def setup_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'

    # Configure RTX 5090 OPTIX (fallback to CUDA, then CPU)
    cp = bpy.context.preferences.addons['cycles'].preferences
    gpu_ready = False
    for backend in ('OPTIX', 'CUDA'):
        try:
            cp.compute_device_type = backend
            cp.get_devices()
            activated = False
            for d in cp.devices:
                if d.type == backend:
                    d.use = True
                    activated = True
                else:
                    d.use = False
            if activated:
                scene.cycles.device = 'GPU'
                gpu_ready = True
                print(f'[Studio] Using Cycles GPU backend: {backend}')
                break
        except Exception as e:
            print(f'[Studio] Backend {backend} unavailable: {e}')
    if not gpu_ready:
        scene.cycles.device = 'CPU'
        print('[Studio] Using Cycles CPU backend')

    scene.cycles.samples = 96
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.015
    scene.cycles.use_denoising = True
    try:
        scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception:
        pass
    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 4
    scene.cycles.transmission_bounces = 6
    scene.cycles.transparent_max_bounces = 6

    scene.render.resolution_x = 512
    scene.render.resolution_y = 512
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.color_depth = '8'
    scene.render.image_settings.compression = 15

    # Film color management (AgX / Filmic moody contrast)
    for vt in ('AgX', 'Filmic', 'Standard'):
        try:
            scene.view_settings.view_transform = vt
            break
        except Exception:
            continue
    for lk in ('AgX - Medium High Contrast', 'Medium High Contrast', 'None'):
        try:
            scene.view_settings.look = lk
            break
        except Exception:
            continue
    scene.view_settings.exposure = 0.15

    # Moody dark pewter-obsidian studio environment (keeps dark metals rich with crisp specular reflections)
    world = bpy.data.worlds.new('GothicStudioWorld')
    scene.world = world
    wn = world.node_tree
    bg = wn.nodes.get('Background')
    if bg:
        bg.inputs[0].default_value = (0.045, 0.056, 0.072, 1.0)
        bg.inputs[1].default_value = 0.65

    # Studio Camera (85mm telephoto studio portrait lens for crisp product framing)
    cam_data = bpy.data.cameras.new('StudioCam')
    cam_data.lens = 85.0
    cam_data.sensor_width = 36.0
    cam_data.clip_start = 0.01
    cam_data.clip_end = 100.0
    cam_obj = bpy.data.objects.new('StudioCam', cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    # 4-point Bloodborne / Dark Souls cold-pewter museum photography lighting rig
    lights = {}

    def add_area(name, loc, target, energy, color, size, size_y=None):
        ld = bpy.data.lights.new(name, type='AREA')
        ld.energy = energy
        ld.color = color
        ld.shape = 'RECTANGLE' if size_y else 'SQUARE'
        ld.size = size
        if size_y:
            ld.size_y = size_y
        ld.spread = math.radians(105)
        lo = bpy.data.objects.new(name, ld)
        lo.location = Vector(loc)
        direction = Vector(target) - lo.location
        lo.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
        scene.collection.objects.link(lo)
        lights[name] = (lo, ld)
        return lo, ld

    # 1. Key Light (front-left-top): moody moonlit pewter-white softbox (calibrated to prevent brass clipping)
    add_area('KeySoftbox', (-1.9, -2.2, 2.0), (0, 0, 0), 155.0, (0.85, 0.90, 1.0), 1.7, 2.1)
    # 2. Rim Light (back-right-top): sharp silver-slate edge separator for dark iron/cloth silhouettes
    add_area('RimRight', (2.1, 1.7, 1.5), (0, 0, 0), 215.0, (0.76, 0.88, 1.0), 1.2, 2.2)
    # 3. Secondary Rim (back-left-mid): subtle cool ash rim separating left silhouette from dark slot
    add_area('RimLeft', (-2.0, 1.6, 0.4), (0, 0, 0), 95.0, (0.68, 0.78, 0.94), 1.3, 1.6)
    # 4. Warm Low Fill (front-right-low): understated tarnished-brass/hearth bounce
    add_area('WarmFill', (1.8, -1.9, -0.8), (0, 0, 0), 52.0, (1.0, 0.78, 0.56), 1.9, 1.4)
    # 5. Top Grazing Specular Strip: restrained top bevel highlight
    add_area('TopStrip', (0.0, -0.3, 2.8), (0, 0, 0), 54.0, (0.86, 0.91, 0.98), 2.4, 0.65)

    return scene, cam_obj, lights


def build_blender_material(spec):
    mat = bpy.data.materials.new(spec['name'])
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    nodes.clear()

    out = nodes.new('ShaderNodeOutputMaterial')
    out.location = (600, 0)

    c = spec['color']
    em = spec['emissive']
    em_i = spec['emissiveIntensity']

    # Translucent Fresnel ghost-flame outer shell (lets the white-hot inner flame core glow right through!)
    if spec.get('flameShell'):
        peak = max(c[0], c[1], c[2], 1e-4)
        norm_c = (c[0] / peak, c[1] / peak, c[2] / peak, 1.0)
        emit = nodes.new('ShaderNodeEmission')
        emit.inputs['Color'].default_value = norm_c
        emit.inputs['Strength'].default_value = 3.8
        transp = nodes.new('ShaderNodeBsdfTransparent')
        lw = nodes.new('ShaderNodeLayerWeight')
        lw.inputs['Blend'].default_value = 0.42
        # Transparent at center (facing=0 -> core shines out!), luminous electric cyan at grazing edges!
        mix_sh = nodes.new('ShaderNodeMixShader')
        ramp = nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].position = 0.08
        ramp.color_ramp.elements[0].color = (0.24, 0.24, 0.24, 1.0)
        ramp.color_ramp.elements[1].position = 0.86
        ramp.color_ramp.elements[1].color = (0.82, 0.82, 0.82, 1.0)
        links.new(lw.outputs['Facing'], ramp.inputs['Fac'])
        links.new(ramp.outputs['Color'], mix_sh.inputs['Fac'])
        links.new(transp.outputs['BSDF'], mix_sh.inputs[1])
        links.new(emit.outputs['Emission'], mix_sh.inputs[2])
        links.new(mix_sh.outputs['Shader'], out.inputs['Surface'])
        return mat

    # Pure emissive glow() materials (hot, heart, aqua, eye, candle, flame core)
    if spec['isGlow']:
        peak = max(c[0], c[1], c[2], 1e-4)
        norm_c = (c[0] / peak, c[1] / peak, c[2] / peak, 1.0)
        strength = min(14.0, max(1.8, peak * 1.45))
        emit = nodes.new('ShaderNodeEmission')
        emit.inputs['Color'].default_value = norm_c
        emit.inputs['Strength'].default_value = strength
        links.new(emit.outputs['Emission'], out.inputs['Surface'])
        return mat

    # Stained glass (angel.webp + vertex colors, backlit translucent cathedral glass!)
    if spec['isBasic'] and spec['map']:
        bsdf = nodes.new('ShaderNodeBsdfPrincipled')
        bsdf.inputs['Roughness'].default_value = 0.16
        bsdf.inputs['Metallic'].default_value = 0.05
        bsdf.inputs['IOR'].default_value = 1.52
        bsdf.inputs['Specular IOR Level'].default_value = 0.65

        tex = nodes.new('ShaderNodeTexImage')
        img = load_asset_image(spec['map'], 'sRGB')
        if img:
            tex.image = img

        color_out = tex.outputs['Color']
        if spec['vertexColors']:
            vcol = nodes.new('ShaderNodeVertexColor')
            vcol.layer_name = 'Col'
            mix_vc = nodes.new('ShaderNodeMix')
            mix_vc.data_type = 'RGBA'
            mix_vc.blend_type = 'MULTIPLY'
            mix_vc.inputs['Factor'].default_value = 1.0
            links.new(color_out, mix_vc.inputs[6])
            links.new(vcol.outputs['Color'], mix_vc.inputs[7])
            color_out = mix_vc.outputs[2]

        links.new(color_out, bsdf.inputs['Base Color'])
        links.new(color_out, bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value = 1.12
        links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
        return mat

    # Standard PBR Principled BSDF faithful to src/art/materials.ts
    bsdf = nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.location = (220, 0)

    # Slight studio metallic/roughness calibration so dark metals show real photographic sheen
    raw_metal = spec['metalness']
    raw_rough = spec['roughness']
    if raw_metal >= 0.34:
        # Iron / Steel / Bronze / Brass — genuine forged metalwork glint
        metal = min(0.88, raw_metal * 1.55)
        rough_base = max(0.28, min(0.62, raw_rough * 0.78))
    else:
        metal = raw_metal
        rough_base = max(0.12, min(0.95, raw_rough))

    bsdf.inputs['Metallic'].default_value = metal
    bsdf.inputs['Specular IOR Level'].default_value = 0.55

    # Base color = material.color * diffuse map * vertexColors (exact Three.js formula!)
    base_col_node = nodes.new('ShaderNodeRGB')
    # Clamp HDR boosted tints gently while preserving bright slate/armor brightness
    bc = (min(1.0, c[0]), min(1.0, c[1]), min(1.0, c[2]), 1.0)
    # Dark charcoal/black materials get a subtle floor lift so they show crisp bevel shading
    if max(bc[0], bc[1], bc[2]) < 0.05 and raw_metal < 0.3:
        bc = (max(0.035, bc[0]), max(0.038, bc[1]), max(0.045, bc[2]), 1.0)
    base_col_node.outputs[0].default_value = bc
    cur_color = base_col_node.outputs[0]

    if spec['map']:
        img = load_asset_image(spec['map'], 'sRGB')
        if img:
            tex = nodes.new('ShaderNodeTexImage')
            tex.image = img
            # Boost bright multiplier (e.g., cut/armor/horn/tM multiplied > 1.0 in materials.ts)
            gain = max(1.0, min(2.0, max(c[0], c[1], c[2])))
            mix = nodes.new('ShaderNodeMix')
            mix.data_type = 'RGBA'
            mix.blend_type = 'MULTIPLY'
            mix.inputs['Factor'].default_value = 1.0
            links.new(tex.outputs['Color'], mix.inputs[6])
            links.new(cur_color, mix.inputs[7])
            cur_color = mix.outputs[2]
            if gain > 1.02:
                hsv = nodes.new('ShaderNodeHueSaturation')
                hsv.inputs['Value'].default_value = min(1.65, gain)
                links.new(cur_color, hsv.inputs['Color'])
                cur_color = hsv.outputs['Color']

    if spec['vertexColors']:
        vcol = nodes.new('ShaderNodeVertexColor')
        vcol.layer_name = 'Col'
        mix_vc = nodes.new('ShaderNodeMix')
        mix_vc.data_type = 'RGBA'
        mix_vc.blend_type = 'MULTIPLY'
        mix_vc.inputs['Factor'].default_value = 1.0
        links.new(cur_color, mix_vc.inputs[6])
        links.new(vcol.outputs['Color'], mix_vc.inputs[7])
        cur_color = mix_vc.outputs[2]

    links.new(cur_color, bsdf.inputs['Base Color'])

    # Roughness (replicates Three.js roughness * roughnessMap.g)
    if spec['roughnessMap']:
        r_img = load_asset_image(spec['roughnessMap'], 'Non-Color')
        if r_img:
            rtex = nodes.new('ShaderNodeTexImage')
            rtex.image = r_img
            rmul = nodes.new('ShaderNodeMath')
            rmul.operation = 'MULTIPLY'
            rmul.use_clamp = True
            rmul.inputs[1].default_value = min(1.5, raw_rough)
            links.new(rtex.outputs['Color'], rmul.inputs[0])
            # Keep minimum roughness 0.32 on fabric/leather
            rmax = nodes.new('ShaderNodeMath')
            rmax.operation = 'MAXIMUM'
            rmax.inputs[1].default_value = 0.34
            links.new(rmul.outputs['Value'], rmax.inputs[0])
            links.new(rmax.outputs['Value'], bsdf.inputs['Roughness'])
        else:
            bsdf.inputs['Roughness'].default_value = rough_base
    else:
        bsdf.inputs['Roughness'].default_value = rough_base

    # Normal map (Non-Color tangent space matching Three.js normalMap & normalScale)
    if spec['normalMap']:
        n_img = load_asset_image(spec['normalMap'], 'Non-Color')
        if n_img:
            ntex = nodes.new('ShaderNodeTexImage')
            ntex.image = n_img
            nmap = nodes.new('ShaderNodeNormalMap')
            nmap.inputs['Strength'].default_value = max(0.2, min(1.35, abs(spec['normalScale']) * 0.72))
            links.new(ntex.outputs['Color'], nmap.inputs['Color'])
            links.new(nmap.outputs['Normal'], bsdf.inputs['Normal'])

    # Emissive glow (e.g., axe blazing cutting edge, crimson/teal liquid core)
    if em_i > 0.01 and max(em[0], em[1], em[2]) > 0.01:
        bsdf.inputs['Emission Color'].default_value = (em[0], em[1], em[2], 1.0)
        bsdf.inputs['Emission Strength'].default_value = min(8.0, em_i * 1.65)

    # Glass / Transmission (lantern glass, flask glass, phial glass, translucent ruby/brine tinctures)
    if spec.get('liquidGlass'):
        bsdf.inputs['Transmission Weight'].default_value = spec['transmission']
        bsdf.inputs['IOR'].default_value = spec['ior']
        bsdf.inputs['Roughness'].default_value = max(0.08, min(0.22, raw_rough))
        bsdf.inputs['Alpha'].default_value = 0.84
    elif spec['transmission'] > 0.01:
        bsdf.inputs['Transmission Weight'].default_value = spec['transmission']
        bsdf.inputs['IOR'].default_value = spec['ior']
        bsdf.inputs['Roughness'].default_value = max(0.06, min(0.18, raw_rough))
        bsdf.inputs['Alpha'].default_value = max(0.42, spec['opacity'] + 0.18)
    elif spec['transparent'] and spec['opacity'] < 0.99:
        bsdf.inputs['Alpha'].default_value = spec['opacity']

    links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    return mat


def import_item_asset(item_id, scene):
    with open(os.path.join(MESH_DIR, f'{item_id}.json'), 'r', encoding='utf-8') as f:
        data = json.load(f)

    bl_mats = [build_blender_material(m) for m in data['materials']]
    root = bpy.data.objects.new(f'item_{item_id}', None)
    scene.collection.objects.link(root)

    created_objs = []
    all_pts = []

    for part in data['meshes']:
        pos = part['positions']
        idx = part['indices']
        n_verts = len(pos) // 3
        n_tris = len(idx) // 3
        if n_verts == 0 or n_tris == 0:
            continue

        verts = [(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]) for i in range(n_verts)]
        faces = [(idx[i * 3], idx[i * 3 + 1], idx[i * 3 + 2]) for i in range(n_tris)]

        mesh = bpy.data.meshes.new(part['name'])
        mesh.from_pydata(verts, [], faces)

        # Assign UVs
        uvs = part.get('uvs')
        if uvs:
            uv_layer = mesh.uv_layers.new(name='UVMap')
            for loop in mesh.loops:
                vi = loop.vertex_index
                uv_layer.data[loop.index].uv = (uvs[vi * 2], uvs[vi * 2 + 1])

        # Assign vertex colors
        cols = part.get('colors')
        if cols:
            col_attr = mesh.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='CORNER')
            for loop in mesh.loops:
                vi = loop.vertex_index
                col_attr.data[loop.index].color = (cols[vi * 3], cols[vi * 3 + 1], cols[vi * 3 + 2], 1.0)

        mat_spec = data['materials'][part['matIndex']]
        mesh.materials.append(bl_mats[part['matIndex']])

        # Preserve flat-shaded facets vs custom area-weighted Three.js normals!
        if mat_spec['flatShading']:
            mesh.polygons.foreach_set('use_smooth', [False] * len(mesh.polygons))
        else:
            mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
            norms = part.get('normals')
            if norms:
                loop_normals = []
                for loop in mesh.loops:
                    vi = loop.vertex_index
                    nx, ny, nz = norms[vi * 3], norms[vi * 3 + 1], norms[vi * 3 + 2]
                    vl = math.sqrt(nx * nx + ny * ny + nz * nz)
                    if vl > 1e-5:
                        loop_normals.append((nx / vl, ny / vl, nz / vl))
                    else:
                        loop_normals.append((0.0, 0.0, 1.0))
                try:
                    mesh.normals_split_custom_set(loop_normals)
                except Exception:
                    pass

        mesh.update()
        obj = bpy.data.objects.new(part['name'], mesh)
        obj.parent = root
        scene.collection.objects.link(obj)
        created_objs.append(obj)
        all_pts.extend(verts)

    return root, created_objs, all_pts


def frame_and_render_item(item_id, shot, scene, cam_obj, lights):
    root, objs, raw_pts = import_item_asset(item_id, scene)

    # 1. Compute raw bounding box & normalize scale to max_dim = 1.0 centered at origin
    xs = [p[0] for p in raw_pts]
    ys = [p[1] for p in raw_pts]
    zs = [p[2] for p in raw_pts]
    min_v = Vector((min(xs), min(ys), min(zs)))
    max_v = Vector((max(xs), max(ys), max(zs)))
    size = max_v - min_v
    max_dim = max(size.x, size.y, size.z, 1e-4)

    # Optional Z-crop for long polearms/mauls so the weapon head dominates the close-up frame!
    z_crop_min = shot.get('z_crop_min', 0.0)
    if z_crop_min > 0.0:
        z_thresh = min_v.z + size.z * z_crop_min
        focus_pts = [p for p in raw_pts if p[2] >= z_thresh]
        if len(focus_pts) < 12:
            focus_pts = raw_pts
    else:
        focus_pts = raw_pts

    fxs = [p[0] for p in focus_pts]
    fys = [p[1] for p in focus_pts]
    fzs = [p[2] for p in focus_pts]
    f_min = Vector((min(fxs), min(fys), min(fzs)))
    f_max = Vector((max(fxs), max(fys), max(fzs)))
    f_center = (f_min + f_max) * 0.5
    f_size = f_max - f_min
    f_dim = max(f_size.x, f_size.y, f_size.z, 1e-4)

    scale = 1.0 / f_dim
    rx, ry, rz = [math.radians(a) for a in shot['rot']]
    rot_m = Euler((rx, ry, rz), 'XYZ').to_matrix().to_4x4()

    # Center focus region at origin, scale to unit size, apply hero presentation rotation
    xform = rot_m @ Matrix.Scale(scale, 4) @ Matrix.Translation(-f_center)
    root.matrix_world = xform
    bpy.context.view_layer.update()

    # 2. Project focus points into camera orientation space to find exact tight studio framing!
    elev = math.radians(shot.get('cam_elev', 10.0))
    cam_dir = Vector((0.0, -math.cos(elev), math.sin(elev))).normalized()  # From origin toward camera
    world_up = Vector((0.0, 0.0, 1.0))
    cam_right = (-cam_dir).cross(world_up).normalized()
    cam_up = cam_right.cross(-cam_dir).normalized()

    # Transform focus points into world space, then into camera right/up/depth coordinates
    x_proj, y_proj, d_proj = [], [], []
    for p in focus_pts:
        wp = xform @ Vector(p)
        x_proj.append(wp.dot(cam_right))
        y_proj.append(wp.dot(cam_up))
        d_proj.append(wp.dot(cam_dir))

    # Exact 2D perspective framing solver: finds exact camera target & distance D so the projected silhouette
    # sits dead-center and fills `fill` of the square sensor cleanly even under aggressive foreshortening (34-56mm)!
    cam_obj.data.lens = shot.get('lens', 85.0)
    fov = 2.0 * math.atan((cam_obj.data.sensor_width * 0.5) / cam_obj.data.lens)
    half_tan = math.tan(fov * 0.5) * shot.get('fill', 0.84)

    cx = 0.5 * (min(x_proj) + max(x_proj))
    cy = 0.5 * (min(y_proj) + max(y_proj))
    front_d = max(d_proj)
    req_dist = front_d + 0.18
    for _ in range(6):
        req_dist = front_d + 0.18
        for xp, yp, dp in zip(x_proj, y_proj, d_proj):
            dx = abs(xp - cx)
            dy = abs(yp - cy)
            d_needed = max(dx, dy) / max(half_tan, 1e-4) + dp
            if d_needed > req_dist:
                req_dist = d_needed
        # Re-center cx, cy using true perspective screen coordinates so closer blade heads stay centered!
        us = [(xp - cx) / max(req_dist - dp, 1e-4) for xp, dp in zip(x_proj, d_proj)]
        vs = [(yp - cy) / max(req_dist - dp, 1e-4) for yp, dp in zip(y_proj, d_proj)]
        cx += 0.5 * (min(us) + max(us)) * req_dist * 0.7
        cy += 0.5 * (min(vs) + max(vs)) * req_dist * 0.7

    target_pt = cam_right * cx + cam_up * cy
    cam_obj.location = target_pt + cam_dir * req_dist
    cam_obj.rotation_euler = (target_pt - cam_obj.location).to_track_quat('-Z', 'Y').to_euler()

    # 3. Adjust per-item studio accent lights & exposure (warm fill, glass backlight, inner glow)
    temp_lights = []
    scene.view_settings.exposure = shot.get('exposure', -0.10)
    key_mult = shot.get('key_mult', 1.0)
    rim_mult = shot.get('rim_mult', 1.0)
    warm_mult = shot.get('warm_rim', 1.0)
    lights['KeySoftbox'][1].energy = 155.0 * key_mult
    lights['RimRight'][1].energy = 215.0 * rim_mult
    lights['RimLeft'][1].energy = 95.0 * rim_mult
    lights['TopStrip'][1].energy = 54.0 * key_mult
    lights['WarmFill'][1].energy = 52.0 * warm_mult

    if 'backlight' in shot:
        r, g, b, energy = shot['backlight']
        ld = bpy.data.lights.new('TempBack', type='AREA')
        ld.energy = energy
        ld.color = (r, g, b)
        ld.size = 0.85
        lo = bpy.data.objects.new('TempBack', ld)
        lo.location = target_pt - cam_dir * 0.72
        lo.rotation_euler = (target_pt - lo.location).to_track_quat('-Z', 'Y').to_euler()
        scene.collection.objects.link(lo)
        temp_lights.append((lo, ld))

    if 'inner_light' in shot:
        off, col, energy = shot['inner_light']
        ld = bpy.data.lights.new('TempInner', type='POINT')
        ld.energy = energy
        ld.color = col
        ld.shadow_soft_size = 0.04
        lo = bpy.data.objects.new('TempInner', ld)
        lo.location = xform @ Vector(off)
        scene.collection.objects.link(lo)
        temp_lights.append((lo, ld))

    # 4. Render!
    out_png = os.path.join(RENDER_DIR, f'{item_id}.png')
    scene.render.filepath = out_png
    t0 = time.time()
    bpy.ops.render.render(write_still=True)
    print(f'[Rendered] {item_id:15s} -> {out_png} ({time.time() - t0:.2f}s)')

    # 5. Cleanup item objects & temp lights
    for lo, ld in temp_lights:
        bpy.data.objects.remove(lo, do_unlink=True)
        bpy.data.lights.remove(ld, do_unlink=True)
    for o in objs:
        mesh_data = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if mesh_data and mesh_data.users == 0:
            bpy.data.meshes.remove(mesh_data)
    bpy.data.objects.remove(root, do_unlink=True)


def main():
    only = set(sys.argv[sys.argv.index('--') + 1:]) if '--' in sys.argv else None
    scene, cam_obj, lights = setup_scene()
    t_all = time.time()
    for item_id, shot in ITEM_SHOTS.items():
        if only and item_id not in only:
            continue
        frame_and_render_item(item_id, shot, scene, cam_obj, lights)
    print(f'[Studio] Completed all renders in {time.time() - t_all:.2f}s')


if __name__ == '__main__':
    main()
