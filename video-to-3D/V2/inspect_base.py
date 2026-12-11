import os;os.chdir(os.path.dirname(os.path.abspath(__file__)))
import numpy as np,json
v=[];fs={}
for line in open('assets/base.obj'):
 a=line.split()
 if a[0]=='v':v.append(list(map(float,a[1:])))
 if a[0]=='g':g=a[1];fs[g]=[]
 if a[0]=='f':fs[g].append([int(k.split('/')[0])-1 for k in a[1:]])
v=np.array(v)*.1
for l in open('assets/caucasian-female-young.target'):
 if l[0].isdigit():
  i,*a=l.split();v[int(i)]+=np.array(a,float)*.1
v[:,1]-=v[np.unique(fs['body']),1].min()
rig=json.load(open('assets/default.mhskel'))
weights=json.load(open('assets/default_weights.mhw'))['weights']
def center(n):return v[rig['joints'][n]].mean(axis=0)
def bone(n):return [center(rig['bones'][n][k]) for k in ['head','tail']]
if __name__=='__main__':
 print([g for g in fs if not g.startswith('joint')]);print(list(weights)[:110])
 for n in weights:
  if n.endswith('.R') or n.startswith(('special','orb','levator','toe','temporalis','tongue','oculi','oris','metacarpal','finger','eye','risorius')):continue
  if n in rig['bones']:print(n,np.round(bone(n),3).flatten())
 print(len(v),len(fs['body']))
