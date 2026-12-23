import sys,os,json,struct
sys.path.insert(0,'D:/claude/pylibs')
import numpy as np
from PIL import Image,ImageFilter
from io import BytesIO
def read(p):
 global b,j,data,tex
 b=open(p,'rb').read()
 l=struct.unpack_from('<I',b,12)[0]
 j=json.loads(b[20:20+l]);data=b[28+l:]
 tex=np.asarray(Image.open(BytesIO(view(0))).convert('RGB'))
def view(i):
 v=j['bufferViews'][i];o=v.get('byteOffset',0);return data[o:o+v['byteLength']]
def render(side,S=380):
 pos=np.frombuffer(view(1),'<f').reshape(-1,3)*[side,1,side]
 uv=np.frombuffer(view(3),'<f').reshape(-1,2)
 xy=(pos[:,:2]-[0,.5])*[S*.89,-S*.89]+S/2
 z=np.full((S,S),-9.)
 out=np.zeros((S,S,3),np.uint8)+[18,13,36]
 for f in np.frombuffer(view(4),'<I').reshape(-1,3):
  a,b,c=xy[f];u,v=b-a;w,h=c-a;d=u*h-v*w
  if d>=0:continue
  x0,y0=xy[f].min(0).astype(int);x1,y1=xy[f].max(0).astype(int)
  Y,X=np.mgrid[y0:y1+1,x0:x1+1];x=X-a[0];y=Y-a[1]
  r=(x*h-y*w)/d;t=(u*y-v*x)/d
  m=(r>=0)&(t>=0)&(r+t<=1)
  if not m.any():continue
  A=np.stack([1-r[m]-t[m],r[m],t[m]],1)
  X=X[m];Y=Y[m];Z=A@pos[f,2];ok=Z>z[Y,X];X=X[ok];Y=Y[ok]
  z[Y,X]=Z[ok];U,V=((A[ok]@uv[f]%1)*tex.shape[1::-1]).astype(int).T
  out[Y,X]=tex[V,U]
 return Image.fromarray(out.astype('uint8'))
if __name__=='__main__':
 sheet=Image.new('RGB',(760,760))
 for i,n in enumerate(['door1','welcome2']):
  read(os.path.expanduser('~/Downloads/'+n+'.glb'))
  for k in range(2):sheet.paste(render(1-2*k),(k*380,i*380))
 sheet.save('screenshots/welcome-comparison.jpg',quality=95)
