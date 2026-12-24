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
box('Ground',(0,0,-0.2),(42,38,0.4),ground)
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
for x in (-14,14): box('Lawn',(x,-15,0.02),(12,6,0.04),green)
box('Entry walk',(0,-15,0.025),(7,7,0.05),plaster)
leaf2=mat('Sunlit foliage',(0.28,0.38,0.16))
def shrub(x,y,z,s): bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1,location=(x,y,z)); o=bpy.context.object; o.name='Shrub'; o.scale=(s,s*0.7,s*0.75); o.data.materials.append(random.choice((green,leaf2)))
random.seed(7)
for i in range(36): shrub(random.choice((-1,1))*random.uniform(4,10),random.uniform(-11.5,-10.1),0.8,random.uniform(0.35,0.8))
for x,y in ((-18,1),(17,5),(-18,8),(16,-4)): box('Tree trunk',(x,y,1.4),(0.25,0.25,2.8),wood); shrub(x,y,3.1,1.7)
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
asphalt=mat('Road',(0.12,0.13,0.13)); box('Road',(0,-18,0.02),(42,2,0.08),asphalt); box('Curb',(0,-16.9,0.1),(42,.25,.2),stone)
box('Sign plinth',(-12,-15.6,.65),(3.3,.65,1.3),stone); box('Sign inset',(-12,-15.96,.72),(2.8,.08,.75),wood)
bpy.ops.object.text_add(location=(-12,-16.02,.65)); t=bpy.context.object; t.data.body='AARAMBIKA'; t.data.align_x='CENTER'; t.data.size=.24; t.rotation_euler[0]=math.pi/2; t.data.materials.append(plaster); bpy.ops.object.convert(target='MESH')
out.mkdir(parents=True,exist_ok=True)
models=out.parent/'public'/'models'; models.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'aarambika-concept.blend'))
bpy.ops.object.select_all(action='DESELECT')
objs=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.parent is None]
[o.select_set(True) for o in objs]
bpy.context.view_layer.objects.active=objs[0]
bpy.ops.object.join()
bpy.ops.export_scene.gltf(filepath=str(models/'aarambika-concept.glb'),export_format='GLB')
