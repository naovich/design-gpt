import mediapipe as mp,cv2,json,numpy as np
cv2.setNumThreads(2)
f=mp.solutions.face_mesh.FaceMesh(static_image_mode=True,max_num_faces=1,refine_landmarks=True,min_detection_confidence=.35)
p=mp.solutions.pose.Pose(static_image_mode=True,model_complexity=1,min_detection_confidence=.31)
h=mp.solutions.hands.Hands(static_image_mode=True,max_num_hands=2,min_detection_confidence=.28)
cam=cv2.VideoCapture('v1.mp4')
def pts(m):return [[round(u.x*576,1),round(u.y*1024,1),round(u.z*576,1)] for u in m.landmark]
data=[]
edges=mp.solutions.face_mesh.FACEMESH_TESSELATION
faces=set()
e={i:set() for i in range(468)}
for a,b in edges:e[a].add(b);e[b].add(a)
for a,b in edges:
 for c in e[a]&e[b]:faces.add(tuple(sorted((a,b,c))))
while True:
 ok,img=cam.read()
 if not ok:break
 im=cv2.cvtColor(img,cv2.COLOR_BGR2RGB)
 face=f.process(im).multi_face_landmarks
 pose=p.process(im).pose_landmarks
 hands=h.process(im).multi_hand_landmarks
 data.append([pts(face[0])[:468] if face else [],pts(pose) if pose else [],[pts(x) for x in hands or []]])
print(len(data),[sum(bool(x[i]) for x in data) for i in range(3)])
json.dump([list(faces),data],open('/tmp/track.json','w'))
