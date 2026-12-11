from math import sin,cos
import numpy as np, cv2,json
from scipy.ndimage import gaussian_filter1d as smooth
tri,data=json.load(open('/tmp/fine.json'))
f=smooth(np.array([d[0] for d in data]),.54,axis=0)
p=smooth(np.array([d[1] for d in data]),.94,axis=0)
size=smooth(f[:,152,1]-f[:,10,1],1.7)
cam=cv2.VideoCapture('v1.mp4')
profiles=[];hair=[];legs=[];arms=[]
for i,(_,_,hands) in enumerate(data):
 ok,im=cam.read(); gray=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY)
 x,y=np.round(f[i,1,:2]).astype(int);s=size[i]
 # width of silhouette through the hair, then the dark fabric
 dark=gray<63
 top=np.where(dark[:y,x-18:x+18].sum(axis=1)>5)[0][0]
 line=np.where(dark[590:710,x])[0][0]+590
 mask=(im[:,:,2]<53)&(gray<46)
 def span(c,v):
  if v>1023:return (0,0)
  row=mask[int(v)]
  return (np.where(~row[:c])[0][-1]+1 if not row[:c].all() else 0,c+np.argmax(~row[c:]))
 center=int(np.mean(p[i,[24,23],0]))
 bot=line+np.argmax(~mask[line+12:,center])+12 if not mask[line+12:,center].all() else 1024
 # Fit horizontal sections to the dress. Interpolate through hand occlusions.
 def section(t):
  l,r=span(center,line+s*t)
  if r-l<s*.8 or r-l>s*2.7:return None
  return [(l+r)*.5,(r-l)*.5]
 a=section(.34);b=section(.81);c=section(2.2);e=section(2.68)
 if not a:a=[x,.86*s]
 if not b:b=[a[0],.72*s]
 if not c:c=[center,.996*s]
 if not e:e=c
 if i>=94:
  # avoid fingers crossing skirt
  if e[1]<.93*s:e=[c[0],c[1]+.025*s]
 if (bot-line)<s*2.7 or bot>=1023:bot=line+3.54*s
 k=np.clip((bot-line)/s,3.16,3.85)
 if i<49:k=3.58
 shift=np.clip((p[i,26,0]+p[i,25,0])*.5-e[0],-.38*s,.38*s)
 lower=section(k-.49)
 if not lower or lower[1]<.90*s:lower=[e[0]+shift*.38,e[1]*.997]
 profiles.append([s,top,line,line+k*s,*a,*b,*c,*e,*lower])
 hairs=[]
 for t in [.07,.19,.36,.57,.79,.96,1.12,1.26]:
  yy=int(top+(f[i,152,1]-top)*t)
  candidates=np.where(dark[yy])[0];candidates=candidates[np.abs(candidates-x)<s*.84]
  if len(candidates)>4:hairs.extend([candidates.min(),candidates.max()])
  else:hairs.extend([x-.45*s,x+.45*s])
 hair.append(hairs)
 sides=[]
 for j in [0,1]:
  w=p[i,16-j,:2];side=2*j-1
  hs=[np.array(hand)[:,:2] for hand in hands if np.linalg.norm(np.array(hand[0][:2])-w)<s*.41]
  hh=hs[0] if hs else None
  if hh is not None and np.linalg.norm(hh[9]-hh[0])<s*.25:hh=None
  if 23<=i<=85:
   if hh is None or (hh[0,0]-hh[8,0])*side<s*.39:
    hh=None
  sides.append(hh if hh is not None else np.full((21,2),np.nan))
 arms.append(sides)
profiles=smooth(np.array(profiles),1,axis=0);hair=smooth(np.array(hair),.85,axis=0)
arms=np.array(arms)
for j in [0,1]:
 for i in range(len(data)):
  if np.isfinite(arms[i,j,0,0]):continue
  w=p[i,16-j,:2];sgn=2*j-1
  if 20<=i<=85:
   template=arms[31,j]
   arms[i,j]=w+[sgn*-size[i]*.05,size[i]*.07]+(template-template[0])*size[i]/size[31]
  else:
   dx,dy=w-p[i,14-j,:2];a=np.arctan2(-dx,dy)
   if i>=11 and i<=18:a=.23*sgn
   pt=[w]
   for k in range(5):
    for u in range(4):
     v=.29+.148*u-abs(k-2)*.034
     pt.append(w+size[i]*np.array([cos(a)*sgn*(k-2.25)*.085-sin(a)*v,sin(a)*sgn*(k-2.25)*.085+cos(a)*v]))
   arms[i,j]=pt
arms=smooth(arms,.84,axis=0)
def flat(x):return np.round(x.reshape(-1),2).tolist()
json.dump(dict(tri=tri,frames=[dict(face=flat(f[i]),profile=flat(profiles[i]),hair=flat(hair[i]),pose=flat(p[i,:,:2]),hands=flat(arms[i])) for i in range(121)]),open('motion.json','w'),separators=(',',':'))
for i in range(0,121,10):print(i,*np.rint(profiles[i]).astype(int),*np.rint(hair[i]).astype(int))
# Locate the two forearm contours perpendicular to the joint axis.
cam=cv2.VideoCapture('v1.mp4')
guide=[]
for i in range(len(data)):
 ok,im=cam.read();s=size[i]
 gray=cv2.GaussianBlur(cv2.cvtColor(im,cv2.COLOR_BGR2GRAY),(5,5),0)
 samples=[]
 for j in range(2):
  a=p[i,14-j,:2];b=arms[i,j,0];d=b-a
  n=np.array([d[1],-d[0]])/np.linalg.norm(d)
  for t,r in zip([.03,.22,.46,.69,.86],[.196,.204,.188,.162,.13]):
   l=np.linspace(-.4,.4,121);q=a+d*t+l[:,None]*n*s
   x,y=q.astype(int).T
   pixels=gray[y.clip(0,1023),x.clip(0,575)].astype(float)
   slope=np.gradient(pixels)
   left=np.argmax(-slope-61*(l+r)**2-100*(l>-.03))
   right=np.argmax(slope-61*(l-r)**2-100*(l<.03))
   center=(l[left]+l[right])*.5;w=(l[right]-l[left])*.5
   weight=np.clip(min((i-14)/6,(90-i)/6),0,1)
   samples.extend([np.clip(center,-.13,.13)*weight,(np.clip(w,.13,.255)-r)*weight])
 guide.append(samples)
result=json.load(open('motion.json'))
for row,offsets in zip(result['frames'],smooth(np.array(guide),.8,axis=0)):row['arm']=np.round(offsets,4).tolist()
json.dump(result,open('motion.json','w'),separators=(',',':'))
cam=cv2.VideoCapture('v1.mp4')
guide=[]
for i in range(len(data)):
 ok,im=cam.read();s=size[i]
 gray=cv2.GaussianBlur(cv2.cvtColor(im,cv2.COLOR_BGR2GRAY),(5,5),0)
 samples=[]
 for j in range(2):
  a=p[i,12-j,:2]+[(2*j-1)*.047*s,.017*s];b=p[i,14-j,:2];d=b-a
  n=np.array([d[1],-d[0]])/np.linalg.norm(d)
  for t,r in zip([.03,.22,.46,.69,.88],[.203,.225,.217,.211,.19]):
   l=np.linspace(-.4,.4,121);q=a+d*t+l[:,None]*n*s
   x,y=q.astype(int).T
   pixels=gray[y.clip(0,1023),x.clip(0,575)].astype(float)
   slope=np.gradient(pixels)
   left=np.argmax(-slope-95*(l+r)**2-100*(l>-.09))
   right=np.argmax(slope-95*(l-r)**2-100*(l<.09))
   if t<.24:
    if j:left=np.argmin(abs(l+r))
    else:right=np.argmin(abs(l-r))
   center=(l[left]+l[right])*.5;w=(l[right]-l[left])*.5
   weight=np.clip(min((i-12)/4,(94-i)/7),0,1)
   samples.extend([np.clip(center,-.086,.086)*weight,(np.clip(w,.159,.248)-r)*weight])
 guide.append(samples)
for row,offsets in zip(result['frames'],smooth(np.array(guide),.93,axis=0)):row['upper']=np.round(offsets,4).tolist()
json.dump(result,open('motion.json','w'),separators=(',',':'))
