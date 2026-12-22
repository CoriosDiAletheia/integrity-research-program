# Prepara los datos del hero: relieve real (Terrain Tiles) y Tierra (NASA GIBS) -> assets/js/cohete-datos.js
import base64, io, numpy as np
from PIL import Image, ImageFilter
D="datos/"
g=lambda n:np.asarray(Image.open(D+n).convert("RGB")).astype(np.float32)
H=np.concatenate([np.concatenate([(lambda a:a[...,0]*256+a[...,1]+a[...,2]/256-32768)(g(f"t-{x}-{y}.png")) for x in range(867,871)],1) for y in range(1819,1823)],0)
print("relieve",H.shape,H.min(),H.max(), "cima", np.unravel_index(H.argmax(),H.shape))
N=257
im=Image.fromarray(H).filter(ImageFilter.GaussianBlur(1.6)) if False else Image.fromarray(H)
h=np.asarray(im.resize((N,N),Image.LANCZOS)); np.save(D+"h.npy",h)
u=np.clip((h-0)/4400*65535,0,65535).astype("<u2")
Image.fromarray((255*(h-h.min())/(h.max()-h.min())).astype(np.uint8)).resize((514,514)).save(D+"relieve.png")
S=1280
n=g("noche.jpg"); l=np.clip((n.max(-1)-46)/209,0,1)**.8*255
d=g("dia.jpg").mean(-1)*1.25
c=np.maximum(g("nubes.jpg").min(-1),g("nubes2.jpg").min(-1)); c=np.clip((c-105)/140,0,1)**.9*255
A=Image.new("L",(S*3,S))
for i,a in enumerate((l,d,c)): A.paste(Image.fromarray(np.clip(a,0,255).astype(np.uint8)).resize((S,S),Image.LANCZOS),(i*S,0))
b=io.BytesIO(); A.save(b,"WEBP",quality=70,method=6); A.resize((S*3//3,S//3)).save(D+"atlas.png")
b64=lambda x:base64.b64encode(x).decode()
js="/* Datos del hero 3D. Relieve: Terrain Tiles (INEGI, SRTM). Tierra: NASA GIBS (Black Marble, Blue Marble, MODIS). */\nwindow.IRP_COHETE_DATOS={n:%d,max:4400,relieve:'%s',tierra:'data:image/webp;base64,%s'};\n"%(N,b64(u.tobytes()),b64(b.getvalue()))
open("../sitio/assets/js/cohete-datos.js","w",encoding="utf-8",newline="\n").write(js); print("tierra",len(b.getvalue()),"js",len(js))
