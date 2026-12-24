import bpy, math, random
from mathutils import Vector
from pathlib import Path
out = Path(r'D:\JOB_PROJECTS\aarambika-website\artifacts')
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
mesh('Gable glazing',[(-5.4,-6.67,5.8),(5.4,-6.67,5.8),(0,-6.67,9.6)],[(0,1,2)],glass)
for x in (-4,-2,0,2,4): box('Gable mullion',(x,-6.72,5.8+(3.8*(1-abs(x)/5.4))/2),(0.07,0.1,3.8*(1-abs(x)/5.4)),wood)
box('Gable rail',(0,-6.72,7.2),(6.7,0.1,0.07),wood)
mesh('Main roof',[(-10.2,-7.2,5.5),(0,-7.2,10.6),(10.2,-7.2,5.5),(-10.2,7.2,5.5),(0,7.2,10.6),(10.2,7.2,5.5)],[(0,1,4,3),(1,2,5,4)],roof)
box('Porch deck',(0,-8.15,0.35),(20.5,3.2,0.7),stone)
for x in (-9,-4.5,4.5,9): box('Column base',(x,-9.35,0.9),(0.85,0.85,0.4),stone); box('Porch column',(x,-9.35,2.7),(0.42,0.42,3.3),plaster); box('Column capital',(x,-9.35,4.45),(0.85,0.85,0.3),stone)
box('Porch beam',(0,-9.35,4.63),(20.2,0.5,0.3),wood)
mesh('Porch roof',[(-10.5,-10,4.8),(10.5,-10,4.8),(10.5,-6.4,5.8),(-10.5,-6.4,5.8)],[(0,1,2,3)],stone)
for i in range(4): box('Entrance step',(0,-10.1-i*0.45,0.62-i*0.16),(5.4,0.48,0.14),stone)
mesh('Gable back',[(-9.5,6.62,5.5),(9.5,6.62,5.5),(0,6.62,10.25)],[(0,2,1)],plaster)
box('Hall ceiling',(0,0,5.45),(19,13,0.12),plaster)
for i in range(1,12): box('Porch tile course',(0,-10+i*0.3,4.8+i/12),(21,0.035,0.03),wood)
for x in (-7.2,-3.6,3.6,7.2): mesh('Arch surround',[(x+1.325*math.cos(math.pi*i/16),-6.79,z) for i in range(17) for z in (3.625+1.325*math.sin(math.pi*i/16),4.95)],[(2*i,2*i+1,2*i+3,2*i+2) for i in range(16)],plaster)
for x in (-7.2,-3.6,3.6,7.2): mesh('Arch frame',[(x+r*math.cos(math.pi*i/16),-6.81,3.625+r*math.sin(math.pi*i/16)) for r in (1.25,1.33) for i in range(17)],[(i,i+17,i+18,i+1) for i in range(16)],wood)
for i in range(1,17): [box('Main roof course',(x,0,10.62-abs(x)*0.5),(0.04,14.4,0.04),wood) for x in (-i*0.6,i*0.6)]
for y in (-4,0,4): box('Side window',(-9.56,y,2.8),(0.08,2.4,3.8),glass); box('Side mullion',(-9.63,y,2.8),(0.1,0.08,3.8),wood)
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
for x in (-9,-4.5,4.5,9): box('Column inset',(x,-9.58,2.75),(.22,.055,3.15),stone); box('Column collar',(x,-9.35,1.15),(.56,.56,.09),stone)
for x in (-7.2,-3.6,3.6,7.2): [box('Window bar',(x,-6.84,z),(2.55,.08,.06),wood) for z in (1.35,2.15,2.9)]
for x in (-.69,.69): box('Entrance door',(x,-6.88,2.45),(1.27,.12,3.65),wood); box('Door glazing',(x,-6.96,2.95),(.98,.045,2.13),bronze)
for x in (-.69,.69): [box('Door rail',(x,-7,z),(1.1,.06,.07),wood) for z in (1.95,2.6,3.3,4)]; box('Door pull',(x*.35,-7.04,2.3),(.05,.08,.45),brass)
for s in (-1,1): r=bpy.data.objects.new('Door_L' if s<0 else 'Door_R',None); bpy.context.collection.objects.link(r); r.location=(s*1.35,-6.88,0)
for o in [o for o in bpy.context.scene.objects if o.type=='MESH' and o.name.startswith(('Entrance door','Door glazing','Door rail','Door pull'))]: r=bpy.data.objects['Door_L' if o.location.x<0 else 'Door_R']; o.parent=r; o.location-=r.location
for n in ('Eave fascia','Eave shadow'): bpy.data.objects[n].location.y+=.4
asphalt=mat('Road',(0.12,0.13,0.13)); box('Road',(0,-18,0.03),(164,2,0.16),asphalt); box('Curb',(0,-16.9,0.11),(164,.25,.32),stone)
box('Sign plinth',(-12,-15.6,.65),(3.3,.65,1.3),stone); box('Sign inset',(-12,-15.96,.72),(2.8,.08,.75),wood)
bpy.ops.object.text_add(location=(-12,-16.02,.65)); t=bpy.context.object; t.data.body='AARAMBIKA'; t.data.align_x='CENTER'; t.data.size=.24; t.rotation_euler[0]=math.pi/2; t.data.materials.append(plaster); bpy.ops.object.convert(target='MESH')
# Red brick finish on entrance doors and windows (Poly Haven red_brick_floor, CC0; maps pre-sized in artifacts/textures/red-brick)
tile=1.25
brick=bpy.data.materials.new('Red brick'); brick.use_nodes=True
nt=brick.node_tree; pb=nt.nodes.get('Principled BSDF')
dt=nt.nodes.new('ShaderNodeTexImage'); dt.image=bimg('brick_diff_1k.jpg','sRGB'); nt.links.new(dt.outputs['Color'],pb.inputs['Base Color'])
rt=nt.nodes.new('ShaderNodeTexImage'); rt.image=bimg('brick_rough_512.jpg','Non-Color'); nt.links.new(rt.outputs['Color'],pb.inputs['Roughness'])
ntx=nt.nodes.new('ShaderNodeTexImage'); ntx.image=bimg('brick_nor_512.jpg','Non-Color')
nmap=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(ntx.outputs['Color'],nmap.inputs['Color']); nt.links.new(nmap.outputs['Normal'],pb.inputs['Normal'])
def box_uv(o,t):
    me=o.data
    if not me.uv_layers: me.uv_layers.new(name='UVMap')
    uv=me.uv_layers.active.data; mw=o.matrix_world; rot=mw.to_3x3()
    for pg in me.polygons:
        nrm=rot@pg.normal; ax=max(range(3),key=lambda i:abs(nrm[i]))
        for li in pg.loop_indices:
            v=mw@me.vertices[me.loops[li].vertex_index].co
            u,w=(v.y,v.z) if ax==0 else ((v.x,v.z) if ax==1 else (v.x,v.y))
            uv[li].uv=(u/t,w/t)
bpy.context.view_layer.update()
brick_names=('Entrance door','Door rail','Entry jamb','Entry arch','Window mullion','Window rail','Window bar','Window sill','Arch surround','Arch frame','Side mullion')
for o in bpy.context.scene.objects:
    if o.type=='MESH' and o.name.startswith(brick_names):
        o.data.materials.clear(); o.data.materials.append(brick); box_uv(o,tile)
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
    for i in range(26):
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
print('TREE_MESHES',[(m.name,len(m.polygons)) for m in (island_m,small_m,big_m)])
TZ=-0.05
for (x,y,sc,yaw) in ((-14.2,-2.0,1.9,0.4),(12.8,-2.5,2.0,2.1),(-9.0,11.0,1.9,4.0),(9.5,11.5,1.8,1.2),(-20.0,-12.5,1.75,3.0),(18.0,-10.0,1.8,5.2)):
    place_tree(island_m,'Island tree',(x,y,TZ),sc,yaw)
for (x,y,sc,yaw) in ((-15.2,5.5,1.5,0.8),(15.0,5.0,1.45,3.3),(13.6,-8.2,1.35,5.0),(18.6,-13.5,1.3,1.9),(-7.5,15.0,1.6,4.4),(-26.0,-14.0,1.35,2.2)):
    place_tree(small_m,'Tree small',(x,y,TZ),sc,yaw)
for (x,y,sc,yaw) in ((-15,24,1.05,0.5),(4,27,1.15,2.4),(19,20,1.05,4.8),(-27,9,1.0,1.1)):
    place_tree(big_m,'Big tree',(x,y,-0.1),sc,yaw)
out.mkdir(parents=True,exist_ok=True)
models=out.parent/'public'/'models'; models.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'aarambika-concept.blend'))
bpy.ops.object.select_all(action='DESELECT')
objs=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.parent is None]
[o.select_set(True) for o in objs]
bpy.context.view_layer.objects.active=objs[0]
bpy.ops.object.join()
bpy.ops.export_scene.gltf(filepath=str(models/'aarambika-concept.glb'),export_format='GLB',export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=6,export_draco_position_quantization=14,export_draco_normal_quantization=10,export_draco_texcoord_quantization=12)
