import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from inspect_base import *
import bpy as b,mathutils,random
from mathutils import Vector,Quaternion,Matrix
from math import *
from collections import defaultdict
from pathlib import Path
C=Vector
def xyz(p):return C((p[0],-p[2],p[1]))
random.seed(72)
R=random.uniform
def sat(a):return min(1,max(0,a))
def lerp(a,b,t):return a+(b-a)*t
def gauss(t):return exp(-t*t)
def smooth(t):return sat(t)**2*(3-2*sat(t))
def blend(c1,c2,t):return [lerp(a,b,sat(t)) for a,b in zip(c1,c2)]
b.ops.wm.read_factory_settings(use_empty=True)
sc=b.context.scene;sc.render.fps=24;sc.frame_start=1;sc.frame_end=121
sc.render.resolution_x=576;sc.render.resolution_y=1024
motion=json.load(open('../V1/motion.json'))['frames']
def collection(n):
 co=b.data.collections.new(n);sc.collection.children.link(co);return co
char=collection('01 • Personnage');clothes=collection('02 • Couture');locks=collection('03 • Chevelure');props=collection('04 • Bijoux');room=collection('05 • Chambre')
def obj(n,data,coll):
 o=b.data.objects.new(n,data);coll.objects.link(o);return o
def mat(n,col,rough=.52,metal=0,paint=False):
 m=b.data.materials.new(n);m.use_nodes=True;m.diffuse_color=(*col,1)
 bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*col,1);bs.inputs['Roughness'].default_value=rough;bs.inputs['Metallic'].default_value=metal
 if paint:
  attr=m.node_tree.nodes.new('ShaderNodeVertexColor');attr.layer_name='Pigment';attr.location=(-460,140);m.node_tree.links.new(attr.outputs[0],bs.inputs[0])
 return m
skin=mat('Carnation',(.57,.29,.19),.52,0,True)
fabric=mat('Crêpe noir',(.012,.009,.014),.61,0,True)
border=mat('Passepoil',(.018,.012,.02),.39)
hair=mat('Brun espresso',(.018,.01,.009),.39,0,True)
gold=mat('Or blanc',(.86,.7,.53),.24,.82)
gem=mat('Cristal',(.9,.89,.95),.12,.46)
lash=mat('Cils',(.011,.005,.004),.55)
eye=mat('Iris • noisette',(.6,.5,.44),.27,0,True)
# Bind a compact rig to the original anatomical weights.
arm=obj('V2 • Armature',b.data.armatures.new('Squelette'),char)
b.context.view_layer.objects.active=arm;arm.select_set(True);b.ops.object.mode_set(mode='EDIT')
joints={}
def joint(name,p,t,parent=None):
 bo=arm.data.edit_bones.new(name);bo.head=xyz(p);bo.tail=xyz(t)
 if parent:bo.parent=arm.data.edit_bones[parent]
 joints[name]=(C(p),C(t),parent)
joint('Root',(0,.833,.024),(0,1.04,.012))
joint('Torso',(0,.833,.024),(0,1.34,.01),'Root')
joint('Head',(0,1.369,.012),(0,1.565,.045),'Torso')
for suffix in ['.L','.R']:
 def ref(k):return bone(k+suffix)
 for short,long,parent in [('Arm','upperarm','Torso'),('Fore','lowerarm','Arm'+suffix),('Thigh','upperleg','Root'),('Shin','lowerleg','Thigh'+suffix)]:
  joint(short+suffix,ref(long+'01')[0],ref(long+'02')[1],parent)
 joint('Hand'+suffix,ref('wrist')[0],ref('finger3-1')[0],'Fore'+suffix)
 joint('Foot'+suffix,*ref('foot'),'Shin'+suffix)
 for k in range(1,6):
  for m in range(1,4):
   joint(f'D{k}{m}'+suffix,*ref(f'finger{k}-{m}'),('Hand' if m==1 else f'D{k}{m-1}')+suffix)
b.ops.object.mode_set(mode='OBJECT')
def match(n):
 suf=n[-2:]
 for k,t in [('upperarm','Arm'),('lowerarm','Fore'),('upperleg','Thigh'),('lowerleg','Shin'),('toe','Foot'),('foot','Foot'),('wrist','Hand'),('metacarpal','Hand')]:
  if n.startswith(k):return t+suf
 if n.startswith('finger'):return 'D'+n[6]+n[8]+suf
 if n.startswith(('pelvis','root','spine05','spine04')):return 'Root'
 if n.startswith(('shoulder','clavicle','spine','breast','neck01')):return 'Torso'
 return 'Head'
W=defaultdict(lambda:defaultdict(float))
for name,rows in weights.items():
 for i,w in rows:W[i][match(name)]+=w
def mesh(name,verts,faces,material,coll,bind=None,colors=None,sub=0):
 g=b.data.meshes.new(name);g.from_pydata([xyz(u) for u in verts],[],faces);g.update()
 o=obj(name,g,coll);g.materials.append(material);g.polygons.foreach_set('use_smooth',[True]*len(faces))
 if colors is not None:
  at=g.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT')
  at.data.foreach_set('color',np.column_stack([colors,np.ones(len(colors))]).astype('f').ravel())
 if sub:
  mod=o.modifiers.new('Surface','SUBSURF');mod.levels=mod.render_levels=sub
 if bind is not None:
  groups={}
  if isinstance(bind,str):o.vertex_groups.new(name=bind).add(list(range(len(verts))),1,'REPLACE')
  else:
   for i,mp in enumerate(bind):
    total=sum(mp.values())
    for key,weight in mp.items():
     if weight<.0001:continue
     if key not in groups:groups[key]=o.vertex_groups.new(name=key)
     groups[key].add([i],weight/total,'REPLACE')
  o.parent=arm;o.modifiers.new('Peau','ARMATURE').object=arm
 return o
def grid(nx,ny):
 return [(j*nx+i,j*nx+(i+1)%nx,(j+1)*nx+(i+1)%nx,(j+1)*nx+i) for j in range(ny-1) for i in range(nx)]
def tube(verts,faces,cols,pts,widths,col,N=7):
 start=len(verts);u=C((1,0,0))
 for j,q in enumerate(pts):
  z=(C(pts[min(j+1,len(pts)-1)])-C(pts[max(0,j-1)])).normalized()
  if abs(z.dot(u))>.99:u=C((0,0,1))
  y=z.cross(u).normalized();u=y.cross(z).normalized()
  for m in range(N):
   a=tau*m/N;verts.append(C(q)+float(widths[j])*(cos(a)*u+sin(a)*y));cols.append(col)
 faces.extend([tuple(start+l for l in f) for f in grid(N,len(pts))])
def ellipsoid(n,origin,d,material,coll,binding,colorfn=None,N=32,M=18):
 vertices=[];colors=[]
 for j in range(M+1):
  a=pi*(j/M-.5)
  for i in range(N):
   t=tau*i/N;pos=C((sin(t)*cos(a)*d[0],sin(a)*d[1],cos(t)*cos(a)*d[2]))
   vertices.append(pos+C(origin))
   if colorfn:colors.append(colorfn(*pos))
 return mesh(n,vertices,grid(N,M+1),material,coll,binding,colors if colorfn else None)
# Personalised contours, makeup and morph targets in rest space.
bodyFaces=[]
for face in fs['body']:
 x,y,z=v[face].mean(axis=0)
 if (.668<y<1.192 and abs(x)<.197 and not any('Arm'+side in W[face[0]] for side in ['.L','.R'])):continue
 bodyFaces.append(face)
ids=sorted(set(sum((list(face) for face in []),[]))|{i for face in bodyFaces for i in face})
lookup={i:j for j,i in enumerate(ids)}
tones=np.load("assets/tones.npy")
verts=[];colors=[];blink=[];smile=[];talk=[]
for i in ids:
 x,y,z=v[i];xx=abs(x);face=smooth((z-.081)/.042)*smooth((y-1.383)/.02)
 lip=gauss((y-1.436)/.012)*gauss((xx/.025)**2)*face
 nose=gauss((y-1.467)/.018)*gauss(xx/.016)*face
 jaw=gauss((y-1.408)/.037)*face
 x*=1-.078*jaw+.045*gauss((y-1.48)/.048)*face-.083*nose
 z+=.001*lip-.003*nose+.002*jaw
 y+=.0018*face*gauss((y-1.438)/.012)*gauss(xx/.011)
 y+=.002*face*gauss((y-1.497)/.018)*(xx-.028)/.017
 c=(.515,.263,.165)
 if y>1.38:
  c=blend(c,(.68,.383,.253),face*.73)
  c=blend(c,(.59,.138,.117),.30*gauss((y-1.476)/.015)*gauss((xx-.039)/.023)*face)
  c=blend(c,(.162,.041,.025),.44*gauss((y-1.505)/.009)*gauss((xx-.031)/.022)*face)
  c=blend(c,(.48,.113,.108),face*smooth((z-.134)/.006)*gauss(((y-1.437)/.011)**2)*gauss((xx/.024)**4))
  c=blend(c,(.161,.035,.018),face*gauss((y-1.437)/.0024)*gauss((xx/.021)**4))
  c=blend(c,(.042,.016,.011),face*gauss((y-1.5)/.0027)*gauss(((xx-.029)/.015)**4))
 if y>1.392 and face>.01:
  # Transfer pigment once, using anatomical anchors. Never sampled during playback.
  yy=float(np.interp(y,[1.392,1.411,1.429,1.436,1.445,1.469,1.498,1.521,1.565],[449,425,408,397,382,358,317,284,231]))
  px=round(x*(1195 if y>1.47 else 1240)+269+(y-1.447)*46)
  py=round(yy+37*x)
  rgb=tones[max(0,min(231,py-230)),max(0,min(161,px-190))].astype(float)
  amount=face*.7*smooth((.057-xx)/.016)*smooth((1.565-y)/.023)*smooth((y-1.392)/.012)
  ratio=np.minimum(1.59,np.maximum(.23,(rgb/[.68,.478,.38])**1.7))
  c=blend(c,np.array(c)*ratio,amount)
  c=blend(c,(.17,.048,.027),face*.38*gauss((y-1.502)/.009)*gauss((xx-.035)/.021))
  c=blend(c,(.58,.174,.14),.45*lip)
 if .5<y<.703 and abs(x)<.205:
  fac=smooth((y-.514)/.106)
  x*=1-.09*fac
  z=.047+(z-.047)*(1-.105*fac)
 verts.append((x,y,z));colors.append(c)
 blink.append((0,(1.496-y)*.97*gauss(((y-1.498)/.009)**2)*gauss(((xx-.028)/.015)**2)*face,.001*face*gauss((y-1.5)/.006)))
 smile.append((x*.135*lip,.006*gauss((xx-.021)/.013)*gauss((y-1.437)/.017)*face,-.002*lip))
 talk.append((0,-.005*gauss((y-1.424)/.023)*smooth((1.439-y)/.004)*face,0))
body=mesh('Anatomie • visage et corps',verts,[[lookup[i] for i in face] for face in bodyFaces],skin,char,[W[i] for i in ids],colors,1)
body.shape_key_add(name='Basis')
for name,delta in [('Paupières',blink),('Sourire',smile),('Lèvres',talk)]:
 key=body.shape_key_add(name=name)
 for q,d in zip(key.data,delta):q.co+=xyz(d)
def iris(x,y,z):
 r=hypot(x,y)
 if r>.00585 or z<0:return (.725,.64,.59)
 if r<.003:return (.008,.004,.004)
 a=.48+.22*sin(atan2(y,x)*47)+.25*sin(r*1600)
 return blend((.026,.009,.003),(.19,.066,.018),a*sat((.0064-r)/.0012))
from mathutils.bvhtree import BVHTree
bvh=BVHTree.FromPolygons([C(p) for p in verts],[[lookup[i] for i in f] for f in bodyFaces])
def surface(x,y):
 hit=bvh.ray_cast(C((x,y,.26)),C((0,0,-1)))[0]
 return hit.z if hit else .125
def eyePos(x,t):
 yy=1.496+.00086*x+(1-x*x)*(.00485*t+.0009)
 return yy,.1325-.005*x*x-.002*x-.0017*t*t
for sign in [-1,1]:
 vv=[];cc=[];ff=[]
 for j in range(23):
  for m in range(69):
   x=m/34-1;t=j/11-1;y,z=eyePos(x,t)
   dx=x*.015;dy=y-1.4976
   vv.append((sign*(.031+dx),y,z))
   rg=iris(dx,dy,1)
   if hypot(dx+.0016*sign,dy-.0018)<.001:rg=(1,.99,.97)
   cc.append([v0*(1-.38*max(0,t)**2) for v0 in rg])
   q=len(vv)-1
   if m*j:ff.append([q-70,q-69,q,q-1])
 shell=mesh('Regard',vv,ff,eye,char,'Head',cc)
 shell.shape_key_add(name='Basis')
 key=shell.shape_key_add(name='Clignement')
 for q,(x,y,z) in zip(key.data,vv):q.co=xyz((x,1.495+.0017*(abs(x)-.031)/.015,z-.007))
 for ii,entry in enumerate(motion):
  feat=entry['face'];key.value=sat((.042-(feat[145*3+1]-feat[159*3+1])/entry['profile'][0])*46)
  key.keyframe_insert('value',frame=ii+1)
 ellipsoid('Œil',(sign*.0301,1.498,.1114),(.0153,.0155,.01572),eye,char,'Head',iris,96,60)
 ellipsoid('Éclat',(sign*.0301-.002,1.499,.1332),(.00082,.00082,.00048),gem,char,'Head')
ellipsoid('Bouche',(0,1.436,.132),(.021,.007,.004),lash,char,'Head')
# Brows, lashes and strand paths.
def cubic(points,count):
 a=np.array(points);p=np.vstack((a[0],a,a[-1]));out=[]
 for v0 in np.linspace(0,len(a)-1-.00001,count):
  j=int(v0);t=v0-j;l,x,y,r=p[j:j+4]
  out.append(C(.5*((2*x)+(-l+y)*t+(2*l-5*x+4*y-r)*t*t+(-l+3*x-3*y+r)*t**3)))
 return out
def strandset(n,lines,m=hair,col=locks,parent='Head',sides=6):
 a=[];f=[];c=[]
 for points,width,color in lines:tube(a,f,c,points,width,color,sides)
 return mesh(n,a,f,m,col,parent,c if m==hair else None)
lines=[]
for sg in [-1,1]:
 for j in range(85):
  a=R(0,.82);h=R(-.00195,.00195)
  pts=[]
  for t in np.linspace(a,min(1,a+.234),6):
   x=.012+.039*t;y=1.518+h+.0046*sin(t*3.35)-.001*t
   z=surface(sg*x,y)+.00085
   pts.append((sg*x,y,z))
  lines.append((pts,[.00028,.00049,.00055,.00044,.00026,.00004],(.026,.012,.008)))
 for j in range(48):
  t=j/47;x=.016+.03*t;y,z=eyePos(t*2-1,1)
  lines.append(([(sg*x,y,z),(sg*(x+.0009),y+.001,z+.002),(sg*(x+.001+t*.002),y+.0017+.001*t,z+.004)], [.00056,.00034,.00004],(.009,.004,.004)))
 for k in [-1,1]:
  pts=[]
  for t in np.linspace(-1,1,39):
   y,z=eyePos(t,k)
   pts.append((sg*(.031+t*.015),y,z+.00015))
  lines.append((pts,[.00076 if k>0 else .00031]*39,(.014,.005,.004)))
strandset('Sourcils et cils',lines)
def mantle(a,u,side):
 # A parting sweeping from crown into curtains behind the shoulders.
 front=cos(a);ratio=sin(a)
 cap=.46
 if u<cap:
  t=u/cap;phi=t*pi*.5
  return C((side*(.00045+.092*ratio*sin(phi)),1.492+.127*cos(phi)+.012*sin(t*pi*1.6)*ratio,.039+.112*front*sin(phi)))
 t=(u-cap)/(1-cap)
 w=.092+.011*sin(6*t)+.024*t*t
 return C((side*w*ratio,1.492-.316*t,.039+.112*front-.071*smooth(t*1.83)-.007*t))
for sg in [-1,1]:
 # Volumetric underlayer closed in the back.
 nx=68;ny=54;vs=[];fc=[];co=[]
 for j in range(ny):
  t=j/(ny-1)
  for i0 in range(nx):
   a=lerp(.915,pi+.035,i0/(nx-1));q=mantle(a,t,sg);q.x*=.962;q.z-=.005
   q.y+=.031*(t**8)*sin(3*a+sg)
   vs.append(q);co.append((.012,.006,.005))
   k=len(vs)-1
   if i0*j:fc.append([k-nx-1,k-nx,k,k-1])
 under=mesh('Masse capillaire',vs,fc,hair,locks,'Head',co)
 thick=under.modifiers.new('Densité','SOLIDIFY');thick.thickness=.008;thick.offset=0
 lines=[]
 for j in range(225):
  a=R(.896,pi+.062);ph=R(0,tau);offset=R(-.004,.006);length=R(.862,1.067)
  pts=[];width=[]
  for u in np.linspace(.002,length,32):
   t=max(0,(u-.43)/.57)
   p=mantle(a+.036*sin(ph+12*u)*t,u,sg)
   p.x+=sg*(offset*sin(u*3.8)+t*.008*sin(12*u+ph))
   p.z+=offset*cos(a)+.008*t*sin(16*u+ph)
   p.y+=offset*(1-u)*1.3+.003
   pts.append(p);width.append((.0035 if j<130 else .00085)*(.5+sin(u*pi)*.55)*(.15+.85*sat((length-u)*7)))
  m=R(.48,1.95)
  lines.append((pts,width,(.021*m,.011*m,.009*m)))
 # Front locks drape around the temples and expose part of the ear.
 for j in range(104):
  t=R(0,1);a=R(-.008,.008);length=R(-.04,.061);w=R(-.004,.004)
  path=[(.0001,1.554+t*.064,.135-.078*t),(.021,1.57+.034*t+a,.138-.041*t),(.055+w,1.555+t*.029+a,.121-.037*t),(.073+w,1.519+a,.094-.053*t),(.079+w,1.466+a,.056-.046*t),(.081+w,1.413,.038-.055*t),(.084+a,1.365,.04-.08*t),(.089+a,1.326,.008-.066*t),(.11+a,1.278+length*.4,-.067-.02*t),(.126+a,1.219+length,-.086-.014*t)]
  pts=cubic([(sg*x,y,z) for x,y,z in path],34)
  widths=[(.003 if j<57 else .00068)*(.34+.68*sin(pi*u)**.5)*sat((1-u)*6) for u in np.linspace(0,1,len(pts))]
  m=R(.42,1.94);lines.append((pts,widths,(.024*m,.012*m,.009*m)))
 for j in range(54):
  t=R(0,1);a=R(-.012,.013);ph=R(0,6.28)
  path=[(.017,1.563+t*.036,.133-.033*t),(.062+a*.4,1.552+t*.015,.115),(.071+a,1.516,.115-.04*t),(.076+a,1.465,.104-.062*t),(.071+a,1.409,.093-.036*t),(.088+a,1.356,.077-.029*t),(.105+a,1.325,.038),(.129+a,1.295,.027)]
  pts=cubic([(sg*x,y,z) for x,y,z in path],42)
  for n,pt in enumerate(pts):pt.x+=.003*sin(n*.36+ph)
  lines.append((pts,[.00045*sat((40-j)/13)+.00003 for j in range(42)],(.031,.014,.009)))
 strandset('Mèches • '+str(sg),lines)
# Fitted strapless dress. Closed circular rows, centre-front dart, curved slit.
prof=[(.616,.193,.044,.139),(.649,.196,.043,.139),(.714,.204,.032,.136),(.77,.201,.023,.134),(.825,.189,.019,.124),(.886,.166,.027,.117),(.95,.139,.043,.105),(1.007,.122,.054,.096),(1.049,.119,.054,.092),(1.098,.131,.054,.097),(1.139,.149,.055,.113),(1.175,.161,.055,.131),(1.205,.16,.05,.129),(1.218,.158,.046,.121)]
from bisect import bisect
def radius(y):
 j=max(0,min(len(prof)-2,bisect([r[0] for r in prof],y)-1))
 return [lerp(a,d,(y-prof[j][0])/(prof[j+1][0]-prof[j][0])) for a,d in zip(prof[j],prof[j+1])]
def dress(a,t):
 c=cos(a);u=sin(a)
 hem=.621+.008*cos(3*a)+.068*sat(1-abs(a-.65)*4.65)**.73
 top=1.218+.013*gauss((abs(u)-.49)/.29)-.012*smooth(-c)
 y=lerp(hem,top,t);_,rx,zc,rz=radius(y)
 fold=.0022*sin(y*166+sin(a*4)*1.79)*gauss((y-1.0)/.084)*(.28+.7*abs(u))+.0015*sin(13*a+t*6)*(1-t)**3
 z=zc+c*(rz+fold)+.016*max(c,0)*gauss((abs(u)-.55)/.34)*gauss((y-1.177)/.052)
 return ((rx+fold)*u,y,z)
def torsoWeights(y):
 q=smooth((y-.866)/.22)
 return {'Root':1-q,'Torso':q}
D=[];Ws=[];Col=[];N=124;M=86
for j in range(M+1):
 for i in range(N):
  a=tau*i/N;t=j/M;p=dress(a,t);D.append(p);Ws.append(torsoWeights(p[1]));m=R(.93,1.04)
  Col.append((.011*m,.008*m,.013*m))
cloth=mesh('Robe • crêpe et drapé',D,grid(N,M+1),fabric,clothes,Ws,Col,1)
thick=cloth.modifiers.new('Doublure','SOLIDIFY');thick.thickness=.002;thick.offset=-1
for t,boneName in [(0,'Root'),(1,'Torso')]:
 pts=[dress(a,t) for a in np.linspace(0,tau,181)]
 strandset('Ourlet',[(pts,[.0015]*len(pts),None)],border,clothes,boneName)
for sg in [-1,1]:
 pts=[(.076*sg+.008*cos(a),1.45+.016*sin(a),.047+.004*cos(a)) for a in np.linspace(0,tau,46)]
 strandset('Créole',[(pts,[.00115]*46,None)],gold,props,'Head')
 ellipsoid('Perle',(.076*sg,1.432,.047),(.0032,.0047,.0032),gem,props,'Head',None,16,10)
for k in range(2):
 pts=[(.069*sin(a),1.333-.012*cos(a)-(.036+k*.044)*max(0,cos(a))**4,.036+.079*cos(a)+k*.018*max(0,cos(a))**4) for a in np.linspace(0,tau,128)]
 strandset('Chaîne',[(pts,[.00094]*128,None)],gold,props,'Torso')
ellipsoid('Pendentif',(0,1.237,.139),(.006,.009,.004),gem,props,'Torso')
# Retarget the screen-space observations onto a fixed-length skeleton.
rest={n:bo.matrix_local.to_quaternion() for n,bo in arm.data.bones.items()}
prev={}
def rot(axis,angle):return Quaternion(xyz(axis),angle)
def basis(axis,across):
 u=xyz(axis).normalized();w=u.cross(xyz(across)).normalized();v=w.cross(u)
 return Matrix((u,v,w)).transposed().to_quaternion()
def aim(n,d):
 a,t,_=joints[n];return xyz(t-a).rotation_difference(xyz(d))
def pose(n,q):
 parent=joints[n][2]
 local=rest[n].inverted() @ (globalPose[parent].inverted() if parent else Quaternion()) @ q @ rest[n]
 if n in prev and local.dot(prev[n])<0:local.negate()
 prev[n]=local.copy();globalPose[n]=q
 pb=arm.pose.bones[n];pb.rotation_mode='QUATERNION';pb.rotation_quaternion=local;pb.keyframe_insert('rotation_quaternion',frame=frame,group=n)
def mixKey(i,values):return float(np.interp(i,*zip(*values)))
def unxyz(v):return C((v.x,v.z,-v.y))
def moved(pivot,q,p):return C(pivot)+unxyz(q@xyz(C(p)-C(pivot)))
F=838;Y=1.35
track=[]
for i,row in enumerate(motion):
 frame=i+1;globalPose={}
 s,top,neck,hem,c,r,bx,br,h,rh,k,rk,end,re=row['profile']
 face=np.array(row['face']).reshape(-1,3)
 p=np.array(row['pose']).reshape(-1,2);hands=np.array(row['hands']).reshape(2,21,2)
 dist=.12+F*(.54*.401/(neck-top)+.46*.168/s)
 px=(h*.59+k*.26+c*.15-288)*dist/F
 elev=Y+(512-top)*(dist-.05)/F-1.637
 track.append([dist,px,elev])
 arm.location=xyz((px,elev,-dist));arm.keyframe_insert('location',frame=frame)
 pose('Root',Quaternion())
 tilt=atan2(p[11,1]-p[12,1],p[11,0]-p[12,0])
 lean=max(-.073,min(.073,(h-c)*dist/F/.43))
 torso=rot((0,0,1),lean*.83-tilt*.23)@rot((0,1,0),.046*sin(i*.157))
 pose('Torso',torso)
 angle=atan2(face[263,1]-face[33,1],face[263,0]-face[33,0])
 yaw=max(-.22,min(.22,(face[1,0]-(face[33,0]+face[263,0])*.5)/s*1.72))
 pose('Head',rot((0,0,1),-angle)@rot((0,1,0),yaw)@rot((1,0,0),.056+.028*cos(.21*i)))
 for name,value in [('Paupières',sat((.038-(face[145,1]-face[159,1])/s)*28)),('Sourire',smooth((i-7)/15)*(.79+.16*cos(.09*i))),('Lèvres',sat((face[14,1]-face[13,1])/s*20))]:
  key=body.data.shape_keys.key_blocks[name];key.value=value;key.keyframe_insert('value',frame=frame)
 for j,suf in enumerate(['.R','.L']):
  sg=2*j-1
  armName='Arm'+suf;fore='Fore'+suf;hand='Hand'+suf
  A,B,_=joints[armName];S=moved(joints['Torso'][0],torso,A)
  r1=(B-A).length;r2=(joints[fore][1]-B).length
  palm=smooth((i-11)/10)*smooth(((96 if j else 90)-i)/8)
  low=smooth((i-85)/10)
  obs=hands[j,0]
  wrist=C(((obs[0]-288)*(dist-.16)/F-px,Y-elev+(512-obs[1])*(dist-.16)/F,.17))
  target=C((sg*.168,.964,.109))
  target.x+=.26*(wrist.x-target.x);target.y+=.36*(wrist.y-target.y)
  target.y=max(.94,min(1.039,target.y));target.x=sg*max(.144,min(.185,abs(target.x)))
  target.z=.115
  wrist=wrist.lerp(target,palm)
  out=smooth((13-i)/5)
  wrist=wrist.lerp(C((sg*.334,1.002+.058*sg,.176)),out)
  wrist=wrist.lerp(C((sg*(.218+.024*sin(i*.23+sg)),.826,.054+.063*cos(.2*i+sg))),low*(1-palm)*.84)
  axis=wrist-S;length=min(axis.length,r1+r2-.001);u=axis.normalized()
  along=(length**2+r1*r1-r2*r2)/(2*length)
  pole=C((sg*(.31+.69*palm),-.79,-.23+.14*palm)).lerp(C((-sg*.56,-.92,-.55)),out)
  side=(pole-u*pole.dot(u)).normalized()
  E=S+u*along+side*sqrt(max(0,r1*r1-along**2));Wrist=S+u*length
  qa=aim(armName,E-S)
  pose(armName,qa)
  # Rotate hand dorsum toward viewer on contact with waist.
  fingers=hands[j,9]-hands[j,0]
  direction=C((fingers[0],-fingers[1],0)).normalized()
  direction=direction.lerp(C((-sg,-.21,.42)),.77*palm).lerp(C((sg,.17,.12)),out).lerp(C((sg*.05,-1,.085)),low*(1-palm)*.87)
  across=C((-.28*sg if direction.x*sg<0 else sg*.05,1,.04)).lerp(C((-sg,0,.24)),(1-palm)*(1-out))
  restHand=joints[hand][1]-joints[hand][0];restAcross=joints['D21'+suf][0]-joints['D51'+suf][0]
  qh=basis(direction,across)@basis(restHand,restAcross).inverted()
  qf=aim(fore,Wrist-E)
  turn=basis(Wrist-E,across)@basis(joints[fore][1]-joints[fore][0],restAcross).inverted()
  pose(fore,qf.slerp(turn,.36))
  pose(hand,qh)
  for dig in range(1,6):
   for m in range(1,4):
    n=f'D{dig}{m}'+suf
    spread=(dig-3.1)*.063 if dig>1 else .41
    q=rot((0,0,1),sg*spread*palm)@qh@rot((1,0,0),(-.055*m if dig!=1 else .15)*palm)
    pose(n,q)
  # Stride, shift onto one leg and step forward.
  gait=sin(i*.247+sg*1.571)*(.142*(1-smooth((i-55)/11))+.145*smooth((i-83)/12))
  shift=smooth((i-59)/11)*smooth((90-i)/8)
  wide=(.165*shift if not j else -.061*shift)
  thigh=C((sg*(-.016+wide),-1,gait+.081))
  pose('Thigh'+suf,aim('Thigh'+suf,thigh))
  pose('Shin'+suf,aim('Shin'+suf,C((sg*(wide-.02),-1,gait-.08-.32*max(0,sin(i*.247+sg*1.571))*(1-shift)))))
  pose('Foot'+suf,rot((0,1,0),sg*.105))
sc.frame_set(76)
json.dump(track,open('camera.json','w'))
def box(name,loc,dimensions,m,bevel=.004):
 x,y,z=[a/2 for a in dimensions]
 v0=[(loc[0]+x*i,loc[1]+y*j,loc[2]+z*k) for k in (-1,1) for j in (-1,1) for i in (-1,1)]
 o=mesh(name,v0,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],m,room)
 for poly in o.data.polygons:poly.use_smooth=False
 if bevel:
  mod=o.modifiers.new('Chanfrein','BEVEL');mod.width=bevel;mod.segments=3
 return o
wall=mat('Enduit',(.36,.304,.265),.91);wood=mat('Chêne',(.173,.084,.043));paint=mat('Panneaux',(.57,.497,.419),.52)
box('Mur',(0,1.26,-3.23),(8,2.52,.05),wall)
box('Sol',(0,-.055,0),(8,.08,9),wood)
box('Plafond',(0,2.49,0),(8,.05,9),wall)
for sg in (-1,1):box('Côté',(sg*3.9,1.24,0),(.05,2.5,9),wall)
box('Dressing',(.064,1.065,-2.974),(1.603,2.13,.436),paint,.009)
for j in range(2):
 x=-.335+j*.804
 box('Vantail',(x,1.066,-2.735),(.791,2.118,.041),paint)
 for t in [-1,1]:box('Montant',(x+t*.352,1.067,-2.696),(.082,2.106,.037),paint)
 for y in ([.063,.341,1.225,1.875,2.067] if j==0 else [.063,.342,1.875,2.067]):
  box('Traverse',(x,y,-2.697),(.642,.106,.036),paint)
def look(o,q):o.rotation_euler=(xyz(q)-o.location).to_track_quat('-Z','Y').to_euler()
cam=obj('Plan original',b.data.cameras.new('9x16'),room);sc.camera=cam;cam.data.sensor_fit='VERTICAL';cam.data.lens=F*cam.data.sensor_height/1024;cam.location=xyz((0,Y,0));look(cam,(0,Y,-1))
for pos,color,power,size in [((-1.3,2.15,-.04),(1,.79,.64),54,1.62),((1.6,1.7,-.5),(.86,.92,1),35,1.73),((-.55,.82,-2.55),(1,.48,.14),19,.38)]:
 a=b.data.lights.new('Softbox','AREA');a.energy=power;a.color=color;a.size=size
 o=obj('Softbox',a,room);o.location=xyz(pos);look(o,(0,1.2,-1.7))
sc.world=b.data.worlds.new('Ambiance');sc.world.color=(.16,.145,.14)
sc.render.engine='CYCLES';sc.cycles.samples=32;sc.cycles.use_denoising=True
for area in b.context.screen.areas:
 if area.type=='VIEW_3D':
  space=area.spaces.active;space.overlay.show_overlays=False;space.shading.color_type='MATERIAL';space.region_3d.view_perspective='CAMERA'
for ob in room.objects:
 if ob.type=='MESH' and ob.name.startswith(('Vantail','Dressing','Montant','Traverse')):
  for vertex in ob.data.vertices:
   vertex.co.z+=vertex.co.x*.133
   vertex.co.y-=vertex.co.x*.061
   vertex.co.x+=(vertex.co.z-1.3)*.035
   vertex.co.x-=.012
arm.select_set(False)
if sys.argv[-1]=='final':
 for script in ['model.py','inspect_base.py']:
  text=b.data.texts.new(script);text.write(Path(script).read_text())
 b.ops.wm.save_as_mainfile(filepath=os.path.abspath('Mouvement V2.blend'),compress=True)
b.ops.export_scene.gltf(filepath=os.path.abspath('avatar.glb'),export_format='GLB',export_apply=False,export_animations=True,export_animation_mode='SCENE',export_force_sampling=True,export_frame_range=True,export_skins=True,export_morph=True,export_yup=True,export_cameras=False,export_lights=False)
