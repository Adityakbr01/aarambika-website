"""Planting for the photographed entrance. Coordinates are local Blender metres."""
import bpy
import math
import random
from mathutils import Vector


def coconut(name, height, reach, rng):
    # Arched pinnate fronds with individually folded leaflets.
    verts, faces, slots = [], [], []
    def strip(rows, slot):
        base = len(verts)
        for left, right in rows:
            verts.extend((left, right))
        for k in range(base, len(verts)-2, 2):
            faces.append((k,k+1,k+3,k+2))
            slots.append(slot)

    def stem(t):
        return Vector((height*.052*t*t, height*.026*math.sin(t*3), t*height))
    for i in range(9):
        rows=[]
        for j in range(26):
            t=j/25
            radius=(.16-.075*t+.045*(j%2)) * min(1,height/6)
            rows.append([stem(t)+Vector((math.cos(a),math.sin(a),0))*radius
                         for a in (i*math.tau/9,(i+1)*math.tau/9)])
        strip(rows,0)
    for i in range(21):
        az=i*2.4+rng.uniform(-.15,.15)
        axis=Vector((math.cos(az),math.sin(az),0))
        cross=Vector((-axis.y,axis.x,0))
        up=Vector((0,0,1))
        slope=i/20
        length=reach*rng.uniform(.84,1.14)
        def rib(t):
            return stem(1)+length*(axis*t*(.45+.56*slope)+up*(t*(1.42-.96*slope)-.94*t*t))
        strip([(rib(j/16)-cross*.011,rib(j/16)+cross*.011) for j in range(17)],2)
        for j in range(2,32):
            t=j/32
            width=length*.042*(1-t*.54)
            for sign in (-1,1):
                mid=rib(t)
                span=length*(.068+.161*math.sin(t*math.pi))*rng.uniform(.8,1.2)
                delta=(cross*sign+axis*(.26+t*.75))*span
                strip([(mid+delta*q-up*span*(.24*q+.89*q*q)-axis*width*(1-q),
                        mid+delta*q-up*span*(.24*q+.89*q*q)+axis*width*(1-q))
                       for q in (0,.53,1)],rng.choice((1,2,2,3)))
    data=bpy.data.meshes.new(name)
    data.from_pydata(verts,[],faces)
    for label,color in [('Palm bark',(.245,.155,.095)),('Palm shade',(.033,.088,.022)),
                        ('Palm leaf',(.096,.185,.035)),('Palm light',(.21,.30,.061))]:
        material=bpy.data.materials.get(label) or bpy.data.materials.new(label)
        material.use_nodes=True
        bs=material.node_tree.nodes.get('Principled BSDF')
        bs.inputs['Base Color'].default_value=(*color,1)
        bs.inputs['Roughness'].default_value=.84
        data.materials.append(material)
    for face,slot in zip(data.polygons,slots):
        face.material_index=slot
    data.update()
    return data


def plant_garden(out,parent):
    rng=random.Random(278)
    for size,locations in [(8,[(-14.6,4,.82),(-12.1,9,.69),(-20,13,1.1),(-16,12,1.08),(-10.6,11,.78),(19,-7,1.08),(27,-14,1.23),(25,-3,1.14),(20,-10,1.1),(26,-6,.93),(17,2,1.1),(28,13,1.3)]),
                           (.53,[(-8,-10.8,1.12),(-4.1,-10.8,1),(4.1,-10.8,.96),(9,-10.8,1),(-16,-12,1.5),(5,-13.6,.86)])]:
        palm=coconut('Coconut palm' if size>1 else 'Cycad',size,3 if size>1 else 1.1,rng)
        for x,y,scale in locations:
            o=bpy.data.objects.new(palm.name,palm)
            bpy.context.collection.objects.link(o)
            o.parent=parent
            o.location=(x,y,.6 if size<1 and y==-10.8 else 0)
            o.rotation_euler.z=rng.random()*math.tau
            o.scale=(scale,)*3

    # Select a single lightweight mesh per species and instance it across beds.
    def plant(asset, indices, positions):
        src=out/'assets'/'garden'/asset/(asset+'.gltf')
        bpy.ops.import_scene.gltf(filepath=str(src),import_pack_images=False)
        imported=list(bpy.context.selected_objects)
        chosen=[sorted(imported,key=lambda ob: ob.name)[i] for i in indices]
        bounds=[o.matrix_world@Vector(p) for o in chosen for p in o.bound_box]
        lo=Vector([min(v[k] for v in bounds) for k in range(3)])
        hi=Vector([max(v[k] for v in bounds) for k in range(3)])
        origin=Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z))
        for ob in chosen:
            data=ob.data
            data.transform(ob.matrix_world)
            for v in data.vertices:
                v.co=(v.co-origin)/max(.001,hi.z-lo.z)
            for m in data.materials:
                if m.name.startswith('Garden '): continue
                m.name='Garden '+m.name
                nt=m.node_tree
                bs=nt.nodes.get('Principled BSDF')
                for socket in ('Normal','Metallic','Roughness'):
                    for link in list(bs.inputs[socket].links): nt.links.remove(link)
                bs.inputs['Roughness'].default_value=.79
                bs.inputs['Metallic'].default_value=0
                for tex in nt.nodes:
                    if tex.type=='TEX_IMAGE' and tex.image and tex.image.colorspace_settings.name=='sRGB':
                        tex.image.scale(256,256)
                        tex.image.pack()
            for i,(x,y,z,h) in enumerate(positions):
                obj=bpy.data.objects.new(asset,data)
                bpy.context.collection.objects.link(obj)
                obj.parent=parent
                obj.location=(x,y,z)
                obj.rotation_euler.z=2.4*i
                obj.scale=(h,)*3
        for obj in imported: bpy.data.objects.remove(obj,do_unlink=True)

    plant('anthurium_botany_01',[4],[(s*x,-10.7,.57,h) for s in (-1,1) for x,h in [(5.6,1.55),(8.8,1.15)]])
    plant('pachira_aquatica_01',[1,5],[(-10.7,-10.6,.05,2.3),(11,-8.5,.05,2.55),(-17,-9,0,3.1),(-17,-6,0,3.75),(12,-10,0,2.98),(12,-12,0,2.65)])
    plant('searsia_lucida',[6],[(-13,0,0,3.2),(12,-7,0,3.3),(16,-9,0,3),(-18,-6,0,3.5),(-15,-2,0,3.25),(-13,-1,0,3.85),(14,-11,0,3.6),(14,-13,0,2.8)])
    for i,asset in enumerate(['shrub_02','shrub_03']):
        plant(asset,[2],[(s*(12+rng.random()*5),-6+i*2-j*1.46,0,rng.uniform(1.15,2.1))
                         for s in (-1,1) for j in range(4) if s>0 or j<2] + [(rng.uniform(12,22), -12+rng.random()*10,0,rng.uniform(3.3,6.3)) for _ in range(8)]
              + [(-16+rng.random()*3,rng.uniform(-3,9),0,rng.uniform(3.2,5)) for _ in range(5)])
    for i,(asset,index) in enumerate([('periwinkle_plant',1),('flower_gazania',2),('flower_ursinia',4),
            ('flower_empodium',1),('flower_stinkkruid',2),('grass_medium_02',0),
            ('grass_bermuda_01',12),('crystalline_iceplant',6),('shrub_sorrel_01',3)]):
        beds=[]
        for s in (-1,1):
            for j in range(3):
                x=4.4+i*.645+rng.uniform(-.3,.3)
                beds.append((x*s,-14.05+rng.uniform(-.25,.5),.11,rng.uniform(.19,.42)))
            beds.append((s*(4+i*.7),-11.36,.56,rng.uniform(.29,.52)))
            beds.extend([(s*(4.38+i*.61),-13.1,.1,rng.uniform(.36,.6)),
                         (s*(4.1+i*.68),-10.25,.57,rng.uniform(.48,.88))])
            if asset in ('flower_empodium','periwinkle_plant','flower_gazania','shrub_sorrel_01'):
                beds.append((s*3.53+rng.uniform(-.13,.13),-9.46,.7+.32*1.58,rng.uniform(.27,.45)))
                beds.append((s*10.75+rng.uniform(-.2,.2),-10.17,.06+.54*1.58,rng.uniform(.48,.78)))
        plant(asset,[index],beds)
