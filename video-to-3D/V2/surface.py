from inspect_base import *
from scipy.interpolate import LinearNDInterpolator
from scipy.spatial import cKDTree
pts=v[np.unique(fs['body'])]
for y in [1.492,1.495,1.498,1.501,1.504,1.516,1.519,1.522]:
 print(y,[(round(x*1000),round(1000*max(pts[(abs(pts[:,1]-y)<.003)&(abs(pts[:,0]-x)<.003),2],default=0))) for x in np.arange(.01,.056,.005)])
