# Measure face colour in the reference once, for the fixed vertex pigments.
import cv2,numpy as np
ok,frame=cv2.VideoCapture('../V1/v1.mp4').read()
region=frame[230:462,190:352,::-1].astype(float)/255
np.save('assets/tones.npy',cv2.GaussianBlur(region,(5,5),1.2).astype('f'))
