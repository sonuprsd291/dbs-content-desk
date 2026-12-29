"""World: pressed and rolled by hand. Friends of soft clay on a table: every part is a lump, a coil, a pellet or a slab somebody
pressed on, with finger marks in it. They sink, swell, sway like jelly and stretch, and a whole head or body bends with every feeling.

Everything is a net of points made with numpy. The points at rest are made once; for every picture they are bent anew."""
from stage import *
import kit, numpy as np
from mathutils.geometry import tessellate_polygon
TAU,PI=2*math.pi,math.pi; GAP,TURN,SIDE=.80,10,1.72
S={} # what belongs to this film
MILK="#FFF7EE"; SOIL="#2B2130"; RED="#DB4C46"; GREEN="#3E9E74"; AMBER="#EFA63A"; YOLK="#F9D582"; BROWN="#8B5A42"; TAN="#BD8360"; SKY="#A9D8E6"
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
def normals(P,Q,T):
    """Big faces weigh more, so planes stay flat and only their edges turn."""
    N=np.zeros((len(P),3))
    for F,n in((Q,np.cross(P[Q[:,2]]-P[Q[:,0]],P[Q[:,3]]-P[Q[:,1]]) if len(Q) else None),(T,np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]) if len(T) else None)):
        if n is not None: i=F.ravel(); w=np.repeat(n,F.shape[1],0); N+=np.stack([np.bincount(i,w[:,j],len(P)) for j in range(3)],1)
    return unit(N)

class Part:
    """Collects shapes. Every point carries colour, how strong the finger marks are, where the marks sit, how loose it hangs and how much it can blush."""
    def __init__(s,wob=.0): s.wob=wob; s.P,s.C,s.X,s.L,s.Q,s.T,s.mq,s.mt,s.m,s.n=[],[],[],[],[],[],[],[],[],0
    def add(s,g,col,marks=.7,R=None,at=None,m=None,loose=0.,red=0.,tex=None):
        if g is None: return s
        P,Q,T=move(g,R,at) if R is not None or at is not None else g; m=m or clay(); P=wobble(P,s.wob) if s.wob else P
        if m not in s.m: s.m.append(m)
        k=s.m.index(m); C=np.empty((len(P),4)); C[:,:3]=lin(col); C[:,3]=marks; X=np.asarray(tex if tex is not None else P,float); L=np.empty((len(P),2)); L[:,0]=loose; L[:,1]=red
        s.P.append(P); s.C.append(C); s.X.append(X); s.L.append(L); s.Q.append(Q+s.n); s.T.append(T+s.n); s.mq.append(np.full(len(Q),k)); s.mt.append(np.full(len(T),k)); s.n+=len(P); return s
    def all(s): return [np.concatenate(v) for v in(s.P,s.C,s.X,s.L,s.Q,s.T,s.mq,s.mt)]
    def obj(s,name,on=None,at=None):
        me=bpy.data.meshes.new(name); s.n and fill(me,s.all(),s.m); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); o.parent=on
        if at is not None: o.location=at
        return o
def wobble(P,a):
    """No edge by hand is ever quite straight."""
    x,y,z=P.T; return P+a*np.stack([np.sin(5.1*z+3.3*y+1.)+.7*np.sin(9.7*z+2.+4*x),np.sin(4.3*x+5.9*z+2.),np.sin(5.7*x+2.9*y+.5)+.7*np.sin(10.9*x+1.3)],1)
def fill(me,a,ms):
    P,C,X,L,Q,T,mq,mt=a; q,t=len(Q),len(T); me.clear_geometry(); me.vertices.add(len(P)); me.vertices.foreach_set("co",P.astype("f4").ravel()); me.loops.add(q*4+t*3); me.loops.foreach_set("vertex_index",np.concatenate([Q.ravel(),T.ravel()]).astype("i4")); me.polygons.add(q+t); me.polygons.foreach_set("loop_start",np.concatenate([np.arange(q)*4,q*4+np.arange(t)*3]).astype("i4")); me.polygons.foreach_set("material_index",np.concatenate([mq,mt]).astype("i4")); me.materials.clear(); [me.materials.append(m) for m in ms]
    me.update(calc_edges=True); me.shade_smooth()
    for n,ty,k,v in(("custom_normal","FLOAT_VECTOR","vector",normals(P,Q,T)),("Col","FLOAT_COLOR","color",C),("tex","FLOAT_VECTOR","vector",X)): me.attributes.new(n,ty,"POINT").data.foreach_set(k,v.astype("f4").ravel())
    me.update()
class Soft:
    """A mesh that is bent anew for every picture: a part at rest that never changes, and one that is made again."""
    def __init__(s,name,on,rest=None): s.o=Part().obj(name,on); s.rest=rest; s.r=rest.all() if rest and rest.n else None; s.key=None
    def show(s,p=None,bend=None,red=0.):
        L=[s.r] if s.r else []; ms=list(s.rest.m) if s.r else []
        if p is not None and p.n:
            a=p.all(); idx=[]
            for m in p.m:
                if m not in ms: ms.append(m)
                idx.append(ms.index(m))
            idx=np.array(idx); a[6],a[7]=idx[a[6]] if len(a[6]) else a[6],idx[a[7]] if len(a[7]) else a[7]
            if L: a[4],a[5]=a[4]+len(s.r[0]),a[5]+len(s.r[0])
            L.append(a)
        me=s.o.data
        if not L:
            if s.key: me.clear_geometry(); me.update(); s.key=None
            return
        a=[np.concatenate(v) for v in zip(*L)] if len(L)>1 else list(L[0]); P,C,X,W,Q,T,mq,mt=a
        if bend: a[0]=P=bend(P,W[:,0])
        if red: C=C.copy(); C[:,:3]=C[:,:3]*(1-W[:,1:]*red)+lin("#D8261C")*W[:,1:]*red; a[1]=C
        k=(len(P),len(Q),len(T),tuple(len(v) for v in L[-1][:1]),tuple(m.name for m in ms),hash(Q[-40:].tobytes()+T[-40:].tobytes()))
        if k!=s.key: fill(me,a,ms); s.key=k; return
        me.vertices.foreach_set("co",P.astype("f4").ravel()); me.attributes["custom_normal"].data.foreach_set("vector",normals(P,Q,T).astype("f4").ravel()); me.attributes["Col"].data.foreach_set("color",C.astype("f4").ravel()); me.update()
class Lump:
    """A lump pressed by hand. rows: height, half width, half depth, shift sideways and in depth; e: 1 is round, less is squarer; cb, ct: how round its bottom and its top are; dents: x, z, size, depth pressed into the front."""
    def __init__(s,rows,e=1.,cb=.2,ct=.3,uneven=.018,seed=0.,dents=()):
        D=spline([tuple(r)+(0.,)*(5-len(r)) for r in rows],8); s.D=D; s.z0,s.z1=D[0,0],D[-1,0]; s.e,s.cb,s.ct,s.u,s.seed,s.dents=e,cb,ct,uneven,seed,list(dents)
    def prof(s,z):
        z=np.clip(z,s.z0+1e-5,s.z1-1e-5); f=[np.interp(z,s.D[:,0],s.D[:,i]) for i in(1,2,3,4)]; a=np.clip((z-s.z0)/s.cb,0,1); b=np.clip((s.z1-z)/s.ct,0,1); k=np.sqrt(np.maximum(1e-6,(1-(1-a)**2)*(1-(1-b)**2))); return f[0]*k,f[1]*k,f[2],f[3]
    def n(s,a,z): return 1+s.u*(np.sin(2*a+s.seed+3*z)+.7*np.sin(3*a+2*s.seed-5*z)+.6*np.sin(7*z+3*s.seed))
    def dent(s,x,z):
        y=0.
        for q in s.dents: y=y+q[3]*np.exp(-(((x-q[0])/q[2])**2+((z-q[1])/(q[4] if len(q)>4 else q[2]))**2))
        return y
    def raw(s,a,z):
        w,d,x,y=s.prof(z); g=lambda v:np.sign(v)*abs(v)**s.e; f=s.n(a,z); c=np.cos(a); X=x+w*f*g(np.sin(a)); return np.stack([X,y-d*f*g(c)+s.dent(X,z)*np.clip(c*2.2,0,1),np.broadcast_to(z,X.shape)],-1)
    def S(s,a,z,h=0.):
        """The place at angle a (0 is the face, + is right) and height z, lifted by h."""
        a,z,h=np.broadcast_arrays(np.asarray(a,float),np.asarray(z,float),np.asarray(h,float)); P=s.raw(a,z)
        if not h.any(): return P
        return P+s.N(a,z)*h[...,None]
    def N(s,a,z):
        t=np.arccos(np.clip(1-2*(z-s.z0)/(s.z1-s.z0),-.9995,.9995)); f=lambda t:s.z0+(s.z1-s.z0)*(1-np.cos(t))/2; i=.03; return unit(np.cross(s.raw(a+i,z)-s.raw(a-i,z),s.raw(a,f(t+i))-s.raw(a,f(t-i))))
    def ang(s,x,z):
        w,_,x0,_=s.prof(z); a=np.zeros(np.broadcast(x,z).shape)
        for _ in range(4): q=np.clip((x-x0)/(w*s.n(a,z)),-.985,.985); a=np.arcsin(np.sign(q)*abs(q)**(1/s.e))
        return a
    def on(s,x,z,h=0.): x,z=np.broadcast_arrays(np.asarray(x,float),np.asarray(z,float)); return s.S(s.ang(x,z),z,h)
    def lay(s,g,up=0.): P=g[0]; return (s.on(P[:,0],P[:,2],up-P[:,1]),)+tuple(g[1:])
    def skin(s,U=64,W=44): t=(np.arange(W)+.5)/W*PI; z=s.z0+(s.z1-s.z0)*(1-np.cos(t))/2; a=np.arange(U)*TAU/U; return loft(s.S(a[None],z[:,None]))
    def vz(s,k,edge): # k: 0 on top, 1 at the edge, evenly over the skin
        t=np.arccos(np.clip(1-2*(edge-s.z0)/(s.z1-s.z0),-1,1)); return s.z0+(s.z1-s.z0)*(1-np.cos(PI-(PI-t)*k))/2
    def top(s,px,py,h,edge): px,py,h=(np.asarray(v,float) for v in(px,py,h)); k=np.maximum(.02,np.hypot(px,py)); a=np.arctan2(px,-py); return s.S(a,s.vz(k,edge(a)),h)
    def shell(s,edge,g,U=60,W=16):
        """A slab pressed over the top, down to a line of its own."""
        a=np.arange(U)*TAU/U; e=edge(a); k=np.r_[1.,1.,.985,ls(.95,.03,W)]; h=np.r_[-.02,g*.55,g*.92,np.full(W,g)]; return loft(s.S(a[None],s.vz(k[:,None],e[None]),h[:,None]),False,True)
    def patch(s,f,h=.04,n=16,m=10,ring=False):
        """A rolled slab laid on: f(s,t) gives angle and height, s along and t up, both 0 to 1. You see its cut edge."""
        t=np.r_[0,0,.02,ls(.06,.94,m),.98,1,1]; ht=np.r_[-.15,.62,.95,np.ones(m),.95,.62,-.15]
        if ring: q=np.arange(n)/n; hs=np.ones(n)
        else: q=np.r_[0,0,.02,ls(.05,.95,n),.98,1,1]; hs=np.r_[-.15,.62,.95,np.ones(n),.95,.62,-.15]
        A,Z=f(q[None],t[:,None]); A,Z=np.broadcast_to(A,(len(t),len(q))),np.broadcast_to(Z,(len(t),len(q))); P=s.S(A,Z,h*np.minimum(ht[:,None],hs[None])); return P.reshape(-1,3),net(len(t),len(q),ring),NO3
def coil(P,r,U=8,n=5,e=1.,flat=1.,ref=None): return rod(P,r,U,e,n,3,ref,flat)
def hoop(C,r,U=8,N=None,flat=1.):
    """A closed roll."""
    C=np.asarray(C,float); T=unit(np.roll(C,-1,0)-np.roll(C,1,0)); m=C.mean(0); N=unit(C-m) if N is None else np.broadcast_to(np.asarray(N,float),C.shape); N=unit(N-T*(N*T).sum(1,keepdims=True)); B=np.cross(T,N); a=np.arange(U)*TAU/U; r=np.broadcast_to(np.asarray(r,float),len(C))[:,None,None]; R=C[:,None]+(N[:,None]*np.cos(a)[None,:,None]*flat+B[:,None]*np.sin(a)[None,:,None])*r
    n=len(C); i=np.arange(n)[:,None]*U; j=np.arange(U)[None]; l=(j+1)%U; k=(np.arange(n)[:,None]+1)%n*U; return R.reshape(-1,3),np.stack([i+j,i+l,k+l,k+j],-1).reshape(-1,4),NO3
def strip(P,N,w,t,U=12,e=.7):
    """A flat strip along points, N is its outside; w half as wide, t half as thick."""
    P,N=np.asarray(P,float),np.asarray(N,float); T=unit(np.gradient(P,axis=0)); N=unit(N-T*(N*T).sum(1,keepdims=True)); B=np.cross(T,N); a=np.arange(U)*TAU/U; g=lambda v:np.sign(v)*abs(v)**e; w,t=(np.broadcast_to(np.asarray(v,float),len(P))[:,None,None] for v in(w,t)); R=P[:,None]+B[:,None]*g(np.cos(a))[None,:,None]*w+N[:,None]*g(np.sin(a))[None,:,None]*t; k=np.r_[.35,.8]; c=lambda i:P[i]+(R[i]-P[i])*k[:,None,None]; return loft(np.concatenate([c(0),R,c(-1)[::-1]]))
def snail(r,turns=1.7,t=.036,dome=.4,n=None,U=7):
    """A little snail rolled from one strand, flat on the ground, seen from -y."""
    n=n or int(turns*11); a=ls(0,TAU*turns,n); q=ls(.12,1,n); P=np.stack([q*r*np.cos(a),-(1-q*q)*r*dome,q*r*np.sin(a)],1); return coil(P,np.interp(ls(0,1,n),(0,.1,.85,1),(.7,1,1,.5))*t,U,1,1.,1.,(0,-1.,.01))
def base(P,out,up=(0,0,1.)):
    """A frame that stands on a skin: columns right, into the skin, up."""
    n=unit(np.asarray(out,float)); u=np.asarray(up,float); u=unit(u-n*(u@n)) if abs(n@u)<.98 else unit(A_(0,1.,0)-n*n[1]); return np.stack([np.cross(u,-n)*-1 if False else np.cross(-n,u),-n,u],1)
def pillow(O,d=.10,b=None,y=0.,two=True): return plate(O,d,b or d*.42,y,two)
def drop_(s,k=.55): a=ls(0,PI,12); u=(1-np.cos(a))/2; return lathe(np.stack([np.maximum(.01,np.sin(a)*(1-k*u))*s*.62,(u*1.24-.62+.5*u**2.4)*s],1),12)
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

def prints(g,X,size=1.75):
    """Finger marks: rings round scattered points, soft dents, a fine grain. Gives the height."""
    v=g.node("Mapping",0,{0:X,3:(size,size,size*.72)}); w=g.node("TexVoronoi",0,{"Vector":v,"Scale":1.,"Randomness":1.}).node; d,c=w.outputs[0],w.outputs[1]; n=g.node("TexNoise",0,{"Vector":X,"Scale":3.1,"Detail":1.5}); r=g.f("SINE",g.f("ADD",g.f("MULTIPLY",d,118.),g.f("MULTIPLY",n,7.))); on=g.f("MULTIPLY",g.step(d,.40,.16),g.step(g.node("SeparateColor",0,{0:c}),.42,.55)); f=g.node("TexNoise",0,{"Vector":X,"Scale":34.,"Detail":1.})
    return g.f("ADD",g.f("ADD",g.f("MULTIPLY",g.f("MULTIPLY",r,on),.0085),g.f("MULTIPLY",n,.050)),g.f("MULTIPLY",f,.0042)),n,g.f("MULTIPLY",on,g.f("MULTIPLY",r,.5))
@once
def clay():
    """Matte clay with finger marks, and a lighter streak kneaded in here and there."""
    g=Mx("clay"); c,a=g.col(); X=g.node("Attribute",0,attribute_name="tex",attribute_type="GEOMETRY").node.outputs[1]; h,n,r=prints(g,X); s=g.node("TexNoise",0,{"Vector":g.node("Mapping",0,{0:X,1:(3.,1.,2.)}),"Scale":1.25,"Detail":0.}); y=g.node("SeparateXYZ",0,{0:g.node("Mapping",0,{0:X,2:(.6,.3,.8)})}).node.outputs[2]; band=g.f("MULTIPLY",g.step(s,.57,.70),g.step(g.f("SINE",g.f("ADD",g.f("MULTIPLY",y,34.),g.f("MULTIPLY",n,11.))),-.1,.9)); c=g.mix(g.f("MULTIPLY",band,g.f("MULTIPLY",g.step(a,.40,.95),.34)),c,g.mix(.10,g.mix(1.,c,(1.28,1.26,1.24),"MULTIPLY"),(1,.90,.80))); c=g.mix(g.f("MULTIPLY",g.f("MULTIPLY",g.step(r,.1,-.5),a),.20),c,g.mix(1.,c,(.62,.52,.52),"MULTIPLY"))
    return g.out(Base_Color=c,Roughness=.56,Specular_IOR_Level=.32,Normal=g.node("Bump",0,{"Strength":g.f("MULTIPLY",a,.95),"Distance":1.,"Height":h}),Emission_Color=c,Emission_Strength=.045)
@once
def shiny():
    """Beads, tears and tea: the only wet things here."""
    g=Mx("shiny"); c,a=g.col(); return g.out(Base_Color=c,Roughness=.12,Specular_IOR_Level=.6,Coat_Weight=.5,Coat_Roughness=.05,Emission_Color=c,Emission_Strength=.06)
@once
def plain():
    """The inside of a mouth: no marks, hardly any light."""
    g=Mx("plain"); c,a=g.col(); return g.out(Base_Color=c,Roughness=.7,Specular_IOR_Level=.15,Emission_Color=c,Emission_Strength=.16)
# ---------- timing: like jelly ----------
class Wave:
    """How far a change has come after dt seconds: soft at the start, past the goal, and several slow swings until it is quiet."""
    def __init__(s,f,z,late=0.): s.z,s.w,s.late=np.asarray(z,float),TAU*np.asarray(f,float),np.asarray(late,float); s.q=s.w*np.sqrt(1-s.z**2)
    def __call__(s,dt): d=np.maximum(0,dt-s.late); return 1-np.exp(-s.z*s.w*d)*(np.cos(s.q*d)+s.z*s.w/s.q*np.sin(s.q*d))
    def ring(s,dt): d=max(0.,float(dt)); return math.exp(-float(s.z*s.w)*d)*math.sin(float(s.q)*d)
ARM=Wave(1.75,.46,.04); HAND=Wave(2.2,.7,.05); BODY=Wave(1.9,.26); LAG=Wave(1.55,.20)
CALM=Wave(1.5,.97)
def sink(o,t):
    """The whole lump sinks for a moment before every change."""
    w=0.
    for k in o["keys"][1:]:
        d=t-k["t"]
        if -.17<d<=0: w+=ease((d+.17)/.17)
        elif 0<d<.6: w+=math.exp(-d*9)*math.cos(d*11)
    return w
def sway(o,t,S):
    """What is left of the push of every change, once to this side and once to that."""
    x=0.
    for i,k in enumerate(o["keys"][1:]):
        d=t-k["t"]
        if d>0: x+=S.ring(d)*(1 if (i+int(o["seed"]))%2 else -1)
    return x
def flow(o,t,val,S):
    """The value now: every change so far, each still swinging a little, so nothing ever jumps."""
    K=o["keys"]; last=np.asarray(val(K[0]),float); x=last.copy()
    for k in K[1:]:
        if k["t"]>t+1e-6: break
        y=np.asarray(val(k),float); x=x+(y-last)*S(t-k["t"]); last=y
    return x
def loud(o,t,wide=1.):
    """The voice now, from the pictures around this one."""
    T_=o["talk"]
    if not T_: return 0.
    f=t*FPS; i=np.arange(int(f)-6,int(f)+8); w=np.exp(-((i-f)/wide)**2); return float((w*np.array([T_[int(j)] if 0<=j<len(T_) else 0. for j in i])).sum()/w.sum())
def softbox(name,at,to,w,h,power,col=(1,1,1),shadow=False,spec=1.,diff=1.,spread=180):
    L=bpy.data.lights.new(name,"AREA"); L.shape="RECTANGLE"; L.size,L.size_y,L.energy,L.color=w,h,power,col; L.use_shadow=shadow; L.specular_factor=spec; L.diffuse_factor=diff; L.spread=math.radians(spread)
    if shadow: L.shadow_filter_radius=3.; L.use_shadow_jitter=False
    q=bpy.data.objects.new(name,L); bpy.context.collection.objects.link(q); q.location=at; q.rotation_euler=(V(to)-V(at)).to_track_quat("-Z","Y").to_euler(); return q
# ---------- what a feeling looks like ----------
_F=dict(bi=.175,bo=.165,ba=.030,bd=0., up_=42.,sl=0.,lo=-62.,es=1.,gx=0.,gz=0., mx=0.,mw=.150,mc=.055,mt=0.,up=0.,dn=0.,mp=2.3,mv=0.,tt=.040,tb=0.,tg=.5, bl=1.,cz=0., nod=0.,roll=0.,yaw=0.,hs=0.,hb=0.,hl=0., lean=0.,side=0.,tall=0.,bul=0.,spr=0.,shr=0.,hop=0.,red=0.,tear=0.,sweat=0.)
_n=list(_F); _f=lambda **k:np.array([{**_F,**k}[x] for x in _n],float)
FEEL=dict( # brows inside, outside, arch, one higher | upper lid (90 is wide open, 0 half shut), its slant, lower lid, size of the bead, where it looks | mouth: place, width, corners, slant, open up and down, how square, wave, teeth above and below, tongue | cheeks: size, lift | head: nod, roll, turn, stretch, bulge, hair lifts | body: forward, sideways, stretch, belly, spread at the base, shoulders, hop | redder, tears, sweat
 calm=_f(up_=50.,mw=.135,mc=.060),
 happy=_f(bi=.225,bo=.200,ba=.045,up_=62.,lo=-34.,mw=.190,mc=.075,dn=.165,mp=2.4,tg=1.,bl=1.55,cz=.060,nod=-6,roll=5,hs=.02,lean=-4,tall=.05,shr=.03,hop=1.),
 proud=_f(bi=.165,bo=.190,ba=.045,bd=.035,up_=14.,lo=-42.,gz=-.10,mx=.020,mw=.165,mc=.075,mt=.028,bl=1.3,cz=.035,nod=-13,roll=-5,yaw=-6,hs=.03,lean=-9,tall=.07,bul=.05,spr=-.05,shr=.02),
 worried=_f(bi=.255,bo=.135,ba=.010,up_=62.,sl=-16.,gx=.40,gz=.05,es=.90,mw=.125,mc=-.020,mv=.017,dn=.030,up=.012,tt=.10,tg=0.,bl=.5,nod=5,roll=-8,yaw=6,hs=-.03,lean=6,side=-3,tall=-.05,bul=.03,shr=.07,sweat=1.),
 sad=_f(bi=.225,bo=.080,ba=-.005,up_=24.,sl=-24.,gz=-.40,mw=.130,mc=-.085,mp=2.,tg=0.,bl=.6,cz=-.03,nod=17,roll=-7,hs=-.07,hb=.05,hl=-.3,lean=15,side=-3,tall=-.17,bul=.04,spr=.30,shr=-.10,tear=1.),
 angry=_f(bi=.075,bo=.215,ba=-.005,up_=26.,sl=25.,lo=-44.,es=.92,mw=.165,mc=-.045,up=.040,dn=.060,mp=4.5,tt=.050,tb=.038,tg=0.,bl=1.5,cz=.02,nod=8,roll=3,hs=-.05,hb=.13,hl=.25,lean=9,tall=-.03,bul=.20,shr=.06,red=1.),
 shocked=_f(bi=.345,bo=.300,ba=.035,up_=96.,lo=-96.,es=1.28,mw=.085,mc=0.,up=.055,dn=.175,mp=2.1,tt=.0,tg=.6,bl=.3,cz=-.04,nod=-5,hs=.17,hb=-.05,hl=1.,lean=-7,tall=.18,bul=-.10,spr=-.10,shr=.09),
 tired=_f(bi=.145,bo=.105,ba=.010,up_=-2.,sl=-7.,lo=-52.,gz=-.35,mx=.015,mw=.095,mc=-.020,dn=.050,mp=2.,tt=0.,tg=1.4,bl=.7,cz=-.05,nod=10,roll=15,hs=-.05,hb=.03,hl=-.2,lean=8,side=9,tall=-.10,bul=.04,spr=.14,shr=-.08))
_soft=np.array([x in("nod","roll","yaw","hs","hb","lean","side","tall","bul","spr","shr") for x in _n]); MOOD=Wave(np.where(_soft,1.9,2.3),np.where(_soft,.30,.66))
class Now:
    def __init__(s,v): s.__dict__.update(zip(_n,(float(x) for x in v)))
# an arm, for the right of the picture: wrist from the shoulder | how the roll bends | where the fingers point | where the palm looks | how far the fingers and the thumb are curled
_a=lambda w,e,f,n,h:np.array((*w,*e,*f,*n,*h),float)
ARMS=dict(
 rest=_a((.27,-.10,-.60),(.16,.02,.02),(.10,-.12,-1),(-1,-.25,0),(.35,.2)), belly=_a((-.12,-.50,-.52),(.26,-.04,-.06),(-1,-.15,.10),(0,1,.1),(.25,.1)),
 up=_a((.40,-.12,.46),(.14,-.04,-.16),(.25,-.05,1),(-.10,-1,0),(.0,-.4)), hip=_a((.17,-.14,-.44),(.34,.02,.10),(-.85,-.10,-.45),(0,.9,-.4),(.7,.3)),
 wring=_a((-.27,-.53,-.30),(.25,-.05,-.12),(-.80,-.05,.60),(-.2,1,.1),(.55,.3)), hang=_a((.04,-.56,-.38),(.06,.0,.03),(0,-.10,-1),(-.6,.8,0),(.2,.2)),
 fist=_a((.33,-.22,-.40),(.22,.02,.14),(.10,-.50,-.90),(-1,0,0),(1.15,1.)), shake=_a((.36,-.38,.30),(.18,.0,-.18),(-.10,-.15,1),(-.3,-1,0),(1.15,1.)),
 cheek=_a((.10,-.42,.42),(.36,-.06,-.12),(-.25,.0,1),(-1,.30,.1),(.05,-.1)), limp=_a((.20,-.30,-.52),(.03,.0,.02),(.0,.05,-1),(-.8,.5,0),(.25,.1)),
 show=_a((.24,-.46,-.10),(.20,.02,-.16),(.05,-.15,1),(-.05,-1,0),(.45,.5)), two=_a((-.06,-.62,-.38),(.30,-.02,-.10),(-.45,-.45,.50),(-.7,0,.7),(.25,.1)), low=_a((.02,-.50,-.62),(.26,-.02,-.10),(-.45,-.45,.50),(-.7,0,.7),(.25,.1)),
 call=_a((.21,-.10,.52),(.26,-.02,-.10),(-.12,-.05,1),(-1,-.1,0),(.6,.4)), talk=_a((.30,-.42,-.16),(.16,.02,-.12),(.35,-.60,.60),(-.2,-.4,1),(.05,-.3)))
STAND=dict(calm=("rest","rest"),calm1=("belly","rest"),calm2=("rest","hip"),happy=("up","up"),proud=("hip","hip"),worried=("wring","wring"),sad=("hang","hang"),angry=("fist","shake"),shocked=("cheek","cheek"),tired=("limp","limp")); BIG=("laptop","house","shop","kitchen","gift")
def frame(f,n,q):
    """Columns: the way of the thumb, away from the palm, along the fingers."""
    f=unit(f); n=unit(n-f*(n@f)); return np.stack([-q*np.cross(f,n),-n,f],1)
def hand(h):
    """A pellet for the palm and three fingers pinched out of it."""
    c,th=h; G=[ball((.100,.066,.108),14,9)]; G[0]=(G[0][0]+(0,0,.075),)+G[0][1:]; d=lambda a,s:A_(math.sin(s)*math.cos(a),-math.sin(a),math.cos(s)*math.cos(a))
    for x,s,l in((.050,.16,.105),(-.050,-.16,.100)): p=A_(x,-.004,.135); q=p+d(c*.7,s)*l*.7; w=q+d(c*1.5,s)*l*.65; G.append(rod([p,q,w],[.052,.053,.047],9,1.,4,3))
    k=max(0,min(1,th)); m=min(0,th); G.append(rod([(.075,-.012,.050),(.128-.02*k,-.03-.04*k,.110),(.165-.10*k-.06*m,-.045-.065*k,.170-.02*k)],[.046,.047,.041],9,1.,4,3)); return G
# ---------- the face ----------
def eye(p,c,f,q,blink,seen):
    """A dark bead in a thumb dent, a white pellet of light on it, and two rolled lids."""
    L=c.L; x,z=q*c.ex,c.ez; r=c.er*f.es; O=L.on(x,z,.004); gx,gz=(f.gx+seen[0])*.036,(f.gz+seen[1])*.030; b=ball((r*.86,r*.62,r*1.04),18,12); p.add(b,c.iris,0,at=O+(gx,-.004,gz),m=shiny()); s=r*.30*(1.1 if f.es>1.1 else 1); p.add(ball((s,s*.5,s*1.05),10,7),"#FFFFFF",0,at=O+(gx-r*.26,-r*.56-.006,gz+r*.36),m=plain()); p.add(ball((s*.42,s*.3,s*.42),8,5),"#FFFFFF",0,at=O+(gx+r*.28,-r*.52-.006,gz-r*.34),m=plain())
    M=turn(0,-q*f.sl*(1-blink*.7),0); up=f.up_*(1-blink)-14*blink; lo=f.lo*(1-blink*.5)
    for a0,a1,col,k in((128.,up,c.lid,1.),(-128.,lo,c.lid2,.8)): # from behind the bead to the edge of the lid
        t=np.radians(np.r_[ls(a0,a1,9),a1,a1]); e=np.r_[np.full(6,1.20),1.23,1.28,1.29,1.18,1.0]*r*(1. if k==1 else .95); w=np.sin(ls(-PI/2,PI/2,17)*.97); m=np.sqrt(1-w*w); P=np.stack([np.broadcast_to(w[None]*1.02,(11,17))*e[:,None],-(np.cos(t)[:,None]*m[None])*e[:,None]*(.80 if k==1 else .66),(np.sin(t)[:,None]*m[None])*e[:,None]*1.08],-1).reshape(-1,3); g=(P,net(11,17,False),NO3); g=g if k==1 else (P,net(11,17,False)[:,::-1],NO3); p.add(g,col,.25,M,O+(gx*.25,-.002,gz*.2),red=.8)
def brow(p,c,f,q):
    u=ls(-1,1,5); w=c.bw; z=f.bi+(f.bo-f.bi)*(u+1)/2+f.ba*(1-u*u)*1.2+(f.bd if q>0 else -f.bd*.3); P=c.L.on(q*(c.ex+w*u+.012),c.ez+z,.026); p.add(coil(P,np.interp(u,(-1,-.5,.3,1),(.75,1,.95,.5))*c.bf,9,4),c.browcol,.4)
def mouth(p,c,f,v):
    """A rolled lip round an opening, with a slab of teeth and a tongue. Shut, the roll lies in one line."""
    L=c.L; n=23; u=np.sin(ls(-1,1,n)*PI/2); w=f.mw*c.mw*(1-.16*v); up,dn=f.up+.014*v,f.dn+v*(.125 if f.dn<.1 else .045); k=np.maximum(0,1-abs(u)**f.mp)**(1/f.mp); zc=c.mz+f.mt*u+f.mc*(u*u-.35)+f.mv*np.sin(u*8.5); hi,lo=zc+up*k,zc-dn*k; x=f.mx+w*u; gap=np.clip((hi-lo)/.03,0,1)
    if (up+dn)>.004:
        lay=lambda a,b,h,col,x=x:p.add((L.on(np.tile(x,9),np.concatenate([a+(b-a)*i/8 for i in range(9)]),h),net(9,n,False),NO3),col,0,m=plain())
        lay(lo,hi,.010,"#4A0F18"); s=.70; X=f.mx+w*u*s; l,h=np.interp(X,x,lo),np.interp(X,x,hi); lay(l,np.minimum(h,l+(h-l)*.52*f.tg*np.sqrt(np.maximum(0,1-u*u))),.021,"#E8606A",X)
        for t_,a in((f.tt,1),(f.tb,0)):
            if t_>.003: X=f.mx+w*u*.93; l,h=np.interp(X,x,lo),np.interp(X,x,hi); g=np.minimum(h-l,t_); lay(h-g if a else l,h if a else l+g,.027 if a else .025,"#FFF8EA",X)
        if f.tt>.03 and up+dn>.05:
            for U in(-.42,0,.42): X=f.mx+w*U*.93+A_(-.0035,.0035); h=np.interp(X,x,hi); g=min(f.tt,float(np.interp(X,x,hi-lo).min())); p.add((L.on(np.r_[X,X],np.r_[h-g,h],.0295),np.array([[0,1,3,2]]),NO3),"#CDB9A6",0,m=plain())
    P=np.concatenate([np.stack([x,lo],1),np.stack([x,hi],1)[::-1][1:-1]]); e=np.concatenate([1-abs(u)**3*.35,(1-abs(u)**3*.35)[::-1][1:-1]]); r=c.lr*e*(1+.25*(1-np.r_[gap,gap[::-1][1:-1]])*0); p.add(hoop(L.on(P[:,0],P[:,1],.012+.008*min(1.,(up+dn)*12)),r,8,N=(0,-1.,0)),c.lipcol,.2)
    for q in(-1,1): # small dimples pressed at the corners
        if f.mc>.03: p.add(ball((.026,.016,.034),8,6),c.lipcol,.2,at=L.on(f.mx+q*(w+.012),zc[0 if q<0 else -1]+.004,.004))
    if c.tash:
        for q in(-1,1): U=ls(0,1,5); z=c.mz+.062+up*.7+.5*(f.mc+q*f.mt)*U**1.5-.035*U*(1-U)+.030*U**3; p.add(coil(L.on(f.mx*.6+q*(.018+.225*U),z,.040),[.050,.058,.050,.034,.014],10,4),c.beardcol,.6,tex=None)
def cheeks(p,c,f):
    for q in(-1,1): s=.080*(.72+.28*min(1.7,f.bl)); x,z=q*(c.ex+.115),c.ez-.200+f.cz; O=c.L.on(x,z,.0); N=c.L.N(c.L.ang(x,z),np.asarray(z)); p.add(ball((s*1.12,.030*(.6+.5*f.bl),s),14,8),mixc(c.skin,c.blush,.28+.30*min(1.5,f.bl)),.55,base(O,N),O,red=.8)
def tears(p,c,f,t):
    for amount,x0,z0,z1,T_,sh in((f.tear,-(c.ex+.03),-.10,-.46,1.7,.3),(f.tear,c.ex+.05,-.10,-.42,2.1,.0),(f.sweat,.36*c.wide,.26,.0,1.9,.3)):
        u=(t/T_+sh)%1; s=.085*max(0,min(1.,amount))*math.sin(PI*min(1,u*1.25))**.6 if u<.8 else 0.; p.add(drop_(max(.0005,s)),"#7CC8EE",0,at=c.L.on(x0,c.ez+z0+(z1-z0)*u*u,.030),m=shiny())
# ---------- hair: strips, snails, plaits and slabs ----------
def line(*pts): a,z=zip(*pts); a=np.radians(a); return lambda t:np.interp(np.degrees(np.arccos(np.clip(np.cos(t),-1,1))),np.degrees(a),z)
def hairs(c,h,k,hc,L_):
    """Every hairstyle rolled, pressed or wound."""
    L=c.L; ez=c.ez; H=L.z1; pick=lambda i:mixc(hc,(1,.9,.8),.012+.030*rnd(i,c.pick)) if lum(hc)<.2 else mixc(hc,(0,0,0),.10*rnd(i,c.pick)); w=1.
    edge=line((0,ez+.27),(40,ez+.25),(68,ez+.08),(90,ez-.02),(118,ez-.22),(180,ez-.42)); T=lambda pts,h_:L.top([q[0] for q in pts],[q[1] for q in pts],h_,edge)
    def st(P,r,i,loose=(0.,.25),U=9,n=5): g=coil(P,r,U,n); m=(len(g[0])-2)//U; l=np.r_[np.repeat(ls(loose[0],loose[1],m),U),loose[0],loose[1]]; h.add(g,pick(i),.8,loose=l)
    if k!="bald" and k not in("cap","turban","wrap"): h.add(L.shell(edge,.035),pick(0),.8)
    if k=="crop":
        for i,(px,py) in enumerate([(math.sin(a)*r,-math.cos(a)*r) for r,n,o in((.93,15,0),(.68,12,.2),(.42,8,.1),(.14,4,.3)) for a in ls(0,TAU,n+1)[:-1]+o]): a=math.atan2(px,-py); d=A_(math.sin(a)*.16+.05,-math.cos(a)*.16); st(T([(px-d[0]*.6,py-d[1]*.6),(px,py),(px+d[0]*.6,py+d[1]*.6)],[.035,.062,.035]),[.050,.060,.034],i,(0,.12),8,3)
    elif k=="side":
        for i,y in enumerate(ls(-.86,.86,8)): u=1-.35*abs(y); st(T([(-.42,y*.92),(-.10,y*.95-.10),(.35,y*.98-.08),(.72*u+.05,y*1.0),(1.0*math.cos(y*.9),y*.98+.10)],[.05,.10+.05*(i<2),.10+.03*(i<2),.075,.03]),[.060,.095,.100,.085,.045],i)
        for i,y in enumerate(ls(-.66,.72,5)): st(T([(-.44,y),(-.70,y+.05),(-1.0*math.cos(y*.9),y+.12)],[.05,.07,.03]),[.055,.078,.042],i+9)
    elif k=="slick":
        for i,x in enumerate(ls(-.78,.78,7)): b=1-x*x*.8; st(T([(x*.92,-.98*math.sqrt(max(.1,1-x*x*.9))),(x*.98,-.74*b),(x,-.25),(x*.9,.40),(x*.75,.98*math.sqrt(max(.1,1-x*x*.6)))],[.03,.17*b+.05,.13*b+.03,.07,.02]),[.055,.105,.105,.090,.050],i)
        for q in(-1,1): st(T([(q*.80,-.60),(q*.98,-.12),(q*.95,.45)],[.04,.055,.03]),[.045,.070,.045],20+q)
    elif k=="spark":
        for i,(px,py,l,b) in enumerate(((0,-.80,.30,.1),(-.44,-.72,.30,-.2),(.46,-.70,.32,.25),(-.80,-.25,.30,-.3),(.82,-.22,.30,.3),(-.30,-.25,.38,-.1),(.28,-.22,.40,.15),(0,.25,.36,0),(-.62,.35,.32,-.3),(.62,.38,.32,.3),(-.25,.75,.28,-.2),(.28,.78,.28,.2))): B_=T([(px,py)],[.0])[0]; O=unit(T([(px,py)],[.1])[0]-B_); e=B_+O*l+A_(b*.10,0,.10); g=rod([B_-O*.02,B_+O*l*.45+(0,0,.02),e],[.125,.085,.016],10,1.,5,3); m=(len(g[0])-2)//10; h.add(g,pick(i),.8,loose=np.r_[np.repeat(ls(0,.6,m),10),0,.6])
    elif k=="curly":
        for i,(r,n,o) in enumerate(((.97,13,0),(.70,11,.25),(.42,7,.1),(.12,3,0))):
            for j in range(n): a=(j+o)*TAU/n; P=T([(math.sin(a)*r,-math.cos(a)*r)],[.045])[0]; O=unit(T([(math.sin(a)*r,-math.cos(a)*r)],[.10])[0]-P); M=base(P,O); M=M@turn(0,90*rnd(i,j),0); s=.112+.022*rnd(j,i); g=snail(s,1.6,s*.36,.55); h.add(g,pick(i*20+j),.6,M,P,loose=.18)
    elif k=="bald":
        for q in(-1,1):
            for i,a in enumerate((78,98,118,138,158)): a=math.radians(a)*q; st(L.S(np.array([a,a+.10*q]),np.array([ez+.02-.05*i*.6,ez-.12-.05*i*.6]),.022),[.052,.044],i,(0,.1),8,3)
        st(T([(0,-.12),(.10,-.30),(.02,-.44),(-.12,-.36),(-.06,-.22)],[.0,.10,.13,.11,.09]),[.022,.026,.024,.020,.012],3,(0,.8),7,6)
    elif k=="cap":
        cc=L_.get("hatColor","#FFB86B"); ed=line((0,ez+.24),(60,ez+.20),(100,ez+.10),(180,ez-.05)); h.add(L.shell(ed,.075),cc,.9); tr=L_.get("top2",S["pal"][0]); tr=tr if abs(lum(tr)-lum(cc))>.08 else S["pal"][0]; a=np.arange(40)*TAU/40; h.add(hoop(L.S(a,ed(a)+.02,.085),.030,8),tr,.6)
        for a in(0,60,120): t=ls(1,-1,13); h.add(coil([L.top(math.sin(math.radians(a))*x,-math.cos(math.radians(a))*x,.082,ed) for x in t],.016,6,1),mixc(cc,(0,0,0),.18),.3)
        h.add(ball((.062,.062,.045)),tr,.4,at=(L.S(0.,H-.001,0)+(0,0,.075))); O=ccw(soft([(-.40,0),(.40,0),(.36,.27),(.16,.40),(-.16,.40),(-.36,.27)],.10,4)); y=L.S(0.,ez+.24,0)[1]; h.add(pillow(O,.060,.026),cc,.9,turn(98,0,0),(L.prof(np.asarray(ez+.24))[2],y+.10,ez+.27)); [st(L.S(np.array([a,a+.06*q]),np.array([ez+.10,ez-.12]),.03),[.05,.035],i,(0,.2),8,3) for q in(-1,1) for i,a in enumerate((q*1.35,q*1.65,q*1.95,q*2.3))]
    elif k=="turban":
        cc=L_.get("hatColor","#FFB86B"); ed=line((0,ez+.22),(70,ez+.14),(110,ez+.02),(180,ez-.10)); h.add(L.shell(ed,.07),mixc(cc,(0,0,0),.10),.7); N_=5
        for i in range(N_): a=ls(0,TAU,37); s=1 if i%2 else -1; z=ez+.285+.105*i+.050*np.cos(a)*(1)+s*.062*np.sin(a); z=np.minimum(z,H-.02-.03*(N_-i)); g=.075+.030*math.sin(PI*(i+.6)/N_); P=L.S(a+s*.3,z,g); C=P.mean(0); Nn=unit(P-C); h.add(strip(P,Nn,.100,.052),mixc(cc,(1,1,1),.10*(i%2)),.8,loose=.05)
        h.add(ball((.24,.22,.13)),mixc(cc,(1,1,1),.06),.8,at=L.S(0.,H-.001,0)+(0,.03,.02)); j=L.on(0,ez+.40,.155); h.add(ball((.062,.036,.074)),S["pal"][0] if abs(lum(S["pal"][0])-lum(cc))>.05 else RED,.3,at=j); [h.add(rod([j+(0,.02,.05),j+(x*.6,.02,.17),j+(x,.03,.27)],[.026,.036,.012],8),MILK,.3,loose=.5) for x in(-.07,0,.07)]
        L_.get("beard","none") in("none","moustache") and [st(L.S(np.array([q*1.45,q*1.5]),np.array([ez+.10,ez-.10]),.03),[.05,.03],2,(0,.2),8,3) for q in(-1,1)]
    elif k in("bun","plait","long"):
        n=6 if k!="long" else 7
        for q in(-1,1):
            for i,y in enumerate(ls(-.90,.80,n)):
                if k=="bun": st(T([(q*.03,y),(q*.40,y*.86+.06),(q*.74,y*.62+.20),(q*.55,.55+.10*y),(q*.12,.42)],[.045,.070,.065,.07,.09]) if y<.35 else T([(q*.98,-.05+(y-.35)*.9),(q*.75,.40),(q*.20,.44)],[.03,.06,.09]),[.050,.085,.082,.070,.050] if y<.35 else [.045,.080,.050],i)
                else: e=(.97*math.cos(y*.55),y*.62+.34); st(T([(q*.03,y),(q*.42,y*.92+.04),(q*.78,y*.80+.14),(q*e[0],e[1])],[.045,.078,.062,.030]),[.050,.090,.085,.050],i)
        if k=="bun": B_=L.S(0.,H-.001,0)+(0,.10,.10); h.add(ball((.17,.17,.15)),pick(3),.7,at=B_,loose=.35); t=ls(0,1,34); a=t*TAU*2.6; ph=t*PI*.52+.05; r=.185; h.add(coil(np.stack([r*np.cos(a)*np.sin(ph),r*np.sin(a)*np.sin(ph),r*np.cos(ph)*.92],1)+B_,.048,8,1),pick(5),.6,loose=.35); A=np.arange(20)*TAU/20; h.add(hoop(B_+np.stack([.165*np.cos(A),.165*np.sin(A),A*0-.075],1),.034),S["pal"][1] if abs(lum(S["pal"][1])-lum(hc))>.1 else S["pal"][0],.4,loose=.3)
        if k=="plait":
            C=spline([(.36,.24,ez-.18),(.50,.10,ez-.40),(.485,-.20,-.06),(.44,-.47,-.24),(.40,-.56,-.48),(.38,-.57,-.76)],9); m=len(C); T_=unit(np.gradient(C,axis=0)); B_=unit(np.cross(T_,np.broadcast_to(A_(.35,-1,.1),C.shape))); N_=np.cross(B_,T_); s=ls(0,1,m); th=s*TAU*2.6; l=np.interp(s,(0,.25,1),(0,.1,1.)); fa=np.interp(s,(0,.1,.85,1),(.6,1,.9,.45))
            for i in range(3): g=coil(C+B_*(np.sin(th+i*TAU/3)*.066*fa)[:,None]+N_*(np.sin(2*(th+i*TAU/3))*.036*fa)[:,None],.056*fa,9,1); q=(len(g[0])-2)//9; h.add(g,pick(i*3),.6,loose=np.r_[np.repeat(np.interp(ls(0,1,q),s,l),9),0,1.])
            e=C[-1]; tie=S["pal"][1] if abs(lum(S["pal"][1])-lum(hc))>.1 else S["pal"][0]; h.add(ball((.066,.066,.044)),tie,.4,at=e,loose=1.); [h.add(rod([e+(0,0,-.03),e+(x*.6,-.01,-.10),e+(x,-.01,-.17)],[.03,.034,.010],7),pick(4),.5,loose=1.05) for x in(-.045,0,.045)]
        if k=="long":
            for i,a in enumerate(np.r_[ls(74,286,13)]):
                q=1 if a<180 else -1; r=math.radians(a); y=.02*math.sin(i*2.); f=1.0 if 80<a<280 else .92; P=[L.S(r,ez+.20,.050),L.S(r,ez-.12,.070),L.S(r,ez-.42,.085)+(q*.02,0,0),L.S(r,.10,0)*(1.02,1,0)+(q*.07+math.sin(r)*.10,-math.cos(r)*.10-.02*(a<100 or a>260),.02),L.S(r,.10,0)*(1.0,1,0)+(q*.13+math.sin(r)*.12,-math.cos(r)*.10+y,-.24),L.S(r,.10,0)*(1.,1,0)+(q*.06+math.sin(r)*.12,-math.cos(r)*.12,-.40)]; st(P,[.06,.082,.088,.085,.070,.030],i,(0,1.),9,5)
    elif k=="wrap":
        cc=L_.get("hatColor","#5B7FE8"); ed=line((0,ez+.25),(42,ez+.21),(56,ez-.05),(66,.10),(80,.02),(180,.0)); h.add(L.shell(ed,.075),cc,.9); a=np.arange(44)*TAU/44
        for i,(g,r) in enumerate(((.050,.052),(.095,.046))): x,z=(c.ex+.205+.055*i)*c.wide*np.sin(a),ez-.115+(.395+.050*i)*np.cos(a); z=np.maximum(z,.045); h.add(hoop(L.on(np.clip(x,-.42*c.wide,.42*c.wide),z,g),r,9),mixc(cc,(1,1,1),.10-.06*i),.7)
    return
def beard(c,h,L_):
    """Rolled strands along the jaw. The mouth stays free."""
    L=c.L; col=L_.get("hairColor","#241C1A"); top=c.mz-.085
    for i,a in enumerate(ls(-86,86,15)):
        u=abs(a)/86; r=math.radians(a); z=top+(c.ez-.13-top)*u**2.2; l=.30*(1-.45*u)+.05*(i%2); P=[L.S(r,z,.022),L.S(r,z*.60+.02,.060),L.S(r,.04,.045)+(math.sin(r)*.02,-.03,-.02),L.S(r,.04,.02)+(math.sin(r)*.01,-.035*math.cos(r),-l*.55)]; h.add(coil(P,[.042,.070,.074,.022],9,4),mixc(col,(0,0,0),.08*(i%2)) if lum(col)>.2 else mixc(col,(1,.9,.8),.03*(i%2)),.7,loose=.12)
# ---------- a figure ----------
HEADS=dict( # height, half width, half depth, shift
 egg=([(0,.34,.33),(.28,.45,.42),(.62,.50,.46),(.92,.45,.43),(1.18,.36,.35)],.62), pear=([(0,.45,.42),(.24,.545,.48),(.52,.49,.45),(.84,.385,.38),(1.22,.29,.30)],.68), turnip=([(0,.30,.31),(.24,.45,.42),(.54,.585,.50),(.80,.56,.48),(1.08,.40,.38)],.55),
 bean=([(0,.36,.36,.045),(.32,.43,.41,-.02),(.68,.425,.41,-.045),(1.02,.40,.38,.02),(1.32,.31,.31,.09)],.70), potato=([(0,.43,.39,-.03),(.28,.545,.47,.02),(.58,.495,.45,-.02),(.86,.515,.45,.02),(1.14,.41,.37,.03)],.60))
BODYS=dict(pear=[(0,.58,.48),(.22,.62,.52),(.52,.52,.44),(.84,.39,.34),(1.12,.29,.27)],cone=[(0,.60,.47),(.20,.58,.46),(.55,.46,.38),(.85,.37,.31),(1.12,.28,.26)],egg=[(0,.50,.42),(.30,.60,.51),(.62,.56,.47),(.90,.42,.36),(1.12,.30,.27)],bell=[(0,.60,.50),(.18,.55,.46),(.52,.415,.37),(.85,.36,.30),(1.12,.27,.25)])
NOSES=("long","round","hooked","wide","button")
def make(name,look,at,turn_,scale):
    c=Ch(name,at,turn_,scale); L=dict(look); A,B,D=S["pal"]; c.look=L; c.size=scale; c.hold=1; c.now={}; c.pick=sum(map(ord,str(L.get("body") or "")+str(L.get("hair"))+str(L.get("wear"))+str(L.get("skin")))); c.woman=bool(L.get("woman",0)); c.phase=rnd(c.pick,7)*3; c.thing=bool(L.get("body")); c.skin=lin(L.get("skin","#B87444")); c.iris="#1B1110"
    dk=lum(c.skin)<.05; c.lid=mixc(c.skin,"#7A2A1E",.20) if not dk else mixc(c.skin,(1,1,1),.12); c.lid2=mixc(c.skin,"#7A2A1E",.10); c.blush=mixc(c.skin,"#F2415A",.75); c.lipcol=("#B8323F" if lum(c.skin)<.35 else "#CB4450") if c.woman else mixc(c.skin,"#4A0F14",.58); c.tash=False; c.wide=1.; c.bw=.092; c.bf=.040; c.er=.110; c.lr=.020; c.mw=1.
    if c.thing: return thing(c,name,L)
    w,t,sq=(L.get("head") or [1,1,0])[:3]; kind="turnip" if w>1.06 else "potato" if w>1.02 else "pear" if t>1.06 or sq>.4 else "bean" if t>1.02 else ("egg","pear","turnip","potato")[c.pick%4]; rows,c.ez=HEADS[kind]; k=1+(t-1)*.7; W=1+(w-1)*.6; W*=.95 if c.woman else 1.; rows=[(r[0]*k,r[1]*W,r[2],*r[3:]) for r in rows]; c.ez*=k; c.wide=W; H=rows[-1][0]
    c.ex=.198*(.6+.4*W)*(.92 if kind in("bean",) else 1.); c.er=(.116 if c.woman else .108); c.mz=c.ez-.335; bd=L.get("beard","none") or "none"; c.tash=bd in("moustache","both"); hc=L.get("hairColor","#241C1A"); c.beardcol=hc; c.browcol=L.get("brow",hc); c.bf=.026 if c.woman else .044; c.bw=.085 if c.woman else .098; c.lr=.027 if c.woman else .021
    c.L=Lump(rows,.94,.22,.34,.016,rnd(c.pick,3)*6,[(q*c.ex,c.ez,.135,.052,.150) for q in(-1,1)]+[(q*(c.ex+.12),c.ez-.20,.13,-.030) for q in(-1,1)]+[(0,c.ez+.20,.30,-.022,.07)]); h=Part(); h.add(c.L.skin(),c.skin,1.,red=1.)
    ns=NOSES[c.pick%5] if not c.woman else ("round","button","long","round","button")[c.pick%5]; O=lambda x,z:c.L.on(x,c.ez+z,0.); nc=mixc(c.skin,"#C8402A",.17); s=.80 if c.woman else 1.
    g=dict(long=[rod([O(0,.05)+(0,.03,0),O(0,-.05)+(0,-.07*s,0),O(0,-.13)+(.012,-.19*s,0),O(0,-.17)+(.016,-.225*s,-.01)],[.044,.062*s,.082*s,.070*s],14,1.,5,4)],hooked=[rod([O(0,.09)+(0,.03,0),O(0,.0)+(0,-.12*s,0),O(0,-.10)+(0,-.185*s,0),O(0,-.17)+(0,-.125*s,0)],[.042,.068*s,.074*s,.050*s],14,1.,5,4)],round=[(lambda b:(b[0]+O(0,-.10)+(0,-.075*s,0),b[1],b[2]))(ball((.112*s,.108*s,.104*s),20,14))],button=[(lambda b:(b[0]+O(0,-.09)+(0,-.035,0),b[1],b[2]))(ball((.080*s,.075*s,.072*s),18,12))],wide=[(lambda b:(b[0]+O(0,-.115)+(0,-.070*s,0),b[1],b[2]))(ball((.105*s,.095*s,.085*s),20,14))]+[(lambda b:(b[0]+O(q*.092*s,-.135)+(0,-.035*s,0),b[1],b[2]))(ball((.055*s,.060*s,.050*s),14,9)) for q in(-1,1)])[ns]
    for v in g: h.add(v,nc,.55,red=1.)
    if L.get("hair") not in("wrap",):
        for q in(-1,1): P=c.L.S(q*PI/2*1.02,c.ez-.06,.02); M=turn(0,q*10,q*-62); h.add(ball((.098,.048,.125),16,10),c.skin,.6,M,P+(q*.025,.0,0),red=1.); h.add(hoop(np.stack([.066*np.cos(a:=np.arange(16)*TAU/16),a*0-.036,.088*np.sin(a)],1),.022,7,N=(0,-1.,0)),mixc(c.skin,"#C8402A",.16),.3,M,P+(q*.025,0,0),red=1.)
    if bd in("beard","both"): beard(c,h,L)
    hairs(c,h,L.get("hair","side"),hc,L); extras_head(c,h,L); c.zb=.34; c.H=1.12
    body=("cone" if L.get("wear") in("coat","kurta","jacket") else "pear" if c.pick%2 else "egg") if not c.woman else "bell"; rows=[(z,a*(.93 if c.woman else 1)*(1.04 if kind in("turnip","potato") else .97),b_) for z,a,b_ in BODYS[body]]; c.B=Lump(rows,.96,.16,.10,.012,rnd(c.pick,5)*6); b=Part(); wear(c,b,L)
    c.neck=c.H-.055; c.eyez=c.zb+c.neck+c.ez; c.sh=(float(np.interp(.90,[r[0] for r in rows],[r[1] for r in rows]))-.035,.0,.90); c.hm=Soft(name+"head",c.head,h); c.bm=Soft(name+"body",c.root,b); c.arms=Soft(name+"arms",c.root); c.hands_=Soft(name+"prop",c.root); c.feet(name) if hasattr(c,"feet") else shoes(c,name,L); return c
def shoes(c,name,L):
    A,B,D=S["pal"]; col=L.get("shoe") or (("#5A3A2C","#3B2A34","#7A4A36")[c.pick%3] if not c.woman else (B if abs(lum(B)-lum(lin(L.get("low","#FFF3E2"))))>.08 else A)); c.shoe=[]
    for q in(-1,1): p=Part(.004); g=ball((.150,.215,.125),18,12); P=g[0].copy(); P[:,2]=np.where(P[:,2]<0,P[:,2]*.42,P[:,2]); P[:,1]-=.055; p.add((P,g[1],g[2]),col,.8,at=(0,0,.075)); O=np.stack([.160*np.cos(a:=np.arange(24)*TAU/24),.225*np.sin(a)-.055],1); p.add(move(pillow(O,.055,.022),turn(-90,0,0),(0,0,.050)),mixc(col,MILK,.55),.5); p.add(ball((.040,.034,.024),10,7),mixc(col,MILK,.75),.3,at=(0,-.155,.178)); c.shoe.append(p.obj(name+"shoe",c.root))
def wear(c,b,L):
    """Clothes: slabs laid over the lump, with pellets for buttons and dots pressed in."""
    B_=c.B; k=L.get("wear","tee"); A,B,D=S["pal"]; top,t2,low=(L.get(x,y) for x,y in(("top",A),("top2",MILK),("low","#33415F"))); full=k in("kurta","coat","drape"); b.add(B_.skin(56,34),low if not full and k!="drape" else top if k!="drape" else t2,.9); c.sleeve=(1.,top); c.cuffc=mixc(top,MILK,.35); c.low=low; dot=lambda x,z,r,col,up=.05:b.add(ball((r,r*.45,r),10,6),col,.3,at=B_.on(x,z,up)); ring=lambda z,r,col,up=.03,f=0.:b.add(hoop(B_.S(a:=np.arange(44)*TAU/44,z+f*np.cos(a),up),r,8),col,.6)
    band=lambda z0,z1,h,col:b.add(B_.patch(lambda s,t:(s*TAU,z0+(z1-z0)*t+.012*np.sin(s*TAU*3)),h,44,6,True),col,.9); pan=lambda a0,a1,z0,z1,h,col,n=12,bot=0.,tp=0.:b.add(B_.patch(lambda s,t:(np.radians(a0+(a1-a0)*s),(z0+bot*np.sin(s*PI))+((z1+tp*(s-.5)*2)-(z0+bot*np.sin(s*PI)))*t),h,n,9),col,.9); vis=lambda col,bg:col if abs(lum(col)-lum(bg))>.07 else MILK if lum(bg)<.5 else A
    if not full: band(.20 if k!="hoodie" else .17,1.07,.040,top)
    if k in("tee","apron"): c.sleeve=(.46,top); ring(1.03,.034,mixc(top,(0,0,0),.12) if lum(top)>.1 else mixc(top,MILK,.3))
    if k=="tee": e=vis(B,top); (lambda O:b.add(B_.lay(pillow(O,.035,.014,0,False),.036),e,.6))(heart(.27,0,.60) if c.pick%2 else star(5,.15,.075,.03,0,.60))
    if k in("shirt","kurta"):
        for q in(-1,1): b.add(B_.lay(pillow(soft([(q*.01,.98),(q*.17,1.045),(q*.20,.93),(q*.10,.84)],.02,3),.035,.014,0,False),.045),mixc(top,MILK,.30),.6)
    if k=="shirt": pan(-6,6,.22,.90,.055,mixc(top,MILK,.14),6); [dot(0,z,.026,MILK,.062) for z in(.32,.48,.64,.80)]; pan(18,40,.56,.76,.060,mixc(top,MILK,.14),8,-.03); c.cuffc=mixc(top,MILK,.3)
    if k=="hoodie":
        a=np.arange(40)*TAU/40; b.add(hoop(B_.S(a,1.0-.05*np.cos(a),.055),.088,10),top,.9); b.add(hoop(B_.S(a,1.06-.02*np.cos(a),.02),.052,8),mixc(top,(0,0,0),.25),.6); pan(-30,30,.26,.50,.075,mixc(top,MILK,.12),12,0.); band(.13,.22,.055,mixc(top,(0,0,0),.12)); cc=vis(t2,top)
        for q in(-1,1): b.add(coil(B_.on(q*A_(.085,.095,.085),A_(.93,.82,.70),.062),.018,7),cc,.3); dot(q*.085,.685,.030,cc,.066)
        dot(0,.62,.0001,cc)
    if k=="apron":
        pan(-62,62,.09,.62,.078,t2,16,-.03); pan(-27,27,.58,.88,.080,t2,10); pk=A if abs(lum(A)-lum(t2))>.04 else B; pan(-20,20,.34,.52,.105,pk,8,-.03); [dot(x,.505,.018,MILK,.110) for x in(-.13,0,.13)]
        for q in(-1,1): b.add(strip(B_.on(q*A_(.17,.20,.21),A_(.86,.95,1.03),.075),np.broadcast_to(A_(0,-1.,.2),(3,3)),.032,.016),mixc(t2,MILK,.25),.4); dot(q*.17,.855,.030,B,.092)
        t=np.radians(np.r_[62:299:20j]); b.add(strip(B_.S(t,.60,.060),B_.N(t,np.full(20,.60)),.034,.018),mixc(t2,MILK,.25),.4)
    if k in("jacket","coat"):
        z0=.18 if k=="jacket" else .05; inn=MILK if k=="jacket" else t2; pan(-26,26,.40,1.04,.045,inn,10)
        for q in(-1,1): b.add(B_.patch(lambda s,t:(q*np.radians(np.maximum(4+22*np.clip((t-.42)/.5,0,1),2)*(1-s)+s*176),z0+(1.05-z0)*t),.072,22,10)if q>0 else (lambda g:(g[0],g[1][:,::-1],g[2]))(B_.patch(lambda s,t:(q*np.radians(np.maximum(4+22*np.clip((t-.42)/.5,0,1),2)*(1-s)+s*176),z0+(1.05-z0)*t),.072,22,10)),top,.9); b.add(B_.lay(pillow(soft([(q*.035,.56),(q*.105,.80),(q*.10,1.0),(q*.20,1.0),(q*.235,.84),(q*.175,.80)],.018,3),.030,.012,0,False),.076),mixc(top,MILK,.16),.6)
        if k=="jacket": tc=t2; b.add(B_.lay(pillow(soft([(-.035,.90),(.035,.90),(.052,.60),(0,.53),(-.052,.60)],.015,3),.030,.012,0,False),.048),tc,.6); b.add(ball((.048,.034,.040),10,7),tc,.5,at=B_.on(0,.925,.062)); [dot(.02,z,.032,B,.080) for z in(.30,.44)]
        else: [dot(.035,z,.036,B,.082) for z in(.16,.32,.48)]; [pan(*((22,46) if q>0 else (-46,-22)),.24,.36,.095,mixc(top,MILK,.12),6) for q in(-1,1)]
        c.cuffc=MILK if k=="jacket" else mixc(top,MILK,.25)
    if k=="kurta":
        band(.03,.15,.050,t2); [dot(.0,0,.0001,t2)]; at=np.radians(np.arange(-170,180,20)); [b.add(ball((.026,.014,.026),8,5),vis(A,t2),.2,base(P,N),P) for P,N in zip(B_.S(at,.09,.050),B_.N(at,np.full(len(at),.09)))]; pan(-6.5,6.5,.52,.93,.045,t2,6); [dot(0,z,.022,vis(A,t2),.052) for z in(.60,.71,.82)]
        for i,z in enumerate((.24,.38,.52,.66)): [b.add(ball((.020,.011,.020),8,5),mixc(top,t2,.75),.2,base(P,N),P) for P,N in zip(B_.S(np.radians(np.arange(-160,181,26)+13*(i%2)),z,.004),B_.N(np.radians(np.arange(-160,181,26)+13*(i%2)),np.full(14,z))) if abs(P[0])>.07 or P[1]>0]
        c.cuffc=t2
    if k=="drape":
        band(.62,1.07,.036,top); c.sleeve=(.42,top); c.cuffc=t2; bd=vis(A,t2)
        [b.add(coil(B_.on(np.full(4,x)*A_(.6,.8,1,1.06),A_(.62,.42,.22,.05),.030),[.030,.038,.042,.034],8),mixc(t2,(0,0,0),.05*(i%2)),.6) for i,x in enumerate(ls(-.16,.16,5))]; band(.02,.10,.040,bd)
        b.add(B_.patch(lambda s,t:(np.radians(-150+250*s),.44+.60*np.clip(1.25-1.4*s,0,1)+(t-.5)*(.30-.10*s)),.070,30,8),t2,.9); s=ls(.02,.98,26); b.add(coil(B_.S(np.radians(-150+250*s),.44+.60*np.clip(1.25-1.4*s,0,1)-.5*(.30-.10*s)+.02,.078),.020,7,1),bd,.3)
    e=L.get("extra") or []; g_=S["pal"][1]
    if "scarf" in e:
        sc=vis(t2,top); a=np.arange(40)*TAU/40; b.add(hoop(B_.S(a,1.0-.07*np.cos(a),.075),.078,10,flat=.6),sc,.8); b.add(strip(P:=B_.on(A_(-.15,-.19,-.20,-.19),A_(.92,.76,.58,.42),A_(.10,.085,.07,.06)),np.broadcast_to(A_(0,-1.,.1),P.shape),.080,.026),sc,.8); [b.add(rod([P[-1]+(x,0,-.02),P[-1]+(x*1.1,0,-.09)],.018,6),mixc(sc,(0,0,0),.12),.3) for x in(-.05,0,.05)]; [b.add(ball((.020,.012,.020),8,5),vis(A,sc),.2,at=p_+(x,-.028,0)) for p_ in P[1:] for x in(-.035,.035)]
    if "lanyard" in e:
        for q in(-1,1): b.add(coil(B_.on(q*A_(.20,.14,.06,.02),A_(1.02,.82,.62,.52),.094),.016,6),g_,.2)
        b.add(B_.lay(pillow(rect(.080,.100,.022,0,.42),.034,.012,0,False),.082),MILK,.4); dot(0,.445,.034,A,.118); b.add(B_.lay(pillow(rect(.050,.012,.010,0,.37),.012,.004,0,False),.114),D,.2)
def extras_head(c,h,L):
    e=L.get("extra") or []; A,B,D=S["pal"]; gl=L.get("glasses","none") or "none"; X=c.L
    if gl!="none":
        col=SOIL if lum(c.skin)>.10 else B; a=np.arange(26)*TAU/26; r=.158 if gl=="round" else .150; y=min(float(X.on(c.ex,c.ez+z,0)[1]) for z in(-.12,0,.12))-.058
        if gl!="round": a=a+PI/4
        g=lambda v:np.sign(v)*abs(v)**(1. if gl=="round" else .42)
        for q in(-1,1): x=q*(c.ex+.004); P=np.stack([x+r*1.04*g(np.cos(a)),y+.35*(abs(x+r*g(np.cos(a)))-c.ex).clip(0),c.ez-.004+r*(.98 if gl=="round" else .88)*g(np.sin(a))],1); h.add(hoop(P,.024,8,N=(0,-1.,0)),col,.35); h.add(coil([(q*(c.ex+r),y+.06,c.ez+.03),X.S(q*1.25,c.ez+.04,.045),X.S(q*1.62,c.ez+.02,.04)],.021,7),col,.3)
        h.add(coil([(-(c.ex-r)-.0,y,c.ez+.03),(0,y-.03,c.ez+.055),((c.ex-r),y,c.ez+.03)],.022,7),col,.3)
    if "pencil" in e: P=X.S(1.42,c.ez+.13,.085); d=unit(A_(-.10,-1.,.22)); h.add(rod([P-d*.17,P+d*.17],.032,6,1.),AMBER,.2); h.add(rod([P+d*.17,P+d*.235],[.030,.006],6),"#F3D9B5",.1); h.add(rod([P-d*.20,P-d*.17],.034,6),"#F08A8A",.1)
    if "bindi" in e: h.add(ball((.026,.014,.030),10,7),"#C8203A",.1,at=X.on(0,c.ez+.16,.008))
    if "earrings" in e:
        for q in(-1,1): P=X.S(q*PI/2,c.ez-.21,.055)+(q*.035,-.02,0); h.add(ball((.034,.03,.034),10,7),B,.2,at=P,loose=.2); h.add(hoop(np.stack([.044*np.cos(a:=np.arange(14)*TAU/14),a*0,.052*np.sin(a)-.075],1),.017,6),B,.1,at=P,loose=.5)
    if "headphones" in e:
        t=np.radians(ls(-88,88,17)); w=float(X.prof(np.asarray(c.ez))[0])+.075; H=X.z1+.07; col=S["pal"][1]; h.add(coil(np.stack([w*np.sin(t),0*t+.02,c.ez+(H-c.ez)*np.cos(t)**.8],1),.040,9,1),col,.5)
        for q in(-1,1): h.add(ball((.070,.125,.140),16,10),A if abs(lum(A)-lum(col))>.05 else D,.6,at=(q*(w-.01),.0,c.ez-.04)); h.add(ball((.050,.085,.095),14,8),col,.5,at=(q*(w+.040),.0,c.ez-.04))
# ---------- things that live ----------
def thing(c,name,L):
    """A thing of the trade modelled in clay, with the same beads, lids and arms."""
    k=L["body"]; A,B,D=S["pal"]; sk=c.skin; T=lin(L.get("top2",D)); dk=lum(sk)<.05; c.browcol=L.get("brow") or (MILK if dk else SOIL); c.bf=.036; c.lipcol=lin(L["lip"]) if dk and L.get("lip") else mixc(sk,"#4A0F14",.62) if not dk else lin(MILK); lite=mixc(sk,"#FFFFFF",.35); deep=mixc(sk,"#3A0A12",.22); pop=B if abs(lum(B)-lum(sk))>.07 else A if abs(lum(A)-lum(sk))>.07 else lin(MILK); c.beardcol=SOIL
    rows,c.ez,c.ex,e,cb,ct=dict(
     drop=([(0,.40,.38),(.20,.58,.50),(.46,.62,.53),(.74,.50,.44),(1.02,.30,.27,.02),(1.28,.15,.14,.06),(1.46,.07,.07,.13)],.62,.205,1.,.30,.05), keycap=([(0,.66,.52),(.30,.64,.51),(.70,.55,.45),(1.02,.50,.41)],.66,.205,.50,.10,.10),
     pot=([(0,.40,.38),(.24,.58,.52),(.50,.65,.56),(.78,.56,.50),(.98,.46,.42),(1.08,.47,.43)],.64,.205,1.,.10,.04), bottle=([(0,.44,.38),(.40,.47,.40),(.88,.46,.39),(1.08,.34,.30),(1.20,.20,.19),(1.34,.18,.17)],.70,.195,.92,.12,.04),
     bar=([(0,.62,.34),(.32,.70,.37),(.64,.70,.37),(.94,.62,.34)],.58,.205,.74,.22,.24), box=([(0,.56,.46),(.5,.59,.48),(1.0,.60,.48)],.62,.205,.36,.05,.04), bulb=([(0,.22,.21),(.18,.26,.25),(.36,.44,.40),(.64,.61,.53),(.92,.61,.53),(1.16,.48,.43),(1.32,.32,.30)],.80,.205,1.,.05,.30),
     leaf=([(0,.12,.12),(.20,.42,.27),(.52,.62,.33),(.82,.55,.31),(1.12,.33,.23,.02),(1.42,.08,.08,.08)],.62,.200,1.,.10,.06), cup=([(0,.42,.38),(.5,.53,.47),(1.0,.60,.53)],.62,.205,.96,.10,.04))[k if k in("drop","keycap","pot","bottle","bar","box","bulb","leaf","cup") else "box"]
    c.mz=c.ez-.27; X=c.L=Lump(rows,e,cb,ct,.014,rnd(c.pick,3)*6,[(q*c.ex,c.ez,.130,.046,.145) for q in(-1,1)]+[(q*(c.ex+.12),c.ez-.19,.12,-.024) for q in(-1,1)]); h=Part(); h.add(X.skin(64,46),sk,1.,red=.8); H=X.z1; a=np.arange(40)*TAU/40; ring=lambda z,r,col,up=.02,l=0.:h.add(hoop(X.S(a,z,up),r,9),col,.5,loose=l); lay=lambda O,col,d=.030,up=.0:h.add(X.lay(pillow(O,d,d*.4,0,False),up),col,.5); band=lambda z0,z1,g,col:h.add(X.patch(lambda s,t:(s*TAU,z0+(z1-z0)*t+.010*np.sin(s*TAU*3)),g,44,5,True),col,.8)
    if k=="drop": h.add(coil([(.12,0,1.42),(.18,-.01,1.54),(.27,-.02,1.56),(.29,-.02,1.48),(.24,-.03,1.46)],[.062,.050,.040,.032,.020],9),sk,.6,loose=.8); h.add(coil(X.on(A_(-.40,-.36,-.27),A_(.78,.92,1.02),.008),[.020,.030,.018],8),lite,.2)
    elif k=="keycap": h.add(move(pillow(rect(.72,.58,.12),.10,.04),turn(-90,0,0),(0,0,.09)),T,.8); h.add(move(pillow(rect(.36,.28,.09),.05,.02),turn(-90,0,0),(0,0,1.055)),lite,.7); h.add(move(pillow(bolt(.40,0,0,0,.05),.05,.02),turn(-72,0,0),(0,-.06,1.09)),pop,.4)
    elif k=="pot":
        ring(1.05,.078,mixc(pop,sk,.15),.03); h.add(X.shell(lambda t:t*0+1.0,.02),"#5A3626",1.); at=np.radians(np.arange(0,360,24)); [h.add(ball((.030,.014,.036),8,5),MILK,.2,base(P,N),P) for P,N in zip(X.S(at,.17,.004),X.N(at,np.full(len(at),.17)))]
        for q,l,y in((-52,.36,0),(50,.38,0),(-24,.50,.08),(26,.46,.06),(0,.58,.02)): r=math.radians(q); O=leaf(l,.115); h.add(move(pillow(O,.060,.024),turn(-10,q,q*.3),(math.sin(r)*.06,y,1.02)),GREEN if y else "#58B889",.7,loose=np.clip((move((move(pillow(O,.06,.024))[0],NO4,NO3))[0][:,2])/l,0,1)*.8); h.add(move(coil([(0,-.066,.05),(0,-.070,l*.75)],[.012,.007],5),turn(-10,q,q*.3),(math.sin(r)*.06,y,1.02)),"#9AD8B4",0,loose=.5)
    elif k=="bottle": h.add(move(lathe([(.17,0),(.215,.02),(.22,.17),(.19,.21)],24),at=(0,0,1.30)),T,.8); [h.add(rod([(.218*math.sin(u),-.218*math.cos(u),1.34),(.216*math.sin(u),-.216*math.cos(u),1.46)],.015,5),mixc(T,MILK,.18),.1) for u in np.arange(14)*TAU/14]; ring(1.22,.036,pop,.02); band(.06,.16,.030,pop); h.add(coil(X.on(A_(-.37,-.37),A_(.80,.98),.008),[.022,.018],8),lite,.2)
    elif k=="bar":
        ring(.10,.034,pop,.012); O=soft(rect(.40,.055,.05,0,.835),.02,2); lay(O,lite,.03)
        for x,y,z,r in((-.40,.0,.95,.13),(-.16,-.08,1.0,.105),(.08,.02,.99,.12),(.36,-.05,.95,.095),(.52,.05,.86,.075),(-.02,-.14,1.09,.055)): h.add(ball(r,16,10),mixc(SKY,MILK,.55),.3,at=(x,y,z),loose=.15); h.add(ball((r*.26,r*.16,r*.26),8,5),"#FFFFFF",0,at=(x-r*.36,y-r*.80,z+r*.40),loose=.15)
    elif k=="box":
        for q in(-1,1): h.add(move(pillow(rect(.20,.42,.03),.05,.02),turn(-90,q*32,0),(q*.72,0,1.09)),lite,.8,loose=.4)
        h.add(move(pillow(rect(.55,.17,.03),.05,.02),turn(-24,0,0),(0,.52,1.10)),lite,.8,loose=.3); h.add(X.shell(lambda t:t*0+.985,.01),deep,.5); lay(rect(.09,.075,.02,.36,.22),MILK,.024); lay(heart(.11,.36,.22),RED,.016,.024); h.add(X.patch(lambda s,t:(s*TAU,.05+.07*t),.026,48,3,True),pop,.6)
        for x,y,r,q in((-.24,0,.13,A),(.05,.08,.15,B),(.30,-.02,.11,GREEN)): h.add(ball((r,r*.9,r)),q,.6,at=(x,y,1.05),loose=.15)
    elif k=="bulb":
        t=ls(0,TAU*3.2,60); h.add(coil(np.stack([(.262)*np.cos(t),.25*np.sin(t),.02+.24*t/t[-1]],1),.040,8,1),"#B9B2B4",.4); h.add(ball((.13,.12,.07)),SOIL,.4,at=(0,0,-.02)); h.add(coil(X.on(A_(-.42,-.37,-.27),A_(.98,1.10,1.18),.008),[.020,.030,.018],8),MILK,.2)
        for i,u in enumerate(np.radians((-64,-38,-13,13,38,64))): d=A_(math.sin(u),0,math.cos(u)); h.add(rod([d*(.66,1,.62)+(0,0,.86),d*(.82,1,.80)+(0,0,.86)],[.042,.030],8),pop if i%2 else MILK,.3,loose=.5)
    elif k=="leaf":
        v=mixc(sk,MILK,.40); h.add(coil(X.on(A_(0,0,.03),A_(.90,1.15,1.34),.012),[.022,.018,.010],7),v,.2); [h.add(coil(X.on(q*A_(0,x),A_(z,z+.11),.010),[.017,.009],6),v,.1) for z,x in((.96,.20),(1.09,.13),(.08,.20),(.17,.32)) for q in(-1,1)]; h.add(coil(X.on(A_(0,0),A_(.05,.24),.012),[.018,.018],7),v,.2); h.add(coil([(.07,0,1.38),(.11,0,1.52),(.21,-.01,1.58)],[.056,.040,.028],8),sk,.5,loose=.7); h.add(drop_(.09,.2),"#BCE6F2",0,at=X.on(-.34,.93,.03),m=shiny())
    elif k=="cup":
        ring(.975,.048,MILK,.005); h.add(move(lathe([(.545,0),(.545,.02)],30),at=(0,0,.985)),"#9A5A30",.2,m=shiny()); h.add(coil([(.50,.05,.80),(.80,.04,.82),(.86,.04,.54),(.76,.04,.28),(.46,.05,.26)],[.066,.074,.074,.070,.060],10,6),sk,.7,loose=np.zeros(1)[0]); band(.05,.13,.028,pop)
        [h.add(coil([(x,.05,1.10),(x+.08,.05,1.22),(x-.05,.05,1.36),(x+.04,.05,1.50)],[.022,.040,.036,.014],8),MILK,.3,loose=.8) for x in(-.18,.10)]
    c.zb=.34; c.H=.0; c.neck=0.; c.B=None; c.eyez=c.zb+c.ez; z=dict(bulb=.55,leaf=.44,drop=.44).get(k,.42); c.sh=(float(X.prof(np.asarray(z))[0])-.05,.0,z); c.sleeve=(1.,T); c.cuffc=pop; c.low=T; c.hm=Soft(name+"head",c.head,h); c.bm=None; c.arms=Soft(name+"arms",c.root); c.hands_=Soft(name+"prop",c.root); shoes(c,name,L); return c
def leaf(l,w): u=ls(0,1,8); q=np.sin(u*PI)**.8*w; return ccw(soft(np.concatenate([np.stack([q,u*l],1),np.stack([-q,u*l],1)[::-1][1:-1]]),.004,1))
# ---------- things in the hand ----------
def model(k):
    """One thing, about .6 high, made of slabs, coils and pellets."""
    p=Part(.004); A,B,D=S["pal"]; ac=A if abs(lum(A)-lum(MILK))>.2 else D; hi=B if abs(lum(B)-lum(ac))>.06 else YOLK; gold="#E9A93C"; dk=SOIL; ln="#D9C6B8"
    def s(O,d,col,y=0.,b=None,g=.6,R=None,at=None): p.add(move(pillow(ccw(O),d,b or min(d*.42,.03),y+d/2 if d>.045 else y,True),R,at),col,g)
    f=lambda O,col,y,d=.016,g=.2:p.add(pillow(ccw(O),d,d*.42,y,False),col,g); c=lambda P,r,col,g=.2,U=8,n=5:p.add(coil(P,r,U,n),col,g); o=lambda r,at,col,g=.4:p.add(ball(r,14,9),col,g,at=at)
    if k in("phone","ring","chat","lockphone"):
        s(rect(.200,.345,.075),.095,dk,b=.036); y=-.046; f(rect(.165,.290,.045,0,.010),MILK if k!="ring" else ac,y,.012); y=-.058
        if k=="phone": f(rect(.150,.040,.02,0,.235),ac,y); [f(rect(.058,.055,.022,q*.075,z),w,y,.026) for q,z,w in((-1,.115,hi),(1,.115,RED),(-1,-.020,GREEN),(1,-.020,ac))]; f(rect(.130,.034,.03,0,-.155),AMBER,y,.020)
        elif k=="ring": o((.085,.030,.085),(0,y,.13),MILK); f(heart(.10,0,.125),RED,y-.026); [(o((.054,.026,.054),(q*.078,y,-.155),w),c([(q*.078-.022,y-.026,-.150),(q*.078,y-.030,-.168),(q*.078+.022,y-.026,-.150)],.010,MILK,0)) for q,w in((-1,RED),(1,GREEN))]; [c([(q*r*math.cos(a),0,.08+r*1.2*math.sin(a)) for a in(-.5,0,.5)],.022,hi) for q in(-1,1) for r in(.275,.350)]
        elif k=="chat": [f(rect(w,.040,.030,x,z),v,y,.022) for w,x,z,v in((.090,-.045,.200,ln),(.085,.050,.095,GREEN),(.100,-.035,-.010,ln))]; f(soft([(-.03,-.33),(.27,-.33),(.27,-.13),(.07,-.13),(-.03,-.13)],.05,4),hi,-.05,.060); [o((.024,.016,.024),(x,-.112,-.232),dk,0) for x in(.045,.120,.195)]
        else: [f(rect(.100,.012,.010,0,z),ln,y) for z in(.24,-.235)]; lock(p,(0,-.10,.0),.82)
    elif k=="lock": lock(p,(0,0,.02),1.35)
    elif k=="laptop":
        s(rect(.40,.260,.05,0,.13),.070,dk,.10,b=.03); y=.065; f(rect(.355,.215,.03,0,.135),MILK,y,.014); y=.051; f(rect(.33,.040,.018,0,.295),ac,y); [f(rect(.042,h,.012,-.21+.13*i,-.045+h),w,y,.026) for i,(h,w) in enumerate(((.050,ln),(.085,hi),(.070,ln),(.130,ac)))]; p.add(move(pillow(rect(.43,.215,.05),.060,.026,0,True),turn(-80,0,0),(0,-.10,-.150)),"#CFC3C6",.6); [p.add(ball((.028,.022,.012),8,5),dk,.1,at=(-.32+.08*i,-.02-.075*j,-.112-.013*j)) for i in range(9) for j in range(3)]
    elif k in("paper","form","report"):
        O=soft([(-.235,-.325),(.235,-.325),(.235,.225),(.135,.325),(-.235,.325)],.03,3); s(O,.050,MILK,b=.02); f(soft([(.125,.315),(.125,.215),(.225,.215)],.012,2),ln,-.024,.026); y=-.025
        [c([(-.165 if k=="paper" else -.12,y,.085-.085*i),(.165-.06*(i%2),y,.085-.085*i)],.0135,ln if i else ac,0,7) for i in range(4 if k!="report" else 0)]
        if k=="paper": f(rect(.10,.038,.02,-.09,.215),ac,y); o((.062,.026,.062),(.125,y-.005,-.225),RED); f(star(5,.036,.018,.004,.125,-.225),MILK,y-.026,.010,0)
        elif k=="form": f(rect(.10,.038,.02,-.09,.215),hi,y); [(f(rect(.030,.030,.010,-.175,.085-.085*i),dk,y,.014),i<3 and c([(-.200,y-.020,.090-.085*i),(-.180,y-.022,.068-.085*i),(-.135,y-.022,.125-.085*i)],.012,GREEN,0)) for i in range(4)]
        else: f(rect(.18,.040,.02,0,.225),ac,y); [f(rect(.034,h,.012,-.14+.093*i,-.20+h),w,y,.030) for i,(h,w) in enumerate(((.05,ln),(.09,hi),(.125,AMBER),(.17,GREEN)))]; c([(-.18,y,-.225),(.18,y,-.225)],.012,ln,0)
    elif k=="mail": s(rect(.335,.225,.05),.090,MILK,b=.036); [c([(q*.30,-.045,.185),(q*.10,-.050,.02),(0,-.052,-.035)],.017,mixc(MILK,ac,.35),0) for q in(-1,1)]; [c([(q*.30,-.043,-.185),(q*.13,-.045,-.03)],.012,ln,0) for q in(-1,1)]; o((.085,.040,.085),(0,-.055,-.03),RED); f(heart(.095,0,-.035),MILK,-.090,.012,0)
    elif k=="book": s(rect(.205,.295,.02,.018,0),.105,MILK,b=.02); [s(rect(.235,.325,.035),.040,ac,q*.066,b=.016) for q in(-1,1)]; c([(-.225,0,-.29),(-.225,0,.29)],.070,mixc(ac,(0,0,0),.15),.5,10); f(rect(.120,.052,.02,.02,.17),MILK,-.084); p.add(snail(.105,2.1,.024,.2),hi,.2,at=(.02,-.092,-.08)); f(ccw(A_((.10,.33),(.16,.33),(.16,.20),(.13,.23),(.10,.20))),RED,-.084,.014)
    elif k=="key": a=np.arange(22)*TAU/22; p.add(hoop(np.stack([.130*np.cos(a),0*a,.180+.130*np.sin(a)],1),.056,10),gold,.5); c([(0,0,.05),(0,0,-.33)],[.050,.044],gold,.5,10); [c([(.02,0,z),(.125,0,z)],.038,gold,.3) for z in(-.18,-.295)]; c([(-.10,-.01,.08),(-.19,-.03,.05),(-.21,-.03,.0)],.013,ln,0); s(heart(.22),.055,RED,-.02,at=(-.215,-.02,-.075),R=turn(0,10,0))
    elif k=="money": [s(rect(.325,.165,.03),.050,w,.05-.05*i,b=.018,R=turn(0,q,0),at=(0,0,-.02+.02*i)) for i,(q,w) in enumerate(((-17,mixc(GREEN,(0,0,0),.25)),(-2,mixc(GREEN,MILK,.35)),(13,GREEN)))]; M=turn(0,13,0); p.add(ball((.100,.026,.100),18,9),MILK,.3,at=(0,-.075,.02)); [p.add(move(coil(np.c_[A_(*P)[:,0],np.full(len(P),-.108),A_(*P)[:,1]],.011,7,4),M,(0,0,.02)),GREEN,0) for P in(((-.045,.052),(.048,.052)),((-.045,.020),(.048,.020)),((-.040,.052),(.010,.046),(.018,.020),(-.004,-.006),(-.040,-.010),(.026,-.062)))]
    elif k=="house": s(soft([(-.25,-.32),(.25,-.32),(.25,.06),(0,.26),(-.25,.06)],.03,3),.34,mixc(MILK,YOLK,.25),b=.03); [p.add(move(pillow(rect(.215,.215,.04),.075,.030,0,True),turn(-90,q*40,0),(q*.165,0,.185)),RED,.7) for q in(-1,1)]; c([(0,-.21,.325),(0,.21,.325)],.045,mixc(RED,(0,0,0),.12),.4); s(rect(.042,.080,.015,.19,.29),.09,hi,.02); f(soft([(-.155,-.32),(-.035,-.32),(-.035,-.13),(-.155,-.13)],(.005,.005,.055,.055),4),ac,-.170,.028); o((.014,.012,.014),(-.055,-.202,-.225),gold,0); f(rect(.075,.066,.018,.11,-.13),SKY,-.170,.016); [c(P,.012,MILK,0,6) for P in([(.11,-.190,-.195),(.11,-.190,-.065)],[(.035,-.190,-.13),(.185,-.190,-.13)])]; f(heart(.10,0,.07),RED,-.170,.018); s(rect(.34,.030,.028,0,-.335),.44,GREEN,b=.014)
    elif k=="shop":
        s(rect(.30,.25,.03,0,-.09),.32,mixc(MILK,YOLK,.25),b=.03); [p.add(move(rod([(0,.10,.02),(0,-.05,.0),(0,-.12,-.055)],[.050,.054,.050],10,.9),at=(-.27+.090*i,-.175,.17)),MILK if i%2 else ac,.4) for i in range(7)]; s(rect(.235,.060,.04,0,.285),.075,hi,-.13); f(star(5,.050,.026,.006,0,.285),MILK,-.165,.014,0); f(soft([(-.245,-.33),(-.105,-.33),(-.105,-.08),(-.245,-.08)],(.004,.004,.03,.03),3),ac,-.160,.026); f(rect(.140,.090,.02,.095,-.165),SKY,-.160,.014); [o((.034,.026,h),(.0+.095*i,-.185,-.245+h),w) for i,(h,w) in enumerate(((.045,RED),(.060,hi),(.040,GREEN)))]; s(rect(.35,.028,.025,0,-.345),.42,D if lum(D)>.02 else BROWN,b=.013)
    elif k=="kitchen":
        s(rect(.37,.150,.03,0,-.19),.31,ac,b=.03); s(rect(.40,.028,.026,0,-.015),.36,MILK,b=.014); s(rect(.37,.110,.03,0,.285),.17,ac,.07,b=.03); s(rect(.365,.15,.02,0,.12),.04,mixc(hi,MILK,.5),.15); [(f(rect(.100,.105,.02,x,-.195),mixc(ac,MILK,.22),-.152,.020),c([(x-.035,-.182,-.115),(x+.035,-.182,-.115)],.011,gold,0,6)) for x in(-.245,0,.245)]; [(f(rect(.155,.078,.02,x,.285),mixc(ac,MILK,.22),-.012,.020),o((.018,.014,.018),(x*.4,-.042,.24),gold,0)) for x in(-.18,.18)]
        p.add(move(lathe([(.085,0),(.105,.02),(.105,.095),(.085,.11)],18),at=(-.20,-.04,.012)),RED,.3); o((.024,.024,.018),(-.20,-.04,.135),MILK,0); c([(-.34,-.04,.085),(-.29,-.04,.085)],.016,dk,0); c([(-.11,-.04,.085),(-.06,-.04,.085)],.016,dk,0); c([(.18,.06,.01),(.18,.06,.12),(.18,-.0,.145),(.18,-.05,.10)],.020,"#CFC3C6",0)
    elif k=="bottle": p.add(lathe([(.135,-.34),(.165,-.31),(.170,.05),(.15,.12),(.080,.19),(.068,.25)],26),ac,.7); p.add(lathe([(.070,.235),(.092,.25),(.092,.33),(.070,.35)],20),hi,.4); a=np.arange(28)*TAU/28; p.add(lathe([(.168,-.235),(.184,-.225),(.184,-.01),(.170,.0)],28),MILK,.5); p.add(move(drop_(.12)),RED if ac!=RED else hi,.2,np.diag([1.,.4,1.]),(0,-.185,-.12))
    elif k=="gift": s(rect(.265,.215,.03,0,-.12),.44,MILK,b=.03); s(rect(.300,.058,.03,0,.105),.50,ac,b=.026); s(rect(.048,.218,.01,0,-.12),.465,ac,b=.012); s(rect(.050,.062,.01,0,.105),.520,hi,b=.012); [p.add(hoop(np.stack([q*(.125+.105*np.cos(a:=np.arange(16)*TAU/16)),0*a-.02,.235+.070*np.sin(a)+.25*q*q*.105*np.cos(a)],1),.040,9),hi,.3) for q in(-1,1)]; o((.058,.060,.050),(0,-.02,.205),RED); [o((.024,.012,.024),(x,-.224,z),w,0) for x,z,w in((-.16,-.05,RED),(.16,-.20,GREEN),(-.15,-.24,hi),(.15,-.06,hi))]
    elif k=="mega":
        M=turn(0,70,22); p.add(move(lathe([(.070,-.30),(.095,-.27),(.10,-.10),(.14,.02),(.245,.22),(.262,.25),(.240,.265)],26),M),MILK,.6); a=np.arange(28)*TAU/28; p.add(move(hoop(np.stack([.258*np.cos(a),.258*np.sin(a),0*a+.255],1),.036,9),M),ac,.5); p.add(move(lathe([(.10,-.33),(.120,-.31),(.120,-.17),(.10,-.15)],20),M),ac,.4); p.add(move(ball((.20,.20,.05),18,8),M,M@A_(0,0,.215)),dk,.2); c([(-.12,0,-.06),(-.11,0,-.26)],.052,hi,.4,10); [c([(.34*math.cos(a),0,.12+.34*math.sin(a)),(.45*math.cos(a),0,.12+.45*math.sin(a))],.024,hi,0) for a in(.05,.48,-.38)]
    elif k=="cup": p.add(lathe([(.150,-.25),(.180,-.22),(.205,.15),(.205,.19),(.180,.20),(.172,.16)],28),ac,.8); p.add(lathe([(.180,.155),(.180,.160)],24),"#9A5A30",0,m=shiny()); c([(.17,0,.11),(.31,0,.11),(.325,0,-.07),(.17,0,-.13)],.038,ac,.4,9,6); f(heart(.17,0,-.03),MILK,-.180,.028); [c([(x,0,.24),(x+.05,0,.30),(x-.03,0,.37),(x+.02,0,.44)],[.014,.026,.024,.010],MILK,0) for x in(-.07,.06)]
    elif k=="clock":
        p.add(move(lathe([(.25,-.06),(.285,-.04),(.285,.05),(.24,.07)],30),turn(90,0,0)),ac,.7); a=np.arange(30)*TAU/30; p.add(hoop(np.stack([.262*np.cos(a),0*a-.062,.262*np.sin(a)],1),.036,9),mixc(ac,MILK,.18),.4); f(disc(.236,28),MILK,-.060,.024,.4); [o((.016 if i%3 else .026,.012,.016 if i%3 else .026),(.190*math.sin(u),-.072,.190*math.cos(u)),dk,0) for i,u in enumerate(np.arange(12)*TAU/12)]; c([(0,-.080,0),(0,-.080,.150)],[.022,.014],dk,0); c([(0,-.084,0),(.095,-.084,.045)],[.022,.014],dk,0); o((.032,.022,.032),(0,-.092,0),RED,0); [o((.085,.065,.065),(q*.185,0,.275),hi) for q in(-1,1)]; [c([(q*.15,0,-.23),(q*.20,0,-.33)],.036,hi,.3) for q in(-1,1)]
    elif k=="star": s(star(5,.36,.195,.07,0,-.01,0,4),.150,gold,b=.06); f(star(5,.19,.105,.04,0,-.01,0,3),mixc(gold,MILK,.45),-.070,.022)
    elif k=="chart": s(rect(.325,.265,.05),.070,MILK,b=.028); [s(rect(.046,h,.018,-.21+.14*i,-.20+h),.070,w,-.055,b=.026) for i,(h,w) in enumerate(((.060,ln),(.100,hi),(.135,ac),(.195,GREEN)))]; c([(-.24,-.075,.03),(-.09,-.085,.12),(.03,-.085,.08),(.13,-.085,.20)],.017,RED,0); f(soft([(.09,.215),(.205,.245),(.170,.135)],.008,2),RED,-.070,.030)
    return p
def lock(p,at,k):
    q=lambda g:(g[0]*k+at,g[1],g[2]); p.add(q(coil([(-.10,0,.0),(-.10,0,.12),(-.065,0,.20),(0,0,.228),(.065,0,.20),(.10,0,.12),(.10,0,.0)],.036,9,4)),"#BDB3B8",.4); p.add(q(pillow(rect(.185,.140,.06,0,-.09),.15,.055,.075,True)),RED,.7); p.add(q(ball((.036,.018,.036),10,6)[0:1]+ball((.036,.018,.036),10,6)[1:]) if False else (lambda g:((g[0]+(0,-.078,-.065))*k+at,g[1],g[2]))(ball((.038,.018,.038),12,7)),SOIL,0); p.add(q(coil([(0,-.080,-.075),(0,-.080,-.150)],[.016,.024],7)),SOIL,0)
# ---------- one picture of a figure ----------
def pose(k,q,c):
    P=k.get("prop") or ""
    if P in BIG: return ARMS["low" if c.thing else "two"]
    if q==c.hold and (P or k.get("call")): return ARMS["call" if k.get("call") else "show"]
    n=k["face"]; n=n if n!="calm" or c.thing else ("calm","calm1","calm2")[c.pick%3]
    if c.thing and n=="calm" and q>0: n="calm2"
    return ARMS[STAND[n][0 if q<0 else 1]]
def act(o,t,st,shot):
    c=o["c"]; two=o.get("n",1)>1 and not shot.get("still"); c.hold=-1 if two and o.get("i",0)==0 else 1; f=Now(flow(o,t,lambda k:FEEL[k["face"]],MOOD)); v=loud(o,t); say=ease(loud(o,t,5.)*2.4); w=sink(o,t); j=sway(o,t,BODY); lag=sway(o,t-.07,LAG); ph=t+c.phase; c.now=beat(o,t)[0]; c.pw=np.clip(flow(o,t,lambda k_:(float(bool(k_.get("prop"))),float(k_.get("prop") in BIG)),CALM),0,1)
    hop=max(0,f.hop); b=TAU*ph/.86; up=hop*.040*(1-math.cos(b)); sq=hop*.045*math.cos(b); br=.012*math.sin(TAU*ph/3.4); tall=f.tall-.15*w-sq+br+.018*v; tall=max(-.42,tall); bend=f.side/57+.085*j+.022*math.sin(TAU*ph/4.6); fwd=f.lean/57+.05*w+.020*math.sin(TAU*ph/5.3)-.03*v*say
    face=o.get("face",0) if o.get("n",1)>1 else 0; c.root.location=(o["at"][0],o["at"][1],o["at"][2]+up*c.size); spr=f.spr+.10*w; bul=f.bul+.05*w
    H=max(.6,c.H if not c.thing else 1.2); 
    def body(P,l=None):
        u=np.clip(P[:,2]/H,-.1,1.25); s=1+tall; q=s**-.5*(1+bul*np.exp(-((u-.42)/.30)**2)+spr*(1-np.clip(u,0,1))**2); return np.stack([P[:,0]*q+bend*H*u*u*.62,P[:,1]*q-fwd*H*u*u*.62,P[:,2]*s+c.zb],1)
    def clear(C,k):
        """Pushes an arm out of the clothes: never nearer to the middle than the body is wide at that height."""
        s=1+tall; z=np.clip((C[:,2]-c.zb)/s,.03,1.05); u=z/H; q=s**-.5*(1+bul*np.exp(-((u-.42)/.30)**2)+spr*(1-np.clip(u,0,1))**2); w_,d_,_,y_=c.B.prof(np.maximum(z,.14)); m=body(np.stack([z*0,y_,z],1)); p=C-m; w_,d_=w_*q+.075,d_*q+.085
        e=np.maximum(.25,np.hypot(p[:,0]/w_,p[:,1]/d_)); g=((e**12+1)**(1/12)/e-1)*k; return C+p*(1,1,0)*g[:,None]
    if c.thing: # one lump: everything bends together
        hs=tall+f.hs*.6; ay=face*.8+f.yaw*.7+3*math.sin(TAU*ph/6.1); put(c.head,turn(f.nod*.35,f.roll*.45,ay),(0,0,c.zb)); wx,wy,scale_z=bend,fwd,hs; Hh=1.2
    else:
        N_=body(A_((0,0,c.neck)))[0]; put(c.head,turn(f.nod+f.lean*.40+5*w-3*v*say,f.roll+bend*42,face*.85+f.yaw+3*math.sin(TAU*ph/5.7)*(1-say)+5*say*math.sin(TAU*ph/2.3)),N_); wx,wy,scale_z=.05*lag+.012*math.sin(TAU*ph/4.6-.6),0.,f.hs-.09*w-.5*sq+.4*br; Hh=c.L.z1
        c.bm.show(None,body)
    lift=f.hl; mz=c.mz; c.hx=o["at"][0]+c.size*(float(N_[0])+.6*math.sin(math.radians(f.roll+bend*42)) if not c.thing else bend*.45)
    def head(P,l):
        z=P[:,2]; u=np.clip(z/Hh,-.8,1.4); s=1+scale_z; q=s**-.5*(1+f.hb*np.exp(-((u-.32)/.34)**2)+(bul*np.exp(-((u-.4)/.3)**2)+spr*(1-np.clip(u,0,1))**2 if c.thing else 0)); jaw=np.clip((mz+.02-z)/.16,0,1); jaw=jaw*jaw*(3-2*jaw); jz=.045*v*jaw*(l<.5); uu=u*abs(u); k=wx*Hh*uu*.62
        x,y=P[:,0]*q,P[:,1]*q; r=np.maximum(.05,np.hypot(x,y)); Z=z*s-jz; hang=np.clip(l,0,1.2); up_=np.clip((z-mz)/.6,0,1); return np.stack([x+k+hang*(.22*lag+.03*math.sin(TAU*ph/3.1))+hang*lift*.12*x/r*up_,y-wy*Hh*u*u*.62+hang*(-.10*w)+hang*lift*.10*y/r*up_,Z+hang*lift*(.16*up_+.03)],1)
    fp=Part(); blink=0.
    for b_ in o["blinks"]: blink=max(blink,1-abs(t-b_-.09)/.11)
    blink=ease(blink*1.5); seen=(face/13*.8,0.)
    for q in(-1,1): eye(fp,c,f,q,blink,seen); brow(fp,c,f,q)
    mouth(fp,c,f,v); cheeks(fp,c,f); tears(fp,c,f,t); c.hm.show(fp,head,max(0,f.red)*(.34+.05*math.sin(TAU*t/1.3)))
    ap=Part(); c.grip={}; sx,sy,sz=c.sh; Rb=turn(0,0,face*.35 if not c.thing else face*.8+f.yaw*.7)
    for q in(-1,1):
        a=flow(o,t,lambda k_:pose(k_,q,c),ARM).copy(); busy=float(np.clip(flow(o,t,lambda k_:float(k_.get("prop") in BIG),CALM),0,1)); m=say*(.8*(1-busy) if q==-c.hold else 0.); a=a*(1-m)+ARMS["talk"]*m; X=A_(q,1,1)
        if two and a[0]>.25: a[0]=.25+(a[0]-.25)*.4
        p0=A_((q*(sx-.02),sy,sz+f.shr*.8)); S0=body(p0)[0] if not c.thing else c.zb*A_(0,0,1)+Rb@(head(p0,np.zeros(1))[0]); d=a[0:3]*X; d=d*(.86,1,.58 if d[2]<0 else .8) if c.thing else d; W=S0+Rb@(d+A_(q*.02*math.sin(TAU*ph/2.9),0,-.05*w+.10*m*(v-.35)+.03*hop*math.sin(b-.9)+.05*j*q)); W[2]=max(.14,W[2]); E=(S0+W)/2+Rb@(a[3:6]*X)+(0,0,-.02*j*q); fd,pn=Rb@(a[6:9]*X),Rb@(a[9:12]*X); M=frame(fd,pn,q); fd=unit(fd)
        I=S0+Rb@A_(-q*.10,.02,-.01); s=ls(0,1,15)[:,None]; C=(1-s)**2*S0+2*s*(1-s)*(E*1.0+(E-(S0+W)/2)*.35)+s*s*(W-fd*.02)
        if not c.thing: k=np.clip(s[:,0]/.45,0,1); C=clear(C,k*k*(3-2*k)); W=C[-1]+fd*.02
        ln=float(np.linalg.norm(np.diff(C,axis=0),axis=1).sum()); k=min(1.18,max(.72,(.80/ln)**.5)); r=np.interp(s[:,0],(0,.25,.6,.9,1),(.118,.112,.092,.080,.074))*k*(.90 if c.woman else 1.)*(.80 if c.thing else 1.)*(1+.02*np.sin(s[:,0]*17+c.pick)); end,col=c.sleeve; tx=lambda g,z:np.stack([np.tile(np.cos(np.arange(10)*TAU/10)*.1,(len(g[0])-2)//10).tolist()+[0,0],np.tile(np.sin(np.arange(10)*TAU/10)*.1+q,(len(g[0])-2)//10).tolist()+[q,q],np.repeat(ls(0,z,(len(g[0])-2)//10),10).tolist()+[0,z]],1)
        C=np.concatenate([I[None],C]); r=np.r_[r[0]*.95,r]; skin=c.skin
        if end<1: n=int(1+15*end); g=coil(C[n-2:],r[n-2:],10,2); ap.add(g,skin,.6,tex=tx(g,.7)); rs=r[:n+1]+.030; g=coil(C[:n+1],rs,10,2); ap.add(g,col,.7,tex=tx(g,.4)); T=unit(C[n]-C[n-1]); ap.add(ring_(C[n]+T*.01,T,rs[-1]*.96,.022),c.cuffc,.3,tex=np.zeros((20*6,3))+q)
        else: g=coil(C,r,10,2); ap.add(g,col,.7,tex=tx(g,.9)); T=unit(C[-1]-C[-2]); ap.add(ring_(C[-1]-T*.030,T,r[-1]*1.02,.026),c.cuffc,.3,tex=np.zeros((20*6,3))+q)
        hk=(.92 if c.woman else 1.02)*1.06; [ap.add(move((g[0]*hk,g[1],g[2]),M,W),skin,.45,tex=g[0]+(q*3,0,0),red=.0) for g in hand(a[12:14])]; c.grip[q]=(W,fd,unit(pn),M)
        fo=A_(q*(.225 if not c.thing else .235)*(1+.25*max(0,spr)),-.04,0); put(c.shoe[0 if q<0 else 1],turn(0,0,q*14),fo); hp=(body(A_((q*.20,0,.10)))[0] if not c.thing else A_(q*.17,0,c.zb+.14)); g=coil([hp,(hp+fo)/2+(q*.015,-.02,.07),fo+(0,.045,.13)],[.150 if not c.thing else .105,.135 if not c.thing else .092,.125 if not c.thing else .092],12,4); ap.add(g,c.low,.7,tex=g[0]*0+A_(q,2,0)+np.linspace(0,.5,len(g[0]))[:,None]*A_(0,0,1))
    c.arms.show(ap); K=beat(o,t); n_,b_,dt=K[0],K[1],K[2]; key=lambda k_:("phone" if k_.get("call") else k_.get("prop") or "",bool(k_.get("call"))); P0,P1=key(b_),key(n_); fresh=K[3]>0 and P0!=P1
    if fresh and P0[0] and dt<.16: grow(c,P0,1-ease(dt/.16),t)
    elif P1[0]: grow(c,P1,float(ease((dt-(.16 if P0[0] else 0))/.34)) if fresh else 1.,t,dt if fresh else 9.)
    else: c.hands_.r=None; c.hands_.rest=None; c.hands_.kind=None; c.hands_.show(None)
def ring_(at,T,r,t): x=unit(np.cross(T,A_(.3,.8,.5))); y=np.cross(T,x); a=np.arange(20)*TAU/20; return hoop(at+r*(np.cos(a)[:,None]*x+np.sin(a)[:,None]*y),t,6,flat=.8)
def grow(c,P,k,t,dt=9.):
    """The thing swells out of a ball of clay in the hand."""
    kind,call=P; W,f,n,M=c.grip[c.hold]; q=c.hold; s=.98; wob=1+.10*math.exp(-5*max(0,dt-.3))*math.sin(15*max(0,dt-.3))*(dt>.3)
    if kind not in S["pm"]: S["pm"][kind]=model(kind)
    if call: R=M@np.diag((-1. if q>0 else 1.,1.,1.)); at=W+f*.10+n*.115; s=.86
    elif kind in BIG: a,b=c.grip[-1][0],c.grip[1][0]; at=(a+b)/2+(0,-.13 if kind!="laptop" else -.20,.20 if kind!="laptop" else .24); R=turn(5 if kind!="laptop" else 0,0,-10*q); s=1.; 
    else: R=turn(-2,6*q,-6*q); at=W+f*.27+n*.13+(0,-.02,0)
    if kind in BIG and c.thing: at=A_(0,min(a[1],b[1])-.14,c.zb+.0); s=.80
    if s: 
        def bend(P,l): d=np.linalg.norm(P,axis=1,keepdims=True)+1e-6; B=P/d*.15; Q=(B*(1-k)+P*k)*max(.02,min(1.,k*3.2+.1))*s; Q=Q*(1/wob**.5,1/wob**.5,wob); return Q@R.T+at
        c.hands_.rest=S["pm"][kind]; r=c.hands_.r=S["pm"][kind].all() if c.hands_.key is None or getattr(c.hands_,"kind",None)!=kind else c.hands_.r; c.hands_.kind=kind; c.hands_.show(None,bend)
# ---------- the table and what stands on it ----------
def tone(k,mix=.62): A,B,D=S["pal"]; return mixc(dict(a=A,b=B,d=D).get(k,k),MILK,mix)
class Model:
    """Sets things of slabs, coils and pellets at a place."""
    def __init__(s,at=(0,0,0),k=1.,p=None): s.p=p or Part(.010); s.at=A_(*at); s.k=k
    def put(s,g,col,g_=.8,R=None,at=(0,0,0)): g=move(g,R,at); s.p.add((g[0]*s.k+s.at,g[1],g[2]),col,g_); return s
    def slab(s,O,d,col,at=(0,0,0),R=None,b=None,g=.8): return s.put(pillow(ccw(O),d,b or min(d*.42,.045),d/2,True),col,g,R,at)
    def coil(s,P,r,col,g=.5,U=9,n=6): return s.put(coil(P,r,U,n),col,g)
    def ball(s,r,at,col,g=.7): return s.put(ball(r,18,12),col,g,None,at)
    def turned(s,P,at,col,U=26,g=.8): return s.put(lathe(P,U),col,g,None,at)
    def snail(s,r,at,col,turns=2.6,t=None): return s.put(snail(r,turns,t or r/turns*.52,.12),col,.4,None,at)
def ware(kind,i,m):
    """Goods of the trade as little models, about .4 high, standing at 0."""
    A,B,D=S["pal"]; C=(A,YOLK,GREEN,B,"#7FB7D8",MILK); q=C[i%5]; w=MILK if lum(q)<.6 else A
    if kind=="bottles": m.turned([(.085,0),(.105,.02),(.105,.24),(.045,.33),(.045,.36)],(0,0,0),q); m.turned([(.052,.35),(.060,.36),(.060,.43),(.046,.44)],(0,0,0),w,16); m.turned([(.106,.07),(.114,.08),(.114,.19),(.106,.20)],(0,0,0),w,20)
    elif kind=="soap": m.slab(rect(.15,.075,.05,0,.08),.20,q); m.slab(rect(.12,.065,.045,.02,.22),.17,C[(i+2)%5]); m.ball((.05,.02,.05),(0,-.11,.08),w,.2)
    elif kind=="laptops": m.slab(rect(.19,.13,.03,0,.16),.05,SOIL,(0,.05,0)); m.slab(rect(.16,.10,.02,0,.16),.02,q,(0,.015,0)); m.put(pillow(rect(.20,.13,.03),.04,.016),"#CFC3C6",.6,turn(-90,0,0),(0,-.07,.03))
    elif kind=="perfume": m.slab(rect(.11,.12,.045,0,.13),.15,q); m.turned([(.035,.24),(.04,.25),(.04,.29)],(0,0,0),"#E9A93C",12); m.ball(.052,(0,0,.33),"#E9A93C",.3); m.ball((.045,.02,.045),(0,-.08,.13),w,.2)
    elif kind=="food": m.turned([(.07,0),(.13,.05),(.155,.15),(.14,.155)],(0,0,0),q); [m.ball(.065,(x,y,z),v,.5) for x,y,z,v in((-.07,-.03,.17,AMBER),(.07,-.02,.17,RED),(0,.05,.18,GREEN),(0,-.04,.24,YOLK))]
    elif kind=="books": [m.slab(rect(.034,.15+.02*((i+j)%3),.012,-.11+.075*j,.155+.02*((i+j)%3)),.20,C[(i+j)%5]) for j in range(4)]
    elif kind=="plants": m.turned([(.075,0),(.10,.02),(.12,.15),(.10,.16)],(0,0,0),q); [m.put(pillow(leaf(.27,.065),.045,.018),GREEN if a%2 else "#58B889",.6,turn(-6,a,0),(0,0,.14)) for a in(-41,0,41,-20,21)]
    elif kind=="screens": m.slab(rect(.19,.13,.035,0,.22),.07,SOIL); m.slab(rect(.16,.10,.02,0,.22),.02,q,(0,-.035,0)); m.coil([(0,0,.02),(0,0,.10)],.03,"#CFC3C6"); m.ball((.09,.06,.025),(0,0,.02),"#CFC3C6")
    elif kind=="tools": m.slab(rect(.17,.10,.03,0,.10),.18,q); m.coil([(-.08,0,.20),(-.06,0,.28),(.06,0,.28),(.08,0,.20)],.022,SOIL); m.slab(rect(.03,.025,.01,0,.13),.02,YOLK,(0,-.10,0))
    else: m.slab(rect(.15,.13,.025,0,.13),.24,TAN if i%2 else q); m.slab(rect(.03,.132,.008,0,.13),.25,w)
def shelf(x,y,z,w,things,k,n,W1):
    m=Model((x,y,z)); m.slab(rect(w,.045,.035),.34,W1); [m.coil([(q*w*.72,-.02,-.03),(q*w*.72,.08,-.20)],.036,mixc(W1,(0,0,0),.12)) for q in(-1,1)]; [ware(things,i+int(z*7),Model((x-w+.2+(2*w-.4)*i/max(1,n-1),y-.02,z+.045),k,m.p)) for i in range(n)]; return m
def cloud(m,x,z,k,col=MILK,y=0.): [m.ball((r*k,.10*k,r*.8*k),(x+a*k,y+.02*i,z+b*k),col) for i,(a,b,r) in enumerate(((-.26,-.02,.17),(-.05,.07,.23),(.20,.0,.18),(.03,-.07,.20)))]
def window_(x,y,z,w,h,view=0):
    """Cut out of the wall with a knife, a rolled frame round it."""
    m=Model((x,y,z)); m.slab(rect(w,h,.10),.06,SKY if not view else "#33406B",b=.015); O=rect(w,h,.12,0,0,5); m.put(hoop(np.stack([O[:,0],O[:,0]*0-.03,O[:,1]],1),.060,10),MILK,.7)
    if not view: m.ball((.13,.05,.13),(w*.45,-.03,h*.45),YOLK); cloud(m,-w*.35,h*.35,.42,MILK,-.04); m.slab(np.array([(-w*.93,-h*.93),(w*.93,-h*.93),(w*.93,-h*.30),(w*.3,-h*.12),(-w*.2,-h*.40),(-w*.6,-h*.25),(-w*.93,-h*.42)]),.05,"#8CCB9B",(0,-.02,0))
    else: m.slab(ccw(disc(.12,18,w*.4,h*.45)),.04,YOLK,(0,-.03,0)); [m.ball(.022,(x_*w,-.04,z_*h),MILK,0) for x_,z_ in((-.6,.6),(-.2,.3),(.1,.7),(-.7,.0))]
    m.coil([(0,-.05,-h),(0,-.05,h)],.032,MILK); m.coil([(-w,-.05,0),(w,-.05,0)],.032,MILK); m.slab(rect(w+.16,.05,.045,0,-h-.08),.24,mixc(MILK,TAN,.25),(0,-.06,0)); return m
def place(shot):
    st=Ch("set"); k=shot.get("place","shop"); goods_=shot.get("goods","boxes"); A,B,D=S["pal"]; W1,W2=[mixc(x,MILK,.22) for x in(list(shot.get("wood") or [])+["#C98B4E","#A8683A"])[:2]]; two=len(shot["people"])>1; dark=shot.get("mood")=="problem"; X=1.32 if not two else 1.72; S["set"]=[]; table(shot,st)
    def add(m,wave=0.,piv=None): S["set"].append((m.p.obj("piece",st.root),wave,tuple(piv or m.at),len(S["set"])))
    Y=1.95
    if k=="shop":
        m=Model((0,Y-.45,3.62)); n=9; w=.42
        for i in range(n): x=(i-(n-1)/2)*w; col=A if i%2==0 else MILK; m.put(strip([(x,.42,.24),(x,.10,.16),(x,-.22,-.02),(x,-.30,-.20)],[(0,-.3,1),(0,-.4,1),(0,-.9,.6),(0,-1,.1)],[.20,.205,.205,.17],.045,14),col,.8)
        m.coil([(-2.0,.40,.30),(2.0,.40,.30)],.075,mixc(A,(0,0,0),.12),.7); add(m)
        for q in(-1,1): add(shelf(q*X,Y,2.55,.62,goods_,1.05,3,W1)); add(shelf(q*(X+.02),Y,1.55,.62,goods_,1.15,3,W1))
        m=Model((-X-.12,.85,0)); m.turned([(.24,0),(.34,.04),(.40,.34),(.36,.36)],(0,0,0),W2,28); a=np.arange(28)*TAU/28; [m.put(hoop(np.stack([(.33+.05*z/.34)*np.cos(a),(.33+.05*z/.34)*np.sin(a),0*a+z],1),.034),W1,.4) for z in(.10,.20,.33)]; [m.ball(.125,(x,y,.42+z),v) for x,y,z,v in((-.16,-.12,0,RED),(.13,-.14,0,AMBER),(0,.12,.02,GREEN),(-.02,-.05,.15,YOLK),(.2,.1,0,RED))]; add(m)
        m=Model((X+.10,.80,0)); m.slab(rect(.28,.27,.05,0,.27),.36,B); m.coil([(-.13,0,.52),(-.11,0,.72),(.11,0,.72),(.13,0,.52)],.030,mixc(B,(0,0,0),.25)); m.slab(heart(.26,0,.28),.05,RED,(0,-.19,0)); add(m,1.)
    elif k=="office":
        add(window_(X-.12,2.25,2.75,.62,.78)); m=Model((-X+.12,2.18,2.75)); m.slab(rect(.68,.50,.06),.09,MILK); O=rect(.68,.50,.08); m.put(hoop(np.stack([O[:,0],0*O[:,0]-.03,O[:,1]],1),.050,9),W2,.6); [m.slab(rect(.075,h,.025,-.42+.25*i,-.36+h),.10,v,(0,-.07,0)) for i,(h,v) in enumerate(((.10,"#D9C6B8"),(.16,B),(.23,A),(.32,GREEN)))]; m.coil([(-.50,-.13,.0),(-.22,-.14,.16),(.05,-.14,.12),(.36,-.14,.36)] if not dark else [(-.50,-.13,.34),(-.22,-.14,.12),(.05,-.14,.18),(.36,-.14,-.12)],.028,RED); add(m)
        m=Model((X+.12,1.15,0)); m.slab(rect(.62,.06,.05,0,1.08),.62,W1); [m.coil([(q*.48,y,1.04),(q*.52,y,.05)],.050,W2) for q in(-1,1) for y in(-.2,.2)]; ware("laptops" if goods_!="screens" else goods_,0,Model((X+.0,1.10,1.14),1.5,m.p)); m.turned([(.055,0),(.07,.01),(.07,.14)],(.40,-.05,1.14),B,16); [m.coil([(.40+x,-.05,1.22),(.40+x*2.4,-.05,1.44)],.014,v,0,6) for x,v in((-.03,RED),(.0,GREEN),(.03,AMBER))]; add(m)
        m=Model((-X-.10,1.05,0)); m.turned([(.20,0),(.25,.03),(.31,.42),(.27,.44)],(0,0,0),A,26); m.put(hoop(np.stack([.305*np.cos(a:=np.arange(26)*TAU/26),.305*np.sin(a),0*a+.41],1),.050),mixc(A,MILK,.2),.5); [m.put(pillow(leaf(l,.16),.07,.028),v,.8,turn(-8,q,q*.4),(math.sin(math.radians(q))*.08,y,.40)) for q,l,v,y in((-50,.70,GREEN,0),(48,.72,"#58B889",0),(-22,.98,"#58B889",.08),(24,.92,GREEN,.08),(0,1.12,GREEN,.14))]; add(m,1.)
        m=Model((0,2.2,3.80)); g=model("clock"); 
        for P,C,Q,T in zip(g.P,g.C,g.Q,g.T): pass
        m.turned([(.30,0),(.33,.02),(.33,.10),(.28,.12)],(0,0,0),MILK,28); m.p=Part(.006); m.put(move(lathe([(.29,-.05),(.33,-.03),(.33,.05),(.29,.06)],30),turn(90,0,0)),B); m.put(disc_(.27),MILK,.6,None,(0,-.05,0)); [m.ball((.02,.012,.02),(.21*math.sin(u),-.075,.21*math.cos(u)),SOIL,0) for u in np.arange(12)*TAU/12]; m.coil([(0,-.085,0),(0,-.085,.17)],.018,SOIL,0); m.coil([(0,-.09,0),(.12,-.09,.05)],.018,SOIL,0); add(m)
    elif k=="home":
        add(window_(X-.18,2.25,2.80,.60,.72,1 if dark else 0)); m=Model((0,1.42,0)); so=mixc(A,MILK,.30); L_=1.62 if not two else 2.05; m.put(rod([(-L_+.2,.28,1.05),(L_-.2,.28,1.05)],.40,16,.9,6),so); [m.put(ball((L_/3*.98,.42,.27)),mixc(so,MILK,.14),.8,None,((i-1)*L_*.60,-.05,.62)) for i in range(3)]; [m.put(rod([(q*L_,-.30,.72),(q*L_,.34,.80)],.27,14),so) for q in(-1,1)]; m.put(rod([(-L_+.1,.0,.32),(L_-.1,.0,.32)],.26,14,.8,4),mixc(so,(0,0,0),.10)); m.put(pillow(rect(.25,.25,.10),.20,.09),B,.8,turn(-14,14,0),(-L_*.62,-.10,1.08)); [m.ball(.05,(-L_*.62+x,-.24,1.08+z),RED,.2) for x,z in((-.1,.1),(.1,.1),(0,-.02),(-.1,-.12),(.1,-.12))]; add(m)
        m=Model((-X-.22,1.75,0)); m.coil([(0,0,.05),(.03,0,1.2),(0,0,2.45)],[.055,.045,.040],W2); m.ball((.26,.26,.07),(0,0,.05),W2); m.turned([(.36,2.35),(.37,2.38),(.20,2.86),(.17,2.86)],(0,0,0),mixc(YOLK,MILK,.35),28); m.put(hoop(np.stack([.36*np.cos(a:=np.arange(28)*TAU/28),.36*np.sin(a),0*a+2.37],1),.032),B,.4); add(m,.6)
        m=Model((-X+.36,2.2,3.05)); m.slab(rect(.34,.40,.05),.07,MILK); O=rect(.34,.40,.05); m.put(hoop(np.stack([O[:,0],0*O[:,0]-.03,O[:,1]],1),.055),W1,.6); m.slab(heart(.42,0,0),.07,RED,(0,-.05,0)); add(m)
    elif k=="street":
        for i,(x,w,h,v,r) in enumerate(((-X-.42,.52,1.35,mixc(A,MILK,.42),RED),(-X+.62,.42,1.02,mixc(B,MILK,.35),W2),(X-.55,.45,1.16,mixc("#7FB7D8",MILK,.35),A),(X+.45,.52,1.50,mixc(YOLK,MILK,.35),"#58B889"))):
            m=Model((x,Y+.12*(i%2),0)); m.slab(rect(w,h,.05,0,h),.40,v); m.put(pillow(soft([(-w-.12,0),(w+.12,0),(.04,.62),(-.04,.62)],.06,3),.50,.06,.25),r,.8,None,(0,0,2*h-.05)); [m.slab(rect(.105,.14,.035,dx,z),.05,SKY if (i+j)%3 else YOLK,(0,-.205,0)) for dx in(-w*.45,w*.45) for j,z in enumerate(np.arange(1.0,2*h-.15,.52))]; m.slab(soft([(-.13,0),(.13,0),(.13,.50),(-.13,.50)],(.01,.01,.12,.12),4),.05,W2,(0,-.205,0)); m.ball(.022,(.07,-.25,.25),YOLK,0); add(m)
        m=Model((X-.15,2.35,4.02)); m.snail(.30,(0,0,0),AMBER,3.0); [m.coil([(.38*math.cos(u),0,.38*math.sin(u)),(.50*math.cos(u),0,.50*math.sin(u))],.034,YOLK) for u in np.arange(10)*TAU/10+.2]; add(m)
        m=Model((-X+.30,2.3,3.95)); cloud(m,0,0,1.15); add(m,.8); m=Model((.15,2.38,4.45)); cloud(m,0,0,.8); add(m,.8)
        m=Model((-X-.05,.95,0)); m.coil([(0,0,.05),(0,0,2.6),(.10,0,2.9),(.36,0,2.92)],[.060,.048,.044,.04],SOIL); m.ball((.17,.17,.06),(0,0,.05),SOIL); m.turned([(.17,-.10),(.18,-.08),(.07,.05)],(.38,0,2.85),A,20); m.ball(.095,(.38,0,2.74),YOLK,.2); add(m)
        m=Model((X+.12,.95,0)); m.coil([(0,0,.02),(.03,0,.45),(0,0,.95)],[.095,.075,.07],BROWN); m.ball((.42,.32,.42),(0,.05,1.28),"#58B889"); m.snail(.33,(0,-.25,1.28),GREEN,2.6); [m.ball(.055,(x,-.33,z),RED,.2) for x,z in((-.26,1.05),(.25,1.5),(.22,1.02))]; add(m,.8)
    else:
        m=Model((X-.10,2.2,2.72)); m.slab(rect(.72,.62,.07),.09,mixc(W1,MILK,.25)); [m.ball((.020,.016,.020),(x,-.045,z),mixc(W2,(0,0,0),.35),0) for x in ls(-.58,.58,6) for z in ls(-.48,.48,5)]
        m.coil([(-.42,-.09,-.35),(-.42,-.09,.18)],.045,W2); m.slab(rect(.17,.075,.04,-.42,.26),.13,"#A9A0A6",(0,-.10,0)); m.coil([(.0,-.09,-.38),(.0,-.09,.16)],.052,A); m.put(hoop(np.stack([(.115*np.cos(a:=ls(.9,TAU-.9+0,15)-PI/2+PI)),0*a-.09,.30+.115*np.sin(a)],1)[:],.040),"#A9A0A6",.4); m.coil([(.42,-.09,-.38),(.42,-.09,-.10)],.050,AMBER); m.coil([(.42,-.09,-.10),(.42,-.09,.34)],[.024,.018],"#A9A0A6"); add(m)
        add(shelf(-X,Y,2.45,.62,goods_,1.1,3,W1)); m=Model((-X-.05,1.15,0)); m.slab(rect(.66,.07,.05,0,1.05),.60,W1); m.slab(rect(.55,.46,.05,0,.50),.48,mixc(A,MILK,.18)); [(m.slab(rect(.45,.12,.04,0,z),.05,mixc(A,MILK,.38),(0,-.25,0)),m.coil([(-.10,-.30,z),(.10,-.30,z)],.024,YOLK,0)) for z in(.26,.56,.83)]; ware(goods_,1,Model((-X-.22,1.1,1.12),1.25,m.p)); ware("tools",2,Model((-X+.30,1.05,1.12),1.0,m.p)); add(m)
        for i,(x,z,r,n,v) in enumerate(((-.22,3.75,.34,9,B),(.40,3.98,.25,8,A),(-X+.18,3.55,.24,8,YOLK))): m=Model((x,2.25,z)); m.slab(cog(n,r),.12,v); m.ball((r*.34,.05,r*.34),(0,-.07,0),MILK,.4); m.ball((r*.14,.05,r*.14),(0,-.10,0),SOIL,.2); S["set"].append((m.p.obj("cog",st.root),(26 if i%2 else -20) *10,(x,2.25,z),i))
        m=Model((X+.12,.95,0)); m.turned([(.30,0),(.34,.03),(.34,.62),(.30,.65)],(0,0,0),W2,26); a=np.arange(28)*TAU/28; [m.put(hoop(np.stack([.345*np.cos(a),.345*np.sin(a),0*a+z],1),.032),W1,.4) for z in(.14,.50)]; [m.coil([(x,y,.55),(x*1.5,y,1.15+z)],.045,v) for x,y,z,v in((-.12,0,.1,TAN),(.05,.05,.25,W1),(.16,-.05,0,TAN))]; add(m)
    return st
def disc_(r): return pillow(disc(r,30),.05,.02)
def cog(n,r): a=np.arange(n*4)*TAU/(n*4); q=np.where(np.arange(n*4)%4<2,r,r*.76); return ccw(soft(np.stack([q*np.cos(a),q*np.sin(a)],1),.03,3))
def table(shot,st):
    """The floor slab on the table, the wall with its hills behind, and small leftovers of clay."""
    A,B,D=S["pal"]; wall=shot.get("wall") or "#F6D3C9"; fl=mixc(MILK,B,.22); p=Part(); q=lambda x0,x1,y0,y1,z:(A_((x0,y0,z),(x1,y0,z),(x1,y1,z),(x0,y1,z)),np.array([[0,1,2,3]]),NO3); p.add(q(-12,12,-12,6,-.30),mixc(A,MILK,.45) if lum(wall)>.35 else mixc(wall,(0,0,0),.2),.5); p.add((A_((-12,4.2,-.4),(12,4.2,-.4),(12,4.2,11),(-12,4.2,11)),np.array([[0,1,2,3]]),NO3),wall,.35); p.obj("room",st.root)
    m=Model(); X=2.45 if len(shot.get("people",[]))<2 else 3.0 if len(shot["people"])<3 else 5.2; O=ccw(soft([(-X,-1.32),(-X*.3,-1.44),(X*.45,-1.36),(X,-1.42),(X+.06,.6),(X,2.75),(-X,2.75),(-X-.05,.5)],.30,5)); m.put(pillow(O,.30,.085,0,True),fl,1.,turn(-90,0,0),(0,0,-.302)); 
    out=shot.get("place")=="street"; W=mixc(A,wall,.62); 
    if not shot.get("still"):
        if out: [m.put(ball((r,.35,h)),v,.9,None,(x,3.3+.15*i,.1)) for i,(x,r,h,v) in enumerate(((-1.7,1.5,2.0,mixc("#8CCB9B",MILK,.25)),(1.6,1.7,1.7,mixc("#8CCB9B",MILK,.45)),(0,2.2,1.2,mixc("#58B889",MILK,.35))))]; g=ccw(soft([(-.62,-1.40),(.62,-1.40),(.45,2.6),(-.45,2.6)],.1,3)); m.put(pillow(g,.05,.02),mixc(TAN,MILK,.55),.9,turn(-90,0,0),(0,0,-.018))
        else:
            m.slab(rect(X+.35,3.3,.10,0,3.15),.12,wall,(0,2.62,0),g=.35); m.slab(rect(X+.36,.52,.05,0,.50),.10,mixc(B,MILK,.30),(0,2.54,0)); m.coil([(-X-.3,2.46,1.04),(X+.3,2.46,1.04)],.060,MILK,.7); m.coil([(-X-.3,2.44,.05),(X+.3,2.44,.05)],.080,mixc(A,MILK,.25),.7)
            for i,(x,z) in enumerate([(x+.26*(j%2),z) for j,z in enumerate((1.45,1.95,2.45,2.95,3.45,3.95,4.45)) for x in ls(-X,X,10)]): m.ball((.045,.018,.045),(x,2.555,z),mixc(wall,MILK,.55),.2)
            r=np.interp; a=ls(0,TAU*4.4,150); t=a/a[-1]; R=.10+t*.98; m.put(coil(np.stack([R*np.cos(a),R*np.sin(a)*.80+.05,0*a+.018],1),.070,8,1),mixc(A,MILK,.12),.8) if len(shot["people"])<2 else None
        [m.ball(r,(x,y,r*.7),v) for x,y,r,v in((-1.02,-1.02,.075,A),(-.86,-1.10,.045,YOLK),(1.28,-.98,.085,GREEN))]
        m.coil([(.72,-1.12,.03),(.86,-1.02,.035),(.98,-1.14,.03),(1.10,-1.08,.03)],[.022,.030,.030,.018],B)
    m.p.obj("table",st.root)
# ---------- light and camera ----------
def put(o,R=None,at=(0,0,0),s=(1,1,1)): o.matrix_basis=Matrix.LocRotScale(V([float(x) for x in at]),Matrix([[float(x) for x in r] for r in (R if R is not None else np.eye(3))]).to_quaternion(),V([float(x) for x in s]))
def light(shot,w,h):
    """A big soft window from the left on a warm day."""
    sc=bpy.context.scene; sc.render.engine="BLENDER_EEVEE"; e=sc.eevee; e.taa_render_samples=12; e.use_raytracing=False; e.use_fast_gi=True; e.fast_gi_method="AMBIENT_OCCLUSION_ONLY"; e.fast_gi_distance=.55; e.shadow_ray_count=2; e.shadow_step_count=6; sc.render.use_persistent_data=True; sc.render.resolution_x,sc.render.resolution_y=w,h; sc.render.resolution_percentage=100; sc.view_settings.view_transform="Standard"; sc.view_settings.look="None"; sc.render.image_settings.file_format="PNG"; sc.render.image_settings.compression=5
    cut=not shot.get("wall"); sc.render.film_transparent=cut; sc.render.image_settings.color_mode="RGBA" if cut else "RGB"; dark=shot.get("mood")=="problem"
    softbox("window",(-4.2,-4.6,5.4),(0,.2,1.5),2.8,2.8,470 if not dark else 410,(1,.955,.89),True,.7); softbox("bounce",(4.2,-3.4,1.4),(0,0,1.4),3.4,3.4,62,(1,.80,.74),False,.0); softbox("rim",(2.6,2.3,4.2),(0,0,1.9),1.4,1.4,95,(1,.90,.78),False,.5)
    wd=bpy.data.worlds.new("w"); sc.world=wd; wd.sun_threshold=0; g=next(x for x in wd.node_tree.nodes if x.type=="BACKGROUND"); g.inputs[0].default_value=(*(mixc((1,.93,.88),lin(shot.get("wall") or "#F6D3C9"),.35)),1.); g.inputs[1].default_value=.50 if not dark else .44
    if shot.get("still") and shot.get("wall"): table(shot,Ch("set"))
    cam=bpy.data.objects.new("cam",bpy.data.cameras.new("cam")); bpy.context.collection.objects.link(cam); sc.camera=cam; cam.data.sensor_width=36; return cam
def view(cam,shot,people,cut,t):
    """As high as the eyes of a child, a long lens, a slow soft arc."""
    n=len(people); near=cut.get("near"); j=[c["t"] for c in shot["cuts"]].index(cut["t"]); q=1 if (j+int(shot.get("seed",0)))%2 else -1; dt=max(0,t-cut["t"]); go=1-math.exp(-dt*.30); who=cut.get("who",-1)
    if near: o=people[max(0,who)]; c=o["c"]; P,big=(float(v) for v in c.pw); hx=c.hx-o["at"][0]; H=2.12+.80*P+.25*big; x=o["at"][0]+((.27 if n==1 else .17)*c.hold*c.size*(P-big))+hx*.8; z=c.eyez*c.size-.13-.12*P-.22*big; lens=72.; cz=z-.05
    else: x=0. if who<0 or n==1 else people[who]["at"][0]*.3; thing=all(p["c"].thing for p in people); H=(3.7 if thing else 4.45) if n==1 else 5.75; z=(1.22 if thing else 1.62) if n==1 else 1.66; lens=62.; cz=1.25
    H*=1.02-.07*go; d=H*lens/36; a=math.radians(q*(6.5-10*go)); at=A_(x,0,z); e=at+A_(d*math.sin(a),-d*math.cos(a),cz-z); aim(cam,e,at,lens)
    if near and n>1: s=1 if people[1-who]["at"][0]>people[who]["at"][0] else -1; r=people[1-who]["c"].root; r.location.x+=.55*s; r.location.y+=.8
    for ob,wave,at,i in S.get("set",[]): # everything settles like jelly, then breathes
        k=.05*math.exp(-t*5)*math.cos(t*15+i); b=math.radians(wave*1.6*math.sin(TAU*t/4.3+i)) if abs(wave)<10 else math.radians(wave/10*t); sz=1+k; M=Matrix.Translation(V(at))@Matrix.Rotation(b,4,"Y")@Matrix.Diagonal((sz**-.5,sz**-.5,sz,1))@Matrix.Translation(-V(at)); ob.matrix_basis=M
def start(shot): S.clear(); S.update(shot=shot,m={},pm={},pal=(list(shot.get("pal") or ["#E5383B","#FFB86B","#4A1D2F"])+["#FFB86B","#4A1D2F"])[:3])
