import bpy, math, random
from mathutils import Vector
from pathlib import Path
out = Path(__file__).resolve().parent / 'artifacts'
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def mat(n,c,r=0.8): m=bpy.data.materials.new(n); m.diffuse_color=(*c,1); m.use_nodes=True; p=m.node_tree.nodes.get('Principled BSDF'); p.inputs['Base Color'].default_value=(*c,1); p.inputs['Roughness'].default_value=r; return m
def box(n,p,s,m): bpy.ops.mesh.primitive_cube_add(size=1,location=p); o=bpy.context.object; o.name=n; o.dimensions=s; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(m); return o
def mesh(n,v,f,m): d=bpy.data.meshes.new(n); d.from_pydata(v,[],f); d.update(); o=bpy.data.objects.new(n,d); bpy.context.collection.objects.link(o); o.data.materials.append(m); return o
stone=mat('Warm limestone',(0.63,0.49,0.36)); plaster=mat('Ivory plaster',(0.78,0.68,0.55)); wood=mat('Dark teak',(0.19,0.105,0.056))
roof=mat('Weathered roof tiles',(0.23,0.19,0.16)); glass=mat('Reflected glass',(0.18,0.22,0.20),0.22); ground=mat('Paving',(0.42,0.39,0.33)); green=mat('Garden foliage',(0.19,0.29,0.13))
import numpy as np
def bimg(fn,cs,d=None):
    im=bpy.data.images.load(str((d or tdir)/fn)); im.colorspace_settings.name=cs; return im
tdir=out/'textures'/'red-brick'
# PBR lawn grass material (from user's "Green grass or lawn" asset; maps pre-sized in artifacts/textures/grass)
gdir=out/'textures'/'grass'; gmat=bpy.data.materials.new('Lawn grass'); gmat.use_nodes=True
gnt=gmat.node_tree; gpb=gnt.nodes.get('Principled BSDF')
gt=gnt.nodes.new('ShaderNodeTexImage'); gt.image=bimg('grass_diff_1k.jpg','sRGB',gdir); gnt.links.new(gt.outputs['Color'],gpb.inputs['Base Color'])
gr=gnt.nodes.new('ShaderNodeTexImage'); gr.image=bimg('grass_rough_512.jpg','Non-Color',gdir); gnt.links.new(gr.outputs['Color'],gpb.inputs['Roughness'])
gn=gnt.nodes.new('ShaderNodeTexImage'); gn.image=bimg('grass_nor_1k.jpg','Non-Color',gdir); gnm=gnt.nodes.new('ShaderNodeNormalMap'); gnt.links.new(gn.outputs['Color'],gnm.inputs['Color']); gnt.links.new(gnm.outputs['Normal'],gpb.inputs['Normal'])
# Large lawn terrain: subdivided grid with real vertex displacement driven by the asset's height map
hgt=bpy.data.images.load(str(gdir/'grass_height_1k.png')); hgt.colorspace_settings.name='Non-Color'
hw,hh=hgt.size; hp=np.empty(hw*hh*4,dtype=np.float32); hgt.pixels.foreach_get(hp); hp=hp.reshape(hh,hw,4)[:,:,0]
hp=(hp-hp.min())/max(1e-6,float(hp.max()-hp.min()))
def hsample(u,v):
    fx=(u%1.0)*(hw-1); fy=(v%1.0)*(hh-1); x0=int(fx); y0=int(fy); x1=min(x0+1,hw-1); y1=min(y0+1,hh-1); tx=fx-x0; ty=fy-y0
    return float(hp[y0,x0]*(1-tx)*(1-ty)+hp[y0,x1]*tx*(1-ty)+hp[y1,x0]*(1-tx)*ty+hp[y1,x1]*tx*ty)
GX,GY,GS=80.0,70.0,3.2; NX,NY=120,104; HSCALE=14.0
tv=[]; tf=[]; tuv=[]
for j in range(NY+1):
    y=-GY+2*GY*j/NY
    for i in range(NX+1):
        x=-GX+2*GX*i/NX
        z=(hsample(x/HSCALE,y/HSCALE)-0.5)*0.08
        tv.append((x,y,z)); tuv.append((x/GS,y/GS))
for j in range(NY):
    for i in range(NX):
        a=j*(NX+1)+i; tf.append((a,a+1,a+NX+2,a+NX+1))
ground_t=mesh('Ground',tv,tf,gmat)
guv=ground_t.data.uv_layers.new(name='UVMap').data
for li,lp in enumerate(ground_t.data.loops): guv[li].uv=tuv[lp.vertex_index]
for pg in ground_t.data.polygons: pg.use_smooth=True
print('TERRAIN', len(tv), 'verts', len(tf), 'quads')
box('Hall plinth',(0,0,0.3),(21,15,0.6),stone)
box('Hall floor',(0,0,0.68),(19,13,0.16),plaster)
box('Back wall',(0,6.6,3.1),(19,0.35,4.8),plaster)
box('Left wall',(-9.35,0,3.1),(0.35,13,4.8),plaster)
box('Right wall',(9.35,0,3.1),(0.35,13,4.8),plaster)
for x in (-9,-5.4,-1.8,1.8,5.4,9): box('Facade pier',(x,-6.6,3.1),(0.55,0.45,4.8),plaster)
for x in (-7.2,-3.6,3.6,7.2): box('Window glass',(x,-6.64,2.9),(2.65,0.12,4.1),glass); box('Window sill',(x,-6.83,0.87),(2.8,0.35,0.18),stone); box('Window mullion',(x,-6.75,2.9),(0.08,0.12,4.1),wood); box('Window rail',(x,-6.76,2.6),(2.65,0.12,0.08),wood)
box('Facade lintel',(0,-6.6,5.35),(19,0.5,0.35),stone)
mesh('Gable front',[(-9.5,-6.62,5.5),(9.5,-6.62,5.5),(0,-6.62,10.25)],[(0,1,2)],plaster)
# The clerestory has straight sides below the slopes.
mesh('Gable glazing',[(-4.6,-6.67,5.6),(4.6,-6.67,5.6),(4.6,-6.67,7.23),(0,-6.67,9.53),(-4.6,-6.67,7.23)],[(0,1,2,3,4)],glass)
for i in range(-3,4):
    x=i*1.53
    h=3.93-abs(x)*.5
    box('Gable mullion',(x,-6.73,5.6+h/2),(.077,.12,h),wood)
box('Gable rail',(0,-6.73,8.08),(5.84,.12,.063),wood)
mesh('Main roof',[(-11.65,-6.81,4.7),(0,-7.2,10.6),(10.2,-7.2,5.5),(-11.65,13,4.7),(0,13,10.6),(10.2,13,5.5)],[(0,1,4,3),(1,2,5,4)],roof)
box('Porch deck',(0,-8.15,0.35),(20.5,3.2,0.7),stone)
for x in (-9,-3,3,9): box('Column base',(x,-9.35,1.25),(0.85,0.85,1.15),stone); box('Porch column',(x,-9.35,2.7),(0.54,0.54,3.3),plaster); box('Column capital',(x,-9.35,4.45),(0.85,0.85,0.3),stone)
box('Porch beam',(0,-9.35,4.63),(20.2,0.5,0.3),wood)
mesh('Porch roof',[(-10.5,-10.5,4.8),(10.5,-10.5,4.8),(9.2,-6.4,6.49),(-9.2,-6.4,6.49)],[(0,1,2,3)],stone)
for i in range(4): box('Entrance step',(0,-10.1-i*0.45,0.62-i*0.16),(5.4,0.48,0.14),stone)
mesh('Gable back',[(-9.5,6.62,5.5),(9.5,6.62,5.5),(0,6.62,10.25)],[(0,2,1)],plaster)
box('Hall ceiling',(0,0,5.45),(19,13,0.12),plaster)

for x in (-7.2,-3.6,3.6,7.2): mesh('Arch surround',[(x+1.325*math.cos(math.pi*i/16),-6.87,z) for i in range(17) for z in (3.55+.72*math.sin(math.pi*i/16),4.95)],[(2*i,2*i+1,2*i+3,2*i+2) for i in range(16)],plaster)
for x in (-7.2,-3.6,3.6,7.2): mesh('Arch frame',[(x+r*math.cos(math.pi*i/16),-6.91,3.55+.54*r*math.sin(math.pi*i/16)) for r in (1.25,1.33) for i in range(17)],[(i,i+17,i+18,i+1) for i in range(16)],wood)

for y in (-4,0,4): box('Side window',(-9.56,y,2.8),(0.08,2.4,3.8),glass); box('Side mullion',(-9.63,y,2.8),(0.1,0.08,3.8),wood)
for y in (-4,0,4):
    mesh('Side arch', [(-9.7,y+1.21*math.cos(math.pi*i/16),z) for i in range(17)
        for z in (3.55+.7*math.sin(math.pi*i/16),4.75)],
        [(2*i,2*i+1,2*i+3,2*i+2) for i in range(16)],plaster)
    for sign in (-1,1):
        box('Side frame',(-9.72,y+sign*1.2,2.21),(.13,.11,2.7),wood)
    box('Side transom',(-9.7,y,2.32),(.14,2.45,.085),wood)
box('Pavilion deck',(-13.5,-8.5,0.25),(4.7,4.4,0.5),stone)
for x in (-15.3,-11.7): [box('Pavilion post',(x,y,1.9),(0.3,0.3,3.0),wood) for y in (-10,-7)]
box('Pavilion beam',(-13.5,-8.5,3.4),(4.6,4.4,0.22),wood)
mesh('Pavilion roof',[(-16,-10.8,3.5),(-11,-10.8,3.5),(-11,-6.2,3.5),(-16,-6.2,3.5),(-13.5,-8.5,4.8)],[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],stone)
for x in (-1.55,1.55): box('Entry jamb',(x,-6.83,2.55),(0.12,0.16,3.6),wood)
mesh('Entry arch',[(r*math.cos(math.pi*i/16),-6.83,3.65+r*math.sin(math.pi*i/16)) for r in (1.48,1.58) for i in range(17)],[(i,i+17,i+18,i+1) for i in range(16)],wood)
for x in (-7,7): box('Planter',(x,-10.8,0.28),(6.8,1.8,0.56),stone)
box('Entry walk',(0,-15,0.03),(7,7,0.14),plaster)
leaf2=mat('Sunlit foliage',(0.28,0.38,0.16))
def shrub(x,y,z,s): bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1,location=(x,y,z)); o=bpy.context.object; o.name='Shrub'; o.scale=(s,s*0.7,s*0.75); o.data.materials.append(random.choice((green,leaf2)))
random.seed(7)
# Mock trees removed; real Poly Haven / BlenderKit trees are placed later from artifacts/assets.
for n,p in (('CAM_01_Start',(-17,-23,7)),('CAM_02_Entry',(0,-12,3)),('CAM_03_Hall',(0,-2,2.5)),('CAM_04_Roof',(-13,0,12)),('CAM_05_Dusk',(-18,-22,8))): o=bpy.data.objects.new(n,None); bpy.context.collection.objects.link(o); o.location=p
for n,p in (('LOOK_01',(0,-4,4)),('LOOK_02',(0,2,2.8)),('LOOK_03',(0,5,2.8)),('LOOK_04',(0,0,6)),('LOOK_05',(0,-3,4))): o=bpy.data.objects.new(n,None); bpy.context.collection.objects.link(o); o.location=p
# Reference-inspired refinements; proportions remain conceptual.
bronze=mat('Bronze glass',(0.29,0.21,0.16),0.3); gableglass=mat('Gable warm glazing',(0.62,0.54,0.45),0.36); brass=mat('Aged brass',(0.48,0.32,0.15),0.38)
glass.diffuse_color=(0.28,0.20,0.15,1); glass.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(0.28,0.20,0.15,1)
bpy.data.objects['Gable glazing'].data.materials.clear(); bpy.data.objects['Gable glazing'].data.materials.append(gableglass)
box('Eave fascia',(0,-10.83,4.82),(21.1,0.16,0.25),stone); box('Eave shadow',(0,-10.93,4.65),(21.1,0.06,0.08),wood)
for x in (-9,-3,3,9): box('Column inset',(x,-9.58,2.75),(.22,.055,2.9),stone); box('Column collar',(x,-9.35,1.84),(.9,.9,.09),stone)
for x in (-7.2,-3.6,3.6,7.2): [box('Window bar',(x,-6.84,z),(2.55,.08,.06),wood) for z in (1.35,2.15,2.9)]
for x in (-.69,.69): box('Entrance door',(x,-6.88,2.45),(1.27,.12,3.65),wood); box('Door glazing',(x,-6.96,2.95),(.98,.045,2.13),bronze)
for x in (-.69,.69): [box('Door rail',(x,-7,z),(1.1,.06,.07),wood) for z in (1.95,2.6,3.3,4)]; box('Door pull',(x*.35,-7.04,2.3),(.05,.08,.45),brass)
for s in (-1,1): r=bpy.data.objects.new('Door_L' if s<0 else 'Door_R',None); bpy.context.collection.objects.link(r); r.location=(s*1.35,-6.88,0)
for o in [o for o in bpy.context.scene.objects if o.type=='MESH' and o.name.startswith(('Entrance door','Door glazing','Door rail','Door pull'))]: r=bpy.data.objects['Door_L' if o.location.x<0 else 'Door_R']; o.parent=r; o.location-=r.location
for n in ('Eave fascia','Eave shadow'): bpy.data.objects[n].location.y+=.4
asphalt=mat('Road',(0.12,0.13,0.13)); box('Road',(0,-18,0.03),(164,2,0.16),asphalt); box('Curb',(0,-16.9,0.11),(164,.25,.32),stone)
box('Sign plinth',(-12,-15.6,.65),(3.3,.65,1.3),stone); box('Sign inset',(-12,-15.96,.72),(2.8,.08,.75),wood)
bpy.ops.object.text_add(location=(-12,-16.02,.65)); t=bpy.context.object; t.data.body='AARAMBIKA'; t.data.align_x='CENTER'; t.data.size=.24; t.rotation_euler[0]=math.pi/2; t.data.materials.append(plaster); bpy.ops.object.convert(target='MESH')
def box_uv(o,t):
    me=o.data
    if not me.uv_layers: me.uv_layers.new(name='UVMap')
    uv=me.uv_layers.active.data; mw=o.matrix_world; rot=mw.to_3x3()
    for pg in me.polygons:
        nrm=rot@pg.normal; ax=max(range(3),key=lambda i:abs(nrm[i]))
        for li in pg.loop_indices:
            v=mw@me.vertices[me.loops[li].vertex_index].co
            u,w=(v.y,v.z) if ax==0 else ((v.x,v.z) if ax==1 else (v.x,v.y))
            if o.active_material == wood and o.dimensions.z > max(o.dimensions.x, o.dimensions.y):
                u,w=w,u
            uv[li].uv=(u/t,w/t)
bpy.context.view_layer.update()
# Poly Haven 1K maps, packed into the GLB. Keep the normal maps in OpenGL space.
def finish(material, asset):
    nodes = material.node_tree.nodes
    link = material.node_tree.links.new
    shader = nodes.get('Principled BSDF')
    for suffix, socket in [('Diffuse','Base Color'), ('Rough','Roughness'), ('nor_gl','Normal')]:
        texture = nodes.new('ShaderNodeTexImage')
        texture.image = bimg(f'{asset}-{suffix}.jpg', 'sRGB' if suffix=='Diffuse' else 'Non-Color', out/'textures'/'finish')
        # The glTF exporter packs roughness into a lossless RGB channel.
        if suffix == 'Rough' or asset == 'white_plaster_02':
            texture.image.scale(512,512)
            texture.image.pack()
        output = texture.outputs['Color']
        if socket == 'Normal':
            normal = nodes.new('ShaderNodeNormalMap')
            normal.inputs['Strength'].default_value = 0.65
            link(output, normal.inputs['Color'])
            output = normal.outputs['Normal']
        link(output, shader.inputs[socket])

finish(wood, 'wood_table_001')
finish(roof, 'roof_slates_02')
finish(plaster, 'white_plaster_02')
brass.node_tree.nodes.get('Principled BSDF').inputs['Metallic'].default_value = .83
for m in (glass, gableglass, bronze):
    bs = m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = (.18,.24,.25,1)
    bs.inputs['Metallic'].default_value = .84
    bs.inputs['Roughness'].default_value = .095

# Match the low shingled pavilion, plaster gable and pierced timber frieze.
trim=mat('Sandstone trim',(.68,.47,.295))
lattice=mat('Carved lattice',(.38,.215,.115))
for o in list(bpy.context.scene.objects):
    if o.name.startswith(('Porch roof','Pavilion roof')):
        o.data.materials[0]=roof
    if o.name.startswith(('Pavilion','Column inset','Porch column','Eave fascia')) and o.active_material!=roof:
        o.data.materials[0]=trim
    if o.name.startswith('Pavilion'):
        o.location.z*=.705
        o.scale.z*=.705
    if o.name.startswith('Column inset'):
        o.location.y=-9.64
    if o.name.startswith('Window bar') and o.location.z<2: bpy.data.objects.remove(o,do_unlink=True)
for side in (-1,1):
    beam=box('Rake',(side*5.08,-7.22,8.04),(11.5,.22,.23),trim)
    beam.rotation_euler.y=side*math.atan(.5)
    beam=box('Glazing trim',(side*2.3,-6.74,8.38),(5.2,.12,.1),wood)
    beam.rotation_euler.y=side*math.atan(.5)
for x in (-7.2,-3.6,3.6,7.2):
    for side in (-1,1):
        box('Reveal',(x+side*1.31,-6.83,2.2),(.13,.25,2.7),wood)
        box('Window stile',(x+side*.68,-6.8,2.48),(.05,.1,3.18),wood)
for x in (-9,-3,3,9):
    for side in (-1,1):
        box('Column flute',(x+side*.225,-9.635,3.02),(.075,.09,2.32),stone)
    box('Abacus',(x,-9.35,4.21),(.77,.74,.1),trim)
for y in (-5,0,5):
    box('Side pier',(-10.78,y,2.44),(.55,.55,4.88),trim)
    box('Side capital',(-10.78,y,4.93),(.86,.86,.54),stone)
box('Side eave',(-11.65,3.1,4.68),(.19,19.82,.18),trim)
box('Porch soffit',(0,-8.55,4.74),(20.94,3.68,.14),wood)
box('Architrave',(0,-9.84,4.61),(20.96,1.1,.15),trim)
box('Garden wall',(17,-1,1.02),(.3,31,2.1),stone)
box('Pavilion wall',(-15.8,1,.82),(10,.26,1.69),stone)
for side in (-1,1):
    mesh('Porch return',[(side*10.5,-10.5,4.8),(side*10.5,-6.4,4.8),(side*9.2,-6.4,6.49)],[(0,1,2)],roof)
box('Lattice backing',(0,-9.5,4.36),(18.3,.1,.46),wood)
box('Lattice rail',(0,-9.56,4.09),(18.7,.17,.075),trim)
def trellis(x,y,z,w,h):
    verts=[]; faces=[]
    for side in (-1,1):
        for i in range(int(w/.18)+1):
            a=x-w/2+.18*i
            k=len(verts)
            for u,v in [(-.021,-1),(.021,-1),(.021,1),(-.021,1)]:
                verts.append((a+u+v*side*h*.48,y,z+v*h*.5))
            faces.append((k,k+1,k+2,k+3))
    mesh('Diamond fretwork',verts,faces,lattice)
trellis(0,-9.6,4.36,18,.48)
trellis(-13.5,-10.22,2.17,3.58,.34)
for x in (-15.3,-11.7):
    for y in (-10,-7):
        box('Pavilion foot',(x,y,.62),(.54,.54,.58),stone)
for x in (-14.45,-13.5,-12.55):
    box('Seat cushion',(x,-8.12,.76),(.9,1,.24),plaster)
    box('Seat back',(x,-7.64,1.1),(.9,.16,.59),trim)
    box('Seat support',(x,-8.12,.5),(.84,.84,.29),wood)

# Apply edge highlights before joining, so door pivots and smooth normals survive export.
bpy.context.view_layer.update()
soft_edges=[]
for o in list(bpy.context.scene.objects):
    if o.type!='MESH': continue
    m=o.active_material
    if m in (wood,roof,plaster): box_uv(o, 2.8 if m==wood else 4.4 if m==roof else 3.4)
    if m in (wood,stone,brass,plaster) and len(o.data.vertices)==8:
        edge=o.modifiers.new('Soft edge','BEVEL')
        edge.width=min(.024,min(o.dimensions)*.14)
        edge.segments=2
        edge.harden_normals=True
        soft_edges.append(o)
deps=bpy.context.evaluated_depsgraph_get()
soft_meshes=[bpy.data.meshes.new_from_object(o.evaluated_get(deps)) for o in soft_edges]
for o,me in zip(soft_edges,soft_meshes):
    o.data=me
    o.modifiers.clear()

# Real ferns on the entrance planters (Poly Haven fern_02, CC0; maps pre-sized in artifacts/textures/fern)
fdir=out/'textures'/'fern'
fern=bpy.data.materials.new('Fern'); fern.use_nodes=True
fnt=fern.node_tree; fpb=fnt.nodes.get('Principled BSDF')
ft=fnt.nodes.new('ShaderNodeTexImage'); ft.image=bimg('fern_diff_1k.jpg','sRGB',fdir); fnt.links.new(ft.outputs['Color'],fpb.inputs['Base Color'])
fa=fnt.nodes.new('ShaderNodeTexImage'); fa.image=bimg('fern_alpha_1k.png','Non-Color',fdir)
fac=fnt.nodes.new('ShaderNodeMath'); fac.operation='ROUND'; fnt.links.new(fa.outputs['Color'],fac.inputs[0]); fnt.links.new(fac.outputs['Value'],fpb.inputs['Alpha'])
fr=fnt.nodes.new('ShaderNodeTexImage'); fr.image=bimg('fern_rough_512.jpg','Non-Color',fdir); fnt.links.new(fr.outputs['Color'],fpb.inputs['Roughness'])
fn=fnt.nodes.new('ShaderNodeTexImage'); fn.image=bimg('fern_nor_512.jpg','Non-Color',fdir); fnm=fnt.nodes.new('ShaderNodeNormalMap'); fnt.links.new(fn.outputs['Color'],fnm.inputs['Color']); fnt.links.new(fnm.outputs['Normal'],fpb.inputs['Normal'])
if hasattr(fern,'blend_method'): fern.blend_method='CLIP'
if hasattr(fern,'alpha_threshold'): fern.alpha_threshold=0.5
fern.use_backface_culling=False
with bpy.data.libraries.load(str(out/'assets'/'fern_02_4k.blend'),link=False) as (df,dt):
    dt.objects=[n for n in df.objects if n.startswith('fern_02')]
src_objs=[o for o in dt.objects if o]
fmeshes=[o.data for o in src_objs if o.type=='MESH']
for o in src_objs: bpy.data.objects.remove(o)
for m in list(bpy.data.materials):
    if m.name.startswith('fern_02'): bpy.data.materials.remove(m)
for m in fmeshes:
    m.materials.clear(); m.materials.append(fern)
    if m.uv_layers: m.uv_layers[0].name='UVMap'
print('FERN_MESHES', [(m.name,len(m.polygons)) for m in fmeshes])
random.seed(11)
for px in (-7,7):
    for i in range(24):
        o=bpy.data.objects.new('Fern',random.choice(fmeshes)); bpy.context.collection.objects.link(o)
        s=random.uniform(1.15,1.8)
        o.location=(px+random.uniform(-2.9,2.9),-10.8+random.uniform(-0.55,0.55),0.66)
        o.rotation_euler=(0,0,random.uniform(0,math.tau)); o.scale=(s,s,s*random.uniform(0.9,1.15))
# Stone-paver courtyard + pavilion pad (Poly Haven cobblestone_pavement, CC0; maps in artifacts/textures/pavers)
pdir=out/'textures'/'pavers'
paver=bpy.data.materials.new('Stone pavers'); paver.use_nodes=True
pnt=paver.node_tree; ppb=pnt.nodes.get('Principled BSDF')
pt=pnt.nodes.new('ShaderNodeTexImage'); pt.image=bimg('paver_diff.jpg','sRGB',pdir); pnt.links.new(pt.outputs['Color'],ppb.inputs['Base Color'])
pr=pnt.nodes.new('ShaderNodeTexImage'); pr.image=bimg('paver_rough.jpg','Non-Color',pdir); pnt.links.new(pr.outputs['Color'],ppb.inputs['Roughness'])
pn=pnt.nodes.new('ShaderNodeTexImage'); pn.image=bimg('paver_nor.jpg','Non-Color',pdir); pnm=pnt.nodes.new('ShaderNodeNormalMap'); pnt.links.new(pn.outputs['Color'],pnm.inputs['Color']); pnt.links.new(pnm.outputs['Normal'],ppb.inputs['Normal'])
bpy.context.view_layer.update()
paver_objs=[box('Courtyard paving',(-2.5,-14.05,0.015),(28.5,5.1,0.06),paver),box('Pavilion pad',(-13.5,-9.35,0.015),(7.2,5.3,0.06),paver)]
ew=bpy.data.objects['Entry walk']; ew.data.materials.clear(); ew.data.materials.append(paver); paver_objs.append(ew)
bpy.context.view_layer.update()
for o in paver_objs: box_uv(o,2.4)
# Staggered limestone veneer on the planter fronts and column plinths.
stone_rng=random.Random(91)
stones=[mat('Coursed stone '+str(i),c) for i,c in enumerate([
    (.55,.36,.22),(.71,.52,.33),(.58,.43,.31),(.78,.65,.48),(.46,.31,.19)])]
def veneer(cx,y,z,width,rows):
    for row in range(rows):
        x=cx-width/2
        while x<cx+width/2-.03:
            length=min(stone_rng.uniform(.29,.71),cx+width/2-x)
            box('Stone slip',(x+length/2,y,z+row*.135+.067),(length-.012,stone_rng.uniform(.055,.095),.127),stone_rng.choice(stones))
            x+=length
for x in (-7,7): veneer(x,-11.73,.03,6.8,4)
for x in (-9,-3,3,9): veneer(x,-9.78,.72,.85,8)

# Front stone-edged planting beds with real tropical plants (Calathea orbifolia, Poly Haven, CC0)
soil=mat('Garden soil',(0.085,0.06,0.04),0.95)
trees_root=bpy.data.objects.new('Trees',None); bpy.context.collection.objects.link(trees_root)
def load_meshes(blend,prefix):
    with bpy.data.libraries.load(str(out/'assets'/blend),link=False) as (df,dt):
        dt.meshes=[n for n in df.meshes if n.startswith(prefix)]
    return [m for m in dt.meshes if m]
cal_meshes=load_meshes('calathea.blend','calathea_orbifolia_01_')
print('CAL_MESHES',[(m.name,len(m.polygons)) for m in cal_meshes])
for s in (-1,1):
    cx=s*7.25; cy=-13.6
    box('Bed edging',(cx,cy-0.92,0.05),(6.3,0.16,0.2),stone); box('Bed edging',(cx,cy+0.92,0.05),(6.3,0.16,0.2),stone)
    box('Bed edging',(cx-3.07,cy,0.05),(0.16,1.68,0.2),stone); box('Bed edging',(cx+3.07,cy,0.05),(0.16,1.68,0.2),stone)
    box('Bed soil',(cx,cy,0.03),(6.0,1.7,0.16),soil)
random.seed(23)
for s in (-1,1):
    for i in range(11):
        o=bpy.data.objects.new('Tropical plant',random.choice(cal_meshes)); bpy.context.collection.objects.link(o)
        sc=random.uniform(1.9,3.1)
        o.location=(s*7.25+random.uniform(-2.8,2.8),-13.6+random.uniform(-0.68,0.68),0.11)
        o.rotation_euler=(0,0,random.uniform(0,math.tau)); o.scale=(sc,sc,sc*random.uniform(0.85,1.15)); o.parent=trees_root
# Real trees: garden tree (tree_small_02), spreading tropical tree (island_tree_02), tall backdrop tree (other_tree)
def place_tree(mesh_data,name,loc,sc,yaw):
    o=bpy.data.objects.new(name,mesh_data); bpy.context.collection.objects.link(o)
    o.location=loc; o.scale=(sc,sc,sc); o.rotation_euler=(0,0,yaw); o.parent=trees_root
    return o
island_m=load_meshes('island_tree_02.blend','Island tree')[0]
small_m=load_meshes('tree_small_02.blend','Tree small')[0]
big_m=load_meshes('other_tree.blend','Big tree')[0]
# Reduce each shared canopy once. Repeating full-resolution leaves across the
# horizon would put more than four million triangles into every shadow pass.
def simplify_canopy(data,ratio):
    obj=bpy.data.objects.new('Garden LOD',data)
    bpy.context.collection.objects.link(obj)
    modifier=obj.modifiers.new('Distant branches','DECIMATE')
    modifier.ratio=ratio
    reduced=bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(obj,do_unlink=True)
    return reduced
island_m=simplify_canopy(island_m,.38)
small_m=simplify_canopy(small_m,.56)
big_m=simplify_canopy(big_m,.35)
TZ=-0.05
# A staggered tree belt surrounds the site, with space for the pavilion and steps.
random.seed(38)
for i in range(14):
    x=-28+i*4.6
    place_tree(island_m,'Island tree',(x,random.uniform(12,20),TZ),random.uniform(1.1,1.65),random.random()*math.tau)
for i in range(13):
    place_tree(island_m,'Garden belt',(random.uniform(23,33),-16+i*1.5,TZ),random.uniform(1.25,1.95),i*1.66)
for i in range(10):
    place_tree(small_m,'Garden canopy',(random.uniform(15,25),i*3.1-15,TZ),random.uniform(1.1,1.7),i*2.4)
for x,y,size in [(-16,4,.86),(-12,1,.89),(-19,-5,1.12),(-18,-10,.82),(12,-4,1.12),(15,-10,.95)]:
    place_tree(small_m,'Tree small',(x,y,TZ),size,random.random()*math.tau)
for x,y in [(-14,28),(-6,26),(13,29),(30,18),(31,-5),(38,-13)]:
    place_tree(big_m,'Big tree',(x,y,TZ),.74,random.random()*math.tau)
# Fill gaps behind the pavilion and along the east boundary without shading the doorway.
for x,y,scale in [(-17,6,1.36),(-15,10,1.16),(-12,6,1.12),(-16,-3,.77),
                  (12,0,1.18),(13,-6,1.1),(18,-13,1.26),(20,-15,1.18),(24,-10,1.13)]:
    place_tree(island_m,'Courtyard tree',(x,y,TZ),scale,random.random()*math.tau)
import sys
sys.path.insert(0,str(out.parent/'scripts'))
from garden import plant_garden
plant_garden(out,trees_root)

# Bronze louvred garden lights, outside the clear width of the steps.
frost=mat('Honey glass',(.94,.68,.35),.34)
bulb=frost.node_tree.nodes.get('Principled BSDF')
bulb.inputs['Emission Color'].default_value=(1,.58,.18,1)
bulb.inputs['Emission Strength'].default_value=1.7
for side in (-1,1):
    for x,y in [(3.94,-12.1),(4.05,-14.53),(10.67,-11.56)]:
        x*=side
        box('Path light plinth',(x,y,.155),(.34,.34,.25),stone)
        box('Light stem',(x,y,.465),(.21,.21,.42),wood)
        box('Diffuser',(x,y,.79),(.18,.18,.25),frost)
        for z in (.657,.762,.875,.94):
            box('Brass shade',(x,y,z),(.265,.265,.029),brass)
        box('Lamp cap',(x,y,.97),(.31,.31,.05),wood)

# Revolved terracotta jars and gilt rims at the veranda.
clay=mat('Fired terracotta',(.37,.129,.055),.75)
for x,y,z,r in [(-10.76,-10.15,.06,.54),(10.73,-10.18,.06,.55),(-3.53,-9.46,.7,.32),(3.53,-9.46,.7,.32)]:
    profile=[(.56,0),(.62,.1),(.94,.79),(1,1.28),(.84,1.53),(.84,1.67),(.92,1.69),(.92,1.78),(.72,1.8),(.7,1.56)]
    vs=[(x+r*w*math.cos(a*math.tau/24),y+r*w*math.sin(a*math.tau/24),z+r*h) for w,h in profile for a in range(24)]
    fs=[(24*k+a,24*k+(a+1)%24,24*(k+1)+(a+1)%24,24*(k+1)+a) for k in range(len(profile)-1) for a in range(24)]
    pot=mesh('Garden urn',vs,fs,clay)
    pot.data.materials.append(brass)
    for face in pot.data.polygons:
        face.use_smooth=True
        if face.index//24==6: face.material_index=1
    bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=.72*r,depth=.025,location=(x,y,z+1.58*r))
    bpy.context.object.data.materials.append(soil)

grass_tip=mat('Grass blades',(.14,.265,.045),.88)
random.seed(64)
verts=[]; faces=[]
for i in range(6200):
    x=random.uniform(-24,24)
    y=random.uniform(-32,-8)
    if -19.2<y<-16.4 or (y>=-16.4 and -17<x<11.8): continue
    z=(hsample(x/HSCALE,y/HSCALE)-.5)*.08-.018
    for j in range(4):
        a=random.random()*math.tau
        dx,dy=.023*math.cos(a),.023*math.sin(a)
        k=len(verts)
        verts.extend([(x-dx,y-dy,z),(x+dx,y+dy,z),(x+dy*4,y-dx*4,z+random.uniform(.085,.22))])
        faces.append((k,k+1,k+2))
mesh('Lawn tufts',verts,faces,grass_tip)
out.mkdir(parents=True,exist_ok=True)
models=out.parent/'public'/'models'; models.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'aarambika-garden.blend'))
bpy.ops.object.select_all(action='DESELECT')
objs=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.parent is None]
[o.select_set(True) for o in objs]
bpy.context.view_layer.objects.active=objs[0]
bpy.ops.object.join()
bpy.ops.export_scene.gltf(filepath=str(models/'aarambika-concept.glb'),export_format='GLB',export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=6,export_draco_position_quantization=14,export_draco_normal_quantization=10,export_draco_texcoord_quantization=12)
