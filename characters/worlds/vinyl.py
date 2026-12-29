"""World: shining art toys and slapped-on stickers. Streetwear figures of glossy vinyl with a face of thick stickers, on a round
podium in a photo studio: two flat colours, printed dots, a slowly turning star and a collage of die-cut stickers.

Everything is a net of points made with numpy. Every point carries its colour and gloss, so a whole figure is one mesh of one
material and the paint edges are crisp. What never changes is built in make(); face, arms and legs are bent anew for every picture."""
from stage import *
import kit, numpy as np
from mathutils.geometry import tessellate_polygon
TAU,PI=2*math.pi,math.pi; GAP,TURN,SIDE=.76,9,1.80
S={} # what belongs to this film: the shot, its colours, its materials
INK="#15121D"; PAPER="#FFFFFF"
# ---------- numbers ----------
ls=np.linspace; A_=lambda *v:np.array(v,float)
def unit(v): return v/np.maximum(1e-9,np.linalg.norm(v,axis=-1,keepdims=True))
def lin(c): return np.array(rgb(c)[:3]) if isinstance(c,str) else np.asarray(c,float)[...,:3]
def mixc(a,b,k): return lin(a)*(1-k)+lin(b)*k
def lum(c): return float(lin(c)@(.2126,.7152,.0722))
def turn(rx=0.,ry=0.,rz=0.):
    """Turned round x, then y, then z, in degrees."""
    (a,b,c),(p,q,r)=np.cos(np.radians((rx,ry,rz))),np.sin(np.radians((rx,ry,rz))); return A_((c,-r,0),(r,c,0),(0,0,1))@A_((b,0,q),(0,1,0),(-q,0,b))@A_((1,0,0),(0,a,-p),(0,p,a))
def rnd(*n): return (math.sin(sum(v*w for v,w in zip(n,(127.1,311.7,74.7))))*43758.5453)%1
def spline(P,n=6,loop=False):
    """A soft line through the points."""
    P=np.asarray(P,float); a=np.concatenate([P[-1:],P,P[:2]]) if loop else np.concatenate([2*P[:1]-P[1:2],P,2*P[-1:]-P[-2:-1]]); t=(np.arange(n)/n)[None,:,None]; p0,p1,p2,p3=(a[i:len(a)-3+i,None] for i in range(4))
    C=(.5*(2*p1+(p2-p0)*t+(2*p0-5*p1+4*p2-p3)*t*t+(3*p1-p0-3*p2+p3)*t**3)).reshape(-1,P.shape[1]); return C if loop else np.concatenate([C,P[-1:]])
# ---------- outlines: flat lines of points (x, z), counter-clockwise from the front ----------
def ccw(O): O=np.asarray(O,float); return O[::-1] if (O[:,0]*np.roll(O[:,1],-1)-np.roll(O[:,0],-1)*O[:,1]).sum()<0 else O
def soft(P,r=.03,k=4):
    """The outline with its corners rounded by r, one size or one for each corner."""
    P=np.asarray(P,float); a,b=np.roll(P,1,0)-P,np.roll(P,-1,0)-P; la,lb=np.linalg.norm(a,axis=1),np.linalg.norm(b,axis=1); a,b=a/la[:,None],b/lb[:,None]; h=np.arccos(np.clip((a*b).sum(1),-1,1))/2; t=np.minimum(np.broadcast_to(np.asarray(r,float),len(P))/np.maximum(.05,np.tan(h)),.48*np.minimum(la,lb))[:,None]
    s=ls(0,1,k+1)[None,:,None]; p,q=(P+a*t)[:,None],(P+b*t)[:,None]; return ((1-s)**2*p+2*s*(1-s)*P[:,None]+s*s*q).reshape(-1,2)
def inset(O,w):
    """The outline moved inwards by w."""
    e=unit(np.roll(O,-1,0)-O); m=np.stack([e[:,1],-e[:,0]],1); s=unit(m+np.roll(m,1,0)); return O-s*(w/np.maximum(.45,(s*m).sum(1)))[:,None]
def disc(r,n=28,x=0.,z=0.,rz=None,a0=0.): a=a0+np.arange(n)*TAU/n; return np.stack([x+r*np.cos(a),z+(rz or r)*np.sin(a)],1)
def rect(w,h,r=.03,x=0.,z=0.,k=4): return soft([(x-w,z-h),(x+w,z-h),(x+w,z+h),(x-w,z+h)],r,k)
def star(n,a,b,r=.02,x=0.,z=0.,w=0.,k=2): t=PI/2+w+np.arange(2*n)*PI/n; q=np.where(np.arange(2*n)%2==0,a,b); return soft(np.stack([x+q*np.cos(t),z+q*np.sin(t)],1),r,k)
def stroke(P,w,k=5):
    """A thick line with round ends; w is half its width, one or one for each point."""
    P=np.asarray(P,float); w=np.broadcast_to(np.asarray(w,float),len(P)); d=unit(np.gradient(P,axis=0)); m=np.stack([-d[:,1],d[:,0]],1); a=ls(0,PI,k+2)[1:-1,None]
    return ccw(np.concatenate([P-m*w[:,None],P[-1]+w[-1]*(np.sin(a)*d[-1]-np.cos(a)*m[-1]),(P+m*w[:,None])[::-1],P[0]+w[0]*(np.cos(a)*m[0]-np.sin(a)*d[0])]))
BOLT=A_((58,2),(14,58),(44,58),(36,98),(86,38),(54,38)); BOLT=(BOLT-50)*(.01,-.01)
def bolt(s=1.,x=0.,z=0.,w=0.,r=.02): c,q=math.cos(w),math.sin(w); return soft((BOLT@A_((c,q),(-q,c)))*s+(x,z),r*s,2)
def heart(s=1.,x=0.,z=0.,w=0.):
    a=ls(0,TAU,37)[:-1]; P=np.stack([16*np.sin(a)**3,13*np.cos(a)-5*np.cos(2*a)-2*np.cos(3*a)-np.cos(4*a)+2],1)/34*s; c,q=math.cos(w),math.sin(w); return P@A_((c,q),(-q,c))+(x,z)
# ---------- shapes: points, four-sided faces, three-sided faces ----------
_q={}; NO4=np.zeros((0,4),int); NO3=np.zeros((0,3),int)
def net(R,U,closed=True):
    k=(R,U,closed)
    if k not in _q: i=np.arange(R-1)[:,None]*U; j=np.arange(U if closed else U-1)[None]; l=(j+1)%U; _q[k]=np.stack([i+j,i+l,i+l+U,i+j+U],-1).reshape(-1,4)
    return _q[k]
def loft(R,a=True,b=True):
    """A skin over rings of points, with a lid at the first and the last ring."""
    R=np.asarray(R,float); n,U=R.shape[:2]; P=[R.reshape(-1,3)]; T=[]; j=np.arange(U); l=(j+1)%U; k=n*U
    if a: P.append(R[0].mean(0)[None]); T.append(np.stack([j*0+k,l,j],1)); k+=1
    if b: P.append(R[-1].mean(0)[None]); T.append(np.stack([j*0+k,(n-1)*U+j,(n-1)*U+l],1))
    return np.concatenate(P),net(n,U),np.concatenate(T) if T else NO3
def rr(w,d,r,k=4,m=0):
    """Rings like a box with round corners: half width, half depth and corner radius for each ring; m more points on every side."""
    w,d,r=np.broadcast_arrays(*(np.atleast_1d(np.asarray(v,float)) for v in(w,d,r))); r=np.minimum(r,np.minimum(w,d)*.999); a=ls(0,PI/2,k+1); L=[]
    for q,(sx,sy) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))): L.append(np.stack([sx*(w-r),sy*(d-r)],-1)[:,None]+np.stack([np.cos(a+q*PI/2),np.sin(a+q*PI/2)],-1)[None]*r[:,None,None])
    if m: t=(np.arange(m)+1)[None,:,None]/(m+1); L=[np.concatenate([L[q],L[q][:,-1:]*(1-t)+L[(q+1)%4][:,:1]*t],1) for q in range(4)]
    return np.concatenate(L,1)
def rr_out(k,m):
    """Which way out is, for every point of such a ring."""
    a=ls(0,PI/2,k+1); w=np.concatenate([np.r_[a+q*PI/2,[(q+1)*PI/2]*m] for q in range(4)]); return np.stack([np.cos(w),np.sin(w)],1)
def block(h,r=.04,k=3,m=0,n=0,f=None,rc=None):
    """A box with soft edges. h: half its size; r: how soft; rc: the corners seen from above; f bends it."""
    hx,hy,hz=h; r=min(r,hx*.98,hy*.98,hz*.98); rc=r if rc is None else rc; a=ls(0,PI/2,k+1); i=r*(1-np.sin(a)); z=r*(1-np.cos(a))-hz; e=np.r_[i,np.zeros(n),i[::-1]]; z=np.r_[z,ls(-hz+r,hz-r,n+2)[1:-1],-z[::-1]]
    q=rr(hx-e,hy-e,np.maximum(rc-e,min(.3*r,.01)),k,m); R=np.concatenate([q,np.broadcast_to(z[:,None,None],q.shape[:2]+(1,))],-1); g=loft(R); return (f(g[0]),)+g[1:] if f else g
def lathe(P,U=36,sy=1.):
    """Turned round the upright axis: radius and height, going up."""
    P=np.asarray(P,float); a=np.arange(U)*TAU/U; return loft(np.stack(np.broadcast_arrays(P[:,:1]*np.cos(a),P[:,:1]*np.sin(a)*sy,P[:,1:]),-1))
def ball(r,U=18,W=10): r=np.broadcast_to(np.asarray(r,float),3); f=ls(-PI/2,PI/2,W+1)[1:-1]; g=lathe(np.stack([np.cos(f),np.sin(f)],1),U); P=g[0].copy(); P[-2],P[-1]=(0,0,-1),(0,0,1); return P*r,g[1],g[2]
def tess(O):
    n=len(O); e=np.roll(O,-1,0)-O; c=e[:,0]*np.roll(e[:,1],-1)-e[:,1]*np.roll(e[:,0],-1)
    if (c>-1e-9).all(): i=np.arange(1,n-1); return np.stack([i*0,i,i+1],1)
    t=np.array(tessellate_polygon([[V((x,z,0)) for x,z in O]])); a,b,c=O[t[:,0]],O[t[:,1]],O[t[:,2]]; bad=((b-a)[:,0]*(c-a)[:,1]-(b-a)[:,1]*(c-a)[:,0])<0; t[bad]=t[bad][:,::-1]; return t
def plate(O,d=.03,b=.008,y=0.,two=False):
    """A flat piece with a soft edge that stands d towards you (-y). two: the back is seen too."""
    O=ccw(O); n=len(O); b=min(b,d*.49 if two else d*.9); I,J=inset(O,b*.3),inset(O,b); f=lambda L,h:np.stack([L[:,0],np.full(n,y-h),L[:,1]],1); R=([f(J,0),f(I,b*.3),f(O,b)] if two else [f(O,0)])+[f(O,d-b),f(I,d-b*.3),f(J,d)]; t=tess(J); T=[t+(len(R)-1)*n]
    if two: T.append(t[:,::-1])
    return np.concatenate(R),net(len(R),n),np.concatenate(T)
def band(x,lo,hi,d=.02,b=.006,y=0.):
    """A flat piece between a lower and an upper edge, both given over x. Its points never change in number, so it can move."""
    x,lo,hi=(np.asarray(v,float) for v in(x,lo,hi)); n=len(x); b=min(b,d*.9); e=np.minimum(b,np.maximum(0,hi-lo)*.45); c,w=(x[0]+x[-1])/2,max(1e-4,(x[-1]-x[0])/2); xi=c+(x-c)*(1-min(.4,b/w)); L=lambda x,a,b_,h:np.stack([np.r_[x,x[::-1]],np.full(2*n,y-h),np.r_[a,b_[::-1]]],1)
    R=[L(x,lo,hi,0),L(x,lo,hi,d-b),L(x*.7+xi*.3,lo+e*.3,hi-e*.3,d-b*.3),L(xi,lo+e,hi-e,d)]; i=np.arange(n-1); return np.concatenate(R),np.concatenate([net(4,2*n),np.stack([i,i+1,2*n-2-i,2*n-1-i],1)+6*n]),NO3
def panel(O,d=.03,b=.008,n=15,m=5):
    """A flat piece with points inside too, so it can be laid over a round body. Every upright line may cross the outline only once from below and once from above."""
    O=ccw(O); x0,x1=O[:,0].min(),O[:,0].max(); e=(x1-x0)*1e-3; X=np.unique(np.round(np.r_[ls(x0+e,x1-e,n),np.clip(O[:,0],x0+e,x1-e)],4)); X=X[np.r_[True,np.diff(X)>(x1-x0)*.006]]; a,c=O,np.roll(O,-1,0); lo,hi=np.full(len(X),9.),np.full(len(X),-9.)
    for p,q in zip(a,c):
        if abs(q[0]-p[0])<1e-9: continue
        k=(X-p[0])/(q[0]-p[0]); z=p[1]+(q[1]-p[1])*k; i=(k>=-1e-9)&(k<=1+1e-9); lo[i],hi[i]=np.minimum(lo[i],z[i]),np.maximum(hi[i],z[i])
    N=len(X); g=lambda w,h:np.stack([np.stack([X+(np.clip((x0+x1)/2-X,-1,1)*min(1,w/(x1-x0)*2)),np.full(N,-h),(lo+np.minimum(w,(hi-lo)*.4))*(1-k)+(hi-np.minimum(w,(hi-lo)*.4))*k],1) for k in ls(0,1,m+1)]).reshape(-1,3)
    r=np.r_[np.arange(N),N*np.arange(1,m)+N-1,m*N+np.arange(N-1,-1,-1),N*np.arange(m-1,0,-1)]; A,B,C,D=g(b,d),g(b*.3,d-b*.3),g(0,d-b),g(0,0); u=len(r); P=np.concatenate([A,B[r],C[r],D[r]]); l=np.roll(np.arange(u),-1); i=np.arange(u); o=len(A); Q=[net(m+1,N,False),np.stack([o+i,o+l,r[l],r[i]],1)]+[np.stack([o+k*u+u+i,o+k*u+u+l,o+k*u+l,o+k*u+i],1) for k in(0,1)]; return P,np.concatenate(Q),NO3
class Path:
    """A soft line with a frame, to pull shapes along."""
    def __init__(s,P,ref=(0,-1.,.2),n=8):
        C=spline(P,n); s.C=C; T=unit(np.gradient(C,axis=0)); r=np.asarray(ref,float); s.T=T; s.N=unit(r-T*(T@r)[:,None]); s.B=np.cross(T,s.N); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; s.len=d[-1]; s.s=d/d[-1]
    def at(s,q):
        q=np.atleast_1d(np.asarray(q,float)); f=lambda A:np.stack([np.interp(q,s.s,A[:,i]) for i in range(3)],-1); T=f(s.T); return f(s.C)+T*((q-np.clip(q,0,1))*s.len)[:,None],unit(T),unit(f(s.N)),unit(f(s.B))
    def pull(s,q,r,U=14,e=.8,flat=1.,lids=(True,True)):
        """A skin pulled along it: how far along, and how thick there. e below 1 is squarer; flat: thinner along the frame."""
        C,T,N,B=s.at(q); a=np.arange(U)*TAU/U; g=lambda v:np.sign(v)*abs(v)**e; r=np.broadcast_to(np.asarray(r,float),(len(C),))[:,None,None]; return loft(C[:,None]+(N[:,None]*g(np.cos(a))[None,:,None]*flat+B[:,None]*g(np.sin(a))[None,:,None])*r,*lids)
def rod(P,r,U=10,e=1.,n=5,cap=3,ref=None,flat=1.):
    """A rod with round ends through the points."""
    P=np.asarray(P,float)
    if ref is None: d=unit(P[-1]-P[0]+1e-6); ref=(0,-1.,.13) if abs(d[1])<.8 else (.13,0,1.)
    h=Path(P,ref,n); r=np.broadcast_to(np.asarray(r,float),len(P)); R=np.interp(ls(0,1,len(h.s)),ls(0,1,len(P)),r); a=ls(0,PI/2,cap+1)[1:]; q0,q1=-R[0]*np.cos(a)/h.len,1+R[-1]*np.cos(a)/h.len
    return h.pull(np.r_[-R[0]*.98/h.len,-R[0]*np.cos(a[:-1])/h.len,h.s,(1+R[-1]*np.cos(a[:-1])/h.len)[::-1],1+R[-1]*.98/h.len],np.r_[R[0]*.2,R[0]*np.sin(a[:-1]),R,(R[-1]*np.sin(a[:-1]))[::-1],R[-1]*.2],U,e,flat)
def move(g,R=None,at=None,s=None):
    P,Q,T=g; P=P*s if s is not None else P
    if R is not None:
        P=P@np.asarray(R).T
        if np.linalg.det(R)<0: Q,T=Q[:,::-1],T[:,::-1]
    elif s is not None and np.prod(np.broadcast_to(np.asarray(s,float),3))<0: Q,T=Q[:,::-1],T[:,::-1]
    return P if at is None else P+np.asarray(at,float),Q,T
class Form:
    """A moulded body with flat planes and soft edges: half width, half depth, corner radius and shift for some heights."""
    def __init__(s,rows,rt=.12,rb=.15,k=5,m=4,bulge=.03,n=11):
        D=spline(rows,6); z0,z1=D[0,0],D[-1,0]; a=ls(0,PI/2,k+1); z=np.r_[z0+rb*(1-np.cos(a)),ls(z0+rb,z1-rt,n+2)[1:-1],z1-rt+rt*np.sin(a)]; e=np.r_[rb*(1-np.sin(a)),np.zeros(n),rt*(1-np.cos(a))]; w,d,r,y=(np.interp(z,D[:,0],D[:,i]) for i in(1,2,3,4))
        s.k,s.m,s.rt,s.b=k,m,rt,bulge; s.z,s.w,s.d,s.r,s.y=z,w-e,d-e,np.maximum(r-e*.8,.03),y; q=rr(s.w,s.d,s.r,k,m); s.o=rr_out(k,m); s.R=np.concatenate([q,np.broadcast_to(z[:,None,None],q.shape[:2]+(1,))],-1); s.R[...,1]=np.where(q[...,1]<0,q[...,1]*s.crown(q[...,0],s.w[:,None]),q[...,1])+y[:,None]; j=len(z)//2; s.az=np.degrees(np.arctan2(s.R[j,:,0],-s.R[j,:,1])); s.top=z1
    def crown(s,x,w): return 1+s.b*(1-np.minimum(1,abs(x)/w)**2)
    def skin(s): return loft(s.R)
    def front(s,x,z):
        w,d,r,y=(np.interp(z,s.z,v) for v in(s.w,s.d,s.r,s.y)); q=np.clip(abs(x)-(w-r),0,r*.999); return -(d-r+np.sqrt(r*r-q*q))*s.crown(x,w)+y
    def on(s,x,z,h=0.):
        """The place on the front at x, z, lifted by h."""
        x,z,h=np.broadcast_arrays(np.asarray(x,float),np.asarray(z,float),np.asarray(h,float)); y=s.front(x,z); u=.01; gx,gz=(s.front(x+u,z)-s.front(x-u,z))/(2*u),(s.front(x,z+u)-s.front(x,z-u))/(2*u); return np.stack([x,y,z],-1)+unit(np.stack([gx,-np.ones_like(gx),gz],-1))*h[...,None]
    def lay(s,g,up=0.): P=g[0]; return (s.on(P[:,0],P[:,2],up-P[:,1]),)+tuple(g[1:])
    def pos(s,z,g=0.):
        """All points round the form at heights z (row, point), g outside of it."""
        i=np.clip(np.searchsorted(s.z,z)-1,0,len(s.z)-2); f=np.clip((z-s.z[i])/(s.z[i+1]-s.z[i]),0,1)[...,None]; j=np.broadcast_to(np.arange(len(s.o)),z.shape); P=s.R[i,j]*(1-f)+s.R[i+1,j]*f; g=np.broadcast_to(np.asarray(g,float),z.shape); P[...,:2]+=s.o[None]*g[...,None]; P[...,2]=z+g*np.clip((z-(s.top-s.rt))/s.rt,0,1); return P
    def shell(s,edge,g=.045,puff=None,n=9,lip=.35):
        """A layer on the form from the top down to a line of its own: edge(angle) is its height, angle 0 is the face, 180 the back."""
        e=np.broadcast_to(edge(s.az),s.az.shape); zt=s.z[-(s.k+1):][::-1]; zf=zt[-1]; Z=np.concatenate([np.repeat(zt[:,None],len(e),1),zf+(e[None]-zf)*ls(0,1,n+1)[1:,None]]); K=ls(0,1,len(Z))[:,None]; G=np.broadcast_to(np.asarray(g+(puff(s.az[None],K) if puff else 0.),float),Z.shape); L=G[-1:]
        return loft(np.concatenate([s.pos(Z,G),s.pos(e[None]-L*lip,L*.62),s.pos(e[None]-L*lip*1.1,L*0-.01)])[::-1],False,True)
def normals(P,Q,T):
    """Big faces weigh more, so planes stay flat and only their edges turn."""
    N=np.zeros((len(P),3))
    for F,n in((Q,np.cross(P[Q[:,2]]-P[Q[:,0]],P[Q[:,3]]-P[Q[:,1]]) if len(Q) else None),(T,np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]) if len(T) else None)):
        if n is not None: i=F.ravel(); w=np.repeat(n,F.shape[1],0); N+=np.stack([np.bincount(i,w[:,j],len(P)) for j in range(3)],1)
    return unit(N)
class Part:
    """Collects shapes; every point carries its colour and how rough its gloss is."""
    def __init__(s): s.P,s.C,s.Q,s.T,s.mq,s.mt,s.m,s.n=[],[],[],[],[],[],[],0
    def add(s,g,col,gloss=.2,R=None,at=None,m=None,s_=None):
        if g is None: return s
        P,Q,T=move(g,R,at,s_) if R is not None or at is not None or s_ is not None else g; m=m or vinyl()
        if m not in s.m: s.m.append(m)
        k=s.m.index(m); C=np.empty((len(P),4)); C[:,:3]=lin(col); C[:,3]=gloss; s.P.append(P); s.C.append(C); s.Q.append(Q+s.n); s.T.append(T+s.n); s.mq.append(np.full(len(Q),k)); s.mt.append(np.full(len(T),k)); s.n+=len(P); return s
    def all(s): P,Q,T=(np.concatenate(v) for v in(s.P,s.Q,s.T)); return P,normals(P,Q,T),np.concatenate(s.C),Q,T
    def fill(s,me):
        P,N,C,Q,T=s.all(); a,b=len(Q),len(T); me.clear_geometry(); me.vertices.add(len(P)); me.vertices.foreach_set("co",P.astype("f4").ravel()); me.loops.add(a*4+b*3); me.loops.foreach_set("vertex_index",np.concatenate([Q.ravel(),T.ravel()]).astype("i4")); me.polygons.add(a+b); me.polygons.foreach_set("loop_start",np.concatenate([np.arange(a)*4,a*4+np.arange(b)*3]).astype("i4")); me.polygons.foreach_set("material_index",np.concatenate(s.mq+s.mt).astype("i4")); me.materials.clear(); [me.materials.append(m) for m in s.m]
        me.update(calc_edges=True); me.shade_smooth(); me.attributes.new("custom_normal","FLOAT_VECTOR","POINT").data.foreach_set("vector",N.astype("f4").ravel()); me.attributes.new("Col","FLOAT_COLOR","POINT").data.foreach_set("color",C.astype("f4").ravel()); me.update()
    def obj(s,name,on=None,at=None):
        me=bpy.data.meshes.new(name); s.n and s.fill(me); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); o.parent=on
        if at is not None: o.location=at
        return o
class Live:
    """A mesh that stays and is bent anew for every picture."""
    def __init__(s,name,on): s.o=Part().obj(name,on); s.key=None
    def show(s,p):
        me=s.o.data
        if not p.n:
            if s.key: me.clear_geometry(); me.update(); s.key=None
            return
        k=(p.n,tuple(len(q) for q in p.Q),tuple(len(q) for q in p.T),tuple(m.name for m in p.m))
        if k!=s.key: p.fill(me); s.key=k; return
        P,N,C,_,_=p.all(); me.vertices.foreach_set("co",P.astype("f4").ravel()); me.attributes["custom_normal"].data.foreach_set("vector",N.astype("f4").ravel()); me.attributes["Col"].data.foreach_set("color",C.astype("f4").ravel()); me.update()
# ---------- what things are made of ----------
class Mx:
    """Writes a material in short: every call makes one node and gives back its socket."""
    def __init__(s,name): s.m=bpy.data.materials.new(name); s.t=s.m.node_tree; s.p=next(x for x in s.t.nodes if x.type=="BSDF_PRINCIPLED")
    def set(s,k,v):
        if isinstance(v,bpy.types.NodeSocket): s.t.links.new(v,k)
        elif isinstance(v,(tuple,list,np.ndarray)): v=[float(x) for x in v]; k.default_value=v+[1.]*(len(k.default_value)-len(v))
        else: k.default_value=v
    def node(s,typ,out=0,ins={},**kw):
        n=s.t.nodes.new("ShaderNode"+typ)
        for k,v in kw.items(): setattr(n,k,v)
        for k,v in ins.items(): s.set(n.inputs[k],v)
        return n.outputs[out]
    def f(s,op,a,b=0.,c=0.): return s.node("Math",0,{0:a,1:b,2:c},operation=op)
    def mix(s,k,a,b,mode="MIX"): return s.node("Mix",2,{0:k,6:a,7:b},data_type="RGBA",blend_type=mode)
    def step(s,v,a,b): return s.node("MapRange",0,{0:v,1:a,2:b,3:0.,4:1.},interpolation_type="SMOOTHSTEP")
    def col(s): n=s.node("VertexColor",0,layer_name="Col").node; return n.outputs[0],n.outputs[1]
    def out(s,**kw):
        for k,v in kw.items(): s.set(s.p.inputs[k.replace("_"," ")],v)
        return s.m
def once(f):
    """Each material is made one time for a film."""
    def g(*a):
        k=(f.__name__,)+a
        if k not in S["m"]: S["m"][k]=f(*a)
        return S["m"][k]
    return g
@once
def vinyl():
    """Cast vinyl under a clear coat. Colour and gloss come from the points."""
    g=Mx("vinyl"); c,a=g.col(); return g.out(Base_Color=c,Roughness=a,Specular_IOR_Level=.40,Coat_Weight=1.,Coat_Roughness=.045,Emission_Color=c,Emission_Strength=.09)
@once
def satin():
    """The stickers of the face: a dull film, so that no mirrored window hides an eye."""
    g=Mx("satin"); c,a=g.col(); return g.out(Base_Color=c,Roughness=.5,Specular_IOR_Level=.10,Emission_Color=c,Emission_Strength=.20)
@once
def metal_():
    g=Mx("metal"); c,a=g.col(); return g.out(Base_Color=c,Roughness=a,Metallic=1.,Coat_Weight=.6,Coat_Roughness=.08,Emission_Color=c,Emission_Strength=.10)
@once
def printed():
    """A sticker: flat ink under a clear film with a streak of light across it."""
    g=Mx("sticker"); c,a=g.col(); p=g.node("SeparateXYZ",0,{0:g.node("NewGeometry",0)}).node.outputs; d=g.f("FRACT",g.f("MULTIPLY",g.f("ADD",p[0],g.f("MULTIPLY",p[2],.52)),.62)); k=g.f("ADD",g.f("MULTIPLY",g.step(d,.06,.07),g.step(d,.20,.19)),g.f("MULTIPLY",g.step(d,.235,.245),g.step(d,.275,.265))); c=g.mix(g.f("MULTIPLY",k,.13),c,(1,1,1))
    return g.out(Base_Color=g.mix(.5,c,(0,0,0)),Roughness=a,Specular_IOR_Level=.4,Coat_Weight=.55,Coat_Roughness=.10,Emission_Color=c,Emission_Strength=.50)
# ---------- timing: snap and hold ----------
BEAT=60/110
class Snap:
    """How far a change has come after dt seconds: it hits hard, goes past the goal and holds. f: how fast, z: how soon it is quiet, late: how much later it starts."""
    def __init__(s,f,z,late=0.): s.z,s.w,s.late=np.asarray(z,float),TAU*np.asarray(f,float),np.asarray(late,float); s.q=s.w*np.sqrt(1-s.z**2)
    def __call__(s,dt): d=np.maximum(0,dt-s.late); return 1-np.exp(-s.z*s.w*d)*(np.cos(s.q*d)+s.z*s.w/s.q*np.sin(s.q*d))
HIT=Snap(2.9,.42); ARM=Snap(2.8,.44,.015); HAND=Snap(3.4,.55); PROP=Snap(3.0,.40)
GLIDE=Snap(2.6,.97)
def flow(o,t,val,S):
    """The value now: every change so far, each still swinging a little, so nothing ever jumps."""
    K=o["keys"]; last=np.asarray(val(K[0]),float); x=last.copy()
    for k in K[1:]:
        if k["t"]>t+1e-6: break
        y=np.asarray(val(k),float); x=x+(y-last)*S(t-k["t"]); last=y
    return x
def wind(o,t):
    """A short crouch just before every change, let go by the change."""
    w=0.
    for k in o["keys"][1:]:
        d=t-k["t"]
        if d>0: w+=1-float(HIT(d))
        elif d>-.22: w+=ease((d+.22)/.22)
    return w
JUMP=dict(calm=.0,happy=.15,proud=.07,worried=.03,sad=.0,angry=.06,shocked=.17,tired=.0)
def jump(o,t):
    """Off the ground at the change, and the squash when it lands."""
    h=q=0.
    for k in o["keys"][1:]:
        d=t-k["t"]; a=JUMP[k["face"]]
        if d<=0 or not a: continue
        T_=.20+.5*a; u=(d-.02)/T_; h+=a*4*u*(1-u) if 0<u<1 else 0.
        if u>=1: e=d-.02-T_; q+=a*1.1*math.exp(-9*e)*math.sin(22*e)
    return h,q
def loud(o,t,wide=1.):
    """The voice now, from the pictures around this one."""
    T_=o["talk"]
    if not T_: return 0.
    f=t*FPS; i=np.arange(int(f)-6,int(f)+8); w=np.exp(-((i-f)/wide)**2); return float((w*np.array([T_[int(j)] if 0<=j<len(T_) else 0. for j in i])).sum()/w.sum())
# ---------- what a feeling looks like ----------
_F=dict(bi=.200,bo=.205,ba=.018,bd=.012, lid=.36,sl=0.,low=-1.15,es=1.,ps=1.,gx=0.,gz=0., mx=.03,mw=.150,mc=.030,mt=.022,up=0.,dn=0.,mp=2.4,mv=0.,tt=.055,tb=0.,tg=.6,bl=.55, nod=0.,roll=0.,yaw=0., lean=0.,side=0.,twist=0.,sink=0.,tall=0.,shr=0., fx=.320,toe=17.,kn=.35,go=.7, tear=0.,sweat=0.)
_n=list(_F); _i={k:i for i,k in enumerate(_n)}; _f=lambda **k:np.array([{**_F,**k}[x] for x in _n],float)
FEEL=dict( # brows inside, outside, arch, how much one is higher | lid, its slant, the lower lid, size of eye and pupil, where it looks | mouth: place, width, corners, slant, open up and down, how square, wave, teeth above and below, tongue | cheeks | head | body | feet, knees, groove
 calm=_f(bi=.226,bo=.214,ba=.034,bd=0.,lid=.62,low=-.86,ps=1.10,mx=.0,mw=.150,mc=.062,mt=.006,bl=.9),
 happy=_f(bi=.262,bo=.236,ba=.036,lid=.98,low=-.10,ps=1.10,mx=.0,mw=.232,mc=.070,mt=.0,dn=.180,mp=2.6,tt=.066,tg=1.,bl=1.15,nod=-7,roll=5,lean=-5,side=2,tall=.035,shr=.04,fx=.36,toe=22,kn=.5,go=1.),
 proud=_f(bi=.196,bo=.236,ba=.022,bd=.048,lid=.12,low=-.86,gz=-.05,mx=.055,mw=.172,mc=.044,mt=.058,bl=.8,nod=-10,roll=-5,yaw=-6,lean=-8,tall=.03,shr=-.01,fx=.36,toe=26,kn=.3,go=.85),
 worried=_f(bi=.292,bo=.168,ba=.0,bd=0.,lid=.92,sl=-.30,ps=.74,gx=.35,gz=-.12,mx=.0,mw=.150,mc=-.018,mt=.0,up=.040,dn=.046,mp=7.,mv=.016,tt=.2,tg=0.,bl=.4,nod=5,roll=-7,yaw=5,lean=6,side=-3,sink=.03,tall=-.03,shr=.07,fx=.27,toe=-5,kn=-.5,go=.35,sweat=1.),
 sad=_f(bi=.268,bo=.128,ba=-.004,bd=0.,lid=.34,sl=-.50,ps=1.06,gz=-.42,mx=.0,mw=.150,mc=-.092,mt=.0,mp=2.,tg=0.,bl=.35,nod=15,roll=-7,lean=15,sink=.05,tall=-.06,shr=-.07,fx=.28,toe=5,kn=-.1,go=.15,tear=1.),
 angry=_f(bi=.088,bo=.244,ba=-.004,bd=0.,lid=.50,sl=.62,low=-.78,ps=.82,mx=.0,mw=.176,mc=-.046,mt=.0,up=.052,dn=.062,mp=5.,tt=.050,tb=.044,tg=0.,bl=1.5,nod=7,roll=4,lean=10,tall=.0,shr=.06,fx=.38,toe=20,kn=.7,go=.45),
 shocked=_f(bi=.382,bo=.352,ba=.030,bd=0.,lid=1.3,es=1.24,ps=.50,mx=.0,mw=.122,mc=.0,mt=.0,up=.080,dn=.175,mp=2.8,tt=.038,tg=.8,bl=.2,nod=-6,lean=-9,tall=.07,shr=.08,fx=.36,toe=14,kn=.2,go=0.),
 tired=_f(bi=.176,bo=.142,ba=.010,bd=0.,lid=-.16,sl=-.12,low=-.80,gz=-.25,mx=.02,mw=.110,mc=-.022,mt=-.020,dn=.052,mp=2.2,tt=0.,tg=1.6,bl=.3,nod=9,roll=13,lean=9,side=6,sink=.05,tall=-.04,shr=-.06,fx=.30,toe=20,kn=.2,go=.12))
_body=np.array([_i["nod"]<=i<_i["tear"] for i in range(len(_n))]); MOOD=Snap(np.where(_body,2.6,4.0),np.where(_body,.40,.52),np.where(_body,.0,.0))
class Now:
    """The numbers of this moment by name."""
    def __init__(s,v): s.__dict__.update(zip(_n,(float(x) for x in v)))
# an arm, for the right of the picture: wrist from the shoulder | where the elbow points | where the fingers point | where the palm looks | curl of the pointing finger, of the others, thumb folded in, fingers spread
_a=lambda w,e,f,n,h:np.array((*w,*e,*f,*n,*h),float)
ARMS=dict(
 rest=_a((.17,-.08,-.80),(1,.6,0),(.05,-.16,-1),(-1,-.35,.1),(.34,.42,.30,.1)),
 open=_a((.50,-.24,.40),(1,.1,-.8),(.30,-.10,1),(-.15,-1,.05),(0,.02,-.2,1.)),
 fist=_a((.42,-.30,.30),(1,.1,-.8),(.06,-.12,1),(-.35,-1,0),(1,1,1,0)),
 over=_a((-.66,-.44,-.26),(.5,-.2,-1),(-1,-.10,.24),(-.1,1,0),(.25,.3,.5,.1)),
 under=_a((-.60,-.37,-.40),(.6,-.1,-1),(-1,.10,.05),(-.1,1,0),(.5,.5,.6,0)),
 hip=_a((.12,-.20,-.52),(1,.3,.2),(-.80,-.30,-.45),(-.3,.8,-.4),(.9,.95,.5,0)),
 bite=_a((-.17,-.52,.16),(.8,0,-1),(-.42,.10,.95),(-.2,1,.2),(.70,.85,.5,.1)),
 brace=_a((-.30,-.44,-.46),(.6,0,-1),(-1,-.10,.32),(-.1,1,0),(.3,.35,.4,.1)),
 slack=_a((.02,-.26,-.80),(.7,.6,0),(-.02,-.04,-1),(-.55,.85,0),(.30,.36,.35,0)),
 wag=_a((.22,-.44,.20),(1,.1,-.9),(-.10,-.16,1),(-.25,-1,0),(0,1,1,0)),
 down=_a((.26,-.30,-.46),(1,.5,0),(.05,-.85,-.35),(-1,0,0),(1,1,1,0)),
 whoa=_a((.36,-.32,.36),(1,.1,-.8),(.16,-.02,1),(-.12,-1,.05),(0,0,-.3,1.25)),
 limp=_a((.06,-.24,-.82),(.8,.6,0),(-.03,.02,-1),(-.8,.5,0),(.24,.30,.2,0)),
 show=_a((.15,-.50,-.20),(1,.2,-.7),(.05,-.12,1),(-.08,-1,0),(.22,.30,.55,.2)),
 two=_a((-.12,-.60,-.38),(1,.2,-.6),(-.42,-.50,.42),(-.62,.0,.80),(.18,.22,.2,.3)),
 call=_a((.21,-.15,.36),(1,-.1,-.7),(-.10,-.04,1),(-1,-.15,0),(.50,.55,.3,.1)),
 chop=_a((.17,-.54,-.10),(1,.3,-.7),(-.10,-.62,.70),(-1,-.10,-.1),(.02,.02,.55,0)),
 give=_a((.30,-.46,-.20),(1,.3,-.7),(.55,-.62,.36),(-.1,-.25,1),(.05,.08,-.1,.6)))
STAND=dict(calm=("rest","rest"),calm1=("rest","hip"),calm2=("hip","rest"),happy=("open","fist"),proud=("under","over"),worried=("brace","bite"),sad=("slack","slack"),angry=("down","wag"),shocked=("whoa","whoa"),tired=("limp","limp"))
def ik(a,b,l1,l2,out):
    """The elbow or knee, and the wrist or ankle where it can really be."""
    d=b-a; n=np.linalg.norm(d)+1e-9; u=d/n; n2=min(n,(l1+l2)*.996); o=out-u*(out@u); o=o/(np.linalg.norm(o)+1e-9); k=(l1*l1-l2*l2+n2*n2)/(2*n2); return a+u*k+o*math.sqrt(max(0,l1*l1-k*k)),a+u*n2
def fingers(h,big=1.):
    """A big hand: three thick fingers and a thumb. z runs along it, the palm looks to -y, the thumb is at +x."""
    i,c,th,sp=h; G=[]; r=.064
    def palm(P): k=np.clip((P[:,2]-.02)/.24,0,1); return np.stack([P[:,0]*(.70+.30*k),P[:,1]*(.86+.14*k),P[:,2]],1)
    G.append(block((.158,.074,.128),.066,3,1,2,lambda P:palm(P+(0,0,.142)))); d=lambda a,s:A_(math.sin(s)*math.cos(a),-math.sin(a),math.cos(s)*math.cos(a))
    for x,k,l in((.104,i,.100),(.0,c,.108),(-.104,c,.096)):
        a,s=k*1.45,x*sp*3.2; p=A_(x,-.004,.225); q=p+d(a*.55,s)*l*.72; w=q+d(a*1.35,s)*l*.80; e=w+d(a*2.15,s)*l*.66; G.append(rod([p-d(0,s)*.03,p+d(a*.2,s)*.02,q,w,e],[r*.98,r,r,r*.97,r*.90],9,.86,3))
    k=max(0,min(1,th)); o=A_(.105,-.012,.085); a1=A_(.176,-.052-.05*k,.150); a2=A_(.236-.16*k,-.066-.092*k,.232-.018*k); a3=A_(.262-.262*k,-.070-.105*k,.296-.085*k); m=min(0,th); G.append(rod([o,a1+(m*-.02,0,0),a2+(m*-.10,0,m*.06),a3+(m*-.18,0,m*.10)],[r*1.06,r*1.04,r,r*.92],9,.86,3)); return G
def frame(f,n,q):
    """How a hand stands in the room: columns are the way of the thumb, away from the palm, along the fingers."""
    f=unit(f); n=unit(n-f*(n@f)); return np.stack([-q*np.cross(f,n),-n,f],1)
# ---------- the face: thick stickers on the head ----------
HIP=1.16; NECK=.745; EYE=.600 # the hip joint; the neck above it; the eyes above the neck
MOUTH=-.300; RED="#6E0F22"; TONGUE="#F2647C"
def smin(a,b,k=.03): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def smax(a,b,k=.03): return -smin(-a,-b,k)
def eye(p,c,f,q,blink,seen):
    """One eye: a white half-moon under a heavy lid that is a straight bar when cool and an arch when wide open. u runs from the nose outwards."""
    F,ex,n=c.form,c.ex,23; a,h=.172*c.es*f.es,.150*c.es*f.es; x=q*ex+a*np.sin(ls(-1,1,n)*PI/2); u=q*(x-q*ex)/a; full=np.maximum(0,1-abs(u)**2.5)**.46; line=h*(f.lid+f.sl*u*.85); hi=smin(h*full,line,.02); lo=smax(-h*full,h*(f.low-.55*u*u),.02); lo=np.minimum(lo,hi-.004); shut=lo*.80+hi*.20 if f.low<-.6 else hi; hi,lo=hi*(1-blink)+(shut+.003)*blink,lo*(1-blink)+(shut-.003)*blink
    z=lambda v:v+c.ez; lay=lambda x,l,h_,d,col,up=0.,gl=.18,b=.005:p.add(F.lay(band(x,z(l),z(h_),d,b),up+(.034 if c.thing else 0.)),col,gl,m=satin())
    wide=lambda k:q*ex+(x-q*ex)*k
    lay(wide(1.075),lo-.017,hi+.006,.012,INK); lay(x,lo,hi,.018,c.white)
    r=.094*c.es*f.ps; px,pz=q*ex+(f.gx+seen[0])*a*.42,(f.gz+seen[1])*h*.55; v=np.sin(ls(-1,1,15)*PI/2); X=px+r*v; w=r*np.maximum(0,1-abs(v)**2.3)**.45; L,H=np.interp(X,x,lo),np.interp(X,x,hi); l,g=np.maximum(pz-w,L),np.minimum(pz+w,H); m=(l+g)/2; l,g=np.where(l>g,m,l),np.where(l>g,m,g); lay(X,l,g,.024,c.iris)
    k=r*.36; X=px-r*.30+k*A_(-1,-.5,.5,1); cz=min(pz+r*.34,float(np.interp(px,x,hi))-k-.026); L=np.interp(X,x,lo); l=np.maximum(cz-k,L); g=np.maximum(l,np.minimum(cz+k,np.interp(X,x,hi)-.012)); lay(X,l,g,.030,"#FFFFFF",0.,.1,.003)
    e=ls(-1.10,1.20 if c.woman else 1.13,n)*q; e=np.sort(e); U=e*q; arc=h*1.05*np.sqrt(np.maximum(.02,1-(U/1.24)**2)); bar=smin(arc,h*(f.lid+f.sl*U*.85),.03); bar=bar*(1-blink)+np.interp(U,np.sort(u),(shut if q>0 else shut[::-1]))*blink; wing=(.075 if c.woman else .0)*np.clip((U-.72)/.48,0,1)**1.6; t=(.030 if c.woman else .027)*(.62+.38*np.clip((U+1.1)/1.0,0,1)); X=q*ex+a*e
    top=np.maximum(bar+.012,h*1.20*np.sqrt(np.maximum(.03,1-(U/1.20)**2))); lay(X,bar,top,.020,c.shade,0.,.30); lay(X,bar-t*.55+wing*.8,bar+t+wing,.034,c.line,0.,.16,.006)
    if c.woman:
        for i in(0,1): U0=.80+.20*i; z0=float(np.interp(U0,U if q>0 else U[::-1],bar if q>0 else bar[::-1]))+.02+.02*i; O=soft([(0,-.016),(.085,.050+.012*i),(.012,.024)],.004,1)*(q,1)+(q*ex+q*a*U0,z(z0)); p.add(F.lay(plate(O,.034,.005)),c.line,.16)
    bag=float(np.clip((.12-f.lid)/.24,0,1)); O=ls(-.62,.62,9); lay(q*ex+a*O,-h*1.22-.020*(1-O**2),-h*1.22+.008*(1-O**2),.010,c.shade,-.03*(1-bag),.3)
def brow(p,c,f,q):
    """A block that floats a little in front of the forehead."""
    u=ls(-1,1,9); w=c.browlen; lift=f.bd if q>0 else 0.; z=f.bi+(f.bo-f.bi)*(u+1)/2+f.ba*(1-u*u)*1.3+lift+c.ez; t=np.interp(u,(-1,.2,1),c.browfat); x=q*(c.ex+.004)+q*w*u; g=(x,z-t,z+t); g=tuple(v[::-1] for v in g) if q<0 else g; p.add(c.form.lay(band(*g,.040,.010),.030),c.browcol,.22)
def mouth(p,c,f,v):
    """A big graphic mouth: a bold line that opens to a dark red shape with teeth and a tongue. v: how loud."""
    F=c.form; n=27; u=np.sin(ls(-1,1,n)*PI/2); w=f.mw*c.mw*(1-.10*v); up,dn=f.up+.022*v,f.dn+v*(.125 if f.dn<.1 else .035); mz=c.ez+MOUTH+(.012 if c.lipz else 0); k=np.maximum(0,1-abs(u)**f.mp)**(1/f.mp); zc=mz+f.mt*u+f.mc*(u*u-.35)+f.mv*np.sin(u*10); hi,lo=zc+up*k,zc-dn*k; x=f.mx+w*u; e=np.sqrt(np.maximum(0,1-(u*.985)**2))
    lay=lambda x,l,h,d,col,up=0.,gl=.18,b=.005:p.add(F.lay(band(x,l,h,d,b),up),col,gl,m=satin()); X=f.mx+(w+.020)*u; t=.020*(.70+.30*e)
    if c.ring is not None: lay(f.mx+(w+.052)*u,lo-t-.030*(.4+.6*e),hi+t+.022*(.4+.6*e),.012,c.ring,c.ringup,.3) # the skin round the mouth, on a beard
    b0=c.ringup
    if c.lip is not None: g=np.clip(1-abs(u)**2.2,0,1); lay(f.mx+(w+.010)*u,lo-t-.036*g,hi+t+(.030-.012*np.exp(-(u/.16)**2))*g,.014,c.lip,b0,.12)
    lay(X,lo-t,hi+t,.018,c.line,b0); lay(x,lo,hi,.021,RED,b0,.35)
    s=.56*w; T=f.mx+.012+s*u; q=lambda a:np.interp(T,x,a); L,H=q(lo),q(hi); top=np.minimum(H,L+(H-L)*.50*f.tg*np.maximum(0,1-abs(u)**2.6)**.4); lay(T,L,np.maximum(L,top),.026,TONGUE,b0,.15)
    j=.965; L,H=np.interp(f.mx+w*u*j,x,lo),np.interp(f.mx+w*u*j,x,hi); lay(f.mx+w*u*j,np.maximum(L,H-f.tt*np.minimum(1,(H-L)/.03)),H,.030,"#FFFFFF",b0,.12); lay(f.mx+w*u*j,L,np.minimum(H,L+f.tb*np.minimum(1,(H-L)/.03)),.030,"#FFFFFF",b0,.12)
    for U in(-.66,-.33,0,.33,.66): g=f.mx+w*U+A_(-.0035,.0035); H,L=np.interp(g,x,hi),np.interp(g,x,lo); lay(g,np.maximum(L,H-f.tt*np.minimum(1,(H-L)/.03)),H,.0325,"#B9B4C4",b0,.2,.001); lay(g,L,np.minimum(H,L+f.tb*np.minimum(1,(H-L)/.03)),.0325,"#B9B4C4",b0,.2,.001)
    bite=float(np.clip((f.tt-.10)/.06,0,1)); g=(hi+lo)/2; lay(x*1.,g-.005*bite,g+.005*bite,.033,"#8C8798",b0-.03*(1-bite),.2,.001)
    d=float(np.clip(f.mt*22,0,1)); zr=float(zc[-1]); Z=ls(-1,1,7); P=np.stack([f.mx+w+.030+.020*(1-Z*Z),zr+Z*.046*max(.05,d)],1); p.add(F.lay(plate(stroke(P,.0105,3),.018,.004),b0-.03*(1-d)),c.line,.18)
    if c.tash: # two pointed wings that ride on the upper lip
        for q in(-1,1): U=ls(0,1,13); W=.255; zz=mz+.088+.6*up+.30*(f.mc+q*f.mt)*U**1.4; g=(q*U*W+q*.012+f.mx*.6,zz-(.046*(1-U**2.2)+.004)-.030*U*(1-U)*2,zz+.052*(1-U)**.55+.034*U**3); g=tuple(a[::-1] for a in g) if q<0 else g; p.add(F.lay(band(*g,.062,.016),c.ringup),c.beardcol,.22)
def cheeks(p,c,f):
    """Two slanted strokes on every cheek: the mark of this cast."""
    k=min(1.,max(0,f.bl)*.62)
    for q in(-1,1):
        for i in(0,1): O=stroke(np.stack([q*A_(-.018,.018),A_(-.042,.042)],1),.0125,3)+(q*(c.ex+.135+.052*i),c.ez-.225+.006*i); p.add(c.form.lay(plate(O,.010,.003)),mixc(c.skin,c.blush,k),.25)
def bead(s,k=.55):
    """A drop: round below, pointed above."""
    a=ls(0,PI,12); u=(1-np.cos(a))/2; return lathe(np.stack([np.maximum(.01,np.sin(a)*(1-k*u))*s*.62,(u*1.24-.62+.5*u**2.4)*s],1),12)
def tears(p,c,f,t):
    """Glossy drops: a tear that runs down, sweat on the forehead."""
    for amount,x0,z0,z1,T_,sh in((f.tear,-(c.ex+.02),-.16,-.50,1.5,.35),(f.tear,c.ex+.05,-.16,-.46,1.9,.05),(f.sweat,.455*c.wide,.24,-.02,1.7,.35)):
        u=(t/T_+sh)%1; s=.085*max(0,min(1.,amount))*math.sin(PI*min(1,u*1.25))**.6 if u<.8 else 0.; z=z0+(z1-z0)*u*u; P=c.form.on(x0,z+c.ez,.012); p.add(bead(max(.0005,s)),"#8FDBFF",.05,at=P)
# ---------- the head and its hair: bold blocks with sharp steps ----------
def put(o,R=None,at=(0,0,0),s=(1,1,1)): o.matrix_basis=Matrix.LocRotScale(V([float(x) for x in at]),Matrix([[float(x) for x in r] for r in (R if R is not None else np.eye(3))]).to_quaternion(),V([float(x) for x in s]))
def skull(c,wide,tall,square,woman):
    """A loaf: flat top, broad jaw, flat planes with soft edges."""
    h=lambda z:.55+(z-.55)*tall; r=.27-.13*square; j=.94 if woman else 1.03; c.wide=wide; c.top=h(1.015)
    rows=[(h(.035),.475*wide*j,.345,r*.8,.02),(h(.17),.555*wide*j,.415,r,.0),(h(.38),.580*wide*(.985 if woman else 1.),.440,r,.0),(h(.62),.565*wide,.440,r,.0),(h(.85),.540*wide,.430,r*.95,.01),(c.top,.515*wide,.415,r*.9,.015)]
    return Form(rows,.13,.17,5,5,.045,13)
def slab(O,y0,y1,b=.035): return plate(O,y0-y1,b,y0,True) # a thick piece cut along an outline, from y0 at the back to y1 in front
def hairs(c,h,L,hc,pal):
    """What sits on the head, one bold moulded piece for every value. h: the still part."""
    F,W,T=c.form,c.wide,c.top; kind=L.get("hair","crop"); hat=L.get("hatColor",pal[1]); col=lin(hc); lite=mixc(col,(1,1,1),.030 if lum(hc)<.05 else .07) if lum(hc)<.4 else mixc(col,(0,0,0),.10); add=lambda g,k=None,gl=.20:h.add(g,col if k is None else k,gl); up=lambda z:T-1.015+z
    line=lambda front,side,back,burn=None:(lambda a:np.interp(abs(a),(0,34,46,72,84,96,112,140,180),(front,front,front-.02,front-.06,side if burn is None else burn,side if burn is None else burn,side,back,back)))
    if kind in("crop","side","slick","spark"): # a faded side, then the piece on top
        add(F.shell(line(up(.89),.50,.16,.42),.020),mixc(c.skin,hc,.62),.35); add(F.shell(line(up(.91),.66,.34,.62),.045))
    if kind=="crop":
        add(slab(soft([(-.53*W,up(.86)),(.53*W,up(.86)),(.57*W,up(1.20)),(-.55*W,up(1.26))],(.05,.05,.10,.10),4),.36,-.40,.05)); add(slab(soft([(-.49*W,up(.88)),(.49*W,up(.88)),(.52*W,up(1.12)),(-.50*W,up(1.17))],.06),-.38,-.475,.03),lite)
        for q in(-1,1): h.add(plate(bolt(.20),.018,.005),pal[1],.2,R=turn(0,0,90*q),at=(q*(.575*W+.018),-.06,.72))
    elif kind=="side": # a wave in three steps, blown over to one side
        wave=lambda k,dx,dz:soft([(-.50*W+dx,up(.89)),(.50*W,up(.86)),(.66*W-dx*.2,up(.96)),(.70*W-dx*.5,up(1.17)+dz*.7),(.52*W-dx*.4,up(1.41)+dz),(.16*W,up(1.40)+dz),(-.20*W,up(1.24)+dz),(-.45*W+dx,up(1.04)+dz*.5)],(.05,.05,.07,.10,.12,.16,.14,.10),5)
        add(slab(wave(0,0,0),.34,-.10,.05)); add(slab(wave(1,.05,-.075),-.05,-.32,.045)); add(slab(wave(2,.12,-.155),-.27,-.515,.045)); add(slab(soft([(-.36*W,up(.955)),(.40*W,up(.900)),(.60*W,up(1.00)),(.50*W,up(1.15)),(.12*W,up(1.14)),(-.28*W,up(1.05))],(.03,.05,.06,.08,.10,.06),4),-.48,-.575,.035),lite)
    elif kind=="slick": # ridges from the forehead to the neck
        for i,x in enumerate((-.42,-.215,0,.215,.42)): z=up(1.10+.075*(1-(x/.42)**2)); f_=-.47 if i==2 else -.44; add(rod([(x*W*.86,f_-.01,up(.80) if i==2 else up(.875)),(x*W*.96,f_-.035,z-.10),(x*W,-.18,z+.015),(x*W,.18,z-.03),(x*W*.98,.43,z-.24),(x*W*.92,.47,.42)],[.060,.112,.128,.128,.118,.075],12,.72,6,3,(1,0,0.)),None if i%2 else lite)
    elif kind=="spark": # fat wedges like a crown of rays
        for k,(y0,y1,zz,R_) in enumerate(((.36,.06,0,.62),(.04,-.24,-.03,.56),(-.22,-.50,-.07,.47))):
            n=(5,4,3)[k]
            for i in range(n): a=ls(*((-66,66),(-50,50),(-40,44))[k],n)[i]; r=math.radians(a); b=A_(math.sin(r)*.34*W,up(.84)); d=A_(math.sin(r)*1.02,math.cos(r)); m=A_(d[1],-d[0]); w=(.150,.170,.190)[k]; O=soft([b-m*w,b+m*w,b+d*R_*.62+m*w*.62,b+d*R_*(1.0+.06*math.sin(i*2.1+k))+m*.02],(.03,.03,.05,.018),3); add(slab(O,y0,y1,.030),lite if (i+k)%2 else None)
    elif kind=="curly": # rows of fat balls
        add(F.shell(line(up(.86),.62,.18,.50),.030)); rows=((.27,.84,.120,9,-84,84),(.10,1.005,.128,6,-62,62)); G=ball(1,14,9)
        for a in range(-100,101,25): r=math.radians(a); s_=.135 if abs(a)>80 else .128; P=(math.sin(r)*.575*W,-math.cos(r)*.43+.01,up(.97)-.12*(abs(a)/100)**2); add(move(G,at=P,s=(s_,s_,s_)),lite if (a//25)%2 else None)
        for a in range(0,360,30): r=math.radians(a+15); P=(math.sin(r)*.42*W,-math.cos(r)*.33+.02,up(1.13)); add(move(G,at=P,s=(.138,.138,.138)),lite if (a//30)%2 else None)
        for a in range(0,360,60): r=math.radians(a); P=(math.sin(r)*.21*W,-math.cos(r)*.18+.02,up(1.225)); add(move(G,at=P,s=(.140,.140,.140)),lite if (a//60)%2 else None)
        add(move(G,at=(.0,.0,up(1.27)),s=(.14,.14,.13)))
        for q in(-1,1):
            for y,z in((.10,.62),(.30,.60),(.44,.70),(.02,.80)): add(move(G,at=(q*.56*W,y,z),s=(.125,.125,.125)))
        for x,z in((-.36,.66),(-.12,.62),(.12,.62),(.36,.66),(-.24,.44),(0,.40),(.24,.44)): add(move(G,at=(x*W,.45,z),s=(.13,.12,.13)))
    elif kind=="bald":
        add(F.shell(lambda a:np.interp(abs(a),(0,70,84,96,115,180),(up(.99),up(.99),.40,.40,.44,.18)),.012),c.skin,.10); h.add(ringed(F,.76,.16,.040),col,.25)
    elif kind=="cap": # flat brim, a little turned, a round sticker on it
        add(F.shell(line(up(.80),.52,.22,.44),.020)); hx=lin(hat); r2=pal[0] if abs(lum(hat)-lum(pal[0]))>.06 else INK; R=turn(0,0,-9); zc=up(.80); g=Form([(zc,.592*W,.500,.30,0),(zc+.20,.585*W,.495,.30,0),(zc+.36,.52*W,.44,.28,.01),(zc+.47,.38*W,.33,.24,.02)],.13,.02,5,4,.03,8); h.add(move(g.skin(),R),hx,.24); h.add(move(ball((.05,.05,.03),12,8),at=(0,.02,zc+.475)),r2,.2)
        brim=soft([(-.56*W,-.30),(.56*W,-.30),(.60*W,-.58),(.42*W,-.86),(-.42*W,-.86),(-.60*W,-.58)],(.05,.05,.16,.22,.22,.16),6); M=turn(-4,0,-9); bg=plate(brim,.050,.018,0,True); bg=(np.stack([bg[0][:,0],bg[0][:,2],-bg[0][:,1]],1),bg[1][:,::-1],bg[2][:,::-1]); bg[0][:,2]+=-.10*(bg[0][:,0]/(.6*W))**2; h.add(move(bg,M,(0,0,zc+.035)),r2,.2); st_=plate(disc(.085,24),.008,.003); h.add(move(st_,M@turn(-90,0,0),(.27*W,-.70,zc+.030+.050)),"#F3C64A",.12); h.add(move(plate(star(8,.058,.030,.004),.006,.002),M@turn(-90,0,0),(.27*W,-.70,zc+.090)),INK,.2)
        h.add(move(plate(soft([(-.17,-.11),(.17,-.11),(.15,.12),(-.15,.12)],.03),.024,.007),R@turn(8,0,0),R@A_(0,-.492,zc+.205)),"#FFFFFF",.18); h.add(move(plate(bolt(.21),.020,.005),R@turn(8,0,0),R@A_(0,-.512,zc+.205)),r2,.2)
        for q in(-1,0,1): h.add(rod([R@A_(q*.36*W,-.455 if q else -.0,zc+.02) if q else R@A_(0,.0,zc+.48),R@A_(q*.30*W,-.34,zc+.33) if q else R@A_(0,.25,zc+.44),R@A_(q*.12*W,-.1,zc+.47) if q else R@A_(0,.48,zc+.15)],.010,6),mixc(hx,(0,0,0),.22),.3)
    elif kind=="turban": # smooth rings laid over each other, crossing above the forehead
        hx=lin(hat); h2=mixc(hx,(0,0,0),.10); add(F.shell(line(up(.86),.50,.14,.40),.022)); a=np.arange(28)*TAU/28; z0=up(.86)
        for i,(z,w,d,r,tilt,y) in enumerate(((.02,.565,.440,.110,11,-.01),(.10,.585,.460,.115,-11,-.01),(.22,.560,.435,.118,9,.0),(.31,.525,.405,.115,-9,.01),(.42,.440,.335,.110,6,.02),(.50,.33,.25,.10,-5,.03))):
            C=np.stack([w*W*np.sin(a),-d*np.cos(a)+y,z0+z+np.sin(a)*math.tan(math.radians(tilt))*w*.62+.045*np.cos(a)**2*(np.cos(a)>0)],1); h.add(hoop(C,r,12,.86),hx if i%2 else h2,.20)
        h.add(move(ball((.30*W,.24,.15),20,10),at=(0,.03,z0+.53)),hx,.2); jz=z0+.21; h.add(plate(soft([(0,-.125),(.088,0),(0,.125),(-.088,0)],.012,2),.05,.016,-.545),"#F6C445",.12); h.add(move(ball((.042,.032,.058),12,8),at=(0,-.605,0)),pal[0],.08); fix(h,2,(0,0,jz)); O=soft([(-.028,0),(.028,0),(.058,.20),(0,.30),(-.058,.20)],(.01,.01,.03,.01,.03),3); h.add(slab(O+(0,jz+.10),-.500,-.545,.012),"#FFFFFF",.2)
    elif kind=="bun":
        add(F.shell(line(up(.85),.48,.10,.40),.048)); parted(add,F,W,up,lite); zc=up(1.27); add(move(ball((.265,.25,.225),22,14),at=(.0,.08,zc+.02))); add(rod([(-.205,-.02,zc+.10),(-.02,-.20,zc+.06),(.21,-.05,zc-.06)],[.03,.045,.03],8,.8),lite); h.add(hoop(np.stack([.205*np.sin(np.arange(20)*TAU/20),.08+.195*np.cos(np.arange(20)*TAU/20),np.full(20,zc-.165)],1),.052,10,.9),hat,.18); [h.add(move(ball(.052,10,8),at=(.215*math.sin(a_),.08-.205*math.cos(a_),zc-.165)),"#FFFFFF" if k%2 else hat,.15) for k,a_ in enumerate(np.radians((-60,-30,0,30,60)))]
    elif kind=="plait":
        add(F.shell(line(up(.85),.48,.02,.40),.050)); parted(add,F,W,up,lite); add(move(ball((.22,.17,.20),18,12),at=(.20*W,.42,.32)))
    elif kind=="long":
        add(F.shell(line(up(.85),.50,.0,.44),.052)); O=lambda q:soft([(q*.40*W,up(1.03)),(q*.665*W,up(.88)),(q*.70*W,.40),(q*.73*W,-.36),(q*.46*W,-.40),(q*.475*W,.30),(q*.50*W,.70)],(.10,.16,.10,.045,.045,.06,.06),4)
        for q in(-1,1): add(slab(ccw(O(q)),.34,-.22,.04)); add(slab(ccw(O(q)*(.965,1)+(q*.018,.105)),-.18,-.36,.035),lite)
        add(slab(soft([(-.60*W,up(.80)),(.60*W,up(.80)),(.66*W,.0),(.69*W,-.40),(-.69*W,-.40),(-.66*W,.0)],(.1,.1,.1,.045,.045,.1),4),.54,.28,.05)); add(slab(soft([(-.56*W,up(.90)),(.56*W,up(.90)),(.50*W,up(1.10)),(-.50*W,up(1.10))],(.04,.04,.09,.09),4),.36,-.44,.05))
        for i,(x0,x1,z_) in enumerate(((-.50,-.19,.76),(-.20,.13,.80),(.12,.50,.755))): add(slab(soft([(x0*W,up(z_)),(x1*W,up(z_+(.02 if i==0 else -.02 if i==2 else 0))),(x1*W,up(1.06)),(x0*W,up(1.06))],(.03,.03,.06,.06),4),-.36,-.515-.02*(i==1),.03),lite if i==1 else None)
    elif kind=="wrap": # a head cloth in moulded folds, laid over the shoulders
        hx=lin(hat); h2=mixc(hx,(1,1,1),.16) if lum(hat)<.5 else mixc(hx,(0,0,0),.10); f=lambda z0,sp:(lambda a:np.where(abs(a)<sp,np.sqrt(np.maximum(0,1-(a/sp)**2))*.0+z0-(z0+.05)*np.clip((abs(a)-sp*.62)/(sp*.38),0,1)**1.2,-.05))
        hood=lambda g,sp,z0:F.shell(lambda a:np.where(abs(a)<sp,z0-(z0+.02)*np.clip((abs(a)-sp*.60)/(sp*.40),0,1)**1.6,-.02),g,None,14); h.add(hood(.045,58,up(.86)),h2,.24); h.add(hood(.085,66,up(.93)),hx,.24); h.add(hood(.120,82,up(1.0)),hx,.22)
        for k,(w,d,z_,r,cl) in enumerate(((.47,.36,-.01,.095,h2),)): a=np.arange(28)*TAU/28; h.add(hoop(np.stack([w*W*np.sin(a),-d*np.cos(a)+.02,z_-.10*np.cos(a)*(np.cos(a)>0)],1),r,10,.85),cl,.22)
def fix(h,n,at):
    for i in range(1,n+1): h.P[-i]=h.P[-i]+np.asarray(at,float)
def hoop(C,r,U=10,e=1.,flat=1.):
    """A closed ring of thickness r along the points."""
    C=np.asarray(C,float); n=len(C); T=unit(np.roll(C,-1,0)-np.roll(C,1,0)); m=C.mean(0); N=C-m; N=unit(N-T*(N*T).sum(1)[:,None]); B=np.cross(T,N); a=np.arange(U)*TAU/U; g=lambda v:np.sign(v)*abs(v)**e; r=np.broadcast_to(np.asarray(r,float),(n,))[:,None,None]
    R=C[:,None]+(N[:,None]*g(np.cos(a))[None,:,None]*flat+B[:,None]*g(np.sin(a))[None,:,None])*r; i=np.arange(n)[:,None]; j=np.arange(U)[None]; l=(j+1)%U; k=(i+1)%n; return R.reshape(-1,3),np.stack([i*U+j,i*U+l,k*U+l,k*U+j],-1).reshape(-1,4),NO3
def ringed(F,z1,z0,g):
    """A band round the back of the head from ear to ear, for who is bald."""
    j=np.where(abs(F.az)>=78)[0]; j=j[np.argsort(np.mod(F.az[j],360))]; Z=ls(z0,z1,8); n=len(j); up_=np.interp(abs(F.az[j]),(78,95,180),(.10,.0,-.04)); lo=np.interp(abs(F.az[j]),(78,95,180),(.22,.16,-.0)); K=ls(0,1,8)[:,None]; z=(z0+lo)+((z1+up_)-(z0+lo))*K; full=np.zeros((8,len(F.o))); full[:,j]=z; full[:,[i for i in range(len(F.o)) if i not in set(j)]]=z1
    A,B=F.pos(full,g)[:,j],F.pos(full,-.01)[:,j]; R=np.concatenate([A,B[::-1]],0); R=np.concatenate([B[:1],A,B[-1:]],0); P=R.reshape(-1,3); return P,net(len(R),n,False),NO3
def parted(add,F,W,up,lite):
    """Hair parted in the middle: two curved steps on each side."""
    for q in(-1,1):
        for k,(x1,z1,d) in enumerate(((.61,.42,.040),(.52,.60,.075))): O=soft([(q*.012,up(1.05)-.02*k),(q*.012,up(.845)+.02*k),(q*.27*W,up(.79)+.03*k),(q*(x1-.10)*W,z1+.10),(q*(x1-.03)*W,z1-.05),(q*(x1+.02)*W,z1+.02),(q*(x1+.0)*W,up(.86)),(q*.40*W,up(1.05))],(.03,.03,.12,.09,.03,.03,.12,.10),4); add(slab(ccw(O),-.20,-.445-d,.030),lite if k else None)
        add(slab(ccw(soft([(q*.012,up(.96)),(q*.56*W,up(.90)),(q*.50*W,up(1.09)),(q*.03,up(1.13))],(.02,.05,.10,.05),4)),.36,-.42,.045))
# ---------- big sneakers ----------
def last_(k=1.): return spline(A_((0,.33),(.125,.29),(.170,.16),(.172,-.02),(.205,-.22),(.225,-.40),(.165,-.56),(0,-.615),(-.165,-.56),(-.225,-.40),(-.205,-.22),(-.172,-.02),(-.170,.16),(-.125,.29))*(k,1),5,True)
def sneaker(q,upper,trim,sole,stripe,mark):
    """A chunky shoe, much too big: thick sole with a stripe, toe cap, fat laces, a bolt on the side. The toe looks to you."""
    p=Part(); O=last_(); O=O if (O[:,0]*np.roll(O[:,1],-1)-np.roll(O[:,0],-1)*O[:,1]).sum()>0 else O[::-1]; ring=lambda w,z:np.stack([*inset(O,w).T,np.full(len(O),z)],1)
    p.add(loft([ring(.045,.0),ring(.012,.012),ring(-.012,.035),ring(-.014,.062)],True,False),sole,.24); p.add(loft([ring(.004,.060),ring(.0,.064),ring(.0,.094),ring(.004,.098)],False,False),stripe,.16); p.add(loft([ring(-.014,.096),ring(-.018,.125),ring(-.010,.160),ring(.012,.172),ring(.045,.174)],False,True),sole,.22)
    for i in range(9): a=ls(-.86,.86,9)[i]; x,y=math.sin(a)*.232,-.31-.315*math.cos(a)**.9; p.add(move(block((.016,.022,.040),.010,2),turn(0,0,math.degrees(a)*1.05),(x*.985,y*1.012,.052)),stripe if i%2 else sole,.2)
    def upperpart(y0,y1,n,grow,a0=0.,lid=(True,True)):
        """The leather between two places along the foot, as arches from side to side."""
        Y=ls(y0,y1,n); w=np.interp(Y,(-.615,-.60,-.55,-.46,-.36,-.22,-.02,.16,.27,.325),(.02,.07,.135,.176,.186,.172,.150,.150,.120,.085))+grow; h=np.interp(Y,(-.615,-.59,-.52,-.42,-.30,-.14,.02,.16,.29,.325),(.02,.05,.115,.150,.170,.225,.285,.290,.300,.290))+grow; a=ls(-.10,PI+.10,17); g=lambda v,e:np.sign(v)*abs(v)**e
        P=np.stack([w[:,None]*g(np.cos(a),.72)[None],np.broadcast_to(Y[:,None],(n,17)),.165+h[:,None]*g(np.sin(a),.78)[None]],-1); P[:,[0,-1],2]=.150; return loft(P[:, ::-1] if y1>y0 else P)
    p.add(upperpart(-.40,.325,14,0.),upper,.22); p.add(upperpart(-.60,-.375,8,.012),trim,.20); p.add(upperpart(.17,.325,6,.016),mark,.18)
    p.add(move(block((.092,.032,.100),.030,3),turn(12,0,0),(0,-.205,.355)),trim,.24); p.add(move(plate(rect(.060,.036,.012),.012,.004),turn(12,0,0),(0,-.246,.392)),mark,.15) # the tongue and its label
    a=np.arange(22)*TAU/22; p.add(hoop(np.stack([.140*np.sin(a),.075-.150*np.cos(a),.440+.035*np.cos(a)],1),.045,9,.9),trim,.3) # the soft edge
    for i in range(4): y=-.330+.068*i; z=.165+float(np.interp(y,(-.42,-.30,-.14,.02),(.150,.170,.225,.285))); p.add(rod([(-.118,y+.012,z-.040),(-.060,y,z+.010),(.060,y,z+.010),(.118,y+.012,z-.040)],.0245,9,.8,3),"#FFFFFF",.24)
    for s in(-1,1): p.add(move(plate(bolt(.20,0,0,.35),.022,.006),turn(0,0,90*s)@turn(-6,0,0),(s*.153,.02,.300)),stripe,.14)
    p.P=[v*(q,1,1) for v in p.P]
    if q<0: p.Q=[v[:,::-1] for v in p.Q]; p.T=[v[:,::-1] for v in p.T]
    return p
# ---------- bodies and clothes ----------
def body_(c,b,sk,L,pal):
    """The torso in its clothes (b, from the hip joint up) and what hangs below it (sk, swings a little late)."""
    wear=L.get("wear","tee"); W_=c.woman; top,top2=L.get("top",pal[0]),L.get("top2",pal[1]); d1=mixc(top,(0,0,0),.18); l1=mixc(top,(1,1,1),.16); A,B=pal[0],pal[1]
    hem,bel,che,sho,dep,z0=dict(tee=(.475,.480,.505,.470,.325,-.17),shirt=(.450,.455,.480,.460,.315,-.19),hoodie=(.470,.505,.520,.470,.350,-.13),apron=(.450,.455,.480,.460,.310,-.15),jacket=(.480,.470,.520,.530,.325,-.30),coat=(.500,.480,.520,.520,.330,-.20),kurta=(.440,.410,.450,.440,.300,-.12),drape=(.400,.385,.440,.430,.295,-.12))[wear]
    if W_: bel-=.03; sho-=.035; che-=.02
    F=c.torso=Form([(z0,hem,dep-.01,.20,0),(.08,bel,dep,.20,0),(.36,che,dep,.20,-.005),(.58,sho,dep-.045,.18,.0),(.72,sho-.13,dep-.10,.16,.01)],.12,.035,5,5,.05,11); lay=lambda g,col,up=0.,gl=.22:b.add(F.lay(g,up),col,gl); c.sleeve=dict(tee=(.47,.235,.262,.268),shirt=(.60,.205,.200,.205),hoodie=(1.,.225,.205,.200),apron=(.60,.205,.200,.205),jacket=(1.,.232,.190,.170),coat=(1.,.225,.195,.185),kurta=(.80,.195,.175,.185),drape=(.42,.180,.172,.165))[wear]
    b.add(F.skin(),top,.24); a=np.arange(26)*TAU/26; ring=lambda r,z,dz=0.,y=.0,k=.92:np.stack([r*np.sin(a),-r*k*np.cos(a)+y,z-dz*np.cos(a)],1)
    b.add(lathe([(.150,.60),(.150,.80),(.165,.90)],20),c.shade,.3); c.cuffcol=c.sleevecol=top; c.cuff=None; belt=lambda z,h,g,col,gl=.2:b.add(strip(F,z,h,g),col,gl)
    if wear=="tee":
        b.add(hoop(ring(.200,.715,.035),.040,9,.85),top2 if abs(lum(top2)-lum(top))>.08 else d1,.25); belt(z0+.030,.018,.012,d1); c.cuff=(top2,.030); m=[bolt(.38),star(8,.19,.105,.012),heart(.34)][c.pick%3]+(0,.245); mc=B if abs(lum(B)-lum(top))>.12 else "#FFFFFF"; mc=mc if abs(lum(mc)-lum(top))>.12 else A; lay(plate(offset(m,.032),.010,.004),"#FFFFFF" if mc!="#FFFFFF" else INK); lay(plate(m,.022,.006),mc,0.,.12)
    if wear in("shirt","apron"):
        for q in(-1,1): lay(plate(ccw(soft([(q*.008,.615),(q*.17,.72),(q*.255,.615),(q*.120,.435)],(.01,.03,.03,.015),3)),.044,.012),l1,.0,.24)
        b.add(hoop(ring(.185,.715,.045),.044,9,.75),l1,.24); c.cuff=(l1,.034)
    if wear=="shirt":
        lay(panel(rect(.042,.30,.01,0,.16),.014,.004),l1); [lay(plate(disc(.021,12,0,z),.026,.006),"#FFFFFF" if lum(top)<.6 else INK,0,.1) for z in(.36,.20,.04,-.10)]; lay(panel(soft([(.15,.17),(.33,.17),(.33,.36),(.15,.36)],.02,3),.018,.005),l1); lay(plate(rect(.092,.020,.006,.24,.345),.026,.005),d1); lay(plate(bolt(.095,.24,.255),.026,.005),B,0,.12); belt(z0+.030,.016,.010,d1)
    if wear=="apron":
        lay(panel(soft([(-.235,.43),(-.40,.06),(-.42,-.13),(.42,-.13),(.40,.06),(.235,.43)],(.03,.06,.02,.02,.06,.03),4),.030,.009),top2,.0,.26); lay(panel(rect(.235,.026,.01,0,.405),.040,.008),B,0,.18); belt(.03,.030,.022,mixc(top2,A,.42))
        for q in(-1,1): X=ls(.40,.66,7); P=np.concatenate([F.on(q*(.205-.10*(X-.40)/.26),X,.018)]); b.add(rod(np.concatenate([P,[(q*.150,-.06,.755),(q*.14,.10,.74)]]),.030,8,.7,3,ref=(0,-1,.4),flat=.6),top2,.25); lay(plate(disc(.032,14,q*.203,.375),.050,.010),"#F3C64A",0,.1)
        lay(panel(soft([(-.19,-.09),(.19,-.09),(.19,.13),(-.19,.13)],(.05,.05,.015,.015),4),.044,.008),mixc(top2,A,.42),0,.26); lay(panel(rect(.19,.014,.004,0,.118),.052,.005),B,0,.2); lay(plate(offset(star(8,.066,.037,.004,.0,.262),.016),.036,.005),"#FFFFFF",0,.15); lay(plate(star(8,.066,.037,.004,.0,.262),.044,.005),A if abs(lum(A)-lum("#FFFFFF"))>.1 else B,0,.12)
        sk.add(drapeplate(F,z0+.06,-.60,.415,.445,.030),top2,.26); sk.add(drapeplate(F,-.565,-.60,.440,.446,.040),B,.2)
    if wear=="hoodie":
        lay(panel(soft([(-.20,.115),(-.32,-.07),(.32,-.07),(.20,.115)],(.03,.03,.03,.03),4),.046,.012),d1,0,.28); b.add(hoop(np.stack([.235*np.sin(a),-.215*np.cos(a)+.03,.735-.055*np.cos(a)+.05*np.maximum(0,-np.cos(a))],1),.092,12,.85),top,.26); b.add(move(ball((.30,.17,.20),18,12),at=(0,.27,.66)),top,.26); b.add(hoop(np.stack([.180*np.sin(a),-.165*np.cos(a)+.02,.752-.055*np.cos(a)],1),.040,9),top2 if lum(top2)>.0 else B,.25); belt(z0+.040,.045,.020,d1); [belt(z0+.012+.022*i,.004,.026,top) for i in range(3)] ; c.cuff=(d1,.060)
        for q in(-1,1): b.add(rod([F.on(q*.085,.610,.05),F.on(q*.098,.50,.030),F.on(q*.092,.36,.026)],.0215,8,1.,4),"#FFFFFF",.2); b.add(rod([F.on(q*.092,.36,.026),F.on(q*.091,.315,.026)],.0265,8,1.,2),B,.12)
        m=[star(8,.095,.055,.006),bolt(.19)][c.pick%2]+(0,.255); lay(plate(offset(m,.020),.012,.004),"#FFFFFF"); lay(plate(m,.022,.005),B if abs(lum(B)-lum(top))>.08 else INK,0,.12)
    if wear in("jacket","coat"):
        lay(panel(soft([(-.135,.70),(.135,.70),(.045,.02),(-.045,.02)],.01,2),.010,.003),"#FFFFFF" if wear=="jacket" else top2,0,.2); long=wear=="coat"
        for q in(-1,1):
            lay(plate(ccw(soft([(q*.105,.70),(q*.235,.70),(q*.275,.50),(q*.215,.455),(q*.255,.40),(q*.030,.02),(q*.020,.10)],(.01,.03,.02,.01,.02,.01,.01),3)),.044,.012),l1 if not long else d1,0,.22); lay(plate(ccw(soft([(q*.23,-.07),(q*.39,-.07),(q*.39,.0),(q*.23,.0)],.012,2)),.026,.007),d1); b.add(move(ball((.15,.17,.10),14,10),at=(q*(sho-.02),.0,.560)),top,.24)
        lay(plate(rect(.012,abs(.02-z0)/2+.02,.003,.026,(z0+.0)/2),.006,.002),d1); [lay(plate(disc(.026,14,.055,z),.030,.007),"#F3C64A",0,.1) for z in((-.03,-.15) if not long else (.0,-.13))]
        if wear=="jacket": lay(plate(soft([(-.050,.665),(.050,.665),(.034,.590),(-.034,.590)],.008,2),.052,.010),top2,0,.16); lay(panel(soft([(-.032,.588),(.032,.588),(.064,.16),(0,.075),(-.064,.16)],.008,2),.036,.009),top2,0,.16); lay(plate(ccw(soft([(.24,.275),(.37,.275),(.36,.345),(.305,.325),(.25,.35)],.006,2)),.022,.005),B,0,.15)
        b.add(hoop(ring(.175,.725,.050),.042,9,.75),"#FFFFFF" if wear=="jacket" else top2,.22); c.cuff=("#FFFFFF" if wear=="jacket" else d1,.030)
        if long: G=skirt(sk,[(z0+.03,.495,.325),(-.45,.535,.350),(-.70,.560,.365)],.05,top); sk.add(strip(G,-.670,.024,.012),d1,.2); [sk.add(G.lay(plate(ccw(soft([(q*.17,-.42),(q*.40,-.42),(q*.40,-.24),(q*.17,-.24)],.02,3)),.030,.008)),d1,.22) for q in(-1,1)]; sk.add(G.lay(plate(rect(.010,.24,.003,.026,-.455),.006,.002)),d1,.2); sk.add(G.lay(plate(disc(.026,14,.055,-.27),.030,.007)),"#F3C64A",.1)
    if wear=="kurta":
        n_=top2; lay(panel(soft([(-.055,.70),(.055,.70),(.050,.20),(0,.165),(-.050,.20)],.01,2),.016,.004),n_,0,.18); [lay(plate(disc(.020,12,0,z),.032,.007),"#F3C64A" if lum(n_)<.45 or abs(lum(n_)-lum("#F3C64A"))>.15 else A,0,.08) for z in(.56,.46,.36,.26)]; b.add(hoop(ring(.190,.715,.045),.036,9,.8),n_,.2); c.cuff=(n_,.034)
        G=skirt(sk,[(z0+.03,.435,.290),(-.30,.475,.315),(-.60,.540,.350)],.045,top); sk.add(strip(G,-.555,.034,.012),n_,.18); sk.add(strip(G,-.490,.010,.010),n_,.18)
        for i in range(-3,4): sk.add(G.lay(plate(soft([(i*.130,-.440),(i*.130+.034,-.395),(i*.130,-.335),(i*.130-.034,-.395)],.006,2),.014,.004)),n_,.15)
        for q in(-1,1): sk.add(G.lay(plate(ccw(soft([(q*.415,-.62),(q*.430,-.62),(q*.418,-.22)],.002,1)),.010,.002)),d1,.4)
    if wear=="drape": # a pleated cloth from the hip over one shoulder
        G=skirt(sk,[(z0+.03,.395,.285),(-.40,.430,.315),(-.86,.510,.365)],.045,top2); sk.add(strip(G,-.810,.040,.012),A,.18); sk.add(strip(G,-.735,.010,.010),A,.18)
        for i in range(5): x=-.10+.062*i; sk.add(G.lay(panel(soft([(x-.034,-.10),(x+.026,-.10),(x+.040,-.835),(x-.048,-.835)],.012,2),.026+.010*(i%2),.009)),mixc(top2,(1,1,1),.18) if i%2 else mixc(top2,(0,0,0),.08),.22)
        k=ls(0,1,9); X,Z_=.30-.60*k,-.02+.66*k-.10*np.sin(k*PI); [lay(panel(ccw(np.concatenate([np.stack([X+dx-w,Z_+dz-w*.9],1),np.stack([X+dx+w,Z_+dz+w*.9],1)[::-1]])),dp,.012,17,4),col_,0,.24) for dx,dz,w,dp,col_ in((0,0,.165,.022,top2),(-.105,-.095,.042,.040,mixc(top2,(1,1,1),.20)),(.005,.005,.038,.040,mixc(top2,(1,1,1),.20)),(.128,.115,.034,.044,A))]
        b.add(rod([(-.30,-.20,.62),(-.33,-.02,.735),(-.32,.20,.62),(-.28,.30,.20),(-.26,.32,-.30)],[.13,.13,.13,.14,.15],12,.8,5,3,flat=.45),mixc(top2,(1,1,1),.18),.22); b.add(hoop(ring(.185,.712,.070),.026,8),A,.2); belt(-.075,.020,.014,A); c.cuff=(A,.026)
def offset(O,w): return inset(ccw(O),-w)
def strip(F,z,h,g):
    """A flat band round the body at height z."""
    n=len(F.o); L=lambda zz,gg:F.pos(np.full((1,n),zz),gg); return loft(np.concatenate([L(z-h,-.004),L(z-h,g*.6),L(z-h*.7,g),L(z+h*.7,g),L(z+h,g*.6),L(z+h,-.004)]),False,False)
def skirt(sk,rows,b,col):
    """The part of a long garment below the hips."""
    F=Form([(z,w,d,.20+.04*i,0) for i,(z,w,d) in enumerate(rows[::-1])],.02,.02,5,5,b,9); sk.add(F.skin(),col,.24); return F
def drapeplate(F,z1,z0,w1,w0,d):
    """A cloth panel in front of the legs."""
    u=ls(-1,1,15); K=ls(0,1,7); R=[]
    for h,e in((0,0),(d*.7,0),(d,.010)): R.append(np.stack([np.stack([(w1+(w0-w1)*k-e)*u,-(.330+.045*k)*(1-.16*abs(u)**2.6)-h+.02*np.cos(u*7)*k,np.full(15,z1+(z0-z1)*k+(e if k==1 else 0))],1) for k in K]))
    G=np.stack(R); o=np.concatenate([G[2,:,:].reshape(-1,3),G[0,:,:].reshape(-1,3)]); n=15; q1=net(7,n,False)[:,::-1]; q2=net(7,n,False)+7*n; e=np.r_[np.arange(n),n*np.arange(1,7)+n-1,6*n+np.arange(n-2,-1,-1),n*np.arange(5,0,-1)]; l=np.roll(e,-1); q3=np.stack([e,l,l+7*n,e+7*n],1); return o,np.concatenate([q1,q2,q3]),NO3
# ---------- arms, hands and legs: bent anew for every picture ----------
def arm(p,c,q,S,E,W,hand,R,sk):
    """A wide sleeve, the forearm and the big hand. S, E, W: shoulder, elbow, wrist."""
    end,r0,r1,r2=c.sleeve; I=S+R@A_(-q*.20,.01,-.05); f=hand[3]; P=[I,S,(S+E)/2+(E-(S+W)/2)*.10,E,(E+W)/2+(E-(S+W)/2)*.06,W]; h=Path(P,(0,-1,.35),7); a0=np.linalg.norm(S-I)/h.len; full=end>=.99; m=.93 if full else a0+(1-a0)*end
    Q=np.r_[ls(0,m*.55,7),ls(m*.62,m*.965,6),m]; rad=np.interp(Q,(0,a0,a0+(m-a0)*.5,m),(r0*.80,r0,r1,r2)); 
    if full: rad=rad+.020*np.maximum(0,(Q/m-.62)/.38)*abs(np.sin((Q/m-.62)/.38*PI*2.0))
    if not full: p.add(h.pull(np.r_[ls(m-.10,1.,12)],np.interp(ls(0,1,12),(0,.35,.8,1),(.118,.112,.094,.090)),14,.9),c.skin,.24)
    p.add(h.pull(np.r_[Q,m+.001,m-.03],np.r_[rad,rad[-1]*.90,rad[-1]*.70],18,.82),c.sleevecol,.24)
    if c.cuff: g=c.cuff; w=g[1]/h.len*1.6; p.add(h.pull(np.r_[m-w,m-w,m-w*.9,m+.006,m+.012,m+.012,m-.02],np.r_[rad[-1]*.9,rad[-1]+.012,rad[-1]+.018,rad[-1]+.018,rad[-1]+.010,rad[-1]*.86,rad[-1]*.66],18,.82),g[0],.22)
    T=frame(hand[0],hand[1],q)*c.big
    for i,g in enumerate(fingers(f)): p.add(g,c.skin if i else c.palm,.24,T,W-hand[0]/np.linalg.norm(hand[0])*.03)
def leg(p,c,q,H,A):
    """Baggy trousers that pile up on the shoe."""
    d=np.linalg.norm(A-H); K=(H+A)/2+unit(A_(q*(.45+c.knee),-1,0))*min(.085*c.slim,math.sqrt(max(0,.395**2-(d/2)**2))); h=Path([H,(H+K)/2,K,(K+A)/2,A],(0,-1,.1),8); s=ls(0,1,30); f=np.clip((s-.58)/.42,0,1); r=np.interp(s,(0,.25,.55,.80,1),(.225*c.slim,.245*c.slim,.235*(.5+.5*c.slim),.240,.268))*c.leg+.030*np.clip(f*3,0,1)*(abs(np.sin(f*PI*2.5))**.7-.55)*(f<1); g=h.pull(np.r_[s,1.001,.97],np.r_[r,r[-1]*.92,r[-1]*.7],20,.86); p.add(g,c.low,.30)
    if c.stripe: p.add(h.pull(np.r_[.945,.945,.950,.992,.997,.997],np.r_[r[-1]*.9,r[-1]+.006,r[-1]+.012,r[-1]+.012,r[-1]+.006,r[-1]*.9],20,.86,1.,(False,False)),c.stripe,.2)
# ---------- a figure ----------
def make(name,look,at,turn_,scale):
    if look.get("body"): return make_thing(name,look,at,turn_,scale)
    c=Ch(name,at,turn_,scale); L=look; pal=S["pal"]; c.look=L; c.size=scale; c.thing=False; c.woman=bool(L.get("woman",0)); wide,tall,square=(L.get("head") or [1,1,0])[:3]; wide,tall=1+(wide-1)*1.35,1+(tall-1)*1.25; c.pick=int(sum(ord(x) for x in str(L.get("hair"))+str(L.get("wear"))+str(L.get("skin")))); sk_=L.get("skin","#B87444")
    c.skin=lin(sk_); dark=lum(c.skin)<.12; c.shade=mixc(c.skin,"#5A1E14",.30); c.palm=c.skin; c.white="#FFFFFF"; c.line=INK; c.iris=L.get("eye") if L.get("body") else INK; c.blush=mixc(c.skin,"#FF3B3B",.55); hc=L.get("hairColor","#241C1A"); c.browcol=L.get("brow",hc); c.beardcol=hc; bd=L.get("beard","none") or "none"
    if lum(c.browcol)<.03 and lum(c.skin)<.05: c.browcol=INK
    F=c.form=skull(c,wide,tall,square,c.woman); c.ez=EYE+(tall-1)*.05; c.es=(1.04 if c.woman else .98)*(.97+.06*rnd(c.pick,1)); c.ex=(.232+.012*rnd(c.pick,2))*(.5+.5*wide); c.eyez=HIP+NECK+c.ez; c.mw=(.94 if c.woman else 1.02)*(.96+.10*rnd(c.pick,3)); c.browlen=.150 if c.woman else .165; c.browfat=(.022,.021,.012) if c.woman else (.040,.037,.026); c.lip=L.get("lip") if L.get("lip") and c.woman else ("#C22A48" if lum(c.skin)<.30 else "#D63A55") if c.woman else None; c.lipz=0; c.tash=bd in("moustache","both"); c.ring=None; c.ringup=0.
    h=Part(); h.add(F.skin(),c.skin,.24)
    for q in(-1,1): h.add(move(block((.050,.085,.125),.045,3),turn(0,q*8,q*-14),(q*(.575*wide+.035),.03,.52)),c.skin,.24); h.add(move(block((.022,.050,.080),.020,2),turn(0,q*8,q*-14),(q*(.575*wide+.068),-.012,.52)),c.shade,.3)
    n=c.pick%4; nz=c.ez-.135; w,d,l=((.070,.120,.105),(.058,.140,.120),(.082,.115,.088),(.064,.105,.100))[n] if not c.woman else ((.050,.085,.080),(.046,.095,.090),(.054,.080,.074),(.048,.090,.080))[n]
    y=float(F.front(0,nz)); O=[(0,nz+l*1.25,.004,.026),(0,nz+l*.4,d*.55,w*.62),(0,nz-l*.35,d,w),(0,nz-l*.72,d*.80,w*.94),(0,nz-l*.86,.0,w*.80)]; R=[]
    for _,z,o_,w_ in O: R.append(np.array([(w_*.92,y+.035,z),(w_*.62,y-o_*.92,z),(w_*.30,y-o_,z),(-w_*.30,y-o_,z),(-w_*.62,y-o_*.92,z),(-w_*.92,y+.035,z)]))
    h.add(loft(np.array(R)[::-1]),mixc(c.skin,"#C23A22",.16),.18)
    if bd in("beard","both"): beard(c,h,L)
    hairs(c,h,L,hc,pal); extras_head(c,h,L,pal); c.headm=h.obj(name+"head",c.head)
    b,sk=Part(),Part(); body_(c,b,sk,L,pal); extras_body(c,b,sk,L,pal); c.bodym=b.obj(name+"body",c.root); c.skirtm=sk.obj(name+"skirt",c.root) if sk.n else None
    wear=L.get("wear","tee"); c.sx=dict(jacket=.525,coat=.505,hoodie=.480,tee=.475).get(wear,.455)-(.035 if c.woman else 0); c.big=(.90 if c.woman else 1.); c.leg=.92 if c.woman else 1.; c.slim=.66 if c.skirtm and wear!='apron' else 1.; c.low=lin(L.get("low","#33415F")); c.stripe=None; c.knee=.35
    A,B=pal[0],pal[1]; near=lambda x,y:abs(lum(x)-lum(y))<.10; up="#FFFFFF" if c.pick%2 or near(A,L.get("low","#33415F")) else A; trim=B if up=="#FFFFFF" else "#FFFFFF"; tick=A if up=="#FFFFFF" else B; c.shoes=[sneaker(q,up,trim,"#FBF7EF",tick if tick!="#FBF7EF" else A,A if up=="#FFFFFF" else B).obj(name+"shoe",c.root) for q in(-1,1)]
    c.face=Live(name+"face",c.head); c.limbs=Live(name+"limbs",c.root); c.loose=Live(name+"loose",c.root); c.glass=None; c.hold=1; c.specs=getattr(c,'specs',False); c.hair2=mixc(hc,(1,1,1),.030 if lum(hc)<.05 else .07); c.tie=pal[1] if abs(lum(pal[1])-lum(hc))>.1 else pal[0]; c.plait=L.get('hair')=='plait'; c.foot=1.12 if c.woman else 1.22; c.phase=rnd(c.pick,7) if S.get("pair") else 0.; return c
def jaw(F,edge,g,drop=0.,push=0.):
    """A block round the jaw, from the chin up to a line of its own."""
    e=np.broadcast_to(edge(F.az),F.az.shape); z0=F.z[0]; zb=z0+.17; k=ls(0,1,6)[:,None]; Z=np.concatenate([np.repeat(F.z[:F.k+1][:,None],len(e),1),zb+(np.maximum(e,zb+.001)[None]-zb)*k[1:]]); Z=np.minimum(Z,e[None]); G=np.full(Z.shape,g); P=F.pos(Z,G); low=np.clip((zb-Z)/.17,0,1); P[...,2]-=(drop+g*.7)*low**.8; fr=np.clip(1-abs(F.az)/62,0,1)[None]; P[...,1]-=push*fr*np.clip((zb+.10-Z)/.2,0,1)
    L=np.concatenate([P,F.pos(e[None]+.012,g*.62*np.ones((1,len(e)))),F.pos(e[None]+.014,-.01*np.ones((1,len(e))))]); return loft(L,True,False)
def beard(c,h,L):
    """The jaw as a block with a stepped edge; the mouth sits on it in a ring of skin."""
    F,E,col=c.form,c.ez,lin(c.beardcol); l2=mixc(col,(0,0,0),.12) if lum(col)>.3 else mixc(col,(1,1,1),.035); long=.10 if L.get("beard")=="both" else .035
    h.add(jaw(F,lambda a:np.interp(abs(a),(0,16,30,42,58,70,86,92,104,180),(E-.185,E-.185,E-.250,E-.300,E-.215,E-.06,E+.03,E+.03,.03,.02)),.040,.0),col,.25)
    h.add(jaw(F,lambda a:np.interp(abs(a),(0,14,30,48,66,80,90,180),(E-.395,E-.395,E-.34,E-.36,E-.30,E-.22,.03,.02)),.085,long,.045),l2,.25)
    c.ring=c.skin; c.ringup=.045
def frame_(O,r): return hoop(O,r,8,.72)
def extras_head(c,h,L,pal):
    """Glasses and what is worn on the head."""
    F,W,X=c.form,c.wide,L.get("extra") or []; A,B=pal[0],pal[1]; g=L.get("glasses","none") or "none"
    if g!="none":
        col=B if abs(lum(B)-lum(c.skin))>.10 else A; col=col if abs(lum(col)-lum(c.skin))>.07 else "#FFFFFF"; r=.222; y=float(F.front(0,c.ez))-.075; O=disc(r,30) if g=="round" else soft([(-r,-r*.92),(r*.98,-r*.92),(r*1.08,r*.86),(-r*1.04,r*.86)],.085,5)
        for q in(-1,1):
            P=O*(q,1)+(q*c.ex,c.ez-.006); P=np.stack([P[:,0],y+.10*np.clip((abs(P[:,0])-.30)/.25,0,1)**2,P[:,1]],1); h.add(frame_(P,.028),col,.12); e=q*(c.ex+r+.02); h.add(rod([(e-q*.01,y+.03,c.ez+.10),(q*(.575*W+.030),y+.14,c.ez+.10),(q*(.575*W+.040),.02,c.ez+.08)],.028,8,.7,4),col,.14)
            for i,(x,l) in enumerate(((.62,.055),(.80,.030))): S_=stroke(np.stack([A_(-.6,.6)*l+q*c.ex+r*x*.78,A_(-1,1)*l+c.ez+r*.50-.05*i],1),.0085,2); h.add(plate(S_,.006,.002,y-.004),"#FFFFFF",.2,m=satin())
        h.add(rod([(-(c.ex-r+.012),y,c.ez+.035),(0,y-.018,c.ez+.062),(c.ex-r+.012,y,c.ez+.035)],.026,8,.75,5),col,.12); c.specs=True
    if "bindi" in X: h.add(F.lay(plate(disc(.031,18,0,c.ez+.232),.022,.008)),"#E0203C",.1); h.add(F.lay(plate(disc(.0125,10,0,c.ez+.232),.028,.004)),"#F6C445",.1)
    if "pencil" in X: R=turn(0,-62,0)@turn(90,0,0); q=1; a=(q*(.575*W+.060),-.22,c.ez+.165); d=unit(A_(.10,.86,.24)); p=A_(*a); h.add(rod([p,p+d*.46],.038,6,1.,2,1),B if abs(lum(B)-lum(c.skin))>.1 else A,.2); h.add(rod([p-d*.10,p+d*.005],[.010,.036],6,1.,2,1),"#F1D3A8",.4); h.add(rod([p-d*.125,p-d*.085],[.006,.014],6,1.,1,1),INK,.3); h.add(rod([p+d*.455,p+d*.52],.040,8,1.,2,2),"#FF7C93",.3)
    if "headphones" in X:
        k=pal[2] if lum(pal[2])<.3 else INK; a=np.radians(ls(-92,92,19)); hi=c.top+.13; h.add(rod(np.stack([np.sin(a)*(.575*W+.105),np.full(19,.06),.60+np.cos(a)*(hi-.60)],1),.050,8,.7,2,2,(0,-1,0)),k,.16); h.add(rod(np.stack([np.sin(a[4:-4])*(.575*W+.115),np.full(11,.06),.602+np.cos(a[4:-4])*(hi-.575)],1),.056,8,.7,2,2,(0,-1,0)),B,.2)
        for q in(-1,1): M=turn(0,90*q,0)@turn(0,0,0); D=lambda r,z0,z1,b:lathe([(r-b,z0),(r,z0+b*.5),(r,z1-b),(r-b*.4,z1-b*.3),(r-b*1.2,z1)],24); h.add(move(D(.175,.0,.085,.03),M,(q*(.575*W+.02),.03,.57)),INK,.3); h.add(move(D(.165,.07,.170,.035),M,(q*(.575*W+.02),.03,.57)),k,.16); h.add(move(D(.105,.165,.190,.012),M,(q*(.575*W+.02),.03,.57)),B,.14)
    c.rings=[]
    if "earrings" in X:
        for q in(-1,1): e=Part(); a=np.arange(20)*TAU/20; e.add(hoop(np.stack([np.zeros(20),.078*np.sin(a),-.090+.078*np.cos(a)],1),.021,8),"#F6C445",.10); e.add(move(ball(.034,10,8),at=(0,0,-.195)),B if lum(B)<.5 else A,.1); o=e.obj("ear",c.head,(q*(.575*W+.075),-.01,.415)); o['at']=tuple(o.location); c.rings.append((o,q))
def extras_body(c,b,sk,L,pal):
    """What is worn over the clothes."""
    F,X=c.torso,L.get("extra") or []; A,B=pal[0],pal[1]
    if "scarf" in X:
        col=B if L.get("wear") not in("drape",) and abs(lum(B)-lum(L.get("top",A)))>.08 else "#FFFFFF"; l2=mixc(col,(1,1,1),.40)
        u=ls(-1,1,17); arc=lambda z,w:np.stack([w*u,z+(.70-z)*abs(u)**2.2],1); O=lambda z0,z1,w0,w1:np.concatenate([arc(z0,w0),arc(z1,w1)[::-1]])
        for z0,z1,w0,w1,up_,k_ in((.335,.560,.300,.215,.030,col),(.385,.425,.290,.270,.050,l2),(.470,.505,.262,.245,.050,l2)): b.add(F.lay(panel(O(z0,z1,w0,w1),.030,.010,19,3),up_-.02),k_,.24)
        E_=[(-.335,.62),(-.165,.60),(-.150,.10),(-.165,-.105),(-.375,-.105),(-.350,.10)]; b.add(F.lay(panel(soft(E_,(.03,.03,.1,.01,.01,.1),3),.040,.011,11,7),.012),col,.24); [b.add(F.lay(panel(soft([(x_-.012,.56),(x_+.012,.56),(x_+.012,-.02),(x_-.016,-.02)],.004,1),.010,.004,3,7),.050),l2,.24) for x_ in(-.300,-.250,-.200)]; b.add(F.lay(panel(rect(.106,.020,.004,-.270,-.055),.012,.004,7,2),.050),A if abs(lum(A)-lum(col))>.08 else "#FFFFFF",.2); [b.add(F.lay(plate(soft([(x_-.012,-.105),(x_+.012,-.105),(x_+.010,-.165),(x_-.010,-.165)],.004,1),.022,.005),.02),col,.24) for x_ in ls(-.360,-.180,6)]
        for q in(-1,1): b.add(rod([(q*.29,.12,.70),(q*.285,.300,.50),(q*.29,.330,.10),(q*.31,.345,-.32)],[.055,.085,.105,.120],10,.8,4,2,(0,-1,0),.42),col,.24)
    if L.get("hair")=="wrap":
        hx=lin(L.get("hatColor",B)); h2=mixc(hx,(1,1,1),.16) if lum(hx)<.5 else mixc(hx,(0,0,0),.10); O=soft([(-.385,.60),(-.21,.71),(.21,.71),(.385,.60),(.30,.40),(.05,.205),(-.24,.36)],(.06,.05,.05,.06,.09,.10,.09),5); b.add(F.lay(panel(O,.060,.018,21,6)),hx,.24); u=ls(-1,1,13); [b.add(F.lay(panel(np.concatenate([np.stack([w*u,z0+.16*abs(u)**1.6],1),np.stack([w*u,z0+.036+.16*abs(u)**1.6],1)[::-1]]),.014,.005,15,2),.056),h2,.24) for w,z0 in((.27,.330),(.29,.440))]; a=np.arange(24)*TAU/24; b.add(hoop(np.stack([.455*np.sin(a),-.27*np.cos(a)+.03,.625+0*a],1),.075,10,.85),hx,.24); b.add(F.lay(plate(star(8,.050,.028,.004,.205,.455),.03,.006),.056),A if abs(lum(A)-lum(hx))>.08 else "#F6C445",.1)
    if "lanyard" in X:
        for q in(-1,1): Z=ls(.66,.16,6); P=[(q*.165,-.02,.745)]+[tuple(F.on(q*(.150*(z-.12)/.54+.012),z,.052)) for z in Z]; b.add(rod(P,.020,8,.7,3,2,(0,-1,.1),.5),B,.2)
        b.add(move(plate(rect(.105,.140,.022),.022,.006),turn(0,5,0),F.on(0,.020,.060)),"#FFFFFF",.18); b.add(move(plate(rect(.092,.034,.010,0,.090),.028,.004),turn(0,5,0),F.on(0,.020,.060)),A,.2); b.add(move(plate(disc(.040,18,0,.005),.028,.004),turn(0,5,0),F.on(0,.020,.060)),c.skin,.2); b.add(move(plate(soft([(-.060,-.095),(.060,-.095),(.045,-.040),(-.045,-.040)],.012,2),.028,.004),turn(0,5,0),F.on(0,.020,.060)),pal[2],.2); b.add(move(block((.022,.016,.030),.008,2),at=F.on(0,.180,.062)),"#C9CEDA",.1)
def plait(p,c,at,Rh,hip,R,lag):
    """A chain of fat beads from the back of the head over the shoulder."""
    H=lambda *v:at+Rh@A_(*v); B=lambda *v:hip+R@A_(*v); P=spline([H(.24,.42,.34),H(.50,.30,.10),B(.455,-.02,.80),B(.395+.02*lag,-.345,.52),B(.375+.05*lag,-.395,.22),B(.365+.10*lag,-.375,-.10)],10); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; n=9; s=ls(.04,1,n)*d[-1]*.88; C=np.stack([np.interp(s,d,P[:,i]) for i in range(3)],1); T=unit(np.gradient(C,axis=0))
    for i in range(n): r=.134-.0046*i; x=unit(np.cross(T[i],A_(.0,-1,.15))); M=np.stack([x,np.cross(T[i],x),T[i]],1); p.add(ball((r*1.10,r*.98,r*.98),14,9),c.hair2 if i%2 else c.beardcol,.2,M,C[i]+x*.030*(1 if i%2 else -1))
    e=C[-1]+T[-1]*.105; x=unit(np.cross(T[-1],A_(0,-1,.15))); M=np.stack([x,np.cross(T[-1],x),T[-1]],1); p.add(lathe([(.080,-.035),(.098,-.02),(.098,.02),(.080,.035)],14),c.tie,.15,M,e); p.add(bead(.125,.35),c.beardcol,.2,M@turn(180,0,0),e+T[-1]*.120)
def make_thing(name,L,at,turn_,scale):
    """A thing of the trade that lives: one moulded body with the same sticker face, big hands and sneakers."""
    c=Ch(name,at,turn_,scale); kind=L["body"]; A,B,D=S["pal"]; sk=L.get("skin","#35B8EE"); c.look=L; c.size=scale; c.thing=True; c.woman=False; c.pick=sum(map(ord,kind)); c.skin=lin(sk); c.trim=lin(L.get("top2",D)); dk=lum(sk)<.07
    c.shade=mixc(sk,(0,0,0),.22) if not dk else mixc(sk,(1,1,1),.16); c.palm=c.skin; c.white="#FFFFFF"; c.line=(L.get("lip") or "#FFF1DC") if dk else INK; c.iris=INK; c.blush=mixc(sk,"#FF3B5C",.6); c.browcol=L.get("brow") or ("#FFF1DC" if dk else INK); c.beardcol=INK; c.lip=None; c.lipz=0; c.tash=False; c.ring=None; c.ringup=0.; c.es=1.08; c.mw=1.08; c.browlen=.165; c.browfat=(.040,.037,.026); c.wide=1.; c.top=1.3
    rows,ez,ex,sz,rt,rb=dict(
     drop=([(0,.36,.33,.30,0),(.18,.56,.46,.44,0),(.44,.64,.50,.48,0),(.72,.55,.45,.43,0),(1.0,.34,.31,.29,.02),(1.28,.15,.14,.13,.05),(1.48,.07,.07,.065,.10)],.62,.245,.40,.05,.10),
     keycap=([(0,.70,.56,.16,0),(.30,.68,.54,.17,0),(.70,.60,.48,.17,0),(1.02,.54,.43,.16,0)],.66,.25,.36,.10,.05),
     pot=([(0,.40,.36,.34,0),(.20,.56,.48,.46,0),(.46,.66,.54,.52,0),(.78,.60,.50,.48,0),(.98,.45,.40,.38,0),(1.08,.47,.42,.40,0)],.64,.25,.42,.03,.08),
     bottle=([(0,.50,.42,.34,0),(.50,.52,.43,.34,0),(.90,.51,.42,.33,0),(1.10,.36,.31,.28,0),(1.24,.20,.19,.18,0),(1.36,.19,.18,.17,0)],.70,.235,.42,.03,.08),
     bar=([(0,.70,.32,.24,0),(.35,.74,.34,.24,0),(.65,.74,.34,.24,0),(.96,.68,.31,.24,0)],.60,.25,.34,.15,.15),
     box=([(0,.60,.48,.05,0),(.5,.61,.48,.05,0),(.98,.61,.48,.05,0)],.62,.25,.36,.02,.03),
     bulb=([(0,.24,.23,.22,0),(.16,.27,.25,.24,0),(.34,.44,.38,.36,0),(.62,.63,.50,.48,0),(.90,.64,.51,.49,0),(1.16,.52,.43,.41,0),(1.34,.30,.27,.25,0)],.80,.25,.50,.10,.05),
     leaf=([(0,.16,.14,.13,0),(.22,.46,.25,.24,0),(.52,.62,.30,.29,0),(.82,.56,.28,.27,0),(1.12,.36,.22,.21,.0),(1.42,.10,.10,.09,.03)],.62,.235,.40,.06,.08),
     cup=([(0,.44,.38,.34,0),(.5,.54,.45,.40,0),(1.0,.62,.51,.46,0)],.62,.25,.38,.02,.07))[kind if kind in("drop","keycap","pot","bottle","bar","box","bulb","leaf","cup") else "box"]
    F=c.form=Form(rows,rt,rb,6,5,.03,17); c.ez,c.ex=ez,ex; c.hip=.70; c.eyez=c.hip+ez; c.sz=sz; c.sx=float(np.interp(sz,F.z,F.w))-.05; h=Part(); h.add(F.skin(),c.skin,.16); T=c.trim; lite=mixc(sk,(1,1,1),.35); pop=B if abs(lum(B)-lum(sk))>.08 else A if abs(lum(A)-lum(sk))>.08 else "#FFFFFF"; lay=lambda g,col,up=0.,gl=.18:h.add(F.lay(g,up),col,gl); a=np.arange(30)*TAU/30; ring=lambda w,d,z,r,col,e=.85:h.add(hoop(np.stack([w*np.sin(a),-d*np.cos(a),np.full(30,z)],1),r,10,e),col,.16)
    if kind=="drop": h.add(rod([(0,.06,1.42),(.03,.10,1.54),(.10,.09,1.60),(.17,.06,1.57)],[.07,.055,.042,.030],10,1.),c.skin,.14); lay(plate(stroke([(-.44,.90),(-.36,1.03),(-.27,1.13)],[.022,.030,.018],4),.010,.003),"#FFFFFF"); lay(plate(disc(.026,14,-.475,.80),.010,.003),"#FFFFFF")
    elif kind=="keycap":
        h.add(move(block((.74,.60,.075),.05,3),at=(0,0,-.04)),T,.2); h.add(move(block((.44,.33,.030),.028,3),at=(0,0,1.035)),lite,.2); h.add(move(plate(bolt(.42),.025,.006),turn(-90,0,0),(0,-.0,1.055)),pop,.15); [lay(plate(ccw(soft([(q*.57,.06),(q*.62,.06),(q*.53,.92),(q*.49,.92)],.01,2)),.008,.002),lite) for q in(-1,1)]
    elif kind=="pot":
        ring(.50,.44,1.07,.070,pop); h.add(lathe([(.44,1.05),(.44,1.06)],30),"#4A2A1C",.5); h.add(strip(F,.115,.035,.018),pop,.2); [h.add(F.lay(plate(star(4,.050,.024,.004,x,.215),.014,.004)),"#FFFFFF",.2) for x in(-.40,-.24,-.08,.08,.24,.40)]
        for q,l,k in((-46,.40,0),(44,.42,0),(-20,.54,1),(22,.50,1),(2,.62,0)): h.add(move(plate(leaf2(l,.11,math.radians(q)),.06,.02,.03,True),turn(-8,0,q*.3),(0,.05,1.06)),"#2FD39A" if k else "#00A567",.2)
    elif kind=="bottle":
        h.add(lathe([(.215,1.28),(.225,1.29),(.225,1.47),(.205,1.50)],28),T,.16); [h.add(move(block((.014,.014,.085),.012,2),turn(0,0,math.degrees(u)),(.226*math.sin(u),-.226*math.cos(u),1.385)),mixc(T,(1,1,1),.12),.2) for u in np.arange(16)*TAU/16]; ring(.205,.195,1.255,.030,pop); h.add(strip(F,.070,.030,.016),pop,.2); h.add(strip(F,.955,.016,.014),"#FFFFFF",.2); lay(plate(stroke([(-.425,.60),(-.425,.86)],.018,4),.010,.003),"#FFFFFF"); lay(plate(bolt(.13,0,.185),.016,.004),"#FFFFFF")
    elif kind=="bar":
        lay(plate(offset(rect(.50,.030,.028,0,.850),.0),.014,.005),lite); [h.add(move(ball(r,18,12),at=(x,y,z)),"#DDF4FF",.05) for x,y,z,r in((-.34,.0,1.03,.13),(-.13,-.06,1.06,.10),(.38,-.04,.99,.09),(.05,.05,1.02,.07),(-.52,-.02,.94,.07))]; [h.add(move(plate(stroke(np.stack([x+r*.55*np.cos(ls(2.1,2.9,5)),z+r*.55*np.sin(ls(2.1,2.9,5))],1),r*.11,3),.004,.001,y-r*.86)),"#FFFFFF",.1) for x,y,z,r in((-.34,.0,1.03,.13),(-.13,-.06,1.06,.10))]; h.add(strip(F,.10,.030,.016),pop,.2)
    elif kind=="box":
        [h.add(move(block((.30,.235,.018),.015,2),turn(0,q*28,0),(q*.80,0,1.09)),lite,.3) for q in(-1,1)]; h.add(move(block((.59,.17,.018),.015,2),turn(-62,0,0),(0,.55,1.13)),lite,.3); h.add(lathe([(.45,.955),(.45,.99)],4),mixc(sk,(0,0,0),.55),.5); lay(plate(rect(.605,.040,.006,0,.055),.012,.004),pop); lay(plate(ccw(A_((.38,.150),(.54,.150),(.54,.29),(.38,.29))),.010,.003),"#FFFFFF"); [lay(plate(soft([(x-.022,.175),(x+.022,.175),(x+.022,.225),(x+.045,.225),(x,.272),(x-.045,.225),(x-.022,.225)],.002,1),.014,.003),INK) for x in(.42,.50)]; h.add(move(ball((.10,.09,.10),14,10),at=(-.16,-.02,1.05)),pop,.2); h.add(move(ball((.13,.12,.12),14,10),at=(.12,.05,1.04)),"#FFFFFF",.2)
    elif kind=="bulb":
        for i in range(3): ring(.255+.012*i,.235+.010*i,.045+.085*i,.046,"#C9CEDA" if i%2==0 else "#9AA1B4")
        [h.add(rod([(math.sin(u)*.68,.0,.86+math.cos(u)*.62),(math.sin(u)*.84,.0,.86+math.cos(u)*.80)],.034,8,.9),pop if i%2 else "#FFFFFF",.15) for i,u in enumerate(np.radians((-62,-38,-13,13,38,62)))]; lay(plate(stroke([(-.50,.98),(-.42,1.10),(-.31,1.19)],[.020,.030,.018],4),.010,.003),"#FFFFFF")
    elif kind=="leaf":
        vein=mixc(sk,(1,1,1),.30); lay(plate(stroke([(0,.93),(0,1.36)],[.022,.010],3),.016,.005),vein); [lay(plate(stroke([(0,z),(q*w,z+.13)],[.016,.008],3),.014,.004),vein) for z,w in((.98,.20),(1.12,.13)) for q in(-1,1)]; [lay(plate(stroke([(0,z),(q*w,z+.10)],[.016,.008],3),.014,.004),vein) for z,w in((.10,.28),(.19,.38)) for q in(-1,1)]; lay(plate(stroke([(0,.03),(0,.26)],[.020,.022],3),.016,.005),vein); h.add(rod([(0,.03,1.38),(.05,.05,1.50),(.13,.04,1.56)],[.055,.036,.024],9,1.),c.skin,.15)
        h.add(move(ball((.075,.045,.060),14,9),at=F.on(-.33,.93,.02)),"#DDF6FF",.03)
    elif kind=="cup":
        ring(.605,.495,.995,.032,"#FFFFFF"); h.add((lambda g:(g[0]*(1,.82,1),g[1],g[2]))(lathe([(.585,.975),(.585,.985)],32)),"#A8602E",.10); h.add(rod([(.52,.06,.80),(.80,.05,.80),(.86,.05,.54),(.74,.05,.30),(.44,.06,.30)],[.062,.066,.066,.062,.058],10,.85,6),c.skin,.16); h.add(strip(F,.075,.032,.016),pop,.2)
        [h.add(rod([(x,.1,1.10),(x+.07,.1,1.22),(x-.05,.1,1.36),(x+.03,.1,1.50)],[.020,.036,.034,.014],8,1.),"#FFFFFF",.2) for x in(-.20,.06)]
    c.headm=h.obj(name+"head",c.head); c.bodym=Part().obj(name+"body",c.root); c.skirtm=None; c.big=.94; c.leg=.62; c.slim=1.; c.low=T; c.stripe=pop if abs(lum(pop)-lum(T))>.05 else "#FFFFFF"; c.knee=.35; c.sleeve=(1.,.120,.105,.105); c.sleevecol=T; c.cuff=(pop if abs(lum(pop)-lum(T))>.05 else "#FFFFFF",.030); sh=L.get("shoe","#FFFFFF"); q_=B if abs(lum(B)-lum(sh))>.1 else A
    c.shoes=[sneaker(q,sh,q_,"#FBF7EF",A if q_ is B else B,A if q_ is B else B).obj(name+"shoe",c.root) for q in(-1,1)]; c.face=Live(name+"face",c.head); c.limbs=Live(name+"limbs",c.root); c.rings=[]; c.plait=False; c.hold=1; c.foot=1.02; c.phase=rnd(c.pick,7) if S.get("pair") else 0.; return c
# ---------- things in the hand: thick, glossy, a little too big ----------
def gadget(kind):
    """One thing, about .6 high round (0,0,0), its front to you."""
    p=Part(); A,B,D=S["pal"]; W="#FFFFFF"; red,grn,amb,gold="#FF3B4E","#00B67A","#FFB020","#F6C445"; dk=INK; line="#C6C9DA"; sat=satin(); ac=A if abs(lum(A)-1)>.25 else D; hi=B if abs(lum(B)-lum(ac))>.08 else amb
    box=lambda w,h,d,col,x=0.,z=0.,y=0.,r=.03,g=.18:p.add(plate(rect(w,h,min(r,w*.9,h*.9),x,z),d,min(.02,d*.3),y+d/2,True),col,g); face=lambda O,col,y,d=.012,m=None:p.add(plate(O,d,.003,y),col,.2,m=m)
    if kind in("phone","ring","chat","lockphone"):
        box(.190,.350,.075,dk,r=.055); y=-.036; face(rect(.166,.318,.034),W if kind!="ring" else ac,y,.006,sat); face(rect(.045,.012,.010,0,.295),dk,y-.004,.006,sat); y-=.005
        if kind=="phone": face(rect(.166,.062,.02,0,.235),ac,y,.006,sat); [face(rect(.058,.056,.016,q*.076,z),c_,y,.010,sat) for q,z,c_ in((-1,.09,hi),(1,.09,red),(-1,-.045,grn),(1,-.045,ac))]; face(rect(.134,.034,.03,0,-.185),hi,y,.012,sat)
        elif kind=="ring":
            face(disc(.080,24,0,.10),W,y,.008,sat); face(heart(.09,0,.095),red,y-.006,.006,sat); [(face(disc(.052,20,q*.078,-.175),c_,y,.014,sat),face(stroke(np.stack([q*.078+.024*np.cos(ls(.4,2.74,6)),-.192+.024*np.sin(ls(.4,2.74,6))],1),.010,3),W,y-.012,.006,sat)) for q,c_ in((-1,red),(1,grn))]
            for q in(-1,1): [p.add(plate(stroke(np.stack([q*(.10+r*np.cos(ls(-.55,.55,7))),.06+r*1.15*np.sin(ls(-.55,.55,7))],1),.020,3),.030,.008,.015,True),hi,.15) for r in(.165,.245)]
        elif kind=="chat":
            face(rect(.166,.050,.02,0,.245),grn,y,.006,sat); [face(rect(w,.040,.026,x,z),c_,y,.016,sat) for w,x,z,c_ in((.100,-.040,.135,"#E3E6F2"),(.090,.050,.030,grn),(.110,-.030,-.075,"#E3E6F2"))]; O=soft([(-.02,-.36),(.27,-.36),(.27,-.17),(.06,-.17),(-.02,-.17)],.05,4); p.add(plate(O,.060,.016,-.03,True),hi,.14); [face(disc(.024,12,x,-.265),dk,-.088,.010,sat) for x in(.05,.125,.20)]
        else: [face(rect(.110,.012,.01,0,z),line,y,.004,sat) for z in(.22,-.24)]
        if kind=="lockphone": k=np.array([.8,1,.8]); g_=lock_(p,red,.80,(0,-.075,.0))
    elif kind=="lock": lock_(p,red,1.32,(0,0,.02))
    elif kind=="laptop":
        box(.40,.265,.045,dk,z=.13,y=.10); face(rect(.365,.232,.014,0,.13),W,.078,.006,sat); face(rect(.365,.045,.012,0,.318),ac,.073,.005,sat); [face(rect(.040,h_,.008,-.23+.13*i,-.05+h_),c_,.073,.012,sat) for i,(h_,c_) in enumerate(((.045,line),(.075,hi),(.060,line),(.115,ac)))]; face(bolt(.17,.24,.13),hi,.073,.012,sat); K=block((.43,.24,.028),.02,3); p.add(move(K,turn(9,0,0),(0,-.10,-.165)),"#D8DCEA",.16); [p.add(move(block((.030,.024,.008),.006,2),turn(9,0,0),(-.33+.0825*i,-.02-.072*j,-.126-.0115*j)),dk,.3) for i in range(9) for j in range(3)]
    elif kind in("paper","form","report"):
        O=soft([(-.235,-.325),(.235,-.325),(.235,.225),(.135,.325),(-.235,.325)],(.03,.03,.02,.02,.03),3); p.add(plate(O,.040,.010,.02,True),W,.25); face(soft([(.135,.325),(.135,.225),(.235,.225)],.006,2),line,-.018,.014); y=-.018; [face(rect(.155-.03*(i%2),.013,.012,-.03*(i%2) if kind=="paper" else .03,.10-.085*i),line if i else ac,y,.008,sat) for i in range(4)]
        if kind=="paper": face(rect(.105,.036,.012,-.085,.225),ac,y,.012,sat); face(disc(.058,20,.125,-.235),red,y,.016); face(star(5,.034,.016,.002,.125,-.235),W,y-.014,.006,sat)
        elif kind=="form":
            face(rect(.105,.036,.012,-.085,.225),hi,y,.012,sat)
            for i in range(4): z=.10-.085*i; face(rect(.026,.026,.006,-.175,z),dk,y,.008,sat); face(rect(.018,.018,.004,-.175,z),W,y-.006,.006,sat); i<3 and face(stroke([(-.195,z+.004),(-.178,z-.016),(-.140,z+.034)],.0095,2),grn,y-.010,.008,sat)
        else: face(rect(.19,.040,.012,0,.225),ac,y,.012,sat); face(rect(.20,.115,.012,0,-.02),W,y,.010,sat); [face(rect(.030,h_,.006,-.13+.087*i,-.13+h_),c_,y-.008,.012,sat) for i,(h_,c_) in enumerate(((.04,line),(.065,hi),(.085,hi),(.12,grn)))]; face(rect(.17,.013,.01,0,-.225),line,y,.008,sat)
    elif kind=="mail": box(.34,.225,.065,W); face(soft([(-.325,.205),(.325,.205),(.03,-.035),(-.03,-.035)],(.02,.02,.03,.03),3),mixc(W,ac,.16),-.030,.016); [face(stroke([(-.30,-.19),(-.10,-.02)],.007,2) if q<0 else stroke([(.30,-.19),(.10,-.02)],.007,2),line,-.030,.006,sat) for q in(-1,1)]; face(disc(.078,24,0,-.02),red,-.044,.022); face(heart(.085,0,-.02),W,-.062,.008,sat); [face(rect(.022,.018,.004,-.26+.13*i,-.198),ac if i%2 else hi,-.031,.006,sat) for i in range(5)]
    elif kind=="book": box(.235,.325,.130,ac,r=.03); box(.225,.300,.095,W,x=.022,r=.01); face(rect(.030,.322,.012,-.195,0),mixc(ac,(0,0,0),.25),-.062,.012); face(rect(.135,.060,.014,.030,.165),W,-.062,.012,sat); face(star(8,.095,.056,.008,.030,-.07),hi,-.062,.018); face(ccw(A_((.10,.325),(.16,.325),(.16,.21),(.13,.235),(.10,.21))),red,-.070,.010)
    elif kind=="key":
        a=np.arange(26)*TAU/26; p.add(hoop(np.stack([.135*np.cos(a),0*a,.185+.135*np.sin(a)],1),.052,10,.8),gold,.08); p.add(rod([(0,0,.04),(0,0,-.35)],.046,10,.8),gold,.08); [p.add(move(block((.075,.040,.034),.014,2),at=(.080,0,z)),gold,.08) for z in(-.20,-.315)]; p.add(rod([(-.0,-.0,.05),(0,0,.0)],.064,10,.8),ac,.15); p.add(move(plate(offset(heart(.21),.018),.045,.012,.02,True),turn(0,12,0),(-.215,-.02,-.055)),W,.2); p.add(move(plate(heart(.18),.012,.004,-.024),turn(0,12,0),(-.215,-.02,-.055)),red,.15); p.add(rod([(-.10,-.01,.10),(-.17,-.02,.06),(-.215,-.02,.02)],.012,6),line,.1)
    elif kind=="money":
        for i,(a_,c_) in enumerate(((-16,mixc(grn,(0,0,0),.25)),(-2,mixc(grn,(1,1,1),.30)),(12,grn))): M=turn(0,a_,0); y=.05-.045*i; p.add(move(plate(rect(.33,.165,.02),.034,.010,0,True),M,(0,y,-.02+.02*i)),c_,.2); i==2 and (p.add(move(plate(rect(.285,.122,.014),.006,.002,-.034),M,(0,y,.02)),mixc(grn,(1,1,1),.55),.25),p.add(move(plate(disc(.092,24),.012,.004,-.038),M,(0,y,.02)),W,.2))
        q=rupee(Art(),0,.012,.17,grn); [p.add(move(plate(O,.008,.002,-.048),turn(0,12,0),(0,-.04,.02)),grn,.2) for O,_ in q.L]
    elif kind=="house": box(.27,.19,.36,W,z=-.14,r=.02); p.add(plate(soft([(-.37,.02),(.37,.02),(0,.37)],(.03,.03,.04),4),.46,.03,.23,True),red,.16); box(.045,.09,.09,hi,x=.19,z=.27,y=.05); face(rect(.065,.115,.02,-.105,-.205),ac,-.178,.022); face(disc(.012,10,-.065,-.20),gold,-.198,.010); face(rect(.085,.070,.012,.12,-.10),"#7FD8FF",-.178,.014,sat); [face(rect(*w,.003,.12,-.10),W,-.190,.008) for w in((.008,.072),(.088,.008))]; face(heart(.10,0,.12),W,-.228,.012); box(.34,.022,.44,grn,z=-.335,r=.015)
    elif kind=="shop":
        box(.31,.27,.34,W,z=-.06,r=.02); [p.add(move(plate(soft([(-.0365,-.10),(.0365,-.10),(.0365,.10),(-.0365,.10)],(.034,.034,.004,.004),3),.030,.008,0,True),turn(-32,0,0),(-.292+.073*i,-.235,.115)),W if i%2 else ac,.18) for i in range(9)]; box(.24,.062,.05,hi,z=.265,y=-.17,r=.02); face(star(5,.045,.021,.003,0,.265),W,-.194,.010); face(rect(.075,.125,.014,-.17,-.19),ac,-.168,.018); face(rect(.140,.095,.014,.09,-.155),"#7FD8FF",-.168,.012,sat); [face(rect(.030,h_,.008,.01+.08*i,-.245+h_),c_,-.178,.014) for i,(h_,c_) in enumerate(((.045,red),(.06,hi),(.038,grn)))]; box(.35,.022,.42,D,z=-.335,r=.015)
    elif kind=="kitchen":
        box(.38,.155,.32,ac,z=-.18,r=.02); box(.40,.026,.36,W,z=-.005,r=.015); box(.38,.115,.17,ac,z=.285,y=.07,r=.02); box(.38,.15,.03,mixc(hi,(1,1,1),.4),z=.10,y=.14,r=.01); [(face(rect(.105,.115,.012,x,-.18),mixc(ac,(1,1,1),.16),-.158,.012),face(rect(.045,.010,.008,x,-.095),gold,-.168,.012)) for x in(-.25,0,.25)]; [(face(rect(.160,.085,.012,x,.285),mixc(ac,(1,1,1),.16),-.013,.012),face(rect(.010,.028,.006,x*.35,.25),gold,-.023,.012)) for x in(-.18,.18)]; p.add(move(lathe([(.082,0),(.092,.02),(.092,.090),(.080,.10)],20),at=(-.20,-.03,.022)),red,.12); p.add(rod([(-.33,-.03,.085),(-.29,-.03,.085)],.014,8),dk,.2); p.add(rod([(-.11,-.03,.085),(-.07,-.03,.085)],.014,8),dk,.2); p.add(rod([(.18,.08,.02),(.18,.08,.13),(.18,.0,.15),(.18,-.04,.11)],.017,8,1.,5),"#D8DCEA",.08)
    elif kind=="bottle": p.add(lathe([(.135,-.34),(.155,-.32),(.155,.08),(.14,.13),(.070,.20),(.062,.25)],30),ac,.10); p.add(lathe([(.076,.235),(.082,.245),(.082,.325),(.070,.34)],24),hi,.15); p.add(lathe([(.159,-.225),(.163,-.22),(.163,.005),(.159,.01)],30),W,.2); p.add(plate(bead2(.060,0,-.12),.020,.006,-.155),red if ac!=red else hi,.12); p.add(rod([(-.10,-.125,.045),(-.085,-.115,.10)],.012,6),W,.1)
    elif kind=="gift": box(.27,.21,.44,W,z=-.12,r=.02); box(.30,.055,.50,ac,z=.10,r=.02); box(.045,.212,.455,ac,z=-.12,r=.01); box(.047,.058,.515,hi,z=.10,r=.01); [p.add(plate(ccw(soft([(q*.01,.16),(q*.20,.17),(q*.235,.33),(q*.10,.33)],(.01,.06,.07,.06),4)),.11,.03,.05,True),hi,.14) for q in(-1,1)]; p.add(move(block((.045,.075,.050),.03,3),at=(0,0,.19)),red,.14); face(offset(star(8,.05,.03,.004,.16,-.15),.0),red,-.218,.012); face(star(8,.05,.03,.004,-.16,-.15),grn,-.218,.012)
    elif kind=="mega":
        M=turn(0,72,24); cone=lathe([(.065,-.30),(.085,-.28),(.09,-.10),(.13,.02),(.24,.22),(.262,.25),(.250,.27)],30); p.add(move(cone,M),W,.14); p.add(move(lathe([(.266,.225),(.284,.235),(.284,.265),(.268,.275)],30),M),ac,.14); p.add(move(lathe([(.10,-.31),(.112,-.30),(.112,-.15),(.10,-.14)],24),M),ac,.14); p.add(move(lathe([(.20,.268),(.20,.272)],24),M),dk,.3); p.add(rod([(-.12,-.0,-.05),(-.10,-.0,-.27)],.045,10,.8),hi,.16)
        [p.add(plate(stroke([(.31*math.cos(a),.12+.31*math.sin(a)),(.42*math.cos(a),.12+.42*math.sin(a))],.022,3),.03,.008,.0,True),hi,.15) for a in(.05,.45,-.35)]
    elif kind=="cup": p.add(lathe([(.150,-.25),(.170,-.23),(.200,.16),(.205,.19),(.188,.19),(.180,.15)],32),ac,.12); p.add(lathe([(.184,.150),(.184,.155)],28),"#8A4B24",.10); p.add(rod([(.17,0,.10),(.31,0,.10),(.32,0,-.08),(.16,0,-.14)],.034,9,.85,6),ac,.12); p.add(plate(heart(.17,0,-.02),.030,.008,-.180),W,.15); [p.add(rod([(x,0,.24),(x+.04,0,.30),(x-.02,0,.36),(x+.02,0,.42)],[.014,.024,.022,.010],8,1.),W,.2) for x in(-.07,.06)]
    elif kind=="clock":
        M=turn(90,0,0); p.add(move(lathe([(.27,-.05),(.29,-.035),(.29,.050),(.275,.065),(.245,.065)],36),M),ac,.13); face(disc(.243,34),W,-.058,.008,sat); [face(rect(.011,.028,.003)@A_((math.cos(u),-math.sin(u)),(math.sin(u),math.cos(u)))+(.198*math.sin(u),.198*math.cos(u)),dk,-.064,.006,sat) for u in np.arange(12)*TAU/12]; face(stroke([(0,0),(0,.155)],.016,3),dk,-.066,.010); face(stroke([(0,0),(.10,.055)],.016,3),dk,-.068,.010); face(disc(.028,14),red,-.074,.012); [p.add(move(ball((.085,.06,.065),14,9),turn(0,q*38,0),(q*.185,0,.275)),hi,.14) for q in(-1,1)]; [p.add(rod([(q*.16,0,-.23),(q*.21,0,-.32)],.030,8),hi,.15) for q in(-1,1)]
    elif kind=="star": p.add(plate(star(5,.36,.185,.05,0,-.01,0,4),.14,.045,.07,True),gold,.08); face(star(5,.20,.10,.03,0,-.01,0,3),mixc(gold,(1,1,1),.45),-.068,.014); face(stroke([(-.17,.07),(-.09,.09),(-.06,.17)],.012,2),W,-.069,.012,sat)
    elif kind=="chart":
        box(.33,.27,.05,W,r=.035); [p.add(plate(rect(.046,h_,.012,-.215+.143*i,-.20+h_),.050,.010,-.022),c_,.14) for i,(h_,c_) in enumerate(((.06,line),(.10,hi),(.135,ac),(.20,grn)))]; face(stroke([(-.24,.02),(-.08,.12),(.03,.08),(.13,.19)],.014,3),red,-.074,.014); face(soft([(.10,.225),(.20,.235),(.175,.140)],.004,1),red,-.074,.014)
    return p
def lock_(p,col,k,at):
    """A padlock: fat body, steel bow, keyhole."""
    x,y,z=at; q=lambda g:move(g,None,at,(k,k,k)); p.add(q(rod([(-.105,0,.0),(-.105,0,.12),(-.07,0,.20),(0,0,.232),(.07,0,.20),(.105,0,.12),(.105,0,.0)],.034,9,.9,5)),"#C9CEDA",.08); p.add(q(plate(rect(.185,.145,.045,0,-.09),.15,.035,.075,True)),col,.13); p.add(q(plate(disc(.036,16,0,-.065),.010,.003,-.075)),INK,.25); p.add(q(plate(soft([(-.018,-.07),(.018,-.07),(.030,-.155),(-.030,-.155)],.006,2),.010,.003,-.075)),INK,.25)
def ready(kind,maker,on,R,at,s):
    """Shows a finished mesh for this one picture; the mesh itself is built once for a film."""
    if s<.02: return
    me=S["pm"].get(kind)
    if me is None: me=bpy.data.meshes.new("k_"+kind); maker().fill(me); me.use_fake_user=True; S["pm"][kind]=me
    o=bpy.data.objects.new("now",me); bpy.context.collection.objects.link(o); o.parent=on; put(o,R,at,(s,s,s))
ARMS["wring"]=_a((-.24,-.66,-.62),(1,0,-.8),(-.9,-.25,.35),(-.1,1,0),(.5,.5,.4,0)); THING=dict(calm=("rest","hip"),proud=("hip","fist"),worried=("wring","wring"))
ARMS["low"]=ARMS["two"]+np.r_[(.06,-.10,-.42),np.zeros(len(ARMS["two"])-3)]
BIG=("laptop","house","shop","kitchen","gift")
def pose(k,q,c):
    P=k.get("prop") or ""
    if P in BIG: return ARMS["low" if c.thing else "two"]
    if q==c.hold and (P or k.get("call")): return ARMS["call"] if k.get("call") else ARMS["show"]
    if c.thing and k["face"] in THING: return ARMS[THING[k["face"]][0 if q<0 else 1]]
    n=k["face"]; n=n if n!="calm" else ("calm","calm1","calm2")[c.pick%3]; return ARMS[STAND[n][0 if q<0 else 1]]
def act(o,t,st,shot):
    c=o["c"]; c.hold=-1 if o.get("n",1)>1 and o.get("i",0)==0 and not shot.get("still") else 1; f=Now(flow(o,t,lambda k:FEEL[k["face"]],MOOD)); v=loud(o,t); say=ease(loud(o,t,5.)*2.4); w=wind(o,t); up,q_=jump(o,t); p=t/BEAT+c.phase; g=f.go; hit=1-w
    bob=g*.020*math.cos(TAU*p); sway=g*math.sin(PI*p); air=.007*math.sin(TAU*t/3.1+o["seed"]); tall=f.tall+air-.075*w-q_*.8+up*.22+.012*v; c.root.location=(o["at"][0],o["at"][1],o["at"][2]+up*c.size)
    hip=A_(.020*sway,.0,(c.hip if c.thing else HIP)+f.tall*.30-f.sink-.085*w-q_*.55+bob+air); R=turn(f.lean+4.*w-2.5*v*say,f.side+1.7*sway,f.twist+2.*sway); k=(1-tall*.45,1-tall*.45,1+tall); put(c.bodym,R,hip,k); B=lambda x,y,z:hip+R@(A_(x,y,z)*k)
    if c.skirtm: late=g*math.sin(PI*(p-.22)); put(c.skirtm,turn(f.lean*.25-4*w,f.side*.4+2.2*late,2.*late),hip,(1+.02*w,1+.02*w,1-.5*max(-.1,-tall)))
    face=o.get("face",0) if o.get("n",1)>1 else 0; c.now=beat(o,t)[0]; c.pw=np.clip(flow(o,t,lambda k_:(float(bool(k_.get("prop"))),float(k_.get("prop") in BIG)),GLIDE),0,1); Rh=turn(f.lean*.35+f.nod+9*w-5*v*say+1.6*g*math.cos(TAU*(p-.12)),f.roll+f.side*.4+1.6*g*math.sin(PI*(p-.15)),face*.75+f.yaw); hs=1+.05*w-.4*q_; put(c.head,Rh,B(0,0,NECK-.02),(hs,hs,1-.07*w+q_*.5-.02*v)); 
    if c.thing: # one piece: the whole body leans, turns and squashes
        R=turn(f.lean*.55+f.nod*.45+7*w-4*v*say,f.side*.8+f.roll*.7+2.4*sway,face*.8+f.yaw*.6+3*sway); put(c.head,R,hip,k); B=lambda x,y,z:hip+R@(A_(x,y,z)*k)
    fp=Part(); blink=0.
    for b in o["blinks"]: blink=max(blink,1-abs(t-b-.075)/.085)
    blink=ease(blink*1.5); seen=(face/13*.35*(1 if face else 0),0.)
    for q in(-1,1): eye(fp,c,f,q,blink,seen); brow(fp,c,f,q)
    mouth(fp,c,f,v); cheeks(fp,c,f); tears(fp,c,f,t); c.face.show(fp)
    lp=Part(); c.hands={}
    for q in(-1,1):
        a=flow(o,t,lambda k_:pose(k_,q,c),ARM).copy(); a[0]=.3+(a[0]-.3)*.45 if o.get("n",1)>1 and a[0]>.3 and not shot.get("still") else a[0]; hd=flow(o,t,lambda k_:pose(k_,q,c)[12:],HAND); free=1-float(np.clip(flow(o,t,lambda k_:float(bool(k_.get("prop") or k_.get("call")) and (q==c.hold or k_.get("prop") in BIG)),GLIDE),0,1)); m=say*free*(.85 if q==(1 if c.hold<0 else -1) or (c.hold>0 and q<0) else .0); a=a*(1-m)+ARMS["chop"]*m; hd=hd*(1-m)+ARMS["chop"][12:]*m
        x=A_(q,1,1); wv=a[0:3]*x+A_(0,0,.05*w-.115*v*(m+.35*free*say)+.012*g*math.sin(TAU*p+q)); s_=B(q*c.sx,.0,(c.sz+f.shr*.5 if c.thing else .585+f.shr)+.030*w+.014*g*math.sin(PI*p)*q); wv=wv*(.80,1.,.72) if c.thing else wv; W=s_+R@wv; f_,n_=R@(a[6:9]*x),R@(a[9:12]*x); E,W=ik(s_,W,*((.40,.40) if c.thing else (.52,.52)),R@(a[3:6]*x)); arm(lp,c,q,s_,E,W,(f_,n_,None,hd),R,None); c.hands[q]=(W,unit(f_),unit(n_),frame(f_,n_,q))
        tap=max(0,g)*max(0,math.sin(TAU*p-.6))**2*(1 if q==(1 if c.pick%2 else -1) else 0); foot=A_(q*f.fx,.02,0); an=q*f.toe; Rf=turn(-13*tap,0,an); put(c.shoes[0 if q<0 else 1],Rf,foot,(c.foot,)*3); c.knee=f.kn; leg(lp,c,q,B(q*(.17 if c.thing else .195 if c.slim==1 else .165),.01,.06 if c.thing else .02),foot+A_(0,.070,.390 if c.thing else .455))
    if c.plait: plait(lp,c,B(0,0,NECK-.02),Rh,hip,R,g*math.sin(PI*(p-.30))+4*(w-wind(o,t-.10)))
    for r_,q in c.rings: put(r_,turn(-f.nod*.7-10*(w-wind(o,t-.08)),-f.roll+9*g*math.sin(PI*(p-.35)),0),r_['at'])
    c.limbs.show(lp); K=beat(o,t); n_,b_,dt=K[0],K[1],K[2]; key=lambda k_:("phone" if k_.get("call") else k_.get("prop") or "",bool(k_.get("call"))); P0,P1=key(b_),key(n_); fresh=K[3]>0 and P0!=P1
    if fresh and P0[0] and dt<.13: hold(c,P0,R,1-ease(dt/.13),0.)
    if P1[0]: s_=float(PROP(dt-.02)) if fresh else 1.; hold(c,P1,R,s_,40*(1-s_))
    g_=SIGN[n_["face"]] if K[3]>0 and n_["face"]!=b_["face"] and not c.now.get("call") else ""
    if g_ and dt<1.35: s_=float(HIT(dt-.06))*(1-ease((dt-1.05)/.25)); d_=-c.hold; hd=B(0,0,c.ez+.62) if c.thing else B(0,0,NECK)+Rh@A_(0,0,1.02); ready("sign"+g_,lambda:sign(g_).part(.042,1.25,.04,False),c.root,turn(0,d_*12+(1-s_)*60*d_,0),hd+A_(d_*.40,-.46,.12),.86*s_)
def hold(c,P,R,s,spin):
    """Puts the thing into the hand, turned to you."""
    kind,call=P; q=c.hold; W,f,n,T=c.hands[q]
    if call: M=T@np.diag((-1. if q>0 else 1.,1.,1.)); return ready("phone",lambda:gadget("phone"),c.root,M,W+f*.20+n*.115,.92*s)
    if kind in BIG:
        L_,R_=c.hands[-1],c.hands[1]; m=(L_[0]+R_[0])/2; at=m+A_(0,-.10,.20 if kind!="laptop" else .22); k_=1.12
        if c.thing: at=A_(0,min(L_[0][1],R_[0][1])-.16,c.hip+.02); k_=.86
        return ready(kind,lambda:gadget(kind),c.root,turn(6 if kind!="laptop" else 0,spin*.4,-12*q if kind!="laptop" else -6*q),at,k_*s)
    ready(kind,lambda:gadget(kind),c.root,turn(-3,(6 if q>0 else -6)+spin*q,-6*q),W+f*.27+n*.150+A_(0,-.03,.02),1.08*s)
# ---------- light and camera ----------
def softbox(name,at,to,w,h,power,col=(1,1,1),shadow=False,spec=1.,diff=1.,spread=180):
    L=bpy.data.lights.new(name,"AREA"); L.shape="RECTANGLE"; L.size,L.size_y,L.energy,L.color=w,h,power,col; L.use_shadow=shadow; L.specular_factor=spec; L.diffuse_factor=diff; L.spread=math.radians(spread)
    if shadow: L.shadow_filter_radius=3.; L.use_shadow_jitter=False
    q=bpy.data.objects.new(name,L); bpy.context.collection.objects.link(q); q.location=at; q.rotation_euler=(V(to)-V(at)).to_track_quat("-Z","Y").to_euler(); return q
def light(shot,w,h):
    sc=bpy.context.scene; sc.render.engine="BLENDER_EEVEE"; e=sc.eevee; e.taa_render_samples=12; e.use_raytracing=False; e.use_fast_gi=True; e.fast_gi_method="AMBIENT_OCCLUSION_ONLY"; e.fast_gi_distance=.7; e.shadow_ray_count=2; sc.render.use_persistent_data=True; sc.render.resolution_x,sc.render.resolution_y=w,h; sc.render.resolution_percentage=100; sc.view_settings.view_transform="Standard"; sc.view_settings.look="None"; sc.render.image_settings.file_format="PNG"; sc.render.image_settings.compression=5
    clearpic=not shot.get("wall"); sc.render.film_transparent=clearpic; sc.render.image_settings.color_mode="RGBA" if clearpic else "RGB"; A,B=(tuple(lin(x)) for x in S["pal"][:2])
    softbox("key",(-3.6,-5.6,5.4),(0,0,1.7),2.2,3.4,520,(1,.985,.96),True); softbox("fill",(3.6,-5.6,2.2),(0,0,1.6),2.6,3.6,105,(.95,.96,1),False,0.); m=lambda c,k:tuple(min(1,x*(1-k)+k) for x in c); softbox("rimA",(-3.3,2.6,3.2),(0,0,1.9),1.0,3.6,420,m(A,.18)); softbox("rimB",(3.3,2.4,3.0),(0,0,1.8),1.0,3.6,420,m(B,.18)); world_(shot)
    if shot.get("still") and shot.get("wall"): studio(shot,Ch("set")); put(S["burst"],turn(0,7,0),(0,3.55,2.9)) if "burst" in S else None
    cam=bpy.data.objects.new("cam",bpy.data.cameras.new("cam")); bpy.context.collection.objects.link(cam); sc.camera=cam; cam.data.sensor_width=36; return cam
def world_(shot):
    """What the gloss mirrors: a dark studio with two bright windows of cloth and a white floor."""
    wd=bpy.data.worlds.new("w"); bpy.context.scene.world=wd; wd.sun_threshold=0; wd.probe_resolution="512"; t=wd.node_tree; t.nodes.clear(); g=Mx.__new__(Mx); g.t=t; o=t.nodes.new("ShaderNodeOutputWorld"); b=t.nodes.new("ShaderNodeBackground"); t.links.new(b.outputs[0],o.inputs[0]); d=g.node("SeparateXYZ",0,{0:g.node("TexCoord",0)}).node.outputs
    az=g.f("ARCTAN2",d[0],g.f("MULTIPLY",d[1],-1.)); el=g.f("ARCSINE",d[2]); box=lambda a,e,w,h:g.f("MULTIPLY",g.step(g.f("ABSOLUTE",g.f("SUBTRACT",az,a)),w+.02,w-.02),g.step(g.f("ABSOLUTE",g.f("SUBTRACT",el,e)),h+.02,h-.02))
    sky=g.mix(g.step(d[2],-.5,.9),tuple(mixc(shot.get("wall") or S["pal"][0],(1,1,1),.55)*.55),(.85,.88,.95)); sky=g.mix(g.step(d[2],.42,.80),sky,(.05,.05,.07)); c=g.mix(box(1.32,.30,.10,.50),sky,(3.4,3.4,3.4)); c=g.mix(box(-1.25,.25,.05,.55),c,(2.2,2.2,2.2)); g.set(b.inputs[0],c); b.inputs[1].default_value=.46
# ---------- stickers: flat ink on white, cut out with an edge ----------
_seg={1:((0,3),),2:((1,0),),3:((1,3),),4:((2,1),),5:((0,3),(2,1)),6:((2,0),),7:((2,3),),8:((3,2),),9:((0,2),),10:((1,0),(3,2)),11:((1,2),),12:((3,1),),13:((0,1),),14:((3,0),)}
def cut(shapes,w,eps=.0035):
    """The line round all shapes together, w further out: how a cutter goes round a sticker."""
    L=[ccw(O) for O in shapes]; lo,hi=np.min([O.min(0) for O in L],0)-w-.03,np.max([O.max(0) for O in L],0)+w+.03; h=max(.011,float((hi-lo).max())/95); X,Z=np.arange(lo[0],hi[0]+h,h),np.arange(lo[1],hi[1]+h,h); G=np.stack(np.meshgrid(X,Z,indexing="ij"),-1).reshape(-1,1,2); D=np.full(len(G),9.)
    for O in L:
        a=O[None]; e=np.roll(O,-1,0)[None]-a; r=G-a; k=np.clip((r*e).sum(-1)/np.maximum(1e-12,(e*e).sum(-1)),0,1); d=np.sqrt(((r-e*k[...,None])**2).sum(-1)).min(1); up=(a[...,1]>G[...,1])!=((a+e)[...,1]>G[...,1]); x=a[...,0]+e[...,0]*(G[...,1]-a[...,1])/np.where(abs(e[...,1])<1e-12,1e-12,e[...,1]); D=np.minimum(D,np.where((up&(G[...,0]<x)).sum(1)%2==1,-d,d))
    D=D.reshape(len(X),len(Z))-w; I=D<0; c=I[:-1,:-1]*1+I[1:,:-1]*2+I[1:,1:]*4+I[:-1,1:]*8; go={}
    def at(e,i,j): i,j,u=((i,j,0),(i+1,j,1),(i,j+1,0),(i,j,1))[e]; return u,i,j
    for i,j in np.argwhere((c>0)&(c<15)):
        for a,b in _seg[int(c[i,j])]: go[at(a,int(i),int(j))]=at(b,int(i),int(j))
    def pt(u,i,j): d0,d1=D[i,j],(D[i,j+1] if u else D[i+1,j]); k=d0/(d0-d1); return (X[i],Z[j]+h*k) if u else (X[i]+h*k,Z[j])
    out=[]
    while go:
        s0=k=next(iter(go)); P=[]
        while k in go: P.append(pt(*k)); k=go.pop(k)
        O=np.array(P)
        if len(O)<8 or (O[:,0]*np.roll(O[:,1],-1)-np.roll(O[:,0],-1)*O[:,1]).sum()<.02: continue
        for _ in range(6): # leave out points that lie on the line anyway
            p,n=np.roll(O,1,0),np.roll(O,-1,0); e=unit(n-p); dev=abs(e[:,0]*(O-p)[:,1]-e[:,1]*(O-p)[:,0]); drop=(dev<eps)&(np.arange(len(O))%2==1)
            if not drop.any(): break
            O=O[~drop]
        out.append(O)
    return out
@once
def shade_():
    """The hard shadow behind a sticker: the wall, darker."""
    g=Mx("shade"); c,a=g.col(); return g.out(Base_Color=(0,0,0),Roughness=1.,Specular_IOR_Level=0.,Emission_Color=c,Emission_Strength=1.)
class Art:
    """A drawing in flat colours that becomes a thick die-cut sticker."""
    def __init__(s): s.L=[]; s.base=[]
    def p(s,O,col,base=True): O=ccw(O); s.L.append((O,col)); base and s.base.append(O); return s
    def r(s,w,h,x,z,col,r=.02,base=True,a=0.): O=rect(w,h,min(r,w*.95,h*.95),0,0,3); c,q=math.cos(math.radians(a)),math.sin(math.radians(a)); return s.p(O@A_((c,q),(-q,c))+(x,z),col,base)
    def d(s,r,x,z,col,base=True,rz=None): return s.p(disc(r,26 if r>.08 else 14,x,z,rz),col,base)
    def l(s,P,w,col,base=True): return s.p(stroke(P,w,3),col,base)
    def on(s,b,x=0.,z=0.,k=1.,a=0.):
        """Puts another drawing into this one."""
        c,q=math.cos(math.radians(a))*k,math.sin(math.radians(a))*k; M=A_((c,q),(-q,c)); base={id(o) for o in b.base}
        for O,col in b.L: s.p(O@M+(x,z),col,id(O) in base)
        return s
    def gloss(s,x,z,r): a=ls(2.0,2.9,7); return s.p(stroke(np.stack([x+r*np.cos(a),z+r*np.sin(a)],1),r*.10,3),"#FFFFFF",False)
    def part(s,edge=.055,k=1.,thick=.05,shade=True):
        p=Part(); P_=printed(); wall=S["shot"].get("wall") or S["pal"][0]
        for O in cut([b*k for b in s.base],edge):
            if shade: p.add(move(flat(O,.0),at=(.065,.075,-.085)),mixc(wall,S["pal"][2],.62),1.,m=shade_())
            p.add(plate(O,thick,.012),"#FFFFFF",.25,m=P_)
        for i,(O,col) in enumerate(s.L): p.add(flat(O*k,-thick-.0016*(i+1)),col,.25,m=P_)
        return p
def rupee(a,x,z,k,col):
    """The sign on a price tag."""
    w=.085*k; a.l([(x-.36*k,z+.46*k),(x+.36*k,z+.46*k)],w,col,False); a.l([(x-.36*k,z+.20*k),(x+.36*k,z+.20*k)],w,col,False); t=ls(PI/2,-PI/2,8); a.l([(x-.34*k,z+.46*k)]+[(x-.06*k+.26*k*math.cos(u),z+.20*k+.26*k*math.sin(u)) for u in t]+[(x-.34*k,z-.06*k)],w,col,False); return a.l([(x-.30*k,z-.06*k),(x+.22*k,z-.56*k)],w,col,False)
def ware(kind,i):
    """One thing of the trade, standing on z=0, about .4 high."""
    A,B,D=S["pal"]; a=Art(); W="#FFFFFF"; C=(A,B,"#FF3B4E","#00B67A","#FFB020")[i%5]; C2=(B,A,"#FFE04D",B,D)[i%5]; dk=mixc(C,(0,0,0),.30)
    if kind=="bottles": a.r(.085,.14,0,.14,C,.035); a.r(.034,.05,0,.31,C,.01); a.r(.046,.028,0,.365,D,.01); a.r(.085,.055,0,.14,W,.004,False); a.p(bead2(.040,0,.14),C2,False); a.r(.012,.09,-.055,.16,mixc(C,(1,1,1),.55),.01,False)
    elif kind=="soap": a.r(.15,.075,0,.075,C,.04); a.r(.10,.040,0,.080,mixc(C,(1,1,1),.35),.02,False); a.r(.13,.065,.015,.215,C2,.035) if i%2 else None; a.d(.036,-.10,.23,W); a.d(.024,.13,.31,W); a.d(.018,-.03,.33,W)
    elif kind=="laptops": a.r(.17,.115,0,.155,INK,.02); a.r(.148,.090,0,.158,C,.01,False); a.p(bolt(.13,0,.158),W,False); a.p([(-.215,.0),(.215,.0),(.185,.045),(-.185,.045)],"#C9CEDA")
    elif kind=="perfume": a.r(.10,.115,0,.115,C,.02); a.r(.072,.060,0,.095,mixc(C,(1,1,1),.45),.01,False); a.r(.030,.028,0,.258,"#F6C445",.005); a.r(.055,.040,0,.325,D,.012); a.p(star(4,.030,.012,.002,.0,.095),D,False)
    elif kind=="food": a.p(soft([(-.12,0),(.12,0),(.15,.22),(-.15,.22)],.02,3),C); a.r(.165,.030,0,.235,W,.012); a.p(soft([(-.13,.05),(.13,.05),(.142,.16),(-.142,.16)],.01,2),C2,False); a.d(.042,0,.105,W,False); a.p(bead2(.026,0,.105),"#FF3B4E",False)
    elif kind=="books":
        for j in range(4): h=(.16,.20,.17,.19)[(i+j)%4]; a.r(.040,h,-.13+.085*j,h,(A,B,"#FF3B4E","#00B67A")[(i+j)%4],.006); a.r(.026,.016,-.13+.085*j,h*1.45,W,.003,False)
    elif kind=="plants": [a.p(leaf2(.24,.055,math.radians(q),0,.14),k_) for q,k_ in((-52,"#00B67A"),(50,"#00B67A"),(-20,"#2FD39A"),(24,"#2FD39A"),(2,"#00B67A"))]; a.p(soft([(-.085,0),(.085,0),(.115,.17),(-.115,.17)],.015,3),C)
    elif kind=="screens": a.r(.19,.125,0,.225,INK,.02); a.r(.168,.102,0,.225,C,.01,False); a.l([(-.10,.19),(-.03,.25),(.03,.21),(.11,.29)],.013,W,False); a.r(.022,.045,0,.06,INK,.004); a.r(.085,.016,0,.016,INK,.008)
    elif kind=="tools": a.r(.175,.10,0,.10,C,.02); a.r(.175,.016,0,.135,dk,.004,False); a.r(.028,.026,0,.135,"#F6C445",.006,False); a.l([(-.075,.20),(-.07,.27),(.07,.27),(.075,.20)],.018,INK)
    else: a.r(.155,.13,0,.13,"#D9A066" if i%2 else C,.012); a.r(.032,.13,0,.13,W if not i%2 else B,.002,False); a.p([(.07,.06),(.13,.06),(.13,.02),(.07,.02)],W,False); a.p([(-.155,.26),(.155,.26),(.11,.30),(-.11,.30)],mixc("#D9A066" if i%2 else C,(1,1,1),.25))
    return a
def bead2(r,x=0.,z=0.): a=np.arange(18)*TAU/18; u=(1+np.sin(a))/2; return np.stack([x+r*np.cos(a)*(1-.55*u),z+r*1.15*(np.sin(a)+.45*u**3)],1)
def leaf2(l,w,a,x=0.,z=0.): u=ls(0,1,8); c=np.sin(u*PI)**.8*w; P=np.concatenate([np.stack([c,u*l],1),np.stack([-c,u*l],1)[-2:0:-1]]); c_,q=math.cos(a),math.sin(a); return P@A_((c_,-q),(q,c_))+(x,z)
def cog(n,r,d=.16,h=.40):
    a=np.concatenate([[k-.30,k-.18,k+.18,k+.30] for k in range(n)])*TAU/n; q=np.tile((1.,1.+d,1.+d,1.),n)*r; return soft(np.stack([q*np.cos(a),q*np.sin(a)],1),.02*r/.4,1)
def scene(kind,things,wood,seed,n):
    """The stickers of a place: drawing, where it hangs (x, depth, z), how turned, how large, and whether it turns."""
    A,B,D=S["pal"]; W="#FFFFFF"; red,grn,amb,yel,sky="#FF3B4E","#00B67A","#FFB020","#FFE04D","#7FD8FF"; w1,w2=wood; wall=S["shot"].get("wall") or A; pop=B if abs(lum(B)-lum(wall))>abs(lum(A)-lum(wall)) else A; oth=A if pop is B else B; L=[]; put_=lambda a,x,y,z,rot=0.,k=1.,spin=0.:L.append((a,x,y,z,rot,k,spin)); lite=lambda c,k=.35:mixc(c,(1,1,1),k); dark=lambda c,k=.25:mixc(c,(0,0,0),k)
    def shelf(i0,rows=2):
        a=Art()
        for r in range(rows):
            z=.72*r; a.r(.62,.040,0,z,w1,.012); a.r(.60,.014,0,z-.050,w2,.004,False); [a.on(ware(things,i0+3*r+j),-.40+.40*j,z+.04,1.02) for j in range(3)]; [a.p([(q*.50-.028,z-.05),(q*.50+.028,z-.05),(q*.50+q*-.0,z-.17)],D) for q in(-1,1)]
        return a
    def pile(m=3): a=Art(); [a.on(ware(things,j),(-.34,.06,.42)[j]*(1 if m>2 else .6),(.0,.02,-.02)[j],(1.15,1.5,1.05)[j]) for j in range(m)]; return a
    def plant(c1): a=Art(); [a.p(leaf2(.86*s_,.150,math.radians(q),0,.36),k_) for q,s_,k_ in((-64,.85,grn),(62,.85,grn),(-38,1.0,"#2FD39A"),(36,1.02,"#2FD39A"),(-12,1.12,grn),(14,1.08,"#2FD39A"))]; [a.l([(math.sin(math.radians(q))*.12,.36+math.cos(math.radians(q))*.12),(math.sin(math.radians(q))*.62*s_,.36+math.cos(math.radians(q))*.62*s_)],.011,"#0B7F58",False) for q,s_ in((-38,1.),(36,1.),(-12,1.1),(14,1.1))]; a.p(soft([(-.23,-.10),(.23,-.10),(.31,.34),(-.31,.34)],.04,3),c1); a.r(.335,.052,0,.355,lite(c1),.02); a.p(soft([(-.21,.04),(.21,.04),(.24,.16),(-.24,.16)],.01,2),W,False); return a
    def pane(w,h,night=False): a=Art(); a.r(w,h,0,0,W,.05); a.r(w-.07,h-.07,0,0,D if night else sky,.02,False); return a
    if kind=="shop":
        m=9; c1,c2=(pop,W); g=Art(); [g.p(soft([((i-m/2)*.42,.30),((i-m/2+1)*.42,.30),((i-m/2+1)*.43,-.18),((i-m/2+1)*.43-.02,-.30),((i-m/2+.5)*.43,-.385),((i-m/2)*.43+.02,-.30),((i-m/2)*.43,-.18)],(.004,.004,.02,.10,.14,.10,.02),3),c1 if i%2==0 else c2) for i in range(m)]; g.r(1.98,.075,0,.335,D,.03); [g.l([((i-m/2+.16)*.43,-.10),((i-m/2+.16)*.43,.18)],.022,lite(c1,.5),False) for i in range(0,m,2)]; put_(g,0,2.75,5.02 if n==1 else 5.35)
        put_(shelf(0),-1.52,2.3,2.70,-3); put_(shelf(4),1.62,2.45,2.95,2.5)
        t=Art(); t.p(soft([(-.36,-.46),(.36,-.46),(.36,.22),(.0,.56),(-.36,.22)],(.07,.07,.09,.08,.09),4),red); t.d(.075,0,.30,W,False); t.l([(0,.30),(.05,.62),(.24,.80)],.018,INK); rupee(t,.0,-.11,.44,W); t.gloss(-.0,-.05,.40); put_(t,1.40,1.55,1.32,-13,.92)
        b=Art(); b.l([(-.17,.34),(-.15,.60),(0,.68),(.15,.60),(.17,.34)],.030,D); b.p(soft([(-.40,-.44),(.40,-.44),(.34,.40),(-.34,.40)],.025,3),oth); b.p([(.40,-.44),(.34,.40),(.22,.40),(.27,-.44)],dark(oth,.22),False); b.p(heart(.40,-.05,-.02),W,False); b.p(heart(.26,-.05,-.02),red,False); put_(b,-1.36,1.5,1.12,7,.95)
    elif kind=="office":
        g=pane(.92,1.02); [g.p(rect(w_,h_/2,.004,x_,-.95+h_/2,1),c_,False) for x_,w_,h_,c_ in((-.66,.19,.86,oth),(-.30,.17,1.24,D),(.02,.15,.72,pop),(.34,.18,1.44,oth),(.69,.16,.98,D))]; [g.r(.030,.040,x_+dx,-.74+.17*j,yel if (i+j)%3 else W,.004,False) for i,(x_,h_) in enumerate(((-.66,.86),(-.30,1.24),(.34,1.44),(.69,.98))) for dx in(-.07,.07) for j in range(int(h_/.17)-1)]; g.d(.17,-.60,.62,yel,False); g.r(.022,.95,0,0,W,.004,False); g.r(.85,.022,0,.12,W,.004,False); put_(g,1.42,2.7,3.55,2)
        g=Art(); g.r(.74,.56,0,0,INK,.05); g.r(.69,.51,0,0,W,.03,False); [g.r(.075,h_/2,-.46+.235*i,-.38+h_/2,c_,.012,False) for i,(h_,c_) in enumerate(((.22,sky),(.36,oth),(.30,pop),(.58,grn)))]; g.l([(-.50,.0),(-.22,.17),(.0,.06),(.36,.36)],.024,red,False); g.p([(.50,.44),(.27,.41),(.42,.22)],red,False); put_(g,-1.55,2.4,3.62,-5,1.02)
        c=Art(); c.d(.37,0,0,D); c.d(.305,0,0,W,False); [c.r(.013,.034,.25*math.sin(q),.25*math.cos(q),INK,.003,False,-math.degrees(q)) for q in np.arange(12)*TAU/12]; c.l([(0,0),(0,.20)],.020,INK,False); c.l([(0,0),(.125,.075)],.020,INK,False); c.d(.035,0,0,red,False); put_(c,-.10 if n==1 else 0,2.9,5.10 if n==1 else 5.4,0)
        put_(plant(oth),-1.42,1.7,1.10,0,.92); g=Art(); g.on(ware(things,1),-.02,.16,1.75); g.r(.52,.045,0,.11,w1,.02); [g.p([(q*.40-.03,.07),(q*.40+.03,.07),(q*.44+.02,-.50),(q*.44-.02,-.50)],w2) for q in(-1,1)]; g.on(ware(things,3),.34,.155,.80); put_(g,1.46,1.6,1.10,3)
    elif kind=="home":
        night=S["shot"].get("mood")=="problem"; g=pane(.80,.95,night); (g.d(.20,.26,.34,W,False),g.d(.18,.34,.40,D,False)) if night else (g.d(.21,.28,.36,yel,False)); [g.d(r_,x_,z_,lite(D,.25) if night else W,False) for r_,x_,z_ in((.13,-.40,.30),(.17,-.24,.33),(.11,-.08,.29))]; g.p([(-.73,-.88),(.73,-.88),(.73,-.46),(.30,-.22),(-.10,-.50),(-.45,-.30),(-.73,-.44)],dark(grn,.4) if night else grn,False); g.r(.022,.88,0,0,W,.004,False); g.r(.73,.022,0,-.05,W,.004,False)
        for q in(-1,1): g.p(soft([(q*.46,.90),(q*.92,.90),(q*.96,-.98),(q*.70,-.98),(q*.62,-.30)],(.02,.03,.03,.04,.3),4),pop); [g.l([(q*x0,.80),(q*x1,-.88)],.014,dark(pop,.18),False) for x0,x1 in((.62,.78),(.76,.87))]
        g.r(1.04,.045,0,.98,D,.04); put_(g,1.44,2.75,3.72,1.5)
        s_=Art(); s_.r(1.55,.62,0,.34,oth,.22); s_.r(.72,.36,-.70,.42,lite(oth,.14),.10,False); s_.r(.72,.36,.70,.42,lite(oth,.14),.10,False); s_.r(1.50,.20,0,-.12,lite(oth,.26),.08,False); [s_.r(.27,.44,q*1.62,.0,dark(oth,.10),.16) for q in(-1,1)]; [s_.r(.055,.09,q*1.55,-.50,w2,.01) for q in(-1,1)]; s_.r(.25,.25,-1.05,.42,pop if pop!=oth else W,.06,False,14); s_.p(heart(.24,-1.05,.42,.25),W,False); put_(s_,0,2.05,1.10,0,1.0)
        f_=Art(); f_.r(.46,.38,0,0,w1,.03); f_.r(.38,.30,0,0,W,.01,False); f_.p([(-.38,-.30),(.38,-.30),(.38,-.06),(.12,.10),(-.08,-.08),(-.22,.02),(-.38,-.10)],grn,False); f_.d(.085,-.16,.15,red,False); put_(f_,-1.50,2.8,4.32,-6); f2=Art(); f2.r(.27,.33,0,0,D,.03); f2.r(.205,.265,0,0,lite(pop,.55),.01,False); f2.p(heart(.28,0,0),red,False); put_(f2,-.62 if n==1 else -.3,2.95,5.05 if n==1 else 5.35,5)
        l_=Art(); l_.r(.030,.80,0,-.10,INK,.01); l_.r(.24,.040,0,-.92,INK,.03); l_.p(soft([(-.40,.62),(.40,.62),(.24,1.16),(-.24,1.16)],.04,3),yel); l_.p([(-.375,.70),(.375,.70),(.355,.77),(-.355,.77)],amb,False); l_.l([(.20,.60),(.20,.36)],.010,INK); l_.d(.030,.20,.33,red); put_(l_,-1.66,2.2,2.62,0,1.05); put_(pile(2),1.52,1.55,1.02,4,1.05)
    elif kind=="street":
        def house(w,h,c1,c2,roof,m): 
            a=Art(); a.r(w,h/2,0,h/2,c1,.02); [a.r(.075,.10,(i-(m-1)/2)*.30,.62+.42*j,(yel if (i+j)%2 else W) if j or True else W,.012,False) for i in range(m) for j in range(int((h-.70)/.42)+0)]; a.r(.12,.20,-.0 if m%2 else -.15,.20,D,.02,False)
            if roof=="gable": a.p([(-w-.10,h),(w+.10,h),(0,h+.42)],c2)
            elif roof=="tank": a.r(w+.06,.05,0,h,c2,.01); a.r(.17,.13,w*.35,h+.19,INK,.03); a.r(.19,.022,w*.35,h+.32,INK,.008)
            else: a.p(np.concatenate([[(w,h)],np.stack([w*np.cos(ls(0,PI,14)),h+w*.75*np.sin(ls(0,PI,14))],1)]),c2); a.l([(0,h+w*.75),(0,h+w*.75+.20)],.018,c2)
            a.p([(-w-.0,.34),(-w-.0,.42),(w,.42),(w,.34)],c2,False) if m>2 else None; return a
        put_(house(.55,1.90,lite(pop,.10),D,"tank",3),-1.78,2.6,1.55,-1.5); put_(house(.46,1.36,W,red,"gable",2),-.92,3.0,1.70,1,1.05); put_(house(.52,2.35,oth,lite(oth,.4),"tank",3),1.86,2.9,1.45,1.5); put_(house(.44,1.40,lite(pop,.45),grn,"dome",2),1.05,2.6,1.40,-1)
        g=Art(); g.p(star(12,.62,.47,.03),amb); g.d(.40,0,0,yel,False); g.gloss(0,0,.31); put_(g,1.30,3.4,5.05 if n==1 else 5.5,0,1.,6.)
        for x,z,k in((-1.35,4.95,1.),(.02,5.75,.8)): c=Art(); [c.d(r_,x_,z_,W) for r_,x_,z_ in((.21,-.32,.0),(.30,-.02,.10),(.22,.30,.02))]; c.r(.44,.11,0,-.10,W,.10); c.p(stroke([(-.30,-.13),(.32,-.13)],.022),lite(sky,.35),False); put_(c,x,3.0,z+(.3 if n>1 else 0),0,k)
        l_=Art(); l_.r(.042,1.55,0,0,INK,.02); l_.r(.13,.08,0,-1.52,INK,.02); l_.l([(0,1.42),(.06,1.66),(.30,1.74),(.46,1.66)],.036,INK); l_.p(soft([(.30,1.66),(.62,1.66),(.54,1.80),(.38,1.80)],.03,3),D); l_.p([(.35,1.655),(.57,1.655),(.53,1.56),(.39,1.56)],yel); put_(l_,-1.52,1.7,2.05,0,1.0)
        r_=Art(); r_.p(soft([(-.62,-.12),(.60,-.12),(.66,.10),(.44,.20),(.34,.62),(-.44,.66),(-.62,.40)],(.05,.05,.05,.03,.10,.10,.08),4),yel); r_.p(soft([(-.60,.44),(-.44,.70),(.32,.66),(.42,.42)],(.03,.08,.08,.03),3),"#0B7F58"); r_.p(soft([(-.36,.14),(.06,.14),(.06,.44),(-.36,.44)],.03,3),INK,False); r_.p(soft([(.14,.16),(.36,.16),(.29,.44),(.14,.44)],.02,2),lite(sky,.4),False); r_.r(.62,.035,-.01,.04,"#0B7F58",.01,False); [(r_.d(.165,x_,-.16,INK),r_.d(.075,x_,-.16,"#C9CEDA",False)) for x_ in(-.38,.42)]; r_.d(.045,.62,.06,W,False); put_(r_,1.42,1.5,1.02,0,.92)
    else:
        g=Art(); g.r(.80,.86,0,0,lite(w1,.25),.05); [g.d(.016,-.66+.165*i,-.72+.165*j,w2,False) for i in range(9) for j in range(10) if (i+j)%2==0]; g.l([(-.46,.52),(-.46,-.20)],.040,w2,False); g.p(soft([(-.68,.44),(-.30,.44),(-.30,.60),(-.60,.60),(-.70,.54)],.02,2),INK,False); g.l([(-.05,.60),(-.05,.12)],.052,red,False); g.r(.022,.20,-.05,-.08,"#C9CEDA",.004,False); g.p(cog(10,.17)+(.40,.38),B if abs(lum(B)-lum(w1))>.1 else A,False); g.d(.07,.40,.38,W,False); g.l([(.30,-.60),(.36,-.22),(.44,-.02)],.034,A,False); g.l([(.54,-.60),(.44,-.22),(.36,-.02)],.034,A,False); g.d(.040,.40,-.20,INK,False); g.r(.26,.030,-.42,-.55,INK,.004,False); g.p([(-.68,-.52),(-.16,-.52),(-.16,-.38),(-.68,-.44)],"#C9CEDA",False); put_(g,-1.50,2.5,3.62,-3)
        c1,c2=pop,oth; k=Art(); k.p(cog(12,.52),c1); k.d(.30,0,0,lite(c1,.35),False); k.d(.12,0,0,W,False); [k.d(.055,.21*math.cos(q),.21*math.sin(q),W,False) for q in np.arange(6)*TAU/6]; put_(k,1.10,2.85,4.12,0,1.,30.); k=Art(); k.p(cog(8,.345,.20),c2); k.d(.17,0,0,lite(c2,.35),False); k.d(.075,0,0,W,False); put_(k,1.86,2.75,3.62,8,1.,-45.)
        a=Art(); u=ls(math.radians(118),math.radians(422),16); jawl=np.stack([.30*np.cos(u),.92+.30*np.sin(u)],1); a.p(soft([(-.115,.70),(-.30,.86),(-.31,1.14),(-.12,1.30),(-.12,1.02),(.0,.93),(.12,1.02),(.12,1.30),(.31,1.14),(.30,.86),(.115,.70),(.095,-.62),(.25,-.80),(.20,-1.06),(0,-1.16),(-.20,-1.06),(-.25,-.80),(-.095,-.62)],(.05,.10,.10,.02,.03,.05,.03,.02,.10,.10,.05,.05,.10,.12,.12,.12,.10,.05),3),"#C9CEDA"); a.p(cog(6,.10,.0)+(0,-.90),INK,False); a.r(.034,.52,0,.02,"#8E95A8",.03,False); a.l([(-.20,.92),(-.19,1.10)],.020,W,False); put_(a,1.52,1.9,2.10,-16,.95)
        g=Art(); g.r(.62,.60,0,0,red,.05); [(g.r(.55,.155,0,z_,lite(red,.12),.02,False),g.r(.14,.026,0,z_+.03,W,.02,False)) for z_ in(.38,.0,-.38)]; g.r(.68,.045,0,.62,INK,.02); [g.on(ware(things,j),-.36+.36*j,.665,.95) for j in range(3)]; put_(g,-1.42,1.7,1.02,1.5,.98)
        b_=Art(); b_.l([(0,.40),(0,1.10)],.012,INK); b_.p(np.concatenate([np.stack([.26*np.cos(ls(-.9,PI+.9,22)),.26*np.sin(ls(-.9,PI+.9,22))],1)[::-1],[(-.10,-.32),(.10,-.32)]])*(1,-1),yel); b_.r(.105,.085,0,.385,"#8E95A8",.02); b_.l([(-.07,.06),(-.035,-.03),(.035,.05),(.07,-.04)],.014,amb,False); put_(b_,-.12,3.0,5.12 if n==1 else 5.45,0)
    # small ones that fill the gaps, other ones for every film
    F=[(bolt(.62),yel if lum(wall)<.4 else amb),(star(8,.30,.17,.02),pop),(heart(.50),red),(star(14,.27,.225,.012),oth),(star(4,.32,.11,.012),W),(bolt(.62),oth)]
    for i,(x,y,z,k) in enumerate(((-2.02,2.6,4.95,1.),(2.12,2.6,4.55,.9),(-.86,2.9,4.45,.72),(.92,2.6,5.62,.8),(-2.12,1.9,1.98,.8),(2.05,2.0,2.10,.74))):
        O,c=F[(i+int(seed)*2)%6]; a=Art(); a.p(O,c); a.gloss(-.02,.0,.17) if c!=W else None; put_(a,x,y,z+(.25 if n>1 and z>4 else 0),(rnd(i,seed)-.5)*50,k)
    return L
# ---------- the studio ----------
@once
def backdrop(a,b,dot,floor=False):
    """Two flat colours split by a diagonal; at the line the one breaks up into printed dots that get smaller."""
    g=Mx("backdrop"); p=g.node("SeparateXYZ",0,{0:g.node("NewGeometry",0)}).node.outputs; x,z=p[0],p[1] if floor else p[2]; F=2.9; u,v=g.f("MULTIPLY",g.f("ADD",x,z),F*.7071),g.f("MULTIPLY",g.f("SUBTRACT",x,z),F*.7071); q=lambda w:g.f("SUBTRACT",g.f("FRACT",w),.5); r=g.f("SQRT",g.f("ADD",g.f("POWER",q(u),2.),g.f("POWER",q(v),2.)))
    d=g.f("ADD",g.f("MULTIPLY",x,-.42),g.f("SUBTRACT",z,3.05)) if not floor else g.f("ADD",z,-1.2); k=g.f("MAXIMUM",g.step(d,-.006,.006),g.step(g.f("SUBTRACT",g.f("ADD",.62,g.f("MULTIPLY",d,.36 if not floor else .115)),r),-.02,.02)); c=g.mix(k,b,a)
    if floor: return g.out(Base_Color=g.mix(.45,c,(0,0,0)),Roughness=.7,Specular_IOR_Level=0.,Emission_Color=c,Emission_Strength=.46)
    return g.out(Base_Color=(0,0,0),Roughness=1.,Specular_IOR_Level=0.,Emission_Color=c,Emission_Strength=1.)
def studio(shot,st):
    """Backdrop, floor, a podium for everybody and the star behind them."""
    wall=shot.get("wall") or S["pal"][0]; A,B,D=S["pal"]; a=tuple(lin(wall)); b=tuple(mixc(wall,D,.42) if lum(wall)>lum(D) else mixc(wall,A,.35)); q=Part(); m=backdrop(a,b,b); P=A_((-14,5.2,-1.5),(14,5.2,-1.5),(14,5.2,13),(-14,5.2,13)); q.add((P,np.array([[0,1,2,3]]),NO3),wall,.5,m=m); P=A_((-14,-14,-.26),(14,-14,-.26),(14,5.2,-.26),(-14,5.2,-.26)); q.obj("wall",st.root)
    pop=B if abs(lum(B)-lum(wall))>.06 or lum(wall)>.6 else A; pale=mixc(pop,(1,1,1),.16); low=tuple(mixc(pop,(0,0,0),.10)); hi_=tuple(mixc(pop,"#FFFFFF",.28)); fl=Part(); fl.add((P,np.array([[0,1,2,3]]),NO3),pop,.5,m=backdrop(low,hi_,b,True)); n=len(shot["people"]); r=.98 if n==1 else .70; fl.obj("floor",st.root)
    if S["shot"].get("still") and n>1: return
    for i in range(n): p=Part(); x=0 if n==1 else (-GAP,GAP)[i]; top="#FFFFFF"; p.add(lathe([(r-.04,-.26),(r,-.25),(r,-.205)],72),"#FFFFFF",.25); p.add(lathe([(r-.012,-.206),(r-.012,-.075)],72),A,.18); p.add(lathe([(r,-.078),(r+.004,-.070),(r+.004,-.020),(r-.012,-.004),(r-.030,.0),(r*.5,.0)],72),top,.12); p.add(lathe([(r-.105,-.01),(r-.105,.0035),(r-.075,.0035),(r-.075,-.01)],72),A,.15); p.obj("podium",st.root,(x,-.05*i,0))
    s_=Part(); R=2.2 if S["shot"].get("still") else 2.75 if n==1 else 2.95; O=star(18,R,R*.84,.03,0,0,0,2); s_.add(plate(offset(O,.085),.05,.012),"#FFFFFF",.2,m=printed()); s_.add(flat(O,-.052),pop,.2,m=printed()); [s_.add(flat(np.concatenate([[(0,0)],star(18,R,R*.84,.03,0,0,0,2)[(np.arange(0,7)+i*6)%108]]),-.055),mixc(pop,(1,1,1),.55),.2,m=printed()) for i in range(1,18,2)]; s_.add(move(flat(offset(O,.085),.0),at=(.10,.16,-.13)),mixc(wall,D,.62),1.,m=shade_()); S["burst"]=s_.obj("burst",st.root,(0,3.1,2.35)); s_.o=None
def flat(O,y=0.): O=ccw(O); return np.stack([O[:,0],np.full(len(O),y),O[:,1]],1),NO4,tess(O)
def view(cam,shot,people,cut,t):
    """Low and wide, a little tilted, the other side after every cut: a quick push in, then a slow drift."""
    n=len(people); near=cut.get("near"); j=[c["t"] for c in shot["cuts"]].index(cut["t"]); q=1 if (j+int(shot.get("seed",0)))%2 else -1; dt=t-cut["t"]; push=1-math.exp(-max(0,dt)*13)*(1-.0); drift=1-math.exp(-max(0,dt)*.35); who=cut.get("who",-1)
    if near: o=people[max(0,who)]; c=o["c"]; z=c.eyez*c.size; wide,big=(float(v) for v in c.pw); H=2.62+.72*wide+.35*big; x=o["at"][0]+((.30 if n==1 else .17)*c.hold*c.size*(wide-big)); lens=42.; at=A_(x,0,z-.30-.12*wide-.12*big);  cam_z=z-.62; side=.42*q
    else: x=0 if who<0 or n==1 else people[who]["at"][0]*.35; H=4.95 if n==1 else 6.35; lens=34.; at=A_(x,0,1.60 if n==1 else 1.66); cam_z=1.0; side=.55*q if n==1 else .35*q
    H*=1.13-.13*push-.045*drift; d=H*lens/36; side+=q*(-.22*drift); eye_=A_(x+side,-d,cam_z); cam.location=eye_; look=V(at)-V(eye_); roll=math.radians((2.6 if near else 3.2)*q*(1+.5*(1-push))); cam.rotation_euler=(look.to_track_quat("-Z","Y")@Matrix.Rotation(roll,3,"Z").to_quaternion()).to_euler(); cam.data.lens=lens
    if near and n>1: other=people[1-who]; z_=1 if other["at"][0]>people[who]["at"][0] else -1; other["c"].root.location.x+=.62*z_; other["c"].root.location.y+=.75
    if S.get("burst"): put(S["burst"],turn(0,t*9+20*shot.get("seed",0),0),(0,3.55,3.05 if n==1 else 3.2))
    for q_,x,y,z,rot,spin,i in S.get("set",[]): e=math.exp(-t*9)*math.cos(t*24+i); b=math.sin(PI*t/BEAT+i*1.7); put(q_,turn(0,rot+spin*t+.9*b+4*e*(1 if i%2 else -1),0),(x,y,z+.014*b),(1-.05*e,)*3)
SIGN=dict(happy="star",proud="bolt",worried="?",sad="rain",angry="burst",shocked="!",tired="z",calm="")
def sign(kind):
    """What pops up beside the head at a strong change: a sticker slapped onto the picture."""
    A,B,D=S["pal"]; a=Art(); W="#FFFFFF"
    if kind=="star": a.p(star(5,.20,.095,.03),"#FFD23F"); a.gloss(0,0,.10)
    elif kind=="bolt": a.p(bolt(.44),"#FFD23F" if lum(B)<.3 else B)
    elif kind=="!": a.p(star(9,.27,.185,.012),"#FF3B4E"); a.p(soft([(-.036,.135),(.036,.135),(.022,-.030),(-.022,-.030)],.008,2),W,False); a.d(.028,0,-.090,W,False)
    elif kind=="?": a.d(.19,0,0,"#7FD8FF"); t=ls(PI*.95,-PI*.40,10); a.l([(.062*math.cos(u),.055+.062*math.sin(u)) for u in t]+[(.0,-.022),(.0,-.045)],.020,INK,False); a.d(.024,0,-.100,INK,False)
    elif kind=="rain": [a.d(r,x,z,"#8E95A8") for r,x,z in((.10,-.13,.03),(.135,.0,.075),(.105,.14,.035))]; a.r(.20,.055,0,-.02,"#8E95A8",.05); [a.p(bead2(.030,x,-.155-.03*(i%2)),"#7FD8FF") for i,x in enumerate((-.12,.0,.12))]
    elif kind=="burst": [a.l([(.055*cx,.17*cz),(.062*cx,.062*cz),(.17*cx,.055*cz)],.026,"#FF3B4E") for cx,cz in((1,1),(1,-1),(-1,1),(-1,-1))]
    else: [a.l([(x-.07*k,z+.07*k),(x+.07*k,z+.07*k),(x-.07*k,z-.07*k),(x+.07*k,z-.07*k)],.024*k,"#7FD8FF") for x,z,k in((-.10,-.08,1.35),(.09,.08,1.))]
    return a
def start(shot): S.clear(); S.update(shot=shot,m={},pm={},pal=(list(shot.get("pal") or ["#7A2FF2","#FFD23F","#1A1230"])+["#FFD23F","#1A1230"])[:3],pair=len(shot.get("people",[]))>1)
def place(shot):
    st=Ch("set"); studio(shot,st); n=len(shot["people"]); S["set"]=[]; w=list(shot.get("wood") or [])+["#C98B4E","#A8683A"]
    for i,(a,x,y,z,rot,k,spin) in enumerate(scene(shot.get("place","shop"),shot.get("goods","boxes"),w[:2],shot.get("seed",0),n)): S["set"].append((a.part(.055/k,k).obj("sticker",st.root),x,y,z,rot,spin,i))
    if shot.get("place")=="street": p=Part(); [p.add(move(block((.20,1.15,.012),.010,2),at=(x,-.4,-.250)),"#FFFFFF",.3) for x in ls(-2.6,2.6,8)]; p.obj("zebra",st.root)
    return st
