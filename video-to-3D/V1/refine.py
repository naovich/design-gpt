import mediapipe as mp,cv2,json,numpy as np
from scipy.ndimage import gaussian_filter1d as smooth
cv2.setNumThreads(2)
f=mp.solutions.face_mesh.FaceMesh(static_image_mode=True,max_num_faces=1,refine_landmarks=True,min_detection_confidence=.33)
cam=cv2.VideoCapture('v1.mp4')
faces,data=json.load(open('/tmp/track.json'))
for i,(face,p,h) in enumerate(data):
 ok,img=cam.read()
 x,y=map(round,p[0][:2]);r=round(1.02*(p[11][0]-p[12][0]))
 x=max(0,x-r);y=max(0,y-r)
 clip=img[y:y+2*r,x:x+2*r]
 detected=f.process(cv2.cvtColor(clip,cv2.COLOR_BGR2RGB)).multi_face_landmarks
 if detected:data[i][0]=[[x+u.x*clip.shape[1],y+u.y*clip.shape[0],u.z*clip.shape[1]] for u in detected[0].landmark[:468]]
 if not data[i][0]:print('miss',i)
json.dump([faces,data],open('/tmp/fine.json','w'))
