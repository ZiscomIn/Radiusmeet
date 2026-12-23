from giftinspect import *
import giftinspect as g
read(os.path.expanduser('~/Downloads/door1.glb'))
doc=g.j
binary=bytearray(g.data)
def pad(buf):
 buf.extend(bytes(-len(buf)%4))
def add(buf):
 pad(binary)
 doc['bufferViews'].append(dict(buffer=0,byteOffset=len(binary),byteLength=len(buf)))
 binary.extend(buf)
 return len(doc['bufferViews'])-1
def texture(img,fmt='JPEG'):
 stream=BytesIO();img.save(stream,fmt,quality=94,subsampling=0)
 doc['images'].append(dict(bufferView=add(stream.getvalue()),mimeType='image/'+fmt.lower()))
 doc['textures'].append(dict(source=len(doc['images'])-1))
 return dict(index=len(doc['textures'])-1)
def byte(a):return np.clip(a,0,255).astype('uint8')
def gold(im):
 r,g,b=im.astype('int16').transpose(2,0,1)
 return byte(np.minimum(np.minimum((r-128)*3,(g-72)*3),(r-b)*2.6))
im=Image.fromarray(g.tex); im.thumbnail((1024,1024),Image.Resampling.LANCZOS)
pix=np.asarray(im)
mask=gold(pix)/255
emit=byte(pix*(.28+.7*mask[:,:,None])*[1,.94,.84])
pbr=np.stack([np.full_like(mask,255),158-mask*88,12+mask*136],2)
mat=doc['materials'][0]
mat['pbrMetallicRoughness'].update(metallicRoughnessTexture=texture(Image.fromarray(byte(pbr))),metallicFactor=1,roughnessFactor=1)
mat.update(emissiveTexture=texture(Image.fromarray(emit)),emissiveFactor=[.55,.48,.38],extensions={'KHR_materials_clearcoat':dict(clearcoatFactor=.19,clearcoatRoughnessFactor=.32)})
doc['extensionsUsed'].append('KHR_materials_clearcoat')
# Soft amber glass light on both front lanterns
y,x=np.mgrid[-1:1:128j,-1:1:128j];r=x*x+y*y
glow=np.zeros((128,128,4),np.uint8);glow[:,:,:3]=[255,191,73]
glow[:,:,3]=byte(110*np.exp(-5*r)+170*np.exp(-55*r))
doc['materials'].append(dict(name='Lantern halo',alphaMode='BLEND',pbrMetallicRoughness=dict(baseColorTexture=texture(Image.fromarray(glow),'PNG'),metallicFactor=0),emissiveFactor=[1,.55,.12]))
def acc(a,n):
 a=np.array(a,dtype='<f').reshape(-1,n)
 doc['accessors'].append(dict(bufferView=add(a.tobytes()),componentType=5126,type='VEC'+str(n),count=len(a),min=a.min(0).tolist(),max=a.max(0).tolist()))
 return len(doc['accessors'])-1
uv=[(0,0),(0,1),(1,1),(0,0),(1,1),(1,0)]*2
pos=np.frombuffer(view(1),'<f').reshape(-1,3)
coords=[]
for cx in [-.344,.344]:
 depth=float(pos[(abs(pos[:,0]-cx)<.031)&(abs(pos[:,1]-.47)<.045),2].max())+.009
 for u,v in uv[:6]:coords.append([cx+(u-.5)*.18,.47+(.5-v)*.18,depth])
doc['meshes'][0]['primitives'].append(dict(attributes=dict(POSITION=acc(coords,3),TEXCOORD_0=acc(uv,2)),material=1))
pad(binary);doc['buffers'][0]['byteLength']=len(binary)
s=json.dumps(doc,separators=(',',':')).encode();s+=b' '*(-len(s)%4)
dest='public/gifts/personal-welcome'
open(dest+'.glb','wb').write(struct.pack('<4sIIII',b'glTF',2,28+len(s)+len(binary),len(s),0x4e4f534a)+s+struct.pack('<II',len(binary),0x004e4942)+binary)
original=g.data
read(dest+'.glb');assert g.data.startswith(original)
front=np.asarray(render(1,640))
Y,X=np.mgrid[:640,:640]
sky=np.exp(-((X-320)**2+(Y-305)**2)/52000)
out=front.astype(float)
bg=(front==[18,13,36]).all(2)
out[bg]+=sky[bg,None]*[70,34,39]
light=np.asarray(Image.fromarray(gold(front)).filter(ImageFilter.GaussianBlur(8)))
out+=gold(front)[:,:,None]*[.21,.19,.09]+light[:,:,None]*[.23,.14,.04]
for cx in [124,516]:
 r=(X-cx)**2+(Y-337)**2
 out+=(110*np.exp(-r/620)+135*np.exp(-r/92))[:,:,None]*[1,.72,.28]
img=Image.fromarray(byte(out));img.save(dest+'.webp',quality=95)
img.resize((400,400)).save('screenshots/welcome-preview.png')
print('Verified original geometry, UVs and texture unchanged',len(g.b))
