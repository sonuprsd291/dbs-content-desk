"""World: sewn cloth dolls. Printed cotton, felt, yarn and buttons in a quilted world, soft light from a side window.
Everything is a net of points made with numpy: a rest shape is sewn once in make() and bent for every picture in act()."""
from stage import *
import kit, numpy as np
TAU=2*math.pi; PI=math.pi
_c={}                                   # materials and pictures of this shot
FRAME={("face",0):(2.14,2.50),("face",1):(1.70,2.85),("face",2):(1.92,2.75),("whole",0):(1.56,3.85),("whole",1):(1.38,3.55),("whole",2):(1.46,3.55),("thing",0):(1.22,3.0),("thing",1):(1.22,3.0),("thing",2):(1.22,3.0)} # stills: the middle and how much is seen
PLACE=""; MANY=1; KIND=0; PAL=["#C2446A","#F4C55C","#4A2340"]; GAP,TURN,SIDE=.66,10,1.66; BUILT=False
def start(shot):
    global KIND,PAL,GAP,TURN,SIDE,BUILT,PLACE,MANY
    PLACE=shot.get("place",""); MANY=len(shot.get("people",[1])); _c.clear(); SWAY.clear(); kit.RESTYLE[0]=restyle; KIND=int(shot.get("kind",0))%3; PAL=list(shot["pal"]); BUILT=False
    GAP,TURN,SIDE=((.66,10,1.70),(.70,7,1.86),(.70,9,1.74))[KIND]
# ---------- colours ----------
def lin(c): return np.array(rgb(c)[:3]) if isinstance(c,str) else np.array(c,float)[:3]
def blend(a,b,k): return lin(a)*(1-k)+lin(b)*k
def light_(c,k=.3): return blend(c,(1,1,1),k)
def dark_(c,k=.3): return lin(c)*(1-k)
def lum(c): c=lin(c); return .21*c[0]+.72*c[1]+.07*c[2]
def thread_on(c): return "#FFF1DA" if lum(c)<.42 else dark_(c,.62) # a thread that can be seen on this cloth
# ---------- small repeating pictures: the printing blocks ----------
def tile(name,f,N=256,fine=False):
    """Red and green are the two inks, blue is the height of the threads."""
    if name not in _c:
        y,x=(np.mgrid[0:N,0:N]+.5)/N; im=bpy.data.images.new(name,N,N,float_buffer=fine,is_data=True); px=np.ones((N,N,4),np.float32)
        for i,v in enumerate(f(x,y)): px[...,i]=np.clip(v,0,1)
        im.pixels.foreach_set(px.ravel()); im.update(); _c[name]=im
    return _c[name]
ink=lambda d,k=80:np.clip(.5-d*k,0,1)
cell=lambda x,y,cx,cy:((x-cx+.5)%1-.5,(y-cy+.5)%1-.5)
def soft(N,lo,hi,seed):
    """Even noise that repeats without a seam."""
    r=np.random.RandomState(seed).standard_normal((N,N)); f=np.fft.fft2(r); k=np.hypot(*np.meshgrid(np.fft.fftfreq(N)*N,np.fft.fftfreq(N)*N)); f*=np.exp(-((k-(lo+hi)/2)/((hi-lo)/2+1e-6))**2); q=np.real(np.fft.ifft2(f)); return np.clip(.5+q/(q.std()*5),0,1)
def oval(u,v,cx,cy,a,b,rot): c,s=math.cos(rot),math.sin(rot); x,y=(u-cx)*c+(v-cy)*s,-(u-cx)*s+(v-cy)*c; return (np.hypot(x/a,y/b)-1)*min(a,b)
def p_dots(x,y): return np.maximum.reduce([ink(np.hypot(*cell(x,y,a,a))-.105) for a in(.25,.75)]),x*0,x*0
def p_buti(x,y):
    r=g=x*0
    for cx,cy in((.25,.30),(.75,.80)):
        u,v=cell(x,y,cx,cy); a=np.arctan2(v-.05,u); q=np.hypot(u,v-.05); r=np.maximum(r,ink(q-(.088+.034*np.cos(6*a)))); g=np.maximum(g,ink(q-.034))
        g=np.maximum.reduce([g,ink(np.maximum(abs(u)-.010,abs(v+.13)-.07)),ink(oval(u,v,.055,-.125,.052,.020,.7)),ink(oval(u,v,-.055,-.125,.052,.020,PI-.7))])
    return r,g,x*0
def p_check(x,y): a=ink(abs((x*2)%1-.5)-.25,30); b=ink(abs((y*2)%1-.5)-.25,30); return a*.5+b*.5,x*0,x*0
def p_stripe(x,y): return ink(abs((x*2)%1-.5)-.17,40),ink(abs((x*2+.5)%1-.5)-.035,40),x*0
def p_ring(x,y): return ink(abs((y*2)%1-.5)-.25,40),x*0,x*0
def p_zig(x,y): t=abs((x*4)%1-.5); return ink(abs((y*4+t*1.0)%1-.5)-.16,24),ink(abs((y*4+t*1.0+.5)%1-.5)-.035,24),x*0
def p_ambi(x,y):
    r=g=x*0
    for cx,cy,m in((.25,.24,1),(.75,.74,-1)):
        u,v=cell(x,y,cx,cy); u=u*m; d=np.minimum.reduce([np.hypot(u-(.075*math.sin(k*2.5)-.02),v-(-.075+.215*k))-(.098*(1-k)**.8+.008) for k in np.linspace(0,1,18)]); r=np.maximum(r,ink(d)*(1-ink(abs(d+.024)-.007))); g=np.maximum(g,ink(np.hypot(u+.02,v+.075)-.034))
    return r,g,x*0
def p_plus(x,y): return np.maximum.reduce([ink(np.minimum(np.maximum(abs(u)-.085,abs(v)-.016),np.maximum(abs(v)-.085,abs(u)-.016))) for u,v in(cell(x,y,a,b) for a,b in((.25,.25),(.75,.75)))]),x*0,x*0
def p_hem(x,y):
    """A border for a hem: the edge is at y 0."""
    t=abs((x*4)%1-.5); q=np.hypot(((x*2)%1-.5)/2,(y-.62)*.62); a=np.arctan2(y-.62,((x*2)%1-.5)); r=np.maximum.reduce([ink(y-.09,30),ink(abs(y-.36)-.02,40),ink(abs(y-.90)-.02,40),ink(q-(.075+.03*np.cos(8*a)))]); return r,np.maximum(ink(np.maximum(.13-y,(y-.13)-(.5-t)*.38),40),ink(q-.030)),x*0
def p_weave(x,y):
    n=16; o=np.where((np.floor(x*n)+np.floor(y*n))%2==0,1,-1); u=(x*n)%1-.5; v=(y*n)%1-.5; h=np.maximum(np.cos(u*PI)*(.62+.38*o*np.cos(v*PI)),np.cos(v*PI)*(.62-.38*o*np.cos(u*PI))); return soft(len(x),1,5,3),x*0,h
def p_felt(x,y): return soft(len(x),1,7,5),soft(len(x),14,40,7),soft(len(x),18,64,9)
def p_yarn(x,y): h=abs(np.sin(PI*(x*3+y*2)))**.7; return h,x*0,h*.8+.2*soft(len(x),20,60,4)
def p_knit(x,y):
    """Rows of V-shaped stitches."""
    n=8; q=abs((x*n)%1-.5); s=np.sin(TAU*np.clip(q,0,.5))**.62; f=(y*n-q*1.5)%1; h=s*np.sin(PI*np.clip(f,0,1))**.5; return h,x*0,h
def p_rib(x,y): h=abs(np.sin(PI*x*8))**.7; f=(y*8-abs((x*16)%1-.5)*.9)%1; return h*(.6+.4*np.sin(PI*f)**.5),x*0,h*(.72+.28*np.sin(PI*f)**.5)
def p_quilt(x,y):
    """One patch of a quilt: running stitches along its seams and puffed in the middle."""
    a=np.minimum(x,1-x); b=np.minimum(y,1-y); d=np.minimum(a,b); s=np.where(a<b,y,x); return ink(np.maximum(abs(d-.075)-.011,abs((s*9)%1-.5)-.29),90),np.exp(-d/.018),np.clip(d*9,0,1)**.5
PRINT=dict(dots=p_dots,buti=p_buti,check=p_check,stripe=p_stripe,ring=p_ring,zig=p_zig,ambi=p_ambi,plus=p_plus,hem=p_hem)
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
    def out(s,**kw):
        for k,v in kw.items(): s.set(s.p.inputs[k.replace("_"," ")],v)
        return s.m
def fuzz(g,c,k):
    """The light catches the fine hairs where cloth turns away from you."""
    f=g.math("POWER",g.node("ShaderNodeLayerWeight",1,{0:.5}),2.6); return g.mix(g.math("MULTIPLY",f,k),c,(1,.97,.92))
def cotton(ground,pr=None,i1="#FFFFFF",i2=None,scale=2.,weave=4.6,k=.30):
    i2=i2 if i2 is not None else i1; key=("cotton",*np.round(np.r_[lin(ground),lin(i1),lin(i2)],3),pr,scale,weave)
    if key in _c: return _c[key]
    g=Mx("cotton"); uv=g.node("ShaderNodeUVMap",uv_map="u"); w=g.tex(tile("weave",p_weave),uv,weave); c=tuple(lin(ground))
    if pr: q=g.tex(tile(pr,PRINT[pr]),uv,scale); c=g.mix(q[0],c,lin(i1)); c=g.mix(q[1],c,lin(i2))
    c=g.mix(1.,c,g.mix(w[2],(.80,.785,.80),(1.05,1.05,1.045)),"MULTIPLY"); c=g.mix(g.math("MULTIPLY",w[0],.16),c,(.55,.42,.40),"MULTIPLY")
    _c[key]=g.out(Base_Color=fuzz(g,c,k),Roughness=.92,Specular_IOR_Level=.25,Normal=g.node("ShaderNodeBump",0,{"Strength":.42,"Distance":.005,"Height":w[2]})); return _c[key]
def felt(col,k=.42,name="felt"):
    key=(name,*np.round(lin(col),3))
    if key in _c: return _c[key]
    g=Mx(name); uv=g.node("ShaderNodeUVMap",uv_map="u"); w=g.tex(tile("feltt",p_felt),uv,2.2); c=g.mix(1.,lin(col),g.mix(w[1],(.80,.79,.80),(1.12,1.12,1.10)),"MULTIPLY"); c=g.mix(g.math("MULTIPLY",w[0],.22),c,(.70,.62,.66),"MULTIPLY")
    _c[key]=g.out(Base_Color=fuzz(g,c,k),Roughness=1.,Specular_IOR_Level=.12,Normal=g.node("ShaderNodeBump",0,{"Strength":.45,"Distance":.010,"Height":w[2]})); return _c[key]
def yarn(col,name="yarn"):
    key=(name,*np.round(lin(col),3))
    if key in _c: return _c[key]
    g=Mx(name); uv=g.node("ShaderNodeUVMap",uv_map="u"); w=g.tex(tile("yarnt",p_yarn),uv,1.); L=lin(col); c=g.mix(w[0],L*.42,L*1.25+.012)
    _c[key]=g.out(Base_Color=fuzz(g,c,.30),Roughness=.86,Specular_IOR_Level=.3,Normal=g.node("ShaderNodeBump",0,{"Strength":.7,"Distance":.012,"Height":w[2]})); return _c[key]
def knit(col,col2=None,rib=False,scale=1.8,pr=None,prs=1.,deep=.38):
    """Knitted rows; a second colour can be worked in as a pattern."""
    c2=col if col2 is None else col2; key=("knit",*np.round(np.r_[lin(col),lin(c2)],3),rib,scale,pr,prs,deep)
    if key in _c: return _c[key]
    g=Mx("knit"); uv=g.node("ShaderNodeUVMap",uv_map="u"); w=g.tex(tile("ribt" if rib else "knitt",p_rib if rib else p_knit),uv,scale); c=tuple(lin(col))
    if pr: c=g.mix(g.tex(tile(pr,PRINT[pr]),uv,prs)[0],c,lin(c2))
    c=g.mix(1.,c,g.mix(w[0],(deep,deep*.93,deep),(1.10,1.10,1.08)),"MULTIPLY")
    _c[key]=g.out(Base_Color=fuzz(g,c,.34),Roughness=.95,Specular_IOR_Level=.15,Normal=g.node("ShaderNodeBump",0,{"Strength":.9,"Distance":.022,"Height":w[2]})); return _c[key]
def plain(name,col,rough=.5,coat=0.,metal=0.,glow=0.):
    key=(name,*np.round(lin(col),3),rough)
    if key in _c: return _c[key]
    g=Mx(name); _c[key]=g.out(Base_Color=lin(col),Roughness=rough,Coat_Weight=coat,Coat_Roughness=.12,Metallic=metal,Emission_Color=lin(col),Emission_Strength=glow); return _c[key]
def thread(col): return plain("thread",col,.62)
def button_(col): return plain("button",col,.22,.8)
def satin(col): return plain("satin",col,.36,.15)
def gold(col="#E9B04A"): return plain("gold",col,.34,0,.55)
def restyle(name,col,ask):
    """What stage.py calls paper, metal, glass or a wall becomes cloth here."""
    if name in("eye","glint","hole","ink"): return button_(col)
    if name=="metal": return gold(col) if lum(col)<.62 and lin(col)[2]<.5*lin(col)[0] else satin(col)
    if name=="glass": return satin(col)
    if name in("w1","w2","sofa","acc","cover") or name[:1]=="b" and name[1:].isdigit(): return cotton(col,"dots",light_(col,.45),scale=2.4)
    return felt(col)
# ---------- nets of points ----------
_q={}
def quads(R,U,closed=True):
    """The faces of a net with R rows and U columns, and the same faces on the flat cloth."""
    k=(R,U,closed)
    if k not in _q:
        n=U if closed else U-1; i=np.arange(R-1)[:,None]; j=np.arange(n)[None]; a,b=i*U+j,i*U+(j+1)%U; F=np.stack([a,b,b+U,a+U],-1).reshape(-1,4); W=n+1; a=i*W+j; _q[k]=(F.astype(np.int32),np.stack([a,a+1,a+1+W,a+W],-1).reshape(-1,4).astype(np.int32))
    return _q[k]
def net(P,T=None,closed=True):
    """One part: rows and columns of points, and where each one lies on the flat cloth."""
    P=np.asarray(P,float); R,U=P.shape[:2]; F,G=quads(R,U,closed); W=U+1 if closed else U
    if T is None: T=np.zeros((R,W,2))
    return P.reshape(-1,3),F,np.asarray(T,float).reshape(-1,2),G
def unit(v): return v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-9)
def ropes(C,r,U=6,cap=2,ref=(.13,-1.,.21),sv=1.,flat=1.):
    """Many soft tubes with round ends at once. C: tube, point, xyz."""
    C=np.asarray(C,float); C=C[None] if C.ndim==2 else C; m,n=C.shape[:2]; r=np.asarray(r,float); r=np.broadcast_to(r[:,None] if r.ndim==1 and len(r)==m and m!=n else r,(m,n)); ref=np.asarray(ref,float)
    T=np.empty_like(C); T[:,1:-1]=C[:,2:]-C[:,:-2]; T[:,0]=C[:,1]-C[:,0]; T[:,-1]=C[:,-1]-C[:,-2]; T=unit(T); N=unit(ref-T*(T@ref)[...,None]); B=np.cross(T,N); a=PI/2*(np.arange(cap)+.25)/cap; b=a[::-1]
    X=np.concatenate([C[:,:1]-T[:,:1]*(r[:,:1]*np.cos(a))[...,None],C,C[:,-1:]+T[:,-1:]*(r[:,-1:]*np.cos(b))[...,None]],1); q=np.concatenate([r[:,:1]*np.sin(a),r,r[:,-1:]*np.sin(b)],1)
    N,B=(np.concatenate([np.repeat(v[:,:1],cap,1),v,np.repeat(v[:,-1:],cap,1)],1) for v in(N,B)); u=TAU*np.arange(U)/U; P=X[:,:,None]+(N[:,:,None]*np.cos(u)[:,None]*flat+B[:,:,None]*np.sin(u)[:,None])*q[:,:,None,None]
    R=n+2*cap; F,G=quads(R,U); k=np.arange(m)[:,None,None]; l=np.concatenate([np.zeros((m,1)),np.cumsum(np.linalg.norm(np.diff(X,axis=1),axis=2),1)],1)/(TAU*r.mean())*sv
    Tt=np.stack(np.broadcast_arrays((np.arange(U+1)/U)[None,None],l[:,:,None]),-1); return P.reshape(-1,3),(F[None]+k*R*U).reshape(-1,4),Tt.reshape(-1,2),(G[None]+k*R*(U+1)).reshape(-1,4)
def dash(A,B,r=.009): return ropes(np.stack([np.asarray(A,float),np.asarray(B,float)],1),r,5,1) if len(A) else None
def walk(P,step,closed=False):
    """Even steps along a line."""
    P=np.asarray(P,float); P=np.concatenate([P,P[:1]]) if closed else P; d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; n=max(1,int(round(d[-1]/step))); return lambda k:np.stack([np.interp(k/n*d[-1],d,P[:,i]) for i in range(P.shape[1])],-1),n
def running(P,step=.075,r=.009,fill=.56,closed=False):
    """Running stitches along a line."""
    f,n=walk(P,step,closed); k=np.arange(n)+.5; return dash(f(k-fill/2),f(k+fill/2),r)
def spline(P,n=8):
    """A smooth line through the points."""
    P=np.asarray(P,float); a=np.concatenate([2*P[:1]-P[1:2],P,2*P[-1:]-P[-2:-1]]); t=np.linspace(0,1,n,endpoint=False)[None,:,None]; p0,p1,p2,p3=(a[i:len(a)-3+i,None] for i in range(4)); return np.concatenate([(.5*(2*p1+(p2-p0)*t+(2*p0-5*p1+4*p2-p3)*t*t+(3*p1-p0-3*p2+p3)*t**3)).reshape(-1,P.shape[1]),P[-1:]])
def rows(P,R=22):
    """The same smooth line in R even rows."""
    s=spline(P,10); f,n=walk(s,1e9); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(s,axis=0),axis=1))]; q=np.linspace(0,d[-1],R); return np.stack([np.interp(q,d,s[:,i]) for i in range(s.shape[1])],-1),q
def turnm(rot): return np.array((Matrix.Rotation(math.radians(rot[2]),3,'Z')@Matrix.Rotation(math.radians(rot[1]),3,'Y')@Matrix.Rotation(math.radians(rot[0]),3,'X')))
def put(p,at=(0,0,0),rot=None,s=1.):
    if p is None: return None
    P=p[0]*np.asarray(s,float); P=P@turnm(rot).T if rot is not None else P; return (P+np.asarray(at,float),)+tuple(p[1:])
def pad(r,e=(1,1),U=28,R=16,f=None):
    """A stuffed ball or box."""
    a=(np.arange(R)+.5)/R*PI-PI/2; a=np.r_[-PI/2+.004,a,PI/2-.004]; t=PI/2+TAU*np.arange(U)/U; g=lambda v,k:np.sign(v)*abs(v)**k; ca,sa=g(np.cos(a),e[0])[:,None],g(np.sin(a),e[0])[:,None]; ca[0]=ca[-1]=.002; P=np.stack(np.broadcast_arrays(r[0]*ca*g(np.cos(t),e[1]),r[1]*ca*g(np.sin(t),e[1]),r[2]*sa),-1).copy(); P=f(P) if f else P
    L=lambda Q:np.r_[0,np.cumsum(np.linalg.norm(np.diff(Q,axis=0),axis=1))]; m=len(a)//2; u=L(np.concatenate([P[m],P[m][:1]])); v=L(P[:,U//2]); return net(P,np.stack(np.meshgrid(u-u[U//2],v-v[m]),-1))
def lathe(P,U=28,sq=(1,1),R=None,turn=0):
    """Round about the upright axis: P gives radius and height."""
    Q=np.asarray(P,float) if R is None else rows(P,R)[0]; t=PI/2+turn+TAU*np.arange(U)/U; d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Q,axis=0),axis=1))]; r=np.maximum(Q[:,:1],4e-4); return net(np.stack(np.broadcast_arrays(r*np.cos(t)*sq[0],r*np.sin(t)*sq[1],Q[:,1:2]),-1),np.stack(np.meshgrid(np.arange(U+1)/U*TAU*Q[:,0].max(),d),-1))
def loop(P,U=48):
    """A closed outline in U even points that starts at the top."""
    f,n=walk(np.asarray(P,float),1e9,True); P=np.asarray(P,float); Q=np.concatenate([P,P[:1]]); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Q,axis=0),axis=1))]; q=np.linspace(0,d[-1],U,endpoint=False); return np.stack([np.interp(q,d,Q[:,i]) for i in(0,1)],-1)
def ringline(P,n=8):
    """A smooth closed line through the points."""
    P=np.asarray(P,float); return spline(np.concatenate([P[-2:],P,P[:3]]),n)[2*n:(len(P)+2)*n]
def boxline(a,b,e=.3,n=48): t=PI/2+TAU*np.arange(n)/n; g=lambda v:np.sign(v)*abs(v)**e; return np.stack([a*g(np.cos(t)),b*g(np.sin(t))],-1)
def cut(O,th=.03,puff=.0,mid=None,K=5,back=True):
    """A piece cut from felt after an outline (x, z), as thick as th and stuffed by puff. Its front looks to -y."""
    O=np.asarray(O,float); m=O.mean(0) if mid is None else np.asarray(mid,float); k=np.sin(np.linspace(0,PI/2,K+1))[1:]; e=th/2; row=[]; B=max(0,.05-.0)
    f=lambda s,y:row.append((s,y)); g=lambda s:e+puff*math.sqrt(max(0,1-s*s))
    if back: f(.004,g(0)); [f(s,g(s)) for s in k[:-1]]; f(.975,e)
    f(1.,e*.55); f(1.,-e*.55); f(.975,-e); [f(s,-g(s)) for s in k[-2::-1]]; f(.004,-g(0))
    P=np.stack([np.concatenate([(m+(O-m)*s),np.full((len(O),1),y)],1)[:,[0,2,1]] for s,y in row]); u=np.concatenate([P,P[:,:1]],1); return net(P,np.stack([u[...,0],u[...,2]+u[...,1]*.5],-1))
def edge(O,th=.03,step=.075,deep=.04,r=.008,mid=None):
    """Blanket stitch around a cut piece."""
    O=np.asarray(O,float); m=O.mean(0) if mid is None else np.asarray(mid,float); f,n=walk(O,step,True); a=f(np.arange(n)); d=unit(m-a)*deep; y=lambda q,v:np.stack([q[:,0],np.full(len(q),v),q[:,1]],-1); b=f(np.arange(n)+1.); return dash(np.concatenate([y(a+d,-th/2-r*.5),y(a,-th/2)]),np.concatenate([y(a-d*.12,-th/2-r*.4),y(b,-th/2)]),r)
def inset(O,k,mid=None): O=np.asarray(O,float); m=O.mean(0) if mid is None else np.asarray(mid,float); return O-unit(O-m)*k
def flatline(O,y): return np.stack([O[:,0],np.full(len(O),y),O[:,1]],-1)
class Bag:
    """Collects parts by material and sews each lot into one object."""
    def __init__(s): s.d={}
    def put(s,m,p,w=None):
        """w: how loose each point hangs (0 is sewn on)."""
        if p is not None: s.d.setdefault(m.name,[m,[]])[1].append((p,np.zeros(len(p[0])) if w is None else np.broadcast_to(w,len(p[0]))))
        return s
    def make(s,name,on):
        out=[]
        for m,L in s.d.values():
            i=np.cumsum([0]+[len(p[0]) for p,_ in L]); j=np.cumsum([0]+[len(p[2]) for p,_ in L]); P=np.concatenate([p[0] for p,_ in L]); F=np.concatenate([p[1]+k for (p,_),k in zip(L,i)]); T=np.concatenate([p[2] for p,_ in L]); G=np.concatenate([p[3]+k for (p,_),k in zip(L,j)])
            out.append((mesh(name,P,F,m,T,G,on),P,np.concatenate([w for _,w in L])))
        return out
def mesh(name,P,F,m,T,G,on):
    me=bpy.data.meshes.new(name); me.vertices.add(len(P)); me.vertices.foreach_set("co",np.asarray(P,np.float32).ravel()); me.loops.add(F.size); me.loops.foreach_set("vertex_index",F.astype(np.int32).ravel()); me.polygons.add(len(F)); me.polygons.foreach_set("loop_start",np.arange(0,F.size,4,dtype=np.int32)); me.uv_layers.new(name="u"); me.uv_layers["u"].uv.foreach_set("vector",np.asarray(T,np.float32)[G.ravel()].ravel()); me.update(calc_edges=True); me.shade_smooth(); me.materials.append(m)
    o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); o.parent=on; return o
def move(o,P): o.data.vertices.foreach_set("co",np.asarray(P,np.float32).ravel()); o.data.update()
def buttonpart(b,m,th,at,r,n=None,holes=4,rot=0):
    """A sewn-on button: rim, dish and a cross of thread. n is the way it looks."""
    n=unit(np.asarray((0,-1,0) if n is None else n,float)); x=unit(np.cross(n,(0,0,1.))) if abs(n[2])<.95 else np.array((1.,0,0)); z=np.cross(x,n); M=np.stack([x,-n,z],1); f=lambda p:(p[0]@M.T+np.asarray(at,float),)+tuple(p[1:]) if p is not None else None
    q=lathe([(0,.0),(r*.93,.0),(r,.006+r*.10),(r,r*.22),(r*.90,r*.32),(r*.76,r*.30),(r*.68,r*.18),(0,r*.17)],22); P=q[0].copy(); P=np.stack([P[:,0],-P[:,2],P[:,1]],-1); b.put(m,f((P,)+tuple(q[1:])))
    h=r*.25; c=[(math.cos(PI/4+rot+i*PI/2)*h*1.25,math.sin(PI/4+rot+i*PI/2)*h*1.25) for i in range(4)]; y=-r*.23; A,B=(([c[0],c[1]],[c[2],c[3]]) if holes==4 else ([c[0]],[c[2]])); b.put(th,f(dash([(u,y,v) for u,v in A],[(u,y,v) for u,v in B],r*.085)))
# ---------- stage furniture and props, sewn ----------
class Sewn(Ch):
    """What stage.py puts together from boxes and tubes comes out stuffed and stitched."""
    def _part(s,p,m,head): b=Bag(); b.put(m,p); return b.make(s.n,s.head if head else s.root)[0][0]
    def blob(s,c,r,m,e=(1,1),head=False,rot=None,bend=None,seg=(56,32),col=None,sub=0):
        big=sorted(r)[1]; f=(lambda P:np.array([[tuple(bend(V(p))) for p in q] for q in P])) if bend else None; c=tuple(c)
        if e[0]<.45 and e[1]<.45 and not bend: e=(max(e[0],.20),max(e[1],.20))
        o=s._part(put(pad(r,e,28 if big>.05 else 14,14 if big>.05 else 8,f),c,rot),m,head)
        if e[0]<.45 and min(r[0],r[2])>.085 and not bend:
            col_=m.node_tree.nodes; O=boxline(r[0]-min(.035,r[0]*.2),r[2]-min(.035,r[2]*.2),.22); q=put(running(flatline(O,-r[1]*1.0),.07,.0075,.56,True),c,rot); s._part(q,thread(thread_on(m_colour(m))),head)
        return o
    def tube(s,pts,rad,m,head=False,res=20):
        rad=list(rad) if isinstance(rad,(list,tuple)) else [rad]*len(pts); q=spline(np.array([tuple(p)+(r,) for p,r in zip(pts,rad)]),5); return s._part(ropes(q[None,:,:3],q[None,:,3],8,2),m,head)
def m_colour(m):
    for k,v in _c.items():
        if v is m: return k[1:4]
    return (.5,.5,.5)
# ---------- the head ----------
class Skull:
    """A stuffed head: its outline seen from the front and how deep it is."""
    def __init__(s,rx,rz,d,sq=0.,full=2.,f=None):
        a=np.linspace(-PI,PI,721); e=1-.55*sq; R=1/((abs(np.cos(a))/rx)**(2/e)+(abs(np.sin(a))/rz)**(2/e))**(e/2); R=R*f(a) if f else R; s.a,s.R,s.rx,s.rz,s.d,s.full=a,R,rx,rz,d,full
    @classmethod
    def sewn(c,P,d,full=2.):
        """From an outline drawn as a line of points round the middle."""
        s=c(1,1,d,0,full); Q=np.asarray(P,float); a=np.arctan2(Q[:,1],Q[:,0]); i=np.argsort(a); a,R=a[i],np.hypot(Q[:,0],Q[:,1])[i]; s.R=np.interp(s.a,np.r_[a-TAU,a,a+TAU],np.tile(R,3)); s.rx,s.rz=abs(Q[:,0]).max(),abs(Q[:,1]).max(); return s
    def rim(s,a): return np.interp((a+PI)%TAU-PI,s.a,s.R)
    def y(s,x,z): q=np.minimum(1,np.hypot(x,z)/s.rim(np.arctan2(z,x))); return -s.d*np.maximum(0,1-q**s.full)**.5
    def at(s,x,z,push=0.):
        """The place on the face at x, z, lifted a little off the cloth."""
        x,z=np.broadcast_arrays(np.asarray(x,float),np.asarray(z,float)); p=np.stack([x,s.y(x,z),z],-1); return p+s.nor(x,z)*np.asarray(push)[...,None] if np.any(push) else p
    def nor(s,x,z):
        h=.012; gx=(s.y(x+h,z)-s.y(x-h,z))/(2*h); gz=(s.y(x,z+h)-s.y(x,z-h))/(2*h); return unit(np.stack([gx,-np.ones_like(gx),gz],-1))
    def out(s,d,push=0.):
        """Where the direction d leaves the head."""
        d=unit(np.asarray(d,float)); t=1/np.sqrt((np.hypot(d[...,0],d[...,2])/s.rim(np.arctan2(d[...,2],d[...,0])))**2+(d[...,1]/s.d)**2); return d*(t+np.asarray(push))[...,None]
def polar(az,el): az,el=np.radians(az),np.radians(el); return np.stack(np.broadcast_arrays(np.sin(az)*np.cos(el),-np.cos(az)*np.cos(el),np.sin(el)),-1)
# ---------- moving: every change swings in, late things swing out ----------
def swing(f,z,late=0.):
    """How far a change has come after dt seconds: a soft start, past the goal and back."""
    w=TAU*f; q=w*math.sqrt(1-z*z)
    def S(dt): dt-=late; return 0. if dt<=0 else 1-math.exp(-z*w*dt)*(math.cos(q*dt)+z*w/q*math.sin(q*dt))
    return S
BODY=swing(1.9,.52); HEAD=swing(1.7,.36,.05); ARM=swing(1.75,.38,.04); HAND=swing(1.6,.27,.10); LOOSE=swing(1.45,.20,.13); FACE=swing(3.4,.80); LID=swing(3.6,.9,.02)
def flow(o,t,val,S):
    """The value now: every earlier change still swings a little, so nothing ever jumps."""
    K=o["keys"]; last=np.asarray(val(K[0]),float); x=last.copy()
    for k in K[1:]:
        if k["t"]>t+1e-6: break
        y=np.asarray(val(k),float); x=x+(y-last)*S(t-k["t"]); last=y
    return x
def kick(o,t,faces,f=2.2,z=.22,late=0.):
    """A push at the moment one of these feelings starts, dying away."""
    s=0.
    for k in o["keys"][1:]:
        dt=t-k["t"]-late
        if k["face"] in faces and dt>0: w=TAU*f; s+=math.exp(-z*w*dt)*math.sin(w*math.sqrt(1-z*z)*dt)*min(1,dt/.06)
    return s
def loud(o,t,wide=1.):
    """The voice now, from the pictures around this one."""
    T=o["talk"]
    if not T: return 0.
    f=t*FPS; i=np.arange(int(f)-4,int(f)+6); w=np.exp(-((i-f)/wide)**2); return float((w*np.array([T[int(j)] if 0<=j<len(T) else 0. for j in i])).sum()/w.sum())
MOOD=dict( # brow in, out, arch, | mouth curve, width, open, wave | lid up, slant, lid low | eye, button | blush
 calm=(.205,.185,.030,.050,.118,.0,.0,.07,.0,.0,1.,1.,.55),happy=(.250,.220,.045,.085,.160,.62,.0,.0,.0,.26,1.02,1.03,1.),proud=(.235,.215,.042,.078,.150,.0,.0,.30,.05,.12,1.,1.,.85),worried=(.262,.150,.006,-.020,.105,.0,.020,.10,-.26,.0,1.03,.90,.45),
 sad=(.245,.120,.0,-.062,.110,.0,.0,.32,-.36,.0,.98,1.,.45),angry=(.105,.232,.0,-.052,.120,.0,.0,.32,.46,.08,1.,.96,1.6),shocked=(.330,.280,.045,-.012,.074,.80,.0,.0,.0,.0,1.24,.74,.3),tired=(.180,.150,.012,-.012,.090,.10,.0,.60,-.10,.10,.98,1.,.35))
# an arm: wrist from the shoulder, where the elbow points, turn of the hand, where the hand points (all for the arm on the right of the picture)
ARMS=dict(down=((.17,-.07,-.70),(1,.35,0),0.,(.10,-.12,-1)),up=((.47,-.12,.50),(.9,.1,-.8),PI,(.30,-.1,1)),hip=((.11,-.05,-.50),(1,.30,.1),.3,(-.75,-.30,-.55)),chin=((-.12,-.36,.02),(.75,.1,-.8),PI,(-.42,-.15,.8)),slack=((.03,-.22,-.70),(.5,.5,0),0.,(0,-.06,-1)),
 fist=((.50,-.24,.10),(.55,.1,-1),PI,(.02,-.10,1)),cheek=((.13,-.26,.30),(1,.0,-.6),PI,(-.26,.0,1)),limp=((.09,-.12,-.74),(.8,.4,0),0.,(.04,-.05,-1)),show=((.28,-.40,-.30),(1,.35,-.6),PI,(.06,-.14,1)),call=((.25,-.16,.26),(1,.1,-.7),PI,(-.10,.02,1)),
 two=((.13,-.50,-.46),(1,.3,-.3),PI*.75,(-.50,-.38,.30)),talk1=((.24,-.36,-.10),(1,.2,-.7),PI,(.35,-.35,.9)),talk2=((.30,-.30,-.24),(1,.2,-.6),PI*.8,(.8,-.35,.5)))
STAND=dict( # left arm, right arm | head: nod, roll, turn | slump, lean, sink, stretch | feet apart, toes out, knees out | hair up
 calm=("down","down",(1,-4,0),(.04,.0,.0,.0),(.19,32,.3),.0),happy=("up","up",(-7,6,0),(-.10,.03,.0,.03),(.22,38,.4),.12),proud=("hip","hip",(-9,-4,0),(-.16,.0,.0,.02),(.25,42,.4),.0),worried=("chin","chin",(4,8,6),(.14,-.05,.05,-.01),(.12,-14,-.8),.05),
 sad=("slack","slack",(4,-9,0),(.42,.04,.10,-.02),(.14,-6,-.2),-.05),angry=("hip","fist",(5,5,0),(.16,-.03,.02,.0),(.27,30,.6),.42),shocked=("cheek","cheek",(-6,0,0),(-.12,.0,-.02,.06),(.24,20,.2),1.),tired=("limp","limp",(8,17,0),(.24,.12,.08,-.02),(.17,24,.3),-.05))
# short arms on a wide cushion reach round to the front
WIDE=dict(ARMS,down=((.20,-.10,-.66),(1,.35,0),0.,(.12,-.12,-1)),chin=((-.24,-.50,-.22),(1,-.45,-.35),PI*.9,(-.40,-.30,.75)),cheek=((.02,-.44,.36),(1,-.3,-.6),PI,(-.10,-.05,1)),hip=((.16,-.12,-.40),(1,.1,.3),.3,(-.9,-.25,-.35)),slack=((.04,-.30,-.64),(.6,.2,0),0.,(0,-.1,-1)),limp=((.10,-.18,-.70),(.8,.4,0),0.,(.04,-.05,-1)),show=((.16,-.52,.02),(1,.1,-.6),PI,(.06,-.14,1)),two=((-.16,-.62,-.16),(1,-.1,-.5),PI*.8,(-.40,-.45,.60)),call=((.12,-.36,.64),(1,.1,-.7),PI,(-.06,-.05,1)),talk1=((.20,-.42,.08),(1,.1,-.7),PI,(.30,-.35,.9)),talk2=((.32,-.38,-.10),(1,.1,-.6),PI*.8,(.8,-.35,.5)))
TOYS=dict(WIDE,chin=((-.30,-.46,-.44),(1,-.2,-.4),PI*.9,(-.42,-.22,.62)))
STOUT=dict(ARMS,down=((.34,-.08,-.62),(1,.35,0),0.,(.06,-.12,-1)),up=((.50,-.12,.46),(.9,.1,-.8),PI,(.30,-.1,1)),hip=((.25,-.12,-.40),(1,.30,.1),.3,(-.75,-.30,-.55)),chin=((-.20,-.42,.04),(.75,.1,-.8),PI,(-.42,-.15,.8)),slack=((.14,-.34,-.62),(.6,.4,0),0.,(0,-.06,-1)),cheek=((.17,-.30,.32),(1,.0,-.6),PI,(-.22,.0,1)),limp=((.30,-.14,-.66),(.8,.4,0),0.,(.04,-.05,-1)),show=((.36,-.44,-.18),(1,.35,-.6),PI,(.06,-.14,1)),call=((.23,-.20,.30),(1,.1,-.7),PI,(-.08,.02,1)),two=((.06,-.62,-.38),(1,.3,-.3),PI*.75,(-.50,-.36,.28)),talk1=((.32,-.40,-.06),(1,.2,-.7),PI,(.35,-.35,.9)),talk2=((.40,-.34,-.20),(1,.2,-.6),PI*.8,(.8,-.35,.5)))
SOFT=dict(WIDE,two=((-.12,-.60,-.74),(1,.1,-.3),PI*.8,(-.40,-.50,.50)),show=((.22,-.50,-.10),(1,.2,-.5),PI,(.10,-.14,1)))
def ik(a,b,l1,l2,out):
    """Elbow or knee, and the wrist or ankle where it can really be."""
    d=b-a; n=np.linalg.norm(d)+1e-9; u=d/n; L=(l1+l2)*.997; n2=min(n,L); b=a+u*n2; o=out-u*(out@u); o=o/(np.linalg.norm(o)+1e-9); k=(l1*l1-l2*l2+n2*n2)/(2*n2); return a+u*k+o*math.sqrt(max(0,l1*l1-k*k)),b
def aside(o,t,shot):
    """In a close shot of one of two people the other steps out of the picture."""
    if o["n"]!=2 or "cuts" not in shot: return 0.
    c=[c for c in shot["cuts"] if c["t"]<=t+1e-6][-1]; return (-.5,.5)[o["i"]] if c.get("near") and c["who"]==1-o["i"] else 0.
class Limb:
    """Arm or leg sewn straight, then bent along a line. In the rest shape x is its side, y its depth, z how far down it is."""
    def __init__(s,bag,name,on,stops): s.stops=np.asarray(stops,float); s.o=bag.make(name,on); s.pre=None
    def bend(s,pts,twist=0.,ref=(0,1.,.12),n=9):
        C=spline(np.asarray(pts,float),n); T=np.empty_like(C); T[1:-1]=C[2:]-C[:-2]; T[0]=C[1]-C[0]; T[-1]=C[-1]-C[-2]; T=unit(T); r=np.asarray(ref,float); N=unit(r-T*(T@r)[:,None]); B=np.cross(T,N)
        if s.pre is None:
            k=np.arange(len(C))/n; sv=np.interp(k,np.arange(len(s.stops)),s.stops); s.pre=[]
            for o,P,_ in s.o: i=np.clip(np.searchsorted(sv,P[:,2])-1,0,len(sv)-2); s.pre.append((i,((P[:,2]-sv[i])/(sv[i+1]-sv[i]))[:,None],np.clip((P[:,2]-s.stops[1]*.75)/(s.stops[2]-s.stops[1]*.75),0,1)))
        for (o,P,_),(i,f,w) in zip(s.o,s.pre):
            f1=np.clip(f,0,1); c=C[i]*(1-f)+C[i+1]*f; nn=N[i]*(1-f1)+N[i+1]*f1; bb=B[i]*(1-f1)+B[i+1]*f1; a,b=P[:,0],P[:,1]; q=twist*w*w*(3-2*w); ca,sa=np.cos(q),np.sin(q); move(o,c+bb*(a*ca-b*sa)[:,None]+nn*(a*sa+b*ca)[:,None])
class Shape:
    """A sewn bag round the body: rows of height, half width, half depth and folds, from the hem up."""
    def __init__(s,R,n=24,U=48,k=9,ph=0.): s.r,s.v=rows([tuple(r)+(0,)*(5-len(r)) for r in R],n); s.U=U; s.k=k; s.ph=ph
    def ring(s,i_z,th,push=0.):
        r=s.r; w,d,cy,fo=(np.interp(i_z,r[:,0],r[:,j]) for j in(1,2,3,4)); f=1+fo*np.cos(s.k*th+s.ph)+fo*.45*np.cos((2*s.k-3)*th+1.3+s.ph); return np.stack(np.broadcast_arrays((w*f+push)*np.cos(th),cy+(d*f+push)*np.sin(th),i_z),-1)
    def net(s,hem=True):
        t=PI/2+TAU*np.arange(s.U)/s.U; z=s.r[:,0:1]; P=s.ring(z,t[None]); v=s.v; 
        if hem: P=np.concatenate([s.ring(z[:1]+.05,t[None],-.022),s.ring(z[:1]+.004,t[None],-.016),P]); v=np.r_[v[0]-.05,v[0]-.01,v]
        c=TAU*s.r[:,1:3].mean(1).max(); return net(P,np.stack(np.meshgrid(np.arange(s.U+1)/s.U*c,v),-1))
    def front(s,x,z,push=0.):
        """The place on the front of the bag at x, z."""
        x,z=np.broadcast_arrays(np.asarray(x,float),np.asarray(z,float)); w=np.interp(z,s.r[:,0],s.r[:,1]); return s.ring(z,-np.arccos(np.clip(x/w,-.999,.999)),push)
    def hoop(s,z,push=.006,step=.075,r=.0085,fill=.56,n=90,arc=None): t=np.linspace(*(arc or (0,TAU)),n); return running(s.ring(np.full(n,z),t,push),step,r,fill)
def panel(S,f,z0,z1,push=.014,R=12,C=11,puff=.012,top=0.):
    """A flat piece sewn on the front of a bag. f(z) gives its left and right edge."""
    k=np.linspace(0,1,R)[:,None]; u=np.linspace(-1,1,C)[None]; e=np.sign(u)*(1-(1-abs(u))**1.35); z=z0+(z1-z0)*k; a,b=f(z); x=(a+b)/2+(b-a)/2*e; q=np.clip(np.minimum(1-abs(e),np.minimum(k,1-k)*(z1-z0)/abs(b-a).max()*2)*5,0,1)**.5; P=S.front(x,np.broadcast_to(z,x.shape),0)+0.; P=S.front(x,np.broadcast_to(z,x.shape),push*(.15+.85*q)+puff*q); return net(P,np.stack([x,np.broadcast_to(z,x.shape)],-1),False)
def outline(S,f,z0,z1,push=.02,inset_=.022,n=16,close=True):
    z=np.linspace(z0+inset_,z1-inset_,n); a,b=f(z); L=S.front(a+inset_,z,push); R=S.front(b-inset_,z,push); return np.concatenate([L[::-1],S.front(np.linspace((a+inset_)[0],(b-inset_)[0],n),z[:1],push),R]+([S.front(np.linspace((b-inset_)[-1],(a+inset_)[-1],n),z[-1:],push)] if close else []))
# ---------- the dolls ----------
rnd=lambda n,s=1:np.random.RandomState(s).uniform(-1,1,n)
MEN=lambda a:np.interp(abs(a),[0,35,56,72,95,115,150,180],[47,42,25,5,-6,-22,-34,-36]); WOMEN=lambda a:np.interp(abs(a),[0,30,58,78,100,140,180],[50,41,19,0,-12,-32,-38])
class Doll(Sewn):
    def __init__(s,name,look,at,turn,scale):
        super().__init__(name,at,turn,scale); s.look=look; s.size=scale; s.thing=bool(look.get("body")); s.sc=look.get("skin","#B87444"); s.hc=look.get("hairColor","#1B1512"); s.bag=Bag(); s.hd=Bag(); s.hr=Bag(); s.bd=Bag(); s.acc=look.get("hatColor",PAL[1])
        s.skin=cotton(s.sc,k=.22); s.seam=blend(s.sc,"#3A1410",.55); s.build(); s.root.rotation_mode=s.head.rotation_mode="XYZ"
        s.parts=s.bag.make(name,s.root); s.hd.make(name+"h",s.head); s.hairs=s.hr.make(name+"y",s.head); s.beards=s.bd.make(name+"b",s.head); bar=BUILT and PLACE in("shop","office","workshop"); s.lift=np.array([0,-.92,.86] if s.thing else [0,0,.34] if s.soft else [0,0,.20] if s.wool else [0,0,0])*bar; s.eyez=s.HC+s.lift[2]/scale+(s.f["ez"] if s.soft or s.wool else 0) # things stand on the counter, cushions on a stool behind it
    # ----- yarn on the head -----
    def lay(s,d0,d1,n=10,up=.03,arch=0.,tip=0.,wob=.008,seed=1):
        """Strands of yarn laid over the head from one direction to another."""
        k=np.linspace(0,1,n)[None,:,None]; d0,d1=np.broadcast_arrays(unit(np.asarray(d0,float)),unit(np.asarray(d1,float))); d0,d1=d0[:,None],d1[:,None]; w=np.maximum(np.arccos(np.clip((d0*d1).sum(-1,keepdims=True),-1,1)),1e-3); d=(np.sin((1-k)*w)*d0+np.sin(k*w)*d1)/np.sin(w); q=k[...,0]; j=rnd((len(d0),1),seed)*wob
        return s.sk.out(d,up+arch*np.sin(PI*np.clip(q,0,1))**.8+tip*q**3+j)
    def yarns(s,C,r=.03,w=None,bag=None,m=None,U=6,cap=2,flat=1.):
        C=np.asarray(C,float); W=np.zeros(C.shape[:2]) if w is None else np.broadcast_to(w,C.shape[:2]); W=np.concatenate([np.repeat(W[:,:1],cap,1),W,np.repeat(W[:,-1:],cap,1)],1); (bag or s.hr).put(m or yarn(s.hc),ropes(C,r,U,cap,flat=flat),np.repeat(W.reshape(-1),U))
    def wig(s,line,m=None,up=.016,drop=2):
        """Felt under the yarn, so no skin looks through."""
        az=np.linspace(-180,180,49)[:-1]; k=np.linspace(0,1,9)[:,None]; el=89.5+(line(az)-drop+9*np.clip((62-abs(az))/20,0,1)-89.5)*k; P=s.sk.out(polar(np.broadcast_to(az,el.shape),el),up*np.clip((1-k)*6,.25,1)); s.hd.put(m or felt(dark_(s.hc,.25)),net(P))
    def hairdo(s):
        L=s.look; k=L.get("hair","crop"); sk=s.sk; r=.034; acc=s.acc; am=cotton(acc,"dots",light_(acc,.55),scale=2.6); lin_=np.linspace; loose=lambda n,a=.10:lin_(0,1,n)[None]**2*a; Z=sk.rz
        sides=lambda a0,a1,n,up0,up=.03,**q:[s.yarns(s.lay(polar(z*lin_(a0,a1,n),up0),polar(z*lin_(a0,a1,n),MEN(lin_(a0,a1,n))-1),7,up,.02,**q),r,loose(7,.05)) for z in(-1,1)]
        if k in("crop","spark"):
            s.wig(MEN)
            for n,e,u,sd in((44,-2,.032,1),(38,13,.068,2)): a=lin_(-180,180,n,endpoint=False)+sd*4; s.yarns(s.lay(np.stack([np.sin(np.radians(a))*.16,.10-np.cos(np.radians(a))*.16,a*0+1],-1),polar(a+10,MEN(a+10)+e+rnd(n,sd)*3),10,u,.03,.022,seed=sd),r,loose(10,.07))
            if k=="spark":
                n=22; a=lin_(0,TAU*2,n,endpoint=False); q=(.35+.65*((np.arange(n)*7)%n)/n); base=s.sk.out(np.array([[.02,-.22,1.]]),.05)[0]; t=lin_(0,1,8)[None,:,None]; d=np.stack([np.cos(a)*q,np.sin(a)*q*.8-.10,1.25-.45*q],-1)[:,None]; C=base+np.stack([np.cos(a),np.sin(a),a*0],-1)[:,None]*.035+d*t*.40+np.stack([np.cos(a)*q,np.sin(a)*q,-1.1*q],-1)[:,None]*t**3*.15
                s.yarns(C,.030,lin_(0,1,8)[None]**1.5*.55); s.hr.put(satin(acc),put(lathe([(.055,-.045),(.085,-.03),(.09,0),(.085,.03),(.055,.045)],16),base+(0,-.01,.075),(10,0,0)))
        elif k=="side":
            s.wig(MEN)
            for n,e,u,sd in((19,0,.034,1),(17,9,.074,2)): q=lin_(0,1,n); d0=np.stack([q*0-.34,-.74+1.15*q,q*0+.80],-1); s.yarns(s.lay(d0,polar(38+136*q,MEN(38+136*q)+e+rnd(n,sd)*2),11,u,.055,.0,seed=sd),r,loose(11,.06)); s.yarns(s.lay(d0,polar(-(40+134*q),MEN(40+134*q)+e+rnd(n,sd+4)*2),8,u,.015,.0,seed=sd+4),r,loose(8,.05))
        elif k=="slick":
            s.wig(MEN); sides(66,176,17,34); t=lin_(0,1,15)[None]
            for n,u,sd in((31,.034,1),(27,.076,2)): a=lin_(-66,66,n); b_=np.radians(a); s.yarns(s.lay(polar(a,MEN(a)-1),np.stack([np.sin(b_)*.62,.80+0*a,.10-.35*abs(np.sin(b_))],-1),15,u+(.085*np.exp(-((t-.16)/.15)**2)+.03*np.sin(PI*t))*np.cos(b_*.9)[:,None],.0,seed=sd),r*.98,.02)
        elif k=="curly":
            s.wig(MEN); n=132; i=np.arange(n); z=1-(i+.5)/n*1.42; az=np.degrees(i*2.39996)%360-180; el=np.degrees(np.arcsin(z)); ok=el>MEN(az)+5; az,el=az[ok],el[ok]; m=len(az); c=s.sk.out(polar(az,el),.055+.045*(np.arange(m)%2)); no=unit(c); a=unit(np.cross(no,rnd((m,3),5)+.01)); t=lin_(0,TAU*1.12,11)[None,:,None]; R=(.070+.014*rnd(m,8))[:,None,None]; s.yarns(c[:,None]+(no[:,None]*np.cos(t)+a[:,None]*np.sin(t))*R+np.cross(no,a)[:,None]*(t/TAU-.5)*.05,.027,.22,U=5)
        elif k=="bald":
            sides(78,178,16,24); s.hd.put(felt(dark_(s.hc,.1)),None); O=boxline(.10,.085,.25,24); q=put(cut(O,.012,.006),(0,0,0)); b=unit(polar(24,56)); p=s.sk.out(b,.006); R=(-52,14,20)
            pm=cotton(PAL[1],"check",PAL[0],scale=4); s.hd.put(pm,put(q,p,R)); s.hd.put(thread(thread_on(s.sc)),put(edge(O,.016,.04,.032,.0065),p,R))
        elif k=="cap":
            sides(62,178,18,20); az=lin_(-180,180,49)[:-1]; kk=lin_(0,1,10)[:,None]; line=26-10*(1-np.cos(np.radians(az)))/2; el=89.5+(line-89.5)*kk; m=felt(acc); up=.075+.03*np.sin(PI*kk); s.hd.put(m,net(s.sk.out(polar(np.broadcast_to(az,el.shape),el),np.broadcast_to(up,el.shape)*np.clip((1.04-kk)*9,.3,1))))
            th=thread(thread_on(acc)); [s.hd.put(th,running(s.sk.out(polar(np.full(12,a),lin_(84,30,12)),.108+.0*a),.07,.0075)) for a in(-150,-90,-30,30,90,150)]
            u=lin_(-1,1,21); v=lin_(0,1,6)[:,None]; aa=np.radians(54*u); e0=s.sk.out(polar(54*u,26+0*u),.06); P=e0+np.stack([np.sin(aa)*.55*0,-np.cos(aa*1.45)*1.,-.28+0*u],-1)*(.30*v[...,None])+np.array([0,0,.03])*np.sin(PI*v)[...,None]; dn=np.array([0,0,-.032]); s.hd.put(m,net(np.concatenate([P,P[::-1]+dn]),None,False)); s.hd.put(th,running(P[5]*.995+(0,.0,.012),.06,.0075)); buttonpart(s.hd,button_(PAL[0]),th,s.sk.out(np.array([0,.0,1.]),.10),.055,(0,-.3,1))
        elif k=="turban":
            sides(74,178,15,22); az=lin_(-180,180,49)[:-1]; kk=lin_(0,1,8)[:,None]; el=89.5+(32+0*az-89.5)*kk; s.hd.put(am,net(s.sk.out(polar(np.broadcast_to(az,el.shape),el),.10*np.ones_like(el)))); t=lin_(0,TAU,41); X=(sk.rx+.075); Y=(sk.d+.085)
            for i,(z,tl,rr) in enumerate(((.275,.10,.085),(.275,-.10,.085),(.375,.15,.092),(.375,-.15,.092),(.485,.12,.086),(.495,-.10,.078))): f=math.sqrt(max(.05,1-((z-.06)/(Z*1.36))**2)); s.yarns(np.stack([np.sin(t)*X*f,-np.cos(t)*Y*f+.01,z*Z/.475+tl*np.sin(t)-.05*np.cos(t)*0+.035*np.cos(t)],-1)[None],rr,None,s.hd,am,U=10,flat=.72)
            u=lin_(-1.05,1.05,33); v=lin_(0,1,5)[:,None]; P=np.stack([np.sin(u)*.30*v,-.0+.035*np.where(np.arange(33)%2,1,-1)*v,np.cos(u)*.30*v],-1); s.hd.put(cotton(acc,"stripe",light_(acc,.5),scale=4),put(net(P,np.stack(np.broadcast_arrays(u[None]*.4,v*.3),-1),False),(.10,-.12,Z*1.20),(8,14,0))); buttonpart(s.hd,button_(PAL[0]),thread("#FFF1DA"),(0,-Y*.93-.05,.375*Z/.475),.075,(0,-1,.35))
        elif k in("bun","plait","long"):
            s.wig(WOMEN)
            for n,e,u,sd in((23,0,.034,1),(21,7,.072,2)):
                q=lin_(0,1,n)
                for z in(-1,1):
                    d0=np.stack([q*0+z*.02,-.70+1.25*q,q*0+.86],-1)
                    if k=="bun": a=z*(7+169*q); s.yarns(s.lay(polar(a,WOMEN(a)+e*.6-2),np.array([[0,.30,1.]]),10,u,.015,seed=sd+z),r)
                    else: a=z*(56+118*q); s.yarns(s.lay(d0,polar(a,WOMEN(a)+e+rnd(n,sd)*2),11,u,.03,seed=sd+z),r,loose(11,.03))
            if k=="bun":
                c=np.array([0,.12,Z+.135]); s.hr.put(yarn(s.hc),put(pad((.165,.155,.15)),c),.10); t=lin_(0,TAU,25)[None]; f=lin_(-1,1,7)
                for R in((0,0,0),(78,20,0),(68,-50,30)): C=np.stack([np.cos(t)*.17*np.sqrt(1-(f*.7)**2)[:,None],np.sin(t)*.17*np.sqrt(1-(f*.7)**2)[:,None],np.broadcast_to((f*.7*.17)[:,None],(7,25))],-1); s.yarns(c+C@turnm(R).T,.021,.10,U=5)
                for z in(-1,1): d=unit(np.array([z*.75,-.12,.62])); s.hr.put(plain("needle","#E8B878",.4,.4),ropes(np.array([[c-d*.27,c+d*.30]]),[[.012,.017]],8),.10); s.hr.put(button_(acc),put(pad((.036,.036,.036),U=14,R=8),c+d*.32),.10)
            if k=="long":
                for z in(-1,1):
                    for n,u,sd in((13,.05,1),(12,.095,2)): a=z*lin_(68,168,n); p0=s.sk.out(polar(a,8+0*a),u); p1=s.sk.out(polar(a,-34+0*a),u+.05); L_=.52+.10*rnd(n,sd); C=np.stack([p0,p1*.5+p0*.5+(p1-p0)*.05,p1,p1*np.array([1.03,1.02,1])-np.array([0,0,1])*L_[:,None]*.5,p1*np.array([.96,1.05,1])-np.array([0,0,1])*L_[:,None]],1); C=np.stack([spline(c,3) for c in C]); s.yarns(C,r,np.clip(-C[...,2]-.05,0,2)*.75)
                t=lin_(-104,104,25); s.yarns(s.sk.out(polar(t,56-24*(abs(t)/104)**2*2.6),.10)[None],.05,None,s.hd,satin(acc),U=8,flat=.55)
            if k=="plait": s.plait([(-.36,.14,-.20),(-.47,.02,-.36),(-.49,-.15,-.54),(-.46,-.26,-.76),(-.43,-.30,-1.02)])
        elif k=="wrap":
            th=lin_(0,TAU,61)[:-1]; kk=lin_(0,1,12)[:,None]; a0=np.radians(57-5*np.sin(th)); al=a0+(PI-.01-a0)*kk; d=np.stack([np.cos(th)*np.sin(al),-np.cos(al),np.sin(th)*np.sin(al)],-1); bulge=.02+.075*np.clip(kk*7,0,1)+.012*np.sin(th*7+kk*5)*np.clip(kk*4,0,1); pm=cotton(acc,"buti",light_(acc,.75),PAL[1],scale=2.6); s.hd.put(pm,net(s.sk.out(d,bulge),np.stack(np.broadcast_arrays(np.linspace(0,1,61)[None]*3,kk*1.3),-1)))
            s.yarns(s.sk.out(d[:1],.035).repeat(1,0)[:, np.r_[0:60,0]],.022,None,s.hd,cotton(acc),U=6)
            for z,X,Y,rr,y in((-.47,.30,.27,.095,-.02),(-.58,.35,.31,.10,-.03),(-.70,.36,.33,.085,-.05)): t=lin_(0,TAU,37); s.yarns(np.stack([np.sin(t)*X,-np.cos(t)*Y+y,z-.07*np.cos(t)+.02*np.sin(3*t)],-1)[None],rr,.12,s.hr,pm,U=9,flat=.8)
    def plait(s,P,w=.056,m=None,bow=True):
        """A real plait of three strands, each of three yarns, with a bow and a tassel."""
        C=spline(P,9); T=unit(np.gradient(C,axis=0)); X=unit(np.cross(T,(.15,1.,0))); Y=np.cross(X,T); n=len(C); q=np.linspace(0,1,n); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; L=[]
        for j in range(3):
            f=d/.20*TAU+TAU*j/3; c=C+X*(np.sin(f)*w)[:,None]+Y*(np.sin(2*f)*w*.55)[:,None]
            for i in range(3): g=TAU*i/3+f*.5; L.append(c+(X*np.cos(g)[:,None]+Y*np.sin(g)[:,None])*.026)
        s.yarns(np.array(L)*1.,.027,(d*.8)[None],m=m); e=C[-1]; dn=T[-1]; t=np.linspace(0,1,5)[None,:,None]; a=TAU*np.arange(9)/9; v=np.stack([np.cos(a),np.sin(a),a*0],-1)[:,None]; s.yarns(e+v*.03+(dn+v*.35)*t*.17,.022,d[-1]*.8,m=m)
        if bow: s.bow(e,.115,s.acc,d[-1]*.8)
    def bow(s,at,r,col,w=0.,bag=None):
        t=np.linspace(0,TAU,17); at=np.asarray(at,float); b=bag or s.hr
        for z in(-1,1): O=np.stack([z*(1-np.cos(t[:-1]))*.5*r,np.sin(t[:-1])*r*.52*(.35+.65*(1-np.cos(t[:-1]))/2)],-1); b.put(satin(col),put(cut(O,.03,.03),at+(0,-.045,0),(0,z*-8,0)),w); b.put(satin(col),put(cut(np.array([(0,0),(z*.03,-.01),(z*.62,-.98),(z*.38,-1.05),(z*.14,-.92)])*r,.018,.006),at+(0,-.04,0)),w)
        b.put(satin(col),put(pad((r*.23,.035,r*.25),U=12,R=8),at+(0,-.06,0)),w)
    # ----- kind 0: a long-limbed rag doll with a small round head -----
    def build(s): getattr(s,"plush" if s.thing else ("rag","pillow","knitted")[KIND])()
    def rag(s):
        L=s.look; w,h,sq=L.get("head",[1,1,0]); s.wide=False; s.reach=(.56,.68); s.arm_,s.leg_=(.43,.43,.25),(.61,.61); s.hip=.125; s.SX=.235; s.head.scale=(.86,)*3; fz=lambda z:np.interp(z,[0,1.20,1.98,3.],[0,1.36,2.08,3.1]); s.HZ,s.NZ,s.SZ=1.36,2.08,float(fz(1.845)); s.HC=s.NZ+.405
        s.sk=Skull(.51*w,.475*h,.43,sq*.8,2.,lambda a:1-.05*np.clip(-np.sin(a),0,1)**3+.03*np.exp(-((abs((a+PI*1.5)%TAU-PI)-1.95)/.4)**2)); mo=L.get("beard","none") in("moustache","both")
        s.f=dict(ex=.196*w,ez=.05*h,er=.126,k=1.06,mz=-.268 if mo else -.226,nz=-.066); s.features(); s.hairdo(); s.extras(); hz=s.HZ; s.HZ=1.20; s.clothes(); s.HZ=hz
        for m,L in s.bag.d.values():
            for i,(q,l) in enumerate(L): P=q[0].copy(); P[:,2]=fz(P[:,2]); L[i]=((P,)+tuple(q[1:]),l)
        s.make_arms(); s.make_legs()
    def stitched(s,q=.95,step=.085,ln=.052,col=None,bag=None,r=.0085,arc=None):
        """Whip stitches over the seam where front and back meet."""
        a=np.linspace(*(arc or (-PI/2,PI*1.5)),500); R=s.sk.rim(a); L=np.stack([R*np.cos(a),R*np.sin(a)],-1); f,n=walk(L,step); P=f(np.arange(n)+.5); u=unit(P); t=np.stack([-u[:,1],u[:,0]],-1)*.35; k=ln/np.linalg.norm(P,axis=1)[:,None]; A=P*(1-k*1.6)+t*ln*.5; B=P*1.0-t*ln*.5; (bag or s.bd).put(thread(thread_on(s.sc) if col is None else col),dash(s.sk.at(A[:,0]*q/.95,A[:,1]*q/.95,.006),np.stack([B[:,0],0*B[:,0]-.02,B[:,1]],-1)*(1.012,1,1.012),r))
    def plush(s):
        """A thing of the trade as a stuffed toy with floppy arms and legs."""
        L=s.look; b=L["body"]; dk=L.get("top2","#0B7FC2"); lin_=np.linspace; mir=lambda R:ringline(R+[(-x,z) for x,z in R[::-1] if abs(x)>.02]); s.HC=1.40; th=thread_on(s.sc); cr="#FFF1DA"
        O,d,full,f=dict(
            drop=(ringline([(.07,.90),(.13,.68),(.31,.40),(.53,.10),(.61,-.18),(.50,-.47),(.26,-.63),(0,-.67),(-.26,-.63),(-.50,-.47),(-.61,-.18),(-.53,.10),(-.29,.42),(-.09,.70)]),.40,2.1,dict(ez=-.06,mz=-.33,ex=.205)),
            keycap=(boxline(.62,.58,.34,90)*np.array([1,1]),.34,3.6,dict(ez=.08,mz=-.20,ex=.215)),pot=(mir([(.0,.47),(.44,.46),(.55,.42),(.655,.10),(.60,-.22),(.42,-.56),(.0,-.60)]),.42,2.6,dict(ez=.02,mz=-.26,ex=.215)),
            bottle=(mir([(0,.60),(.17,.60),(.21,.52),(.27,.44),(.47,.30),(.52,.12),(.52,-.42),(.44,-.60),(0,-.63)]),.36,2.8,dict(ez=.02,mz=-.23,ex=.19)),bar=(boxline(.70,.47,.55,90),.34,2.8,dict(ez=.06,mz=-.19,ex=.225)),
            box=(boxline(.61,.56,.22,90),.40,4.,dict(ez=.03,mz=-.24,ex=.21)),bulb=(mir([(0,.70),(.34,.62),(.57,.36),(.61,.06),(.53,-.22),(.40,-.43),(.29,-.58),(0,-.60)]),.44,2.1,dict(ez=.10,mz=-.18,ex=.21)),
            leaf=(ringline([(.05,.93),(.17,.66),(.40,.38),(.56,.04),(.53,-.28),(.32,-.56),(0,-.70),(-.32,-.56),(-.53,-.28),(-.56,.04),(-.38,.38),(-.13,.68)]),.30,2.2,dict(ez=-.04,mz=-.31,ex=.20)),cup=(mir([(0,.50),(.46,.50),(.55,.46),(.545,.30),(.46,-.42),(.36,-.54),(0,-.56)]),.40,2.8,dict(ez=.04,mz=-.23,ex=.20)))[b]
        s.sk=sk=Skull.sewn(O,d,full); s.f=dict(er=.135,k=1.1,nz=9.)|f; s.NZ=s.HC-sk.rz*.8; s.HZ=s.NZ-.12; low=float(sk.rim(np.array(-PI/2))); s.hip=.19; s.arm_=(.34,.34,.24); s.leg_=(.36,.36); s.hipz=s.HC-low+.05; s.sh=(sk.rx*(.93 if b!="bulb" else .86),-.02,(-.10 if b in("drop","leaf","pot") else -.06)); s.wide=True; s.reach=(sk.rx+.40,sk.rx+.40); s.lowm=cotton(cr,"ring",dk,scale=6.); face=s.f; hd=s.hd; dm=felt(dk)
        s.stitched(col=th) if KIND==0 else None
        if b=="drop": P=np.array([(-.335,.27),(-.235,.45),(-.165,.56),(-.135,.53),(-.19,.40),(-.27,.25),(-.31,.21)]); O2=ringline(P,4); m=O2.mean(0); e=lin_(0,1,5)[1:,None,None]; Q=m+(O2-m)[None]*e; hd.put(felt("#FFFFFF"),net(np.concatenate([sk.at(np.full((1,len(O2)),m[0])+(O2[:,0]-m[0])*.004,np.full((1,len(O2)),m[1])+(O2[:,1]-m[1])*.004,.016),sk.at(Q[...,0],Q[...,1],np.array([.016,.016,.013,.002])[:,None])]))); hd.put(felt("#FFFFFF"),put(pad((.026,.014,.030),U=14,R=8),sk.at(-.375,.165,.004)))
        if b=="keycap":
            hd.put(dm,put(cut(boxline(.70,.655,.34,64),.40,.05),(0,.16,-.03))); O2=boxline(.505,.47,.34,64); q=running(sk.at(O2[:,0],O2[:,1]+.02,.004),.075,.0095,.6,True); s.bd.put(thread(PAL[0]),q); t=lin_(0,1,60); C=np.stack([.30+.22*t+.055*np.sin(t*26),0*t+.10,.60+.42*t-.10*t*t+.055*np.cos(t*26)],-1); s.hr.put(yarn(dk),ropes(C[None],.026,8),np.repeat(np.r_[0,0,t*.20,.2,.2],8)); s.hr.put(felt(PAL[1]),put(pad((.055,.045,.075),(.5,.6),U=16,R=10),C[-1]+(0,0,.05)),.2); [s.hr.put(gold(),ropes(np.array([[C[-1]+(x,0,.11),C[-1]+(x,0,.17)]]),.011,6),.2) for x in(-.022,.022)]
        if b=="pot":
            a=lin_(0,TAU,49); hd.put(dm,ropes(np.stack([np.cos(a)*.54,np.sin(a)*.40,a*0+.44],-1)[None],.085,10,1)); s.hd.put(thread(PAL[1]),running(np.stack([np.cos(a)*.575,np.sin(a)*.435-.045,a*0+.44],-1)[24:],.08,.0095)); hd.put(cotton("#7A4A2E","dots","#B98A5C",scale=6),put(lathe([(.002,.06),(.3,.055),(.50,.0)],28,(1,.75)),(0,0,.47)))
            for x,t,z,c_ in((-.27,-38,.85,"#4F9E55"),(-.10,-12,1.18,"#6CBF5B"),(.10,12,1.05,"#3F8A4E"),(.27,36,.92,"#5FB257"),(.0,2,1.45,"#5FB257")): s.leaf_(s.hr,(x,-.08+.10*(z>1.3),.47),t,.30*z,c_)
        if b=="bottle": s.hr.put(dm,put(lathe([(.02,.86),(.17,.86),(.20,.84),(.205,.67),(.19,.64),(.02,.64)],24)),.0); a=lin_(0,TAU,40); s.hd.put(thread(PAL[1]),running(np.stack([np.cos(a)*.212,np.sin(a)*.212,a*0+.70],-1),.06,.008)); x=lin_(-.505,.505,31); z=lin_(-.56,-.40,5)[:,None]; s.bd.put(cotton(PAL[1],"buti",PAL[0],"#FFFFFF",scale=4),net(sk.at(np.broadcast_to(x,(5,31)),np.broadcast_to(z,(5,31)),.022),None,False)); [s.bd.put(thread(cr),running(sk.at(x*.985,0*x+z_,.028),.06,.0075)) for z_ in(-.425,)]; s.hd.put(felt("#FFFFFF"),put(pad((.022,.02,.11),U=12,R=10),sk.at(-.40,.24,.004),(0,14,0)))
        if b=="bar":
            O2=boxline(.60,.375,.55,64); s.bd.put(thread(PAL[0]),running(sk.at(O2[:,0],O2[:,1],.004),.075,.0095,.6,True))
            for i,(x,y,z,q) in enumerate(((-.44,-.02,.50,.135),(-.20,-.10,.60,.175),(.14,-.08,.62,.20),(.42,-.02,.50,.14),(-.02,.10,.76,.155),(.30,.05,.76,.10),(-.34,.08,.70,.085),(.56,-.05,.62,.055))): s.hr.put(satin(("#FFFFFF","#DDF3FF","#FFFFFF","#FFE3EC")[i%4]),put(pad((q,q,q*.96),U=22,R=14),(x,y,z)),.03+.05*z)
        if b=="box":
            fm=felt(blend(s.sc,"#7A4A2A",.22)); fl=felt(blend(s.sc,"#FFFFFF",.18)); F1=boxline(.27,.115,.14,40)*(1,1)
            for q in(-1,1): u=lin_(0,1,6)[:,None]; y=lin_(-.27,.27,9)[None]; a=np.radians(38); X=q*(.555+.27*u*math.cos(a)); Zz=.50+.27*u*math.sin(a)*(1+0*y); P=np.stack(np.broadcast_arrays(X,y*(1-.06*u),Zz),-1); hd.put(fm,net(np.concatenate([P,P[::-1]+(q*.018,0,-.026)]),None,False)); hd.put(thread(PAL[0]),running(P[1:,0]+(0,-.006,.0),.06,.0075)); x=lin_(-.50,.50,13)[None]; P=np.stack(np.broadcast_arrays(x*(1-.05*u),q*(.26+.05*u),.50+.23*u),-1); hd.put(fm if q<0 else fl,net(np.concatenate([P,P[::-1]+(0,.024,0)]),None,False)) if q>0 else None
            hd.put(cotton("#FFF1DA","stripe",PAL[0],PAL[1],scale=5),net(sk.at(np.broadcast_to(lin_(-.09,.09,7),(9,7)),np.broadcast_to(lin_(.30,.555,9)[:,None],(9,7)),.010),None,False)); s.bow(sk.at(0,.44,.03),.17,PAL[0],.0,s.hd)
        if b=="bulb":
            g=satin("#B9BECD"); [s.bd.put(g if i%2==0 else satin("#8E94A8"),ropes(np.stack([np.cos(a)*(.30-.016*i),np.sin(a)*.27,a*0-.575-.052*i],-1)[None],.036,8,1)) for i in range(4) for a in[lin_(0,TAU,29)]]; a=np.radians(lin_(-58,238,9)); R=sk.rim(a); s.hr.put(thread(PAL[1]),dash(np.stack([(R+.09)*np.cos(a),0*a,(R+.09)*np.sin(a)],-1),np.stack([(R+.21)*np.cos(a),0*a,(R+.21)*np.sin(a)],-1),.020),.05); x=lin_(-.10,.10,21); s.hd.put(thread(PAL[0]),ropes(sk.at(x*1.4,.46+.05*np.cos(lin_(0,PI*5,21)),.008)[None],.011,6))
        if b=="leaf":
            z=lin_(.72,.17,8); s.hd.put(thread(dk),running(sk.at(.05*np.clip(z,0,1),z,.006),.07,.010)); [s.hd.put(thread(dk),running(sk.at(q*lin_(.02,.26*k,6),z0+lin_(0,.15*k,6),.006),.06,.0085)) for q in(-1,1) for z0,k in((.50,.62),(.33,1.1))]; s.hr.put(dm,ropes(np.array([[(.05,0,.90),(.09,-.01,1.00),(.17,-.02,1.09)]]),[[.028,.030,.038]],8),.05)
        if b=="cup":
            t=lin_(-1.45,1.45,17); hd.put(cotton(s.sc),ropes(np.stack([.49+.27*np.cos(t),0*t,.02+.25*np.sin(t)],-1)[None],.062,10)); hd.put(dm,put(lathe([(.002,.03),(.40,.028),(.47,.0)],28,(1,.74)),(0,-.01,.48))); a=lin_(0,TAU,49); hd.put(cotton(PAL[1]),ropes(np.stack([np.cos(a)*.505,np.sin(a)*.375,a*0+.485],-1)[None],.042,8,1))
            for x,h_,p_ in((-.17,.40,0),(.03,.52,1.6),(.21,.38,3)): t=lin_(0,1,18); s.hr.put(yarn("#FFFFFF"),ropes(np.stack([x+.05*np.sin(t*7+p_),0*t,.58+t*h_],-1)[None],.024*(1.15-t*.5)[None],7),np.repeat(np.r_[0,0,t*.35,.35,.35],7))
        s.skin=cotton(s.sc,k=.22); s.sleeve=s.limbskin=felt(dk)
        if KIND==1: P=np.stack([O[:,0]*1.006,0*O[:,0],O[:,1]*1.006],-1); s.bd.put(cotton(PAL[1]),ropes(P[None][:,np.r_[0:len(O),0]],.032,8,1)) # piped like a cushion
        if KIND==2: s.wool=True; s.skin=knit(s.sc,scale=2.3,deep=.62); s.sleeve=s.limbskin=knit(dk,scale=2.6); s.lowm=knit(cr,dk,pr="ring",prs=5.,scale=2.8); s.f["er"]*=.92
        s.make_arms(); s.make_legs()
    def leaf_(s,bag,at,tilt,l,col,w=.16):
        """A felt leaf with a stitched vein."""
        O=ringline([(0,1.),(.30,.62),(.36,.32),(.16,.04),(0,0),(-.16,.04),(-.36,.32),(-.30,.62)],5)*l; q=put(cut(O,.018,.014),at,(-8,tilt,0)); bag.put(felt(col),q,np.clip(q[0][:,2]-at[2],0,1)*.35); q=put(running(np.stack([0*np.arange(5),-.028+0*np.arange(5),np.linspace(.10,.85,5)*l],-1),.055,.007),at,(-8,tilt,0)); bag.put(thread(light_(col,.6)),q,np.clip(q[0][:,2]-at[2],0,1)*.35)
    # ----- kind 1: one big cushion with a face, clothes sewn on as patches -----
    def sew(s,O,m,push=.020,puff=.0,st=None,c=None,K=6,step=.075,deep=.030,r=.0085,edge_=False,bag=None,sk=None,both=False):
        """A patch cut after an outline and sewn flat on the curved front of the cushion."""
        sk=sk or s.sk; O=np.asarray(O,float); c=O.mean(0) if c is None else np.asarray(c,float); k=np.sin(np.linspace(0,PI/2,K+1))[1:]; k=np.r_[.004,k,1.006]; h=push+puff*np.sqrt(np.maximum(0,1-np.minimum(k,1)**2)); h[-1]=-.004; Q=c+(O-c)[None]*k[:,None,None]; P=sk.at(Q[...,0],Q[...,1],h[:,None]); T=np.concatenate([Q,Q[:,:1]],1); b=bag or s.bd; b.put(m,net(P,T))
        if both: B=P*(1,-1,1); b.put(m,net(B[::-1],T[::-1]))
        if st is not None:
            q=O+(c-O)/np.linalg.norm(O-c,axis=1)[:,None]*deep; p=sk.at(q[:,0],q[:,1],push+puff*.35+r*.4)
            if edge_: f,n=walk(O,step,True); i=np.arange(n); A=f(i); d=unit(c-A)*deep; E=A+d; b.put(thread(st),dash(sk.at(E[:,0],E[:,1],push+.004),sk.at(A[:,0]-d[:,0]*.25,A[:,1]-d[:,1]*.25,.002),r)); G=f(i+1.); b.put(thread(st),dash(sk.at(A[:,0],A[:,1],push*.7+.004),sk.at(G[:,0],G[:,1],push*.7+.004),r*.9))
            else: b.put(thread(st),running(p,step,r,.56,True))
    def region(s,c,lines=(),n=72,k=.992):
        """The part of the cushion round c that lies inside some straight lines. A line (p, q) keeps what is on its left."""
        c=np.asarray(c,float); a=TAU*np.arange(n)/n+.001; d=np.stack([np.cos(a),np.sin(a)],-1); O=s.O-c; an=np.arctan2(O[:,1],O[:,0]); i=np.argsort(an); an,ra=an[i],np.hypot(O[:,0],O[:,1])[i]; R=np.interp((a+PI)%TAU-PI,np.r_[an-TAU,an,an+TAU],np.tile(ra,3))*k
        for p,q in lines:
            p,q=np.asarray(p,float),np.asarray(q,float); no=np.array([-(q-p)[1],(q-p)[0]]); h=(p-c)@no; g=d@no; R=np.where(g*np.sign(h)>1e-6,np.minimum(R,h/np.where(abs(g)<1e-6,1e-6,g)*np.where(g*np.sign(h)>1e-6,1,9e9)),R)
        return c+d*R[:,None]
    def halfw(s,z):
        """Half the width of the cushion at the height z."""
        O=s.O[s.O[:,0]>0]; i=np.argsort(O[:,1]); return np.interp(z,O[i,1],O[i,0])
    def pillow(s):
        L=s.look; w,h,sq=L.get("head",[1,1,0]); wo=bool(L.get("woman")); k=L.get("wear","tee"); mo=L.get("beard","none") in("moustache","both"); lo=.07 if k in("kurta","drape","coat") else 0.; W=.5+.5*w
        half=[(0,1.12),(.28,1.09),(.46,.96),(.555,.70),(.575,.30),(.575,-.10),(.61,-.50),(.66+lo,-.88),(.60+lo,-1.05),(.30,-1.08),(0,-1.075)] if wo else [(0,1.07),(.26,1.075),(.45,1.11),(.585+.02*sq,1.185+.03*sq),(.600,1.08),(.575,.84),(.565,.40),(.570,-.05),(.600,-.55),(.640+lo,-.93),(.665+lo,-1.10),(.52+lo,-1.085),(.26,-1.045),(0,-1.04)]
        half=np.array(half)*(W,1); half[:,1]=np.where(half[:,1]>0,half[:,1]*(.45+.55*h),half[:,1]); O=ringline(np.concatenate([half,(half*(-1,1))[1:-1][::-1]]),7); s.O=O; s.sk=sk=Skull.sewn(O,.46,2.5); s.soft=True; s.wide=True; s.reach=(.90,.95); s.HC=1.36; top=O[:,1].max(); low=O[:,1].min(); s.NZ=s.HC+low+.24; s.HZ=s.NZ-.12; s.nod=(.60,.55,.8); s.arm_=(.21,.21,.23); s.kl=1.; s.leg_=(.13,.13); s.hip=.25; s.hipz=s.HC+low+.10; s.sh=(float(s.halfw(-.12))*.97,-.03,-.12); s.pk=1.
        s.f=dict(ex=.225*W,ez=.500,er=.142,k=1.18,mz=.175 if mo else .215,nz=.392,dec=.55); cr="#FFF1DA"; s.zc=-.10; cord=s.look.get("top2",PAL[1]); s.pipe=satin(cord if abs(lum(cord)-lum(s.sc))>.10 else PAL[1]); s.bd.put(s.pipe,ropes(np.stack([O[:,0]*1.008,0*O[:,0],O[:,1]*1.006],-1)[None][:,np.r_[0:len(O),0]],.030,7,1)); th=yarn(PAL[1])
        for q in(-1,1): # tassels at the corners
            for z in((1,-1) if not wo else (-1,)):
                i=np.argmax(O[:,0]*q+O[:,1]*z*1.15); p=np.array([O[i,0]*1.01,0,O[i,1]*1.01]); d=unit(np.array([q*.75,-.25,z*.8])); (s.hr if z>0 else s.bd).put(satin(PAL[0]),put(pad((.042,)*3,U=12,R=8),p+d*.03)); a=TAU*np.arange(8)/8; X=unit(np.cross(d,(0,1.,.2))); Y=np.cross(d,X); C=np.stack([p+d*.05+(X*np.cos(a)[:,None]+Y*np.sin(a)[:,None])*g+(d*u+np.array([0,0,-1.])*u*u*1.6*(1 if z>0 else .3)) for g,u in((.018,.0),(.034,.06),(.042,.13),(.045,.19))],1); s.yarns(C,.0165,np.array([[0,.05,.14,.25]]) if z>0 else None,s.hr if z>0 else s.bd,th)
        r_=.056*s.f["k"]; p=sk.at(0,s.f["nz"],.004); s.sew(boxline(r_*.85,r_*1.05,.85,20)+(0,s.f["nz"]),felt(blend(s.sc,"#C2503C",.24)),.010,.040,s.seam,step=.045,deep=.012,r=.0060,K=5,bag=s.hd); s.fringes(); s.extras1(); s.covers(); s.make_arms1(); s.make_legs()
    def fringes(s):
        """Hair as yarn sewn along the top seam."""
        L=s.look; k=L.get("hair","crop"); O,sk=s.O,s.sk; acc=s.acc; am=cotton(acc,"dots",light_(acc,.55),scale=3.4); U=O[O[:,1]>.55]; i=np.argsort(U[:,0]); zt=lambda x:np.interp(x,U[i,0],U[i,1]); wo=bool(L.get("woman")); X_=U[:,0].max()*(.985 if not wo else .97); r=.036; ls=np.linspace; hm=yarn(s.hc)
        def fr(x0,dx,ln,up=.032,n=8,seed=1,loose=.16):
            x0=np.asarray(x0,float); t=ls(0,1,n)[None]; ln=np.broadcast_to(np.asarray(ln,float),x0.shape)*(1+.10*rnd(len(x0),seed)); X=np.clip(x0[:,None]+np.broadcast_to(np.asarray(dx,float),x0.shape)[:,None]*t**1.15,-X_*1.02,X_*1.02); Z=zt(X)-.035-ln[:,None]*t; P=sk.at(X*.97,Z,up+.012*np.sin(PI*t)); a=np.stack([x0,0*x0+.09,zt(x0)-.03],-1); b=np.stack([x0,0*x0+.0,zt(x0)+.030+up*.4],-1); C=np.concatenate([a[:,None],b[:,None],P],1); s.yarns(C,r,np.concatenate([np.zeros((1,2)),t**1.5*loose],1))
        def felt_(hl): # felt under the yarn
            x=ls(-X_*.985,X_*.985,41); v=ls(0,1,6)[:,None]; Z=zt(x)-.006-hl(x)*v; P=sk.at(np.broadcast_to(x*.985,Z.shape),Z,.012); s.hr.put(felt(dark_(s.hc,.25)),net(P,None,False),0.); B=P*(1,-1,1); s.hr.put(felt(dark_(s.hc,.25)),net(B[::-1]-(0,0,.0),None,False),0.)
        if k in("crop","spark","curly"): felt_(lambda x:.15+0*x)
        if k in("crop","spark"): fr(ls(-X_*.97,X_*.97,27),.03,.17,.030); fr(ls(-X_*.93,X_*.93,23),-.02,.10,.070,seed=2)
        if k=="spark":
            n=20; a=ls(0,TAU*2,n,endpoint=False); q=(.35+.65*((np.arange(n)*7)%n)/n); t=ls(0,1,8)[None,:,None]; b=np.array([0,-.02,zt(0)+.03]); d=np.stack([np.cos(a)*q*.95,np.sin(a)*q*.6-.10,1.2-.45*q],-1)[:,None]; C=b+np.stack([np.cos(a),np.sin(a),a*0],-1)[:,None]*.036+d*t*.36+np.stack([np.cos(a)*q,np.sin(a)*q,-1.1*q],-1)[:,None]*t**3*.15; s.yarns(C,.031,ls(0,1,8)[None]**1.5*.55); s.hr.put(satin(acc),put(lathe([(.055,-.045),(.085,-.03),(.09,0),(.085,.03),(.055,.045)],16),b+(0,0,.055)))
        elif k=="side": felt_(lambda x:.13+0*x); [(fr(ls(-.24,X_*.96,n),ls(.20,.02,n),ls(.20,.26,n),u,seed=sd),fr(ls(-X_*.96,-.25,m),ls(-.02,-.14,m),ls(.27,.17,m),u,seed=sd+3)) for n,m,u,sd in((20,8,.030,1),(16,6,.072,2))]
        elif k=="slick":
            felt_(lambda x:.12+0*x); u=ls(0,1,29); x=-X_*.97+2*X_*.97*u; hh=.20*np.exp(-((u-.20)/.26)**2)+.05*np.cos((u-.5)*2.4); C=np.stack([np.stack([x*g+dx,y-.06*np.cos(x*2),zt(np.clip(x,-X_,X_)*.96)+a+e*hh],-1) for g,dx,y,a,e in((.99,-.02,-.12,-.17,0),(1.,.0,-.18,-.05,.25),(1.,.05,-.15,.04,.85),(.98,.11,-.02,.06,1.),(.95,.14,.12,.0,.75),(.92,.12,.20,-.10,.0))],1); C[...,0]=np.clip(C[...,0],-X_*1.05,X_*1.07); s.yarns(np.array([spline(c,4) for c in C]),r*1.02,.02)
            for q in(-1,1): fr(q*ls(X_*.84,X_*.97,4),q*.02,.30,.020)
        elif k=="curly":
            n=0
            for y,dz,m,q in((-.15,-.13,9,1.),(-.12,.02,10,1.),(-.04,.12,9,.92),(.08,.03,8,.95)):
                x=ls(-X_*.94*q,X_*.94*q,m); t=ls(0,TAU*1.12,11)[None,:,None]; c=np.stack([x,y-.10*np.cos(x/X_*1.4)*(y<0),zt(x*.97)+dz+.03*rnd(m,n+3)],-1); no=unit(np.stack([x*.3,0*x-1+.6*(y>-.1),0*x+.4],-1)); a=unit(np.cross(no,rnd((m,3),5+n)+.01)); s.yarns(c[:,None]+(no[:,None]*np.cos(t)*.6+a[:,None]*np.sin(t))*(.086+.012*rnd(m,n))[:,None,None]+np.cross(no,a)[:,None]*np.cos(t)*.07,.031,.18,U=5); n+=1
        elif k=="bald":
            for q in(-1,1): fr(q*ls(X_*.80,X_*.97,5),q*.02,.42,.030); fr(q*ls(X_*.84,X_*.97,4),q*.02,.24,.070,seed=2)
            s.sew(boxline(.10,.085,.25,24)+(.26,.86),cotton(PAL[1],"check",PAL[0],scale=5),.010,.004,thread_on(s.sc),step=.04,deep=.032,r=.0065,edge_=True,bag=s.hd)
        elif k=="cap":
            for q in(-1,1): fr(q*ls(X_*.70,X_*.97,6),q*.02,.36,.018)
            x=ls(-1,1,31)[None]; v=ls(0,1,9)[:,None]; w=X_*1.06; m=felt(acc); tt=thread(thread_on(acc)); Z0=zt(0)-.17; hh=.46*np.sqrt(np.maximum(0,1-abs(x)**3.4)); P=np.stack(np.broadcast_arrays(x*w,-.27*np.sqrt(np.maximum(0,1-abs(x*.99)**2.6))*np.cos(v*PI/2)**.7-.012,Z0+(hh+.02)*np.sin(v*PI/2)-.02),-1); s.hr.put(m,net(P,np.stack([P[...,0],P[...,2]],-1),False),0.); B=P*(1,-1,1); s.hr.put(m,net(B[::-1],None,False),0.); [s.hr.put(tt,running(np.stack([w*u*np.sqrt(1)*np.cos(0*v[1:-1,0])*(1-.0*v[1:-1,0]),-.27*np.sqrt(1-abs(u)**2.6)*np.cos(v[1:-1,0]*PI/2)**.7-.026,Z0+(.46*math.sqrt(1-abs(u)**3.4)+.02)*np.sin(v[1:-1,0]*PI/2)-.02],-1),.07,.0078),0.) for u in(-.62,-.22,.22,.62)]
            u=ls(-1,1,23); v=ls(0,1,6)[:,None]; e0=np.stack([u*w*.80,-.27*np.sqrt(1-abs(u*.8)**2.6),0*u+Z0+.01],-1); P=e0+np.stack([0*u,-np.cos(u*1.35)*.34,-.13+0*u],-1)*v[...,None]+np.array([0,0,.035])*np.sin(PI*v)[...,None]; s.hr.put(m,net(np.concatenate([P,P[::-1]+(0,0,-.034)]),None,False),0.); s.hr.put(tt,running(P[5]*.995+(0,0,.012),.06,.0075),0.); buttonpart(s.hr,button_(PAL[0]),tt,(0,-.02,Z0+.485),.055,(0,-.35,1))
        elif k=="turban":
            for q in(-1,1): fr(q*ls(X_*.72,X_*.97,5),q*.02,.34,.022)
            x=ls(-1,1,25); w=X_*1.0
            for z,tl,rr,y in((-.15,.09,.098,-.16),(-.15,-.09,.098,-.16),(-.02,.13,.102,-.15),(-.01,-.13,.102,-.15),(.12,.08,.095,-.08),(.13,-.09,.085,-.06)): f=math.sqrt(max(.1,1-(max(z,0)/.27)**2)); s.yarns(np.stack([x*w*f*1.03,y-.14*(1-abs(x)**5)+.02,zt(0)+z+tl*x+.03*np.cos(x*1.5)],-1)[None],rr,None,s.hr,am,U=10,flat=.8)
            u=ls(-1.05,1.05,33); v=ls(0,1,5)[:,None]; P=np.stack([np.sin(u)*.32*v,.035*np.where(np.arange(33)%2,1,-1)*v,np.cos(u)*.32*v],-1); s.hr.put(cotton(acc,"stripe",light_(acc,.5),scale=5),put(net(P,np.stack(np.broadcast_arrays(u[None]*.4,v*.3),-1),False),(.10,-.06,zt(0)+.20),(8,14,0)),.05); buttonpart(s.hr,button_(PAL[0]),thread("#FFF1DA"),(0,-.36,zt(0)+.0),.078,(0,-1,.2))
        elif k in("bun","plait","long"):
            felt_(lambda x:.13+.30*abs(x)); [(fr(z*ls(.015,X_*.95,n),z*ls(.16,.02,n),ls(.20,.46,n),u,seed=sd+z),) for z in(-1,1) for n,u,sd in((15,.028,1),(12,.068,4))]
            if k=="bun": s.ballhair(np.array([0,.02,zt(0)+.19]),.19,acc)
            if k=="long":
                for z in(-1,1):
                    for n,u,sd in((9,0.,1),(8,.05,2)): x=ls(.40,.60,n); le=1.02+.10*rnd(n,sd); C=np.stack([np.stack([z*x*.94,0*x+.05,zt(x*.9)+.0],-1),np.stack([z*(x+.03+u),0*x-.10-u,zt(x*.9)-.14],-1),np.stack([z*(x+.09+u),0*x-.24-u-.10*(.6-x),0*x+.42],-1),np.stack([z*(x+.10+u),0*x-.27-u-.12*(.6-x),.62-le*.6],-1),np.stack([z*(x+.06+u),0*x-.27-u-.10*(.6-x),.62-le],-1)],1); C=np.array([spline(c,3) for c in C]); s.yarns(C,r,np.clip(.62-C[...,2],0,2)*.35)
                x=ls(-X_*.86,X_*.86,23); s.yarns(np.stack([x*1.10,-.13-.12*np.cos(x*2),zt(x)-.02-.10*(x/X_)**2],-1)[None],.050,None,s.hr,satin(acc),U=8,flat=.8)
            if k=="plait": s.plait([(-.52,-.12,.62),(-.66,-.22,.44),(-.70,-.33,.20),(-.67,-.40,-.08),(-.64,-.42,-.40)],.062)
        elif k=="wrap":
            n=60; a=TAU*np.arange(n)/n; c=np.array([0,.50]); inn=np.stack([np.cos(a)*.435,np.sin(a)*.405],-1)+c; out=s.region(c,[((-1,-.02),(1,-.02))],n,1.0); a2=np.arctan2(out[:,1]-c[1],out[:,0]-c[0]); inn=np.stack([np.cos(a2)*.435,np.sin(a2)*.405],-1)+c; kk=ls(0,1,8)[:,None,None]; Q=inn+(out-inn)*kk; bl=.022+.055*np.clip(kk[...,0]*6,0,1)*np.sqrt(np.maximum(0,1-kk[...,0]**6))+.010*np.sin(a*7+kk[...,0]*5)*np.clip(kk[...,0]*4,0,1); P=s.sk.at(Q[...,0],Q[...,1],bl); pm=cotton(acc,"buti",light_(acc,.75),PAL[1],scale=3.2); o=np.stack([out[:,0]*1.04,0*a+.03,c[1]+(out[:,1]-c[1])*1.045],-1); b=np.stack([out[:,0]*.9,0*a+.20,c[1]+(out[:,1]-c[1])*.92],-1); s.hd.put(pm,net(np.concatenate([P,o[None],b[None]]),np.concatenate([Q[:,np.r_[0:n,0]],o[None][:,np.r_[0:n,0]][...,[0,2]],b[None][:,np.r_[0:n,0]][...,[0,2]]]))); s.yarns(s.sk.at(inn[:,0],inn[:,1],.030)[None][:,np.r_[0:n,0]],.024,None,s.hd,cotton(acc),U=6)
            x=ls(-1,1,25)
            for z,rr,ph,y in((-.02,.095,0,.02),(-.14,.105,1.3,.04),(-.27,.085,2.2,.02)): s.yarns(np.stack([x*(s.halfw(z)+.045),-(.46+y)*np.sqrt(np.maximum(0,1-(x*.985)**2))-.02,z-.05*np.cos(x*1.5)+.025*np.sin(x*4+ph)],-1)[None],rr,None,s.hr,pm,U=9,flat=.8)
    def ballhair(s,c,r,acc):
        """A bun wound from yarn with two pins."""
        s.hr.put(yarn(s.hc),put(pad((r*.95,r*.9,r*.88)),c),.10); t=np.linspace(0,TAU,25)[None]; f=np.linspace(-.7,.7,7)[:,None]
        for R in((0,0,0),(78,20,0),(68,-50,30)): C=np.stack(np.broadcast_arrays(np.cos(t)*r*np.sqrt(1-f*f),np.sin(t)*r*np.sqrt(1-f*f),f*r),-1); s.yarns(c+C@turnm(R).T,r*.125,.10,U=5)
        for z in(-1,1): d=unit(np.array([z*.75,-.12,.62])); s.hr.put(plain("needle","#E8B878",.4,.4),ropes(np.array([[c-d*r*1.5,c+d*r*1.7]]),[[.012,.017]],8),.10); s.hr.put(button_(acc),put(pad((.036,.036,.036),U=14,R=8),c+d*r*1.8),.10)
    def extras1(s):
        L=s.look; E_=L.get("extra",[]); sk,f,O=s.sk,s.f,s.O; k=f["k"]; hb=L.get("beard","none"); hm=yarn(L.get("beardColor",s.hc)); ls=np.linspace
        if hb in("moustache","both"):
            for q in(-1,1):
                for i,(up,ln,r) in enumerate(((.030,.80,.022),(.012,1.,.026),(-.008,1.02,.026),(-.026,.88,.024))): x=np.array([.004,.07,.145,.205])*ln*k; z=f["mz"]+np.array([.088+up*.6,.090+up,.060+up*.7,.092+up*.35])*k; s.yarns(spline(sk.at(q*x,z,np.array([.040,.052,.034,.022])),4)[None],r*k,None,s.hd,hm)
        if hb in("beard","both"):
            for n,z0,ln,u,sd in((31,.0,.34,.024,1),(29,-.06,.34,.055,2),(21,-.13,.26,.075,3)):
                t=ls(-1,1,n); x=t*.52; z=f["mz"]+.20*abs(t)**2.2-.105+z0*(1-abs(t)*.6); l=ln*(.62+.38*np.cos(t*1.5))+.03*rnd(n,sd); v=ls(0,1,8)[None]; X=x[:,None]*(1-.10*v); Z=z[:,None]-l[:,None]*v; s.yarns(sk.at(X,Z,u+.020*np.sin(PI*v)),.035,v**1.5*.16,s.bd,hm)
        if L.get("glasses","none")!="none":
            e=.42 if L["glasses"]=="square" else 1.; R=.186*k; m=plain("cord",L.get("frame","#1B1626"),.38,.35); O_=boxline(R,R*1.02,e,33); pu=.062*k
            for q in(-1,1): s.hd.put(m,ropes((sk.at(q*f["ex"],f["ez"])+np.stack([O_[:,0],-pu+O_[:,0]*q*.12,O_[:,1]],-1))[None][:,np.r_[0:33,0]],.0165*k,7)); x=ls(f["ex"]+R,s.halfw(f["ez"])*.99,8); s.hd.put(m,ropes((sk.at(q*x,0*x+f["ez"]+.03,ls(pu*.9,.012,8)))[None],.0145*k,6))
            a=sk.at(f["ex"]-R,f["ez"]+.03)+(0,-pu,0); s.hd.put(m,ropes(np.array([[a*(-1,1,1),(0,a[1]-.012,f["ez"]+.075*k),a]]),.0145*k,6))
        if "bindi" in E_: s.hd.put(plain("bead","#D3123A",.25,.6),put(pad((.026*k,.013,.026*k),U=14,R=8),sk.at(0,f["ez"]+.185*k,.004)))
        if "earrings" in E_:
            g=gold(); ze=f["ez"]-.17
            for q in(-1,1): p=np.array((q*(float(s.halfw(ze))+.045),-.02,ze)); s.hr.put(g,put(pad((.028,)*3,U=12,R=8),p)); s.hr.put(g,put(lathe([(.004,-.02),(.022,-.035),(.050,-.09),(.053,-.105),(.0,-.10)],14),p),.05); a=TAU*np.arange(8)/8; s.yarns(p+np.stack([np.stack([np.cos(a)*r_,np.sin(a)*r_,a*0+z],-1) for r_,z in((.036,-.10),(.040,-.15),(.042,-.21))],1),.0125,np.array([[.05,.12,.24]]),m=thread(PAL[0]))
        if "pencil" in E_: a,b=np.array((.36,-.40,.84)),np.array((.80,-.16,1.02)); d=unit(a-b); s.hr.put(felt("#FFB52E"),ropes(np.array([[b,a]]),.034,6,1)); s.hr.put(felt("#F3D6A8"),ropes(np.array([[a,a+d*.07]]),[[.033,.012]],6,1)); s.hr.put(thread("#2A2233"),ropes(np.array([[a+d*.065,a+d*.10]]),[[.013,.003]],6,1)); s.hr.put(felt("#F27C8C"),ropes(np.array([[b,b-d*.035]]),.035,6,1))
        if "headphones" in E_:
            m=felt(L.get("top2","#FFFFFF")); x=float(s.halfw(f["ez"]))+.05; t=ls(-1,1,25); zt=O[:,1].max(); s.yarns(np.stack([t*(x+.03),0*t-.04,f["ez"]+(zt+.12-f["ez"])*(1-abs(t)**4)**.5],-1)[None],.046,None,s.hd,satin(s.acc),U=8,flat=.8)
            for q in(-1,1): s.hd.put(m,put(pad((.075,.165,.175),(.7,1),U=24,R=12),(q*(x+.03),-.04,f["ez"]))); s.hd.put(satin(s.acc),put(pad((.030,.090,.095),(.6,1),U=18,R=8),(q*(x+.09),-.04,f["ez"]))); a=ls(0,TAU,20); s.hd.put(thread(PAL[0]),running(np.stack([a*0+q*(x+.085),-.04+np.cos(a)*.125,f["ez"]+np.sin(a)*.135],-1),.05,.0075))
    def covers(s):
        """The clothes: a second cloth on the lower half, with the pieces that make it a shirt, a sari, a coat."""
        L=s.look; k=L.get("wear","tee"); top,top2=L.get("top","#003DFB"),L.get("top2","#F7F8FC"); low=L.get("low","#33415F"); E_=L.get("extra",[]); zc=s.zc; sk=s.sk; ls=np.linspace; cr="#FFF1DA"; th=thread_on(top); C=(0,-.58); lines=[((1,zc),(-1,zc))]; hw=lambda z:float(s.halfw(z)); b=s.bd; wo=bool(L.get("woman")); s.lowm=cotton(low,"stripe",light_(low,.25),scale=6.); bot=s.O[:,1].min()
        P=lambda *q:np.array(q,float); fine=lambda O,n=48:loop(np.concatenate([ls(O[i],O[(i+1)%len(O)],9)[:-1] for i in range(len(O))]),n)
        def base(m,push=.020): s.sew(s.region(C,lines),m,push,.0,None,C,9,both=True)
        def seamline(z,col,step=.075,r=.0095,push=.030,curve=.0): x=ls(-hw(z)*.985,hw(z)*.985,40); b.put(thread(col),running(sk.at(x,z+curve*x*x,push),step,r))
        def buttons(zs,col,x=0.,r=.040,push=.034): [buttonpart(b,button_(col),thread(thread_on(col)),sk.at(x,z,push),r,(0,-1,.0)) for z in zs]
        def collar(col,push=.034): [s.sew(fine(P((q*.012,zc+.045),(q*.24,zc+.075),(q*.25,zc-.060),(q*.10,zc-.165)),32),felt(col),push,.010,thread_on(col),None,4,.05,.022,.0065) for q in(-1,1)]
        def band(m,r,push,z=zc,U=8): x=ls(-1,1,31); X=x*(hw(z)+.012); y=-sk.d*np.sqrt(np.maximum(0,1-(x*.997)**2))*1.0-push; b.put(m,ropes(np.stack([X,np.minimum(sk.y(X*.985,0*X+z)-push,y*0+.02),0*X+z],-1)[None],r,U,1))
        def pocket(x,z,w,h,m,st,push=.030): s.sew(boxline(w,h,.22,36)+(x,z),m,push,.012,st,None,5,.06,.024,.0078)
        s.skinarm=False
        if k=="tee": m=cotton(top,"ring",top2,scale=2.6); base(m); band(knit(top2,rib=True,scale=3.),.040,.010); seamline(bot+.14,cr); O=np.array([(math.sin(i*PI/5)*(.13 if i%2==0 else .058),math.cos(i*PI/5)*(.13 if i%2==0 else .058)) for i in range(10)]); s.sew(loop(O,40)+(.24,zc-.30),felt(PAL[1]),.030,.014,dark_(PAL[1],.5),None,5,.05,.022,.0065); s.sleeve=m; s.skinarm=True
        elif k=="shirt": m=cotton(top,"check",blend(top,top2,.62),scale=2.4); base(m); collar(top2); s.sew(fine(P((-.055,zc),(.055,zc),(.055,bot+.03),(-.055,bot+.03)),40),cotton(top),.028,.004,None,(0,-.6),4); buttons((zc-.22,zc-.42,zc-.62,zc-.82),top2); pocket(.30,zc-.32,.115,.125,m,cr); seamline(bot+.12,th); s.sleeve=m
        elif k=="hoodie":
            m=felt(top); base(m); band(m,.092,.02,zc+.01,10); s.sew(fine(P((-.27,zc-.38),(.27,zc-.38),(.40,zc-.74),(-.40,zc-.74)),48),m,.030,.030,cr,None,6,.075,.032,.0095); [b.put(satin(top2),ropes(np.array([sk.at(P(q*.10,q*.11,q*.105),P(zc-.02,zc-.16,zc-.30),P(.10,.05,.045))]),.016,7)) or b.put(satin(top2),put(pad((.028,.026,.038),U=12,R=8),sk.at(q*.105,zc-.32,.045))) for q in(-1,1)]; s.sew(s.region((0,bot+.10),[((1,bot+.17),(-1,bot+.17))]),knit(dark_(top,.18),rib=True,scale=2.4),.026,.0,None,(0,bot+.10),4,both=True); s.sew(heart(.10,30)+(.27,zc-.20),felt(PAL[1]),.030,.014,cr,None,5,.04,.020,.006); s.sleeve=m
        elif k=="apron":
            m=cotton(top,"dots",light_(top,.7),scale=3.2); base(m); am=felt(top2); at=thread_on(top2); O=fine(P((-.25,zc-.09),(.25,zc-.09),(.29,zc-.36),(.50,zc-.46),(.545,bot+.10),(-.545,bot+.10),(-.50,zc-.46),(-.29,zc-.36)),72); s.sew(O,am,.030,.006,PAL[1],(0,-.62),8,.08,.034,.0095); [b.put(am,ropes(np.array([sk.at(P(q*.22,q*.25,q*.27),P(zc-.12,zc-.03,zc+.03),P(.036,.036,.026))]),.030,8,2,flat=.5)) for q in(-1,1)]; pocket(0,zc-.62,.20,.125,cotton(PAL[0],"buti",light_(PAL[0],.7),PAL[1],scale=3.4),cr,.042); s.sew(heart(.095,30)+(0,zc-.22),felt(PAL[0]),.042,.012,cr,None,5,.04,.020,.006); s.sleeve=m
        elif k in("jacket","coat"):
            co=k=="coat"; base(cotton("#FFF6EA","stripe",light_(top2,.6),scale=4.) if not co else cotton(top2,"dots",light_(top,.5),scale=4.)); collar("#FFFFFF" if not co else top2,.030); y0=zc-(.52 if not co else .62); wx=.30 if not co else .22
            if not co: s.sew(fine(P((-.035,zc-.02),(.035,zc-.02),(.052,zc-.34),(0,zc-.43),(-.052,zc-.34)),28),satin(top2),.036,.012)
            m=felt(top); la=felt(light_(top,.16) if not co else dark_(top,.25))
            for q in(-1,1):
                c=(q*.38,-.70); ln=[((1,zc+.02),(-1,zc+.02)),((q*.012,y0),(q*.012,-3)) if False else ((q*wx,zc),(q*.012,y0))]; O=s.region(c,ln); O=np.where((O[:,1:2]<y0)&(O[:,:1]*q<.012),np.c_[0*O[:,:1]+q*.012,O[:,1:2]],O); s.sew(O,m,.036,.004,None,c,8,both=True)
                s.sew(fine(P((q*wx*1.02,zc+.02),(q*(wx+.15),zc-.02),(q*(wx+.13),zc-.20),(q*(wx+.02),zc-.17),(q*.05,y0+.04),(q*.03,y0+.03)),40),la,.046,.010,th if co else cr,(q*(wx*.92),zc-.16),5,.055,.022,.0068); pocket(q*.34,bot+(.42 if co else .30),.125,.085 if not co else .11,la,cr,.046)
            z=ls(y0-.02,bot+.08,10); b.put(thread(cr),running(sk.at(0*z+.045,z,.044),.07,.009)); buttons((y0-.05,y0-.23,y0-.40) if not co else (y0-.03,y0-.18),PAL[1] if co else top2,-.01,.044,.046); s.sew(P((-.06,0),(.06,0),(.05,.075),(.012,.04),(-.016,.095),(-.046,.05))+(.33,zc-.24),cotton(PAL[1],"dots",PAL[0],scale=6),.048,.010) if not co else None; s.sleeve=m
        else:
            dr=k=="drape"; m=cotton(top,"buti",light_(top,.78),PAL[1] if not dr else light_(top2,.2),scale=2.3); base(m); H=.20; hm=cotton(top2,"hem",PAL[0] if lum(top2)>.25 else light_(top2,.7),dark_(PAL[0],.35),scale=(1./.55,1./H,1)); x=ls(-1,1,41)[None]; v=ls(0,1,6)[:,None]; Z=bot+.045+H*v; W=np.array([[hw(z)] for z in Z[:,0]])*.985; Zz=Z+.05*(1-abs(x)**2)*0; [b.put(hm,(p[0]*(1,g,1),)+(p[1][:,::int(g)],)+tuple(p[2:3])+(p[3][:,::int(g)],)) for g in(1,-1) for p in[net(sk.at(x*W,Zz,.030),np.stack(np.broadcast_arrays(x*W,v*H),-1),False)]]; seamline(bot+.27,cr)
            if not dr: zz=zc-.50; s.sew(fine(P((-.075,zc),(.075,zc),(.075,zz),(0,zz-.06),(-.075,zz)),36),cotton(top2,"zig",PAL[0] if lum(top2)>.2 else light_(top2,.6),scale=4),.030,.008,cr,None,5,.05,.018,.007); buttons((zc-.12,zc-.27,zc-.42),PAL[1],0,.030,.044); band(cotton(top2),.034,.010)
            else:
                band(cotton(top2),.030,.008); u=ls(0,1,20)[:,None]; v=ls(-1,1,17)[None]; A,B=P(-.66,-.86),P(.42,zc+.02); d=unit(B-A); no=P(-d[1],d[0]); Q=A+(B-A)*u[...,None]+no*(v*(.24-.05*u))[...,None]; ed=np.array([hw(z) for z in Q[...,1].ravel()]).reshape(Q.shape[:2])*.985; Q[...,0]=np.clip(Q[...,0],-ed,ed); Q[...,1]=np.minimum(Q[...,1],zc+.03); pl=.034+.012*np.cos(v*PI*5)*(1-abs(v)**6); pm=cotton(top2,"ambi",light_(top2,.7),PAL[0],scale=2.3); X=sk.at(Q[...,0],Q[...,1],pl*np.ones(u.shape)); b.put(pm,net(X,np.stack(np.broadcast_arrays(v*.24,u*1.2),-1),False)); [b.put(satin(PAL[0]),ropes(X[:,j][None],.015,6)) for j in(0,-1)]
                u=ls(0,1,14)[:,None]; X=np.stack([.46+.05*u+v*(.12+.03*u),-.30-.10*np.sin(u*2.6)-.02*np.cos(v*PI*4)-(1-abs(v))*.03,zc+.06-.66*u+.02*np.sin(v*3)],-1); s.hr.put(pm,net(X,np.stack(np.broadcast_arrays(v*.2,u*.7),-1),False),(np.broadcast_to(u,X.shape[:2])**1.4*.35).reshape(-1)); s.hr.put(satin(PAL[0]),ropes(X[-1][None],.014,6),.35)
            s.sleeve=m
        b.put(thread(cr if lum(top)<.42 else th),running(sk.at(ls(-hw(zc)*.98,hw(zc)*.98,40),zc-.035,.030),.075,.0095)) if k in("kurta","apron") else None
        if "scarf" in E_:
            sm=cotton(top2,"plus",PAL[0] if lum(top2)>.2 else light_(top2,.7),scale=4.); x=ls(-1,1,31)
            for z,r,ph,y in((zc+.045,.080,0,.02),(zc-.060,.085,1.2,.03)): b.put(sm,ropes(np.stack([x*(hw(z)+.03),-(.455+y)*np.sqrt(np.maximum(0,1-abs(x*.985)**2.3)),z-.045*np.cos(x*1.5)+.014*np.sin(x*5+ph)],-1)[None],r,10,1,flat=.82))
            for x0,l,tl in((.12,.62,.10),(.27,.50,.22)): u=ls(0,1,13)[:,None]; v=ls(-1,1,9)[None]; X=x0+tl*u*.6+v*(.075+.02*u); Z=zc-.06-l*u; p=sk.at(X,np.broadcast_to(Z,X.shape),.065+.014*np.cos(v*PI*1.5)); s.hr.put(sm,net(p,np.stack(np.broadcast_arrays(v*.08,u*l),-1),False),(np.broadcast_to(u,X.shape)**1.4*.22).reshape(-1)); e=p[-1]; s.hr.put(thread(PAL[0]),ropes(np.stack([e,e-(0,.004,.05),e-(0,.0,.10)],1),.0105,5),.23)
        if "lanyard" in E_:
            m=satin(PAL[1]); [b.put(m,ropes(np.array([sk.at(P(q*.30,q*.20,q*.09,q*.01),P(zc+.02,zc-.18,zc-.40,zc-.54),P(.05,.056,.056,.052))]),.017,7,flat=.5)) for q in(-1,1)]; O=boxline(.115,.14,.25,30); c=P(0,zc-.68); s.sew(O+c,felt("#FFFFFF"),.062,.004); s.sew(boxline(.095,.030,.3,20)+c+(0,.075),felt(PAL[0]),.070,.004); s.sew(boxline(.040,.043,1,18)+c+(-.045,-.018),felt("#D79B72"),.070,.004); a=sk.at(P(.02,.02,.02),P(c[1]-.0,c[1]-.036,c[1]-.072),.072); e=sk.at(P(.085,.07,.055),P(c[1]-.0,c[1]-.036,c[1]-.072),.072); b.put(thread("#6B7390"),dash(a,e,.0065)); b.put(gold(),put(pad((.022,.018,.022),U=10,R=6),sk.at(0,zc-.535,.06)))
    def make_arms1(s):
        """Short fat arms: the sleeve and a mitten."""
        e=s.arm_[0]; w=e+s.arm_[1]; s.arms={}; a=np.linspace(0,TAU,28); L=s.look; cuffm=cotton(L.get("top2","#F7F8FC"),"dots",light_(L.get("top2","#F7F8FC"),.5),scale=5.) if not s.skinarm else None; k=L.get("wear","tee")
        for q in(-1,1):
            b=Bag(); R=[(-.06,.03),(-.04,.09),(.03,.128),(e-.03,.122),(e,.108),(e+.03,.118),(w-.05,.106),(w-.01,.085),(w+.02,.06)]; b.put(s.skin if s.skinarm else s.sleeve,lathe([(x,z) for z,x in R],20)); s.hand(b,w-.02,q,1.18)
            if s.skinarm: b.put(s.sleeve,lathe([(x,z) for z,x in((-.08,.03),(-.06,.10),(.03,.146),(e-.03,.156),(e-.01,.148),(e-.03,.10))],22)); b.put(thread("#FFF1DA"),running(np.stack([np.cos(a)*.160,np.sin(a)*.160,a*0+e-.055],-1),.06,.0085))
            else: b.put(knit(dark_(L.get("top"),.18),rib=True,scale=2.4) if k=="hoodie" else cuffm,lathe([(x,z) for z,x in((w-.075,.095),(w-.07,.124),(w-.0,.120),(w+.01,.108),(w-.01,.06))],22)); b.put(thread(thread_on(L.get("top2","#F7F8FC"))),running(np.stack([np.cos(a)*.126,np.sin(a)*.126,a*0+w-.034],-1),.05,.0072))
            s.arms[q]=Limb(b,s.n+"a",s.root,(0,e,w,w+s.arm_[2]))
    # ----- kind 2: stout people knitted from thick wool, with bead eyes, ribs and rolled collars -----
    def knitted(s):
        L=s.look; w,h,sq=L.get("head",[1,1,0]); s.wool=True; s.reach=(.74,.86); s.HZ,s.NZ,s.SZ=.76,1.58,1.38; s.HC=s.NZ+.44; s.SX=.335; s.hip=.21; s.arm_=(.39,.39,.25); s.leg_=(.34,.34); s.pk=1.
        s.skin=knit(s.sc,scale=2.3,deep=.62); s.sk=Skull(.45*w,.50*h,.41,sq*.8,2.25,lambda a:1+.055*np.clip(-np.sin(a),0,1)**1.2-.055*np.clip(np.sin(a),0,1)**2); mo=L.get("beard","none") in("moustache","both")
        s.f=dict(ex=.186*w,ez=.050*h,er=.112,k=1.04,mz=-.292 if mo else -.232,nz=-.078); s.nose(); s.woolhair(); s.woolbeard(); s.look=dict(L,beard="none"); s.extras(); s.look=L; s.woollens(); s.wool_arms(); s.wool_legs()
    def nose(s):
        """A knitted ball for a nose and two small ears."""
        f,sk,L=s.f,s.sk,s.look; r=(.052 if L.get("woman") else .064)*f["k"]; s.hd.put(knit(blend(s.sc,"#C2503C",.20),scale=4.2),put(pad((r,r*.9,r*.92),U=18,R=12),sk.at(0,f["nz"],r*.25)))
        if L.get("hair")!="wrap" and "headphones" not in L.get("extra",[]):
            for q in(-1,1): at=np.array((q*sk.rx*1.01,.02,f["ez"]-.05)); a=np.linspace(-PI*.62,PI*.62,11); s.hd.put(s.skin,put(pad((.045,.040,.085),U=14,R=10),at)); s.hd.put(yarn(blend(s.sc,"#7A2F1C",.14)),ropes((at+np.stack([q*np.cos(a)*.052,0*a-.012,np.sin(a)*.090],-1))[None],.022,6))
    def beanie(s,line,m,up=.05,R=10,bag=None):
        """A knitted cap down to a line on the head; its rows run round."""
        az=np.linspace(-180,180,45)[:-1]; k=np.linspace(0,1,R)[:,None]; el=89.5+(line(az)-89.5)*k; P=s.sk.out(polar(np.broadcast_to(az,el.shape),el),up*np.clip((1.05-k)*6,.45,1)); (bag or s.hd).put(m,net(P,np.stack(np.meshgrid(np.linspace(0,2.75,45),k[:,0]*.85),-1))); return P
    def pompom(s,c,r,m,bag=None,w=.12,n=70):
        """A ball of wool ends."""
        i=np.arange(n)+.5; z=1-2*i/n; a=i*2.39996; d=np.stack([np.sqrt(1-z*z)*np.cos(a),np.sqrt(1-z*z)*np.sin(a),z],-1); c=np.asarray(c,float); j=1+.07*rnd(n,4)[:,None]; s.yarns(np.stack([c+d*r*.35,c+d*r*.7,c+d*r*j+(0,0,-.0)],1),r*.155,np.array([[w*.5,w*.8,w]]),bag,m,U=5); (bag or s.hr).put(m,put(pad((r*.72,)*3,U=14,R=8),c),w*.7)
    def bobbles(s,C,r,m,bag=None,w=0.):
        for i,c in enumerate(C): (bag or s.hr).put(m,put(pad((r*(1+.10*math.sin(i*2.7)),)*3,U=11,R=7),c,(i*40%90,i*70%180,0)),w if np.isscalar(w) else w[i])
    def woolhair(s):
        L=s.look; k=L.get("hair","crop"); sk=s.sk; ls=np.linspace; hm,hk=yarn(s.hc),knit(s.hc,scale=2.3); acc=s.acc; Z=sk.rz; r=.052; lo=lambda n,a=.08:ls(0,1,n)[None]**2*a
        def lines(line,n,up=.035,q=.045,a0=-180): a=ls(a0,-a0,n,endpoint=False)+2; t=ls(0,TAU,9)[None,:,None]; c=sk.out(polar(a,line(a)-3),up)[:,None]; no=unit(c); x=unit(np.cross(no,(0,0,1.))); u=np.cross(x,no); s.yarns(c+(x*np.cos(t)*.8+u*np.sin(t))*q+no*.012*np.sin(t),.024,.05,U=5) # a row of loops along the edge
        if k in("crop","spark"):
            s.beanie(MEN,hk,.045); lines(MEN,30)
            for e,n in((14,26),(30,18)): lines(lambda a:MEN(a)*.55+e+18,n,.075,.050)
            if k=="spark": s.pompom((0,-.05,Z+.17),.20,hm,w=.30,n=90); s.hr.put(satin(acc),put(lathe([(.075,-.04),(.10,-.02),(.10,.02),(.075,.04)],18),(0,-.03,Z+.045)),.05)
        elif k=="side":
            s.beanie(MEN,hk,.04)
            for n,e,u,sd in((9,-1,.050,1),(8,10,.105,2)): q=ls(0,1,n); d0=np.stack([q*0-.36,-.72+1.15*q,q*0+.80],-1); s.yarns(s.lay(d0,polar(36+138*q,MEN(36+138*q)+e),10,u,.06,.0,0,seed=sd),r*1.06,lo(10),U=8); s.yarns(s.lay(d0,polar(-(44+130*q),MEN(44+130*q)+e),8,u,.015,.0,0,seed=sd+4),r*1.06,lo(8,.05),U=8)
        elif k=="slick":
            s.beanie(MEN,hk,.04); t=ls(0,1,13)[None]
            for n,u,g in((17,.042,1.),(14,.092,.84)): a=ls(-68,68,n)*g; b_=np.radians(a); s.yarns(s.lay(polar(a,MEN(a)-1),np.stack([np.sin(b_)*.66,.80+0*a,.08-.35*abs(np.sin(b_))],-1),13,u+(.085*np.exp(-((t-.17)/.16)**2)+.03*np.sin(PI*t))*np.cos(b_*.9)[:,None],.0,0,0),r*.84,.02,U=7)
            for z in(-1,1): a=z*ls(72,172,7); s.yarns(s.lay(polar(a,26+0*a),polar(a,MEN(a)-1),6,.04,.02,0,0),r,.03,U=7)
        elif k=="curly":
            s.beanie(MEN,hk,.03); n=74; i=np.arange(n); z=1-(i+.5)/n*1.44; az=np.degrees(i*2.39996)%360-180; el=np.degrees(np.arcsin(z)); ok=el>MEN(az)+3; az,el=az[ok],el[ok]; s.bobbles(sk.out(polar(az,el),.062+.030*(np.arange(len(az))%2)),.088,knit(s.hc,scale=4.4),None,.06)
        elif k=="bald":
            for z in(-1,1): s.pompom((z*(sk.rx+.02),.08,.10),.155,hm,w=.10,n=64)
            b=unit(polar(24,56)); O=boxline(.10,.085,.25,24); s.hd.put(knit(PAL[1],PAL[0],pr="check",prs=4,scale=4.5),put(cut(O,.014,.008),sk.out(b,.006),(-52,14,20))); s.hd.put(thread(thread_on(s.sc)),put(edge(O,.018,.045,.034,.0075),sk.out(b,.006),(-52,14,20)))
        elif k=="cap":
            for z in(-1,1): a=z*ls(62,176,8); s.yarns(s.lay(polar(a,20+0*a),polar(a,MEN(a)-3),6,.03,.02,0,0),r,.03,U=7)
            m=knit(acc,scale=2.1); s.beanie(lambda a:0*a+31,m,.10); az=np.radians(ls(0,360,41)); s.yarns(sk.out(np.stack([np.sin(az)*.83,-np.cos(az)*.83,0*az+.50],-1),.10)[None],.072,None,s.hd,knit(dark_(acc,.16),rib=True,scale=2.0),U=10,flat=.72)
            u=ls(-1,1,19); v=ls(0,1,6)[:,None]; aa=np.radians(52*u); e0=sk.out(np.stack([np.sin(aa)*.86,-np.cos(aa)*.86,0*u+.42],-1),.11); P=e0+np.stack([0*u,-np.cos(aa*1.4),-.26+0*u],-1)*(.27*v[...,None])+np.array([0,0,.03])*np.sin(PI*v)[...,None]; s.hd.put(knit(PAL[0],scale=2.6),net(np.concatenate([P,P[::-1]+(0,0,-.040)]),np.stack(np.broadcast_arrays(u*.5,ls(0,.6,12)[:,None]),-1),False)); s.pompom((0,.0,Z+.19),.135,yarn(PAL[0]),w=.14)
        elif k=="turban":
            for z in(-1,1): a=z*ls(70,176,7); s.yarns(s.lay(polar(a,22+0*a),polar(a,MEN(a)-1),6,.03,.02,0,0),r,.03,U=7)
            m=knit(acc,light_(acc,.45),pr="ring",prs=6.,scale=3.4); s.beanie(lambda a:0*a+34,m,.10); t=ls(0,TAU,41); X,Y=sk.rx+.075,sk.d+.09
            for z,tl,rr in((.24,.09,.098),(.24,-.10,.098),(.36,.15,.105),(.37,-.15,.105),(.50,.12,.095),(.51,-.10,.085)): g=math.sqrt(max(.05,1-((z-.06)/(Z*1.36))**2)); s.yarns(np.stack([np.sin(t)*X*g,-np.cos(t)*Y*g+.01,z*Z/.5+tl*np.sin(t)+.035*np.cos(t)],-1)[None],rr,None,s.hd,m,U=10,flat=.78)
            s.pompom((0,-Y*.93-.07,.37*Z/.5),.088,yarn(PAL[0]),s.hd,0.,46); a=ls(-.9,.9,7); s.yarns(np.stack([np.stack([.08+np.sin(a)*q,-.10+0*a,Z*1.16+np.cos(a)*q],-1) for q in(0.,.16,.30)],1),.034,np.array([[0,.08,.2]]),None,yarn(light_(acc,.35)),U=7)
        elif k in("bun","plait","long"):
            s.beanie(WOMEN,hk,.035)
            for n,e,u,sd in((9,-1,.048,1),(8,8,.100,2)):
                q=ls(0,1,n)
                for z in(-1,1):
                    d0=np.stack([q*0+z*.03,-.70+1.25*q,q*0+.86],-1); a=z*((12+164*q) if k=="bun" else (54+122*q)); s.yarns(s.lay(polar(a,WOMEN(a)+e*.6-2),np.array([[0,.30,1.]]),9,u,.015,0,0) if k=="bun" else s.lay(d0,polar(a,WOMEN(a)+e),10,u,.03,0,0),r*1.04,None if k=="bun" else lo(10,.03),U=8)
            if k=="bun": s.ballhair(np.array([0,.06,Z+.17]),.185,acc)
            if k=="long":
                for z in(-1,1):
                    for n,u,sd in((6,.05,1),(5,.12,2)): a=z*ls(66,170,n); p0=sk.out(polar(a,8+0*a),u); p1=sk.out(polar(a,-36+0*a),u+.06); l=.44+.06*rnd(n,sd); C=np.stack([p0,p1*.5+p0*.5+(p1-p0)*.05,p1,p1*np.array([1.05,1.02,1])-np.array([0,0,1])*l[:,None]*.5,p1*np.array([1.04,1.05,1])-np.array([0,0,1])*l[:,None]],1); C=np.stack([spline(c,3) for c in C]); s.yarns(C,r*1.12,np.clip(-C[...,2]-.05,0,2)*.7,U=8)
                t=ls(-104,104,25); s.yarns(sk.out(polar(t,56-24*(abs(t)/104)**2*2.6),.13)[None],.056,None,s.hd,knit(acc,rib=True,scale=3.),U=8,flat=.7)
            if k=="plait": s.thickplait([(-.36,.10,-.16),(-.50,.0,-.32),(-.55,-.16,-.52),(-.54,-.30,-.76),(-.52,-.36,-.98)])
        elif k=="wrap":
            th=ls(0,TAU,53)[:-1]; kk=ls(0,1,11)[:,None]; a0=np.radians(58-5*np.sin(th)); al=a0+(PI-.01-a0)*kk; d=np.stack([np.cos(th)*np.sin(al),-np.cos(al),np.sin(th)*np.sin(al)],-1); m=knit(acc,light_(acc,.7),pr="plus",prs=3.,scale=2.2); s.hd.put(m,net(sk.out(d,.03+.075*np.clip(kk*7,0,1)),np.stack(np.broadcast_arrays(ls(0,1,53)[None]*2.6,kk*1.2),-1))); rm=knit(dark_(acc,.12),rib=True,scale=2.); s.yarns(sk.out(d[:1],.050)[:,np.r_[0:52,0]],.048,None,s.hd,rm,U=8)
            for z,X,Y,rr,y in((-.50,.33,.30,.105,-.02),(-.63,.38,.35,.110,-.03)): t=ls(0,TAU,37); s.yarns(np.stack([np.sin(t)*X,-np.cos(t)*Y+y,z-.06*np.cos(t)+.02*np.sin(3*t)],-1)[None],rr,.10,s.hr,rm,U=10,flat=.85)
    def thickplait(s,P):
        C=spline(P,8); T=unit(np.gradient(C,axis=0)); X=unit(np.cross(T,(.15,1.,0))); Y=np.cross(X,T); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; s.yarns(np.array([C+X*(np.sin(d/.27*TAU+TAU*j/3)*.070)[:,None]+Y*(np.sin(2*(d/.27*TAU+TAU*j/3))*.040)[:,None] for j in range(3)]),.060,(d*.7)[None],U=9); e=C[-1]; s.hr.put(satin(s.acc),put(pad((.075,.075,.042),U=14,R=8),e),d[-1]*.7); s.pompom(e+T[-1]*.12,.105,yarn(s.hc),w=d[-1]*.75,n=44)
    def woolbeard(s):
        L=s.look; hb=L.get("beard","none"); f,sk=s.f,s.sk; k=f["k"]; hc=L.get("beardColor",s.hc)
        if hb in("moustache","both"): # two knitted drops
            for q in(-1,1): x=np.linspace(.0,.215,12)*k; z=f["mz"]+(.128-.030*np.sin(np.linspace(0,1,12)*PI)+.050*np.linspace(0,1,12)**3)*k; R=np.interp(np.linspace(0,1,12),[0,.35,.75,1],[.026,.041,.030,.012])*k; s.yarns(sk.at(q*x,z,.036)[None],R[None],None,s.hd,knit(hc,scale=5.),U=10)
        if hb in("beard","both"):
            C=[]
            for n,q0,u,zc,y0 in((13,.985,.045,0,0),(12,.87,.060,0,0),(10,.74,.070,0,0),(9,.93,.05,-.13,-.20),(5,.80,.06,-.24,-.22)):
                a=np.radians(np.linspace(192 if y0==0 else 216,348 if y0==0 else 324,n)); R=sk.rim(a)*q0; x,z=R*np.cos(a),R*np.sin(a); z=np.minimum(z,f["mz"]-.118*k+.62*abs(x)) if y0==0 else z; c=sk.at(x,z,u); c[:,2]+=zc; c[:,1]=np.minimum(c[:,1],y0-.05*(1-(x/.4)**2)) if y0 else c[:,1]; C.append(c)
            s.bobbles(np.concatenate(C),.078*k,knit(hc,scale=4.6),s.bd,.05)
    def woollens(s):
        """Everything they wear is knitted: ribs, rolled collars, cables and borders worked in."""
        L=s.look; k=L.get("wear","tee"); top,top2,low=L.get("top","#003DFB"),L.get("top2","#F7F8FC"),L.get("low","#33415F"); E_=L.get("extra",[]); b=s.bag; wo=bool(L.get("woman")); cr="#FFF1DA"; ls=np.linspace; th=thread(thread_on(top)); rb=lambda c,q=1.7:knit(c,rib=True,scale=q); dk=dark_(top,.20) if lum(top)>.05 else light_(top,.14)
        B=[(.96,.545,.445),(1.14,.505,.41),(1.31,.415,.34),(1.43,.315,.265),(1.51,.215,.195),(1.565,.165,.155)]; lowk=rb(low,1.4) if not wo else knit(low,PAL[0],pr="ring",prs=2.3,scale=2.); b.put(lowk,Shape([(.45,.20,.19),(.53,.40,.33),(.70,.49,.40),(.84,.49,.40)],8,40).net(False)) if k!="drape" else None; s.lowm=lowk; b.put(s.skin,lathe([(.14,1.46),(.135,1.56),(.15,1.66)],18)); s.shortsleeve=k=="tee"; W=lambda q:np.clip(s.HZ-q[0][:,2],0,2)**1.2*1.2
        def body(R,m,n=22): S=Shape(R+B,n,52); p=S.net(); b.put(m,p,W(p)); return S
        def welt(S,z0,z1,m,out=.022): g=lambda z,j:float(np.interp(z,S.r[:,0],S.r[:,j])); p=Shape([(z0,g(z0,1)-.02,g(z0,2)-.02),(z0+.015,g(z0,1)+out,g(z0,2)+out),(z1-.02,g(z1,1)+out,g(z1,2)+out),(z1,g(z1,1)-.004,g(z1,2)-.004)],8,52).net(False); b.put(m,p,W(p))
        def roll(z,X,Y,r,m,dz=.03,n=33): t=ls(0,TAU,n); b.put(m,ropes(np.stack([np.sin(t)*X,-np.cos(t)*Y,z-dz*np.cos(t)],-1)[None],r,10,1))
        def buttons(S,zs,col,x=0.,r=.046,push=.02): [buttonpart(b,button_(col),thread(thread_on(col)),S.front(x,z,push),r,(x*1.2,-1,.05)) for z in zs]
        def tag(S,O,x,z,m,st,push=.012,th_=.016): at=S.front(x,z,push); ro=(4,0,math.degrees(math.asin(np.clip(x/.55,-1,1)))*1.0); b.put(m,put(cut(O,th_,.014),at,ro)); b.put(thread(st),put(edge(O,th_+.016,.045,.026,.0068),at,ro))
        def collar(m,st,k_=1.): 
            for q in(-1,1): O=loop(np.array([(q*.004,.015),(q*.20,.06),(q*.235,-.045),(q*.10,-.165)])*k_,24); b.put(m,put(cut(O,.026,.016),(0,-.185,1.565),(-34,0,q*28))); b.put(thread(st),put(running(flatline(inset(O,.024),-.027),.05,.0068,.55,True),(0,-.185,1.565),(-34,0,q*28)))
        def cable(S,x,z0,z1,m,r=.026):
            z=ls(z0,z1,40); f=(z-z0)/.20*TAU
            for j in(0,PI): p=S.front(x+np.sin(f+j)*r*1.05,z,r*.55+np.cos(f+j)*r*.5); b.put(m,ropes(p[None],r,6))
        star=loop(np.array([(math.sin(i*PI/5)*(.115 if i%2==0 else .052),math.cos(i*PI/5)*(.115 if i%2==0 else .052)) for i in range(10)]),40); S=None
        if k=="tee": m=knit(top,top2,pr="ring",prs=2.,scale=2.); S=body([(.70,.505,.41)],m); welt(S,.70,.80,rb(top2)); roll(1.545,.195,.18,.050,rb(top2,2.4)); tag(S,star,.20,1.18,felt(PAL[1]),dark_(PAL[1],.5)); s.sleeve=m
        elif k=="shirt": m=knit(top,blend(top,top2,.62),pr="check",prs=2.,scale=2.); S=body([(.70,.505,.41)],m); welt(S,.70,.80,rb(top2)); b.put(knit(top2,scale=2.6),panel(S,lambda z:(z*0-.048,z*0+.048),.80,1.52,.012,puff=.006,C=5)); buttons(S,(1.36,1.18,1.0),PAL[0]); collar(knit(top2,scale=3.),PAL[0]); tag(S,boxline(.092,.10,.2,32),.255,1.17,knit(top2,scale=3.),PAL[0]); s.sleeve=m
        elif k=="hoodie":
            m=knit(top,scale=1.8); S=body([(.70,.52,.425),(.82,.55,.45)],m); welt(S,.70,.81,rb(dk)); P=spline([(-.09,-.225,1.47),(-.26,-.14,1.55),(-.32,.08,1.62),(-.20,.27,1.66),(0,.33,1.67),(.20,.27,1.66),(.32,.08,1.62),(.26,-.14,1.55),(.09,-.225,1.47)],4); r=np.interp(np.arange(len(P)),[0,8,16,24,32],[.060,.092,.112,.092,.060]); b.put(m,ropes(P[None],r[None],12,3)); f=lambda z:(-.29+.42*np.clip(z-1.0,0,1),.29-.42*np.clip(z-1.0,0,1)); b.put(rb(top,1.5),panel(S,f,.84,1.10,.020,puff=.030)); b.put(thread(cr),running(outline(S,f,.84,1.10,.056,.022),.070,.0095))
            for q in(-1,1): p=[S.front(q*.095,1.44,.045),S.front(q*.10,1.32,.040),S.front(q*.095,1.21,.034)]; b.put(yarn(top2),ropes(np.array([p]),.018,6)); s.pompom(p[-1]+(0,-.01,-.035),.045,yarn(top2),b,.05,30)
            tag(S,heart(.105,30),.0,1.30-.02,felt(PAL[1]),cr); s.sleeve=m
        elif k=="apron":
            m=knit(top,light_(top,.7),pr="dots",prs=2.4,scale=2.); S=body([(.70,.505,.41)],m); welt(S,.70,.80,rb(dk)); collar(knit(top,scale=3.),thread_on(top)); A=Shape([(.44,.585,.475),(.70,.575,.47)]+[(z,w_+.012,d+.012) for z,w_,d in B],22,40); am=knit(top2,scale=2.); f=lambda z:(-np.interp(z,[.44,.98,1.08,1.38],[.45,.42,.23,.19]),np.interp(z,[.44,.98,1.08,1.38],[.45,.42,.23,.19])); p=panel(A,f,.47,1.38,.018,24,17,.012); b.put(am,p,W(p)); q=running(outline(A,f,.47,1.38,.038,.030,30),.080,.0110); b.put(thread(PAL[1]),q,W(q)); ed=ls(-.40,.40,9); [b.put(knit(PAL[1],scale=4.),put(pad((.052,.030,.055),U=12,R=8),A.front(x,.455,.02)),.45) for x in ed]
            for z in(-1,1): b.put(yarn(PAL[1]),ropes(np.array([[A.front(z*.175,1.355,.03),(z*.215,-.17,1.50),(z*.19,.03,1.60)]]),.026,8)); b.put(yarn(PAL[1]),ropes(np.array([[A.front(z*.40,1.0,.02),(z*.555,.04,1.0),(z*.40,.36,.99)]]),.024,7))
            g=lambda z:(z*0-.19,z*0+.19); p=panel(A,g,.66,.90,.034,puff=.020); b.put(knit(PAL[0],light_(PAL[0],.75),pr="plus",prs=3.,scale=2.6),p,W(p)); q=running(outline(A,g,.66,.90,.062,.018),.060,.009); b.put(thread(cr),q,W(q)); tag(A,heart(.10,30),0,1.22,felt(PAL[0]),cr,.022); s.sleeve=m
        elif k in("jacket","coat"):
            co=k=="coat"; m=knit(top,scale=1.8); S=body([(.40,.60,.50,0,.012),(.62,.58,.475),(.80,.56,.455)] if co else [(.68,.515,.42)],m); zv=1.02; f=lambda z:(-np.interp(z,[zv,1.55],[.006,.185]),np.interp(z,[zv,1.55],[.006,.185])); um=cotton("#FFF6EA","stripe",light_(PAL[0],.55),scale=4.) if not co else knit(top2,scale=2.6); b.put(um,panel(S,f,zv,1.56,.008,puff=.0,C=9)); welt(S,.40 if co else .68,.50 if co else .79,rb(dk))
            if not co: collar(cotton("#FFF6EA"),PAL[0],.72); O=loop(np.array([(0,.03),(.040,.02),(.030,-.035),(.062,-.33),(0,-.41),(-.062,-.33),(-.030,-.035),(-.040,.02)]),40); b.put(knit(top2,scale=3.4),put(cut(O,.026,.016),S.front(0,1.47,.036),(10,0,0)))
            z=ls(zv,1.545,10); rr=.064 if co else .040; R=S.front(np.interp(z,[zv,1.55],[.030,.20]),z,.022); back=[(.215,.02,1.60),(.13,.165,1.63),(0,.20,1.635)]; P=np.concatenate([S.front(0*ls(.42,zv-.05,5)+.030,ls(.43 if co else .70,zv-.05,5),.018),R,np.array(back)]); C=spline(P,3); rad=np.interp(np.arange(len(C)),[0,14,20,40,len(C)],[.030,.030,.036,rr,rr]); [b.put(rb(dk,2.2),ropes((C*(q,1,1))[None],rad[None],9,2)) for q in((1,) if False else (-1,1))]
            buttons(S,(.94,.80,.66) if co else (.94,.80),PAL[1] if co else top2,0.,.048,.050); [b.put(rb(dk),panel(S,(lambda z,q=q:(z*0+min(q*.18,q*.40),z*0+max(q*.18,q*.40))),(.70 if co else .86),(.78 if co else .93),.018,puff=.016)) for q in(-1,1)]; [cable(S,q*.30,.98,1.30,m) for q in(-1,1)] if co else None; s.sleeve=m
        else:
            dr=k=="drape"; m=knit(top,scale=1.9); S=body([(.20,.46,.39,0,.03),(.42,.565,.47,0,.02),(.72,.565,.46)] if dr else [(.36,.64,.53,0,.03),(.52,.61,.505,0,.02),(.74,.565,.46)],m,26); z0=.20 if dr else .36; g=lambda z,j:np.interp(z,S.r[:,0],S.r[:,j])
            def belt(za,zb,mm,out=.014): z=ls(za,zb,6)[:,None]; t=PI/2+TAU*np.arange(52)/52; p=net(S.ring(z,t[None],out),np.stack(np.meshgrid(np.arange(53)/52*3.,ls(0,zb-za,6)),-1)); b.put(mm,p,W(p))
            ic=PAL[0] if lum(top2)>.25 else light_(top2,.7); belt(z0+.06,z0+.25,knit(top2,ic,pr="zig",prs=2.5,scale=2.4)); welt(S,z0,z0+.07,rb(ic),.026); q=S.hoop(z0+.275,.016,.08,.0105); b.put(thread(cr),q,W(q))
            if not dr: belt(1.20,1.40,knit(top2,ic,pr="plus",prs=5.,scale=2.8),.012); roll(1.55,.19,.175,.052,rb(top2,2.4)); b.put(rb(ic,2.4),panel(S,lambda z:(z*0-.052,z*0+.052),.94,1.50,.022,puff=.012,C=5)); buttons(S,(1.40,1.24,1.08),PAL[1],0,.036,.036)
            else:
                roll(1.545,.19,.175,.046,rb(top2,2.4)); u=ls(0,1,24)[:,None]; v=ls(-1,1,15)[None]; X=.46-.72*u+v*.115; Z_=np.clip(.72+.80*u+v*.105,.45,1.545); wz=np.interp(Z_,S.r[:,0],S.r[:,1]); P=S.front(np.clip(X,-wz*.96,wz*.96),Z_,0); no=unit(P*(1,1.5,0)); P=P+no*(.034+.016*np.cos(v*PI*4)*(1-abs(v)**6)+.010*np.sin(PI*u))[...,None]; pm=knit(top2,PAL[0],pr="ring",prs=5.2,scale=2.4); b.put(pm,net(P,np.stack(np.broadcast_arrays(u*1.1,v*.20),-1),False)); b.put(yarn(PAL[0]),ropes(np.stack([P[:,0],P[:,-1]]),.021,7))
                n=14; u=ls(0,1,n)[:,None]; P=np.stack([-.29-.10*u+v*(.10+.045*u),.0+.16*np.sin(u*2.2)-.10*u+.016*np.cos(v*PI*3),1.52+.06*np.sin(np.clip(u*5,0,PI))-.78*u**1.15+v*.01],-1); w=(np.broadcast_to(u,P.shape[:2])**1.4*.7).reshape(-1); b.put(pm,net(P,np.stack(np.broadcast_arrays(u*.9,v*.16),-1),False),w); e=P[-1][::2]; b.put(yarn(PAL[0]),ropes(np.stack([e,e-(0,0,.07),e-(0,.01,.14)],1),.018,5),.72)
            s.sleeve=m
        s.top=S
        if "scarf" in E_:
            sm=knit(top2,PAL[0] if lum(top2)>.2 else light_(top2,.7),pr="ring",prs=4.,scale=2.2); roll(1.575,.24,.225,.088,rb(top2,1.8),.05); roll(1.485,.285,.26,.085,rb(top2,1.8),.05)
            for x,l,tl in((.12,.52,.10),(.25,.42,.26)): u=ls(0,1,12)[:,None]; v=ls(-1,1,7)[None]; X=x+tl*u*.6+v*(.078+.014*u); Z_=1.42-l*u; P=S.front(X,np.broadcast_to(Z_,X.shape),0)+np.stack([0*X,0*X-(.060+.014*np.cos(v*PI)),0*X],-1); w=(np.broadcast_to(u,X.shape)**1.3*.30).reshape(-1); P2=np.concatenate([P,P[::-1]+(0,.03,0)]); b.put(sm,net(P2,np.stack(np.broadcast_arrays(v*.09,np.r_[u[:,0]*l,l+u[:,0]*l][:,None]),-1),False),np.r_[w,w.reshape(12,-1)[::-1].reshape(-1)]); e=P[-1]; b.put(yarn(PAL[0]),ropes(np.stack([e,e-(0,.006,.06),e-(0,.0,.12)],1),.017,5),.32)
        if "lanyard" in E_:
            [b.put(yarn(PAL[1]),ropes(np.array([[(q*.17,-.06,1.60),S.front(q*.17,1.42,.050),S.front(q*.09,1.20,.052),S.front(q*.008,1.08,.050)]]),.018,7)) for q in(-1,1)]; at=S.front(0,.97,.066); b.put(felt("#FFFFFF"),put(cut(boxline(.110,.135,.25,28),.022,.010),at),.10); b.put(felt(PAL[0]),put(cut(boxline(.092,.030,.3,20),.012,.004),at+(0,-.018,.070)),.10); b.put(felt("#D79B72"),put(cut(boxline(.040,.042,1,18),.012,.004),at+(-.042,-.018,-.016)),.10); b.put(thread("#6B7390"),dash([at+(.014,-.022,-.0-.036*i) for i in range(3)],[at+(.080-.014*i,-.022,-.0-.036*i) for i in range(3)],.0072),.10); b.put(gold(),put(pad((.022,.018,.022),U=10,R=6),at+(0,0,.145)),.08)
    def wool_arms(s):
        L=s.look; k=L.get("wear","tee"); e=s.arm_[0]; w=e+s.arm_[1]; s.arms={}; top,top2=L.get("top","#003DFB"),L.get("top2","#F7F8FC"); cm=knit(top2 if k in("tee","shirt","kurta","drape") else dark_(top,.20) if lum(top)>.05 else light_(top,.14),rib=True,scale=2.2); R=lambda P:[(r,z) for z,r in P]
        for q in(-1,1):
            b=Bag()
            if s.shortsleeve: b.put(s.skin,lathe(R([(-.05,.02),(-.03,.06),(.02,.085),(.20,.085),(e-.04,.080),(e,.072),(e+.05,.080),(w-.03,.074),(w+.03,.060)]),18)); b.put(s.sleeve,lathe(R([(-.09,.03),(-.07,.07),(-.02,.115),(.10,.125),(.23,.130)]),20)); b.put(cm,lathe(R([(.21,.09),(.215,.138),(.285,.138),(.29,.09)]),20))
            else: b.put(s.sleeve,lathe(R([(-.09,.03),(-.07,.07),(-.02,.112),(.10,.118),(e-.06,.112),(e,.100),(e+.06,.112),(w-.14,.112),(w-.05,.100)]),20)); b.put(cm,lathe(R([(w-.12,.08),(w-.115,.122),(w-.02,.118),(w+.0,.106),(w-.01,.06)]),20))
            s.hand(b,w-.005,q,1.10); s.arms[q]=Limb(b,s.n+"a",s.root,(0,e,w,w+s.arm_[2]))
    def wool_legs(s):
        L=s.look; wo=bool(L.get("woman")); a,c=s.leg_; g=a+c; s.legs={}; s.feet={}; R=lambda P:[(r,z) for z,r in P]; sh=L.get("shoe","#7A4B32" if not wo else PAL[0])
        for q in(-1,1):
            b=Bag(); b.put(s.lowm,lathe(R([(-.08,.08),(-.02,.140),(.10,.140),(a,.126),(a+.10,.130),(g-.10,.122),(g-.02,.10)] if L.get("wear")!="drape" else [(g-.24,.08),(g-.20,.120),(g-.02,.10)]),20)); b.put(knit(PAL[1] if not wo else "#FFF1DA",rib=True,scale=2.4),lathe(R([(g-.15,.10),(g-.145,.146),(g-.09,.150),(g-.05,.142),(g-.05,.09)]),20)); s.legs[q]=Limb(b,s.n+"l",s.root,(0,a,g,g+.10)); f=Bag()
            f.put(knit(sh,scale=2.6),put(pad((.125,.200,.105),(.9,.95),U=22,R=12,f=lambda P:P*np.stack([1+.12*np.clip(-P[...,1]/.2,-1,1),0*P[...,0]+1,1-.10*np.clip(-P[...,1]/.2,0,1)],-1)),(0,-.075,.108))); f.put(felt(dark_(sh,.5)),put(pad((.132,.210,.028),(.5,.9),U=22,R=6),(0,-.075,.028))); s.pompom((0,-.20,.20),.050,yarn(PAL[1]),f,0.,34); s.feet[q]=[o for o,_,_ in f.make(s.n+"s",s.root)]
    def features(s):
        f,sk,L=s.f,s.sk,s.look; sc=blend(s.sc,"#C2503C",.20); r=(.046 if L.get("woman") else .058)*f["k"]; p=sk.at(0,f["nz"],r*.05); s.hd.put(cotton(sc,k=.2),put(pad((r,r*.72,r*1.12),U=20,R=12,f=lambda P:P*np.stack([1-.42*np.clip(P[...,2]/r,-1,1)]*2+[1+0*P[...,0]],-1)),p,(-8,0,0))); a=np.radians([200,226,252,288,314,340]); u=np.stack([np.cos(a),0*a,np.sin(a)*1.0-.06],-1); s.hd.put(thread(s.seam),dash(p+u*r*1.06+(0,-.012*f["k"],0),p+u*r*1.52+(0,-.004*f["k"],0),.0052*f["k"]))
        for q in(-1,1):
            O=np.array([(0,.085),(.055,.075),(.085,.03),(.078,-.03),(.045,-.072),(0,-.085)])*f["k"]*(1,1.05); O=np.concatenate([O,(O*(-.35,1))[1:-1][::-1]])*(q,1); at=(q*(sk.rx*.985),.035,f["ez"]-.045); O=loop(O,24)
            if L.get("hair") not in("wrap",) and "headphones" not in L.get("extra",[]): s.hd.put(s.skin,put(cut(O,.030,.022),at,(0,0,q*16))); s.hd.put(thread(s.seam),put(running(flatline(inset(O,.024),-.034),.05,.006,.55,True),at,(0,0,q*16)))
    def extras(s):
        L=s.look; E_=L.get("extra",[]); sk,f=s.sk,s.f; k=f["k"]; hb=L.get("beard","none"); hm=yarn(L.get("beardColor",s.hc)); lin_=np.linspace
        if hb in("moustache","both"):
            for q in(-1,1):
                for i,(up,ln,r) in enumerate(((.030,.80,.022),(.012,1.,.026),(-.008,1.02,.026),(-.026,.88,.024))): x=np.array([.004,.07,.145,.205])*ln*k; z=f["mz"]+np.array([.088+up*.6,.090+up,.060+up*.7,.092+up*.35])*k; s.yarns(spline(sk.at(q*x,z,np.array([.040,.052,.034,.022])),4)[None],r*k,None,s.hd,hm)
        if hb in("beard","both"):
            for n,q0,ln,u,sd in((27,.97,.25,.02,1),(25,.90,.27,.045,2),(19,.80,.20,.05,3)):
                a=np.radians(lin_(196,344,n)); R=sk.rim(a)*q0; x,z=R*np.cos(a),R*np.sin(a); z=np.minimum(z,f["mz"]*1.0-.10*k+.62*abs(x)); p=sk.at(x,z,u); l=(ln*(.45+.55*np.sin(np.clip((a-PI)*1.0,0,PI)))+.02*rnd(n,sd))*k; C=np.stack([p,p+np.stack([x*.04,-.03-0*x,-l*.4],-1),p+np.stack([-x*.10,-.02-0*x,-l*.8],-1),p+np.stack([-x*.24,.0*x,-l],-1)],1); s.yarns(np.stack([spline(c,3) for c in C]),.030*k,lin_(0,.3,10)[None],s.bd,hm)
        if L.get("glasses","none")!="none":
            e=.42 if L["glasses"]=="square" else 1.; R=.172*k; m=plain("cord",L.get("frame","#1B1626"),.38,.35)
            for q in(-1,1): O=boxline(R,R*.92,e,25); s.hd.put(m,ropes((sk.at(q*f["ex"],f["ez"])+np.stack([O[:,0],-.070*k-.02*0+O[:,0]*q*.30,O[:,1]],-1))[None][:, np.r_[0:25,0]],.0165*k,7)); p=sk.at(q*f["ex"],f["ez"])+(q*R,-.070*k+R*.30,.02); s.hd.put(m,ropes(np.array([[p,(q*(sk.rx*1.03),-.02,f["ez"]+.02),(q*(sk.rx*1.02),.10,f["ez"]-.02)]]),.0135*k,6))
            x=f["ex"]-R; a=sk.at(f["ex"],f["ez"])+(-R,-.070*k-R*.30,.03); s.hd.put(m,ropes(np.array([[a*(-1,1,1),(0,a[1]-.012,f["ez"]+.055*k),a]]),.0145*k,6))
        if "bindi" in E_: p=sk.at(0,f["ez"]+.185*k,.004); s.hd.put(plain("bead","#D3123A",.25,.6),put(pad((.026*k,.013,.026*k),U=14,R=8),p))
        if "earrings" in E_:
            g=gold()
            for q in(-1,1): p=np.array((q*(sk.rx*1.02),-.03,f["ez"]-.135*k)); s.hr.put(g,put(pad((.024,.024,.024),U=12,R=8),p)); s.hr.put(g,put(lathe([(.004,-.02),(.018,-.03),(.040,-.075),(.043,-.085),(.0,-.082)],14),p),.05); a=TAU*np.arange(8)/8; s.yarns(p+np.stack([np.stack([np.cos(a)*r_,np.sin(a)*r_,a*0+z],-1) for r_,z in((.030,-.08),(.032,-.12),(.034,-.17))],1),.0105,np.array([[.05,.12,.24]]),m=thread(PAL[0]))
        if "pencil" in E_: a,b=np.array((sk.rx*.80,-.35,f["ez"]+.185)),np.array((sk.rx*1.22,.02,f["ez"]+.43)); d=unit(a-b); s.hd.put(felt("#FFB52E"),ropes(np.array([[b,a]]),.030,6,1)); s.hd.put(felt("#F3D6A8"),ropes(np.array([[a,a+d*.06]]),[[.029,.010]],6,1)); s.hd.put(thread("#2A2233"),ropes(np.array([[a+d*.055,a+d*.085]]),[[.011,.003]],6,1)); s.hd.put(felt("#F27C8C"),ropes(np.array([[b,b-d*.03]]),.031,6,1))
        if "headphones" in E_:
            m=felt(L.get("top2","#FFFFFF")); x=sk.rx+.115; t=lin_(-1.36,1.36,21); s.yarns(np.stack([np.sin(t)*x,0*t+.02,np.cos(t)*(sk.rz+.165)+.0],-1)[None],.044,None,s.hd,satin(s.acc),U=8,flat=.7); th=thread(PAL[0])
            for q in(-1,1): s.hd.put(m,put(pad((.070,.150,.150),(.7,1),U=24,R=12),(q*(x+.0),.0,.02))); s.hd.put(satin(s.acc),put(pad((.028,.080,.080),(.6,1),U=18,R=8),(q*(x+.052),.02,.02))); a=lin_(0,TAU,20); s.hd.put(th,running(np.stack([a*0+q*(x+.058),.02+np.cos(a)*.105,.02+np.sin(a)*.105],-1),.05,.007))
    def clothes(s):
        L=s.look; k=L.get("wear","tee"); top,top2,low=L.get("top","#003DFB"),L.get("top2","#F7F8FC"),L.get("low","#33415F"); E_=L.get("extra",[]); b=s.bag; th=thread(thread_on(top)); cr=thread("#FFF1DA"); wo=bool(L.get("woman"))
        B=[(1.30,.292,.228),(1.50,.274,.212),(1.68,.262,.198),(1.79,.247,.178),(1.865,.205,.152),(1.915,.147,.124),(1.945,.112,.106)]; b.put(s.skin,put(lathe([(.10,1.86),(.093,1.95),(.10,2.03),(.0,2.05)],20,(1,.95)),(0,0,0))); a=np.linspace(0,TAU,24); b.put(thread(s.seam),running(np.stack([np.cos(a)*.098,np.sin(a)*.094,a*0+1.965],-1),.045,.006))
        lowm=cotton(low,"stripe",light_(low,.22),light_(low,.35),scale=5) if not wo else cotton(low,"dots",blend(low,PAL[0],.55),scale=4.); b.put(lowm,Shape([(1.00,.235,.185),(1.08,.255,.205),(1.24,.268,.212),(1.36,.25,.20)],8,36).net()) if k!="drape" else None; s.lowm=lowm; s.shortsleeve=k=="tee"
        def shell_(R,m,n=24,f=0.,ph=0.,kk=9): S=Shape(R+B,n,52,kk,ph); z=S.r[:,0]; p=S.net(); b.put(m,p,np.clip((s.HZ-p[0][:,2]),0,2)**1.2*1.3); return S
        def neck(S,col,r=.030): t=np.linspace(0,TAU,29); b.put(col,ropes(np.stack([np.cos(t)*.128,np.sin(t)*.118,1.935-.030*np.cos(t+PI/2)*-1+.0*t],-1)[None],r,7))
        def buttons(S,zs,col,r=.028,x=0.): [buttonpart(b,button_(col),thread(thread_on(col)),S.front(x,z,.012),r,(0,-1,.05)) for z in zs]
        def collar(col,m=None): [ (b.put(m or felt(col),put(cut(O,.016,.012),(0,-.128,1.925),(-32,0,q*26))),b.put(thread(thread_on(col)),put(running(flatline(inset(O,.018),-.017),.04,.0055,.55,True),(0,-.128,1.925),(-32,0,q*26)))) for q in(-1,1) for O in[loop(np.array([(q*.004,.012),(q*.15,.05),(q*.165,-.035),(q*.075,-.125)]),20)]]
        s.top=S=None
        if k=="tee":
            m=cotton(top,"ring",top2,scale=3.4); S=shell_([(1.10,.322,.25),(1.17,.316,.246)],m); neck(S,cotton(top2)); b.put(cr,S.hoop(1.135)); O=np.array([(math.sin(i*PI/5)*(.080 if i%2==0 else .036),math.cos(i*PI/5)*(.080 if i%2==0 else .036)) for i in range(10)]); at=S.front(.125,1.63,.010); b.put(felt(PAL[1]),put(cut(loop(O,40),.014,.012),at,(4,0,20))); s.sleeve=m
        elif k=="shirt":
            m=cotton(top,"check",blend(top,top2,.62),scale=3.); S=shell_([(1.06,.322,.25),(1.15,.318,.248)],m); collar(top2); f=lambda z:(z*0-.034,z*0+.034); b.put(cotton(top),panel(S,f,1.08,1.90,.006,puff=.004,C=5)); buttons(S,(1.80,1.62,1.44,1.26),top2); b.put(th,S.hoop(1.095)); g=lambda z:(z*0+.075,z*0+.205); b.put(m,panel(S,g,1.52,1.67,.010,puff=.008)); b.put(cr,running(outline(S,g,1.52,1.67,.026,.014),.05,.0065)); s.sleeve=m
        elif k=="hoodie":
            m=felt(top); S=shell_([(1.12,.330,.26),(1.20,.352,.275),(1.36,.330,.258)],m); b.put(knit(dark_(top,.18),rib=True,scale=2.4),Shape([(1.05,.292,.232),(1.09,.306,.242),(1.17,.312,.248)],6,48).net()); P=spline([(-.07,-.165,1.885),(-.19,-.10,1.94),(-.235,.06,1.99),(-.15,.20,2.02),(0,.245,2.03),(.15,.20,2.02),(.235,.06,1.99),(.19,-.10,1.94),(.07,-.165,1.885)],4); r=np.interp(np.arange(len(P)),[0,8,16,24,32],[.045,.072,.085,.072,.045]); b.put(m,ropes(P[None],r[None],10,3)); f=lambda z:(-.20+.25*np.clip(z-1.33,0,1),.20-.25*np.clip(z-1.33,0,1)); b.put(m,panel(S,f,1.20,1.45,.016,puff=.022)); b.put(cr,running(outline(S,f,1.20,1.45,.042,.018),.062,.008))
            for q in(-1,1): b.put(satin(top2),ropes(np.array([[S.front(q*.075,1.88,.035),S.front(q*.080,1.74,.030),S.front(q*.074,1.60,.026)]]),.013,6),np.repeat(np.repeat([0,0,0,.05,.12,.12,.12],6),1)); b.put(satin(top2),put(pad((.024,.024,.032),U=12,R=8),S.front(q*.074,1.585,.026)),.12)
            O=loop(np.array([(0,-.085),(.055,-.035),(.090,.02),(.082,.066),(.045,.080),(0,.045),(-.045,.080),(-.082,.066),(-.090,.02),(-.055,-.035)]),36); at=S.front(.13,1.64,.010); b.put(felt(PAL[1]),put(cut(O,.014,.014),at,(4,0,20))); b.put(cr,put(edge(O,.03,.036,.022,.0055),at,(4,0,20))); s.sleeve=m
        elif k=="apron":
            m=cotton(top,"dots",light_(top,.75),scale=4.2); S=shell_([(1.06,.325,.252),(1.15,.320,.25)],m); collar(top); am=felt(top2); f=lambda z:(-np.interp(z,[.70,1.0,1.34,1.42,1.76],[.30,.285,.262,.165,.135]),np.interp(z,[.70,1.0,1.34,1.42,1.76],[.30,.285,.262,.165,.135])); A=Shape([(.68,.345,.285),(1.0,.335,.27)]+[(1.15,.322,.252)]+B,20,40); p=panel(A,f,.72,1.76,.016,24,15,.010); W=lambda q:np.clip(1.2-q[0][:,2],0,1)**1.2*.9; b.put(am,p,W(p)); th2=thread(PAL[1]); q=running(outline(A,f,.72,1.76,.032,.026,30),.072,.0095); b.put(th2,q,W(q))
            for z in(-1,1): b.put(satin(PAL[1]),ropes(np.array([[A.front(z*.125,1.735,.03),(z*.150,-.12,1.90),(z*.135,.03,1.965)]]),.020,7,flat=.5)); b.put(satin(PAL[1]),ropes(np.array([[A.front(z*.255,1.30,.02),(z*.322,.0,1.29),(z*.24,.21,1.28)]]),.018,7,flat=.5))
            g=lambda z:(z*0-.150,z*0+.150); p=panel(A,g,1.02,1.24,.030,puff=.018); b.put(cotton(PAL[0],"buti",light_(PAL[0],.75),PAL[1],scale=3.4),p,W(p)); q=running(outline(A,g,1.02,1.24,.056,.016),.052,.0075); b.put(cr,q,W(q)); O=loop(np.array([(0,-.085),(.055,-.035),(.090,.02),(.082,.066),(.045,.080),(0,.045),(-.045,.080),(-.082,.066),(-.090,.02),(-.055,-.035)])*.85,36); at=A.front(0,1.585,.022); b.put(felt(PAL[0]),put(cut(O,.014,.014),at,(4,0,0))); b.put(cr,put(edge(O,.03,.036,.020,.0055),at,(4,0,0))); s.sleeve=m
        elif k in("jacket","coat"):
            co=k=="coat"; m=felt(top); S=shell_([(.76,.40,.33,0,.02),(.95,.372,.30,0,.012),(1.14,.336,.268)] if co else [(1.05,.330,.262),(1.15,.326,.258)],m); f=lambda z:(-np.interp(z,[1.40,1.93],[.006,.135]),np.interp(z,[1.40,1.93],[.006,.135])); um=cotton(top2 if co else "#FFF6EA",None if co else "stripe",light_(PAL[0],.55),scale=5); b.put(um,panel(S,f,1.40,1.935,.006,puff=.0,C=7)); collar(top2 if co else "#FFF6EA")
            if not co: O=loop(np.array([(0,.03),(.032,.02),(.024,-.03),(.050,-.30),(0,-.37),(-.050,-.30),(-.024,-.03),(-.032,.02)]),40); b.put(cotton(top2,"stripe",light_(top2,.5),scale=6),put(cut(O,.018,.012),S.front(0,1.845,.022),(6,0,0)))
            la=dark_(top,.22) if lum(top)>.10 else light_(top,.12)
            for q in(-1,1):
                g=lambda z:(np.interp(z,[1.40,1.72,1.80,1.93],[.004,.082,.105,.13]),np.interp(z,[1.40,1.70,1.74,1.93],[.020,.185,.165,.165])); p=panel(S,(lambda z:g(z)) if q>0 else (lambda z:tuple(-v for v in g(z)[::-1])),1.40,1.92,.020,14,7,.012); b.put(felt(la),p); gg=(lambda z:g(z)) if q>0 else (lambda z:tuple(-v for v in g(z)[::-1])); b.put(th,running(outline(S,gg,1.42,1.91,.036,.014,14),.055,.007))
            zf=np.linspace(.80 if co else 1.09,1.38,16); b.put(th,running(S.front(zf*0+.035,zf,.008),.068,.0085)); buttons(S,(1.33,1.16,.98) if co else (1.33,1.18),PAL[1] if co else top2,.034,-.012)
            g=lambda z:(z*0+.115,z*0+.225); b.put(felt(la),panel(S,g,1.555,1.60,.010,puff=.006)) if not co else None; b.put(cotton(PAL[1],"dots",PAL[0],scale=6),put(cut(np.array([(-.045,0),(.045,0),(.036,.055),(.010,.030),(-.012,.070),(-.034,.036)]),.012,.006),S.front(.168,1.592,.020))) if not co else None
            for q in(-1,1): h=(lambda z:(z*0+.09,z*0+.25)) if q>0 else (lambda z:(z*0-.25,z*0-.09)); z0,z1=(.93,1.10) if co else (1.14,1.25); b.put(felt(la),panel(S,h,z0,z1,.012,puff=.010)); b.put(th,running(outline(S,h,z0,z1,.026,.013),.05,.007))
            b.put(th,S.hoop((.80 if co else 1.09),.010)); s.sleeve=m
        else: # kurta, and the same as a sari with its end over the shoulder
            dr=k=="drape"; m=cotton(top,"buti",light_(top,.78),PAL[1] if not dr else light_(top2,.2),scale=2.7); S=shell_([(.22,.375,.325,0,.05),(.60,.385,.325,0,.045),(.95,.350,.285,0,.02),(1.17,.312,.246)] if dr else [(.66,.475,.385,0,.055),(.82,.430,.345,0,.045),(1.0,.375,.30,0,.022),(1.17,.322,.254)],m,30,kk=8)
            z0=.22 if dr else .66; H=.17 if dr else .15; hm=cotton(top2,"hem",PAL[0] if lum(top2)>.25 else light_(top2,.7),dark_(PAL[0],.35),scale=(1./.55,1./H,1)); t=PI/2+TAU*np.arange(52)/52; zz=np.linspace(z0-.002,z0+H,5)[:,None]; p=net(S.ring(zz,t[None],.007),np.stack(np.meshgrid(np.arange(53)/52*2.2,np.linspace(0,H,5)),-1)); W=lambda q:np.clip(s.HZ-q[0][:,2],0,2)**1.2*1.3; b.put(hm,p,W(p)); q=S.hoop(z0+H+.022,.010,.07,.0085); b.put(cr,q,W(q))
            if not dr:
                f=lambda z:(z*0-.055,z*0+.055); b.put(cotton(top2,"zig",PAL[0] if lum(top2)>.2 else light_(top2,.6),scale=5),panel(S,f,1.50,1.925,.008,puff=.008,C=7)); b.put(cr,running(outline(S,f,1.50,1.925,.026,.012,18,True),.05,.0065)); buttons(S,(1.84,1.73,1.62),PAL[1],.022); neck(S,cotton(top2),.022)
            else:
                neck(S,cotton(top2),.020); n=22; u=np.linspace(0,1,n)[:,None]; v=np.linspace(-1,1,19)[None]; cx=.305-.50*u; cz=1.12+.79*u; wd=(.115+.06*np.sin(PI*u)); dx,dz=.79/.93,.50/.93; X=cx+v*wd*dx; Z_=np.clip(cz+v*wd*dz,1.0,1.93); ple=.014*np.cos(v*PI*5)*(1-abs(v)**6); P=S.front(np.clip(X,-.30,.31),Z_,0)+0; no=unit(P*(1,1.6,0)); P=P+no*(.026+ple+.010*np.sin(PI*u))[...,None]; pm=cotton(top2,"ambi",light_(top2,.7),PAL[0],scale=2.6); b.put(pm,net(P,np.stack(np.broadcast_arrays(v*.24,u*.95),-1),False)); b.put(satin(PAL[0]),ropes(np.stack([P[:,0],P[:,-1]]),.013,6)); b.put(cr,running(P[:,1]*(1,1,1)+(0,-.012,0),.07,.007))
                n=16; u=np.linspace(0,1,n)[:,None]; P=np.stack([-.235-.05*u+v*(.075+.055*u),-.02+.15*np.sin(u*2.2)-.04*u+.018*np.cos(v*PI*4),1.905+.05*np.sin(np.clip(u*5,0,PI))-1.02*u**1.15+v*.01],-1)+np.array([0,.09,0]); w=(np.broadcast_to(u,P.shape[:2])**1.4*.8).reshape(-1); b.put(pm,net(P,np.stack(np.broadcast_arrays(v*.16,u*1.0),-1),False),w); b.put(satin(PAL[0]),ropes(np.stack([P[:,0],P[:,-1]]),.012,6),np.repeat(np.r_[0,0,u[:,0]**1.4*.8,.8,.8][None],2,0).repeat(6)); e=P[-1][::2]; b.put(thread(PAL[0]),ropes(np.stack([e,e-(0,0,.05),e-(0,.01,.10)],1),.012,5),.85)
            s.sleeve=m
        s.top=S
        if "scarf" in E_:
            sm=cotton(top2,"plus",PAL[0] if lum(top2)>.2 else light_(top2,.7),scale=4.5); t=np.linspace(0,TAU,33)
            for z,X,Y,r,ph in((1.945,.165,.150,.062,0),(1.885,.205,.180,.066,1.1)): b.put(sm,ropes(np.stack([np.sin(t)*X,-np.cos(t)*Y-.005,z-.045*np.cos(t)+.012*np.sin(2*t+ph)],-1)[None],r,10,1,flat=.82))
            for x,l,tilt,yy in((.075,.50,.10,.050),(.155,.40,.24,.034)): u=np.linspace(0,1,14)[:,None]; v=np.linspace(-1,1,9)[None]; X=x+tilt*u*.5+v*(.052+.022*u); Z_=1.86-l*u; P=S.front(X,np.broadcast_to(Z_,X.shape),0)+np.stack([0*X,-(yy+.018*np.cos(v*PI*1.5)+.012*np.sin(u*7)),0*X],-1); w=(np.broadcast_to(u,X.shape)**1.3*.35).reshape(-1); b.put(sm,net(P,np.stack(np.broadcast_arrays(v*.07,u*l),-1),False),w); e=P[-1][::1]; b.put(thread(PAL[0]),ropes(np.stack([e,e-(0,.004,.045),e-(0,.0,.09)],1),.0085,5),.36)
        if "lanyard" in E_:
            m=satin(PAL[1])
            for q in(-1,1): b.put(m,ropes(np.array([[(q*.125,-.02,1.955),S.front(q*.115,1.80,.034),S.front(q*.05,1.58,.040),S.front(q*.006,1.45,.034)]]),.0135,7,flat=.45))
            at=S.front(0,1.36,.050); O=boxline(.085,.105,.25,28); b.put(felt("#FFFFFF"),put(cut(O,.018,.008),at),.10); b.put(felt(PAL[0]),put(cut(boxline(.070,.024,.3,20),.012,.004),at+(0,-.014,.055)),.10); b.put(felt("#D79B72"),put(cut(boxline(.030,.032,1,18),.012,.004),at+(-.032,-.014,-.012)),.10); b.put(thread("#6B7390"),dash([at+(.012,-.018,-.002-.028*i) for i in range(3)],[at+(.062-.012*i,-.018,-.002-.028*i) for i in range(3)],.0055),.10); b.put(gold(),put(pad((.018,.014,.018),U=10,R=6),at+(0,0,.115)),.08)
    # ----- arms, legs and shoes -----
    def make_arms(s):
        if s.thing: return s.plain_arms()
        L=s.look; k=L.get("wear","tee"); q_=s.arm_; e=q_[0]; w=e+q_[1]; s.arms={}; top2=L.get("top2","#F7F8FC"); sl=s.sleeve; th=thread(thread_on(L.get("top","#003DFB")))
        for q in(-1,1):
            b=Bag(); R=lambda P:[(r,z) for z,r in P]
            b.put(s.skin,lathe(R([(-.05,.02),(-.03,.055),(0,.069),(.20,.067),(e-.05,.060),(e,.049),(e+.05,.060),(e+.22,.060),(w-.03,.052),(w,.045),(w+.02,.046)]),16)); s.hand(b,w,q)
            if s.shortsleeve: b.put(sl,lathe(R([(-.085,.02),(-.07,.060),(-.02,.092),(.10,.103),(.23,.118),(.245,.112),(.23,.070)]),20)); a=np.linspace(0,TAU,24); b.put(thread("#FFF1DA"),running(np.stack([np.cos(a)*.120,np.sin(a)*.120,a*0+.212],-1),.055,.007))
            else:
                b.put(sl,lathe(R([(-.085,.02),(-.07,.058),(-.02,.088),(.10,.092),(e-.07,.085),(e,.068),(e+.07,.086),(w-.16,.094),(w-.07,.104),(w-.045,.100),(w-.055,.050)]),20)); a=np.linspace(0,TAU,24)
                if k in("shirt","apron","jacket","coat"): c=top2 if k in("shirt","coat") else L.get("top") if k=="apron" else "#FFF6EA"; b.put(cotton(c),lathe(R([(w-.095,.085),(w-.092,.112),(w-.025,.108),(w-.018,.098),(w-.03,.05)]),20)); buttonpart(b,button_(PAL[0]),thread("#FFF1DA"),(-q*.02,-.110,w-.058),.020,(0,-1,0))
                elif k=="hoodie": b.put(knit(dark_(L.get("top"),.18),rib=True,scale=2.4),lathe(R([(w-.10,.080),(w-.09,.098),(w-.02,.084),(w-.005,.072),(w-.02,.04)]),20))
                else: b.put(cotton(top2,"zig",PAL[0] if lum(top2)>.2 else light_(top2,.6),scale=5),lathe(R([(w-.105,.090),(w-.10,.108),(w-.05,.112),(w-.042,.104),(w-.055,.05)]),20))
            s.arms[q]=Limb(b,s.n+"a",s.root,(0,e,w,w+q_[2]))
    def plain_arms(s,r=.062,m=None,cuff=True,k=1.):
        """Arms of one cloth with a stitched cuff, sewn straight on the body."""
        e=s.arm_[0]; w=e+s.arm_[1]; m=m or s.limbskin; s.arms={}; a=np.linspace(0,TAU,24); keep=s.skin,s.seam; dk=s.look.get("top2","#0B7FC2")
        for q in(-1,1):
            b=Bag(); b.put(m,lathe([(x*r/.062,z) for z,x in((-.05,.02),(-.03,.05),(.02,.062),(e-.05,.060),(e,.050),(e+.05,.060),(w-.04,.058),(w,.050),(w+.02,.05))],16)); s.skin=m if s.thing else keep[0]; s.seam=lin(thread_on(dk)) if s.thing else keep[1]; s.hand(b,w-.01,q,.92*k)
            if cuff: b.put(satin(PAL[1]),lathe([(.05,w-.045),(r+.018,w-.05),(r+.026,w-.025),(r+.018,w),(.05,w-.002)],18)); 
            buttonpart(b,button_(PAL[1]),thread(thread_on(PAL[1])),(0,-r*.92,.045),.036,(0,-1,0)); s.arms[q]=Limb(b,s.n+"a",s.root,(0,e,w,w+s.arm_[2]))
        s.skin,s.seam=keep
    def hand(s,b,w,q,k=1.):
        """A stuffed mitten with a thumb and sewn finger lines. Its thumb lies on the inside."""
        b.put(s.skin,put(pad((.090*k,.050*k,.140*k),(.88,.95),U=20,R=12,f=lambda P:P*np.stack([1+.10*np.clip(P[...,2]/.14,-1,1),0*P[...,0]+1,0*P[...,0]+1],-1)),(0,0,w+.125*k))); b.put(s.skin,put(pad((.036*k,.036*k,.080*k),(1,1),U=12,R=8),(-q*.094*k,0,w+.082*k),(0,-q*38,0)))
        th=thread(s.seam); A,B=[],[]
        for y in(-1,1):
            for x in(-.036,0,.036): A.append((x*k,y*.050*k*.98,w+.165*k)); B.append((x*1.05*k,y*.040*k,w+.232*k))
        b.put(th,dash(A,B,.0055)); a=np.linspace(0,TAU,16); b.put(th,running(np.stack([np.cos(a)*.052*k,np.sin(a)*.050*k,a*0+w+.012],-1),.042,.0055))
    def make_legs(s):
        L=s.look; wo=bool(L.get("woman")); a,c=s.leg_; g=a+c; s.legs={}; s.feet={}; R=lambda P:[(r,z) for z,r in P]; sh=L.get("shoe","#7A4B32" if not wo else PAL[0])
        for q in(-1,1):
            b=Bag(); t=np.linspace(0,TAU,24)
            if s.thing or s.soft: j=1.75 if s.soft else 1.; b.put(s.lowm,lathe(R([(-.05,.03*j),(-.02,.066*j),(a-.05,.064*j),(a,.053*j),(a+.05,.064*j),(g-.02,.060*j),(g+.03,.056*j)]),16))
            elif L.get("wear")=="drape": b.put(s.lowm,lathe(R([(g-.30,.05),(g-.26,.068),(g-.05,.066),(g+.03,.05)]),16))
            elif wo: b.put(s.lowm,lathe(R([(-.06,.06),(-.02,.104),(.10,.106),(a-.05,.088),(a,.076),(a+.05,.086),(a+.26,.080)]+[(a+.28+.022*i,.072+.012*(i%2)) for i in range(9)]+[(g-.05,.066)]),18)); b.put(thread(PAL[1]),running(np.stack([np.cos(t)*.082,np.sin(t)*.082,t*0+g-.075],-1),.05,.007))
            else: b.put(s.lowm,lathe(R([(-.06,.06),(-.02,.112),(.10,.116),(a-.06,.106),(a,.092),(a+.06,.106),(g-.13,.110),(g-.05,.114),(g-.04,.105),(g-.06,.06)]),18)); b.put(cotton(L.get("low","#33415F")),lathe(R([(g-.115,.10),(g-.112,.124),(g-.045,.126),(g-.038,.114),(g-.055,.07)]),18)); b.put(cotton("#FFF1DA","ring",PAL[0],scale=9),lathe(R([(g-.08,.058),(g+.04,.058)]),14))
            s.legs[q]=Limb(b,s.n+"l",s.root,(0,a,g,g+.10)); f=Bag(); m=felt(sh); f.put(m,put(pad((.098,.178,.092),(.85,.9),U=24,R=12,f=lambda P:P*np.stack([1+.16*np.clip(-P[...,1]/.18,-1,1),0*P[...,0]+1,1-.12*np.clip(-P[...,1]/.18,0,1)],-1)),(0,-.065,.098))); f.put(m,put(lathe([(.070,.0),(.080,.03),(.078,.075),(.066,.080),(.05,.04)],18),(0,.02,.115))); f.put(felt(dark_(sh,.5)),put(pad((.108,.190,.026),(.5,.9),U=24,R=6,f=lambda P:P*np.stack([1+.14*np.clip(-P[...,1]/.19,-1,1),0*P[...,0]+1,0*P[...,0]+1],-1)),(0,-.065,.026)))
            u=np.linspace(-.25,PI+.25,22); f.put(thread(thread_on(sh)),running(np.stack([np.cos(u)*.104,-.07-np.sin(u)*.170,u*0+.075],-1),.045,.007))
            if wo or s.thing: s.strap(f,q)
            else: f.put(thread("#FFF1DA"),dash([(-.036,-.135+.04*i,.186+.004*i) for i in range(3)],[(.036,-.118+.04*i,.188+.004*i) for i in range(3)],.0085))
            s.feet[q]=[o for o,_,_ in f.make(s.n+"s",s.root)]
    def strap(s,f,q): t=np.linspace(-1.25,1.25,11); f.put(satin(PAL[1]),ropes(np.stack([np.sin(t)*.092,0*t-.075,.105+np.cos(t)*.092],-1)[None],.016,6,flat=.6)); buttonpart(f,button_("#FFF1DA"),thread(PAL[0]),(q*.075,-.090,.172),.020,(q*.7,-.4,.6))
    # ----- the face of this moment, sewn from thread, felt and buttons -----
    def face(s,b,M,op,blink,gaze,tear=0.):
        sk,f,L=s.sk,s.f,s.look; k=f["k"]; bi,bo,ba,cu,mw,_,wa,lu,sl,ll,es,bs,bl=M; wo=bool(L.get("woman")); mz=f["mz"]; op=max(0,op); U=72; ph=TAU*np.arange(U)/U; cs,sn=np.cos(ph),np.sin(ph)
        w=mw*k*(1+(.22 if cu>0 else .30)*min(op,1)*(1 if mw>.09 else .25)); tot=.235*k*op; ku=.42-.32*min(1,max(0,cu/.07)); gu,gl=tot*ku,tot*(1-ku); u=cs; x=w*u; base=mz+k*(cu*(u*u-.5)+wa*np.sin(3*PI*u)); sh=abs(sn)**.72; zo=base+np.where(sn>0,gu,-gl)*sh; jaw=gl*.62; s.jaw=jaw
        a=np.linspace(-PI,PI,361)[:-1]; R=sk.rim(a); px,pz=R*np.cos(a),R*np.sin(a)-mz; an=np.arctan2(pz,px); i=np.argsort(an); rr=np.interp(ph,np.r_[an[i]-TAU,an[i],an[i]+TAU],np.tile(np.hypot(px,pz)[i],3)); ox,oz=rr*cs,mz+rr*sn; dj=lambda z:jaw*s.chin(z)
        K=15; g=np.sin(PI/2*np.arange(K+1)/K)[:,None]; xr,zr=x+(ox-x)*g,base+(oz-base)*g; zf=zo+(oz-dj(oz)-zo)*g; y=sk.y(xr,zr); y[0]+=.012; P=np.stack([x+(ox-x)*g,y,zf],-1); J=7; c=np.cos(PI/2*np.arange(1,J+1)/J)[:,None]; c[-1]=.004; q=np.stack([ox*c,sk.d*np.sqrt(1-np.minimum(1,c)**2)*np.ones_like(ox),oz*c-dj(oz*c)],-1); P=np.concatenate([P,q]); T=np.concatenate([np.stack([xr,zr],-1),np.stack([ox*c+3,oz*c],-1)]); T=np.concatenate([T,T[:,:1]],1); b.put(s.facem(),net(P[::-1],T[::-1]))
        lipz=np.stack([x,sk.y(x,base)-.004,zo],-1) # the slit itself
        if op>.03:
            m=np.array([0,0,(gu-gl)*.5+mz-k*cu*.5]); D=min(.20,.05+.35*tot); t=np.linspace(0,1,6)[1:,None]; V_=lipz[None]*(1-t[...,None]*.94)+m*(t[...,None]*.94); V_[...,1]=lipz[None,:,1]*(1-t*.5)+(lipz[:,1].min()*t*.5)+D*np.sin(PI/2*t); b.put(plain("inside","#4A0F1C",.95),net(np.concatenate([lipz[None]+(0,.004,0),V_]),np.zeros((6,U+1,2))))
            tw=w*.56; th_=min(.5*tot,.10*k); zt=mz-k*cu*.5-gl*1.0+th_*.30; ty=float(sk.y(0,max(mz-gl*1.05,-sk.rz*.93)))+.105*k; ts=min(1,op*2.2); b.put(felt("#F0707E"),put(pad((tw*.92,.085*k,(gl*.42+.012)*ts),(1,1),U=22,R=10),(0,ty,mz-k*cu*.5-gl*.86),(-10,0,0))); b.put(thread("#B83B50"),dash([(0,ty-.080*k,mz-k*cu*.5-gl*.58)],[(0,ty-.086*k,mz-k*cu*.5-gl*.80)],.006*k*ts))
        lm=thread(L.get("lip") or ("#A3243B" if wo else blend(s.sc,"#4A0E10",.72))); r=(.0125 if wo else .0115)*k*(1+.15*min(1,op)); n=U//2; q=lipz+sk.nor(x,base)*.010*k; up,lo=q[:n+1],np.concatenate([q[n:],q[:1]]); nn=9 if mw>.085 else 6
        ln_=.86
        if s.wool: lm=yarn(L.get("lip") or ("#B3273F" if wo else blend(s.sc,"#4A0E10",.72))); r*=1.42; nn-=2; ln_=.98
        for l in((up,lo) if op>.03 else (up,)): b.put(lm,running(l,np.linalg.norm(np.diff(l,axis=0),axis=1).sum()/nn,r,ln_))
        if cu>.03: e=np.array([[x[0],0,zo[0]],[x[n],0,zo[n]]]); d=np.array([[.012,0,-.030],[-.012,0,-.030]])*k*min(1,cu/.05); A_=sk.at(e[:,0]-d[:,0]*.8,e[:,2]-d[:,2]*.8,.010); B_=sk.at(e[:,0]+d[:,0],e[:,2]+d[:,2],.010); b.put(lm,dash(A_,B_,r*.9))
        for z in(-1,1): s.eye(b,z,lu,sl,ll,es,bs,blink,gaze)
        brm=thread(L.get("brow","#17120F")); hb=(.034 if wo else .050)*k; n=10; t=np.linspace(0,1,n)
        for z in(-1,1):
            xb=f["ex"]+(-.108+.225*t)*k; zb=f["ez"]-.045*k+(bi+(bo-bi)*t+ba*np.sin(PI*t)*1.1)*k*(1.02 if not s.soft else .90); tp=.55+.45*np.sin(PI*np.clip(t*.86+.10,0,1)); sx=.016*k
            if s.wool: b.put(yarn(L.get("brow","#17120F")),ropes(sk.at(z*xb,zb,.022*k)[None],((.024 if wo else .034)*k*(.40+.60*tp))[None],8)); continue
            A_=sk.at(z*(xb-sx),zb-hb*tp*.55,.012*k); B_=sk.at(z*(xb+sx),zb+hb*tp*.55,.012*k); b.put(brm,dash(A_,B_,.0175*k*(.92 if wo else 1.)))
        if tear>.03: # a bead on a blue thread
            x0,z0=f["ex"]+.045*k,f["ez"]-.120*k; p0=sk.at(x0,z0,.012); p1=sk.at(x0+.012*k,z0-(.03+.095*tear)*k,.026*k); b.put(thread("#4FB4EA"),ropes(np.array([[p0,(p0+p1)/2,p1]]),.0055*k,5)); b.put(plain("tear","#5CC2F5",.12,1.),put(pad((.026*k*tear,.022*k*tear,.036*k*tear),U=14,R=9,f=lambda P:P*np.stack([1-.45*np.clip(P[...,2]/.036/k/tear,-1,1)]*2+[1+0*P[...,0]],-1)),p1-(0,0,.030*k*tear)))
    def facem(s):
        L=s.look; key=("skinf",s.sc,s.f["k"],s.f["mz"],L.get("blush","#D9604A"),s.f["ex"],s.wool)
        if key in _c: return _c[key]
        g=Mx("skinf"); uv=g.node("ShaderNodeUVMap",uv_map="u"); f=s.f; w=g.tex(tile("knitt",p_knit),uv,2.3) if s.wool else g.tex(tile("weave",p_weave),uv,4.6); c=g.mix(1.,lin(s.sc),g.mix(w[2],*(((.70,.64,.66),(1.08,1.08,1.06)) if s.wool else ((.83,.81,.82),(1.05,1.05,1.045)))),"MULTIPLY"); c=c if s.wool else g.mix(g.math("MULTIPLY",w[0],.14),c,(.55,.42,.40),"MULTIPLY"); st=g.node("ShaderNodeSeparateColor",0,{0:g.node("ShaderNodeObjectInfo",1)}); bl=lin(L.get("blush","#D9604A"))*(1.,.72,.78)+.02
        for z in(-1,1): d=g.node("ShaderNodeVectorMath",1,{0:uv,1:(z*(f["ex"]+.115*f["k"]),f["mz"]+.085*f["k"],0)},operation="DISTANCE"); q=g.node("ShaderNodeMapRange",0,{0:d,1:.155*f["k"],2:.02*f["k"],3:0.,4:.62},interpolation_type="SMOOTHSTEP"); c=g.mix(g.math("MULTIPLY",q,st),c,bl)
        _c[key]=g.out(Base_Color=fuzz(g,c,.20),Roughness=.92,Specular_IOR_Level=.25,Normal=g.node("ShaderNodeBump",0,{"Strength":.7,"Distance":.014,"Height":w[2]} if s.wool else {"Strength":.42,"Distance":.005,"Height":w[2]})); return _c[key]
    def eye(s,b,z,lu,sl,ll,es,bs,blink,gaze):
        """A button on a round of felt; two felt lids fold over it."""
        sk,f,L=s.sk,s.f,s.look; k=f["k"]; er=f["er"]*k*es; p=sk.at(z*f["ex"],f["ez"]); n=unit(sk.nor(z*f["ex"],f["ez"])+np.array([0,-1.1,0])); X=unit(np.cross((0,0,1.),n)); Z_=np.cross(n,X); F=lambda P:p+P[...,:1]*X-P[...,1:2]*n+P[...,2:3]*Z_; pl=lambda q:(F(q[0]),)+tuple(q[1:]) if q is not None else None; t=np.linspace(0,TAU,33)[:-1]; O=np.stack([-np.sin(t)*er,np.cos(t)*er*1.04],-1)
        if s.wool:
            wh=np.clip((es-1)/.24,0,1); r=er*(1-.24*wh); g=np.array(gaze)*er*.55; t=np.linspace(0,TAU,29); y0=-.004-.010*wh; ring_=er*(1.10+.10*wh); b.put(felt("#FFF8EA",.1),pl(put(cut(O*(1.04+.08*wh),.016,.008),(0,-.002,0)))); b.put(yarn(light_(s.sc,.55)),pl(ropes(np.stack([np.cos(t)*ring_,0*t+y0-.008,np.sin(t)*ring_*1.04],-1)[None],.0125*k,6)))
            b.put(button_(L.get("eye","#120D10")),pl(put(pad((r*.98,r*.60,r*1.02),U=24,R=14),(g[0],-.004,g[1])))); [b.put(plain("glint","#FFFFFF",.3,0,0,.9),pl(put(pad((r*q,.006,r*q*1.1),U=12,R=6),(g[0]+x*r,-.004-r*.60*math.sqrt(1-x*x-v*v)-.003,g[1]+v*r)))) for x,v,q in((.32,.40,.23),(-.36,-.34,.10))]
        else:
            b.put(felt("#FFF8EA",.1),pl(put(cut(O,.016,.012),(0,-.004,0)))); b.put(thread(blend("#FFF8EA","#8C6A50",.45)),pl(dash(flatline(O*.83,-.021),flatline(O*.985,-.013),.0042*k)[:] if False else dash(flatline(O[::2]*.86,-.022),flatline(O[::2]*1.0,-.012),.0045*k)))
            bc=L.get("eye","#1B1418"); r=er*.665*bs; gx,gz=gaze; lim=er-r-.004; g=np.array([gx,gz])*er; h=np.linalg.norm(g); g=g*min(1,lim/h) if h>0 else g; at=F(np.array([g[0],-.022,g[1]])); buttonpart(b,button_(bc),thread(PAL[1] if lum(PAL[1])>.3 else "#FFE9C4"),at,r,n,4,z*.14); b.put(plain("glint","#FFFFFF",.3,0,0,.9),pl(put(pad((r*.19,.006,r*.23),U=12,R=6),(g[0]+r*.42,-.022-r*.31,g[1]+r*.46))))
        R=er*1.10; u=np.linspace(-1,1,17); arc=np.sqrt(np.maximum(0,1-u*u)); m=s.skin; H=.034+r*.34 if not s.wool else er*.66+.012; dome=lambda x,z_:H*np.sqrt(np.maximum(0,1-(x*x+z_*z_)/(R*R*1.001)))+.010
        def lid(c,slant,up,edge_):
            zl=np.clip(arc*(1-2*c)*(1 if up else -1)+slant*u*z*arc,-arc,arc)*R; j=np.linspace(0,1,6)[:,None]; zt=arc*R*(1 if up else -1); zz=zt+(zl-zt)*j; xx=np.broadcast_to(u*R,zz.shape); P=np.stack([xx,-dome(xx,zz),zz],-1); q=net(F(P),np.stack([xx,zz],-1),False); b.put(m,q); E=np.stack([u*R,-dome(u*R,zl)-.002,zl],-1)[1:-1]; rr=edge_*min(1,c/.07); b.put(thread("#1B1418" if up else s.seam),ropes(F(E)[None],np.minimum(rr,rr*(.35+2.2*arc[1:-1]))[None],6)); return E,rr
        c=lu+(1.-lu)*blink; E,rr=lid(min(.985,c),sl*(1-blink)*.9,True,.0125*k) if c>.015 else (None,0); 
        if ll>.015: lid(ll*(1-blink*.7),-sl*.2,False,.0085*k)
        if L.get("woman"):
            if E is None: a=np.linspace(.25,PI-.25,15); E=np.stack([-np.cos(a)*R*.97,0*a-.016,np.sin(a)*R*1.0],-1); b.put(thread("#1B1418"),ropes(F(E)[None],.0115*k,6))
            i=(-2,-4,-6) if z>0 else (1,3,5); A=np.array([E[j] for j in i]); d=np.array([(z*.050,-.012,.020),(z*.040,-.012,.038),(z*.024,-.012,.046)])*k; b.put(thread("#1B1418"),dash(F(A),F(A+d),.0085*k))
    # ----- one moment -----
    def spine(s,P,sl,ln,w=None,sway=(0,0),sink=0.):
        """Bends the body from the hips up; loose cloth sways."""
        L=s.NZ-s.HZ; P=np.asarray(P,float); k=np.clip((P[...,2]-s.HZ)/L,0,1.3); a,b=sl*k,ln*k; r=lambda A:(L*k*np.sinc(A*k/PI),(1-np.cos(A*k))*(L/A if abs(A)>1e-4 else 0)); cz,cy=r(sl); _,cx=r(ln); up=P[...,2]>s.HZ; x,y=P[...,0],P[...,1]
        Q=np.stack([x*np.cos(b)+cx,y*np.cos(a)-cy,np.where(up,s.HZ+cz+np.maximum(0,P[...,2]-s.HZ-1.3*L),P[...,2])+y*np.sin(a)-x*np.sin(b)],-1); Q[...,2]-=sink*np.clip((P[...,2]-.2)/(s.HZ-.2),0,1)
        if w is not None: Q[...,0]+=sway[0]*w; Q[...,1]+=sway[1]*w
        return Q
    def live(s,o,t,shot):
        now,was,dt,i=beat(o,t); sd=o["seed"]; say=loud(o,t,.75); talk=min(1,loud(o,t,3.4)*3.2); q=s.look; two=o["n"]>1; K=o["keys"]
        M=flow(o,t,lambda k:MOOD[k["face"]],FACE); lids=flow(o,t,lambda k:MOOD[k["face"]][7:10],LID); M[7:10]=lids; rest=flow(o,t,lambda k:[MOOD[k["face"]][5],1. if k["face"]=="sad" else 0.,1. if k.get("prop") and not k.get("call") else 0.,1. if k.get("call") else 0.],FACE)
        A=flow(o,t,lambda k:(*STAND[k["face"]][3],*STAND[k["face"]][4],STAND[k["face"]][5]),BODY); hd=lambda k:STAND[k["face"]][2]; H=flow(o,t,hd,HEAD); Hl=flow(o,t,hd,LOOSE); sl,ln,sink,stretch,fx,toe,kn,hup=A
        idle=(1.6*math.sin(t*.93+sd),2.1*math.sin(t*1.21+sd*1.7),1.8*math.sin(t*.67+sd*.6)); late=(1.6*math.sin(t*.93+sd-.7),2.1*math.sin(t*1.21+sd*1.7-.8),0); beats=math.sin(t*4.3+sd)*talk; say2=loud(o,t,1.6)
        look=o.get("face",0); H=H+np.array(idle)+(-8.5*say2+rest[2]*2,2.4*beats-rest[2]*3,look-rest[2]*4+beats*1.5); Hl=Hl+np.array(late)+(-8.5*loud(o,t-.12,2.2),2.4*math.sin(t*4.3+sd-.8)*talk,0)
        ln+=.022*math.sin(t*1.05+sd)-.05*rest[2]+.02*beats; sl+=.012*math.sin(t*1.9+sd)
        hop=0.; sq=0.
        for k in K[1:]:
            d=t-k["t"]
            if d>0 and k["face"] in("happy","shocked"): h=.20 if k["face"]=="happy" else .15; u=(d-.07)/.33; hop+=h*4*u*(1-u) if 0<u<1 else 0; sq+=-.10*math.sin(PI*min(1,d/.10))*(d<.10)-(.13*math.exp(-7*(d-.40))*math.sin(17*(d-.40)) if d>.40 else 0)
        breath=math.sin(t*2.1+sd)*.006; sq+=stretch+breath; c=s.root; c.scale=(s.size*(1-sq*.45),s.size*(1-sq*.45),s.size*(1+sq)); x,y,z=o["at"]; x+=aside(o,t,shot); c.location=(x,y+s.lift[1],z+s.lift[2]+hop*s.size); c.rotation_euler=(0,0,math.radians(o["turn"]))
        # body: loose cloth follows the lean a moment later
        lnl=flow(o,t,lambda k:STAND[k["face"]][3][1]*1.,LOOSE)+.022*math.sin(t*1.05+sd-.9)+.02*math.sin(t*4.3+sd-1.)*talk; sway=((ln-lnl)*-1.3+.03*math.sin(t*1.05+sd-1.2),-.05*hop+.12*kick(o,t,("happy","shocked"),1.8,.2,.08)-.02*math.sin(t*.9+sd)); S=lambda P,w=None:s.spine(P,sl,ln,w,sway,sink)
        for ob,P,w in s.parts: move(ob,S(P,w)-(np.array([0,0,1.])*0 if hop==0 else np.outer(w,(0,0,-.35*hop))))
        # head on its soft neck
        n=S(np.array([0,0,s.NZ])); hx,hy,hz=(math.radians(v*m) for v,m in zip((H[0]+math.degrees(sl)*.55,H[1]+math.degrees(ln)*.6,H[2]),s.nod)); R=Matrix.Rotation(hz,3,'Z')@Matrix.Rotation(hy,3,'Y')@Matrix.Rotation(hx,3,'X'); s.head.rotation_euler=(hx,hy,hz); s.head.location=V(n)+R@V((0,0,s.HC-s.NZ))
        gl=np.array((Matrix.Rotation(math.radians(Hl[1]+math.degrees(lnl)*.6),3,'Y')@Matrix.Rotation(math.radians(Hl[0]+math.degrees(sl)*.55),3,'X')).transposed()@V((0,0,-1)))+(0,0,1.); up=hup*.55+1.35*kick(o,t,("shocked",),2.1,.26,.02)+.30*kick(o,t,("happy","angry"),2.3,.25,.05)
        for ob,P,w in s.hairs:
            e=w/(w+.10); Q=P+gl*w[:,None]*.85
            if abs(up)>.004: rad=P*(1,1,.35); rad=rad/(np.linalg.norm(rad,axis=1,keepdims=True)+1e-6); Q=Q+(rad*.105+np.array([0,0,.135]))*(e*up*np.minimum(1.,.55+w*1.2))[:,None]
            move(ob,Q)
        M4=np.array(R); hl=np.array(s.head.location); s.onhead=lambda p:hl+M4@np.asarray(p,float)
        # face
        bl=max([0]+[.5+.5*math.cos(PI*min(1,abs(t-v)/.10)) for v in o["blinks"]]); bl=0 if now["face"]=="shocked" and dt<.7 else bl; op=rest[0]*(1-.72*talk)+say*1.02; gaze=(.10*math.sin(t*.8+sd)+look*.018+rest[2]*.30*(1-talk*.6),-.05+.06*math.sin(t*.55+sd)-rest[2]*.24*(1-talk*.6)-.0*op); b=Bag(); s.face(b,M,op,bl,gaze,max(0,rest[1])); 
        for ob,_,_ in b.make(s.n+"f",s.head): ob.color=(max(0,M[12]),0,0,1)
        for ob,P,w in s.beards: Q=P+gl*w[:,None]*.8; Q[:,2]-=s.jaw*s.chin(P[:,2])*np.clip(1-w*.5,0,1); move(ob,Q)
        s.limbs(o,t,S,talk,beats,hop,(fx,toe,kn,sink),rest)
        s.hold(o,t,now,was,dt,i,shot)
    def limbs(s,o,t,S,talk,beats,hop,leg,rest):
        sd=o["seed"]; a1,a2,a3=s.arm_; two=o["n"]==2; s.wrist={}
        def name(k,q):
            p=k.get("prop"); 
            if q>0: return "call" if k.get("call") else ("two" if p in HOLD else "show") if p else STAND[k["face"]][1]
            return "two" if p in HOLD and not k.get("call") else STAND[k["face"]][0]
        for q in(-1,1):
            ARMS=s.armset
            val=lambda k:np.r_[ARMS[name(k,q)][0],ARMS[name(k,q)][1],ARMS[name(k,q)][2]]; v=flow(o,t,val,ARM); hv=flow(o,t,lambda k:ARMS[name(k,q)][3],HAND); busy=rest[2] if q>0 else flow(o,t,lambda k:1. if k.get("prop") in HOLD and not k.get("call") else 0.,ARM); busy=max(busy,rest[3] if q>0 else 0)
            g=talk*(1-min(1,max(0,busy)))*(.9 if q<0 else .55)
            if g>.004: m=.5+.5*math.sin(t*2.6+sd+(0 if q<0 else 1.6)); tg=np.r_[ARMS["talk1"][0],ARMS["talk1"][1],ARMS["talk1"][2]]*(1-m)+np.r_[ARMS["talk2"][0],ARMS["talk2"][1],ARMS["talk2"][2]]*m; v=v*(1-g)+tg*g; m2=.5+.5*math.sin(t*2.6+sd+(0 if q<0 else 1.6)-.75); hv=hv*(1-g)+(np.array(ARMS["talk1"][3])*(1-m2)+np.array(ARMS["talk2"][3])*m2)*g
            inner=two and (q>0)==(o["i"]==0); rel=v[:3]*(q*(.62 if inner and v[0]>.2 else .78 if two and v[0]>.3 else 1),1,1)+(.012*math.sin(t*1.05+sd+q),.012*math.sin(t*.8+sd),.006*math.sin(t*1.7+sd))-np.array([0,0,1.])*hop*.45; el=v[3:6]*(q,1,1); hv=hv*(q,1,1)+(.05*math.sin(t*1.05+sd+q-.9),.04*math.sin(t*.9+sd),0)-np.array([0,0,1.])*hop*1.2
            sh=S(np.array([q*s.SX,.0,s.SZ])) if not s.wide else s.onhead(np.array(s.sh)*(q,1,1)); kl=(a1+a2)/(.76 if not s.wool else .78); e,wr=ik(sh,sh+rel*(kl,1,kl),a1,a2,unit(el)); f=unit(unit(wr-e)*.35+unit(hv)); s.arms[q].bend([sh,e,wr,wr+f*a3],q*v[6]); s.wrist[q]=(wr,f)
        fx,toe,kn,sink=leg; g=sum(s.leg_)
        for q in(-1,1):
            hp=np.array([q*s.hip,0,(s.hipz if s.wide else s.HZ)-sink+.0]); sw=.10*kick(o,t,("happy","shocked"),1.7,.22,.05)*q+.5*hop*q*.35; ft=np.array([q*fx+sw,-.015-.12*hop,.145-.10*hop]); k_,an=ik(hp,ft,*s.leg_,unit(np.array([q*kn*.9,-1.,.0]))); s.legs[q].bend([hp,k_,an,an+unit(an-k_)*.1],0.,(0,1.,.1))
            for ob in s.feet[q]: ob.location=(an[0],an[1],an[2]-.145); ob.rotation_euler=(math.radians(14*min(1,hop*7)),0,math.radians(q*toe))
    def hold(s,o,t,now,was,dt,i,shot):
        """What the hand shows: turned to the camera and beside the face, never in front of it."""
        p=now.get("prop"); call=now.get("call")
        if not p and not call: return
        first=i==0; same=not first and was.get("prop")==p and bool(was.get("call"))==bool(call); pop=1. if first or same else max(.04,BODY(dt*1.5)); wr,f=s.wrist[1]; k=s.pk; sw=3*math.sin(t*1.05+o["seed"]-.6); since=t-max([0]+[a["t"] for a,b in zip(o["keys"][1:],o["keys"]) if a["t"]<=t+1e-6 and a.get("prop")!=b.get("prop")]); tt=since+(.8 if since>=t-1e-6 else 0)
        if call: at=wr+f*.20+np.array([.015,-.03,.10]); rot=(4,14,(66 if not s.soft else 42)-o["turn"]); z=1.; p="phone"
        elif p in HOLD: l,_=s.wrist[-1]; at=(wr+l)/2+np.array([.0,-.15 if not s.soft else -.27,.20*k]); rot=(-7,sw*.6,-6-o["turn"]); z=1.06
        else: at=wr+f*.17+np.array([.05,-.11,.21*k]); rot=(-6,6+sw,-5-o["turn"]); z=1.2
        e=bpy.data.objects.new(s.n+"p",None); bpy.context.collection.objects.link(e); e.parent=s.root; e.location=at; e.rotation_euler=[math.radians(v) for v in rot]; e.scale=(z*k*pop,)*3; held(p,shot["accent"],tt).make(s.n+"p",e)
    pk=1.; soft=False; wool=False; wide=False; nod=(1,1,1)
    def chin(s,z):
        """How far the cloth at this height goes down with the jaw."""
        w=np.clip((s.f["mz"]+.03-z)/.20,0,1); return w*np.clip((z-s.f["mz"]+.86)/.55,0,1) if s.soft else w
    @property
    def armset(s): return TOYS if s.thing else SOFT if s.soft else WIDE if s.wide else STOUT if s.wool else ARMS
def make(name,look,at=(0,0,0),turn=0,scale=1): return Doll(name,look,at,turn,scale*((.80 if look.get("body") else (1,.86,.93)[KIND]) if BUILT and MANY==2 else 1))
def act(o,t,st,shot): o["c"].live(o,t,shot)
# ---------- things in the hand, cut from felt ----------
def rupee(c,k,r=.012,y=-.03): c=np.array([c[0],y,c[1]]); L=[[(-.42,.5),(.0,.5),(.42,.5)],[(-.42,.24),(.0,.24),(.42,.24)],[(-.40,.5),(-.02,.48),(.17,.36),(.17,.18),(-.02,.05),(-.40,.02)],[(-.40,.02),(-.08,-.25),(.24,-.55)]]; return [ropes((c+np.array([(x*k,0,z*k) for x,z in l]))[None],r,5) for l in L]
def heart(k,n=36): return loop(np.array([(0,-.085),(.055,-.035),(.090,.02),(.082,.066),(.045,.080),(0,.045),(-.045,.080),(-.082,.066),(-.090,.02),(-.055,-.035)])*k/.09,n)
def held(kind,A,t):
    """One thing, its front to -y, in a bag. t runs since it came into the hand: lines and bars are sewn on one after the other."""
    b=Bag(); grow=lambda i:max(.02,back((t-.20-.10*i)/.34)); WH,DK,RD,GN=felt("#FFFCF2",.1),felt("#2A2338"),felt("#E2362F"),felt("#1FA463"); AC=felt(A); H1=PAL[1]; cr="#FFF1DA"; lin_=np.linspace; big=np.array([1.,1.])
    def C(O,m,y=0.,th=.02,puff=.012,at=(0,0),rot=0,edge_=None,step=.06,deep=.026,r=.0065,K=4): O=np.asarray(O,float); R=(0,rot,0); P=(at[0],y,at[1]); b.put(m,put(cut(O,th,puff,K=K),P,R)); b.put(thread(edge_),put(edge(O,th+puff*.7,step,deep,r),P,R)) if edge_ is not None else None
    def run(O,y,col,step=.05,r=.0062,at=(0,0),closed=True,fill=.58): b.put(thread(col),put(running(flatline(np.asarray(O,float),y),step,r,fill,closed),(at[0],0,at[1])))
    def bar(x0,x1,z,y,m,h=.018,k=1.): x1=x0+(x1-x0)*k; b.put(m,ropes(np.array([[(x0,y,z),(x1,y,z)]]),h,8,3,flat=.5)) if x1-x0>.004 else None
    def phone_(z=1.): C(boxline(.158,.285,.36,40),DK,0,.050,.010); run(boxline(.143,.270,.36,40),-.034,H1,.05,.0058); C(boxline(.122,.222,.26,36),WH,-.034,.010,.003,(0,.012)); buttonpart(b,button_(H1),thread(DK and "#2A2338"),(0,-.036,-.243),.017,(0,-1,0),2)
    def lock_(at,k,y): x,z=at; O=boxline(.115*k,.095*k,.45,30); b.put(satin("#C9CEDC"),ropes(np.array([[(x+u*k,y,z+v*k) for u,v in spline([(-.07,.06),(-.072,.14),(-.045,.20),(0,.222),(.045,.20),(.072,.14),(.07,.06)],4)]]),.022*k,8)); C(O,RD,y,.05*k,.035*k,at,0,cr,.05*k,.022*k,.006*k); b.put(button_("#3A1410"),put(pad((.020*k,.012*k,.020*k),U=12,R=8),(x,y-.064*k,z+.012*k))); b.put(thread("#3A1410"),dash([(x,y-.062*k,z)],[(x,y-.060*k,z-.040*k)],.010*k))
    if kind in("phone","ring","chat","lockphone"):
        phone_()
        if kind=="ring":
            g=.5+.5*math.sin(t*9); C(boxline(.082,.082,1.,30),GN,-.046,.012,.010,(0,.02),0,cr,.045,.018,.005); q=spline([(-.040,.050),(-.052,.018),(-.026,-.022),(.012,-.052),(.046,-.040)],4); b.put(WH,ropes(np.stack([q[:,0],0*q[:,0]-.066,q[:,1]+.02],-1)[None],.0125,7)); [b.put(WH,put(pad((.020,.010,.024),U=10,R=8),(x,-.066,z+.02),(0,a,0))) for x,z,a in((-.036,.050,40),(.042,-.034,-130))]
            for i in range(2):
                w=.45+.55*(.5+.5*math.sin(t*9-1.5*i)); [b.put(thread(H1),ropes(np.array([[(q*(.205+.062*i+.012*g)*math.cos(a),-.01,.02+(.205+.062*i+.012*g)*1.45*math.sin(a)) for a in lin_(-.52,.52,8)]]),.0135*w,6)) for q in(-1,1)]
        elif kind=="lockphone":
            C(boxline(.108,.028,.4,20),GN,-.044,.010,.004,(0,.185)); [bar(-.085,.085-.05*(i%2),.115-.052*i,-.046,felt("#D5DBEA"),.013) for i in range(5)]; lock_((0,-.02),1.05*max(.03,back((t-.25)/.34)),-.075)
        else:
            C(boxline(.108,.030,.4,20),GN if kind=="chat" else AC,-.044,.010,.004,(0,.188)); 
            for i in range(4):
                k=grow(i); r_=i%2; w=.066 if i!=2 else .052; O=boxline(w*min(1.06,k),.024*min(1.1,k),.55,20); C(O,AC if r_ else felt("#D5DBEA"),-.044,.010,.006,((.036 if r_ else -.036),.118-.062*i)); b.put(AC if r_ else felt("#D5DBEA"),put(cut(np.array([(0,.012),(.018,-.018),(-.016,.0)])*k*(1 if r_ else -1,1),.008,.002,K=2),((.036+w*.75 if r_ else -.036-w*.75),-.046,.118-.062*i-.018)))
    elif kind=="laptop":
        C(boxline(.335,.235,.22,40),DK,.03,.040,.008,(0,.085)); run(boxline(.318,.218,.22,40),.004,H1,.055,.0062,(0,.085)); C(boxline(.285,.178,.18,36),WH,.004,.010,.003,(0,.092)); b.put(felt("#B9C0D4"),put(cut(boxline(.36,.16,.25,40),.036,.006),(0,-.13,-.165),(78,0,0))); [b.put(thread("#5B6280"),dash([(x-.018,-.10-.045*j,-.140+.0095*j*-1) for x in lin_(-.27,.27,9)],[(x+.018,-.10-.045*j,-.140-.0095*j) for x in lin_(-.27,.27,9)],.0085)) for j in range(3)]
        C(boxline(.255,.026,.4,24),AC,-.006,.010,.004,(0,.225)); [C(boxline(.036,max(.012,(.045+.024*i)*grow(i)),.3,16),(AC if i==3 else felt("#AEB9D8")),-.006,.010,.006,(-.165+.11*i,-.045+(.045+.024*i)*grow(i))) for i in range(4)]
    elif kind in("paper","form","report"):
        O=np.array([(-.215,-.285),(.215,-.285),(.215,.205),(.135,.285),(-.215,.285)]); O=loop(np.concatenate([lin_(O[i],O[(i+1)%5],9)[:-1] for i in range(5)]),44); C(O,WH,0,.018,.004,mid if False else (0,0),0,"#B9A98F",.062,.022,.0055); b.put(felt("#E4DCCB"),put(cut(np.array([(-.040,-.040),(.040,-.040),(-.040,.040)]),.010,.002,K=2),(.175,-.016,.245))); C(boxline(.135,.028,.35,22),GN if kind=="report" else AC,-.014,.010,.004,(-.05,.215))
        for i in range(4):
            z=.120-.085*i; k=grow(i)
            if kind=="form": C(boxline(.024,.024,.3,14),felt("#D5DBEA"),-.013,.008,.002,(-.150,z)); b.put(thread("#1FA463"),ropes(np.array([[(-.166,-.024,z+.004),(-.152,-.026,z-.012),(-.152+.032*k,-.026,z-.012+.036*k)]]),.0075,5)) if k>.1 and i<3 else None; bar(-.10,.15-.05*(i%2),z,-.016,felt("#9FB0D2"),.012,k)
            elif kind=="report" and i>0: 
                if i==1: P=np.array([(-.155,-.13),(-.08,-.07),(-.01,-.10),(.07,.01),(.155,.075)]); m_=max(2,int(1+4*min(1,k)+.999)); f,_=walk(P,1e9); b.put(thread(A),ropes(np.stack([f(lin_(0,min(1,max(.03,k)),20))[:,0],0*lin_(0,1,20)-.020,f(lin_(0,min(1,max(.03,k)),20))[:,1]],-1)[None],.012,6)); run([(-.17,.09),(-.17,-.17),(.17,-.17)],-.016,"#7B88A8",.04,.005,closed=False)
                else: bar(-.155,.13-.08*(i-2),-.205-.040*(i-2),-.016,felt("#9FB0D2"),.011,k)
            else: bar(-.155,.155-.06*(i%2),z,-.016,felt("#9FB0D2"),.012,k)
    elif kind=="mail": C(boxline(.300,.200,.16,44),WH,0,.036,.012,(0,0),0,A,.066,.028,.0068); b.put(thread("#B9A98F"),ropes(np.array([[(-.27,-.030,.165),(-.13,-.038,.04),(0,-.044,-.045),(.13,-.038,.04),(.27,-.030,.165)]]),.0095,6)); [run([(q*.26,-.165),(q*.10,-.03)],-.034,"#B9A98F",.045,.0055,closed=False) for q in(-1,1)]; C(heart(.062),RD,-.050,.016,.016,(0,-.035),0,cr,.034,.015,.0045)
    elif kind=="book":
        b.put(felt("#FFF6E0",.1),put(pad((.205,.050,.262),(.16,.16),U=24,R=12),(.012,0,0))); C(boxline(.225,.285,.14,44),cotton(A,"buti",light_(A,.7),H1,scale=3.6),-.055,.020,.008,(0,0),0,None); C(boxline(.225,.285,.14,44),felt(A),.055,.02,.004); b.put(felt(dark_(A,.35)),ropes(np.array([[(-.215,0,-.275),(-.215,0,.275)]]),.062,10,3,flat=1.)); run(boxline(.200,.262,.14,40),-.075,cr,.055,.0065); C(boxline(.125,.058,.4,26),WH,-.072,.010,.004,(.012,.085)); [bar(-.075+.02*i,.10-.02*i,.100-.032*i,-.084,felt(dark_(A,.1)),.0085) for i in range(2)]; b.put(satin(H1),put(cut(np.array([(-.022,.0),(.022,.0),(.022,-.115),(0,-.090),(-.022,-.115)]),.010,.002),(.13,-.02,-.270)))
    elif kind=="key":
        g=gold("#F0B73F"); a=lin_(0,TAU,29); b.put(g,ropes(np.stack([.125*np.sin(a),0*a,.215+.110*np.cos(a)],-1)[None],.042,10,1)); b.put(g,ropes(np.array([[(0,0,.10),(0,0,-.31)]]),.038,10,3)); b.put(g,put(pad((.055,.050,.030),U=16,R=8),(0,0,.095))); [b.put(g,ropes(np.array([[(0,0,z),(w,0,z)]]),.030,8,3)) for z,w in((-.28,.125),(-.17,.095))]; b.put(satin(A),ropes(np.array([[(-.125,.0,.215),(-.20,-.02,.14),(-.215,-.02,.02),(-.19,-.02,-.08)]]),.016,6)); C(heart(.075),felt(A),-.02,.016,.016,(-.19,-.13),8,cr,.04,.018,.005)
    elif kind=="lock": lock_((0,-.06),2.1,0)
    elif kind=="money":
        for i in(2,1,0): C(boxline(.290,.158,.14,44),felt("#2FA866" if i%2==0 else "#66C98F"),.036*i,.022,.006,(.022*i,.026*i),-3*i); 
        run(boxline(.265,.133,.2,40),-.018,cr,.055,.0065); C(boxline(.092,.092,1,30),felt("#E9FBEF"),-.014,.012,.008); [b.put(thread("#14784A"),q) for q in rupee((0,.004),.105,.0105,-.040)]; [b.put(thread(cr),running(flatline(boxline(.022,.022,1,12)+np.array([q*.205,0]),-.019),.034,.0055,.7,True)) for q in(-1,1)]
    elif kind in("house","shop"):
        w=cotton("#FFF6E4","dots",light_(A,.62),scale=6.); C(boxline(.262,.200,.12,44),w,.02,.18,.03,(0,-.07),0,None); run(boxline(.246,.184,.12,44),-.105,A,.055,.0065,(0,-.07)); C(np.concatenate([[(-.058,-.13),(.058,-.13),(.058,.05)],[(.058*math.cos(a),.05+.045*math.sin(a)) for a in lin_(.3,PI-.3,7)],[(-.058,.05)]]),felt("#9A5B34"),-.094,.018,.010,(-.105,-.135),0,cr,.045,.016,.005); buttonpart(b,button_(H1),thread("#2A2338"),(-.075,-.112,-.150),.013,(0,-1,0),2)
        C(boxline(.072,.062,.25,24),felt("#9BD8F5"),-.092,.014,.004,(.115,-.06),0,cr,.042,.016,.005); b.put(thread(cr),dash([(.115,-.104,-.115),(.05,-.104,-.06)],[(.115,-.104,-.005),(.18,-.104,-.06)],.008))
        if kind=="house": R_=np.array([(-.345,.105),(.345,.105),(.325,.150),(.02,.385),(-.02,.385),(-.325,.150)]); R_=loop(np.concatenate([lin_(R_[i],R_[(i+1)%6],8)[:-1] for i in range(6)]),48); C(R_,RD,-.02,.23,.02,(0,0),0,cr,.06,.028,.0065); C(boxline(.040,.085,.2,16),felt("#9A5B34"),.03,.07,.01,(.17,.345)); C(heart(.052),felt(H1),-.150,.014,.012,(0,.215),0,None)
        else:
            for i in range(6): x=-.265+.106*i; m=AC if i%2==0 else WH; O=np.concatenate([[(-.053,.10),(.053,.10),(.053,-.03)],[(.053*math.cos(a),-.03-.045*math.sin(a)) for a in lin_(.35,PI-.35,6)],[(-.053,-.03)]]); b.put(m,put(cut(O,.022,.012),(x,-.150,.155),(-24,0,0)))
            C(boxline(.21,.062,.3,30),felt(H1),-.10,.03,.012,(0,.285),0,dark_(H1,.6),.05,.022,.0055); [C(heart(.028),RD,-.128,.010,.006,(x,.285)) for x in(-.12,0,.12)]
    elif kind=="kitchen":
        C(boxline(.330,.345,.10,48),cotton("#FFF6E4","check",light_(A,.72),scale=7),.06,.03,.006); C(boxline(.330,.112,.12,44),AC,-.02,.16,.02,(0,-.235)); C(boxline(.350,.026,.4,40),felt("#9A5B34"),-.03,.20,.01,(0,-.108)); [run(boxline(.092,.078,.2,24),-.124,cr,.045,.006,(x,-.235)) for x in(-.21,0,.21)]; [buttonpart(b,button_(H1),thread("#2A2338"),(x,-.126,-.185),.015,(0,-1,0),2) for x in(-.21,0,.21)]
        for x,w_ in((-.20,.115),(.20,.115)): C(boxline(w_,.092,.16,30),AC,.0,.10,.014,(x,.245)); run(boxline(w_-.022,.070,.16,24),-.070,cr,.045,.006,(x,.245)); buttonpart(b,button_(H1),thread("#2A2338"),(x-.05 if x>0 else x+.05,-.075,.195),.013,(0,-1,0),2)
        b.put(felt("#4A5270"),put(lathe([(.0,.0),(.085,.0),(.098,.03),(.098,.105),(.090,.115),(.0,.120)],20),(-.13,-.08,-.080))); b.put(RD,put(lathe([(.0,.118),(.085,.118),(.060,.150),(.0,.158)],20),(-.13,-.08,-.080))); b.put(button_(H1),put(pad((.016,.016,.016),U=10,R=6),(-.13,-.08,.085))); b.put(satin("#C9CEDC"),ropes(np.array([[(.16,-.02,-.085),(.16,-.02,.045),(.15,-.05,.085),(.11,-.08,.080),(.105,-.085,.045)]]),.015,7)); [b.put(yarn("#FFFFFF"),ropes(np.stack([x+.016*np.sin(lin_(0,6,10)+t*2),0*lin_(0,1,10)-.08,.10+lin_(0,.11,10)],-1)[None],.009,5)) for x in(-.155,-.10)]
    elif kind=="bottle":
        b.put(satin("#55BDE8"),lathe([(.0,-.290),(.100,-.290),(.128,-.255),(.130,.02),(.122,.09),(.070,.165),(.058,.20),(.058,.24),(.0,.24)],26)); [b.put(thread(cr),running(np.array([(q*x,-.012,z) for x,z in((.129,-.24),(.132,.02),(.124,.09),(.074,.165),(.062,.22))]),.055,.0072)) for q in(-1,1)]; C(boxline(.070,.042,.35,20),AC,0,.07,.03,(0,.275)); C(boxline(.098,.082,.3,26),WH,-.130,.014,.004,(0,-.10),0,A,.045,.018,.005); C(heart(.045),AC,-.142,.010,.010,(0,-.10)); b.put(felt("#FFFFFF"),put(pad((.011,.010,.050),U=10,R=8),(-.070,-.108,.045),(0,6,0)))
    elif kind=="gift":
        m=cotton("#FFF6E4","dots",light_(H1,.2),scale=6.); C(boxline(.225,.170,.13,44),m,.0,.24,.02,(0,-.065)); run(boxline(.208,.153,.13,40),-.142,A,.055,.0065,(0,-.065)); C(boxline(.245,.055,.3,40),cotton(H1),.0,.27,.012,(0,.115)); C(boxline(.040,.172,.2,20),satin(A),-.135,.020,.006,(0,-.065)); C(boxline(.042,.056,.2,16),satin(A),-.146,.016,.006,(0,.115)); d=Doll.__new__(Doll); Doll.bow(d,(0,-.09,.215),.150,A,0.,b)
    elif kind=="mega":
        P=lathe([(.0,-.23),(.050,-.23),(.058,-.20),(.058,-.12),(.075,-.05),(.130,.07),(.205,.17),(.222,.18),(.214,.195),(.190,.185),(.115,.075),(.030,.0),(.0,-.0)],26); R=(0,68,-26); b.put(cotton("#FFF6E4","ring",A,scale=(1.,2.6,1.)),put(P,(0,0,0),R)); a=lin_(0,TAU,40); q=np.stack([np.cos(a)*.218,np.sin(a)*.218,a*0+.190],-1); b.put(satin(A),put(ropes(q[None],.017,7,1),(0,0,0),R)); b.put(AC,ropes(np.array([[(-.10,0,-.05),(-.085,-.02,-.23)]]),.034,8,3)); b.put(AC,put(lathe([(.0,-.25),(.062,-.25),(.066,-.19),(.0,-.185)],20),(0,0,0),R)); 
        for i,(z,l) in enumerate(((.24,.10),(.09,.13),(-.06,.10))): w=.6+.4*math.sin(t*6-i*.8); b.put(thread(H1),dash([(.265,-.09,z)],[(.265+l*w,-.10,z+(z-.09)*.42)],.017))
    elif kind=="cup":
        O=np.array([(-.150,.150),(.150,.150),(.128,-.120),(.100,-.160),(-.100,-.160),(-.128,-.120)]); b.put(cotton(A,"dots",light_(A,.7),scale=6),lathe([(.0,-.165),(.105,-.165),(.128,-.13),(.150,.15),(.152,.158),(.136,.158),(.130,.13),(.0,.12)],28)); b.put(felt("#8A4B24"),put(lathe([(.0,.132),(.132,.132),(.133,.12)],24))); q=lin_(-1.35,1.35,13); b.put(cotton(A),ropes(np.stack([.140+.085*np.cos(q),0*q,-.005+.085*np.sin(q)],-1)[None],.026,8)); a=lin_(0,TAU,36); b.put(thread(H1),running(np.stack([np.cos(a)*.152,np.sin(a)*.152,a*0+.118],-1),.045,.0068)); C(heart(.052),felt("#FFFFFF"),-.150,.012,.010,(0,-.02),0,None)
        for x,p_ in((-.055,0),(.045,2.)): q=lin_(0,1,14); b.put(yarn("#FFFFFF"),ropes(np.stack([x+.024*np.sin(q*6.5+p_+t*1.8),0*q,.165+q*.17],-1)[None],.0155*(1.1-.6*q)[None],6))
    elif kind=="clock":
        C(boxline(.225,.225,1,44),AC,0,.09,.012); C(boxline(.178,.178,1,40),WH,-.050,.014,.004); a=TAU*np.arange(12)/12; b.put(thread("#2A2338"),dash(np.stack([np.sin(a)*.150,0*a-.062,np.cos(a)*.150],-1),np.stack([np.sin(a)*.132,0*a-.062,np.cos(a)*.132],-1),.0075)); h=t*.9; [b.put(thread(c),ropes(np.array([[(0,-.070,0),(math.sin(v)*l,-.070,math.cos(v)*l)]]),w,6)) for v,l,w,c in((h,.118,.0125,"#2A2338"),(h/12+2.2,.078,.0155,"#2A2338"))]; buttonpart(b,button_(A),thread(cr),(0,-.066,0),.024,(0,-1,0),2)
        for q in(-1,1): b.put(satin(H1),put(lathe([(.0,.060),(.045,.045),(.080,.0),(.0,-.004)],18),(q*.130,0,.222),(0,q*34,0))); b.put(DK,ropes(np.array([[(q*.13,0,-.17),(q*.175,0,-.262)]]),.026,8,3))
        b.put(DK,ropes(np.array([[(0,0,.22),(0,0,.268)]]),.017,6)); b.put(DK,ropes(np.array([[(-.032,0,.275),(.032,0,.275)]]),.017,6)); run(boxline(.202,.202,1,40),-.056,cr,.052,.0065)
    elif kind=="star": O=np.array([(math.sin(i*PI/5)*(.265 if i%2==0 else .130),math.cos(i*PI/5)*(.265 if i%2==0 else .130)) for i in range(10)]); O=ringline(O*.6+O*.4,3); C(O,felt("#F7BE3B"),0,.05,.085,(0,-.01),0,cr,.062,.030,.0072,K=6)
    elif kind=="chart":
        C(boxline(.300,.235,.14,44),WH,.01,.030,.006,(0,0),0,A,.066,.026,.0065); run([(-.235,.165),(-.235,-.170),(.240,-.170)],-.016,"#7B88A8",.045,.0065,closed=False)
        for i in range(4): h=(.045+.040*i)*grow(i); C(boxline(.043,max(.012,h),.3,16),(AC,felt(H1),felt("#1FA463"),AC)[i],-.012,.016,.010,(-.165+.112*i,-.160+h),0,None)
        k=min(1,max(0,(t-.55)/.4)); 
        if k>.05: P=np.array([(-.19,.0),(-.06,.045),(.05,.085),(.19,.165)]); f,_=walk(P,1e9); u=f(lin_(0,ease(k),12)); b.put(thread("#2A2338"),ropes(np.stack([u[:,0],0*u[:,0]-.046,u[:,1]],-1)[None],.0105,6)); e=u[-1]; b.put(thread("#2A2338"),dash([(e[0],-.046,e[1])]*2,[(e[0]-.050,-.046,e[1]+.004),(e[0]-.012,-.046,e[1]-.050)],.0105))
    return b
# ---------- the set ----------
def p_tri(x,y):
    """A patch sewn from two triangles."""
    r,g,b=p_quilt(x,y); d=abs(x-y)/1.414; s=(x+y)/2; return np.maximum(r,ink(np.maximum(abs(d-.075)-.011,abs((s*12)%1-.5)-.29),90)*np.clip((np.minimum(np.minimum(x,1-x),np.minimum(y,1-y))-.10)*40,0,1)),np.maximum(g,np.exp(-d/.018)),np.minimum(b,np.clip(d*9,0,1)**.5)
def p_half(x,y): return np.clip((x-y)*80+.5,0,1),x*0,x*0
def p_sun(x,y):
    """Light from a window falling on the wall, soft at the edges: two by three panes, leaning over."""
    u=(x-.30-(y-.5)*.34)/.42; v=(y-.18)/.62; e=lambda a,k=26:1/(1+np.exp(-np.clip(a*k,-40,40))); w=0*x
    for i in range(2):
        for j in range(3): cx,cz=.25+.5*i,(j+.5)/3; w=w+e(.215-abs(u-cx))*e(.135-abs(v-cz),40)
    return np.clip(w,0,1),x*0,x*0
def patch(A,B=None,pr=None,i1="#FFFFFF",i2=None,scale=2.,sun=.0,cell_=.8,th="#FFF7EA"):
    """Cloth for one patch of the big quilt; the net gives one whole step for each patch."""
    i2=i1 if i2 is None else i2; key=("patch",*np.round(np.r_[lin(A),lin(A if B is None else B),lin(i1),lin(i2)],3),pr,scale,sun)
    if key in _c: return _c[key]
    g=Mx("patch"); uv=g.node("ShaderNodeUVMap",uv_map="u"); w=g.tex(tile("weave",p_weave),uv,4.6*cell_); c=tuple(lin(A)); q=g.tex(tile("qtri" if B is not None else "qsq",p_tri if B is not None else p_quilt),uv,1.)
    if pr: k=g.tex(tile(pr,PRINT[pr]),uv,scale*cell_); c=g.mix(k[0],c,lin(i1)); c=g.mix(k[1],c,lin(i2))
    if B is not None: c=g.mix(g.tex(tile("qhalf",p_half),uv,1.)[0],lin(B),c)
    c=g.mix(1.,c,g.mix(w[2],(.86,.85,.86),(1.03,1.03,1.03)),"MULTIPLY"); c=g.mix(g.math("MULTIPLY",q[1],.55),c,(.50,.36,.34),"MULTIPLY"); c=g.mix(g.math("MULTIPLY",q[0],.80),c,lin(th))
    if sun:
        x=g.node("ShaderNodeSeparateXYZ",0,{0:g.node("ShaderNodeNewGeometry",0)}).node.outputs; v=g.node("ShaderNodeCombineXYZ",0,{0:g.math("MULTIPLY_ADD",x[0],1/5.2,.5+.08),1:g.math("MULTIPLY_ADD",x[2],1/5.2,-.10)}); im=g.node("ShaderNodeTexImage",0,{0:v},image=tile("qsun",p_sun),extension="CLIP"); k=g.node("ShaderNodeSeparateColor",0,{0:im}); c=g.mix(1.,c,g.mix(k,(1-.13*sun,1-.16*sun,1-.12*sun),(1+.17*sun,1+.12*sun,1-.02*sun)),"MULTIPLY")
    h=g.math("ADD",g.math("MULTIPLY",q[2],4.),w[2]); _c[key]=g.out(Base_Color=c,Roughness=.95,Specular_IOR_Level=.15,Normal=g.node("ShaderNodeBump",0,{"Strength":.40,"Distance":.010,"Height":h})); return _c[key]
def quilt(b,W,y=2.75,X=4,Z=9,S=.8,sun=1.,z0=0.,sky=False):
    """The wall: a patchwork in the colours of the wall and the brand. In the middle of each block four split patches make a diamond."""
    a,l,d=lin(W),light_(W,.30),dark_(W,.10); p0,p1=blend(W,PAL[0],.16 if sky else .30),blend(W,PAL[1],.22 if sky else .42); cr=light_(W,.62); m=[patch(a,sun=sun),patch(l,None,"dots",light_(W,.75),scale=2.5,sun=sun),patch(d,None,"check",light_(W,.12),scale=2.,sun=sun),patch(p0,None,"buti",light_(p0,.62),light_(p1,.3),scale=1.25,sun=sun),patch(p1,None,"stripe",light_(p1,.45),scale=2.5,sun=sun),patch(cr,sun=sun),patch(a,None,"plus",light_(W,.5),scale=2.5,sun=sun)]
    H=[patch(p0,cr,sun=sun),patch(p1,cr,sun=sun),patch(d,l,sun=sun)]; n=7; k=np.linspace(0,1,n); u,v=np.meshgrid(k,k); e=np.minimum(np.minimum(u,1-u),np.minimum(v,1-v)); pf=.055*np.clip(e*4.2,0,1)**.55
    for i in range(-X,X):
        for j in range(Z):
            q,r=(i+X+j//4*2)%4,j%4; t=np.stack([u+i,v+j],-1)
            if q in(1,2) and r in(1,2): t=np.stack([1-(1-v if r==1 else v),u if q==1 else 1-u],-1); M=H[(i//4+j//4)%2]
            else: M=m[(0,6,1,3)[(q+r*2)%4] if (q+r)%2 else (4 if (q,r) in((0,0),(3,3)) else 5 if (q+r+j//4)%4==0 else 2)]
            b.put(M,net(np.stack([(u+i)*S,y-pf,(v+j)*S+z0],-1),t,False))
def slab(b,c,r,m,st=None,e=.18,rot=None,U=28,R=12,step=.085,rr=.0095,ins=.045):
    """A stuffed block with running stitches on the front."""
    b.put(m,put(pad(r,(e,e),U,R),c,rot)); O=boxline(r[0]-min(ins,r[0]*.25),r[2]-min(ins,r[2]*.30),.20,72); b.put(thread(st),put(running(flatline(O,-r[1]*1.004),step,rr,.56,True),c,rot)) if st is not None else None
def piece(b,O,m,at,th=.045,puff=.02,st=None,rot=None,step=.085,deep=.036,r=.0095,K=4,run=False):
    """Felt cut after an outline with blanket or running stitches along its edge."""
    O=np.asarray(O,float); b.put(m,put(cut(O,th,puff,K=K),at,rot)); 
    if st is not None: b.put(thread(st),put(running(flatline(inset(O,deep),-th/2-puff*.55),step,r,.56,True) if run else edge(O,th+puff*.6,step,deep,r),at,rot))
def rope(b,P,r,m,U=6,n=6,cap=2): b.put(m,ropes(spline(np.asarray(P,float),n)[None],r,U,cap))
def scallop(b,x0,x1,n,z,h,y,cols,st="#FFF7EA",deep=.10,wave=.018,pom=None,slope=0.):
    """A row of scallops hanging down, like the edge of an awning."""
    w=(x1-x0)/n; u=np.linspace(0,1,13)[None]; v=np.linspace(0,1,7)[:,None]
    for i in range(n):
        c=(x0+w*(i+u)); lo=h+deep*np.sin(PI*u)**.6; P=np.stack(np.broadcast_arrays(c,y-slope*v-.030*np.sin(PI*u)*np.clip(v*3,0,1)-wave*np.sin(v*5+i),z-lo*v),-1); q=np.concatenate([P,P[::-1]+(0,.022,0)]); b.put(cols[i%len(cols)],net(q,np.stack([q[...,0],q[...,2]*np.r_[np.ones((7,1)),-np.ones((7,1))]],-1),False)); L=P[-1]+(0,-.012,.040); b.put(thread(st),running(L[1:-1],.062,.0085)); 
        if pom is not None: b.put(pom,put(pad((.045,.045,.045),U=12,R=8),(x0+w*i,y-slope,z-h-.035)))
def flags(b,A,B,n,sag,cols,s=.17,st="#FFF7EA"):
    """Bunting on a cord."""
    A,B=np.array(A,float),np.array(B,float); f=lambda k:A+(B-A)*k-np.array([0,0,1.])*sag*4*k*(1-k); b.put(satin(st),ropes(np.array([f(k) for k in np.linspace(0,1,25)])[None],.014,6))
    for i in range(n): k=(i+.5)/n; p=f(k); O=np.array([(-s*.60,0),(s*.60,0),(s*.31,-s*.62),(0,-s*1.25),(-s*.31,-s*.62)]); g=f(k+.02)-f(k-.02); tl=math.degrees(math.atan2(g[2],g[0])); O=np.concatenate([np.linspace(O[j],O[(j+1)%5],6)[:-1] for j in range(5)]); piece(b,O,cols[i%len(cols)],p+(0,-.012,-.004),.018,.012,None,(0,-tl,0),K=2); b.put(thread(st),put(running(flatline(inset(O,.024),-.018),.052,.0068,.56,True),p+(0,-.012,-.004),(0,-tl,0)))
def spool(b,at,r,h,col,rot=None,wood="#D9A566"):
    """A reel of thread."""
    w=felt(wood); k=lambda P,m:b.put(m,put(P,at,rot)); k(lathe([(0,-h),(r,-h),(r*1.02,-h*.86),(r*.80,-h*.74),(r*.62,-h*.70)],22),w); k(lathe([(r*.62,h*.70),(r*.80,h*.74),(r*1.02,h*.86),(r,h),(r*.30,h),(r*.26,h*.9),(0,h*.88)],22),w); n=9; k(lathe([(r*(.80+.045*(i%2)),-h*.70+h*1.40*i/(2*n)) for i in range(2*n+1)],22),yarn(col))
def hoop_(b,c,r,ground,wood):
    """An embroidery hoop on the wall with cloth in it."""
    a=np.linspace(0,TAU,41); b.put(cotton(ground,"dots",light_(ground,.5),scale=4.),put(cut(boxline(r*.98,r*.98,1.,40),.03,.02),c)); g=np.array(c,float); [b.put(m,ropes(np.stack([g[0]+np.cos(a)*r*k,a*0+g[1]-y,g[2]+np.sin(a)*r*k],-1)[None],q,8,1)) for m,k,y,q in((felt(wood),1.02,.03,.042),(felt(dark_(wood,.25)),.955,.05,.022))]; b.put(gold(),put(pad((.05,.04,.06),(.4,.5),U=14,R=8),g+(0,-.03,r*1.10)))
def windowq(b,c,w,h,frame,cur,sky="#BFE3F7",tie=None):
    """A felt window with sky, a cloud, and curtains held by ribbons."""
    x,y,z=c; piece(b,boxline(w,h,.10,48),felt(sky),(x,y,z),.03,.01); [b.put(felt("#FFFFFF"),put(pad((q,.05,q*.72),U=16,R=9),(x+u,y-.04,z+v))) for u,v,q in((-.12*w,.12*h,.13*w*1.4),(.10*w,.18*h,.17*w*1.4),(.32*w,.11*h,.11*w*1.4))]; G=blend(sky,"#7DBB6D",.8); O=np.concatenate([[(-w,-h),(w,-h)],np.stack([np.linspace(w,-w,15),-h*.62+.16*h*np.sin(np.linspace(.4,2.9,15))],-1)]); piece(b,loop(O,40),felt(G),(x,y-.03,z),.03,.02)
    f=felt(frame); t=.055
    for P in(((-w,0,-h),(-w,0,h)),((w,0,-h),(w,0,h)),((-w,0,h),(w,0,h)),((0,0,-h),(0,0,h)),((-w,0,.05),(w,0,.05))): b.put(f,ropes(np.array([P])+np.array([x,y-.05,z]),t if abs(P[0][0])==w or P[0][2]==h else t*.55,8,3))
    slab(b,(x,y-.12,z-h-.05),(w+.14,.17,.055),f,thread_on(frame)); b.put(felt(shotwood(1)),ropes(np.array([[(x-w-.22,y-.16,z+h+.14),(x+w+.22,y-.16,z+h+.14)]]),.030,8,3)); [b.put(satin(PAL[1]),put(pad((.055,.055,.055),U=14,R=8),(x+q*(w+.25),y-.16,z+h+.14))) for q in(-1,1)]
    for q in(-1,1):
        v=np.linspace(0,1,15)[:,None]; u=np.linspace(0,1,19)[None]; pin=np.exp(-((v-.56)/.16)**2); wd=(w*.62)*(1-.52*pin); X=x+q*(w+.10-wd*u); Y=y-.17-.030*np.cos(u*PI*9)*(1-.4*pin); Zz=z+h+.13-(2*h+.10)*v; b.put(cur,net(np.stack(np.broadcast_arrays(X,Y,Zz),-1),np.stack(np.broadcast_arrays(u*w*1.0,v*h*2),-1),False)); vz=z+h+.13-(2*h+.10)*.56; b.put(satin(PAL[0] if tie is None else tie),ropes(np.array([[(x+q*(w+.12),y-.20,vz+.03),(x+q*(w+.10-w*.15),y-.24,vz-.01),(x+q*(w+.10-w*.31),y-.20,vz+.03)]]),.030,8,2))
WOODS=["#C98B4E","#A8683A"]
def shotwood(i): return blend(WOODS[i],"#FFE3BE",.22)
def yarnball(b,c,r,col):
    b.put(yarn(col),put(pad((r*.93,)*3,U=20,R=12),c)); t=np.linspace(0,TAU,29)
    for R in((0,0,0),(70,15,0),(60,-50,40),(20,65,10)): f=np.linspace(-.42,.42,4); C=np.stack([np.cos(t)*r*np.sqrt(1-f[:,None]**2),np.sin(t)*r*np.sqrt(1-f[:,None]**2),np.broadcast_to(f[:,None]*r,(4,29))],-1); b.put(yarn(col),ropes(np.asarray(c)+C@turnm(R).T,r*.085,5))
def rug(b,c,rx,ry,cols,n=9):
    """A plaited oval mat."""
    a=np.linspace(0,TAU,65)
    for i in range(n): k=(i+.6)/n; b.put(yarn(cols[i%len(cols)]),ropes(np.stack([c[0]+np.cos(a)*(rx*k),c[1]+np.sin(a)*(ry*k),0*a+c[2]+.012*np.sin(a*18+i*2)],-1)[None],rx/n*.60,7,1,ref=(0,0,1),flat=.42))
def ware(b,kind,x,y,z,i,k=1.):
    """One thing of the trade as a small plush: x, y and the height it stands on."""
    A=PAL[0]; pal=["#FF8A66","#FFF6E4",PAL[1],A,"#7CC6A4","#8AB6F0"]; q=pal[i%6]; q2=pal[(i+3)%6]; cr="#FFF1DA"; o=np.array([x,y,z],float)
    def give(t): [b.put(mm,(p[0]*k+o,)+tuple(p[1:])) for mm,L in t.d.values() for p,_ in L]
    def C(O,m,at=(0,0),y_=0.,th=.03,puff=.02,st=None,rot=0,step=.055,deep=.024,r=.007,run=False,K=4): t=Bag(); piece(t,O,m,(at[0],y_,at[1]),th,puff,st,(0,rot,0),step,deep,r,K,run); give(t)
    def P(m,p,at=(0,0,0),rot=None): t=Bag(); t.put(m,put(p,at,rot)); give(t)
    if kind=="bottles":
        c="#59BDE6" if i%3!=2 else light_(A,.25); P(satin(c),lathe([(.0,.0),(.108,.0),(.134,.03),(.136,.26),(.126,.33),(.070,.405),(.058,.44),(.058,.505),(.0,.505)],24)); [P(thread(cr),running(np.array([(q*x,-.012,z) for x,z in((.135,.05),(.138,.26),(.128,.33),(.073,.405),(.061,.48))]),.055,.0072)) for q in(-1,1)]; C(boxline(.070,.042,.35,20),felt(A if i%3!=2 else PAL[1]),(0,.545),0,.09,.03); C(boxline(.096,.075,.3,24),felt("#FFFFFF"),(0,.19),-.136,.012,.004,A,0,.045,.018,.0055); C(heart(.040),felt(A),(0,.19),-.148,.010,.008)
    elif kind=="soap":
        for j in range(2+(i%2)): c=pal[(i+j*2)%6]; w=(.17,.155,.13)[j]; at=(0,0,.075+.145*j); P(cotton(c,"dots",light_(c,.5),scale=5.),pad((w,.115,.072),(.45,.5),24,10),at); P(thread(thread_on(c)),running(flatline(boxline(w*.82,.045,.45,32),-.112),.050,.0065,.56,True),at); P(satin(q2 if j%2 else cr),pad((.046,.120,.076),(.3,.4),16,8),at)
        [P(satin("#FFFFFF" if j%2 else "#DDF3FF"),pad((r,r,r),U=14,R=9),(u,-.02,v+.145*(i%2))) for j,(u,v,r) in enumerate(((-.06,.335,.045),(.03,.36,.065),(.115,.325,.036)))]
    elif kind=="laptops": C(boxline(.215,.145,.2,36),felt("#2E2A42"),(0,.175),.05,.026,.006); C(boxline(.185,.115,.16,30),felt("#FFFFFF"),(0,.178),.034,.008,.003,A,0,.05,.018,.0055); [C(boxline(.022,.018+.018*j,.3,12),felt(A if j==2 else PAL[1] if j==1 else "#B9C4DE"),(-.075+.06*j,.115+.018*j),.026,.008,.004) for j in range(3)]; P(felt("#C3CADC"),cut(boxline(.225,.12,.24,30),.030,.006),(0,-.06,.02),(82,0,0))
    elif kind=="perfume":
        c=["#F6B27A","#F2A3BC","#C3B2F2"][i%3]; P(satin(c),pad((.125,.085,.155),(.38,.45),26,14),(0,0,.155)); P(thread("#FFFFFF"),running(flatline(boxline(.095,.120,.35,36),-.086),.050,.007,.56,True),(0,0,.155)); P(gold(),lathe([(.0,.30),(.062,.30),(.066,.32),(.045,.335),(.045,.37),(.062,.375),(.060,.40),(.0,.41)],18)); P(yarn(A),pad((.052,.052,.052),U=14,R=9),(.165,0,.40)); P(satin(PAL[1]),ropes(spline(np.array([(.05,0,.375),(.10,-.02,.40),(.15,0,.40)]),4)[None],.012,6)); C(heart(.045),felt("#FFFFFF"),(0,.150),-.092,.010,.008)
    elif kind=="food":
        c=["#E4572E","#F2B134","#7FB24A"][i%3]; P(satin(c),lathe([(.0,.0),(.120,.0),(.140,.03),(.142,.24),(.115,.29),(.0,.295)],24)); g=cotton("#FFF6E4","check",A,scale=9.); a=TAU*np.arange(30)/30; R=np.array([(.0,.36),(.07,.355),(.115,.33),(.118,.295),(.165,.265)]); f=1+.09*np.cos(a*10)[None]*np.array([0,0,0,.3,1])[:,None]; Q=np.stack([R[:,:1]*np.cos(a)*f,R[:,:1]*np.sin(a)*f,np.broadcast_to(R[:,1:],(5,30))],-1)[::-1]; t=np.concatenate([Q,Q[:,:1]],1); P(g,net(Q,t[...,:2])); a=np.linspace(0,TAU,25); P(satin(PAL[1]),ropes(np.stack([np.cos(a)*.120,np.sin(a)*.120,a*0+.298],-1)[None],.014,6,1)); C(boxline(.082,.062,.3,22),felt("#FFFFFF"),(0,.13),-.143,.010,.004,A,0,.045,.016,.0055); C(heart(.034),felt(c),(0,.13),-.153,.008,.006)
    elif kind=="books":
        X=-.16
        for j in range(4): w=(.040,.052,.034,.046)[(i+j)%4]; h=(.21,.235,.19,.225)[(i*2+j)%4]; c=pal[(i+j*2)%6]; tl=0 if j<3 else 9; at=(X+w+(.035 if tl else 0),0,h); P(felt(c),pad((w,.13,h),(.22,.3),16,10),at,(0,tl,0)); [P(thread(thread_on(c)),put(running(np.array([(-w*.8,-.131,v),(w*.8,-.131,v)]),.028,.007),(0,0,0)),at,(0,tl,0)) for v in(h*.62,-h*.62)]; X+=2*w+.006
    elif kind=="plants":
        P(cotton(q,"zig",light_(q,.55),scale=5.),lathe([(.0,.0),(.085,.0),(.115,.17),(.128,.175),(.128,.215),(.10,.215),(.0,.20)],22)); t=Bag(); [Doll.leaf_(None,t,(u,-.01,.19),tl,l,c) for u,tl,l,c in((-.05,-40,.24,"#4F9E55"),(.05,38,.25,"#5FB257"),(-.02,-14,.32,"#6CBF5B"),(.03,14,.30,"#3F8A4E"))]; give(t)
    elif kind=="screens": P(felt("#C3CADC"),pad((.085,.07,.022),(.5,.9),18,8),(0,0,.022)); P(felt("#C3CADC"),pad((.026,.026,.08),(.5,.9),12,8),(0,.02,.09)); C(boxline(.215,.150,.18,36),felt("#2E2A42"),(0,.29),0,.040,.010); C(boxline(.185,.120,.14,30),felt(q if i%2 else "#FFFFFF"),(0,.29),-.026,.008,.004,cr if i%2 else A,0,.05,.018,.006); C(heart(.055),felt(PAL[1] if i%2 else A),(0,.285),-.036,.012,.010)
    elif kind=="tools":
        P(felt(q),pad((.185,.115,.105),(.2,.25),26,10),(0,0,.105)); P(thread(thread_on(q)),running(flatline(boxline(.155,.075,.2,36),-.116),.052,.007,.56,True),(0,0,.105)); P(felt("#3A3550"),ropes(spline(np.array([(-.10,0,.20),(-.095,0,.30),(0,0,.325),(.095,0,.30),(.10,0,.20)]),5)[None],.022,8)); P(satin("#C3CADC"),ropes(np.array([[(.05,.03,.18),(.115,.03,.40)]]),.020,7)); t=np.linspace(.9,TAU-.4,13); P(satin("#C3CADC"),ropes(np.stack([.128+np.cos(t-.3)*.042,t*0+.03,.445+np.sin(t-.3)*.042],-1)[None],.020,7)); u=Bag(); buttonpart(u,button_(PAL[1]),thread("#FFF1DA"),(0,-.117,.105),.035,(0,-1,0)); give(u)
    else:
        c=("#DDAE78","#FFF1DA",light_(A,.2))[i%3]; h=.145 if i%2 else .17; P(cotton(c,"dots",light_(c,.4),scale=5.) if i%3 else felt(c),pad((.17,.14,h),(.2,.22),26,12),(0,0,h)); s_=satin(A if i%3!=2 else PAL[1]); P(s_,pad((.030,.146,h+.006),(.2,.25),12,10),(0,0,h)); P(s_,pad((.176,.146,.028),(.2,.25),22,6),(0,0,h)); t=Bag(); Doll.bow(None,(0,.0,2*h+.045),.11,PAL[1] if i%3!=2 else A,0.,t); give(t)
def table(b,top,front,trim,h=.80,y=-1.0,X=2.1):
    slab(b,(0,y,h*.47),(X-.1,.32,h*.47),front,None,.14,None,30,10); slab(b,(0,y,h),(X,.42,.060),top,None,.22,None,30,10); b.put(thread(trim),running(np.array([(-X+.1,y-.425,h+.004),(X-.1,y-.425,h+.004)]),.085,.010))
def shelf(b,x,y,z,w,m,cord=None,up=4.6):
    slab(b,(x,y,z),(w,.21,.045),m,"#FFF1DA",.22,None,26,8,.07,.0085,.022)
    if cord is not None: [rope(b,[(x+q*(w-.05),y-.15,z+.03),(x+q*(w-.05),y-.15,up)],.017,cord,5,2,1) for q in(-1,1)]; [b.put(satin(PAL[1]),put(pad((.036,.036,.032),U=12,R=7),(x+q*(w-.05),y-.15,z-.055))) for q in(-1,1)]
def floor_(b,m,y0=-7.,y1=2.75,X=4.4): x=np.linspace(-X,X,9); y=np.linspace(y0,y1,8); P=np.stack(np.meshgrid(x,y),-1); b.put(m,net(np.concatenate([P,P[...,:1]*0],-1),P,False))
def rickrack(b,y,z,X,col,r=.026,step=.085):
    n=int(2*X/step)*2; x=np.linspace(-X,X,n*3+1); b.put(satin(col),ropes(np.stack([x,0*x+y,z+.030*np.sin(x*TAU/(step*2))],-1)[None],r,6,1,flat=.5))
def cactus(b,c,r,col="#5FA85A"):
    """A pincushion that looks like a cactus, in a small pot."""
    c=np.array(c,float); a=TAU*np.arange(30)/30; v=np.linspace(-PI/2+.02,PI/2-.02,11)[:,None]; q=1+.09*np.cos(a*8); b.put(felt(col),put(net(np.stack(np.broadcast_arrays(r*np.cos(v)*np.cos(a)*q,r*np.cos(v)*np.sin(a)*q,r*1.12*np.sin(v)),-1),np.stack(np.meshgrid(np.arange(31)/31*TAU*r,np.arange(11)/11*PI*r),-1)),c+(0,0,r*1.05))); d=polar(np.array([-60,-20,25,65,-40,10,48]),np.array([30,45,38,25,68,72,8])); p=c+(0,0,r*1.05)+d*r; b.put(satin("#D9DEE8"),dash(p,p+d*.07,.006)); [b.put(button_((PAL[1],PAL[0],"#FFFFFF")[i%3]),put(pad((.022,)*3,U=10,R=6),e+d[i]*.08)) for i,e in enumerate(p)]; b.put(cotton(PAL[0],"dots","#FFFFFF",scale=6),put(lathe([(.0,-.16),(r*.72,-.16),(r*.98,.02),(r*1.08,.02),(r*1.08,.075),(r*.9,.08),(.0,.07)],22),c))
def tomato(b,c,r):
    """The pincushion on every sewing table."""
    c=np.array(c,float); a=TAU*np.arange(32)/32; v=np.linspace(-PI/2+.02,PI/2-.02,11)[:,None]; q=1-.06*abs(np.cos(a*3))**8; b.put(felt("#E2402F"),put(net(np.stack(np.broadcast_arrays(r*np.cos(v)**.8*np.cos(a)*q,r*np.cos(v)**.8*np.sin(a)*q,r*.72*np.sin(v)),-1),np.stack(np.meshgrid(np.arange(33)/33*TAU*r,np.arange(11)/11*PI*r),-1)),c+(0,0,r*.70)))
    for k in range(6): O=np.array([(0,0),(.030,.05),(.0,.13),(-.030,.05)])*r*6; b.put(felt("#4F9E55"),put(cut(ringline(O,3),.012,.008),c+(0,0,r*1.42),(-86,0,k*60)))
    d=polar(np.array([-50,-12,35,70]),np.array([42,58,50,34])); p=c+(0,0,r*.70)+d*r*(1,1,.8); b.put(satin("#D9DEE8"),dash(p,p+d*.10,.0065)); [b.put(button_((PAL[1],"#FFFFFF","#59BDE6",PAL[1])[i]),put(pad((.024,)*3,U=10,R=6),e+d[i]*.11)) for i,e in enumerate(p)]
def machine_(b,c,k=1.):
    """A stuffed sewing machine."""
    x,y,z=c; O=ringline([(-.34,.60),(-.10,.62),(.22,.62),(.36,.55),(.38,.30),(.36,.10),(.16,.10),(.14,.36),(.02,.40),(-.18,.40),(-.24,.34),(-.36,.36),(-.40,.48)],3)*k; piece(b,O,felt(PAL[0]),(x,y,z),.16*k,.05,"#FFF1DA",None,.07,.032,.009); slab(b,(x,y,z+.055*k),(.44*k,.17*k,.055*k),felt("#FFF1DA"),PAL[0],.3); b.put(satin("#C3CADC"),ropes(np.array([[(x-.29*k,y,z+.36*k),(x-.29*k,y,z+.13*k)]]),.018*k,7)); buttonpart(b,button_(PAL[1]),thread(PAL[2]),(x+.10*k,y-.135*k,z+.50*k),.075*k,(0,-1,0)); b.put(felt(PAL[1]),put(lathe([(.0,-.03),(.13*k,-.03),(.145*k,0),(.13*k,.03),(.0,.03)],22),(x+.42*k,y,z+.47*k),(0,90,0))); spool(b,(x+.18*k,y,z+.72*k),.065*k,.09*k,"#59BDE6")
def tool_(b,kind,c,s=1.):
    """A flat felt tool that hangs on the board."""
    P=lambda O:np.asarray(O,float)*s; at=lambda u,v,y=0.:(c[0]+u*s,c[1]+y,c[2]+v*s); g=felt("#C9CFDF"); st="#6F7896"
    if kind=="hammer": piece(b,P(boxline(.040,.27,.4,30)),felt(shotwood(1)),at(0,-.10),.05,.015,"#FFF1DA"); piece(b,P(ringline([(-.17,.08),(.06,.085),(.16,.05),(.20,-.03),(.08,-.05),(-.17,-.07)],4)),g,at(0,.18,-.02),.07,.02,st)
    elif kind=="spanner": O=[(-.045,-.30),(.045,-.30),(.05,-.05),(.045,.12),(.12,.19),(.115,.32),(.045,.35),(.045,.24),(-.045,.24),(-.045,.35),(-.115,.32),(-.12,.19),(-.045,.12),(-.05,-.05)]; O=np.concatenate([np.linspace(O[i],O[(i+1)%14],5)[:-1] for i in range(14)]); piece(b,P(O),g,at(0,0),.05,.010,st,None,.07,.024,.008)
    elif kind=="scissors":
        for q in(-1,1): piece(b,P(ringline([(-.030,.0),(-.012,.30),(.012,.33),(.034,.0),(.03,-.06),(-.03,-.06)],3)),g,at(q*.030,.03,-.01*q),.030,.008,None,(0,q*9,0)); a=np.linspace(0,TAU,25); b.put(satin(PAL[0]),ropes(np.stack([c[0]+(q*.105+np.cos(a)*.075)*s,a*0+c[1]-.02,c[2]+(-.17+np.sin(a)*.105)*s],-1)[None],.026*s,7,1))
        buttonpart(b,button_(PAL[1]),thread("#FFF1DA"),at(0,-.02,-.05),.032*s,(0,-1,0),2)
    else: piece(b,P(ringline([(-.055,.02),(-.062,.16),(-.03,.27),(.03,.27),(.062,.16),(.055,.02)],4)),felt(PAL[1]),at(0,0),.07,.03,"#FFF1DA"); b.put(satin("#C9CFDF"),ropes(np.array([[at(0,.02),at(0,-.30)]]),.018*s,7))
    b.put(satin("#FFF1DA"),ropes(np.array([[at(-.03,.30,-.01),at(0,.40,-.02),at(.03,.30,-.01)]]),.010,5)); buttonpart(b,button_("#FFF1DA"),thread(PAL[0]),at(0,.41,-.02),.036,(0,-1,0),2)
def house_(b,c,w,h,body,roof,i):
    """A cushion that is a house."""
    x,y,z=c; slab(b,(x,y,z+h/2),(w/2,.20,h/2),cotton(body,("dots","check","stripe")[i%3],light_(body,.55),scale=3.2),"#FFF7EA" if lum(body)<.5 else dark_(body,.5),.16,None,26,10); O=np.array([(-w*.62,0),(w*.62,0),(w*.52,h*.12),(w*.06,h*.52),(-w*.06,h*.52),(-w*.52,h*.12)]); O=np.concatenate([np.linspace(O[k],O[(k+1)%6],7)[:-1] for k in range(6)]); piece(b,O,felt(roof),(x,y-.02,z+h*.97),.40,.04,"#FFF7EA",None,.09,.042,.011)
    piece(b,np.concatenate([[(-.075,0),(.075,0)],[(.075*math.cos(a),.17+.06*math.sin(a)) for a in np.linspace(0,PI,9)]]),felt("#9A5B34"),(x-w*.18,y-.215,z+.02),.03,.012,"#FFF1DA",None,.06,.022,.0075); [piece(b,boxline(.062,.070,.3,20),felt("#FFE9A8" if (i+j)%2 else "#BFE3F7"),(x+w*.20,y-.21,z+h*(.32+.38*j)),.026,.010,"#FFFFFF" if lum(body)<.5 else roof,None,.055,.02,.007) for j in range(2 if h>.8 else 1)]; b.put(button_(PAL[1]),put(pad((.018,.012,.018),U=10,R=6),(x-w*.18+.045,y-.245,z+.10)))
def tree_(b,c,s,col,kind=0):
    """A tree on a reel of thread, its crown a felt ball or a big button."""
    x,y,z=c; spool(b,(x,y,z+.15*s),.085*s,.15*s,"#B9774A"); b.put(felt(shotwood(1)),ropes(np.array([[(x,y,z+.25*s),(x,y,z+.55*s)]]),.028*s,7)); 
    if kind: buttonpart(b,button_(col),thread("#FFF7EA"),(x,y,z+.78*s),.27*s,(0,-1,0))
    else: piece(b,boxline(.27*s,.31*s,1.,36),felt(col),(x,y,z+.80*s),.07,.10,light_(col,.65),None,.085,.034,.010,6)
def cloud_(b,k=1.): [b.put(felt("#FFFFFF",.1),put(pad((r*k,.13*k,r*.82*k),U=20,R=12),(u*k,0,v*k))) for u,v,r in((-.30,-.02,.17),(-.10,.06,.24),(.14,.05,.22),(.34,-.03,.15),(.02,-.07,.22))]; b.put(thread("#A9B8D8"),running(np.array([(-.40*k,-.125*k,-.06*k),(-.12*k,-.150*k,-.13*k),(.16*k,-.150*k,-.13*k),(.42*k,-.12*k,-.07*k)]),.075,.010))
def hill(b,pts,y,col,st,off=(.10,.26,.44)):
    """A felt hill with lines of quilting that follow its edge."""
    L=spline(np.asarray(pts,float),8); u=np.linspace(0,1,8)[:,None]; P=np.stack([np.broadcast_to(L[:,0],(8,len(L))),y-.10*np.sin(np.clip(u*3,0,PI/2))*np.ones(len(L)),L[:,1]*(1-u)-.3*u],-1); b.put(felt(col),net(P,np.stack([P[...,0],P[...,2]],-1),False)); b.put(felt(dark_(col,.08)),ropes(np.stack([L[:,0],0*L[:,0]+y-.01,L[:,1]],-1)[None],.030,6)); [b.put(thread(st),running(np.stack([L[:,0],0*L[:,0]+y-.112,L[:,1]-d],-1),.12,.012)) for d in off]
def sewnchart(b,c,k,A,B,ink_):
    """A rising chart in thread and felt."""
    x,y,z=c; [piece(b,boxline(.050*k,(.05+.045*i)*k,.3,16),felt((A,B)[i%2]),(x+(-.24+.16*i)*k,y,z+(-.24+.05+.045*i)*k),.02,.012) for i in range(4)]; P=np.array([(-.30,-.06),(-.12,.04),(.06,.08),(.27,.27)])*k; b.put(thread(ink_),ropes(np.stack([x+P[:,0],P[:,0]*0+y-.03,z+P[:,1]],-1)[None],.015*k,6)); e=(x+P[-1][0],y-.03,z+P[-1][1]); b.put(thread(ink_),dash([e]*2,[(e[0]-.09*k,e[1],e[2]-.005),(e[0]-.01,e[1],e[2]-.095*k)],.015*k)); b.put(thread(ink_),running(np.array([(x-.33*k,y-.01,z-.26*k),(x+.33*k,y-.01,z-.26*k)]),.06,.010))
def hang(s,at,f,amp,ph,top=5.6,cord="#FFF7EA"):
    """Something that hangs on a thread and swings a little. f sews it round its own middle."""
    e=bpy.data.objects.new("hang",None); bpy.context.collection.objects.link(e); e.parent=s.root; e.location=(at[0],at[1],top); b=Bag(); f(b); q=Bag(); [q.put(m,(p[0]+(0,0,at[2]-top),)+tuple(p[1:])) for m,L in b.d.values() for p,_ in L]; q.put(thread(cord),ropes(np.array([[(0,0,0),(0,0,at[2]-top+.12)]]),.009,5,1)); [setattr(o,"visible_shadow",False) for o,_,_ in q.make("hang",e)]; SWAY.append((e,amp,ph))
SWAY=[]
def place(shot):
    global BUILT
    s=Sewn("set"); W=shot.get("wall","")
    if not W: return s
    BUILT=True; WOODS[:]=list(shot.get("wood") or WOODS)[:2]; k=shot["place"]; g=shot["goods"]; toy=any(o["look"].get("body") for o in shot["people"]); b=Bag(); A,H,D=PAL; cr="#FFF6E4"; w0,w1=felt(shotwood(0)),felt(shotwood(1)); ca,ch,cc=cotton(A,"dots",light_(A,.55),scale=6.5),cotton(H,"dots",light_(H,.6),scale=6.5),cotton(cr,"dots",light_(A,.35),scale=6.5)
    quilt(b,light_(blend(W,"#CFE6F7",.25),.10) if k=="street" else W,sun=.35 if k=="street" else 1.,sky=k=="street")
    if k!="street": floor_(b,cotton(blend(shotwood(1),W,.30),"stripe",blend(shotwood(1),W,.50),scale=.8)); slab(b,(0,2.60,.16),(3.6,.06,.16),felt(cr),None,.2); rickrack(b,2.50,.20,3.2,A)
    if k=="shop":
        table(b,w0,cotton(cr,"stripe",light_(A,.30),light_(A,.30),scale=1.6),"#FFF1DA"); scallop(b,-1.95,1.95,9,.835,.13,-1.44,[ca,ch],deep=.10); [ware(b,g,x,-.98,.86,i,.92) for i,x in enumerate((-.86,.88))] if not toy else None
        for i,z in enumerate((2.02,3.02)): [shelf(b,q*1.16,1.75,z,.50,w0,satin(cr),4.55) for q in(-1,1)]; [ware(b,g,x,1.68,z+.045,j+i*4,1.18) for j,x in enumerate((-1.38,-.95,.95,1.38))]
        slab(b,(0,1.55,4.44),(2.4,.40,.07),w1,None); scallop(b,-2.1,2.1,10,4.44,.24,1.18,[felt(A),felt(cr)],deep=.12,pom=yarn(H),slope=.10); flags(b,(-1.9,2.3,3.92),(1.9,2.3,3.92),9,.34,[ca,ch,cc],.21)
    elif k=="office":
        table(b,w0,felt(blend(cr,W,.35)),"#FFF1DA"); [(slab(b,(x,-1.34,.44),(.42,.03,.25),felt(cr),A,.2),buttonpart(b,button_(H),thread(D),(x,-1.39,.52),.05,(0,-1,0))) for x in(-.98,0,.98)]
        X=-.82 if not toy else -1.12; piece(b,boxline(.29,.20,.2,44),felt("#C3CADC"),(X,-1.02,1.045),.04,.012,A,(14,0,16),.075,.03,.009); piece(b,heart(.080),felt(A),(X+.005,-1.065,1.055),.02,.02,None,(14,0,16)); b.put(felt("#C3CADC"),put(cut(boxline(.30,.15,.24,30),.035,.006),(X-.04,-.87,.875),(88,0,16))); X=.90 if not toy else 1.10
        b.put(cotton(H,"dots",cr,scale=6),put(lathe([(.0,.0),(.105,.0),(.115,.03),(.115,.26),(.10,.265),(.095,.05),(.0,.04)],22),(X,-1.0,.86))); [(b.put(felt(c),ropes(np.array([[(X+u*.3,-1.0+v,.95),(X+u,-1.0+v,1.30+h)]]),.021,6,1)),b.put(felt("#F3D6A8"),ropes(np.array([[(X+u,-1.0+v,1.30+h),(X+u*1.12,-1.0+v,1.355+h)]]),[[.020,.004]],6,1))) for u,v,h,c in((-.07,.0,.02,A),(.0,.03,.07,"#59BDE6"),(.07,-.01,.0,H))]
        windowq(b,(1.03,2.55,3.22),.50,.62,cr,cotton(cr,"check",A,scale=4.2)); cactus(b,(.80,2.32,2.70),.10); hoop_(b,(-1.05,2.50,3.42),.52,light_(W,.8),shotwood(1)); sewnchart(b,(-1.05,2.42,3.42),1.12,A,H,D); shelf(b,-1.13,2.20,2.18,.56,w0); [ware(b,g,x,2.15,2.225,i+1,1.15) for i,x in enumerate((-1.36,-.92))]; shelf(b,1.13,2.20,2.02,.56,w0); [ware(b,("books","boxes")[i],x,2.15,2.065,i+1,1.05) for i,x in enumerate((.95,1.36))]
        buttonpart(b,button_(H),thread(D),(0,2.55,4.12),.28,(0,-1,0)); [b.put(thread(D),ropes(np.array([[(0,2.44,4.12),(math.sin(a)*l,2.44,4.12+math.cos(a)*l)]]),r,6)) for a,l,r in((.9,.20,.016),(-.7,.14,.020))]
    elif k=="home":
        F=[light_(blend(D,A,.45),.16),light_(A,.34),light_(H,.22)]; pr=("dots","buti","check"); fm=[cotton(c,p,light_(c,.35),light_(c,.6),scale=2.2) for c,p in zip(F,pr)]; [slab(b,(x,1.22,1.28),(.70,.30,.72),fm[i],"#FFF1DA",.34,(-6,0,0),30,14) for i,x in enumerate((-1.36,0,1.36))]; [slab(b,(x,.78,.52),(.70,.52,.24),fm[(i+1)%3],"#FFF1DA",.34,None,30,12) for i,x in enumerate((-1.36,0,1.36))]; slab(b,(0,.80,.16),(2.1,.50,.17),fm[0],None,.2)
        [buttonpart(b,button_(H),thread(D),(x,.90,1.36),.060,(0,-1,.12)) for x in(-1.36,0,1.36)]; slab(b,(-1.02,.62,1.10),(.31,.13,.30),cotton(H,"ambi",A,D,scale=2.4),"#FFF7EA",.42,(-14,-10,0)); slab(b,(1.04,.62,1.10),(.31,.13,.30),cotton(cr,"zig",A,H,scale=2.4),A,.42,(-14,12,0))
        windowq(b,(-1.03,2.55,3.32),.50,.64,cr,cotton(cr,"buti",A,H,scale=2.6)); [ware(b,g,x,2.32,2.70,i,.92) for i,x in enumerate((-1.24,-.84))]; hoop_(b,(1.02,2.50,3.62),.40,light_(W,.8),shotwood(1)); Hh=held("house",A,9.); [b.put(m,(p[0]*(.95,.25,.95)+np.array([1.02,2.44,3.56]),)+tuple(p[1:])) for m,L in Hh.d.values() for p,_ in L]
        b.put(w1,ropes(np.array([[(1.36,1.75,.1),(1.36,1.75,2.40)]]),.030,8)); a=TAU*np.arange(40)/40; R=np.array([(.36,2.30),(.33,2.45),(.25,2.72),(.20,2.86)]); f=1+.035*np.cos(a*20); b.put(plain("shade","#FFE2A8",.9,0,0,.55),net(np.stack([1.36+R[:,:1]*np.cos(a)*f,1.75+R[:,:1]*np.sin(a)*f,np.broadcast_to(R[:,1:],(4,40))],-1))); [b.put(yarn(A if i%2 else H),put(pad((.036,)*3,U=10,R=7),(1.36+.37*math.cos(v),1.75+.37*math.sin(v),2.27))) for i,v in enumerate(np.linspace(PI,TAU,9))]
        rug(b,(0,-.25,.02),1.55,.75,[A,cr,H,cr]); b.put(felt(shotwood(0)),put(lathe([(.0,.0),(.24,.0),(.30,.10),(.32,.26),(.29,.27),(.26,.10),(.0,.08)],24),(-1.05,-.30,.0))); yarnball(b,(-1.14,-.32,.30),.17,A); yarnball(b,(-.92,-.24,.29),.15,H); yarnball(b,(-1.02,-.12,.42),.13,"#8FC7B5"); b.put(plain("needle","#E8B878",.4,.4),dash([(-1.30,-.30,.62),(-.88,-.36,.66)],[(-1.0,-.30,.26),(-1.18,-.28,.26)],.014))
    elif k=="street":
        G=[blend("#A9D08E",W,.22),blend("#86BC74",H,.08),blend("#6FAE68",H,.05)]; hill(b,[(-3.6,1.5),(-2.2,2.0),(-1.0,2.22),(.2,1.72),(1.3,1.95),(2.4,2.45),(3.6,2.1)],2.45,G[0],light_(G[0],.6)); hill(b,[(-3.6,1.25),(-2.3,1.10),(-1.0,1.28),(.3,1.05),(1.4,1.42),(2.6,1.3),(3.6,1.0)],1.75,G[1],light_(G[1],.6))
        [house_(b,(x,y,z),w,h,c,r,i) for i,(x,y,z,w,h,c,r) in enumerate(((-1.33,2.15,1.62,.62,.98,cr,A),(-.66,2.25,1.75,.50,.66,H,D),(.72,2.2,1.38,.58,.86,light_(A,.35),D),(1.38,2.1,1.52,.62,1.15,cr,H)))]; tree_(b,(1.05,1.60,1.20),.92,"#4F9E55"); tree_(b,(-.60,2.0,1.45),.62,"#6CBF5B",1)
        floor_(b,cotton(G[2],"plus",light_(G[2],.28),scale=1.6),y1=1.8); t=np.linspace(0,1,24); cx=.35*np.sin(t*3.0)*t+.18*t; yy=-3.2+4.95*t; wd=.62-.30*t; v=np.linspace(-1,1,5)[:,None]; P=np.stack(np.broadcast_arrays(cx+v*wd,yy,.012+0*t),-1); b.put(felt(blend("#8F88A8",W,.35)),net(P,np.stack([P[...,0],P[...,1]],-1),False)); b.put(thread("#FFFFFF"),running(np.stack([cx,yy,0*t+.022],-1),.24,.018)); [b.put(satin(cr),ropes(np.stack([cx+q*wd,yy,0*t+.018],-1)[None],.022,5)) for q in(-1,1)]
        c=(-1.12,.62); slab(b,(c[0],c[1],.66),(.46,.27,.15),ca,"#FFF7EA",.2); [buttonpart(b,button_(D),thread(H),(c[0]+q*.26,c[1]-.30,.30),.235,(0,-1,0)) for q in(-1,1)]; [b.put(w1,ropes(np.array([[(c[0]+q*.42,c[1]-.20,.80),(c[0]+q*.42,c[1]-.20,1.92)]]),.022,6)) for q in(-1,1)]; [ware(b,g,c[0]+q*.21,c[1]-.02,.81,i,1.08) for i,q in enumerate((-1,1))]; slab(b,(c[0],c[1]-.02,1.98),(.52,.30,.05),felt(cr),None); scallop(b,c[0]-.54,c[0]+.54,6,2.0,.09,c[1]-.33,[felt(A),felt(cr)],deep=.06)
        hang(s,(-.95,1.5,3.80),lambda q:cloud_(q,1.0),2.2,0.); hang(s,(1.10,2.0,3.42),lambda q:cloud_(q,.72),2.6,1.7); r=np.linspace(0,TAU,15)[:-1]; hang(s,(.60,2.3,4.10),lambda q:(buttonpart(q,button_("#FFC93C"),thread("#FFF7EA"),(0,0,0),.36,(0,-1,0)),q.put(thread("#FFC93C"),dash(np.stack([np.cos(r)*.42,0*r,np.sin(r)*.42],-1),np.stack([np.cos(r)*.54,0*r,np.sin(r)*.54],-1),.024))),1.6,3.1)
    else: # workshop
        table(b,w0,cotton(light_(D,.10),"dots",light_(D,.28),scale=2.2),"#FFF1DA"); u=np.linspace(0,1,14)[:,None]; v=np.linspace(-1,1,3)[None]; P=np.stack(np.broadcast_arrays(-.34+v*.055+.05*np.sin(u*4),np.where(u<.35,-.70-u*2.10,-1.445),np.where(u<.35,.868,.868-(u-.35)*1.05)),-1); b.put(satin("#FFD24A"),net(np.concatenate([P,P[::-1]+(0,.004,-.006)]),None,False)); b.put(thread("#3A2B45"),dash(P[5:,1]+(-.052,-.006,.0),P[5:,1]+(-.004,-.006,.0),.0055))
        machine_(b,(.90 if not toy else 1.22,-.98,.86),.78); tomato(b,(-.72 if not toy else -1.0,-1.05,.86),.145); spool(b,(-.98,-.96,1.02),.10,.16,A) if not toy else None
        piece(b,boxline(1.92,.80,.08,60),felt(blend(shotwood(0),W,.45)),(0,2.60,3.72),.07,.01,"#FFF7EA",None,.13,.05,.012); X=[(x,z) for x in np.arange(-1.7,1.71,.20) for z in np.arange(3.06,4.45,.20)]; b.put(plain("hole",dark_(blend(shotwood(0),W,.45),.42),.9),ropes(np.array([[(x,2.545,z),(x,2.550,z)] for x,z in X]),.017,6,1)); [tool_(b,t,(x,2.50,z),sc) for t,x,z,sc in(("hammer",-1.34,3.62,1.15),("scissors",-.86,3.66,1.12),("spanner",.90,3.62,1.15),("driver",1.36,3.66,1.15))]
        [shelf(b,q*1.16,2.18,2.12,.56,w0) for q in(-1,1)]; [ware(b,g,x,2.12,2.165,i,1.18) for i,x in enumerate((.94,1.38))]; [spool(b,(x,2.10,2.165+h),.115,h,c) for x,h,c in((-1.52,.17,H),(-1.25,.22,A),(-.96,.15,"#59BDE6"))]; flags(b,(-1.9,2.3,4.86),(1.9,2.3,4.86),9,.20,[ca,ch,cc],.19)
    b.make("set",s.root); return s
# ---------- light and camera ----------
WIDTH=dict(phone=.17,ring=.27,chat=.17,lockphone=.17,paper=.23,form=.23,report=.23,mail=.31,book=.24,key=.17,lock=.25,money=.32,bottle=.14,mega=.36,cup=.23,clock=.24,star=.28,chart=.31) # half of what a hand shows
def light(shot,w,h):
    sc=bpy.context.scene; R=sc.render; R.engine="BLENDER_EEVEE"; e=sc.eevee; e.taa_render_samples=12; e.use_raytracing=False; e.use_fast_gi=True; e.fast_gi_method="AMBIENT_OCCLUSION_ONLY"; e.fast_gi_distance=.9; e.shadow_ray_count=2; R.resolution_x=w; R.resolution_y=h; R.fps=FPS; R.use_persistent_data=True; sc.view_settings.view_transform="Standard"; sc.view_settings.look="None"; R.image_settings.file_format="PNG"; R.image_settings.compression=5
    wd=bpy.data.worlds.new("w"); sc.world=wd; bg=next(x for x in wd.node_tree.nodes if x.type=="BACKGROUND"); mo={"problem":((.74,.77,1.,1),.40,1780,(1,.89,.79)),"answer":((.86,.80,.97,1),.45,2080,(1,.90,.73))}.get(shot.get("mood"),((.80,.78,1.,1),.43,1980,(1,.90,.76))); bg.inputs[0].default_value=mo[0]; bg.inputs[1].default_value=mo[1]; wall=shot.get("wall","")
    if not wall: R.film_transparent=True; R.image_settings.color_mode="RGBA"
    elif not BUILT: backdrop(wall)
    key((-7.4,-7.6,9.2),.8,mo[2],mo[3]); area((4.6,-3.6,2.2),4,55,(.86,.80,1),shadow=False); area((3.0,6.4,5.0),2.0,270,(1,.88,.76),shadow=False)
    c=bpy.data.cameras.new("c"); q=bpy.data.objects.new("c",c); bpy.context.collection.objects.link(q); sc.camera=q
    if BUILT: c.dof.use_dof=True; c.dof.aperture_fstop=1.05; c.dof.focus_distance=7
    return q
def key(loc,size,power,col):
    area(loc,size,power,col); L=[o for o in bpy.data.objects if o.type=="LIGHT"][-1].data; L.shadow_filter_radius=4.; L.use_shadow_jitter=False
def backdrop(wall):
    """A length of cloth hung behind the dolls and running out on the floor."""
    k=np.linspace(0,1,16)*PI/2; pr=[(-14,0)]+[(1.4+2*math.sin(a),2-2*math.cos(a)) for a in k]+[(3.4,12)]; x=np.linspace(-14,14,3); P=np.array([[(a,y,z) for a in x] for y,z in pr]); d=np.r_[0,np.cumsum(np.hypot(*np.diff(np.array(pr),axis=0).T))]; b=Bag(); b.put(cotton(wall,"dots",light_(wall,.35),scale=1.6),net(P,np.stack(np.meshgrid(x,d),-1),False)); b.make("bg",None)
def view(cam,shot,people,cut,t):
    """The camera hangs like a pendulum: a slow swing to the side with a breath of roll, and it leans in a little during each part."""
    for e,a,p in SWAY: e.rotation_euler=(math.radians(a*.35*math.sin(t*.9+p+1)),math.radians(a*math.sin(t*1.15+p)),0)
    C=shot["cuts"]; i=max(k for k,c in enumerate(C) if c["t"]<=cut["t"]+1e-6); end=C[i+1]["t"] if i+1<len(C) else shot["n"]/FPS; u=min(1,max(0,(t-cut["t"])/max(.8,end-cut["t"]))); near=cut.get("near"); who=people[cut["who"]] if 0<=cut["who"]<len(people) else (people[0] if len(people)==1 else None); sw=math.sin(t*.62+shot["seed"])
    R=bpy.context.scene.render; w_,h_=R.resolution_x,R.resolution_y
    if who is None:
        c=people[0]["c"]; x,z,H,L=0,2.08,4.86+2*(GAP-.66),58
        if (c.soft or c.wool) and not c.thing: H=5.05; z=c.eyez*c.size-.09*H
        if any(p["c"].thing for p in people): H=5.45; z=2.05 if BUILT and PLACE in("shop","office","workshop") else 1.75
    else:
        c=who["c"]; k=c.size; f,pw=flow(who,t,lambda q:(1.,WIDTH.get("phone" if q.get("call") else q.get("prop"),.0)) if q.get("prop") or q.get("call") else (0.,0.),BODY); x=who["at"][0]; up=c.lift[2]
        lf,rt=c.reach; lf-=.26 if c.thing and near else 0; rt=max(lf,(rt+1.2*c.pk*pw)*f+lf*(1-f)) if pw>.02 else lf; W=lf+rt+.20 # from the head to the far side of what is shown
        if (c.soft or c.wool) and not c.thing: H=max((2.86 if near else 4.40) if c.soft else (2.62 if near else 4.25),W*h_/w_)*k; z=c.eyez*k-(.12 if near else .10)*H; x+=(rt-lf)/2*k*(1 if near else .5); L=78 if near else 60
        elif near: H=max(2.62 if not c.thing else 2.34,W*h_/w_)*k; z=(c.eyez-(.23 if c.thing else .38)-.10*(H/k-2.6))*k; x+=(rt-lf)/2*k; L=78
        else: H=(4.22 if not c.thing or up else 3.70)*k; z=(1.99 if not c.thing or up else 1.62)*k; H=max(H,W*h_/w_*k); x+=min(.14,(rt-lf)/2)*k; L=60
    H*=1.035-.045*ease(u); d=H*L/36; r=math.radians(4.2); cam.location=(x+.17*sw*d/7,-d*math.cos(r),z+d*math.sin(r)); q=(V((x+.02*sw,0,z))-cam.location).to_track_quat("-Z","Y").to_matrix(); cam.rotation_euler=(q@Matrix.Rotation(math.radians(.45*math.sin(t*.62+shot["seed"]-.9)),3,"Z")).to_euler(); cam.data.lens=L; cam.data.dof.focus_distance=d-.45 if cam.data.dof.use_dof else d
