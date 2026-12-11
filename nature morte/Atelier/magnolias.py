"""Blender 5.3, lancement en arrière-plan avec --factory-startup --python magnolias.py -- final"""
import bpy as b, sys, json, random
from math import *
from mathutils import Vector as V
from pathlib import Path
root=Path(__file__).resolve().parent
final=sys.argv[-1]=='final'
random.seed(43)
R=random.uniform
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
try:
 pref=b.context.preferences.addons['cycles'].preferences
 pref.compute_device_type='METAL';pref.refresh_devices()
 for d in pref.devices:d.use=d.type=='METAL'
 if any(d.use for d in pref.devices):s.cycles.device='GPU'
except Exception as e: print(e)
s.cycles.samples=80 if final else 6
s.cycles.use_denoising=True
s.cycles.max_bounces=7
s.cycles.adaptive_threshold=.019 if final else .09
s.cycles.sample_clamp_indirect=4
s.render.resolution_x=3840;s.render.resolution_y=2160
s.render.resolution_percentage=100 if final else 30
s.render.image_settings.file_format='PNG'
s.render.image_settings.color_depth='16' if final else '8'
s.render.filepath=str(root.parent/'Les Magnolias - 4K.png' if final else root/'essai.png')
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.world=b.data.worlds.new('Ambiance');s.world.use_nodes=True
s.world.node_tree.nodes.get('Background').inputs[0].default_value=(.105,.125,.15,1)
def collection(n):
 c=b.data.collections.new(n);s.collection.children.link(c);return c
vase,bouquet,fruit,coupe,studio=[collection(x) for x in ['01 • Porcelaine','02 • Magnolias','03 • Mandarines','04 • Coupe en laiton','05 • Atelier']]
def xyz(p):return V((p[0],-p[2],p[1]))
def obj(n,data,col,pos=(0,0,0)):
 o=b.data.objects.new(n,data);col.objects.link(o);o.location=pos;return o
def mesh(n,verts,faces,m,col,pos=(0,0,0),edges=[]):
 g=b.data.meshes.new(n);g.from_pydata(verts,edges,faces);g.update()
 if m:g.materials.append(m)
 g.polygons.foreach_set('use_smooth',[True]*len(faces))
 return obj(n,g,col,pos)
def shader(n,c,r=.42,metal=0):
 global nt,bs
 m=b.data.materials.new(n);m.use_nodes=True;nt=m.node_tree;bs=nt.nodes.get('Principled BSDF')
 bs.location=(400,320);nt.nodes.get('Material Output').location=(740,320)
 bs.inputs['Base Color'].default_value=(*c,1);bs.inputs['Roughness'].default_value=r;bs.inputs['Metallic'].default_value=metal
 m.diffuse_color=(*c,1);return m
def node(t,x,y):
 a=nt.nodes.new('ShaderNode'+t);a.location=(x,y);return a
def link(a,k,c,i):nt.links.new(a.outputs[k],c.inputs[i])
def noise(scale,x,y,detail=5):
 a=node('TexNoise',x,y);a.inputs['Scale'].default_value=scale;a.inputs['Detail'].default_value=detail;return a
def gradient(a,k,cols,x=-120,y=430):
 g=node('ValToRGB',x,y);link(a,k,g,0);r=g.color_ramp
 for i,(p,c) in enumerate(cols):
  e=r.elements[i] if i<2 else r.elements.new(p);e.position=p;e.color=(*c,1)
 link(g,0,bs,'Base Color');return g
def bump(a,k,strength,dist):
 u=node('Bump',68,-95);u.inputs['Strength'].default_value=strength;u.inputs['Distance'].default_value=dist;link(a,k,u,'Height');link(u,0,bs,'Normal')
def paint(name):
 a=node('TexImage',-410,470);a.image=b.data.images.load(str(root/(name+'.png')));a.image.pack();link(a,0,bs,'Base Color');return a
gold=shader('Or • poli',(.96,.54,.145),.209,1)
brass=shader('Laiton • martelé',(.67,.31,.072),.281,.92);bump(noise(270,-320,-20),0,.12,.001)
glaze=shader('Ivoire • bleu sous émail',(.89,.84,.72),.22);bs.inputs['Coat Weight'].default_value=.48;bs.inputs['Coat Roughness'].default_value=.125
img=paint('vase');bump(noise(342,-410,-10),0,.085,.00065)
# Cylindrical mapping independent of the topology of the screw modifier.
tc=node('TexCoord',-1660,420);sep=node('SeparateXYZ',-1430,410);link(tc,'Object',sep,0)
ang=node('Math',-1210,590);ang.operation='ARCTAN2';link(sep,0,ang,0);link(sep,1,ang,1)
u=node('Math',-970,580);u.operation='MULTIPLY_ADD';u.inputs[1].default_value=-1/tau;u.inputs[2].default_value=.5;link(ang,0,u,0)
v=node('Math',-970,306);v.operation='DIVIDE';v.inputs[1].default_value=3.2;link(sep,2,v,0)
comb=node('CombineXYZ',-730,480);link(u,0,comb,0);link(v,0,comb,1);link(comb,0,img,0)
def revolution(name,profile,m,col,center,sub=2):
 o=mesh(name,[(r,0,z) for r,z in profile],[],m,col,center,[(i,i+1) for i in range(len(profile)-1)])
 screw=o.modifiers.new('Tournage • 360°','SCREW');screw.axis='Z';screw.steps=96;screw.render_steps=192;screw.use_merge_vertices=True;screw.use_smooth_shade=True;screw.use_normal_flip=True
 if sub:
  sm=o.modifiers.new('Finition','SUBSURF');sm.levels=2;sm.render_levels=sub
 return o
def ring(center,z,r,d,col):
 return revolution('Filet doré',[(r+d*cos(tau*i/16),z+d*sin(tau*i/16)) for i in range(17)],gold,col,center,0)
base=(-.72,0,0)
pot=revolution('Vase • profil éditable',[(0,0),(.55,0),(.59,.015),(.59,.075),(.58,.12),(.54,.16),(.73,.34),(.96,.69),(1.068,1.12),(1.04,1.52),(.881,1.88),(.62,2.14),(.42,2.34),(.345,2.59),(.367,2.93),(.44,3.09),(.516,3.16),(.51,3.19),(.48,3.19),(.41,3.11),(.335,2.92),(.31,2.6),(.39,2.31),(.97,1.66),(.92,.8),(.46,.19),(0,.19)],glaze,vase,base,3)
for z,r,d in [(.055,.588,.019),(.13,.572,.011),(2.28,.473,.013),(2.47,.374,.012),(3.065,.441,.012),(3.18,.505,.022)]:ring(base,z,r,d,vase)
bp=(1.74,0,0)
revolution('Coupe • pied douche',[(0,0),(.52,0),(.54,.06),(.4,.1),(.31,.2),(.39,.24),(.64,.3),(.86,.42),(1.07,.62),(1.12,.73),(1.08,.72),(.98,.59),(.8,.46),(.56,.36),(0,.32)],brass,coupe,bp)
for z,r,d in [(.06,.512,.024),(.16,.35,.024),(.31,.65,.014),(.6,1.05,.014),(.71,1.105,.029)]:ring(bp,z,r,d,coupe)
def gn(o,name,params):
 global nt
 nt=b.data.node_groups.new(name,'GeometryNodeTree')
 for dr in ['INPUT','OUTPUT']:nt.interface.new_socket(name='Geometry',in_out=dr,socket_type='NodeSocketGeometry')
 for n,typ,val,mi,ma in params:
  sock=nt.interface.new_socket(name=n,in_out='INPUT',socket_type='NodeSocket'+typ);sock.default_value=val;sock.min_value=mi;sock.max_value=ma
 mod=o.modifiers.new(name,'NODES');mod.node_group=nt
 return nt.nodes.new('NodeGroupInput'),nt.nodes.new('NodeGroupOutput')
def geom(t,x,y):
 a=nt.nodes.new(t);a.location=(x,y);return a
beads=mesh('Perles • réglages',[],[],gold,coupe,(1.74,0,.656))
inp,out=gn(beads,'Frise perlée',[('Nombre','Int',88,8,180),('Rayon','Float',.033,.01,.09)])
inp.location=(-560,110);out.location=(520,50)
circle=geom('GeometryNodeMeshCircle',-330,170);circle.inputs['Radius'].default_value=1.088;link(inp,1,circle,'Vertices')
ico=geom('GeometryNodeMeshIcoSphere',-330,-80);ico.inputs['Subdivisions'].default_value=3;link(inp,2,ico,'Radius')
gmat=geom('GeometryNodeSetMaterial',-100,-100);gmat.inputs['Material'].default_value=gold;link(ico,0,gmat,0)
inst=geom('GeometryNodeInstanceOnPoints',150,130);link(circle,0,inst,0);link(gmat,0,inst,'Instance');link(inst,0,out,0)
def oval(n,p,scale,m,col,detail=16):
 import bmesh
 g=b.data.meshes.new(n);bm=bmesh.new();bmesh.ops.create_uvsphere(bm,u_segments=detail,v_segments=detail//2,radius=1);bm.to_mesh(g);bm.free()
 o=obj(n,g,col,p);o.scale=scale;g.materials.append(m);g.polygons.foreach_set('use_smooth',[True]*len(g.polygons));return o
def stem(points,r,m,col,tip=.34):
 g=b.data.curves.new('Courbe','CURVE');g.dimensions='3D';g.bevel_depth=r;g.bevel_resolution=3;g.use_fill_caps=True
 curve=g.splines.new('BEZIER');curve.bezier_points.add(len(points)-1)
 for i,(pt,p) in enumerate(zip(curve.bezier_points,points)):
  pt.co=p;pt.handle_left_type=pt.handle_right_type='AUTO';pt.radius=1-(1-tip)*i/(len(points)-1)
 g.materials.append(m);return obj('Ramure',g,col)
def surface(n,arrays,m,col,pos):
 verts=[];faces=[];colors=[]
 for nx,ny,fn in arrays:
  for j in range(ny+1):
   for i in range(nx+1):
    p,c=fn(i/nx*2-1,j/ny);k=len(verts);verts.append(p);colors.extend((*c,1))
    if i*j:faces.append((k-nx-2,k-nx-1,k,k-1))
 o=mesh(n,verts,faces,m,col,pos)
 a=o.data.color_attributes.new(name='Teinte',type='FLOAT_COLOR',domain='POINT');a.data.foreach_set('color',colors)
 sub=o.modifiers.new('Courbure','SUBSURF');sub.levels=1;sub.render_levels=1
 thick=o.modifiers.new('Épiderme','SOLIDIFY');thick.thickness=.002;thick.offset=0
 return o
def botanical(name,c,rough,w):
 m=shader(name,c,rough);a=node('VertexColor',-355,420);a.layer_name='Teinte';link(a,0,bs,'Base Color')
 bs.inputs['Subsurface Weight'].default_value=w;bs.inputs['Subsurface Scale'].default_value=.014
 bump(noise(148,-365,-40,3),0,.09,.0005)
 return m
silk=botanical('Pétales • rose de nacre',(.98,.73,.68),.38,.22)
leafmat=botanical('Feuillage • nervures',(.039,.145,.026),.34,.08)
bark=shader('Bois de magnolia',(.14,.044,.02),.67)
a=noise(12,-500,220);gradient(a,0,[(.22,(.023,.008,.004)),(.78,(.225,.083,.045))]);bump(a,0,.49,.017)
olive=shader('Calyce',(.14,.21,.029))
pollen=shader('Pollen • safran',(.99,.434,.029),.58)
core=shader('Pistil',(.43,.128,.018))
def leaf(p,d,l,col=bouquet):
 q=V(d).normalized().to_track_quat('Z','Y')
 twist=R(-1.27,1.27);bend=R(-.26,.17)
 from mathutils import Quaternion
 q=q@Quaternion((0,0,1),twist)
 def fn(x,y):
  w=.214*sin(pi*y)**.77
  z=l*(bend*y*y+w*(.38*abs(x)+.4*x*sin(y*5)+.07*sin(14*y)))
  c=V((.024,.093,.017))*(.48+.65*y+.2*max(0,cos(y*78-abs(x)*6))**4)
  if abs(x)<.01:c=V((.193,.29,.047))
  return q@V((x*w*l,z,y*l)),c
 surface('Feuille',[(20,44,fn)],leafmat,col,p)
def petal(k,i,L,start,op):
 a=start+i*pi/2+k*2.39
 ang=([1.37,.91,.48][k]+R(-.2,.2))*op
 sz=L*R(.91,1.11)*(1-.105*k);width=R(.30,.422)*(.61 if op<.4 else 1);twist=R(-.18,.18)
 rose=V((.55,.062,.13) if k==0 else (.79,.17,.22));tip=V((1,.81,.706) if R(0,1)<.45 else (1,.932,.817))
 def fn(x,y):
  w=sin(pi*y**1.28)**.61*width;angle=ang*(.68+.46*y)+twist*x*y*sin(pi*y)
  r=.034+sin(angle)*y-w*x*x*.53+.055*sin(pi*y)+.012*y*y*sin(7*x+a)*w
  z=cos(angle)*y+.045*sin(y*pi)+.026*y*x*w
  c=rose.lerp(tip,min(1,y**.74*1.35+.08*x*x))*(.68+.33*y+.09*x*x)*(1+.031*sin(x*38+y*5))
  return sz*V((cos(a)*r-sin(a)*x*w,sin(a)*r+cos(a)*x*w,z)),c
 return (24,28,fn)
bloomgroup=None
def bloom(p,d,L,op):
 global bloomgroup
 q=d.normalized().to_track_quat('Z','Y');start=R(0,tau)
 oval('Réceptacle',p,(.135*L,)*3,olive,bouquet)
 o=surface('Magnolia • corolle', [petal(k,i,L,start,op) for k in range(3) for i in range(4)],silk,bouquet,p)
 o.rotation_mode='QUATERNION';o.rotation_quaternion=q
 if bloomgroup is None:
  inp,out=gn(o,'Floraison',[('Ouverture','Float',1,.26,1.6),('Hauteur','Float',1,.6,1.6)])
  bloomgroup=nt;inp.location=(-500,130);out.location=(320,90)
  v=geom('ShaderNodeCombineXYZ',-241,-68);link(inp,1,v,0);link(inp,1,v,1);link(inp,2,v,2)
  tr=geom('GeometryNodeTransform',30,120);link(inp,0,tr,0);link(v,0,tr,'Scale');link(tr,0,out,0)
 else:o.modifiers.new('Floraison','NODES').node_group=bloomgroup
 if op>.5:
  o=oval('Gynécée',p+q@V((0,0,.206*L)),(.118*L,.118*L,.154*L),core,bouquet,24)
  o.rotation_mode='QUATERNION';o.rotation_quaternion=q
  for i in range(69):
   h=i/69;a=i*2.4;r=(.136-.09*h)*L
   o=oval('Étamine',p+q@V((r*cos(a),r*sin(a),L*(.126+h*.24))),(.017*L,.017*L,.067*L),pollen,bouquet,10)
   o.rotation_mode='QUATERNION';o.rotation_quaternion=q@V((.68*cos(a),.68*sin(a),1)).to_track_quat('Z','Y')
for i,(arr,d,L,op) in enumerate(json.loads((root/'ramures.json').read_text())):
 pts=list(map(xyz,arr));stem(pts,.063 if i<3 else .036,bark,bouquet)
 bloom(pts[-1],xyz(d),L,op)
 for j in range(3):
  p=pts[-1].lerp(pts[-2],R(.17,.8))
  leaf(p,(R(-1,1),R(-.64,.64),R(-.92,.62)),R(.42,.82))
for p,d in [([-.45,3.54,.02],[-1,-1,1]),([.64,4.01,.22],[.2,1,-.5]),([-.14,4.52,-.18],[1,.27,0]),([-1.42,3.94,.04],[-1,-.86,.36]),([-.86,3.42,.12],[-.96,-.24,.45])]:
 leaf(xyz(p),xyz(d),.84)
for x,z,a,l in [(-.94,1.52,1,.53),(1.45,1.78,-1,.49),(1.96,1.57,1.7,.33),(-3.25,.84,-1,.37),(.12,1.66,2,.34)]:
 def fallen(u,v):
  w=sin(pi*v)**.64
  return (u*w*.19,-l*v,.003+.063*u*u*w+.072*v**4),V((.6,.078,.147)).lerp(V((1,.82,.71)),w)
 o=surface('Pétale tombé',[(16,24,fallen)],silk,bouquet,(x,-z,0));o.rotation_euler.z=a
peel=shader('Zeste • glandes à huile',(.96,.186,.004),.415)
bs.inputs['Subsurface Weight'].default_value=.085;bs.inputs['Subsurface Scale'].default_value=.018
a=noise(12,-530,370);gradient(a,0,[(.19,(.82,.105,.001)),(.78,(1,.277,.005))])
cells=node('TexVoronoi',-451,-65);cells.inputs['Scale'].default_value=94
bump(cells,0,.33,.0037)
def orange(x,z,y,r,green=False):
 z=max(z,r*.89) if z>.55 else r*.89
 p=V((x,-y,z));o=oval('Mandarine',p,(r,r,r*.936),peel,fruit,112)
 for v in o.data.vertices:
  u=v.co;a=atan2(u.y,u.x);h=hypot(u.x,u.y)
  u*=1+.012*sin(9*a)*h+.006*sin(22*u.z)*sin(8*a)*h+.002*R(-1,1)
  u.z*=1-.106*exp(-32*h*h)
 o.location.z=max(z,-min(v.co.z for v in o.data.vertices)*o.scale.z)
 q=o.location+V((0,0,r*.843))
 oval('Calyce',q,(.056,.056,.03),olive,fruit)
 for i in range(6):
  a=i*pi/3;oval('Sépale',q+V((.045*cos(a),.045*sin(a),.002)),(.066,.022,.013),olive,fruit).rotation_euler.z=a
 if green:
  stem([q,q+V((-.06,0,.08)),q+V((-.16,-.02,.12))],.02,bark,fruit,.67)
  leaf(q+V((-.105,0,.106)),(-1,-.35,-.3),.76,fruit);leaf(q,(.9,.2,.26),.52,fruit)
for args in [(1.24,.806,.07,.45),(2.05,.837,.38,.48,True),(2.18,.846,-.46,.46),(1.49,.86,-.59,.41),(1.69,1.54,-.17,.43,True),(-2.39,.466,.49,.5,True),(-2.84,.39,-.18,.42),(2.94,.37,.77,.396)]:orange(*args)
p=(.66,-1.31,.426)
half=revolution('Demi-fruit',[(.426*sin(i*pi/64),-.426*cos(i*pi/64)) for i in range(33)],peel,fruit,p,1);half.rotation_euler.x=.8
pulp=shader('Pulpe • quartiers',(.98,.42,.015),.31);a=paint('citrus')
tc=node('TexCoord',-722,470);link(tc,'Generated',a,0);bump(a,0,.51,.008)
bs.inputs['Subsurface Weight'].default_value=.14;bs.inputs['Subsurface Scale'].default_value=.016
o=oval('Quartiers',p,(.426,.426,.009),pulp,fruit,128);o.rotation_euler.x=.8
wood=shader('Noyer • fil ondulé',(.116,.05,.024),.375)
tc=node('TexCoord',-1240,260);mp=node('Mapping',-1020,255);mp.inputs['Scale'].default_value=(2,27,6);link(tc,'Generated',mp,0)
a=noise(7,-656,263,7);a.inputs['Distortion'].default_value=.82;link(mp,0,a,0)
gradient(a,0,[(.216,(.022,.006,.003)),(.715,(.154,.052,.022)),(.48,(.075,.022,.01)),(.54,(.093,.028,.011))]);bump(a,0,.15,.003)
o=revolution('Table • noyer',[(0,-1.8),(10.2,-1.8),(10.2,-.08),(10.19,-.016),(10.14,0),(0,0)],wood,studio,(0,0,0),0);o.rotation_euler.z=.22
wall=shader('Enduit • vert de gris',(.025,.083,.086),.9)
a=noise(12,-564,290,8);gradient(a,0,[(.275,(.008,.03,.044)),(.74,(.055,.164,.152))]);bump(noise(670,-440,-52,4),0,.38,.016)
mesh('Fond peint',[(-25,0,-15),(25,0,-15),(25,0,15),(-25,0,15)],[(0,1,2,3)],wall,studio,(0,11,4))
def aim(o,t):o.rotation_euler=(V(t)-o.location).to_track_quat('-Z','Y').to_euler()
def area(n,p,t,w,h,energy,color):
 a=b.data.lights.new(n,'AREA');a.shape='RECTANGLE';a.size=w;a.size_y=h;a.energy=energy;a.color=color
 o=obj(n,a,studio,p);aim(o,t)
area('Fenêtre • gauche',(-5,-4,8),(0,0,2.4),3.7,5.1,1160,(1,.869,.738))
area('Réflecteur • froid',(4,-4.5,4.7),(0,0,2),2.3,4.5,264,(.69,.82,1))
area('Contre-jour • miel',(2.4,3.8,7.5),(0,0,2.9),3.3,2,1090,(1,.742,.483))
area('Lavis sur le fond',(-5,6.6,5),(-4,11,3.5),4,5,312,(.61,.91,1))
cam=obj('Chambre • 42 mm',b.data.cameras.new('Objectif'),studio,(0,-15.6,5.65));cam.data.lens=42;aim(cam,(0,0,2.83));s.camera=cam
cam.data.dof.use_dof=True;cam.data.dof.focus_distance=15.72;cam.data.dof.aperture_fstop=1.65
for screen in b.data.screens:
 for area in screen.areas:
  if area.type=='VIEW_3D':
   space=area.spaces.active;space.region_3d.view_perspective='CAMERA';space.overlay.show_overlays=False;space.shading.color_type='MATERIAL'
if final:
 for f in [Path(__file__),root/'motifs.cjs',root/'ramures.json',root.parent/'main.js']:
  text=b.data.texts.new(f.name);text.write(f.read_text())
 b.context.view_layer.objects.active=pot;pot.select_set(True)
 b.ops.wm.save_as_mainfile(filepath=str(root.parent/'Les Magnolias.blend'),compress=True)
import time
last_log=0
def progress(*args):
 global last_log
 if time.time()-last_log>15:
  print('Cycles',str(args)[-100:],flush=True);last_log=time.time()
b.app.handlers.render_stats.append(progress)
b.ops.render.render(write_still=True)
