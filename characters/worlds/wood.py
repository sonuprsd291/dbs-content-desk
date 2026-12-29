"""World: turned toys. People, living things and a whole toy town from the lathe and the saw, lacquered in rings, painted by brush, in low afternoon sun.
What is hard is built once in make() and place(); act() only rocks, turns and slides it, and paints the face of the moment."""
from stage import *
import kit, numpy as np
TAU=2*math.pi; PI=math.pi
_c={}                                   # materials and pictures of this shot
FRAME={("face",0):(1.94,2.80),("face",1):(2.14,2.75),("face",2):(1.78,2.75),("whole",0):(1.42,3.50),("whole",1):(1.56,3.75),("whole",2):(1.36,3.40),("thing",0):(1.14,3.35),("thing",1):(1.28,3.4),("thing",2):(1.18,3.35)} # stills: the middle and how much is seen
PLACE=""; MANY=1; KIND=0; PAL=["#D3302F","#F8B62D","#2E1C52"]; WOODS=["#C98B4E","#A8683A"]; GAP,TURN,SIDE=.68,12,1.72; BUILT=False; SHOT={}
def start(shot):
    global KIND,PAL,GAP,TURN,SIDE,BUILT,PLACE,MANY,SHOT
    SHOT=shot; PLACE=shot.get("place",""); MANY=len(shot.get("people",[1])); _c.clear(); SWAY.clear(); kit.RESTYLE[0]=restyle; KIND=int(shot.get("kind",0))%3; PAL=list(shot["pal"]); WOODS[:]=list(shot.get("wood") or WOODS)[:2]; BUILT=False
    GAP,TURN,SIDE=((.76,12,1.74),(.70,12,1.62),(.74,13,1.70))[KIND]
# ---------- colours ----------
def lin(c): return np.array(rgb(c)[:3]) if isinstance(c,str) else np.array(c,float)[:3]
def blend(a,b,k): return lin(a)*(1-k)+lin(b)*k
def light_(c,k=.3): return blend(c,(1,1,1),k)
def dark_(c,k=.3): return lin(c)*(1-k)
def lum(c): c=lin(c); return .21*c[0]+.72*c[1]+.07*c[2]
def apart(a,b): a,b=(lin(v)**.45 for v in(a,b)); return float(np.sqrt((((a-b)*(.9,1.2,.7))**2).sum()))
def far(c,*others):
    """The one of these colours that stands out best against c."""
    return max(others,key=lambda q:min(apart(q,c),.75))
IVORY="#FFF3DC"; MAPLE="#EFC993"
# ---------- small repeating pictures: grain, turning marks and what the brush paints ----------
def tile(name,f,N=256):
    """Three inks, or three kinds of marks."""
    if name not in _c:
        y,x=(np.mgrid[0:N,0:N]+.5)/N; im=bpy.data.images.new(name,N,N,is_data=True); px=np.ones((N,N,4),np.float32)
        for i,v in enumerate(f(x,y)): px[...,i]=np.clip(v,0,1)
        im.pixels.foreach_set(px.ravel()); im.update(); _c[name]=im
    return _c[name]
ink=lambda d,k=70:np.clip(.5-d*k,0,1)
def noise(N,fx,wx,fy,wy,seed):
    """Even noise, stretched as asked, that repeats without a seam."""
    r=np.random.RandomState(seed).standard_normal((N,N)); a=abs(np.fft.fftfreq(N)*N); kx,ky=np.meshgrid(a,a); q=np.real(np.fft.ifft2(np.fft.fft2(r)*np.exp(-((kx-fx)/wx)**2-((ky-fy)/wy)**2))); return np.clip(.5+q/(q.std()*5),0,1)
def hand(x,seed=7,k=.03): return (noise(len(x),2,3,2,3,seed)-.5)*k # no brush line is quite straight
def oval(u,v,cx,cy,a,b,rot): c,s=math.cos(rot),math.sin(rot); x,y=(u-cx)*c+(v-cy)*s,-(u-cx)*s+(v-cy)*c; return (np.hypot(x/a,y/b)-1)*min(a,b)
top_=lambda *a:np.maximum.reduce(a)
def p_grain(x,y): N=len(x); return noise(N,26,20,0,1.6,3),noise(N,3.5,3,0,.9,5),noise(N,60,30,0,5,8)
def p_turn(x,y): N=len(x); return noise(N,0,.8,26,20,11),noise(N,0,.7,4,4,12),noise(N,5,5,5,5,13)
def p_groove(x,y): h=abs(np.sin(PI*y*8))**.6; return h,noise(len(x),0,.8,16,9,21),h
def p_comb(x,y): h=abs(np.sin(PI*x*10))**.6; return h,noise(len(x),16,9,0,.8,22),h
def p_wall(x,y): N=len(x); return noise(N,2,3,2,3,31),noise(N,30,24,30,24,32),noise(N,8,6,3,3,33)
rim_=lambda y,w:top_(ink(abs(y-.055+w)-.020,60),ink(abs(y-.945+w)-.020,60)) # two thin lines that close a border
def b_petal(x,y):
    w=hand(x); u=abs(x-.5); a=np.clip((y-.11)/.74,0,1); b=np.clip((y-.11)/.47,0,1); f=lambda hw,t:np.where((y<.11)|(y>.86),1.,(u-hw*np.cos(PI/2*t**1.6)**.75)*.8)
    return ink(f(.46,a)+w),top_(ink(f(.25,b)+w),rim_(y,w)),top_(ink(np.hypot(np.minimum(x,1-x),y-.74)-.075+w),ink(np.hypot(x-.5,y-.70)-.035+w))
def b_dots(x,y): w=hand(x,8); e=np.minimum(x,1-x); return ink(np.hypot(x-.5,(y-.5))-.27+w),top_(ink(np.hypot(x-.5,y-.5)-.10+w),rim_(y,w)),top_(*[ink(np.hypot(e,y-c)-.072+w) for c in(.27,.73)])
def b_zig(x,y): w=hand(x,9); t=1-abs(2*x-1); e=np.minimum(x,1-x); return ink(np.maximum(y-(.13+.55*t),.13-y)*.7+w),top_(ink(abs(y-(.27+.55*t))*.7-.026+w),rim_(y,w)),top_(ink(np.hypot(e,y-.72)-.085+w),ink(np.hypot(x-.5,y-.33)-.075+w))
def b_vine(x,y):
    w=hand(x,10); c=.5+.15*np.sin(TAU*x); d=abs(y-c)-.026; L=[]
    for q in(0,1): cx,cy,r=((.25,.30,.75),(.75,.70,.75+PI))[q]; L+=[oval(x,y,cx-.07,cy,.15,.062,r+.35),oval(x,y,cx+.10,cy-.02*(1-2*q),.13,.055,PI-r-.2)]
    return top_(*[ink(l+w) for l in L]),top_(ink(d+w*.5),rim_(y,w)),top_(*[ink(np.hypot((x-a+.5)%1-.5,y-b)-.055+w) for a,b in((.03,.76),(.53,.24),(.40,.80),(.90,.20))])
def b_dia(x,y): w=hand(x,11); e=np.minimum(x,1-x); return ink((abs(x-.5)/.44+abs(y-.5)/.36-1)*.28+w),top_(ink((abs(x-.5)/.21+abs(y-.5)/.17-1)*.14+w),rim_(y,w)),top_(*[ink(np.hypot(e,y-c)-.07+w) for c in(.20,.80)])
def b_scal(x,y): w=hand(x,12); d=np.hypot((x-.5)/1.05,(y-.10)*.72); return ink(np.maximum(d-.45,.10-y)+w),top_(ink(np.maximum(abs(d-.29)-.035,.10-y)+w),rim_(y,w)),top_(ink(np.maximum(d-.13,.10-y)+w),ink(np.hypot(np.minimum(x,1-x),y-.78)-.06+w))
cell=lambda x,y,cx,cy:((x-cx+.5)%1-.5,(y-cy+.5)%1-.5)
def a_buti(x,y):
    r=g=x*0; w=hand(x,13,.02)
    for cx,cy in((.25,.25),(.75,.75)): u,v=cell(x,y,cx,cy); a=np.arctan2(v,u); q=np.hypot(u,v); r=np.maximum(r,ink(q-(.085+.04*np.cos(5*a))+w)); g=np.maximum(g,ink(q-.032))
    return r,g,top_(*[ink(np.hypot(*cell(x,y,a,b))-.022+w) for a,b in((.75,.25),(.25,.75))])
def a_dots(x,y): w=hand(x,14,.02); return top_(*[ink(np.hypot(*cell(x,y,a,a))-.10+w) for a in(.25,.75)]),x*0,x*0
def a_check(x,y): a=ink(abs((x*2)%1-.5)-.25,24); b=ink(abs((y*2)%1-.5)-.25,24); return a*.5+b*.5,x*0,x*0
def a_stripe(x,y): return ink(abs((x*2)%1-.5)-.16,30),ink(abs((x*2+.5)%1-.5)-.035,30),x*0
def a_ring(x,y): return ink(abs((y*2)%1-.5)-.25,30),x*0,x*0
def a_leaf(x,y): w=hand(x,15,.02); return top_(*[ink(oval(*cell(x,y,a,a),0,0,.15,.060,r)+w) for a,r in((.25,.8),(.75,-.8))]),x*0,top_(*[ink(np.hypot(*cell(x,y,a,b))-.03) for a,b in((.75,.25),(.25,.75))])
PRINT=dict(petal=b_petal,dots=b_dots,zig=b_zig,vine=b_vine,dia=b_dia,scal=b_scal,buti=a_buti,adots=a_dots,check=a_check,stripe=a_stripe,ring=a_ring,leaf=a_leaf)
# ---------- materials ----------
class Mx:
    """A material written in short: every call makes one node and gives back its socket."""
    def __init__(s,name): s.m=bpy.data.materials.new(name); s.t=s.m.node_tree; s.p=next(x for x in s.t.nodes if x.type=="BSDF_PRINCIPLED")
    def set(s,k,v):
        if isinstance(v,bpy.types.NodeSocket): s.t.links.new(v,k)
        elif isinstance(v,(tuple,list,np.ndarray)): v=[float(x) for x in v]; k.default_value=v+[1.0]*(len(k.default_value)-len(v))
        else: k.default_value=v
    def node(s,typ,out=0,ins={},**kw):
        n=s.t.nodes.new(typ)
        for k,v in kw.items(): setattr(n,k,v)
        for k,v in ins.items(): s.set(n.inputs[k],v)
        return n.outputs[out]
    def mix(s,k,a,b,mode="MIX"): return s.node("ShaderNodeMix",2,{0:k,6:a,7:b},data_type="RGBA",blend_type=mode)
    def math(s,op,a,b=0.,c=0.): return s.node("ShaderNodeMath",0,{0:a,1:b,2:c},operation=op)
    def tex(s,im,uv,k): return s.node("ShaderNodeSeparateColor",0,{0:s.node("ShaderNodeTexImage",0,{0:s.node("ShaderNodeVectorMath",0,{0:uv,1:(k,k,k) if not isinstance(k,tuple) else k},operation="MULTIPLY")},image=im,extension="REPEAT")}).node.outputs
    def uv(s): return s.node("ShaderNodeUVMap",uv_map="u")
    def deep(s,c,L,k):
        """Lacquer is a coloured glass: it gets deeper where the form turns away."""
        return s.mix(s.math("MULTIPLY",s.math("POWER",s.node("ShaderNodeLayerWeight",1,{0:.5}),2.2),k),c,L)
    def out(s,**kw):
        for k,v in kw.items(): s.set(s.p.inputs[k.replace("_"," ")],v)
        return s.m
def kept(key,f):
    if key not in _c: _c[key]=f()
    return _c[key]
ky=lambda *c:tuple(np.round(np.concatenate([lin(v) for v in c]),3))
def lac(col,rough=.30,name="lac"):
    """Lacquer pressed on the spinning piece: the colour lies in fine rings under a hard shine."""
    def f():
        g=Mx(name); w=g.tex(tile("turn",p_turn),g.uv(),1.25); L=lin(col); c=g.mix(w[0],L*.86,L*1.06+.004); c=g.mix(g.math("MULTIPLY",w[1],.42),c,L*(.80,.72,.74))
        return g.out(Base_Color=g.deep(c,L*.40,.62),Roughness=rough,Specular_IOR_Level=.35,Coat_Weight=1.,Coat_Roughness=.055,Normal=g.node("ShaderNodeBump",0,{"Strength":.10,"Distance":.004,"Height":w[0]}))
    return kept((name,*ky(col),rough),f)
def bare(col=MAPLE,name="bare",k=1.):
    """Wood without colour, only oiled: the grain runs along the piece."""
    def f():
        g=Mx(name); w=g.tex(tile("grain",p_grain),g.uv(),1.0); L=lin(col); c=g.mix(w[0],L*(1-.24*k),L*1.05); c=g.mix(g.math("MULTIPLY",w[1],.55*k),c,L*(.78,.66,.55)); c=g.mix(g.math("MULTIPLY",g.math("GREATER_THAN",w[2],.70),.28*k),c,L*.55)
        return g.out(Base_Color=c,Roughness=.46,Specular_IOR_Level=.35,Coat_Weight=.30 if name=="bare" else .06,Coat_Roughness=.22,Normal=g.node("ShaderNodeBump",0,{"Strength":.16,"Distance":.004,"Height":w[0]}))
    return kept((name,*ky(col),k),f)
def skin_(col):
    """Stained wood in the tone of the skin, rubbed until it shines softly."""
    def f():
        g=Mx("skin"); w=g.tex(tile("grain",p_grain),g.uv(),.80); L=lin(col); c=g.mix(w[0],L*(.86,.84,.83),L*1.06+.004); c=g.mix(g.math("MULTIPLY",w[1],.34),c,L*(.82,.70,.62))
        return g.out(Base_Color=g.deep(c,L*(.52,.40,.36),.45),Roughness=.36,Specular_IOR_Level=.35,Coat_Weight=.55,Coat_Roughness=.12)
    return kept(("skin",*ky(col)),f)
def paint(col,rough=.34,coat=.55,name="paint",glow=0.,metal=0.):
    return kept((name,*ky(col),rough,glow),lambda:Mx(name).out(Base_Color=lin(col),Roughness=rough,Specular_IOR_Level=.5 if coat else .06,Coat_Weight=coat,Coat_Roughness=.10,Emission_Color=lin(col),Emission_Strength=glow,Metallic=metal))
def brass(col="#E9AE43"): return paint(col,.24,.01,"brass",0.,.86)
def steel(col="#C6CCD6"): return paint(col,.26,.01,"steel",0.,.70)
def bord(pr,ground,i1,i2=None,i3=None,scale=1.,name="bord",shine=1.):
    """A painted pattern under lacquer; for a border one picture is one petal."""
    i2=i1 if i2 is None else i2; i3=i2 if i3 is None else i3
    def f():
        g=Mx(name); u=g.uv(); q=g.tex(tile(pr,PRINT[pr]),u,scale); c=tuple(lin(ground))
        for a,b in zip(q,(i1,i2,i3)): c=g.mix(a,c,lin(b))
        w=g.tex(tile("turn",p_turn),u,.7); c=g.mix(1.,c,g.mix(w[0],(.88,.87,.86),(1.05,1.05,1.05)),"MULTIPLY"); f_=g.math("MULTIPLY",g.math("POWER",g.node("ShaderNodeLayerWeight",1,{0:.5}),2.2),.55); c=g.mix(f_,c,(.46,.42,.44),"MULTIPLY")
        return g.out(Base_Color=c,Roughness=.32,Specular_IOR_Level=.35,Coat_Weight=shine,Coat_Roughness=.06)
    return kept((name,pr,*ky(ground,i1,i2,i3),scale,shine),f)
def carved(col,comb=False,k=.55):
    """Hair: turned or cut in fine grooves, then lacquered."""
    def f():
        g=Mx("hair"); w=g.tex(tile("comb" if comb else "groove",p_comb if comb else p_groove),g.uv(),1.); L=lin(col); c=g.mix(w[0],L*(1-k)+.001,L*1.12+.006); c=g.mix(g.math("MULTIPLY",w[1],.30),c,L*1.35+.012)
        return g.out(Base_Color=c,Roughness=.32,Specular_IOR_Level=.4,Coat_Weight=.9,Coat_Roughness=.09,Normal=g.node("ShaderNodeBump",0,{"Strength":.55,"Distance":.012,"Height":w[2]}))
    return kept(("hair",*ky(col),comb,k),f)
def chalk(col,k=1.):
    """A wall painted by hand: no shine at all."""
    def f():
        g=Mx("chalk"); w=g.tex(tile("wallt",p_wall),g.uv(),.34); L=lin(col); c=g.mix(w[0],L*(1-.13*k),L*(1+.10*k)+.006); c=g.mix(g.math("MULTIPLY",w[2],.30*k),c,L*1.16+.01); return g.out(Base_Color=c,Roughness=.92,Specular_IOR_Level=.12,Normal=g.node("ShaderNodeBump",0,{"Strength":.18,"Distance":.01,"Height":w[1]}))
    return kept(("chalk",*ky(col),k),f)
def restyle(name,col,ask):
    """What stage.py calls cloth, metal or paper is lacquer, brass or painted wood here."""
    if name=="metal": return brass(col) if lum(col)<.62 and lin(col)[2]<.5*lin(col)[0] else steel(col)
    if name in("paper","scr","row","ink","hole","eye","glint"): return paint(col)
    return lac(col)
# ---------- nets of points ----------
_q={}
def quads(R,U,closed=True):
    """The faces of a net with R rows and U columns, and the same faces on the flat picture."""
    k=(R,U,closed)
    if k not in _q:
        n=U if closed else U-1; i=np.arange(R-1)[:,None]; j=np.arange(n)[None]; a,b=i*U+j,i*U+(j+1)%U; F=np.stack([a,b,b+U,a+U],-1).reshape(-1,4); W=n+1; a=i*W+j; _q[k]=(F.astype(np.int32),np.stack([a,a+1,a+1+W,a+W],-1).reshape(-1,4).astype(np.int32))
    return _q[k]
def net(P,T=None,closed=True):
    """One part: rows and columns of points, and where each one lies on the flat picture."""
    P=np.asarray(P,float); R,U=P.shape[:2]; F,G=quads(R,U,closed); W=U+1 if closed else U
    if T is None: T=np.zeros((R,W,2))
    return P.reshape(-1,3),F,np.asarray(T,float).reshape(-1,2),G
def unit(v): return v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-9)
def ropes(C,r,U=8,cap=2,ref=(.13,-1.,.21),flat=1.,sv=1.):
    """Many round bars with round ends at once. C: bar, point, xyz."""
    C=np.asarray(C,float); C=C[None] if C.ndim==2 else C; m,n=C.shape[:2]; r=np.asarray(r,float); r=np.broadcast_to(r[:,None] if r.ndim==1 and len(r)==m and m!=n else r,(m,n)); ref=np.asarray(ref,float)
    T=np.empty_like(C); T[:,1:-1]=C[:,2:]-C[:,:-2]; T[:,0]=C[:,1]-C[:,0]; T[:,-1]=C[:,-1]-C[:,-2]; T=unit(T); N=unit(ref-T*(T@ref)[...,None]); B=np.cross(T,N); a=PI/2*(np.arange(cap)+.25)/cap; b=a[::-1]
    X=np.concatenate([C[:,:1]-T[:,:1]*(r[:,:1]*np.cos(a))[...,None],C,C[:,-1:]+T[:,-1:]*(r[:,-1:]*np.cos(b))[...,None]],1); q=np.concatenate([r[:,:1]*np.sin(a),r,r[:,-1:]*np.sin(b)],1)
    N,B=(np.concatenate([np.repeat(v[:,:1],cap,1),v,np.repeat(v[:,-1:],cap,1)],1) for v in(N,B)); u=TAU*np.arange(U)/U; P=X[:,:,None]+(N[:,:,None]*np.cos(u)[:,None]*flat+B[:,:,None]*np.sin(u)[:,None])*q[:,:,None,None]
    R=n+2*cap; F,G=quads(R,U); k=np.arange(m)[:,None,None]; l=np.concatenate([np.zeros((m,1)),np.cumsum(np.linalg.norm(np.diff(X,axis=1),axis=2),1)],1)*sv
    Tt=np.stack(np.broadcast_arrays((np.arange(U+1)/U*TAU*max(r.mean(),.01))[None,None],l[:,:,None]),-1); return P.reshape(-1,3),(F[None]+k*R*U).reshape(-1,4),Tt.reshape(-1,2),(G[None]+k*R*(U+1)).reshape(-1,4)
def bar(A,B,r,U=8,**q): return ropes(np.stack([np.atleast_2d(np.asarray(A,float)),np.atleast_2d(np.asarray(B,float))],1),r,U,2,**q)
def walk(P,closed=False):
    """A line as a function of 0 to 1 in even steps."""
    P=np.asarray(P,float); P=np.concatenate([P,P[:1]]) if closed else P; d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; return lambda k:np.stack([np.interp(np.asarray(k)*d[-1],d,P[:,i]) for i in range(P.shape[1])],-1)
def spline(P,n=8):
    """A smooth line through the points."""
    P=np.asarray(P,float); a=np.concatenate([2*P[:1]-P[1:2],P,2*P[-1:]-P[-2:-1]]); t=np.linspace(0,1,n,endpoint=False)[None,:,None]; p0,p1,p2,p3=(a[i:len(a)-3+i,None] for i in range(4)); return np.concatenate([(.5*(2*p1+(p2-p0)*t+(2*p0-5*p1+4*p2-p3)*t*t+(3*p1-p0-3*p2+p3)*t**3)).reshape(-1,P.shape[1]),P[-1:]])
def turnm(rot): return np.array((Matrix.Rotation(math.radians(rot[2]),3,'Z')@Matrix.Rotation(math.radians(rot[1]),3,'Y')@Matrix.Rotation(math.radians(rot[0]),3,'X')))
def put(p,at=(0,0,0),rot=None,s=1.):
    if p is None: return None
    P=p[0]*np.asarray(s,float); P=P@turnm(rot).T if rot is not None else P; return (P+np.asarray(at,float),)+tuple(p[1:])
FINE=[1.]
def ringof(U,p=2.):
    """Once around, from the back over the left side: a circle, or a square with round corners (p 7)."""
    t=PI+TAU*np.arange(U)/U; g=lambda v:np.sign(v)*abs(v)**(2/p); return g(np.sin(t)),-g(np.cos(t))
def lathe(P,U=30,p=2.,dy=1.,n=0,soft=0,turn=0.):
    """From the lathe: P gives half width and height from below. n: so many petals of a border go around it."""
    U=max(10,round(U*FINE[0])); Q=np.asarray(P,float); Q=spline(Q,soft) if soft else Q; X,Y=ringof(U,p); r=np.maximum(Q[:,:1],4e-4); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Q,axis=0),axis=1))]; l=np.r_[0,np.cumsum(np.hypot(np.diff(np.r_[X,X[:1]]),np.diff(np.r_[Y,Y[:1]])))]
    u=l/l[-1]*n if n else l*Q[:,0].max(); v=d/d[-1] if n else d; return net(np.stack(np.broadcast_arrays(r*X,r*Y*dy,Q[:,1:2]),-1),np.stack(np.meshgrid(u,v),-1))
def ball(r,U=22,R=14,f=None):
    U,R=max(8,round(U*FINE[0])),max(6,round(R*FINE[0])); r=np.broadcast_to(np.asarray(r,float),3); a=np.linspace(-PI/2,PI/2,R); X,Y=ringof(U); P=np.stack(np.broadcast_arrays(r[0]*np.cos(a)[:,None]*X,r[1]*np.cos(a)[:,None]*Y,r[2]*np.sin(a)[:,None]),-1).copy(); P[0,:,:2]=P[-1,:,:2]=P[0,:,:2]*0; P=f(P) if f else P; return net(P,np.stack(np.meshgrid(np.arange(U+1)/U*TAU*r[0],a*r[2]),-1))
def block(r,b=.03,gr=0,k=4):
    """A sawn block with edges rounded by b. gr 1: the grain runs from side to side, 2: to the back."""
    r=np.asarray(r,float); b=min(b,min(r)*.98); a=(np.arange(k)+.0)/(k-1)*PI/2; t=np.concatenate([a+PI/2*i for i in range(4)])+PI; q=np.repeat([0,1,2,3],k); sx=np.array([-1,-1,1,1.])[q]; sy=np.array([1,-1,-1,1.])[q]; X,Y=np.sin(t),-np.cos(t); e=np.concatenate([-a[::-1],a]); sz=np.r_[-np.ones(k),np.ones(k)]
    P=np.stack(np.broadcast_arrays(sx*(r[0]-b)+b*np.cos(e)[:,None]*X,sy*(r[1]-b)+b*np.cos(e)[:,None]*Y,(sz*(r[2]-b)+b*np.sin(e))[:,None]),-1); c=lambda i:np.concatenate([P[i][None]*np.array([k_,k_,1.]) for k_ in((0.001,.97) if i==0 else (.97,.001))]); P=np.concatenate([c(0),P,c(-1)])
    w=np.concatenate([P,P[:,:1]],1); u=w[...,0]+w[...,1]*.83; v=w[...,2]+w[...,1]*.31; T=np.stack([u,v] if gr==0 else [v+w[...,1]*.4,w[...,0]] if gr==1 else [u,w[...,1]],-1); return net(P,T)
def loop(P,U=48):
    """A closed outline in U even points."""
    return walk(P,True)(np.arange(U)/U)
def ringline(P,n=8):
    """A smooth closed line through the points."""
    P=np.asarray(P,float); return spline(np.concatenate([P[-2:],P,P[:3]]),n)[2*n:(len(P)+2)*n]
def boxline(a,b,e=.3,n=48): t=PI/2+TAU*np.arange(n)/n; g=lambda v:np.sign(v)*abs(v)**e; return np.stack([a*g(np.cos(t)),b*g(np.sin(t))],-1)
def offset(O,k):
    """The outline moved inwards by k."""
    O=np.asarray(O,float); a=np.roll(O,1,0); b=np.roll(O,-1,0); t=unit(b-a); n=np.stack([-t[:,1],t[:,0]],-1); s=np.sign((O[:,0]*np.roll(O[:,1],-1)-np.roll(O[:,0],-1)*O[:,1]).sum()) or 1; return O+n*s*np.asarray(k)
def board(O,th=.04,bev=.012,mid=None,puff=0.,gr=0):
    """A piece from the saw after an outline (x, z) with rounded edges. Its front looks to -y."""
    O=np.asarray(O,float); m=O.mean(0) if mid is None else np.asarray(mid,float); h=th/2; bev=min(bev,h*.98); I=offset(O,bev); f=lambda k:m+(I-m)*k; c=lambda a:(offset(O,bev*(1-math.sin(a))),h-bev*(1-math.cos(a))); row=[]
    S=[(f(.004),h+puff),(f(.45),h+puff*.85),(f(.80),h+puff*.45),(f(.955),h+puff*.10)]+[c(a) for a in(0.,PI/6,PI/3,PI/2)]
    P=[np.stack([q[:,0],np.full(len(O),y),q[:,1]],-1) for q,y in S]+[np.stack([q[:,0],np.full(len(O),-y),q[:,1]],-1) for q,y in S[::-1]]; P=np.stack(P); w=np.concatenate([P,P[:,:1]],1); u,v=w[...,0]+w[...,1]*.6,w[...,2]; return net(P,np.stack([u,v] if not gr else [v,u],-1))
def flatline(O,y): return np.stack([O[:,0],np.full(len(O),y),O[:,1]],-1)
class Bag:
    """Collects parts by material and glues each lot into one object."""
    def __init__(s): s.d={}
    def put(s,m,p):
        if p is not None: s.d.setdefault(m.name,[m,[]])[1].append(p)
        return s
    def make(s,name,on):
        out=[]
        for m,L in s.d.values():
            i=np.cumsum([0]+[len(p[0]) for p in L]); j=np.cumsum([0]+[len(p[2]) for p in L]); out.append(mesh(name,np.concatenate([p[0] for p in L]),np.concatenate([p[1]+k for p,k in zip(L,i)]),m,np.concatenate([p[2] for p in L]),np.concatenate([p[3]+k for p,k in zip(L,j)]),on))
        return out
    def give(s,b,at=(0,0,0),rot=None,k=1.):
        """Puts everything in another bag, somewhere else."""
        [b.put(m,put(p,at,rot,k)) for m,L in s.d.values() for p in L]
def mesh(name,P,F,m,T,G,on):
    me=bpy.data.meshes.new(name); me.vertices.add(len(P)); me.vertices.foreach_set("co",np.asarray(P,np.float32).ravel()); me.loops.add(F.size); me.loops.foreach_set("vertex_index",F.astype(np.int32).ravel()); me.polygons.add(len(F)); me.polygons.foreach_set("loop_start",np.arange(0,F.size,4,dtype=np.int32)); me.uv_layers.new(name="u"); me.uv_layers["u"].uv.foreach_set("vector",np.asarray(T,np.float32)[G.ravel()].ravel()); me.update(calc_edges=True); me.shade_smooth(); me.materials.append(m)
    o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); o.parent=on; return o
def empty(name,on=None,at=(0,0,0)): e=bpy.data.objects.new(name,None); bpy.context.collection.objects.link(e); e.parent=on; e.location=at; return e
class Turned(Ch):
    """What stage.py puts together from boxes and tubes comes out sawn, turned and lacquered."""
    def _part(s,p,m,head): return Bag().put(m,p).make(s.n,s.head if head else s.root)[0]
    def blob(s,c,r,m,e=(1,1),head=False,rot=None,bend=None,seg=(56,32),col=None,sub=0): return s._part(put(block(r,min(r)*.35) if e[0]<.5 and e[1]<.5 else ball(r),tuple(c),rot),m,head)
    def tube(s,pts,rad,m,head=False,res=20): rad=list(rad) if isinstance(rad,(list,tuple)) else [rad]*len(pts); q=spline(np.array([tuple(p)+(r,) for p,r in zip(pts,rad)]),5); return s._part(ropes(q[None,:,:3],q[None,:,3],10,3),m,head)
# ---------- forms with a front ----------
class Front:
    """Whatever has a front at -y that a brush can paint on: y(x, z) is all it needs."""
    def nor(s,x,z): h=.010; gx=(s.y(x+h,z)-s.y(x-h,z))/(2*h); gz=(s.y(x,z+h)-s.y(x,z-h))/(2*h); return unit(np.stack([gx,-np.ones_like(gx),gz],-1))
    def at(s,x,z,push=0.):
        """The place on the front at x, z, lifted a little."""
        x,z=np.broadcast_arrays(np.asarray(x,float),np.asarray(z,float)); p=np.stack([x,s.y(x,z),z],-1); return p+s.nor(x,z)*np.asarray(push)[...,None] if np.any(push) else p
    def inlay(s,O,push=.006,puff=0.,dz=0.,rim=.02,mid=None,dx=0.):
        """A flat shape after an outline, lying on the front like thick paint or a thin plate. dz: slid down so far."""
        O=np.asarray(O,float); m=O.mean(0) if mid is None else np.asarray(mid,float); k=np.array([.004,.40,.72,.90,.97,1.,1.])[:,None,None]; h=np.array([push+puff,push+puff*.93,push+puff*.66,push+puff*.32,push+puff*.10,push*.55,-rim])[:,None]; Q=m+(O-m)*k; P=s.at(Q[...,0],Q[...,1],np.broadcast_to(h,Q.shape[:2])); P[...,2]-=dz; P[...,0]+=dx; w=np.concatenate([Q,Q[:,:1]],1); return net(P,w)
    def strip(s,x,zt,zb,push=.004,R=5,dome=0.):
        """Paint between an upper and a lower line."""
        k=np.linspace(0,1,R)[:,None]; z=zt+(zb-zt)*k; X=np.broadcast_to(x,z.shape); n=len(x); u=np.linspace(-1,1,n); return net(s.at(X,z,push+dome*np.sqrt(np.maximum(0,1-u*u))*np.sin(PI*(.12+.76*k))),np.stack([X,z],-1),False)
    def stroke(s,x,z,r,push=.004,flat=.40,U=8,dz=0.):
        """One stroke of the brush, thick and thin."""
        P=s.at(x,z,push); P[...,2]-=dz; return ropes(P[None],np.broadcast_to(r,(len(P),))[None],U,2,flat=flat)
class Skull(Front):
    """A head: half width, half height and depth; p and m tell how square it is from the front and from above."""
    def __init__(s,rx,rz,d,p=2.,m=2.): a=np.linspace(-PI,PI,721); s.a=a; s.R=(abs(np.cos(a)/rx)**p+abs(np.sin(a)/rz)**p)**(-1/p); s.rx,s.rz,s.d,s.m=rx,rz,d,m
    def rim(s,a): return np.interp((a+PI)%TAU-PI,s.a,s.R)
    def y(s,x,z): q=np.minimum(1,np.hypot(x,z)/s.rim(np.arctan2(z,x))); return -s.d*np.maximum(0,1-q**s.m)**(1/s.m)
    def out(s,d,push=0.):
        """Where the direction d leaves the head."""
        d=unit(np.asarray(d,float)); t=((np.hypot(d[...,0],d[...,2])/s.rim(np.arctan2(d[...,2],d[...,0])))**s.m+(abs(d[...,1])/s.d)**s.m)**(-1/s.m); return d*(t+np.asarray(push))[...,None]
    def net(s,U=56,R=30): az=np.linspace(-180,180,U+1)[:-1][None]; el=np.linspace(-89.5,89.5,R)[:,None]; P=s.out(polar(az,el)); return net(P,np.stack(np.broadcast_arrays(np.radians(np.r_[az[0],180.])[None]*s.rx,np.radians(el)*s.rz),-1))
    def cap(s,front,back,grow=.035,side=0.,lip=.014,R=14,U=56,top=1.,inn=.03):
        """A cap from the lathe that sits on the head. front and back: how high its edge runs, from -1 to 1; side: tilted to one side."""
        f,b=math.asin(front),math.asin(back); F=np.array([0,-math.cos(f),front]); B=np.array([0,math.cos(b),back]); n=np.cross((1.,0,0),B-F); n=unit(n) if n[2]>0 else -unit(n); h=float(n@F); e1=np.array([1.,0,0]); e2=np.cross(n,e1); M=turnm((0,side,0)); n,e1,e2=M@n,M@e1,M@e2
        a0=math.acos(max(-1,min(1,h))); a=np.r_[a0,a0,a0*.985,a0*.95,np.linspace(a0*.90,.012,R)]; g=np.r_[-inn,grow*.35,grow+lip*.75,grow+lip,grow+lip*.30,np.full(R-1,grow)]*1.; t=PI+TAU*np.arange(U)/U; d=n*np.cos(a)[:,None,None]+(e1*np.sin(t)[:,None]-e2*np.cos(t)[:,None]*1.)*np.sin(a)[:,None,None]; g=g*np.where(np.arange(len(a))>5,1+(top-1)*(1-a/a0),1.); P=s.out(d,g[:,None]); T=np.stack(np.meshgrid(np.arange(U+1)/U*TAU*s.rx,(a0-a)*s.rx),-1); return net(P[:, ::-1] if n@np.cross(e1,-e2)<0 else P,T)
def polar(az,el): az,el=np.radians(az),np.radians(el); return np.stack(np.broadcast_arrays(np.sin(az)*np.cos(el),-np.cos(az)*np.cos(el),np.sin(el)),-1)
class Flat(Front):
    """The front of a sawn board."""
    def __init__(s,f): s.f=f
    def y(s,x,z): return np.broadcast_to(-s.f,np.broadcast(x,z).shape)*1.
    def nor(s,x,z): n=np.zeros(np.broadcast(x,z).shape+(3,)); n[...,1]=-1; return n
class Turn(Front):
    """A body from the lathe (p 2) or from the saw (p 7): rows of height and half width."""
    def __init__(s,R,p=2.,dy=1.,n=48,straight=False):
        q=np.asarray(R,float); q=q if straight else walk(spline(q,10))(np.linspace(0,1,n)); s.z,s.r=q[:,0],q[:,1]; s.p,s.dy=p,dy; s.z0,s.z1=s.z[0],s.z[-1]
    def rad(s,z): return np.interp(z,s.z,s.r)
    def ring(s,a,z,push=0.):
        """The place at the angle a (0 is the front, 90 degrees the right of the picture) and the height z."""
        a,z=np.broadcast_arrays(np.asarray(a,float),np.asarray(z,float)); g=lambda v:np.sign(v)*abs(v)**(2/s.p); r=s.rad(z)+push; return np.stack([r*g(np.sin(a)),-s.dy*r*g(np.cos(a)),z],-1)
    def y(s,x,z): r=s.rad(z); return -s.dy*r*np.maximum(0,1-np.minimum(1,abs(x)/r)**s.p)**(1/s.p)
    def band(s,z0,z1,n=0,lip=.016,U=60,step=.045,grow=0.):
        """The piece of this body between two heights, with rounded edges, closed above and below."""
        a=np.linspace(0,PI/2,4); m=max(2,int((z1-z0)/step)); d=a[::-1]; z=np.r_[z0,z0+lip*(1-np.sin(d)),np.linspace(z0+lip,z1-lip,m+2)[1:-1],z1-lip*(1-np.sin(a)),z1]; g=np.r_[0,-lip*(1-np.cos(d)),np.zeros(m),-lip*(1-np.cos(a)),0]; X,Y=ringof(U,s.p); r=s.rad(z)+g+grow; r[0]=r[-1]=.002; P=np.stack(np.broadcast_arrays(r[:,None]*X,r[:,None]*Y*s.dy,z[:,None]),-1)
        l=np.r_[0,np.cumsum(np.hypot(np.diff(np.r_[X,X[:1]]),np.diff(np.r_[Y,Y[:1]])*s.dy))]; d=np.r_[0,np.cumsum(np.hypot(np.diff(z),np.diff(r)))]; u=l/l[-1]*n if n else l*r.max(); v=np.clip((z-z0)/(z1-z0),0,1) if n else d; return net(P,np.stack(np.meshgrid(u,v),-1))
    def hoop(s,z,r=.016,push=.004,U=72,flat=1.,arc=None):
        """A thin ring laid around the body."""
        a=np.linspace(*(arc or (PI,3*PI)),U); return ropes(s.ring(a,z,push)[None],r,8,1,flat=flat)
    def panel(s,f,z0,z1,push=.016,R=14,C=13,puff=.0,gr=0):
        """A thin plate on the front. f(z) gives its left and right edge as parts of the half width there (-1 to 1)."""
        k=np.linspace(0,1,R)[:,None]; u=np.linspace(-1,1,C)[None]; e=np.sign(u)*(1-(1-abs(u))**1.4); z=z0+(z1-z0)*k; a,b=f(z); r=s.rad(z); x=((a+b)/2+(b-a)/2*e)*r; q=np.clip(np.minimum(1-abs(e),np.minimum(k,1-k)*2.6)*9,0,1)**.5; Z=np.broadcast_to(z,x.shape); w=np.stack([x,Z],-1); return net(s.at(np.clip(x,-r*.995,r*.995),Z,push*(q*1.25-.25)+puff*q),w if not gr else w[...,::-1],False)
    def seam(s,f,z0,z1,r=.007,push=.020,inn=.05,n=14):
        """A painted line along the edge of such a plate."""
        z=np.linspace(z0+inn*.45,z1-inn*.45,n); a,b=f(z); w=s.rad(z); t=inn*.45; L=np.stack([a*w+t,z],-1); Q=np.stack([b*w-t,z],-1); m=np.linspace(0,1,9)[1:-1,None]; O=np.concatenate([L[::-1],L[0]*(1-m)+Q[0]*m,Q,Q[-1]*(1-m)+L[-1]*m,L[-1:]]); return ropes(s.at(O[:,0],O[:,1],push)[None],r,6,1,flat=.5)
sorted_=lambda ab:(np.minimum(*ab),np.maximum(*ab))
SWAY=[]
# ---------- moving: a weighted base that rocks for a long time, a head that spins on its peg ----------
def swing(f,z,late=0.):
    """How far a change has come after dt seconds: a soft start, past the goal and back."""
    w=TAU*f; q=w*math.sqrt(1-z*z)
    def S(dt): dt-=late; return 0. if dt<=0 else 1-math.exp(-z*w*dt)*(math.cos(q*dt)+z*w/q*math.sin(q*dt))
    return S
ROCK=swing(1.10,.17); HEAD=swing(1.9,.36,.03); ARM=swing(1.75,.52,.02); HAND=swing(2.1,.32,.07); GAPS=swing(2.5,.30); SPIN=swing(1.62,.75); ROUND=swing(.80,.66,.04)
def flow(o,t,val,S):
    """The value now: every earlier change still swings a little, so nothing ever jumps."""
    K=o["keys"]; last=np.asarray(val(K[0]),float); x=last.copy()
    for k in K[1:]:
        if k["t"]>t+1e-6: break
        y=np.asarray(val(k),float); x=x+(y-last)*S(t-k["t"]); last=y
    return x
STRONG=("happy","shocked","angry")
def changes(o,t):
    """Every change of feeling so far: how long ago, the new one, and to which side the head goes."""
    K=o["keys"]; return [(t-k["t"],k["face"],1 if i%2==0 else -1) for i,(a,k) in enumerate(zip(K,K[1:])) if k["t"]<t-1e-6 and k["face"]!=a["face"]]
def painted(o,t,val):
    """The painted face: it is only painted over while nobody sees it, behind the head or under closed lids."""
    K=o["keys"]; last=np.asarray(val(K[0]),float); x=last.copy()
    for k in K[1:]:
        if k["t"]>t+1e-6: break
        y=np.asarray(val(k),float); a,b=(.08,.13) if k["face"] in STRONG else (.05,.13); x=x+(y-last)*ease((t-k["t"]-a)/b); last=y
    return x
def loud(o,t,wide=1.):
    """The voice now, from the pictures around this one."""
    T=o["talk"]
    if not T: return 0.
    f=t*FPS; i=np.arange(int(f)-4,int(f)+6); w=np.exp(-((i-f)/wide)**2); return float((w*np.array([T[int(j)] if 0<=j<len(T) else 0. for j in i])).sum()/w.sum())
def ik(a,b,l1,l2,out):
    """The elbow, and the wrist where it can really be."""
    d=b-a; n=np.linalg.norm(d)+1e-9; u=d/n; L=(l1+l2)*.995; n2=max(abs(l1-l2)*1.02+.02,min(n,L)); b=a+u*n2; o=out-u*(out@u); o=o/(np.linalg.norm(o)+1e-9); k=(l1*l1-l2*l2+n2*n2)/(2*n2); return a+u*k+o*math.sqrt(max(0,l1*l1-k*k)),b
def frame(at,d,ref=(0,-1.,.05)):
    """A bar that hangs down, turned so that it points along d; its x side looks to ref."""
    z=-unit(np.asarray(d,float)); x=np.asarray(ref,float); x=x-z*(x@z); x=unit(x); y=np.cross(z,x); M=Matrix.Identity(4)
    for i in range(3): M[i][0],M[i][1],M[i][2],M[i][3]=x[i],y[i],z[i],at[i]
    return M
def aside(o,t,shot):
    """In a close shot of one of two people the other steps out of the picture."""
    if o["n"]!=2 or "cuts" not in shot: return 0.
    c=[c for c in shot["cuts"] if c["t"]<=t+1e-6][-1]; return (-1.5,1.5)[o["i"]] if c.get("near") and c["who"]==1-o["i"] else 0.
MOOD=dict( # brow in, out, arch | mouth curve, width, open, wave, aslant | upper lid, slant, lower lid | eye, pupil | blush, teeth, bags
 calm=(.0,-.012,.040,.050,1.,.0,.0,.0,.06,.0,.0,1.,1.,.75,.0,.0),happy=(.045,.030,.050,.085,1.16,.62,.0,.0,.0,.0,.34,1.04,1.06,1.,.0,.0),proud=(.050,.044,.052,.112,1.24,.0,.0,.0,.03,.0,.30,1.02,1.08,1.1,.0,.0),worried=(.066,-.050,.006,-.014,.78,.0,.020,.0,.04,-.16,.0,1.05,.84,.55,.0,.0),
 sad=(.060,-.066,.002,-.058,.84,.0,.0,.0,.26,-.34,.0,1.,1.,.55,.0,.2),angry=(-.078,.050,-.004,-.034,1.04,.42,.0,.0,.26,.46,.10,1.,.90,1.45,1.,.0),shocked=(.104,.086,.046,-.004,.66,1.34,.0,.0,.0,.0,.0,1.26,.60,.45,.0,.0),tired=(.052,-.050,.0,-.040,.58,.78,.0,.0,.70,-.18,.0,1.,1.,.35,.0,1.))
STATE=dict( # left arm, right arm | head: nod, roll, turn | body: forward, aside | gaps under ring, body, head, cap | how wide it circles
 calm=("down","down",(0,-3,0),(0,0),(0,0,0,0),1.1),happy=("up","up",(-6,5,0),(-3,3),(0,0,.045,.0),2.2),proud=("hip","hip",(-8,0,0),(-6,0),(0,0,.055,0),.8),worried=("chin","chin",(5,7,5),(5,-3),(0,0,-.015,0),1.),
 sad=("slack","slack",(10,-8,0),(10,-3),(0,0,-.05,0),.6),angry=("hip","fist",(8,4,0),(8,0),(0,0,-.04,0),1.),shocked=("shock","shock",(-5,0,0),(-7,0),(.045,.055,.15,.10),.5),tired=("limp","limp",(13,13,0),(7,6),(0,0,-.035,0),1.9))
# ---------- the people ----------
BODY0=dict(man=[(0,.24),(.014,.35),(.05,.465),(.12,.575),(.24,.655),(.40,.69),(.56,.672),(.74,.610),(.92,.525),(1.08,.445),(1.22,.380),(1.34,.325),(1.43,.280),(1.48,.24)],woman=[(0,.30),(.014,.42),(.05,.545),(.11,.645),(.18,.690),(.28,.672),(.42,.600),(.60,.500),(.78,.418),(.94,.362),(1.08,.342),(1.20,.352),(1.32,.334),(1.42,.280),(1.48,.235)])
BODY1=dict(man=[(0,.21),(.012,.27),(.04,.305),(.10,.315),(.15,.290),(.20,.275),(.34,.310),(.58,.375),(.84,.405),(1.08,.390),(1.30,.345),(1.50,.290),(1.64,.240),(1.74,.190),(1.78,.155)],woman=[(0,.25),(.012,.325),(.04,.370),(.10,.392),(.18,.380),(.36,.345),(.62,.296),(.88,.254),(1.06,.240),(1.24,.266),(1.42,.298),(1.56,.284),(1.68,.232),(1.76,.180),(1.78,.155)])
class Toy(Turned):
    def __init__(s,name,look,at,turn,scale):
        super().__init__(name,at,turn,scale); s.look=look; s.size=scale; s.thing=bool(look.get("body")); s.wo=bool(look.get("woman")); s.sc=look.get("skin","#B87444"); s.hc=look.get("hairColor","#1B1512"); s.acc=look.get("hatColor",PAL[1]); s.skin=skin_(s.sc); s.line=blend(s.sc,"#2A0E0A",.68)
        s.J=[empty(name+"j%d"%i,s.root) for i in range(3)]; s.head.parent=s.J[2]; s.hat=empty(name+"cap",s.head); s.B=[Bag() for _ in range(3)]; s.hd=Bag(); s.hr=Bag(); s.chain=[]; s.fixed=False
        (s.plush if s.thing else s.person)(); [b.make(name+"b%d"%i,j) for i,(b,j) in enumerate(zip(s.B,s.J))]; s.hd.make(name+"h",s.head); s.hr.make(name+"y",s.hat if not s.fixed else s.head); s.eyez=s.HC; s.poses(); s.things={}
        me=(SHOT.get("people") or [{}]*9)[int(name[1:]) if name[1:].isdigit() else 0]; ks={("phone" if k.get("call") else k.get("prop","")) for k in me.get("keys",[])}|{"phone" if me.get("call") else me.get("prop","")}
        for k in sorted(ks-{"",None}): s.things[k]=Held(k,SHOT.get("accent") or PAL[0],s.J[2],name+k)
    # ----- the body -----
    def person(s):
        L=s.look; w,h,q=L.get("head",[1,1,0]); who="woman" if s.wo else "man"; low=L.get("low","#33415F"); top=L.get("top",PAL[0]); top=top if apart(top,s.sc)>.17 else blend(top,PAL[2],.62); t2=L.get("top2",PAL[1])
        if KIND==0: s.T=[Turn(BODY0[who])]*3; s.cut=(0,.17,.47,1.48); s.arm_=(.355,.335); s.ak=1.; s.sk=Skull(.525*w,.505*h,.485,2/(1-.5*q),2.+q); s.gap=.05; s.f=dict(ex=.205,ez=.030,ew=.152,eh=.126,mz=-.205,jw=.150,jt=.115,zb=-.368,bz=.172,nz=-.078,bl=(.340,-.150,.072),k=1.); s.SZ=1.20; s.foot=.70
        elif KIND==1: s.T=[Turn(BODY1[who])]*3; s.cut=(0,.16,.44,1.78); s.arm_=(.45,.42); s.ak=.84; s.sk=Skull(.385*w,.44*h,.375,2/(1-.5*q),2.+q); s.gap=.09; s.f=dict(ex=.158,ez=.045,ew=.122,eh=.112,mz=-.180,jw=.118,jt=.105,zb=-.340,bz=.152,nz=-.055,bl=(.262,-.125,.058),k=.82); s.SZ=1.50; s.foot=.30
        else:
            W=[(.0,.52,.40,.52),(.44,.475,.88,.475),(.92,.435,1.40,.415)] if not s.wo else [(.0,.59,.44,.48),(.48,.425,.88,.405),(.92,.40,1.40,.385)]; s.T=[Turn([(a,b),(c,d)],7.,.84,straight=True) for a,b,c,d in W]; s.cut=(0,W[0][2],W[1][2],1.40); s.arm_=(.35,.33); s.ak=.98; s.sk=Skull(.445*w,.420*h,.405,4.4+2*q,4.6); s.gap=.075; s.f=dict(ex=.190,ez=.030,ew=.146,eh=.118,mz=-.175,jw=.146,jt=.110,zb=-.335,bz=.162,nz=-.060,bl=(.330,-.130,.064),k=.95); s.SZ=1.20; s.foot=.50
        s.NZ=s.cut[3]; s.HC=s.NZ+s.gap+s.sk.rz-.02; s.SX=float(s.T[2].rad(s.SZ))+.058*s.ak; s.reach=(max(s.sk.rx,s.T[0].r.max())+.04,s.SX+.42)
        s.B[0].put(bare(),lathe([(.002,.05),(.10,.05),(.10,s.NZ-.03),(.002,s.NZ-.03)],16)); s.B[2].put(bare(),lathe([(.002,s.NZ-.10),(.082*s.ak**.5,s.NZ-.10),(.082*s.ak**.5,s.NZ+.42),(.002,s.NZ+.42)],18)); s.hd.put(brass(),put(lathe([(.10,0),(.118,.012),(.118,.036),(.10,.05)],22),(0,0,-s.sk.rz-.012),None,(s.ak,s.ak,1.)))
        g=PAL[0] if apart(PAL[0],top)>.30 else PAL[2]; ln=far(g,PAL[1],t2,IVORY); pr=("petal","vine","zig","dia","scal","dots")[int(sum(map(ord,str(L.get("wear"))+str(L.get("hair")))))%6]
        if KIND<2:
            a,b,c,d=s.cut; T=s.T[0]; s.B[0].put(lac(low),T.band(a,b)); s.B[0].put(brass() if KIND else lac(ln),T.hoop(b-.004,.020,.002)); s.B[1].put(bord(pr,g,ln,IVORY if apart(ln,IVORY)>.2 else PAL[0],PAL[1]),T.band(b+.012,c-.012,n=(14 if KIND==0 else 8),grow=.004)); s.B[2].put(lac(ln),T.hoop(c-.002,.018,.002)); s.shirt=lambda m,n=0:s.B[2].put(m,T.band(c+.010,d,lip=.03))
            s.period=TAU/(14 if KIND==0 else 8)
        else:
            T0,T1,T2=s.T; s.B[0].put(lac(low) if not s.wo else bord(pr,g,ln,IVORY,PAL[1]),T0.band(T0.z0,T0.z1,n=0 if not s.wo else 12,lip=.055)); s.B[0].put(brass(),T0.hoop(.10,.013,.0)) if not s.wo else None; [s.B[i+1].put(lac(ln),lathe([(.002,z-.05),(.30,z-.05),(.315,z-.04),(.315,z+.0),(.30,z+.010),(.002,z+.010)],34)) for i,z in enumerate((T1.z0,T2.z0))]; s.period=TAU; s.shirt=lambda m,n=0:[s.B[i].put(m,s.T[i].band(s.T[i].z0,s.T[i].z1,lip=.05)) for i in(1,2)]
        s.sleeve=dict(up=lac(top),fo=lac(top),cuff=lac(t2)); s.clothes(top,t2,ln); s.arms(); s.headup(); s.hairdo(); s.extras()
    def segs(s,z0,z1):
        """The parts of the body between two heights, each with the bag it belongs to."""
        if KIND<2: return [(max(z0,s.cut[2]+.02),min(z1,s.cut[3]),s.T[2],s.B[2])]
        return [(max(z0,T.z0+.045),min(z1,T.z1-.03),T,b) for T,b in((s.T[1],s.B[1]),(s.T[2],s.B[2])) if min(z1,T.z1)-max(z0,T.z0)>.09]
    def H(s,h): return s.cut[2]*(KIND<2)+s.cut[1]*(KIND==2)+(s.cut[3]-(s.cut[2] if KIND<2 else s.cut[1]))*h # 0 to 1 from the hem of the shirt to the neck
    def plate(s,m,f,h0,h1,push=.016,line=None,gr=0,r=.0065,**q):
        for a,b,T,bag in s.segs(s.H(h0),s.H(h1)):
            g=lambda z:tuple(np.broadcast_to(np.asarray(v,float),np.shape(z)) for v in f((z-s.H(0))/(s.H(1)-s.H(0)))); bag.put(m,T.panel(g,a,b,push,gr=gr,**q))
            if line is not None: bag.put(line,T.seam(g,a,b,r,push+.004))
    def dot(s,m,u,h,r,push=.02,flat=.55):
        """A button, a bead, a painted dot: on the shirt at u (-1 to 1) and the height h."""
        z=s.H(h)
        for a,b,T,bag in s.segs(z-.05,z+.05):
            if a-.03<=z<=b+.03: p=T.at(u*T.rad(z),z,push*.5); n=T.nor(np.array(u*float(T.rad(z))),np.array(z)); X=unit(np.cross((0,0,1.),n)); M=np.stack([X,-n,np.cross(n,X)],1); q=ball((r,r*flat,r),14,9); bag.put(m,(q[0]@M.T+p,)+tuple(q[1:])); return
    def along(s,m,U,h,r,push=.02,flat=.6,n=20):
        """A cord or a painted line over the shirt through points u, h."""
        P=spline(np.stack([U,h],-1),n//(len(U)-1)) if len(U)>2 else np.linspace((U[0],h[0]),(U[1],h[1]),n)
        for a,b,T,bag in s.segs(s.H(P[:,1].min()),s.H(P[:,1].max())):
            z=s.H(P[:,1]); k=(z>=a-.02)&(z<=b+.02)
            if k.sum()>1: bag.put(m,ropes(T.at(P[k,0]*T.rad(z[k])*.998,z[k],push)[None],r,8,2,flat=flat))
    def collar(s,m,r=.045,z=0.,g=.0): s.B[2].put(m,s.T[2].hoop(s.NZ-.03+z,r,g) if KIND<2 else put(ropes(s.T[2].ring(np.linspace(PI,3*PI,64),s.NZ-.02,-.10+g)[None],r,10,1),(0,0,z)))
    def clothes(s,top,t2,ln):
        L=s.look; k=L.get("wear","tee"); S=s.sleeve; white=IVORY; line=lac(ln); C=np.concatenate; vee=lambda w,h0:(lambda h:(-w*np.clip((h-h0)/(1-h0),0,1)**.85-.002,w*np.clip((h-h0)/(1-h0),0,1)**.85+.002))
        cuffs=lambda c:S.update(cuff=lac(c)); buttons=lambda m,hs,u=0.,r=.030,push=.03:[s.dot(m,u,h,r,push) for h in hs]
        if k=="tee":
            s.shirt(lac(top)); st=far(top,t2,PAL[1],IVORY,PAL[2]); [bg.put(lac(c),T.band(a,b_,grow=.007,lip=.006)) for a,b_,c,T,bg in((1.04,1.20,st,s.T[2],s.B[2]),(1.235,1.275,white,s.T[2],s.B[2]),(.62,.70,white,s.T[1],s.B[1]))] if KIND==2 else [s.B[2].put(lac(c),s.T[2].band(s.H(a),s.H(b),grow=.006,lip=.006)) for a,b,c in((.40,.56,st),(.62,.67,white))]
            s.collar(lac(st),.040); S.update(fo=s.skin,cuff=None,ring=lac(st))
        elif k=="shirt":
            c2=blend(top,far(top,IVORY,PAL[2]),.42); s.shirt(bord("check",top,c2,scale=2.0,name="cloth")); s.plate(lac(light_(top,.35)),lambda h:(-.095+0*h,.095+0*h),.0,.93,.012); buttons(lac(white),(.12,.34,.56,.78),0.,.026,.026); cuffs(light_(top,.35)); s.wings(lac(light_(top,.35)),.36,.80)
            S.update(up=bord("check",top,c2,scale=2.0,name="cloth"),fo=bord("check",top,c2,scale=2.0,name="cloth")); s.plate(lac(top),lambda h:(.24+0*h,.56+0*h),.50,.70,.014,line)
        elif k=="hoodie":
            s.shirt(lac(top)); a=np.linspace(PI,3*PI,56); T=s.T[2]; up=(1-np.cos(a-TAU))/2; P=T.ring(a,s.NZ-.05,.05); P[:,2]+=.17*up; P[:,1]+=.05*up; s.B[2].put(lac(top),ropes(P[None],(.085+.045*up)[None]*s.ak**.5,12,1)); s.collar(lac(dark_(top,.35)),.03,.03,-.03)
            [s.along(lac(white),(q*.26,q*.27),(.86,.55),.014,.030) for q in(-1,1)]; [s.dot(lac(PAL[1]),q*.27,.52,.036,.036,.9) for q in(-1,1)]; s.plate(lac(top),lambda h:(-.60+.55*np.clip(h-.16,0,1)*1.5,.60-.55*np.clip(h-.16,0,1)*1.5),.05,.36,.026,lac(far(top,white,PAL[1]))); cuffs(far(top,t2,PAL[1])); s.heart(lac(PAL[1]),.38,.66,.075)
        elif k=="apron":
            s.shirt(bord("adots",top,light_(top,.6),scale=2.6,name="cloth")); f=lambda h:(-np.interp(h,[0,.42,.50,.56,.86],[.80,.80,.70,.46,.40]),np.interp(h,[0,.42,.50,.56,.86],[.80,.80,.70,.46,.40])); al=far(t2,PAL[1],PAL[0],IVORY); s.plate(lac(t2),f,.02,.86,.024,lac(al),r=.009); [s.along(lac(t2),(q*.36,q*.44,q*.50),(.85,.93,1.),.020,.026) for q in(-1,1)]; [s.dot(brass(),q*.37,.83,.028,.04) for q in(-1,1)]
            s.plate(bord("petal" if KIND else "vine",PAL[0],PAL[1],IVORY,PAL[1],scale=(7.,1.),name="pock") if False else lac(PAL[0]),lambda h:(-.34+0*h,.34+0*h),.13,.36,.036,lac(PAL[1])); s.flower((0,.245),.062,PAL[1],IVORY,.048); s.heart(lac(PAL[0]),0.,.70,.075,.034); S.update(up=bord("adots",top,light_(top,.6),scale=2.6,name="cloth"),cuff=lac(far(top,t2,PAL[0]))); s.wings(lac(light_(top,.25)),.34,.88); S["fo"]=s.skin; S["ring"]=S["cuff"]; S["cuff"]=None
        elif k in("jacket","coat"):
            s.shirt(lac(top)); h0=.40 if k=="jacket" else .30; s.plate(lac(white if k=="jacket" else t2),vee(.52,h0),h0,1.,.010,R=16); ed=light_(top,.16); f=lambda q:(lambda h:tuple(sorted_((q*vee(.52,h0)(h)[1],q*(vee(.52,h0)(h)[1]+np.interp(h,[h0,h0+.10,.74,.80,1.],[.03,.15,.32,.20,.10])))))); [s.plate(lac(ed),f(q),h0,.99,.028,lac(far(top,t2,PAL[1])),R=18,C=7) for q in(-1,1)]
            if k=="jacket": tie=far(white,t2,PAL[0]); s.plate(lac(tie),lambda h:(-np.interp(h,[h0+.04,h0+.14,.84,.90],[.01,.125,.07,.10]),np.interp(h,[h0+.04,h0+.14,.84,.90],[.01,.125,.07,.10])),h0+.05,.90,.022); s.dot(lac(tie),0,.92,.048,.03,.8); buttons(brass(),(.12,.27),0.,.032); s.wings(lac(white),.34,.86); s.plate(lac(PAL[1]),lambda h:(.44+0*h,.68+0*h),.62,.68,.032,R=5,C=5); cuffs(white)
            else: [buttons(brass(),(.06,.17),q*.20,.030) for q in(-1,1)]; s.along(lac(dark_(top,.4)),(-.96,-.5,0,.5,.96),(.245,.235,.232,.235,.245),.026,.012,.5) if KIND<2 else None; cuffs(blend(top,"#F0C890",.45)); s.collar(lac(ed),.050,.0,.0)
        elif k=="kurta":
            c2=far(top,t2,PAL[1],IVORY); s.shirt(bord("buti",top,c2,light_(c2,.5),scale=2.1,name="cloth")); s.plate(bord("dia",c2,top,IVORY,scale=(4.4,1.),name="plk") if False else lac(c2),lambda h:(-.155+0*h,.155+0*h),.30,.99,.016,lac(PAL[2] if apart(PAL[2],c2)>.3 else top)); buttons(lac(top),(.40,.54,.68,.82),0.,.034,.034); s.collar(lac(c2),.040); cuffs(c2)
        elif k=="drape":
            c2=far(top,t2,PAL[1],IVORY); s.shirt(bord("buti",top,c2,light_(c2,.5),scale=2.1,name="cloth")); s.sash(c2,top); s.collar(lac(c2),.034); S.update(up=lac(c2),fo=s.skin,cuff=None,ring=lac(PAL[0]),bangles=1)
        else: s.shirt(lac(top)); s.collar(lac(t2))
        if s.wo: S["bangles"]=1
    def wings(s,m,w,h):
        """A shirt collar: two leaves cut from thin wood."""
        for q in(-1,1): s.plate(m,lambda z,q=q:tuple(sorted_((q*np.interp(z,[h,.97,1.],[w*.62,.03,.05]),q*np.interp(z,[h,h+.05,1.],[w*.72,w*1.02,w*1.5])))),h,.995,.034,R=8,C=6)
    def heart(s,m,u,h,r,push=.03):
        O=loop(np.array([(0,-.085),(.055,-.035),(.090,.02),(.082,.066),(.045,.080),(0,.045),(-.045,.080),(-.082,.066),(-.090,.02),(-.055,-.035)])*r/.09,30); z=s.H(h)
        for a,b,T,bag in s.segs(z-.06,z+.06):
            if a-.04<=z<=b+.04: bag.put(m,T.inlay(O+(u*float(T.rad(z)),z),push,.006,mid=(u*float(T.rad(z)),z))); return
    def flower(s,c,r,c1,c2,push=.03):
        for i in range(6): a=i*TAU/6; s.dot(lac(c1),c[0]+math.sin(a)*r*.62/float(s.T[2].rad(s.H(c[1]))),c[1]+math.cos(a)*r*.62/(s.H(1)-s.H(0)),r*.40,push,.4)
        s.dot(lac(c2),c[0],c[1],r*.34,push+.012,.5)
    def sash(s,c,top):
        """The end of the drape: a broad painted board that winds from the hip over the shoulder."""
        n=36; k=np.linspace(0,1,n); a=np.radians(np.interp(k,[0,.12,.62,1.],[112,78,-22,-58])); h=np.interp(k,[0,.12,.62,1.],[-.02,.05,.70,1.02]); w=np.interp(k,[0,.3,1.],[.17,.155,.10]); C=9; v=np.linspace(-1,1,C); q=np.clip((1-abs(v))*6,0,1)**.5
        for zz,T,bag in([(None,s.T[2],s.B[2])] if KIND<2 else [(0,s.T[1],s.B[1]),(1,s.T[2],s.B[2])]):
            H=h[:,None]+w[:,None]*v[None]; z=s.H(H); aa=a[:,None]+.10*v[None]; push=.028*(q*1.2-.2)[None]+.010*np.cos(v*PI*3.)[None]*q[None]; lo,hi=(T.z0+.012,T.z1-.004) if KIND<2 else (T.z0+.045,T.z1-.03); zc=np.clip(z,lo,hi); dead=(z<lo-.0)|(z>hi+.0); push=np.where(dead,push-.0,push); P=T.ring(aa,zc,push); bag.put(bord("leaf",c,top,PAL[0] if apart(PAL[0],c)>.3 else IVORY,scale=2.6,name="cloth"),net(P,np.stack([aa*T.r.max(),H],-1),False)); e=[]
            for j in(1,-2): Q=T.ring(aa[:,j],zc[:,j],.034); ok=~dead[:,j]; bag.put(lac(PAL[0] if apart(PAL[0],c)>.3 else PAL[2]),ropes(Q[ok][None],.012,6,2,flat=.6)) if ok.sum()>2 else None
    def arms(s):
        """Turned bars on pegs: shoulder ball, upper arm, elbow bead, forearm, ball hand with a thumb."""
        l1,l2=s.arm_; k=s.ak; S=s.sleeve; p=2. if KIND<2 else 7.; U=22 if KIND<2 else 28; s.arm={}
        for q in(-1,1):
            up,fo,ha=(empty(s.n+n,s.J[2]) for n in("u","f","w")); b=Bag(); b.put(brass(),ball((.050*k,)*3,14,9)); b.put(S["up"],lathe([(.002,.088*k),(.055*k,.075*k),(.086*k,.030*k),(.088*k,-.02*k),(.070*k,-.075*k),(.058*k,-.10*k),(.062*k,-.13*k),(.074*k,-l1*.55),(.066*k,-l1*.80),(.054*k,-l1+.035),(.002,-l1+.035)],U,p)); r=S.get("ring")
            if r: b.put(r,lathe([(.050*k,-l1+.085),(.080*k,-l1+.078),(.084*k,-l1+.055),(.080*k,-l1+.032),(.050*k,-l1+.026)],U,p))
            b.make(s.n+"u",up); b=Bag(); b.put(r or S["cuff"] or S["fo"],ball((.058*k,)*3,16,10) if KIND<2 else block((.052*k,)*3,.018)); b.put(S["fo"],lathe([(.002,-.03),(.050*k,-.035),(.066*k,-l2*.30),(.064*k,-l2*.55),(.047*k,-l2*.93),(.040*k,-l2),(.002,-l2)],U,p))
            if S.get("cuff"): b.put(S["cuff"],lathe([(.050*k,-l2+.095*k),(.077*k,-l2+.088*k),(.082*k,-l2+.060*k),(.077*k,-l2+.030*k),(.045*k,-l2+.024*k)],U,p))
            if S.get("bangles"): [b.put(lac(c),lathe([(.044*k,z+.012),(.066*k,z+.010),(.071*k,z),(.066*k,z-.010),(.044*k,z-.012)],20)) for z,c in((-l2+.125*k,PAL[1]),(-l2+.098*k,PAL[0]),(-l2+.071*k,PAL[1]))] if not S.get("cuff") else [b.put(brass(),lathe([(.040*k,-l2+.022*k),(.060*k,-l2+.018*k),(.060*k,-l2+.002*k),(.040*k,-l2-.002*k)],20))]
            b.make(s.n+"f",fo); b=Bag(); s.hand(b,k); b.make(s.n+"w",ha); s.arm[q]=(up,fo,ha)
        s.joint=np.array([s.SX,0,s.SZ])
    def hand(s,b,k):
        """A ball, a little flat, with a thumb and three cuts for the fingers."""
        m=s.skin; b.put(m,put(ball((.100*k,.076*k,.106*k),24,15),(0,0,-.092*k)) if KIND<2 else put(block((.088*k,.068*k,.096*k),.030*k),(0,0,-.092*k))); b.put(m,ropes(np.array([[(.055*k,-.012*k,-.050*k),(.108*k,-.022*k,-.082*k),(.122*k,-.024*k,-.130*k)]]),np.array([[.034,.033,.028]])*k,10,3)); c=paint(s.line)
        for y in(-1,1): b.put(c,ropes(np.array([[(x*k,y*.0765*k*math.sqrt(max(.05,1-(x/.10)**2-((z+.092)/.106)**2))-y*.0005 if KIND<2 else y*.0685*k,z*k) for z in(-.125,-.150,-.172)] for x in(-.045,-.005,.036)]),.0050*k,5,1))
    # ----- the head -----
    def headup(s):
        sk,f=s.sk,s.f; k=f["k"]; s.hd.put(s.skin,sk.net()); ns=skin_(blend(s.sc,"#A23A22",.22)); p=sk.at(0,f["nz"],.0)
        s.hd.put(ns,put(ball((.046*k,.050*k,.050*k),16,11),p+(0,-.014*k,0)) if KIND==0 else put(ball((.034*k,.062*k,.070*k),16,11,lambda P:P*np.stack([1-.35*np.clip(P[...,2]/.07/k,-1,1)]*2+[1+0*P[...,0]],-1)),p+(0,-.012*k,.006)) if KIND==1 else put(block((.038*k,.040*k,.052*k),.016),p+(0,-.020*k,0)))
        if s.look.get("hair")!="wrap":
            for q in(-1,1): s.hd.put(s.skin,put(lathe([(.002,-.03),(.050*k,-.03),(.070*k,-.010),(.072*k,.018),(.058*k,.032),(.036*k,.020),(.002,.016)],18),(q*(sk.rx+.012),.01,-.015),(0,q*90,0),(1.12,1.,1.)))
        if s.look.get("beard") in("beard","both"): # the sides of the beard; its middle hangs on the jaw
            m=carved(s.hc,True); K=np.linspace(0,1,12)[:,None]
            for q in(-1,1): az=np.linspace(13 if KIND<2 else 17,96 if KIND<2 else 84,20)[None]; e0=np.interp(az,[13,28,42,62,84,96],[-33,-25,-15,-6,5,8]); el=e0+(-64-e0)*K; g=.052*np.clip(np.minimum(K*7+.10,1),0,1)*np.clip((97-az)/9+.15,0,1)**.5; P=sk.out(polar(q*az,el),g-.004); s.hd.put(m,net(P,np.stack(np.broadcast_arrays(np.radians(az)*sk.rx,np.radians(el)*sk.rz),-1),False))
    def cap(s,m,front,back,**q): s.hr.put(m,s.sk.cap(front,back,**q))
    def hairdo(s):
        L=s.look; k=L.get("hair","crop"); sk=s.sk; m=carved(s.hc); X,Z,D=sk.rx,sk.rz,sk.d; u=X/.5; ac=s.acc; B=lambda c,r,mm=m,U=18:s.hr.put(mm,put(ball(np.array(np.broadcast_to(r,3))*u,U,11),c)); top=float(sk.out(np.array([0,0,1.]))[2])
        if k=="crop": s.cap(m,.58,-.52,lip=.004,grow=.030); s.cap(m,.66,.02,grow=.058,side=-13,lip=.003,R=12); [s.hr.put(m,put(ball((.115*u,.050,.052*u),18,11),sk.out(polar(a,e),.028),(0,r,0))) for a,e,r in((-30,38,-24),(-12,43,-12),(7,43,2),(24,38,16))]
        elif k=="side":
            s.cap(m,.68,-.52,side=-9); s.cap(m,.80,.05,grow=.070,side=20,R=10); s.hr.put(m,put(ball((.27*u,.20*u,.105*u),30,16),(-.085*u,-.30*D/.47,top-.045),(-28,-15,8)))
        elif k=="slick":
            s.cap(m,.70,-.52); [s.hr.put(m,put(lathe([(.002,-.088),(.24,-.084),(.325,-.050),(.35,.0),(.325,.050),(.24,.084),(.002,.088)],40),(0,y*D/.47,top+z),(a,0,0),np.array([r,r*.90,1.05])*u)) for y,z,a,r in((-.215,-.085,34,.93),(-.085,-.010,24,1.02),(.065,.020,10,1.),(.215,-.030,-8,.90))]
        elif k=="spark":
            s.cap(m,.60,-.52); T=[(a,b) for a,b in((-62,-12),(-36,-26),(-11,-34),(15,-30),(40,-22),(64,-8),(-48,22),(-16,12),(14,14),(46,24),(0,46))]
            for i,(a,b) in enumerate(T): d=turnm((-b,0,0))@np.array([0,0,1.]); d=turnm((0,a,0))@(turnm((b*-1.,0,0))@np.array([0,0,1.])); p=sk.out(d,.02); l=(.27,.26,.31,.27,.29,.25,.27,.30,.28,.25,.29)[i]*u; rx=math.degrees(math.acos(max(-1,min(1,d[2])))); az=math.degrees(math.atan2(d[1],d[0])); q=put(put(lathe([(.002,-.03),(.100*u,-.03),(.098*u,.02),(.070*u,l*.50),(.038*u,l*.88),(.020*u,l*.97),(.002,l)],14),(0,0,0),(0,rx,0)),(0,0,0),(0,0,az)); s.hr.put(m,put(q,p))
            s.hr.put(lac(ac),sk.cap(.52,-.36,grow=.052,R=3,lip=.02,inn=.0)) if False else None
        elif k=="curly":
            s.cap(m,.56,-.55,grow=.02); n=70; i=np.arange(n)+.5; el=np.degrees(np.arcsin(1-1.75*i/n)); az=(i*137.508)%360-180; keep=el>np.interp(abs(az),[0,40,62,95,180],[36,31,6,-18,-34]); [B(sk.out(polar(a,e),.045),r,U=14) for a,e,r in zip(az[keep],el[keep],np.tile([.118,.100,.126,.108],20))]
        elif k=="bald":
            s.fixed=True; a=np.linspace(66,294,15); [s.hr.put(m,put(ball((.075*u,.066*u,.088*u),14,9),sk.out(polar(v,np.interp(min(v,360-v),[66,90,180],[4,-6,-22])),.022))) for v in a]; s.hd.put(paint(light_(s.sc,.62),.2,1.),sk.stroke(np.linspace(-.24,-.10,8)*u,np.interp(np.linspace(0,1,8),[0,.5,1],[.27,.345,.385])*Z/.49,np.array([.004,.011,.015,.017,.017,.015,.011,.004])*u,.003))
        elif k=="cap":
            s.cap(m,.30,-.52,grow=.022); hc=ac; al=far(hc,PAL[0],PAL[2],IVORY); s.cap(lac(hc),.50,-.16,grow=.062,lip=.012); s.cap(lac(al),.86,.70,grow=.074,R=6); s.hr.put(brass(),put(ball((.042,.042,.034)),(0,.10*0,top+.095)))
            a=np.linspace(-PI,0,25); O=np.concatenate([np.stack([np.cos(a)*.40*u,np.sin(a)*.34*u],-1),np.stack([np.cos(a[::-1])*.36*u,np.sin(a[::-1])*.05*u+.02],-1)]); P=board(loop(O,56),.036,.014); p=sk.out(np.array([0,-math.cos(math.asin(.50)),.50]),.02); s.hr.put(lac(al),put(P,p+(0,.03,.02),(-78+12,0,0)))
        elif k=="turban":
            s.cap(m,.66,-.50,grow=.018); c1=ac; c2=light_(ac,.28); a=np.linspace(PI,3*PI,60)
            for i,(r,z,w,tl,c) in enumerate(((1.05,.50,.104,-6,c1),(1.06,.70,.108,7,c2),(.93,.90,.108,-7,c1),(.66,1.07,.104,6,c2))): P=np.stack([np.sin(a)*X*r*1.,-np.cos(a)*D*r*1.03,z*Z+np.sin(a)*math.tan(math.radians(tl))*X*r+np.cos(a)*(.115-.02*i)],-1); s.hr.put(lac(c),ropes(P[None],w*u,14,1)); s.hr.put(lac(far(c,PAL[0],PAL[2])),ropes((P+unit(P*(1,1,0))*w*u*.93)[None],.011,6,1))
            B((0,0,1.12*Z),(.27,.27,.13),lac(c1),24); p=np.array([0,-D*1.10-.08,.86*Z]); s.hr.put(brass(),put(ball((.080*u,.040,.092*u),20,12),p+(0,-.02,0))); s.hr.put(lac(PAL[0]),put(ball((.046*u,.034,.054*u),16,10),p+(0,-.05,0))); [s.hr.put(lac(c),put(board(loop(np.array([(0,0),(.040,.10),(.034,.19),(0,.255),(-.034,.19),(-.040,.10)])*u*1.05,24),.022,.008),p+(0,.012,.05),(0,g,0))) for g,c in((-30,PAL[0]),(30,PAL[0]),(0,IVORY))]
        elif k=="bun":
            s.cap(m,.62,-.52); s.parting(); B((0,.10,top+.13),(.175,.175,.160),U=28); a=np.linspace(0,TAU,17)[:-1]; [B((math.sin(v)*.165*u,.09-math.cos(v)*.165*u,top+.040),(.040,)*3,lac("#FFFBEE"),12) for v in a]; s.hr.put(brass(),bar((-.27*u,.06,top+.20),(.27*u,.10,top+.10),.013)); B((-.29*u,.06,top+.207),(.036,)*3,lac(PAL[0]),12)
        elif k in("plait","long"):
            s.cap(m,.62,-.52); s.parting()
            if k=="plait":
                p0=sk.out(polar(-78,-16),.05); s.chain=[]; s.pivot=p0; s.chl=[.118*u*(1-.055*i) for i in range(8)]; s.hr.put(lac(ac),put(ball((.075*u,)*3,14,9),p0))
                for i in range(9): e=empty(s.n+"c%d"%i,s.hat); b=Bag(); r=(.094*(1-.06*i))*u; b.put(m if i<7 else lac(PAL[1] if i==7 else PAL[0]),ball((r,r*.92,r*.80),18,11) if i<7 else ball((.052*u,.052*u,.040*u),14,9)) if i<8 else b.put(m,lathe([(.030*u,.03),(.058*u,-.03),(.066*u,-.09),(.050*u,-.125),(.002,-.13)],16)); b.make(s.n+"c",e); s.chain.append(e)
            else:
                az=np.linspace(58,302,56)[None]; q=np.linspace(0,1,15)[:,None]; el0=np.interp(np.minimum(az,360-az),[58,80,180],[34,26,20]); z0=np.sin(np.radians(el0))*Z; base=sk.out(polar(az,0*az+4.),.0); zl=-1.10*Z-.02; z=z0+(zl-z0)*q; g=1.10+.17*q**2.2-.05*(1-q); P=np.stack([base[...,0]*g,base[...,1]*g,z],-1); In=np.stack([base[...,0]*(g-.13),base[...,1]*(g-.13),z+.015],-1); P=np.concatenate([P,P[-1:]*(.965,.965,1)+(0,0,-.028),In[::-1]]); w=np.concatenate([q,1.03+0*q[:1],1.06+(1-q[::-1])*1.])*1.; s.hr.put(carved(s.hc,True),net(P,np.stack(np.broadcast_arrays(np.radians(az)*X*1.15,w*-1.),-1),False)); s.hr.put(lac(ac),sk.cap(.70,.06,grow=.05,R=2,lip=.022,inn=.0)) if False else None
        elif k=="wrap":
            s.fixed=True; m=bord("buti",ac,light_(ac,.62),PAL[1],scale=2.1,name="cloth"); ph=TAU*np.arange(60)/60; ang=np.concatenate([[56,58,60],np.linspace(64,178,18)]); gr=np.concatenate([[-.01,.05,.075],np.interp(ang[3:],[64,100,178],[.075,.070,.055])]); fx=np.array([np.stack([np.sin(np.radians(a))*np.sin(ph),-np.cos(np.radians(a))+0*ph,np.sin(np.radians(a))*np.cos(ph)*1.0],-1) for a in ang]); P=sk.out(fx*(.94,1,1.04),gr[:,None]); s.hr.put(m,net(P,np.stack(np.broadcast_arrays((np.arange(61)/60*TAU*X)[None],(np.radians(ang)*X)[:,None]),-1))); e=P[2]; s.hr.put(lac(far(ac,PAL[1],IVORY)),ropes(np.concatenate([e,e[:1]])[None],.017,8,1)); [s.hr.put(m if i%2 else lac(light_(ac,.18)),lathe([(.002,z-.07),(r-.05,z-.07),(r,z-.035),(r+.012,z),(r,z+.035),(r-.05,z+.06),(.002,z+.06)],40)) for i,(r,z) in enumerate(((.42*u,-Z*.80),(.50*u,-Z*.80-.115)))]
    def parting(s): z=np.linspace(0,1,16); d=np.stack([0*z,-np.cos(z*1.9+.72),np.sin(z*1.9+.72)],-1); s.hr.put(paint(blend(s.sc,s.hc,.35)),ropes(s.sk.out(d,.036)[None],.0085,6,1))
    def extras(s):
        L=s.look; E=L.get("extra") or []; sk,f=s.sk,s.f; X,Z,D=sk.rx,sk.rz,sk.d; k=f["k"]; g=L.get("glasses","none"); T=s.T[2]; nz=s.NZ; ln=PAL[1]
        if "bindi" in E: s.hd.put(lac("#D0202E"),sk.inlay(boxline(.024*k,.024*k,1.,18)+(0,f["ez"]+f["bz"]+.020*k),.004,.012))
        if "earrings" in E:
            for q in(-1,1): p=np.array([q*(X+.045),-.02,-.09*k]); a=np.linspace(0,TAU,22); s.hd.put(brass(),ropes((p+np.stack([0*a+q*.004,np.sin(a)*.038*k,np.cos(a)*.038*k-.03*k],-1))[None],.0095*k,6,1)); s.hd.put(lac(PAL[0]),put(lathe([(.002,.045),(.020,.035),(.040,.0),(.046,-.035),(.030,-.05),(.002,-.052)],14),p+(0,0,-.125*k),None,k))
        if g!="none":
            m=lac("#1C1620",.2,"rimm") if apart(s.sc,"#1C1620")>.35 else brass(); W,H=f["ew"]*1.22,f["eh"]*1.40; ez=f["ez"]+.008; c=1. if g=="round" else .34; F=lambda x,z,q:np.array([x,float(sk.y(np.array(min(abs(x),X*.80)),np.array(z*.6)))-.055-.020*(abs(x)<.12*k),z])
            for q in(-1,1): O=boxline((max(W,H) if g=="round" else W)*1.,(max(W,H) if g=="round" else H)*.98,c,44); P=np.array([F(q*f["ex"]*1.03+a,ez+b,q) for a,b in np.concatenate([O,O[:1]])]); P[:,1]=np.linspace(0,1,45)*0+np.minimum(P[:,1],float(np.percentile(P[:,1],70))); s.hd.put(m,ropes(P[None],.0155*k,8,1)); e=np.array([q*(f["ex"]*1.03+(max(W,H) if g=="round" else W)),P[:,1].max()*.0+float(P[np.argmax(abs(P[:,0])),1]),ez+.03]); s.hd.put(m,bar(e,(q*(X+.030),-.02,ez+.035),.0125*k))
            b=f["ex"]*1.03-(max(W,H) if g=="round" else W); s.hd.put(m,ropes(spline(np.array([(-b-.004,float(sk.y(np.array(.02),np.array(ez)))-.075,ez+.02),(0,float(sk.y(np.array(.0),np.array(ez)))-.085,ez+.040),(b+.004,float(sk.y(np.array(.02),np.array(ez)))-.075,ez+.02)]),5)[None],.0135*k,8,1))
        if "pencil" in E:
            on=s.hd; d=unit(np.array([.46,-.22,.86])); p=np.array([X*.985+.075,-.09,.13*k]); A=p-d*.17*k; Bp=p+d*.21*k; m6=lac("#F2B134"); on.put(m6,bar(A,Bp,.024*k,6)); on.put(bare("#F0D3A2"),ropes(np.array([[Bp,Bp+d*.055*k]]),np.array([[.022,.006]])*k,8,1)); on.put(paint("#26212C"),ropes(np.array([[Bp+d*.045*k,Bp+d*.066*k]]),np.array([[.008,.002]])*k,6,1)); on.put(steel(),bar(A-d*.02*k,A,.025*k)); on.put(lac("#E86A7A"),bar(A-d*.045*k,A-d*.02*k,.024*k))
        if "headphones" in E:
            a=np.linspace(-1.42,1.42,30); c=far(s.hc,PAL[1],IVORY); s.hr.put(lac(c),ropes(np.stack([np.sin(a)*(X+.095),0*a+.02,np.cos(a)*(Z+.115)-.01],-1)[None],.030*k,10,2,flat=1.5))
            for q in(-1,1): s.hd.put(lac(c),put(lathe([(.002,.0),(.105,.0),(.125,.02),(.125,.055),(.10,.075),(.002,.075)],26),(q*(X+.045),.02,-.01),(0,q*90,0),(k,k,1.))); s.hd.put(lac(PAL[0] if apart(PAL[0],c)>.3 else PAL[2]),put(lathe([(.002,.07),(.066,.072),(.070,.090),(.050,.100),(.002,.102)],22),(q*(X+.045),.02,-.01),(0,q*90,0),(k,k,1.)))
        if "scarf" in E:
            c=far(L.get("top",PAL[0]),L.get("top2",PAL[1]),PAL[1],IVORY); r0=float(T.rad(nz-.10)); a=np.linspace(PI,3*PI,60); on=s.B[2]; m=bord("stripe",c,PAL[0] if apart(PAL[0],c)>.3 else PAL[2],IVORY,scale=(3.,1.),name="cloth")
            for z,r,w in((-.045,1.10,.066),(.030,.98,.058)): P=np.stack([np.sin(a)*(r0*r+.02),-np.cos(a)*(r0*r+.02)*T.dy,nz+z-.03+np.cos(a)*.018],-1); on.put(lac(c if z<0 else far(c,PAL[0],PAL[1],PAL[2]) if apart(far(c,PAL[0],PAL[1],PAL[2]),L.get('top',PAL[0]))>.2 else far(c,PAL[1],PAL[2])),ropes(P[None],w*s.ak**.5,12,1))
            on.put(lac(PAL[0] if apart(PAL[0],c)>.3 else PAL[2]),put(ball((.075,.055,.070),16,10),T.at(.30*r0,nz-.10,.045)+(0,-.01,0))); t2=lambda h:(.16+0*h+.02,.52+0*h+.02); s.plate(lac(c),t2,.44,.90,.040); [s.plate(lac(PAL[0] if apart(PAL[0],c)>.3 else PAL[2]),t2,a,b,.047,R=5) for a,b in((.50,.53),(.57,.60))]
        if "lanyard" in E:
            [s.along(lac(ln),(q*.50,q*.26,q*.03),(.97,.72,.44),.011,.040) for q in(-1,1)]; z=.33; s.plate(paint(IVORY),lambda h:(-.19+0*h,.19+0*h),z-.13,z+.09,.046,paint(PAL[2])); s.plate(paint(PAL[0]),lambda h:(-.14+0*h,.14+0*h),z+.02,z+.06,.054,R=4,C=5); s.plate(paint(blend(IVORY,PAL[2],.35)),lambda h:(-.12+0*h,.10+0*h),z-.075,z-.050,.054,R=4,C=5)
    # ----- the face of this moment, painted by brush; the jaw is a block of its own that slides down -----
    def face(s,b,M,op,blink,gaze,tear=0.):
        sk,f,L=s.sk,s.f,s.look; k=f["k"]; bi,bo,ba,cu,mw,_,wa,sm,lu,sl,ll,es,ps,bl,te,bags=M; wo=s.wo; mz=f["mz"]; op=max(0.,op); n=23; u=np.linspace(-1,1,n); w=f["jw"]*mw; x=u*w; top=mz+k*(cu*(u*u-.42)+wa*np.sin(2.6*PI*u)+.030*sm*u); o=op*f["jt"]; bd=L.get("beard","none"); hairy=bd in("beard","both")
        for q in(-1,1): X,Z,r=f["bl"]; b.put(paint(blend(s.sc,L.get("blush","#E0503C"),min(.80,.52*bl+.06)),.40,.5),sk.inlay(boxline(r,r*.96,1.,28)+(q*X,Z),.0035,.003))
        if o>.004: # what is behind the jaw: dark, a row of teeth, a tongue
            b.put(paint("#3A0B12",.6,.2,"maw"),sk.strip(x*1.03,top+.004*k,top-o-.02*k,.0045,4)); t=np.minimum(o*.62,.036*k)*(1-te)+o*te; e=np.sqrt(np.maximum(0,1-(u*.97)**4)); b.put(paint("#FFF8E8",.25,.8,"teeth"),sk.strip(x*.90,top-.002*k,top-.002*k-t*(.55+.45*e),.0085,3)); 
            if te<.5: tz=top[n//2]-o; h=min(.045*k,o*.50); v=np.linspace(-1,1,13); b.put(paint("#E2475A",.3,.7,"tongue"),sk.strip(v*w*.62,np.interp(v*.62,u,top)-o+h*(1-v*v)**.6,np.interp(v*.62,u,top)-o-.02*k,.0075,4))
            if te>.4 and o>.02: c=paint("#6B2A2A",.5,.2); [b.put(c,sk.stroke(np.array([a,a,a])*w,np.interp(a,u,top)-np.array([.10,.5,.92])*o,.0042*k,.0100,.5,5)) for a in(-.6,-.3,0,.3,.6)]; b.put(c,sk.stroke(x[2:-2],top[2:-2]-o*.5,.0042*k,.0100,.5,5))
        jm=carved(s.hc,True) if hairy else s.skin; th=np.linspace(0,PI,25)[1:-1]; zb=f["zb"]-(.26*k if hairy else 0.); J=Chin(sk,-.30*sk.rz/.49 if not hairy else -.26*sk.rz/.49); ww=w*np.interp(np.sin(th),[0,.5,1.],[1.,1.02,.98]) if not hairy else w*np.interp(np.sin(th),[0,.35,.75,1.],[1.05,1.24,1.02,.82]); zc=top[-1]; g=lambda v,p:np.sign(v)*abs(v)**p
        low=np.stack([ww*g(np.cos(th),.62 if not hairy else .85),np.interp(np.cos(th),[-1,1],[top[0],top[-1]])+(zb-zc)*np.sin(th)**(.62 if not hairy else .80)],-1); O=np.concatenate([np.stack([x,top],-1),low]); b.put(jm,J.inlay(O,.024*k if not hairy else .062*k,.004 if not hairy else .020*k,o,.05,(0,(mz+zb)/2-.01)))
        if not hairy: b.put(paint(s.line,.5,.2),ropes((J.at(low[:,0]*1.012,low[:,1]-.004,.004)-(0,0,o))[None],.0060*k,6,1))
        lm=paint(L.get("lip") or ("#B3202F" if wo else blend(s.sc,"#4A0E10",.76)),.28,.8,"lip"); r=(.0185 if s.thing else .0165 if wo else .0115)*k*(.35+.65*np.sqrt(np.maximum(0,1-u**4)))
        cx=np.r_[x[0]-.016*k-.012*k*max(0,cu)/.05,x,x[-1]+.016*k+.012*k*max(0,cu)/.05]; d=.020*k*np.clip(cu/.05,-1,1); cz=np.r_[top[0]+d,top,top[-1]+d]; b.put(lm,sk.stroke(cx,cz,np.r_[.005*k,r,.005*k],.0085 if o>.004 else .027*k,.5))
        if o>.004: b.put(lm,J.stroke(x,top-.004*k,r*(1. if wo else .85),.029*k if not hairy else .066*k,.5,8,o))
        if bd in("moustache","both"):
            for q in(-1,1): X=np.array([.006,.045,.100,.158,.206,.236])*k*(1.12 if KIND!=1 else 1.05); Z=f["nz"]-np.array([.052,.066,.078,.070,.044,.004])*k+np.array([0,0,0,.004,.012,.022])*np.clip(cu/.05,-1,1)*k; X,Z=(np.interp(np.linspace(0,5,16),range(6),v) for v in(X,Z)); b.put(carved(s.hc,True,.35),sk.stroke(q*X,Z,np.interp(np.linspace(0,5,16),range(6),[.018,.030,.034,.026,.015,.005])*k*1.10,.020*k,.62,10))
        for z in(-1,1): s.eye(b,z,lu,sl,ll,es,ps,blink,gaze,bags)
        bm=paint(L.get("brow","#17120F"),.26,.9,"brow"); t=np.linspace(0,1,14); hb=(.0165 if wo else .0245)*k
        for z in(-1,1): xb=f["ex"]+(-.128+.262*t)*k; zb_=f["ez"]+f["bz"]+(bi+(bo-bi)*t+ba*np.sin(PI*t)*1.15-.010)*k; b.put(bm,sk.stroke(z*xb,zb_,hb*np.interp(t,[0,.12,.45,.8,1.],[.55,.90,1.,.62,.16]),.010*k,.55,10))
        if tear>.03: x0,z0=f["ex"]+.050*k,f["ez"]-f["eh"]*.95; p=sk.at(x0,z0-.055*k*tear,.030*k); q=lathe([(.002,.052),(.010,.030),(.028,-.004),(.031,-.020),(.022,-.040),(.002,-.048)],14); b.put(paint("#5CC4F0",.08,1.,"tear"),put(q,p,None,k*tear*1.05))
    def eye(s,b,z,lu,sl,ll,es,ps,blink,gaze,bags):
        """An almond in a bold line; the lid is not a part but only a lower line, as a painter does it."""
        sk,f,L=s.sk,s.f,s.look; k=f["k"]; W=f["ew"]*es**.55; h=f["eh"]*es; u=np.linspace(-1,1,27); c=np.maximum(0,1-u*u); up0=h*c**.70*(1+.06*u)*.62; lo0=-h*c**.80*.50; cl=np.clip(lu-sl*u*.85,0,1); cl=cl+(1-cl)*blink; up=up0*(1-cl)+(lo0+.002)*cl; lo=lo0+(np.maximum(up0*.55-lo0,0))*ll*(1-blink)*c**.4; lo=np.minimum(lo,up-.001); x0,z0=f["ex"],f["ez"]; tilt=.016*k*u*(1-2.1*bags); X=z*(x0+W*u); Z=lambda v:z0+v+tilt; gap=float((up-lo)[13])
        if gap>.010*k:
            b.put(paint(L.get("white","#FFF7E6"),.42,.25,"white"),sk.strip(X,Z(up),Z(lo),.0060,6,.004)); r=.0800*k*ps*es**.35; a=np.linspace(0,TAU,37)[:-1]; gx=gaze[0]*W*.42*z; gz=gaze[1]*h*.42+.006*k; px=gx+r*np.cos(a); 
            def disc(rr,push,m,cx=0.,cz=0.,puff=0.,clip=True):
                xx=gx+cx*z+rr*np.cos(a); zz=gz+cz+rr*1.04*np.sin(a); xx=np.clip(xx,-W*.93,W*.93)
                if clip: zz=np.clip(zz,np.interp(xx,W*u,lo+tilt)+.004*k,np.interp(xx,W*u,up+tilt)-.003*k)
                b.put(m,sk.inlay(np.stack([z*(x0+xx),z0+zz],-1),push,puff,rim=-push*.4))
            disc(r,.0125,paint(L.get("eye","#5A2A12") if not s.thing else blend(L.get("eye","#17120F"),"#5A2A12",.55),.45,.0,"iris")); disc(r*.64,.0145,paint("#120A0A",.45,.0,"pupil")); v=np.clip((gap/k-.05)/.07,0,1)*(1-.5*blink)
            if v>.1: g=paint("#FFFFFF",.2,.8,"glint",1.1); disc(r*.27*v,.0170,g,z*r*.34,r*.40); disc(r*.13*v,.0170,g,-z*r*.36,-r*.36)
        dk=paint("#150D0C",.24,.9,"kohl"); tail=.26 if s.wo else .16; tt=np.linspace(0,1,7)[1:]; ue=np.r_[u,1+tail*tt]; ze=np.r_[Z(up),Z(up)[-1]+(.052 if s.wo else .026)*k*tt**1.2]; re=np.interp(ue,[-1,-.6,.1,.7,1.,1+tail],[.0065,.0125,.0175,.0165,.0135,.0035])*k*(1.12 if s.wo else 1.); b.put(dk,sk.stroke(z*(x0+W*ue),ze,re,.0150,.50)); b.put(dk,sk.stroke(X,Z(lo),np.interp(abs(u),[0,1],[.0082,.0058])*k,.0135,.5))
        m=float(cl[8:19].mean())
        if m>.17: b.put(paint(s.line,.5,.2),sk.stroke(X[3:-2],Z(up0+.020*k)[3:-2],.0058*k*min(1,m*3)*np.sqrt(np.maximum(.05,c[3:-2])),.005,.5))
        if s.wo: [b.put(dk,sk.stroke(z*(x0+W*np.array([a,a+.10,a+.24])),np.interp(a,u,Z(up))+np.array([.004,.030,.050])*k*(1-.75*blink),np.array([.0085,.0065,.0025])*k,.017,.5)) for a in(.42,.72)]
        if bags>.1: b.put(paint(s.line,.5,.2),sk.stroke(X[6:-6],Z(lo0-.030*k)[6:-6],.0060*k*bags,.005,.5))
    # ----- living things -----
    wheels=()
    def plush(s):
        """A thing that lives: turned on the lathe or sawn from a thick board, on a rocking bowl, a tall foot, or a cart with wheels."""
        L=s.look; k=L["body"]; c=s.sc; t2=L.get("top2",PAL[2]); A,H,D=PAL; q=.90 if KIND==1 else 1.; lc=lac(c); s.line=blend(c,"#1C0E16",.72); s.T=[None]*3; s.ak=.92; s.arm_=(.33,.31); ln=far(c,H,A,IVORY); ed=far(t2,A,H,IVORY); b=s.hd; s.B[0].put(bare(),bar((0,0,(.12,.45,.33)[KIND]),(0,0,(.30,.62,.40)[KIND]+.08),.07,14))
        P=dict(drop=[(-.66,.20),(-.64,.32),(-.56,.46),(-.40,.585),(-.18,.64),(.06,.61),(.28,.505),(.50,.355),(.70,.21),(.88,.10),(1.0,.045),(1.05,.004)],pot=[(-.60,.24),(-.57,.36),(-.44,.54),(-.24,.66),(.0,.70),(.22,.64),(.38,.52),(.47,.42),(.52,.395),(.57,.42),(.61,.485),(.655,.50),(.68,.47)],
            bottle=[(-.70,.36),(-.685,.44),(-.64,.475),(-.30,.48),(.14,.48),(.28,.455),(.40,.37),(.49,.25),(.56,.19),(.72,.18)],bulb=[(-.52,.19),(-.46,.225),(-.36,.32),(-.18,.49),(.04,.60),(.26,.62),(.48,.56),(.66,.42),(.77,.27),(.825,.12),(.84,.004)],cup=[(-.56,.28),(-.545,.36),(-.46,.43),(-.25,.52),(.05,.58),(.36,.605),(.52,.615),(.545,.60)]).get(k)
        low={"bulb":-.86,"keycap":-.58,"bar":-.50,"box":-.56,"leaf":-.66}.get(k) or P[0][0]; flat=P is None or KIND==2; s.f=dict(ex=.200*q,ez=.055*q,ew=.150*q,eh=.126*q,mz=-.165*q,jw=.150*q,jt=.115*q,zb=-.330*q,bz=.172*q,nz=-.045*q,bl=(.345*q,-.105*q,.070*q),k=q)
        # the base
        if KIND==0: base=.30; s.foot=.53; T=Turn([(0,.26),(.012,.34),(.05,.43),(.11,.495),(.18,.525),(.25,.525),(.30,.50)]); s.B[0].put(lac(t2),T.band(0,.10)); s.B[0].put(bord("petal",t2,ed,IVORY,H),T.band(.105,.28,n=14,grow=.004)); s.B[0].put(lac(ed),T.hoop(.10,.013,.002)); s.B[0].put(brass(),lathe([(.002,.275),(.40,.275),(.42,.288),(.40,.302),(.002,.305)],40))
        elif KIND==1: base=.62; s.foot=.30; s.B[0].put(lac(t2),lathe([(.002,0),(.36,.0),(.385,.02),(.38,.05),(.30,.085),(.17,.12),(.09,.17),(.075,.24),(.085,.29)],36)); s.B[0].put(bord("scal",t2,ed,IVORY,H),lathe([(.372,.052),(.31,.084),(.20,.115)],40,n=12)); s.B[0].put(lac(ed),lathe([(.06,.285),(.125,.30),(.145,.33),(.125,.36),(.06,.375)],30)); s.B[0].put(lac(t2),lathe([(.075,.37),(.07,.42),(.10,.48),(.19,.54),(.27,.575),(.285,.60),(.27,.62),(.002,.622)],36)); s.B[0].put(brass(),lathe([(.26,.585),(.297,.60),(.26,.615)],36))
        else:
            base=.40; s.foot=.17; s.B[0].put(lac(t2),put(block((.62,.34,.052),.026),(0,0,.335))); s.B[0].put(bord("zig",t2,ed,IVORY,H),put(net(np.array([[(x,y,z) for x in np.linspace(-.60,.60,15)] for y,z in((-.33,.290),(-.348,.294),(-.348,.378),(-.33,.382))]),np.array([[(u,v) for u in range(15)] for v in(0,.03,.97,1)]),False))); s.wheels=[]
            for x in(-.40,.40):
                s.B[0].put(bare(),bar((x,-.40,.17),(x,.40,.17),.026,10))
                for y in(-.40,.40):
                    e=empty(s.n+"o",s.root); w=Bag(); w.put(lac(A if x*y>0 else H),put(lathe([(.002,-.045),(.15,-.045),(.170,-.030),(.170,.030),(.15,.045),(.002,.045)],32),(0,0,0),(90,0,0))); w.put(brass(),put(ball((.042,.04,.042),14,9),(0,-.045,0)))
                    for i in range(6): a=i*TAU/6; w.put(lac(IVORY),put(ball((.026,.014,.026),10,7),(math.sin(a)*.100,-.045,math.cos(a)*.100)))
                    w.make(s.n+"o",e); s.wheels.append((e,(x,y,.17)))
            s.B[0].put(lac(IVORY),ropes(spline(np.array([(-.60,-.18,.33),(-.82,-.34,.22),(-.94,-.60,.035),(-1.02,-.80,.03)]),6)[None],.014,6,2)); s.B[0].put(lac(A),put(ball((.055,)*3,14,9),(-1.03,-.82,.055)))
        # the body: its shape, and a front that can be painted
        z0=base-low*q; s.HC=s.NZ=z0; Z=lambda v:v*q; dm=paint("#5A2B14",.3,.8)
        if P is not None:
            R=np.array([(z*q,r*q*(.97 if KIND==1 else 1)) for z,r in P]); T=Turn(R); s.sk=T; T.rz=.49; T.rx=float(T.r.max()); T.d=T.rx; s.halfw=lambda z:float(T.rad(min(max(z-s.HC,T.z0),T.z1))); th=.46
            if not flat:
                g=lambda m,a,b_,n=0,gr=.005:b.put(m,T.band(Z(a),Z(b_),n=n,grow=gr,lip=.006)); b.put(lc,lathe(np.stack([T.r,T.z],-1),46)); ho=lambda m,z,r=.014:b.put(m,T.hoop(Z(z),r,.003))
            else:
                full=np.concatenate([np.stack([T.r,T.z],-1),np.stack([-T.r,T.z],-1)[::-1]]); b.put(lc,board(loop(full,90),th,.055)); F_=Flat(th/2); F_.rx,F_.rz,F_.d=T.rx,.49,th/2; s.sk=F_
                def g(m,a,b_,n=0,gr=.0):
                    z=np.linspace(Z(a),Z(b_),8); r=T.rad(z)-.012; O=np.concatenate([np.stack([r,z],-1),np.stack([-r,z],-1)[::-1]]); y=-th/2-.004
                    if n: x=np.linspace(-1,1,25)[None]; Q=np.stack(np.broadcast_arrays(x*T.rad(z)[:,None]*.965,y-.008,z[:,None]),-1); b.put(m,net(Q,np.stack(np.broadcast_arrays((x+1)*n/4,np.linspace(0,1,8)[:,None]),-1),False))
                    else: b.put(m,put(board(loop(O,60),.022,.008),(0,y,0)))
                ho=lambda m,z,r=.014:b.put(m,bar((-float(T.rad(Z(z)))+.03,-th/2-.003,Z(z)),(float(T.rad(Z(z)))-.03,-th/2-.003,Z(z)),r,8,flat=.7))
            s.deep=T.rx if not flat else th/2
        else:
            s.deep=.33; W,HH,DD=dict(keycap=(.62,.57,.30),bar=(.70,.50,.32),box=(.60,.56,.46),leaf=(.62,.9,.13))[k]; W,HH=W*q,HH*q; F_=Flat(DD if k!="keycap" else .345); F_.rx,F_.rz,F_.d=W,.49,DD; s.sk=F_; s.deep=F_.f; s.halfw=lambda z:W
        if k=="drop": ho(lac(ln),-.47); ho(lac(IVORY),-.42,.009); b.put(paint("#FFFFFF",.2,.9),s.sk.stroke(np.array([-.40,-.36,-.29,-.20])*q,np.array([.10,.24,.37,.49])*q,np.array([.010,.024,.022,.008]),.008)); b.put(lac(light_(c,.35)),put(ball((.050,.050,.055),14,10),(0,0,Z(1.06))))
        elif k=="pot": g(bord("petal",dark_(c,.35),H,IVORY,H),.32,.46,14); ho(lac(IVORY),.31,.011); ho(lac(H),-.40); ho(lac(IVORY),-.46,.009); g(lac(dark_(c,.35)),.585,.675,0,.012); b.put(dm,lathe([(.002,Z(.672)),(.42*q,Z(.672))],30)) if not flat else None
        elif k=="bottle": g(bord("dia",A,H,IVORY,H),-.62,-.40,12); ho(lac(IVORY),-.39,.011); ho(lac(IVORY),-.63,.011); cp=lathe([(.002,.70),(.205,.70),(.215,.72),(.215,.90),(.19,.935),(.002,.94)],30); b.put(lac(A),put(cp,(0,0,0),None,(q,q*(1 if not flat else .95),q))); [b.put(lac(H),put(lathe([(.19,z-.014),(.228,z),(.19,z+.014)],30),(0,0,0),None,q)) for z in(.755,.865)]
        elif k=="bulb":
            b.put(brass("#C9CDD6"),put(lathe([(.002,-.86),(.10,-.86),(.15,-.80)]+[(r,z) for i in range(4) for r,z in((.195,-.775+.072*i),(.215,-.745+.072*i),(.185,-.715+.072*i))]+[(.19,-.48),(.002,-.47)],30),(0,0,0),None,q)); ho(lac(A),-.44)
            for i,a in enumerate((-78,-46,-15,15,46,78)): d=np.array([math.sin(math.radians(a)),0,math.cos(math.radians(a))]); o_=np.array([0,0,Z(.22)]); b.put(bare(),bar(o_+d*.56*q,o_+d*.80*q,.016,8)); b.put(lac((A,H,IVORY)[i%3]),put(ball((.052,)*3,14,9),o_+d*.84*q))
        elif k=="cup":
            g(bord("petal",ln,A if apart(ln,A)>.25 else D,IVORY,D),.33,.49,14); ho(lac(IVORY),.32,.010); ho(lac(ln),-.40); b.put(dm,lathe([(.002,Z(.50)),(.57*q,Z(.50))],34)) if not flat else None; a=np.linspace(-1.35,1.35,15); hp=np.stack([.54+.25*np.cos(a),0*a,-.02+.26*np.sin(a)],-1)*q; b.put(lac(ln),put(ropes(hp[None],.055,12,2),(0,.10 if flat else .0,0),(0,0,34 if not flat else 0))) if not flat else None
            for x,p in((-.17,0),(.12,2.)): u=np.linspace(0,1,18); b.put(paint("#FFFFFF",.4,.4),ropes(np.stack([x+.055*np.sin(u*6.6+p),0*u,.56*q+u*.42],-1)[None],(.042*(1.1-.65*u))[None],10,2))
        elif k=="keycap":
            sd=lac(blend(c,D,.22)); b.put(sd,put(lathe([(.002,-.30),(.60*q,-.30),(.645*q,-.26),(.645*q,-.02),(.545*q,.27),(.515*q,.300),(.002,.300)],64,5.),(0,0,0),(90,0,0))); b.put(lc,put(board(boxline(.505*q,.505*q,.40,60),.05,.018),(0,-.320,0))); b.put(lac(A),put(board(boxline(.460*q,.460*q,.40,60),.010,.003),(0,-.3445,0))) if False else None; b.put(lac(H),bar((-.34*q,-.350,.40*q),(-.16*q,-.350,.40*q),.022,8,flat=.5)); b.put(lac(A),put(ball((.032,.014,.032),14,8),(.36*q,-.350,.40*q)))
        elif k=="bar":
            b.put(lc,block((W,DD,HH),.17)); O=boxline(W-.105,HH-.095,.42,64); b.put(lac(light_(c,.55)),ropes(np.concatenate([flatline(O,-DD-.004),flatline(O[:1],-DD-.004)])[None],.014,7,1,flat=.6))
            for x,y,z,r,m in((-.40,-.05,.58,.13,IVORY),(-.20,-.02,.62,.085,"#A9DDF5"),(-.30,-.06,.76,.070,"#A9DDF5"),(.34,.0,.55,.075,IVORY),(.45,-.05,.61,.050,"#A9DDF5")): b.put(lac(m),put(ball((r,)*3,18,12),(x*q,y,z*q)))
        elif k=="box":
            wd=bare(c,"bare",.8); b.put(wd,block((W,DD,HH),.030)); [b.put(paint(dark_(c,.45)),bar((-W+.03,-DD-.001,z*q),(W-.03,-DD-.001,z*q),.006,6)) for z in(-.375,.375)]; b.put(lac(A),put(block((.11,.012,.095),.008),(0,-DD-.006,HH-.09))); [b.put(brass(),put(ball((.022,.012,.022),10,7),(x*(W-.06),-DD-.004,z*(HH-.075)))) for x in(-1,1) for z in(-1,1)]
            for t_ in(-1,1): b.put(wd,put(block((.27*q,DD*.96,.020),.010),(t_*(W+.10),0,HH+.17),(0,t_*-58,0))); b.put(lac(H),put(block((.27*q,.10,.022),.010),(t_*(W+.10),0,HH+.17),(0,t_*-58,0)))
            [b.put(lac(m),put(ball((r,)*3,16,11),(x,.0,HH+.04))) for x,r,m in((-.28,.17,A),(.02,.20,H),(.30,.15,IVORY))]
        elif k=="leaf":
            O=ringline(np.array([(0,-.70),(.30,-.58),(.56,-.28),(.63,.05),(.52,.42),(.28,.76),(.03,1.05),(-.03,1.05),(-.28,.76),(-.52,.42),(-.63,.05),(-.56,-.28),(-.30,-.58)]),6)*q; b.put(lc,board(O,DD*2,.055)); v=lac(light_(c,.42)); L2=lambda P_,r:b.put(v,ropes(np.array([[(x*q,-DD-.004,z*q) for x,z in P_]]),r,7,2,flat=.6)); L2([(0,.98),(0,.70),(0,.36)],.017); L2([(0,-.40),(0,-.55),(0,-.66)],.017); [L2([(0,z),(t_*w*.5,z+.10),(t_*w,z+.24)],.012) for z,w in((.42,.30),(.62,.18)) for t_ in(-1,1)]; [L2([(t_*.14,-.52),(t_*.28,-.46),(t_*.42,-.32)],.012) for t_ in(-1,1)]; b.put(bare(WOODS[1]),bar((0,0,-.74*q),(0,0,-.50*q),.05,12)); s.halfw=lambda z:float(np.interp(z-s.HC,[-.7,-.28,.05,.42,.76],[.1,.56,.63,.52,.28]))*q
        s.low_=.55*q; s.SZ=s.HC-.13*q; s.SX=s.halfw(s.SZ)+.050; s.reach=(s.halfw(s.HC)+.10,s.SX+.42)
        s.sleeve=dict(up=lac(t2),fo=lac(t2),cuff=lac(ed)); s.skin=lac(L.get("shoe",IVORY) if apart(L.get("shoe",IVORY),c)>.12 else H); s.arms(); s.skin=lc
    # ----- one moment -----
    def poses(s):
        """Where the hands go, measured from the shoulder peg, for this body."""
        A=sum(s.arm_); T=s.T[2]; LOW=(.30,.44,.36)[KIND] if not s.thing else .72; rb=lambda z:float(s.T[1 if KIND==2 and z<.90 else 2].rad(z)) if not s.thing else s.halfw(z); SX,SZ=s.joint[0],s.joint[2]; sk=s.sk; hz=s.HC; f=s.f; dy=T.dy if T is not None else 1.; N=lambda *v:np.array(v,float); down=rb(SZ-.72*A)+.10*s.ak-SX
        tip=lambda x,y,z:N(x-SX,y,z-SZ)
        s.pose=dict(down=(N(max(.10,down),-.10*A,-.90*A),N(1,.35,0),N(.10,-.12,-1),N(-.3,-1,0)),slack=(N(max(.02,down-.08),-.40*A,-.80*A),N(.8,.5,0),N(0,-.15,-1),N(-1,-.3,0)),limp=(N(max(.05,down-.03),-.24*A,-.88*A),N(.8,.4,0),N(.04,-.10,-1),N(-.6,-1,0)),
            up=(N(.50*A,-.20*A,.80*A),N(1,.1,-.6),N(.32,-.12,1),N(-1,-.1,.2)),shock=(N(.36*A,-.46*A,.62*A),N(1,.0,-.8),N(.10,-.12,1),N(-1,-.2,.1)),hip=(tip(rb(SZ-.58*A)*.93+.03,-.22*rb(SZ-.58*A)-.05,SZ-.58*A),N(1,.45,.15),N(-.72,-.40,-.42),N(-.2,-.3,1)),
            chin=(tip(.185 if not s.thing else .36,-(sk.d+.13 if not s.thing else s.deep+.10),hz-(sk.rz+(.055,.055,.125)[KIND] if not s.thing else s.low_)),N(1,.05,-.9),N(-.36,-.14,.85),N(-.5,.0,-.6)),fist=(N(.62*A,-.40*A,.20*A),N(.7,.2,-1),N(-.05,-.12,1),N(-1,-.3,0)),
            show=(N(.42*A,-.62*A,.02*A),N(1,.35,-.8),N(.10,-.22,1),N(-1,-.2,.1)),call=(tip(sk.rx+(.115 if not s.thing else .16),-.20,hz-.30*s.ak-(0 if not s.thing else .05)),N(1,.1,-.7),N(-.10,.0,1),N(-.6,-.8,0)),
            two=(tip(.245 if not s.thing else .30,-(rb(SZ-LOW)*dy+.30),SZ-LOW),N(1,.25,-.45),N(-.50,-.30,.32),N(0,-.3,1)),talk1=(N(.48*A,-.62*A,-.08*A),N(1,.2,-.7),N(.35,-.35,.9),N(-1,-.4,.4)),talk2=(N(.66*A,-.48*A,-.26*A),N(1,.2,-.6),N(.8,-.35,.45),N(-.4,-.6,1)))
    def live(s,o,t,shot):
        now,was,dt,i=beat(o,t); sd=o["seed"]; say=loud(o,t,.75); talk=min(1,loud(o,t,3.4)*3.2); K=o["keys"]; two=o["n"]>1; C=changes(o,t); face_=lambda k:k["face"]
        M=painted(o,t,lambda k:MOOD[k["face"]]); has=flow(o,t,lambda k:[1. if k.get("prop") and not k.get("call") else 0.,1. if k.get("call") else 0.,1. if k["face"]=="sad" else 0.],GAPS); openm=painted(o,t,lambda k:MOOD[k["face"]][5])
        B=flow(o,t,lambda k:STATE[k["face"]][3],ROCK); G=flow(o,t,lambda k:STATE[k["face"]][4],GAPS); amp=flow(o,t,lambda k:STATE[k["face"]][5],ROCK); H=flow(o,t,lambda k:STATE[k["face"]][2],HEAD)
        # the weighted base: circling, rocking with the voice, a long swing after each change
        w=1.75; beats=math.sin(t*4.6+sd)*talk; pit=B[0]+amp*math.sin(w*t+sd)*.9; rol=(B[1]+amp*math.cos(w*t+sd))*(.75 if two else 1.)+2.0*beats
        for d,fc,q in C: a=(5.5 if fc=="happy" else 3.2 if fc in STRONG else 1.6)*(.6 if two else 1.); rol+=q*a*math.exp(-1.05*d)*math.sin(TAU*1.10*d)*min(1,d/.10)
        yaw=1.5*math.sin(t*.8+sd)+3.0*sum(q*math.exp(-1.6*d)*math.sin(TAU*1.3*d) for d,_,q in C)
        # rings turn the other way round while the head spins, and settle on the same picture
        ring_=sum(-q*(TAU*(1 if fc in STRONG else 0)+s.period*(2 if fc not in STRONG and KIND<2 else 0))*(ROUND(d)-1) for d,fc,q in C); g1,g2,gh,gc=(max(0,v) if j<2 else v for j,v in enumerate(G)); gc=max(0.,gc)+sum(.16*4*x*(1-x) for d,fc,_ in C if fc=="shocked" for x in[(d-.03)/.46] if 0<x<1)
        x,y,z=o["at"]; x+=aside(o,t,shot); s.root.location=(x,y,z); s.root.rotation_euler=(0,0,math.radians(o["turn"]))
        p,r=math.radians(pit),math.radians(rol); Rm=lambda a,b_,c=0.:Matrix.Rotation(c,4,'Z')@Matrix.Rotation(b_,4,'Y')@Matrix.Rotation(a,4,'X'); T_=Matrix.Translation; Rz=lambda a:Matrix.Rotation(a,4,'Z')
        if KIND==0: Rb=s.foot; M0=T_((Rb*r,-Rb*p,Rb))@Rm(p,r,math.radians(yaw))@T_((0,0,-Rb)); J1=M0@T_((0,0,g1))@Rz(ring_); J2=M0@T_((0,0,g1+g2))
        elif KIND==1: e=math.sqrt(p*p+r*r+.0004); c=np.array([s.foot*r/e,-s.foot*p/e,0]); M0=T_(c)@Rm(p*.72,r*.72,math.radians(yaw))@T_(-c); J1=M0@T_((0,0,g1))@Rz(ring_); J2=M0@T_((0,0,g1+g2))
        elif s.thing: # a cart that rolls a little
            Rb=s.foot; dx=1.6*r*.5; z=.37; M0=T_((dx,0,0)); J1=M0; J2=M0@T_((0,0,z+g1+g2))@Rm(p*.5,r*.55)@T_((0,0,-z))
            for e,at in s.wheels: e.matrix_basis=T_((at[0]+dx,at[1],at[2]))@Rm(0,dx/Rb)
        else: # a stack: every block leans a little further than the one below
            a=.42; z1,z2=s.cut[1]+.03,s.cut[2]+.03; M0=Rm(p*a*.35,r*a*.35,math.radians(yaw*.4+2.)); J1=M0@T_((r*.06,-p*.06,z1+g1))@Rm(p*a,r*a,math.radians(-3.-yaw)+ring_)@T_((0,0,-z1)); J2=M0@T_((r*.06,-p*.06,z1+g1))@Rm(p*a,r*a,0)@T_((r*.05,-p*.05,z2-z1+g2))@Rm(p*a*.8,r*a*.8,math.radians(yaw*1.2+1.))@T_((0,0,-z2))
        for e,m in zip(s.J,(M0,J1,J2)): e.matrix_basis=m
        # the head on its peg
        look=o.get("face",0); lean=.45; spin=sum(q*TAU*(SPIN(d)-1) for d,fc,q in C if fc in STRONG); bob=.020*say; nod=H[0]-math.degrees(p)*lean+1.3*math.sin(t*1.1+sd)-2.5*say+has[0]*2; rl=H[1]-math.degrees(r)*lean+1.8*math.sin(t*.9+sd*1.3)-has[0]*3+1.8*beats; yw=H[2]+look+2.2*math.sin(t*.7+sd)-has[0]*3
        for d,fc,q in C:
            if fc not in STRONG: nod+=9*math.sin(PI*min(1,d/.30))**2*(d<.30)
        s.head.matrix_basis=T_((0,0,s.NZ+max(-.055,gh)+bob))@Rm(math.radians(nod),math.radians(rl),math.radians(yw)+spin)@T_((0,0,s.HC-s.NZ)) if not s.thing else Rm(math.radians(nod*.35),math.radians(rl*.35),math.radians(yw*.5)+spin)@T_((0,0,s.HC)); s.hat.location=(0,0,gc)
        # face
        bk=[.5+.5*math.cos(PI*min(1,abs(t-v)/.11)) for v in o["blinks"]]+[math.sin(PI*min(1,d/.24)) for d,fc,_ in C if fc not in STRONG]; bk=max([0]+bk); bk=0 if now["face"]=="shocked" and dt<.8 else bk; op=openm*(1-.80*talk)*(1 if now["face"]!="tired" else .8+.2*math.sin(t*1.5+sd))+say*1.05; gaze=(.22*math.sin(t*.8+sd)+look*.030+has[0]*.55*(1-talk*.6),-.04+.12*math.sin(t*.55+sd)-has[0]*.30*(1-talk*.6)-.35*(now["face"]=="sad")*min(1,dt/.2))
        b=Bag(); s.face(b,M,op,bk,gaze,max(0,has[2])*(1 if now["face"]=="sad" else 0)); b.make(s.n+"f",s.head)
        if s.chain: # a string of beads swings behind the head
            sw=.10*math.sin(1.9*t+sd-.7)-1.1*r*.5+.45*sum(q*math.exp(-1.5*d)*math.sin(TAU*1.2*(d-.08)) for d,fc,q in C if d>.08)*(.5); fw=.10+.6*sum(math.exp(-1.6*d)*math.sin(TAU*1.25*(d-.1)) for d,fc,_ in C if d>.1)*.30; P=np.array(s.pivot,float).copy(); zmin=0
            for j,e in enumerate(s.chain):
                a=-.12+sw*(.25+.16*j); f_=(.62-.12*j if j<5 else .02)*.9+fw*(.2+.12*j); d=unit(np.array([math.sin(a)-.0,-math.sin(f_)*.75,-1.])); P=P+d*(s.chl[min(j,7)]); e.matrix_basis=frame(P,d)
        s.limbs(o,t,talk,beats,has,C); s.hold(o,t,now,was,dt,i,shot)
    def limbs(s,o,t,talk,beats,has,C):
        sd=o["seed"]; a1,a2=s.arm_; two=o["n"]==2; s.wrist={}
        def name(k,q):
            p=k.get("prop")
            if q>0 and (p or k.get("call")): return "call" if k.get("call") else "two" if p in HOLD else "show"
            return "two" if q<0 and p in HOLD and not k.get("call") else STATE[k["face"]][0 if q<0 else 1]
        for q in(-1,1):
            P=s.pose; v=flow(o,t,lambda k:np.r_[P[name(k,q)][0],P[name(k,q)][1]],ARM); h=flow(o,t,lambda k:np.r_[P[name(k,q)][2],P[name(k,q)][3]],HAND); busy=max(has[0],has[1]) if q>0 else flow(o,t,lambda k:1. if k.get("prop") in HOLD and not k.get("call") else 0.,ARM); g=talk*(1-min(1,max(0,busy)))*(.85 if q<0 else .55)
            if g>.004: m=.5+.5*math.sin(t*2.5+sd+(0 if q<0 else 1.7)); a,b=(np.concatenate(P[n]) for n in("talk1","talk2")); c=a*(1-m)+b*m; v=v*(1-g)+c[:6]*g; h=h*(1-g)+c[6:]*g
            inner=two and (q>0)==(o["i"]==0); rel=v[:3]*(q*(.60 if inner and v[0]>.18 else .80 if two and v[0]>.26 else 1),1,1)+(.010*math.sin(t*1.75+sd+q),.012*math.sin(t*1.3+sd),.012*math.sin(t*1.75+sd+q*1.2)); sh=s.joint*(q,1,1); ln=float(np.linalg.norm(rel)); r0,r1=.84*(a1+a2),.975*(a1+a2); rel=rel if ln<=r0 else rel/ln*(r0+(r1-r0)*math.tanh((ln-r0)/(r1-r0))); e,wr=ik(sh,sh+rel,a1,a2,unit(v[3:]*(q,1,1))); hd=unit(h[:3]*(q,1,1)+(.05*math.sin(t*1.6+sd+q),.05*math.sin(t*1.2+sd),0)); th=h[3:]*(q,1,1)
            if abs(unit(th)@hd)>.96: th=th+(0,-.5,.2)
            up,fo,ha=s.arm[q]; up.matrix_basis=frame(sh,e-sh); fo.matrix_basis=frame(e,wr-e); ha.matrix_basis=frame(wr,hd,th); s.wrist[q]=(wr,hd)
    def hold(s,o,t,now,was,dt,i,shot):
        """What the hand shows: turned to the camera and beside the face, never in front of it."""
        p=now.get("prop"); call=now.get("call"); kind="phone" if call else p
        for k,h in s.things.items():
            if k!=kind: h.away()
        if not kind: return
        h=s.things.get(kind) or Held(kind,shot["accent"],s.J[2],s.n+kind)
        first=i==0; same=not first and was.get("prop")==p and bool(was.get("call"))==bool(call); pop=1. if first or same else max(.03,SPIN(dt*1.3)); wr,f=s.wrist[1]; k=s.ak**.35; sw=2.5*math.sin(t*1.4+o["seed"]-.6); since=t-max([0]+[a["t"] for a,b in zip(o["keys"][1:],o["keys"]) if a["t"]<=t+1e-6 and a.get("prop")!=b.get("prop")]); tt=since+(1.2 if since>=t-1e-6 else 0); c=wr+f*.10*s.ak
        zz=1.24 if o["n"]==1 else .92 if p=="mega" and o["i"]==0 else 1.06
        if call: at=c+f*.12+np.array([.018,-.02,.09]); rot=(4,12,58-o["turn"]); z=.98
        elif p in HOLD: l,g=s.wrist[-1]; at=(c+l+g*.10*s.ak)/2+np.array([0,-.05,(LIFT.get(p,.16)-(.15 if s.thing else 0))*k]); rot=(-6,sw*.6,-5-o["turn"]); z=1.04 if not s.thing else dict(house=.60,shop=.60,kitchen=.66).get(p,.76); at=at if not s.thing else np.array([at[0],min(at[1],-s.deep-.17),min(at[2],s.HC-.34*s.f["k"]-z*dict(house=.47,shop=.39,laptop=.35,kitchen=.35).get(p,.20))])
        else: at=c+np.array([.045,-.045,0.045+FOOT.get(p,.28)*zz*k]); rot=(-5,5+sw,-5-o["turn"]); z=zz
        h.show(at,rot,z*k*pop,tt,wr)
class Chin(Front):
    """The front of a head that does not turn under below a certain height: the jaw block is cut straight there."""
    def __init__(s,sk,z): s.sk,s.lowest=sk,z
    def y(s,x,z): return s.sk.y(x,np.maximum(z,s.lowest))
def make(name,look,at=(0,0,0),turn=0,scale=1): return Toy(name,look,at,turn,scale*((.80 if look.get("body") else (.90,.92,.90)[KIND]) if BUILT and MANY==2 else 1))
def act(o,t,st,shot): o["c"].live(o,t,shot)
LIFT=dict(laptop=.20,house=.22,shop=.22,kitchen=.26,gift=.20); FOOT=dict(phone=.26,ring=.26,chat=.26,lockphone=.26,paper=.26,form=.26,report=.26,mail=.17,book=.25,key=.24,lock=.20,money=.15,bottle=.24,mega=.18,cup=.16,clock=.24,star=.25,chart=.22)
# ---------- things in the hand: small wooden toys on a peg ----------
def Mt(at=(0,0,0),rot=(0,0,0),k=1.): return Matrix.Translation(at)@Matrix.Rotation(math.radians(rot[2]),4,'Z')@Matrix.Rotation(math.radians(rot[1]),4,'Y')@Matrix.Rotation(math.radians(rot[0]),4,'X')@Matrix.Diagonal((*((k,)*3 if not isinstance(k,tuple) else k),1.))
def rupee(k,r=.012,y=0.): L=[[(-.42,.5),(.0,.5),(.42,.5)],[(-.42,.24),(.0,.24),(.42,.24)],[(-.40,.5),(-.02,.48),(.17,.36),(.17,.18),(-.02,.05),(-.40,.02)],[(-.40,.02),(-.08,-.25),(.24,-.55)]]; return [ropes(np.array([[(x*k,y,z*k) for x,z in l]]),r,6,2) for l in L]
def heartline(k,n=32): return loop(np.array([(0,-.085),(.055,-.035),(.090,.02),(.082,.066),(.045,.080),(0,.045),(-.045,.080),(-.082,.066),(-.090,.02),(-.055,-.035)])*k/.09,n)
def starline(R,r,n=5): return ringline(np.array([(math.sin(i*PI/n)*(R if i%2==0 else r),math.cos(i*PI/n)*(R if i%2==0 else r)) for i in range(2*n)]),2)
def poly(P,n=48): P=np.asarray(P,float); return loop(P,n)
class Held:
    """One thing for the hand, its front to -y. It is carved once; its moving parts are pieces of their own."""
    def __init__(s,kind,A,on,name):
        s.kind=kind; s.e=empty(name,on); s.b=Bag(); s.parts=[]; s.build(kind,A,PAL[1],PAL[2]); s.b.make(name,s.e); [b.make(name+"m",e) for b,e,_ in s.parts]; s.away()
    def part(s,f): b=Bag(); s.parts.append((b,empty("m",s.e),f)); return b
    def away(s): s.e.scale=(.0001,)*3; s.e.location=(0,0,-60)
    def show(s,at,rot,k,t,wr):
        q=s.shake(t) if s.shake else 0; s.e.location=at; s.e.rotation_euler=[math.radians(v) for v in(rot[0],rot[1]+q,rot[2])]; s.e.scale=(k,)*3
        for _,e,f in s.parts: e.matrix_basis=f(t)
    shake=None
    def peg(s,foot): s.b.put(bare(),bar((0,.0,-foot+.10),(-.040,.040,-foot-.10),.024,10)); s.b.put(brass(),put(lathe([(.002,-.02),(.040,-.02),(.046,0),(.040,.02),(.002,.02)],16),(-.012,.012,-foot-.028)))
    def build(s,kind,A,H,D):
        b=s.b; I_=lac(IVORY); DK=lac("#2A2338"); RD,GN,BL=lac("#DB2F2A"),lac("#1E9E63"),lac("#3C93DC"); AC=lac(A); HC=lac(H); GO=brass(); ls=np.linspace; grow=lambda i:(lambda t:Mt(k=max(.02,back((t-.18-.10*i)/.34))))
        def at_(P,i): return lambda t:Mt(P,k=max(.02,back((t-.18-.10*i)/.34)))
        def C(O,m,y=0.,th=.03,at=(0,0),rot=0,bev=.010,puff=0.,on=None): (on or b).put(m,put(board(O,th,bev,puff=puff),(at[0],y,at[1]),(0,rot,0)))
        def line(P,m,r=.011,on=None,n=0): P=np.asarray(P,float); (on or b).put(m,ropes((spline(P,n) if n else P)[None],r,7,2))
        def knob(at,m,r=.018,on=None,h=1.): (on or b).put(m,put(lathe([(.002,-.012),(r*.8,-.012),(r,0),(r*.96,r*.55*h),(r*.6,r*.95*h),(.002,r*1.05*h)],16),at,(90,0,0)))
        def slab_phone(): C(boxline(.170,.300,.34,44),DK,0,.066,bev=.024); C(boxline(.138,.232,.20,36),paint(IVORY),-.032,.012,(0,.018),bev=.004); knob((0,-.034,-.252),GO,.020)
        def lock(k,on,y=0.): line([(x*k,y,z*k) for x,z in((-.066,.05),(-.068,.13),(-.045,.195),(0,.218),(.045,.195),(.068,.13),(.066,.05))],steel(),.022*k,on,5); C(boxline(.115*k,.098*k,.42,32),RD,y,.095*k,bev=.030*k,on=on); C(boxline(.092*k,.074*k,.40,28),lac("#B8221F"),y-.046*k,.008*k,bev=.003*k,on=on); C(poly([(-.012*k,.0),(-.024*k,.018*k),(-.018*k,.040*k),(0,.048*k),(.018*k,.040*k),(.024*k,.018*k),(.012*k,.0),(.018*k,-.044*k),(-.018*k,-.044*k)],26),paint("#2B0F12"),y-.052*k,.010*k,(0,0),bev=.004*k,on=on); [knob((x*k,y-.048*k,z*k),GO,.009*k,on) for x in(-.082,.082) for z in(-.068,.068)]
        def sheet(m=None): O=np.array([(-.215,-.285),(.215,-.285),(.215,.205),(.135,.285),(-.215,.285)]); C(np.concatenate([ls(O[i],O[(i+1)%5],9)[:-1] for i in range(5)]),paint(IVORY),0,.030,bev=.010); C(poly([(-.040,-.040),(.040,-.040),(-.040,.040)],18),lac(blend(IVORY,"#B98B4E",.35)),-.018,.012,(.175,.245),bev=.004)
        def row(x0,x1,z,m,i,h=.014): p=s.part(lambda t,x0=x0,z=z,i=i:Mt((x0,-.020,z),k=(max(.02,ease((t-.2-.1*i)/.30)),1.,1.))); p.put(m,bar((0,0,0),(x1-x0,0,0),h,8,flat=1.))
        G1,G2=lac("#8FA3C8"),lac("#C9D3E8"); foot=FOOT.get(kind)
        if kind in("phone","ring","chat","lockphone"):
            slab_phone(); s.peg(foot) if kind!="phone" or True else None
            if kind=="phone":
                C(boxline(.118,.026,.4,18),AC,-.042,.012,(0,.205),bev=.004); [C(boxline(.042,.042,.36,20),m,-.044,.018,((i%2)*.110-.055,.115-(i//2)*.108),bev=.007,on=s.part(lambda t,i=i:Mt((0,-.010*math.sin(PI*min(1,max(0,(t-.2-.16*i)/.5))),0)))) for i,m in enumerate((RD,GN,HC,BL,AC,DK))]
            elif kind=="ring":
                p=s.part(lambda t:Mt((0,-.040,.055),k=1+.07*math.sin(t*9))); C(boxline(.088,.088,1.,30),GN,0,.022,bev=.008,on=p); line([(x,-.018,z) for x,z in((-.044,.052),(-.054,.016),(-.026,-.026),(.014,-.054),(.050,-.044))],paint("#FFFFFF"),.0145,p,4); [p.put(paint("#FFFFFF"),put(ball((.021,.012,.026),12,8),(x,-.018,z),(0,a,0))) for x,z,a in((-.040,.050,40),(.044,-.038,-130))]
                C(boxline(.050,.022,.5,18),RD,-.042,.014,(-.062,-.130),bev=.005); C(boxline(.050,.022,.5,18),GN,-.042,.014,(.062,-.130),bev=.005); s.shake=lambda t:3.6*math.sin(t*13)*(.5+.5*math.sin(t*3.1))
                for i in range(2):
                    for q in(-1,1): p=s.part(lambda t,i=i,q=q:Mt((q*.020*math.sin(t*9-1.6*i),0,.03),k=.88+.12*math.sin(t*9-1.6*i))); R_=.225+.070*i; line([(q*R_*math.cos(a),0,R_*1.35*math.sin(a)) for a in ls(-.50,.50,9)],HC,.0165,p)
            elif kind=="lockphone": C(boxline(.112,.028,.4,18),GN,-.042,.012,(0,.200),bev=.004); [C(boxline(.090-.02*(i%2),.013,.6,14),G2,-.041,.010,(-.012*(i%2),.120-.056*i),bev=.004) for i in range(5)]; p=s.part(lambda t:Mt((.010*math.sin(t*12)*math.exp(-((t%2.2)-.9)**2*14),-.082,-.025),k=max(.03,back((t-.22)/.34)))); lock(1.10,p)
            else:
                C(boxline(.112,.028,.4,18),GN,-.042,.012,(0,.202),bev=.004)
                for i in range(4): r=i%2; w=.070 if i!=2 else .054; m=AC if r else G2; x=.034 if r else -.034; p=s.part(at_((x,-.044,.128-.068*i),i)); C(boxline(w,.026,.55,22),m,0,.016,bev=.006,on=p); C(poly([(0,.014),(.020*(1 if r else -1),-.024),(-.014*(1 if r else -1),.0)],14),m,.002,.012,((w-.006)*(1 if r else -1),-.012),bev=.004,on=p)
                p=s.part(at_((.235,-.075,.175),3)); O=np.concatenate([boxline(.130,.092,.62,40)]); C(O,I_,0,.040,bev=.014,on=p); C(poly([(-.02,.02),(.05,.02),(-.045,-.065)],18),I_,0,.034,(-.075,-.075),bev=.010,on=p); C(heartline(.050),RD,-.022,.020,(0,.002),bev=.007,puff=.006,on=p)
        elif kind=="laptop":
            C(boxline(.350,.250,.22,44),DK,.03,.046,(0,.100),bev=.018); C(boxline(.312,.208,.18,40),paint(IVORY),.004,.012,(0,.104),bev=.004); b.put(bare(WOODS[0]),put(board(boxline(.385,.170,.25,40),.044,.016),(0,-.14,-.170),(78,0,0))); b.put(brass(),bar((-.30,-.0,-.148),(.30,-.0,-.148),.020,10))
            for j in range(3): [b.put(HC if (i+j)%4==0 else I_,put(ball((.0165,.0165,.0165),10,7),(-.27+.060*i,-.095-.046*j,-.136-.0100*j))) for i in range(10)]
            C(boxline(.280,.026,.4,24),AC,-.004,.012,(0,.262),bev=.004)
            for i in range(4): h=.050+.026*i; p=s.part(lambda t,i=i:Mt((-.195+.095*i,-.012,-.070),k=(1,1,max(.03,back((t-.2-.1*i)/.34))))); p.put((G1,HC,GN,AC)[i],lathe([(.002,0),(.030,0),(.033,.01),(.033,2*h-.012),(.026,2*h),(.002,2*h)],14))
            p=s.part(at_((.205,-.010,.085),4)); C(starline(.060,.030),GO,0,.024,bev=.008,puff=.006,on=p)
        elif kind in("paper","form","report"):
            if kind=="form": b.put(bare(WOODS[0]),put(board(boxline(.262,.338,.14,44),.034,.012),(0,.034,.0))); C(boxline(.095,.030,.4,22),steel(),-.012,.040,(0,.302),bev=.012); knob((0,-.034,.318),steel(),.020)
            sheet(); s.peg(foot+(.05 if kind=="form" else 0)); C(boxline(.135,.028,.36,22),GN if kind=="report" else AC,-.018,.014,(-.05,.210),bev=.005)
            if kind=="paper": [row(-.160,.160-.07*(i%2),.115-.080*i,G1,i) for i in range(4)]; p=s.part(at_((.110,-.022,-.200),4)); p.put(RD,put(lathe([(.002,-.012),(.055,-.012),(.062,0),(.055,.012),(.036,.016),(.002,.012)],24),(0,0,0),(90,0,0))); C(starline(.034,.017),HC,-.018,.010,bev=.004,on=p)
            elif kind=="form":
                for i in range(4):
                    z=.115-.095*i; C(boxline(.030,.030,.3,18),G2,-.018,.014,(-.145,z),bev=.005); row(-.085,.155-.05*(i%2),z,G1,i,.013)
                    if i<3: p=s.part(at_((-.145,-.034,z),i+2)); line([(-.024,0,.004),(-.006,0,-.020),(.036,0,.036)],GN,.0115,p)
            else:
                line([(-.170,-.018,.130),(-.170,-.018,-.175),(.170,-.018,-.175)],DK,.0085); P=[(-.150,-.120),(-.065,-.035),(.015,-.075),(.085,.030),(.155,.110)]
                for i,(p0,p1) in enumerate(zip(P,P[1:])): d=np.subtract(p1,p0); p=s.part(lambda t,p0=p0,d=d,i=i:Mt((p0[0],-.026,p0[1]),(0,-math.degrees(math.atan2(d[1],d[0])),0),(max(.02,ease((t-.2-.16*i)/.18)),1,1))); p.put(AC,bar((0,0,0),(float(np.hypot(*d)),0,0),.0125,8))
                [C(boxline(.021,.021,1.,16),HC,0,.022,bev=.008,on=s.part(at_((x,-.034,z),i*1.5))) for i,(x,z) in enumerate(P)]; row(-.170,.060,-.228,G1,3)
        elif kind=="mail":
            C(boxline(.310,.208,.16,44),I_,0,.056,bev=.018); line([(-.285,-.026,.180),(-.15,-.032,.045),(0,-.036,-.040),(.15,-.032,.045),(.285,-.026,.180)],AC,.0115); [line([(q*.280,-.026,-.180),(q*.105,-.030,-.015)],AC,.0085) for q in(-1,1)]; s.peg(foot); p=s.part(at_((0,-.040,-.030),1)); p.put(RD,put(lathe([(.002,-.016),(.070,-.016),(.080,0),(.070,.014),(.002,.018)],26),(0,0,0),(90,0,0))); C(heartline(.040),I_,-.020,.012,bev=.005,on=p)
        elif kind=="book":
            b.put(paint(IVORY),put(block((.205,.050,.268),.012),(.012,0,0))); [b.put(AC,put(board(boxline(.225,.292,.12,44),.024,.008),(0,y,0))) for y in(-.058,.058)]; b.put(lac(dark_(A,.30)),ropes(np.array([[(-.215,0,-.284),(-.215,0,.284)]]),.068,14,2)); [b.put(GO,put(lathe([(.060,-.012),(.074,0),(.060,.012)],20),(-.215,0,z))) for z in(-.18,.18)]
            for i in range(8): a=i*TAU/8; C(boxline(.034,.020,.8,14),HC,-.074,.012,(.015+math.sin(a)*.082,.035+math.cos(a)*.082),math.degrees(a)-90,bev=.005)
            C(boxline(.036,.036,1,20),I_,-.074,.018,(.015,.035),bev=.007); [C(boxline(.090-.02*i,.011,.6,14),I_,-.072,.010,(.015,-.120-.045*i),bev=.004) for i in range(2)]; C(poly([(-.024,.0),(.024,.0),(.024,-.125),(0,-.095),(-.024,-.125)],24),HC,-.02,.012,(.13,-.272),bev=.004); s.peg(foot+.04)
        elif kind=="key":
            a=ls(0,TAU,33); g=GO; p=s.part(lambda t:Mt((0,0,.02),(0,0,24*math.sin(t*1.7)))); p.put(g,ropes(np.stack([.125*np.sin(a),0*a,.220+.110*np.cos(a)],-1)[None],.042,12,1)); p.put(g,lathe([(.002,.115),(.062,.115),(.070,.092),(.050,.075),(.038,.060),(.038,-.215),(.052,-.225),(.052,-.245),(.036,-.255),(.036,-.300),(.022,-.318),(.002,-.320)],20)); [p.put(g,put(block((w/2,.026,.027),.010),(w/2,0,z))) for z,w in((-.285,.140),(-.185,.105))]; p.put(RD,put(ball((.030,.052,.030),14,9),(0,0,.092)))
            line([(-.115,.0,.215),(-.19,-.02,.15),(-.215,-.02,.05),(-.205,-.02,-.05)],DK,.010,None,5); q=s.part(lambda t:Mt((-.205,-.02,-.045),(0,7*math.sin(t*2.3),0))); C(heartline(.080),AC,0,.045,(0,-.085),bev=.016,puff=.010,on=q)
        elif kind=="lock": s.peg(foot+.10); p=s.part(lambda t:Mt((0,0,-.06),(0,4*math.sin(t*12)*math.exp(-((t%2.0)-.8)**2*16),0))); lock(2.15,p)
        elif kind=="money":
            for i,(r,c) in enumerate(((16,"#56B98A"),(4,"#2E9E6B"),(-9,"#1F8A5B"))): p=s.part(lambda t,r=r,i=i:Mt((.0,.036-.030*i,-.12),(0,r*min(1,max(0,back((t-.10)/.5))),0))); C(boxline(.300,.160,.14,44),lac(c),0,.024,(0,.12),bev=.008,on=p); C(boxline(.272,.134,.14,40),paint(light_(c,.55)),-.010,.008,(0,.12),bev=.002,on=p); C(boxline(.262,.124,.14,40),lac(c),-.012,.010,(0,.12),bev=.003,on=p)
            C(boxline(.094,.094,1,30),I_,-.020,.012,(0,.12),bev=.004,on=p); [p.put(lac("#125E3D"),put(q,(0,-.032,.125))) for q in rupee(.105,.0115)]; [C(boxline(.020,.020,1,14),I_,-.018,.010,(q*.205,.12),bev=.004,on=p) for q in(-1,1)]
            q=s.part(at_((.235,-.090,-.115),2)); q.put(GO,put(lathe([(.002,-.022),(.092,-.022),(.100,-.012),(.100,.012),(.092,.022),(.078,.022),(.074,.014),(.002,.014)],30),(0,0,0),(90,0,-8))); [q.put(lac("#8A5A12"),put(r_,(0,-.020,0),(0,0,-8))) for r_ in rupee(.075,.0085)]; s.peg(foot)
        elif kind in("house","shop"):
            b.put(I_,put(block((.270,.130,.200),.022),(0,0,-.07))); b.put(bord("zig",A,H,IVORY,H,name="pock"),put(net(np.array([[(x,y,z) for x in ls(-.268,.268,15)] for y,z in((-.126,-.262),(-.142,-.256),(-.142,-.206),(-.126,-.200))]),np.array([[(u*.5,v) for u in range(15)] for v in(0,.02,.98,1)]),False)))
            C(np.concatenate([[(-.066,-.105),(.066,-.105),(.066,.050)],[(.066*math.cos(a),.05+.055*math.sin(a)) for a in ls(.3,PI-.3,8)],[(-.066,.05)]]),bare(WOODS[1]),-.135,.030,(-.115,-.090),bev=.010); knob((-.080,-.154,-.105),GO,.014); C(boxline(.082,.068,.25,24),BL,-.134,.020,(.120,-.055),bev=.007); line([(.120,-.148,-.120),(.120,-.148,.010)],I_,.010); line([(.042,-.148,-.055),(.198,-.148,-.055)],I_,.010)
            if kind=="house":
                R_=np.array([(-.350,.105),(.350,.105),(.330,.150),(.025,.385),(-.025,.385),(-.330,.150)]); R_=np.concatenate([ls(R_[i],R_[(i+1)%6],8)[:-1] for i in range(6)]); C(R_,RD,-.0,.340,bev=.018); C(offset(R_,.045),lac(dark_("#DB2F2A",.18)),-.172,.010,bev=.003); C(boxline(.042,.090,.2,16),bare(WOODS[1]),.04,.085,(.18,.345),bev=.010); C(boxline(.054,.018,.3,16),AC,.04,.105,(.18,.440),bev=.008); C(heartline(.058),HC,-.182,.018,(0,.215),bev=.006,puff=.008)
                for i in range(2): p=s.part(lambda t,i=i:Mt((.18+.03*math.sin(t*1.5+i*2),.04,.50+.10*((t*.35+i*.5)%1.)),k=max(.03,math.sin(PI*((t*.35+i*.5)%1.))))); p.put(I_,ball((.040,.036,.034),14,9))
            else:
                for i in range(6): x=-.280+.112*i; b.put(AC if i%2==0 else I_,put(board(np.concatenate([[(-.056,.115),(.056,.115),(.056,-.03)],[(.056*math.cos(a),-.03-.048*math.sin(a)) for a in ls(.35,PI-.35,7)],[(-.056,-.03)]]),.030,.010),(x,-.185,.150),(-28,0,0)))
                C(boxline(.232,.072,.3,34),HC,-.09,.050,(0,.300),bev=.016); [C(heartline(.032),RD,-.122,.016,(x,.300),bev=.005,puff=.005) for x in(-.13,0,.13)]; [b.put(GO,put(ball((.022,)*3,12,8),(q*.232,-.09,.372))) for q in(-1,1)]
        elif kind=="kitchen":
            C(boxline(.345,.350,.10,48),bord("check",IVORY,light_(A,.62),scale=6.,name="cloth"),.075,.034,bev=.010); b.put(AC,put(block((.345,.125,.115),.018),(0,-.05,-.235))); b.put(bare(WOODS[0]),put(block((.368,.145,.028),.012),(0,-.05,-.108))); [(C(boxline(.092,.078,.2,24),lac(light_(A,.22)),-.176,.014,(x,-.238),bev=.005),knob((x,-.186,-.190),GO,.016)) for x in(-.215,0,.215)]
            for x in(-.20,.20): C(boxline(.120,.095,.16,30),AC,.0,.110,(x,.250),bev=.014); C(boxline(.092,.068,.16,26),lac(light_(A,.22)),-.058,.012,(x,.250),bev=.004); knob((x-.06*np.sign(x),-.068,.200),GO,.014)
            b.put(steel(),put(lathe([(.002,.0),(.085,.0),(.100,.02),(.104,.100),(.110,.108),(.104,.115),(.002,.115)],26),(-.135,-.10,-.080))); [b.put(steel(),put(ball((.030,.020,.014),12,8),(-.135+q*.115,-.10,.012))) for q in(-1,1)]; p=s.part(lambda t:Mt((-.135,-.10,.036+.010*abs(math.sin(t*7))),(0,3*math.sin(t*7),0))); p.put(RD,lathe([(.002,.0),(.098,.0),(.096,.016),(.055,.042),(.002,.052)],24)); p.put(GO,put(ball((.020,)*3,12,8),(0,0,.064)))
            line([(.19,-.02,-.085),(.19,-.02,.045),(.18,-.05,.088),(.135,-.08,.084),(.128,-.085,.045)],steel(),.017,None,5); [s.steam(x,.12,t0,-.10,.75) for x,t0 in((-.165,0.),(-.105,1.6))]
        elif kind=="bottle":
            b.put(BL,lathe([(.002,-.290),(.110,-.290),(.132,-.268),(.136,-.24),(.136,.02),(.126,.09),(.075,.165),(.060,.20),(.060,.24),(.002,.24)],30,soft=0)); b.put(I_,lathe([(.120,-.196),(.141,-.190),(.143,-.10),(.141,-.010),(.120,-.004)],30)); [b.put(AC,lathe([(.13,z-.011),(.146,z),(.13,z+.011)],30)) for z in(-.190,-.010)]; C(heartline(.056),AC,-.142,.018,(0,-.10),bev=.006,puff=.004); b.put(AC,lathe([(.002,.225),(.074,.225),(.080,.24),(.080,.300),(.070,.318),(.002,.320)],24)); b.put(HC,lathe([(.06,.255),(.086,.265),(.06,.275)],24)); s.peg(foot+.05)
        elif kind=="gift":
            b.put(bord("adots",IVORY,H,scale=6.,name="cloth"),put(block((.235,.150,.170),.022),(0,0,-.075))); C(boxline(.042,.172,.2,20),AC,-.150,.022,(0,-.075),bev=.007); p=s.part(lambda t:Mt((0,0,.100+.022*max(0,math.sin(t*3.4))**3),(0,2.5*math.sin(t*3.4),0))); p.put(HC,put(block((.258,.170,.050),.016),(0,0,.0))); p.put(AC,put(block((.044,.178,.053),.010),(0,0,.0)))
            for q in(-1,1): O=spline(np.array([(0,0),(.055,.075),(.135,.110),(.185,.060),(.160,-.005),(.080,-.020),(0,0)]),4)[:-1]*(q,1); C(O,AC,-.02,.070,(0,.075),bev=.026,on=p); C(O*.50+(q*.055,.026),lac(dark_(A,.35)),-.050,.020,(0,.075),bev=.006,on=p)
            p.put(HC,put(ball((.040,.046,.040),16,10),(0,-.04,.085)))
        elif kind=="mega":
            R=(0,64,-24); b.put(I_,put(lathe([(.002,-.20),(.055,-.20),(.062,-.18),(.062,-.10),(.078,-.04),(.120,.045),(.150,.090)],28,soft=0),(0,0,0),R)); b.put(AC,put(lathe([(.150,.090),(.200,.155),(.240,.190),(.246,.205),(.232,.210),(.195,.175),(.120,.080),(.002,.02)],30),(0,0,0),R)); [b.put(HC,put(lathe([(r-.015,z-.012),(r+.008,z),(r-.010,z+.012)],28),(0,0,0),R)) for r,z in((.154,.092),(.065,-.140))]; b.put(AC,put(lathe([(.002,-.245),(.070,-.245),(.078,-.225),(.070,-.195),(.002,-.19)],22),(0,0,0),R)); b.put(DK,bar((-.07,0,-.05),(-.045,.02,-.22),.030,12)); s.peg(foot+.02)
            for i,(z,a) in enumerate(((.255,-26),(.100,-6),(-.050,14))): p=s.part(lambda t,i=i,z=z,a=a:Mt((.270,-.09,z),(0,a,0),(.62+.38*math.sin(t*7-i*1.1),1,1))); p.put(HC,bar((0,0,0),(.125,0,0),.0185,10))
        elif kind=="cup":
            b.put(AC,lathe([(.002,-.150),(.090,-.150),(.104,-.140),(.140,-.06),(.158,.06),(.162,.130),(.154,.136),(.146,.120),(.002,.112)],32)); b.put(bord("petal",H,A,IVORY,D,name="pock"),lathe([(.1515,.002),(.1560,.040),(.1615,.095)],40,n=12)); b.put(paint("#7A3F1C",.25,1.),lathe([(.002,.118),(.146,.118),(.147,.108)],26)); q=ls(-1.35,1.35,13); b.put(AC,ropes(np.stack([.145+.088*np.cos(q),0*q,.0+.085*np.sin(q)],-1)[None],.026,10,1)); b.put(I_,lathe([(.002,-.176),(.10,-.176),(.215,-.150),(.232,-.138),(.215,-.134),(.09,-.152),(.002,-.152)],34)); [s.steam(x,.17,t0) for x,t0 in((-.055,0),(.050,1.9))]; s.peg(foot+.06)
        elif kind=="clock":
            p=b; p.put(AC,put(lathe([(.002,.045),(.15,.045),(.215,.035),(.238,0),(.232,-.040),(.205,-.052),(.196,-.030),(.002,-.030)],40),(0,0,0),(90,0,0))); b.put(paint(IVORY),put(lathe([(.002,.0),(.198,.0),(.198,-.006)],36),(0,-.034,0),(90,0,0))); [knob((math.sin(a)*.158,-.036,math.cos(a)*.158),RD if i%3==0 else DK,.017 if i%3==0 else .010) for i,a in enumerate(TAU*np.arange(12)/12)]
            for l,w,sp,y in((.128,.0145,1.0,-.056),(.086,.0175,1/12,-.048)): p=s.part(lambda t,sp=sp,y=y:Mt((0,y,0),(0,math.degrees(t*1.1*sp)+(120 if sp<1 else 0),0))); p.put(DK,bar((0,0,-.022),(0,0,l),w,8))
            knob((0,-.052,0),GO,.024); [b.put(HC,put(lathe([(.002,.062),(.045,.050),(.080,.004),(.078,-.006),(.002,-.004)],20),(q*.135,0,.230),(0,q*34,0))) for q in(-1,1)]; [b.put(DK,bar((q*.13,0,-.18),(q*.18,0,-.272),.026,10)) for q in(-1,1)]; b.put(DK,bar((0,0,.225),(0,0,.272),.015,8)); b.put(DK,bar((-.034,0,.285),(.034,0,.285),.018,8)); s.peg(foot+.06)
        elif kind=="star":
            p=s.part(lambda t:Mt((0,0,.0),(0,9*math.sin(t*2.1),16*math.sin(t*1.3)),1+.035*math.sin(t*4.2))); O=starline(.285,.150); C(O,brass("#F3B63B"),0,.075,bev=.026,puff=.030,on=p); C(starline(.150,.078),lac("#FFD977"),-.062,.022,bev=.008,puff=.010,on=p); [p.put(RD,put(ball((.024,.024,.024),12,8),(math.sin(a)*.200,-.052,math.cos(a)*.200))) for a in TAU*np.arange(5)/5]; s.peg(foot)
            for i,(x,z,k) in enumerate(((-.27,.20,.052),(.29,.13,.044),(.20,.29,.034))): q=s.part(lambda t,x=x,z=z,i=i:Mt((x,-.03,z),(0,40*t,0),max(.05,.65+.45*math.sin(t*4+i*2.1)))); C(starline(k,k*.42,4),HC,0,.020,bev=.006,on=q)
        elif kind=="chart":
            b.put(bare(WOODS[0]),put(block((.310,.085,.036),.016),(0,0,-.200))); C(boxline(.300,.225,.12,44),paint(IVORY),.075,.024,(0,.040),bev=.008); [C(boxline(.270,.005,.8,14),G2,.058,.010,(0,z),bev=.003) for z in(-.04,.06,.16)]
            for i in range(4): h=.110+.092*i; p=s.part(lambda t,i=i:Mt((-.215+.143*i,-.005,-.166),k=(1,1,max(.03,back((t-.18-.12*i)/.36))))); m=(HC,GN,BL,AC)[i]; p.put(m,lathe([(.002,0),(.044,0),(.048,.010),(.048,h-.020),(.038,h),(.002,h)],20)); p.put(I_,lathe([(.044,h*.5-.012),(.051,h*.5),(.044,h*.5+.012)],20))
            p=s.part(lambda t:Mt((-.245,-.070,.005),(0,0,0),max(.03,ease((t-.6)/.4)))); L=spline(np.array([(0,0,0),(.13,0,.030),(.26,0,.115),(.420,0,.245)]),5); p.put(DK,ropes(L[None],.0165,8,2)); e=L[-1]; p.put(DK,put(lathe([(.002,.070),(.012,.052),(.052,-.018),(.046,-.028),(.002,-.026)],16),e,(0,52,0))); s.peg(foot+.05)
    def steam(s,x,z,t0,y=0.,k=1.): p=s.part(lambda t:Mt((x+.010*math.sin(t*1.9+t0),y,z+.012*math.sin(t*2.3+t0)),(0,4*math.sin(t*1.5+t0),0),(1+.25*math.sin(t*2.1+t0),1,1+.10*math.sin(t*2.3+t0)))); q=np.linspace(0,1,14); p.put(paint("#FFFFFF",.4,.4),ropes(np.stack([.024*np.sin(q*6.6),0*q,q*.19*k],-1)[None],(.0165*(1.1-.65*q))[None],8,2))
# ---------- the toy town ----------
def ware(b,g,x,y,z,i=0,k=1.):
    """One good of the trade, turned or sawn: the front looks to -y, z is where it stands."""
    A,H,D=PAL; CC=[A,H,"#2F9E8C","#EE8240","#4C78C9",light_(D,.18)]; c=CC[i%6]; c2=far(c,IVORY,H,A); I_=lac(IVORY); m,m2=lac(c),lac(c2); P=lambda q,p,at=(0,0,0),rot=None:b.put(q,put(put(p,at,rot),(x,y,z),None,k)); L=lambda q,*r,U=22:P(q,lathe(list(r),U))
    if g=="bottles":
        if i%3==1: L(m,(.002,0),(.115,0),(.13,.02),(.13,.17),(.11,.23),(.055,.27),(.05,.30),(.002,.30)); L(m2,(.12,.05),(.137,.055),(.137,.14),(.12,.145)); L(brass(),(.002,.30),(.07,.30),(.075,.32),(.07,.36),(.002,.365))
        else: L(m,(.002,0),(.092,0),(.104,.015),(.104,.26),(.088,.32),(.044,.39),(.040,.43),(.002,.43)); L(m2,(.095,.075),(.112,.08),(.112,.205),(.095,.21)); L(lac(far(c2,A,H,D)),(.108,.135),(.117,.143),(.108,.151)); L(brass() if i%2 else m2,(.002,.42),(.055,.42),(.058,.44),(.055,.50),(.002,.505))
    elif g=="soap":
        for j,(r,q) in enumerate(((0,0),(14,1),(-9,2))): cc=lac(light_(CC[(i+q)%6],.35)); P(cc,block((.175,.110,.062),.05),(0,0,.062+.126*j),(0,0,r)); P(I_,ball((.055,.012,.034),14,8),(0,-.112,.062+.126*j),(0,0,r))
        [P(I_ if q else lac("#A9DDF5"),ball((r,)*3,12,8),(u,-.02,.40+v)) for q,(u,v,r) in enumerate(((-.07,.02,.045),(.03,.05,.065),(.10,.0,.035)))]
    elif g=="laptops":
        P(lac("#2A2338"),board(boxline(.215,.150,.2,32),.026,.010),(0,.05,.20),(-12,0,0)); P(lac(c),board(boxline(.190,.125,.16,30),.010,.003),(0,.030,.20),(-12,0,0)); P(bare(WOODS[0]),block((.215,.13,.014),.010),(0,-.09,.016)); P(I_,bar((-.11,.012,.24),(.02,.012,.24),.013,8)); P(lac(c2),ball((.036,.014,.036),14,8),(.09,.018,.20)); [P(I_,ball((.012,)*3,8,5),(-.15+.06*u,-.09-.045*v,.035)) for u in range(6) for v in range(2)]
    elif g=="perfume":
        if i%2: P(m,ball((.13,.10,.13),22,14),(0,0,.13))
        else: P(m,block((.115,.075,.13),.035),(0,0,.13))
        L(brass(),(.002,.25),(.045,.25),(.045,.31),(.06,.315),(.06,.33),(.002,.335)); P(m2,ball((.058,)*3,16,10),(0,0,.385)); P(I_,ball((.045,.012,.045),14,8),(0,-.095 if i%2 else -.077,.13))
    elif g=="food":
        L(m,(.002,0),(.09,0),(.10,.02),(.16,.08),(.20,.16),(.205,.175),(.19,.18),(.002,.15),U=28); L(m2,(.17,.105),(.192,.125),(.19,.14)); F=("#F08A2C","#E23B2E","#F7B733","#7DB74A"); [P(lac(F[(i+q)%4]),ball((.075,)*3,14,10),(u,v,w)) for q,(u,v,w) in enumerate(((-.10,-.02,.19),(.03,-.07,.20),(.12,.03,.19),(.0,.05,.20),(.0,-.0,.30)))]; P(lac("#3F8F3A"),ball((.030,.012,.020),10,6),(.03,.0,.385))
    elif g=="books":
        X=-.20
        for j in range(5): w=(.040,.050,.034,.046,.038)[(i+j)%5]; h=(.21,.18,.23,.19,.205)[(i*2+j)%5]; cc=CC[(i+j)%6]; r=-11 if j==4 else 0; u=X+w+(.03 if r else 0); P(lac(cc),block((w-.003,.12,h),.010),(u,0,h+.004),(0,r,0)); [P(lac(far(cc,IVORY,H)),block((w-.001,.122,.010),.004),(u+(.0 if not r else math.sin(math.radians(r))*(v-h)),0,v),(0,r,0)) for v in(h*1.55,)]; X+=2*w
    elif g=="plants":
        L(m,(.002,0),(.085,0),(.095,.015),(.125,.13),(.14,.14),(.14,.165),(.002,.165)); L(m2,(.10,.06),(.121,.075),(.115,.09)); P(bare(WOODS[1]),bar((0,0,.15),(0,0,.30),.018,8)); G=("#4E9A46","#7DB74A","#2F8A5B")
        if i%2: [P(lac(G[j%3]),lathe([(.002,z),(r,z),(r*.95,z+.025),(.02,z+.13),(.002,z+.135)],22)) for j,(r,z) in enumerate(((.17,.24),(.135,.34),(.095,.44)))]
        else: P(lac(G[0]),ball((.15,.15,.14),20,13),(0,0,.38)); [P(lac((A,H,IVORY)[j%3]),ball((.026,)*3,10,7),(u,-.13,v)) for j,(u,v) in enumerate(((-.07,.42),(.06,.36),(.0,.47),(-.04,.32)))]
    elif g=="screens":
        P(lac("#2A2338"),board(boxline(.235,.165,.2,32),.05,.016),(0,0,.27)); P(m,board(boxline(.205,.135,.16,30),.010,.003),(0,-.028,.27)); P(m2,board(poly([(-.035,-.045),(.050,0),(-.035,.045)],22),.012,.004),(0,-.038,.27)); P(bare(WOODS[0]),bar((0,0,.03),(0,0,.12),.028,10)); L(bare(WOODS[0]),(.002,0),(.11,0),(.115,.015),(.10,.03),(.002,.035))
    elif g=="tools":
        L(m,(.002,0),(.105,0),(.115,.015),(.115,.19),(.105,.20),(.09,.17),(.002,.05)); L(m2,(.10,.085),(.123,.10),(.10,.115))
        for u,h,q,cc in((-.055,.36,0,H),(.012,.44,1,A),(.065,.34,2,"#4C78C9")):
            P(lac(cc) if q!=1 else bare(WOODS[0]),bar((u,.0,.08),(u*1.4,0,h),.022,9)); 
            if q==1: P(steel(),block((.085,.034,.034),.012),(u*1.4,0,h+.015))
            elif q==0: P(lac(cc),ball((.036,.036,.055),12,8),(u*1.4,0,h))
            else: P(steel(),ball((.045,.018,.050),12,8),(u*1.4,0,h+.03))
    else:
        s_=.92 if i%2 else 1.08; c0=MAPLE if i%2 else WOODS[0]; P(bare(c0,"bare",.8),block((.185*s_,.14,.145*s_),.012),(0,0,.145*s_)); P(m,block((.045,.143,.148*s_),.008),(0,0,.145*s_)); P(I_,block((.05,.006,.034),.004),(.10*s_,-.142,.08))
        if i%3==0: P(bare(MAPLE,"bare",.8),block((.12,.10,.085),.010),(.02,0,.29*s_+.085),(0,0,14)); P(m2,block((.123,.03,.088),.008),(.02,0,.29*s_+.085),(0,0,14))
def pat(b,m,x0,x1,z0,z1,y,n):
    """A painted border: n pictures from x0 to x1 on a thin strip of wood."""
    X=np.linspace(x0,x1,n+1); b.put(m,net(np.array([[(x,y+a,z) for x in X] for a,z in((.03,z0),(0,z0+.006),(0,z1-.006),(.03,z1))]),np.array([[(i,v) for i in range(n+1)] for v in(0,.02,.98,1)]),False))
def boxy(b,m,c,r,bev=.02,gr=0,rot=None): b.put(m,put(block(r,bev,gr),c,rot))
def post(b,x,y,z0,z1,r,m,m2):
    """A turned post: beads, a long belly, rings."""
    h=z1-z0; b.put(m,put(lathe([(.002,0),(r*1.25,0),(r*1.25,.07*h),(r*.8,.09*h),(r*.62,.20*h),(r,.42*h),(r*.86,.62*h),(r*.55,.86*h),(r*.8,.91*h),(r*1.2,.93*h),(r*1.2,h),(.002,h)],20,soft=0),(x,y,z0))); [b.put(m2,put(lathe([(r*.5,-.03),(r*1.05,-.022),(r*1.22,0),(r*1.05,.022),(r*.5,.03)],20),(x,y,z0+v*h))) for v in(.135,.80,.87)]
def mandala(b,c,R,col,w=.012,bands=((1.,24,.20),(.76,18,.18),(.54,12,.17))):
    """A big folk flower painted on the wall, tone on tone."""
    x,y,z=c; m=chalk(col); a=np.linspace(0,TAU,65)
    for r,n,l in bands:
        for i in range(n):
            t=i*TAU/n; hw=PI*r*R/n*.74; O=np.array([(0,-.5),(.55,-.25),(.72,.05),(.45,.35),(0,.55),(-.45,.35),(-.72,.05),(-.55,-.25)])*(hw,l*R); O=ringline(O,2); d=np.array([math.sin(t),math.cos(t)]); e=np.array([d[1],-d[0]]); Q=(r-l*.5)*R*d+O[:,:1]*e+O[:,1:]*d; k=np.array([.01,1.])[:,None,None]; mid=(r-l*.5)*R*d; V_=mid+(Q-mid)*k; b.put(m,net(np.stack([x+V_[...,0],np.full(V_.shape[:2],y),z+V_[...,1]],-1)))
        b.put(m,ropes(np.stack([x+np.sin(a)*(r-l-.035)*R,0*a+y,z+np.cos(a)*(r-l-.035)*R],-1)[None],w,5,1,flat=.3))
def shelf(b,x,z,hw=.50,y=2.12):
    boxy(b,bare(WOODS[0]),(x,y,z-.03),(hw,.23,.032),.014); pat(b,bord("zig",PAL[0],PAL[1],IVORY,PAL[1]),x-hw+.02,x+hw-.02,z-.115,z-.055,y-.20,8); [b.put(lac(PAL[1]),put(ball((.045,.045,.055),12,8),(x+q*(hw-.09),y-.12,z-.14))) for q in(-1,1)]
def counter(b,z=.94,y=1.30,hw=1.78):
    """The long table behind the people, sawn, with painted panels."""
    A,H,D=PAL; boxy(b,bare(WOODS[0]),(0,y,z-.035),(hw,.40,.036),.016,1); boxy(b,lac(blend(D,WOODS[1],.25)),(0,y+.02,z/2-.075),(hw-.06,.33,z/2-.0),.02); pat(b,bord("petal",A,H,IVORY,H),-hw+.06,hw-.06,z-.255,z-.085,y-.325,18)
    for x in(-1.32,-.44,.44,1.32): b.put(lac(A),put(board(boxline(.36,.24,.14,40),.03,.010),(x,y-.32,.34))); b.put(lac(H),put(board(loop(np.array([(0,-.17),(.22,0),(0,.17),(-.22,0)]),32),.026,.008),(x,y-.340,.34))); b.put(lac(IVORY),put(ball((.055,.022,.055),14,8),(x,y-.352,.34)))
def window_(b,x,z,w=.42,h=.56,y=2.34,sky="#A8DCEB"):
    """An arch with a wooden sun behind it."""
    a=np.linspace(0,PI,22); f=lambda k:np.concatenate([[(w*k,-h*k),],np.stack([np.cos(a)*w*k,.10+np.sin(a)*w*k*1.05],-1),[(-w*k,-h*k)]]); O=loop(f(1.),80); b.put(bare(WOODS[1]),put(board(O,.10,.022),(x,y,z))); b.put(paint(sky,.7,.0,"sky",.25),put(board(loop(f(.82),70),.02,.004),(x,y-.055,z))); b.put(lac(PAL[1]),put(lathe([(.002,-.01),(.125,-.01),(.135,0),(.125,.012),(.002,.014)],26),(x+.08,y-.07,z+.17),(90,0,0)))
    hl=lambda c,q,s_:b.put(lac(c),put(board(poly([(-w*.82,-h*.81),(w*.82,-h*.81),(w*.82,-h*.81+q),(0,-h*.81+q+s_),(-w*.82,-h*.81+q)],40),.02,.006),(x,y-.075-q*.05,z))); hl("#5FA85A",.24,.14); hl("#3F8F4F",.13,.03); b.put(bare(WOODS[0]),put(block((.018,.02,h*.86),.008),(x,y-.09,z+.02))); b.put(bare(WOODS[0]),put(block((w*.82,.02,.018),.008),(x,y-.09,z+.06))); boxy(b,bare(WOODS[0]),(x,y-.10,z-h-.02),(w+.07,.12,.032),.014)
def spinner(s,at,make_,f):
    """A piece of the set that moves by itself: f(t) gives its turn."""
    b=Bag(); make_(b); e=empty("sway",s.root); b.make("sway",e); T_=Matrix.Translation(at); SWAY.append((e,lambda t:T_@f(t))); e.matrix_basis=T_@f(0)
def beads(L,cols,r=.036):
    """A string of beads hanging down."""
    def f(b): n=int(L/(r*2.05)); b.put(paint("#3A2A2A"),bar((0,0,0),(0,0,-L),.006,5)); [b.put(lac(cols[i%len(cols)]),put(ball((r*(1.25 if i==n-1 else 1),)*3,11,7),(0,0,-r*2.05*(i+.7)))) for i in range(n)]
    return f
def tree_(b,at,k=1.,c="#4E9A46",kind=0):
    G=[c,light_(c,.18),dark_(c,.18)]; Q=lambda m,p,a=(0,0,0):b.put(m,put(put(p,a),at,None,k)); Q(bare(WOODS[1]),lathe([(.002,0),(.09,0),(.10,.03),(.05,.09),(.045,.50),(.002,.50)],14)); Q(lac(PAL[1]),lathe([(.002,-.0),(.17,0),(.18,.02),(.16,.045),(.002,.05)],22))
    if kind: [Q(lac(G[i%3]),lathe([(.002,z),(r,z),(r*1.02,z+.03),(r*.5,z+.22),(.03,z+.36),(.002,z+.36)],24)) for i,(r,z) in enumerate(((.36,.40),(.29,.64),(.21,.88)))]; Q(lac(PAL[1]),ball((.055,)*3,12,8),(0,0,1.28))
    else: [Q(lac(G[i%3]),ball(r,22,14),(0,0,z)) for i,(r,z) in enumerate((((.36,.36,.20),.58),((.32,.32,.20),.84),((.23,.23,.18),1.08)))]; [Q(lac(PAL[0]),ball((.040,)*3,10,7),(u,-.33,v)) for u,v in((-.12,.62),(.14,.55),(.02,.86),(-.16,.90))]
def house_(b,at,w,h,c,r,kind=0):
    x,y,z=at; I_=lac(IVORY); boxy(b,lac(c),(x,y,z+h/2),(w,.26,h/2),.022); d=y-.262; pat(b,bord("scal",c,far(c,IVORY,PAL[1]),PAL[0],PAL[1]),x-w+.02,x+w-.02,z+h-.17,z+h-.04,d-.006,max(4,int(w*14)))
    a=np.linspace(0,PI,14); arch=lambda ww,hh:loop(np.concatenate([[(ww,0)],np.stack([np.cos(a)*ww,hh+np.sin(a)*ww],-1),[(-ww,0)]]),40); b.put(bare(WOODS[1]),put(board(arch(.115,.24),.05,.012),(x,d,z+.02))); b.put(brass(),put(ball((.018,)*3,8,6),(x+.06,d-.035,z+.17)))
    n=max(1,int((h-.60)/.40))
    for j in range(n):
        for q in(-1,1): u=(x+q*w*.52,d,z+.54+.40*j); b.put(I_,put(board(loop(arch(.098,.10),16),.04,.010),u)); b.put(lac("#5FB6DE"),put(board(loop(arch(.072,.10),16),.04,.008),(u[0],d-.012,u[2]+.02)))
    if kind==0: b.put(lac(r),put(board(poly([(-w-.10,0),(w+.10,0),(w+.06,.06),(0,w*.95),(-w-.06,.06)],60),.62,.03),(x,y,z+h)))
    elif kind==1: b.put(lac(r),put(lathe([(.002,0),(w*1.06,0),(w*1.06,.05),(w*.92,.06),(w*.90,.16),(w*.80,.28),(w*.60,.38),(w*.32,.445),(.05,.465),(.03,.50),(.002,.51)],36),(x,y,z+h))); b.put(brass(),put(ball((.05,)*3,12,8),(x,y,z+h+.54)))
    else: boxy(b,lac(r),(x,y,z+h+.03),(w+.07,.32,.045),.02); [boxy(b,lac(r),(x+q*(w+.02)*.82,y-.05,z+h+.13),(.07,.20,.07),.02) for q in(-1,-.33,.33,1)]
def rickshaw(b,at,k=1.):
    """The three-wheeler of every Indian street, cut from boards."""
    A,H,D=PAL; Q=lambda m,p,a=(0,0,0),r=None:b.put(m,put(put(p,a,r),at,None,k)); f=lambda P,n=60:loop(ringline(np.array(P),4),n)
    Q(lac("#2E9E5B"),board(f([(-.56,.16),(-.58,.42),(-.52,.50),(.20,.50),(.42,.46),(.60,.30),(.62,.16),(.2,.13),(-.3,.13)]),.50,.04)); Q(lac(H),board(f([(-.60,.92),(-.52,1.06),(-.10,1.12),(.24,1.06),(.40,.92),(.2,.90),(-.3,.90)]),.56,.04)); [Q(bare(WOODS[0]),bar((x,y,.45),(x2,y,.95),.025,8)) for x,x2 in((-.52,-.52),(-.06,-.06),(.44,.32)) for y in(-.22,.22)]; Q(lac(A),block((.16,.18,.13),.04),(-.30,0,.60)); Q(lac(IVORY),ball((.055,.055,.055),14,9),(.60,-.10,.33)); Q(bord("petal",H,A,IVORY,A),net(np.array([[(x,y,z) for x in np.linspace(-.50,.36,11)] for y,z in((-.245,.33),(-.262,.335),(-.262,.445),(-.245,.45))]),np.array([[(i,v) for i in range(11)] for v in(0,.02,.98,1)]),False))
    for x in(-.34,.40): Q(lac("#2A2338"),lathe([(.002,-.04),(.13,-.04),(.15,-.02),(.15,.02),(.13,.04),(.002,.04)],26),(x,-.24,.15),(90,0,0)); Q(lac(A),lathe([(.002,.04),(.075,.042),(.07,.055),(.002,.06)],20),(x,-.24,.15),(90,0,0)); Q(brass(),ball((.025,)*3,10,6),(x,-.30,.15))
def tool_(b,k,at,s_=1.):
    A,H,D=PAL; Q=lambda m,p,a=(0,0,0),r=None:b.put(m,put(put(p,a,r),at,None,s_)); wd=bare(WOODS[1])
    Q(brass(),bar((0,.03,.24),(0,-.03,.24),.018,8))
    if k=="hammer": Q(wd,lathe([(.002,-.30),(.036,-.29),(.030,-.05),(.024,.20),(.002,.20)],12)); Q(steel(),block((.13,.045,.045),.014),(0,0,.20)); Q(lac(A),lathe([(.02,-.30),(.042,-.29),(.040,-.16),(.02,-.15)],14))
    elif k=="saw": Q(steel(),board(poly([(-.05,.14),(-.05,-.32),(.05,-.32),(.12,.14)],40),.018,.004)); Q(lac(A),board(boxline(.12,.09,.5,30),.05,.016),(.03,0,.20)); Q(lac(dark_(A,.4)),board(boxline(.06,.035,.7,20),.054,.004),(.03,0,.20))
    elif k=="chisel": Q(lac(H),lathe([(.002,.0),(.034,.0),(.042,.06),(.034,.18),(.045,.22),(.002,.23)],14)); Q(steel(),block((.026,.010,.15),.006),(0,0,-.14)); Q(brass(),lathe([(.02,-.01),(.040,0),(.02,.02)],14))
    else: Q(steel(),bar((0,0,-.18),(0,0,.12),.030,8)); [Q(steel(),ropes(np.array([[(math.cos(a)*.062,0,z+math.sin(a)*.062) for a in np.linspace(o_,o_+4.4,12)]]),.026,8,2)) for z,o_ in((.17,2.5),(-.23,-.65))]
def town(shot):
    global BUILT
    st=Turned("set"); W=shot.get("wall","")
    if not W: return st
    BUILT=True; k=shot["place"]; g=shot["goods"]; b=Bag(); A,H,D=PAL; I_=lac(IVORY); out=k=="street"; Y=2.44; w1,w0=bare(WOODS[0]),bare(WOODS[1]); wall=blend(blend(W,"#8FD8F5",.82),"#FFFFFF",.12) if out else W; low=dark_(wall,.40)
    b.put(chalk(wall),net(np.array([[(x,Y,z) for x in(-5,0,5)] for z in(-.1,7)]),np.array([[(x,z) for x in(-5,0,5)] for z in(-.1,7)]),False))
    fl=blend("#9CC47A",W,.12) if out else blend(MAPLE,WOODS[0],.35); X=np.arange(-4.4,4.5,.55) # planks run to the camera
    for i,x in enumerate(X): b.put(chalk(blend(fl,"#7FB069",.0 if i%2 else .35)) if out else bare(blend(fl,WOODS[1],(.0,.16,.07)[i%3]),"plank",.8),net(np.array([[(x+a,y,-.095-d) for a,d in((.006,.02),(.012,0),(.538,0),(.544,.02))] for y in(-5.5,Y)]),np.array([[(v*.6+i*.37,y*.5+i*.31) for v in(0,.01,.54,.55)] for y in(-5.5,Y)]),False))
    r0=1.52; b.put(lac(D),lathe([(.002,-.095),(r0-.02,-.095),(r0,-.080),(r0,-.018),(r0-.012,-.002),(r0-.04,.0)],96)); b.put(bord("petal",A,H,IVORY,H),lathe([(r0-.25,.0006),(r0-.04,.0006)],96,n=44)); b.put(lac(H),lathe([(r0-.285,-.004),(r0-.27,.006),(r0-.25,-.004)],96)); b.put(bare(blend(MAPLE,IVORY,.35),"plank",.6),lathe([(.002,.0),(.60,.0),(r0-.28,.0)],72))
    if not out:
        pat(b,bord("scal",low,light_(wall,.30),H,light_(wall,.30),name="frieze",shine=.2),-3.0,3.0,1.10,1.36,Y-.045,24); b.put(chalk(low),net(np.array([[(x,Y-.02,z) for x in(-5,5)] for z in(-.1,1.12)]),np.array([[(x,z) for x in(-5,5)] for z in(-.1,1.12)]),False)); boxy(b,w0,(0,Y-.06,.03),(3.2,.05,.12),.02); mandala(b,(0,Y-.012,2.12),1.42,light_(wall,.17))
    if k=="shop":
        counter(b); [ware(b,g,x,1.20,.945,i,1.12) for i,x in enumerate((-1.30,-.88,.92,1.32))]
        for z,o_ in((1.72,0),(2.42,3)): [(shelf(b,q*1.36,z,.56),[ware(b,g,q*1.36+u,2.08,z+.004,o_+(j if q<0 else j+2),1.02) for j,u in enumerate((-.34,.02,.36))]) for q in(-1,1)]
        [post(b,q*1.62,.98,.0-.09,3.18,.085,w0,lac(H)) for q in(-1,1)]; n=11; u=np.linspace(0,1,5); boxy(b,w0,(0,1.75,3.60),(1.9,.05,.06),.02)
        for i in range(n): x=-1.9+3.8*(i+.5)/n; hw=1.9/n; a=np.linspace(PI,TAU,9); Yv=np.r_[1.72,.80]; m=lac(A) if i%2==0 else I_; O=np.concatenate([[(hw,.40),(-hw,.40)],np.stack([np.cos(a)*hw,-.42+np.sin(a)*hw*.75],-1)]); b.put(m,put(board(loop(O,40),.055,.016),(x,1.22,3.36),(-62,0,0)))
        b.put(lac(H),bar((-1.9,.83,3.17),(1.9,.83,3.17),.026,8)); [spinner(st,(x,.90,3.10),beads(l,[H,A,IVORY,"#2F9E8C"]),lambda t,x=x:Mt(rot=(0,5*math.sin(t*1.5+x*3),0))) for x,l in((-1.30,.42),(-.98,.30),(.98,.30),(1.30,.42))]
    elif k=="office":
        counter(b); boxy(b,w0,(0,1.05,.945),(.01,.01,.001),.0005) if False else None; ware(b,"laptops",-1.18,1.12,.945,0,1.55)
        x,y,z=1.16,1.14,.945; [boxy(b,w0,(x+q*.30,y,z+.24),(.028,.05,.24),.012) for q in(-1,1)]; [boxy(b,w0,(x,y,z+v),(.33,.05,.026),.012) for v in(.03,.46)]
        for j in range(4): v=z+.105+.095*j; b.put(brass(),bar((x-.29,y,v),(x+.29,y,v),.009,6)); n=(3,5,2,4)[j]; [b.put(lac((A,H,IVORY,"#2F9E8C")[j]),put(ball((.034,.046,.046),12,8),((x-.25+.066*i) if i<n else (x+.25-.066*(6-i)),y,v))) for i in range(7)]
        window_(b,1.22,2.66); shelf(b,1.36,1.62,.56); [ware(b,g if i else "books",1.36+u,2.08,1.624,i+1,1.0) for i,u in enumerate((-.28,.28))]; shelf(b,-1.36,1.62,.56); [ware(b,g,-1.36+u,2.08,1.624,i+2,1.05) for i,u in enumerate((-.26,.27))]
        b.put(w0,put(board(boxline(.50,.46,.12,48),.06,.018),(-1.22,2.36,2.72))); b.put(paint(IVORY),put(board(boxline(.44,.40,.10,44),.02,.004),(-1.22,2.325,2.72))); [b.put(lac(c),put(lathe([(.002,0),(.05,0),(.055,.012),(.055,h-.02),(.04,h),(.002,h)],16),(-1.54+.21*i,2.29,2.38))) for i,(h,c) in enumerate(((.18,H),(.30,"#2F9E8C"),(.42,"#4C78C9"),(.60,A)))]; b.put(lac(D),bar((-1.62,2.30,2.37),(-.82,2.30,2.37),.016,8))
        b.put(lac(A),put(lathe([(.002,0),(.34,0),(.36,.03),(.33,.07),(.29,.075),(.28,.05),(.002,.05)],44),(0,2.40,3.44),(90,0,0))); b.put(paint(IVORY),put(lathe([(.002,.052),(.282,.052)],36),(0,2.40,3.44),(90,0,0))); [b.put(lac(D),put(ball((.02,.012,.02),8,6),(math.sin(a)*.235,2.34,3.44+math.cos(a)*.235))) for a in TAU*np.arange(12)/12]; [spinner(st,(0,yy,3.44),lambda q,l=l,r=r:q.put(lac(D),bar((0,0,-.03),(0,0,l),r,8)),lambda t,sp=sp,o_=o_:Mt(rot=(0,t*sp+o_,0))) for l,r,yy,sp,o_ in((.20,.014,2.32,24,40),(.13,.018,2.335,2,300))]
    elif k=="home":
        f1,f2=light_(A,.10),blend(D,A,.30); boxy(b,lac(dark_(f1,.12)),(0,1.72,.98),(1.50,.14,.46),.10); pat(b,bord("vine",f2,H,IVORY,H),-1.40,1.40,1.12,1.34,1.572,9); [boxy(b,lac(f1 if x else light_(H,.1)),(x,1.32,.56),(.47,.40,.13),.09) for x in(-.96,0,.96)]; boxy(b,w0,(0,1.36,.36),(1.52,.44,.08),.03); [post(b,x,1.0,-.09,.34,.07,w1,lac(H)) for x in(-1.42,1.42)]
        for q in(-1,1): boxy(b,w0,(q*1.58,1.36,.66),(.075,.44,.32),.05); b.put(bord("stripe",H,A,IVORY,scale=2.2,name="cloth"),put(lathe([(.002,-.36),(.11,-.36),(.165,-.32),(.165,.32),(.11,.36),(.002,.36)],26),(q*1.34,1.20,.86),(90,0,0))); b.put(I_,put(ball((.05,)*3,12,8),(q*1.34,.82,.86)))
        shelf(b,-1.28,2.16,.56); [ware(b,g,-1.28+u,2.08,2.164,i,1.05) for i,u in enumerate((-.27,.24))]; window_(b,-1.12,3.30,.34,.40); x,y=1.42,2.02; post(b,x,y,-.09,2.16,.075,w0,lac(H)); b.put(paint("#FFE0A0",.6,.2,"shade",.75),put(lathe([(.36,0),(.37,.02),(.22,.42),(.20,.43)],36),(x,y,2.14))); b.put(lac(A),put(lathe([(.35,-.02),(.39,.0),(.36,.03)],36),(x,y,2.14))); b.put(lac(H),put(ball((.05,)*3,12,8),(x,y,2.62)))
        h_=Bag(); b.put(w0,put(board(boxline(.40,.40,.2,44),.06,.018),(.52,2.38,3.30))); b.put(paint(IVORY),put(board(boxline(.34,.34,.16,40),.02,.004),(.52,2.345,3.30))); b.put(lac(A),put(board(heartline(.20),.05,.016),(.52,2.32,3.30)))
        for i,(dx,l) in enumerate(((-.22,.34),(0,.52),(.22,.40))):
            def bird(q,l=l,i=i): c=(A,H,"#2F9E8C")[i]; q.put(paint("#3A2A2A"),bar((0,0,0),(0,0,-l),.006,5)); q.put(lac(c),put(ball((.12,.065,.070),16,10),(0,0,-l-.05))); q.put(lac(c),put(ball((.055,)*3,12,8),(.10,0,-l+.01))); q.put(lac(H if i!=1 else A),put(lathe([(.002,.06),(.022,0),(.002,-.005)],10),(.145,0,-l+.01),(0,90,0))); q.put(I_,put(board(heartline(.06),.15,.01),(-.02,0,-l-.03),(0,60,0)))
            spinner(st,(1.30+dx,1.55,3.62),bird,lambda t,i=i:Mt(rot=(0,4*math.sin(t*1.3+i),14*math.sin(t*.8+i*2))))
        boxy(b,w0,(1.30,1.55,3.64),(.32,.02,.02),.01)
    elif k=="street":
        hill=lambda P,y,c:b.put(lac(c),put(board(loop(np.concatenate([spline(np.array(P),8),[(P[-1][0],-.1),(P[0][0],-.1)]]),110),.06,.02),(0,y,0))); hill([(-3,1.6),(-1.6,2.0),(-.2,1.55),(1.2,1.95),(3,1.5)],2.36,blend("#8DBB6B",wall,.35))
        for i,(x,y,w,h,c,r,q) in enumerate(((-1.52,1.86,.40,1.75,light_(A,.30),D,0),(-.68,2.02,.36,2.30,IVORY,A,1),(.24,2.05,.36,1.85,H,A,2),(1.10,1.98,.36,2.12,light_("#2F9E8C",.25),A,0),(1.86,1.8,.34,1.65,IVORY,D,2))): house_(b,(x,y,-.09),w,h,c,r,q)
        tree_(b,(1.42,1.28,-.09),1.02,"#4E9A46"); tree_(b,(-.98,1.52,-.09),.78,"#3F8F4F",1); rickshaw(b,(-1.14,.80,-.09),.74); b.put(lac("#6D6880"),put(block((3.4,.42,.012),.01),(0,.98,-.085))) ; [b.put(I_,put(block((.13,.028,.006),.004),(x,.62,-.070))) for x in np.arange(-2.4,2.5,.46)]
        x,y=1.30,.86; boxy(b,w0,(x,y,.46),(.36,.22,.035),.014); pat(b,bord("petal",A,H,IVORY,H),x-.35,x+.35,.30,.44,y-.215,7); [(b.put(lac(A),put(lathe([(.002,-.02),(.14,-.02),(.155,0),(.14,.02),(.002,.02)],26),(x+q*.22,y-.24,.075),(90,0,0))),b.put(lac(H),put(ball((.04,.03,.04),12,8),(x+q*.22,y-.27,.075)))) for q in(-1,1)]; [ware(b,g,x+u,y,.497,i,.95) for i,u in enumerate((-.17,.19))]
        def sun(q): q.put(lac(H),put(lathe([(.002,-.03),(.24,-.03),(.27,0),(.24,.03),(.002,.035)],36),(0,0,0),(90,0,0))); q.put(lac("#F08A2C"),put(lathe([(.14,.03),(.155,.045),(.17,.03)],30),(0,0,0),(90,0,0))); [q.put(lac(H if i%2 else "#F08A2C"),put(put(board(poly([(-.055,.31),(.055,.31),(0,.46)],18),.04,.012),(0,0,0)),(0,0,0),(0,i*30,0))) for i in range(12)]
        spinner(st,(1.12,2.24,3.52),sun,lambda t:Mt(rot=(0,t*9,0)))
        for i,(x,z,kk) in enumerate(((-1.05,3.62,1.),(.10,3.30,.72))): spinner(st,(x,1.9,z),lambda q,kk=kk:[q.put(I_,put(board(boxline(a*kk,h*kk,1.,30),.10,.035),(u*kk,0,v*kk))) for a,h,u,v in((.40,.12,0,-.05),(.18,.17,-.12,.05),(.15,.13,.13,.04))],lambda t,i=i:Mt((.05*math.sin(t*.7+i*2),0,.015*math.sin(t*1.1+i))))
    else:
        counter(b,z=.92); x,y,z=1.10,1.10,.925; boxy(b,lac("#2E6E8E"),(x,y,z+.035),(.52,.13,.036),.014); boxy(b,lac("#2E6E8E"),(x-.40,y,z+.20),(.11,.13,.16),.03); boxy(b,lac("#2E6E8E"),(x+.45,y,z+.17),(.06,.10,.13),.02); b.put(steel(),bar((x+.28,y,z+.22),(x+.42,y,z+.22),.022,8)); b.put(lac(A),put(ball((.035,)*3,10,7),(x-.40,y-.15,z+.28)))
        def piece(q): q.put(bare(),put(lathe([(.002,-.28),(.055,-.28),(.055,-.20),(.12,-.12),(.13,-.04),(.06,.02),(.10,.08),(.10,.14),(.04,.20),(.03,.27),(.002,.27)],22),(0,0,0),(0,90,0))); [q.put(lac(c),put(lathe([(r-.02,v-.02),(r+.008,v),(r-.02,v+.02)],22),(0,0,0),(0,90,0))) for r,v,c in((.125,-.08,A),(.103,.11,H))]; q.put(lac(A),put(ball((.05,.012,.012),8,5),(-.08,-.126,0)))
        spinner(st,(x+.0,y,z+.22),piece,lambda t:Mt(rot=(t*300,0,0)))
        x,y=-1.20,1.08; b.put(lac(H),put(lathe([(.002,0),(.13,0),(.14,.02),(.15,.20),(.13,.21),(.12,.05),(.002,.05)],24),(x,y,z))); [b.put(lac(c),bar((x+u*.5,y+v,z+.05),(x+u*1.5,y+v,z+.40+h),.024,9)) for u,v,h,c in((-.08,.0,.0,A),(-.02,.03,.07,"#2F9E8C"),(.04,-.03,.03,"#4C78C9"),(.09,.02,-.02,"#EE8240"))]
        for i,(u,kk,c) in enumerate(((.30,1.,A),(.50,.8,"#2F9E8C"))): b.put(lac(c),put(lathe([(.002,0),(.02,.03),(.10,.12),(.11,.16),(.03,.19),(.02,.27),(.002,.275)],22),(x+u,y-.08,z),None,kk)); b.put(lac(H),put(lathe([(.09,.125),(.118,.142),(.09,.165)],22),(x+u,y-.08,z),None,kk))
        for i,(x_,y_) in enumerate(((-1.18,.70),(1.25,.55),(1.02,.72),(-1.42,.45))): a=np.linspace(0,11,34); b.put(bare(light_(MAPLE,.2)),ropes(np.stack([x_+a*.016,y_+np.cos(a+i)*.055,-.03+np.sin(a+i)*.055],-1)[None],.013,5,1,flat=.35))
        b.put(w1,put(board(boxline(1.66,.60,.08,56),.07,.02),(0,2.38,3.24))); O=boxline(1.60,.54,.08,60); b.put(lac(A),ropes(np.concatenate([flatline(O,2.34),flatline(O[:1],2.34)])[None]+np.array([0,0,3.24]),.018,6,1)); [tool_(b,q,(x_,2.27,3.20),1.32) for q,x_ in(("hammer",-1.30),("saw",-.84),("chisel",-.40),("chisel",.40),("spanner",.84),("hammer",1.30))]
        for q in(-1,1): shelf(b,q*1.36,1.70,.56); [ware(b,g,q*1.36+u,2.08,1.704,j+(q>0)*3,1.08) for j,u in enumerate((-.34,.0,.35))]
    b.make("set",st.root); return st
def place(shot):
    """The set stands behind the people, so its turned parts need fewer sides."""
    FINE[0]=.68
    try: return town(shot)
    finally: FINE[0]=1.
# ---------- light and camera ----------
def lamp(loc,size,power,col,to=(0,0,1.5),shadow=True,shape=None,diffuse=1.,shine=1.):
    L=bpy.data.lights.new("l","AREA"); L.energy=power; L.color=col; L.use_shadow=shadow; L.size=size; L.diffuse_factor=diffuse; L.specular_factor=shine
    if shape: L.shape="RECTANGLE"; L.size,L.size_y=shape
    if shadow: L.shadow_filter_radius=2.5; L.use_shadow_jitter=False
    o=bpy.data.objects.new("l",L); bpy.context.collection.objects.link(o); o.location=loc; o.rotation_euler=(V(to)-V(loc)).to_track_quat("-Z","Y").to_euler(); return o
def sky(w,strength,warm=(.20,.13,.10),cool=(.30,.52,.62)):
    """What the lacquer mirrors: a dark warm room with one tall bright window and a pale strip above."""
    t=w.node_tree; H=Mx.__new__(Mx); H.t=t; N=lambda typ,out=0,ins={},**kw:Mx.node(H,typ,out,ins,**kw); bg=next(x for x in t.nodes if x.type=="BACKGROUND"); d=N("ShaderNodeSeparateXYZ",0,{0:N("ShaderNodeTexCoord",0)}).node.outputs; M=lambda op,a,b=0.,c=0.:N("ShaderNodeMath",0,{0:a,1:b,2:c},operation=op); S=lambda v,a,b:N("ShaderNodeMapRange",0,{0:v,1:a,2:b,3:0.,4:1.},interpolation_type="SMOOTHSTEP")
    c=Mx.mix(H,S(d[2],-.5,.9),warm,cool); az=N("ShaderNodeMath",0,{0:d[0],1:M("MULTIPLY",d[1],-1.)},operation="ARCTAN2"); win=M("MULTIPLY",M("MULTIPLY",S(M("ABSOLUTE",M("SUBTRACT",az,-1.02)),.20,.15),S(M("ABSOLUTE",M("SUBTRACT",d[2],.30)),.44,.38)),S(M("ABSOLUTE",M("SUBTRACT",M("ABSOLUTE",M("SUBTRACT",az,-1.02)),.0)),.004,.012)); top=S(d[2],.72,.90); c=Mx.mix(H,win,c,(3.4,3.0,2.5)); c=Mx.mix(H,M("MULTIPLY",top,.7),c,(1.5,1.42,1.30)); t.links.new(c,bg.inputs[0]); bg.inputs[1].default_value=strength
def light(shot,w,h):
    sc=bpy.context.scene; R=sc.render; R.engine="BLENDER_EEVEE"; e=sc.eevee; e.taa_render_samples=12; e.use_raytracing=False; e.use_fast_gi=True; e.fast_gi_method="AMBIENT_OCCLUSION_ONLY"; e.fast_gi_distance=.7; e.shadow_ray_count=2; R.resolution_x=w; R.resolution_y=h; R.fps=FPS; R.use_persistent_data=True; sc.view_settings.view_transform="Standard"; sc.view_settings.look="None"; R.image_settings.file_format="PNG"; R.image_settings.compression=5
    wd=bpy.data.worlds.new("w"); sc.world=wd; wall=shot.get("wall",""); su,col,am,co=dict(problem=(1150,(1,.80,.62),.60,(.34,.48,.70)),answer=(1720,(1,.82,.56),.68,(.40,.54,.56))).get(shot.get("mood"),(1500,(1,.80,.56),.62,(.30,.52,.62))); sky(wd,am,cool=co)
    if not wall: R.film_transparent=True; R.image_settings.color_mode="RGBA"
    elif not BUILT: backdrop(wall)
    lamp((8.4,-11.4,7.0) if BUILT else (5.6,-7.6,5.0),.40 if BUILT else .26,su*(2.15 if BUILT else 1.),col); lamp((-5.5,-6.0,3.4),4,150,(.62,.80,1.),shadow=False,shine=.25); lamp((-3.4,-6.2,2.6),1,60,(1,.96,.90),shadow=False,shape=(.34,3.6),diffuse=.0,shine=1.); lamp((-3.2,5.4,4.6),1.6,300,(1,.70,.42),shadow=False)
    c=bpy.data.cameras.new("c"); q=bpy.data.objects.new("c",c); bpy.context.collection.objects.link(q); sc.camera=q
    if BUILT: c.dof.use_dof=True; c.dof.aperture_fstop=1.1; c.dof.focus_distance=8
    return q
def backdrop(wall):
    """A painted wall and a wooden floor for a portrait."""
    b=Bag(); y=2.2; b.put(chalk(wall),net(np.array([[(a,y,z) for a in(-14,0,14)] for z in(-1,14)]),np.array([[(a,z) for a in(-14,0,14)] for z in(-1,14)]),False)); c=light_(wall,.30); pat(b,bord("petal",wall,c,wall,c,name="frieze",shine=.0),-14,14,.30,.72,y-.03,80); n=len(SHOT.get("people",[1])); mandala(b,(0,y-.012,1.95),1.55,light_(wall,.12)) if n==1 else None
    b.put(bare(dark_(blend(MAPLE,wall,.35),.12),'plank',.8),net(np.array([[(a,v,0) for a in(-14,0,14)] for v in(-14,y)]),np.array([[(v,a) for a in(-14,0,14)] for v in(-14,y)]),False)); b.make("bg",None)
WIDTH=dict(phone=.18,ring=.32,chat=.37,lockphone=.18,paper=.23,form=.27,report=.23,mail=.32,book=.24,key=.16,lock=.25,money=.34,bottle=.15,mega=.42,cup=.24,clock=.25,star=.32,chart=.33) # half of what a hand shows
def view(cam,shot,people,cut,t):
    """The camera goes slowly around the turntable, a little above it, and comes nearer during each part."""
    for e,f in SWAY: e.matrix_basis=f(t)
    C=shot["cuts"]; i=max(k for k,c in enumerate(C) if c["t"]<=cut["t"]+1e-6); end=C[i+1]["t"] if i+1<len(C) else shot["n"]/FPS; u=min(1,max(0,(t-cut["t"])/max(.8,end-cut["t"]))); near=cut.get("near"); who=people[cut["who"]] if 0<=cut["who"]<len(people) else (people[0] if len(people)==1 else None); R=bpy.context.scene.render; asp=R.resolution_y/R.resolution_x
    if who is None: z=1.30; th=[p["c"].thing for p in people]; H=max(5.15 if KIND!=1 else 5.0,(2*GAP+1.42)*asp); z=.255*H-(.10 if all(th) else 0); x=0; L=62
    else:
        c=who["c"]; k=c.size; f,pw=flow(who,t,lambda q:(1.,WIDTH.get("phone" if q.get("call") else q.get("prop"),.0)) if q.get("prop") or q.get("call") else (0.,0.),GAPS); f=min(1,max(0,f)); x=who["at"][0]; hand=c.SX+.42*sum(c.arm_)+(.17 if near else .11)
        if near: hw=(c.sk.rx if not c.thing else c.halfw(c.HC))+.17; rt=max(hw,(hand+1.26*max(0,pw)+.02)*f+hw*(1-f)) if pw>.02 else hw; lf=hw; H=max((2.55 if not c.thing else 2.75),(lf+rt+.10)*asp); two_=flow(who,t,lambda q:1. if q.get('prop') in HOLD and not q.get('call') else 0.,GAPS); hat=c.look.get('hair') in('turban','bun','cap') and not c.thing; H=max(H,2.55+.62*max(0,two_)+(.25 if hat else 0)); z=c.eyez-(.03 if c.thing else .115)*H+(.10 if hat else .02); L=80
        else: lf=c.reach[0]+.16; rt=max(lf,hand+1.26*max(0,pw)*f+.02) if pw>.02 else lf; H=max((4.55 if KIND!=1 else 4.75) if not c.thing else 4.05,(lf+rt+.10)*asp); z=.262*H; L=62
        x+=(rt-lf)/2*k*(1 if near else .7); H*=k; z*=k
    H*=1.03-.05*ease(u); d=H*L/36; a=math.radians(5.0*math.sin(t*.42+shot["seed"])); r=math.radians(5.5 if near else 8.); cam.location=(x+d*math.sin(a)*math.cos(r),-d*math.cos(a)*math.cos(r),z+d*math.sin(r)); cam.rotation_euler=(V((x,0,z))-cam.location).to_track_quat("-Z","Y").to_euler(); cam.data.lens=L; cam.data.dof.focus_distance=d-.45
