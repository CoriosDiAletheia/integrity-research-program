# Curvas de nivel reales de los volcanes de Colima -> sitio/assets/img/mapa-colima.svg (fondo del sitio) y rutas para las luces
import numpy as np, contourpy
from PIL import Image, ImageFilter
D="cohete-3d/datos/"; g=lambda n:np.asarray(Image.open(D+n).convert("RGB")).astype(np.float32)
H=np.concatenate([np.concatenate([(lambda a:a[...,0]*256+a[...,1]+a[...,2]/256-32768)(g(f"t-{x}-{y}.png")) for x in range(867,871)],1) for y in range(1819,1823)],0)
im=Image.fromarray(H).filter(ImageFilter.GaussianBlur(3.2)) if False else None
def blur(a,s):
    r=int(s*3); k=np.exp(-np.arange(-r,r+1)**2/(2*s*s)); k/=k.sum(); p=np.pad(a,r,mode="edge"); p=np.apply_along_axis(lambda v:np.convolve(v,k,"valid"),0,p); return np.apply_along_axis(lambda v:np.convolve(v,k,"valid"),1,p)
h=blur(H,3.0); n=h.shape[0]; E=2048/(n-1)
def rdp(P,e):
    keep=np.zeros(len(P),bool); keep[[0,-1]]=True; st=[(0,len(P)-1)]
    while st:
        a,b=st.pop()
        if b<=a+1: continue
        A,B=P[a],P[b]; d=B-A; L=np.hypot(*d); Q=P[a+1:b]-A
        t=np.abs(d[0]*Q[:,1]-d[1]*Q[:,0])/L if L>1e-6 else np.hypot(Q[:,0],Q[:,1]); i=t.argmax()
        if t[i]>e: i+=a+1; keep[i]=True; st+=[(a,i),(i,b)]
    return P[keep]
c=contourpy.contour_generator(z=h); fino=[]; grueso=[]; largas=[]
for m in range(700,4300,100):
    for L in c.lines(m):
        P=L*E; largo=np.hypot(*np.diff(P,axis=0).T).sum()
        if largo<110: continue
        S=np.round(rdp(P,1.05)).astype(int); d=np.diff(S,axis=0); d=d[(d!=0).any(1)]
        cerr=np.allclose(P[0],P[-1])
        (grueso if m%500==0 else fino).append(f"M{S[0][0]} {S[0][1]}l"+" ".join(f"{x} {y}" for x,y in d).replace(" -","-")+("z" if cerr else ""))
        if m%500==0 and largo>700: largas.append((largo,m,rdp(P,5)))
svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2048" viewBox="0 0 2048 2048" fill="none" stroke="#8fd0aa" stroke-linejoin="round"><path stroke-width="1.15" opacity=".55" d="{"".join(fino)}"/><path stroke-width="2" d="{"".join(grueso)}"/></svg>'
open("sitio/assets/img/mapa-colima.svg","w",newline="\n").write(svg)
largas.sort(key=lambda x:-x[0]); R=["".join(f"{int(x)},{int(y)} " for x,y in P).strip() for _,_,P in largas[:14:2]]
open("cohete-3d/datos/rutas.txt","w").write("\n".join(R))
import gzip; print("svg",len(svg)//1024,"KB gz",len(gzip.compress(svg.encode()))//1024,"rutas",[len(r.split()) for r in R])
nv=np.unravel_index(H[:600].argmax(),(600,n)); vf=np.unravel_index(H[600:].argmax(),(n-600,n)); print("nevado",nv[1]*E,nv[0]*E,H[nv],"fuego",vf[1]*E,(vf[0]+600)*E,H[600:].max())
