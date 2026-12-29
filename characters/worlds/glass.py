"""World: glass and gold at night. Tall figures like blown perfume bottles; the liquid inside tells how they feel.

Everything is built once and only moved afterwards: lines, faces and liquid are meshes whose points are set anew for each picture."""
from stage import *
import kit, math, numpy as np
from mathutils.geometry import tessellate_polygon
TAU=2*math.pi; GAP=.63; TURN=10; SIDE=1.72
S={} # what belongs to this film: the shot, the materials made so far
# ---------- numbers ----------
A_=lambda *v:np.array(v,float)
unit=lambda a:a/np.maximum(1e-9,np.linalg.norm(a,axis=-1,keepdims=True))
def smooth(k): k=np.clip(k,0,1); return k*k*k*(k*(6*k-15)+10)
def mixc(a,b,k): return tuple(x+(y-x)*k for x,y in zip(a[:3],b[:3]))+(1,)
def lum(c): return .2126*c[0]+.7152*c[1]+.0722*c[2]
def tone(c,k): return tuple(min(1,max(0,v*k)) for v in c[:3])+(1,)
def lit(c,L):
    """The same colour as bright as L: so every brand gets a night, whatever colours it sends."""
    k=L/max(1e-4,lum(c)); v=[min(1.,x*k) for x in c[:3]]; g=max(0,L-lum(v)); return tuple(min(1.,x+g) for x in v)+(1,)
def rnd(*n): return (math.sin(sum(v*w for v,w in zip(n,(127.1,311.7,74.7))))*43758.5453)%1
def T(x=0,y=0,z=0,rx=0,ry=0,rz=0,s=1):
    """Where a part stands: place, turn in degrees, size as one number or three."""
    return Matrix.Translation((x,y,z))@Matrix.Rotation(math.radians(rz),4,"Z")@Matrix.Rotation(math.radians(ry),4,"Y")@Matrix.Rotation(math.radians(rx),4,"X")@Matrix.Diagonal((*(s if isinstance(s,(tuple,list)) else (s,)*3),1))
def curve(pts,n=8,loop=False):
    """A soft line through the points."""
    P=np.asarray(pts,float); N=len(P); i_=(lambda i:i%N) if loop else (lambda i:min(max(i,0),N-1)); t=(np.arange(n)/n)[:,None]; out=[]
    for i in range(N if loop else N-1):
        a,b,c,d=P[i_(i-1)],P[i_(i)],P[i_(i+1)],P[i_(i+2)]; out.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t**2+(3*b-a-3*c+d)*t**3))
    return np.concatenate(out+([] if loop else [P[-1:]]))
def bez(a,b,c,d,n=22): t=np.linspace(0,1,n)[:,None]; return (1-t)**3*a+3*t*(1-t)**2*b+3*t*t*(1-t)*c+t**3*d
# ---------- shapes: points, their normals, four-sided and three-sided faces ----------
def quads(a,b,loop=False,flip=False):
    i=np.arange(a-1)[:,None]*b; j=np.arange(b if loop else b-1)[None]; k=(j+1)%b; q=np.stack([i+j,i+k,i+k+b,i+j+b],-1).reshape(-1,4); return q[:,::-1] if flip else q
def tube(path,rad,res=8,up=None,flat=1,ends=True,loop=False):
    """A round line. up: one direction for all, or one for each point; flat below 1 makes it a ribbon that is thin along up."""
    P=np.asarray(path,float); n=len(P); R=np.array(np.broadcast_to(np.asarray(rad,float),(n,))); d=unit(np.roll(P,-1,0)-np.roll(P,1,0)) if loop else unit(np.gradient(P,axis=0))
    if up is None: # carried along the line, so that nothing twists
        u=A_(0,0,1) if abs(d[0][2])<.9 else A_(0,1,0); U=[]
        for q in d: u=u-q*(u@q); u=u/max(1e-9,math.sqrt(u@u)); U.append(u)
        U=np.array(U)
        if loop: # close the ring without a twist
            u=U[-1]-d[0]*(U[-1]@d[0]); u/=np.linalg.norm(u); w=math.atan2(np.cross(u,U[0])@d[0],u@U[0]); k=(np.arange(n)/n*w)[:,None]; U=U*np.cos(k)+np.cross(d,U)*np.sin(k)
    else: U=np.broadcast_to(np.asarray(up,float),P.shape)
    if ends and not loop:
        a=np.radians([88,55,25]); f=lambda p,q,r,s:(p+s*q*r*np.sin(a)[:,None],r*np.cos(a)); p0,r0=f(P[0],d[0],R[0],-1); p1,r1=f(P[-1],d[-1],R[-1],1)
        P=np.concatenate([p0,P,p1[::-1]]); R=np.concatenate([r0,R,r1[::-1]]); d=np.concatenate([d[:1]]*3+[d]+[d[-1:]]*3); U=np.concatenate([U[:1]]*3+[U]+[U[-1:]]*3)
    u=unit(U-d*(U*d).sum(1,keepdims=True)); b=np.cross(d,u); w=np.arange(res)*TAU/res; c,s=np.cos(w)[None,:,None],np.sin(w)[None,:,None]
    X=P[:,None]+(u[:,None]*c*flat+b[:,None]*s)*R[:,None,None]; N=unit(u[:,None]*c+b[:,None]*s*flat) if flat!=1 else u[:,None]*c+b[:,None]*s; q=quads(len(P)+(1 if loop else 0),res,True)
    return X.reshape(-1,3),N.reshape(-1,3),q%(len(P)*res) if loop else q,None
def lathe(prof,seg=40,sy=1,sharp=38):
    """A turned form from radius and height, going up. Corners stay crisp, the rest is soft."""
    P=np.asarray(prof,float); d=unit(np.diff(P,axis=0)); rows=[]; n=len(P); nm=lambda q:A_(q[1],-q[0])
    for i in range(n):
        a,b=d[max(0,i-1)],d[min(n-2,i)]
        if 0<i<n-1 and math.degrees(math.acos(max(-1,min(1,a@b))))>sharp: rows+=[(P[i],nm(a),0),(P[i],nm(b),1)]
        else: rows.append((P[i],unit(nm(a)+nm(b)),1))
    w=np.arange(seg)*TAU/seg; c,s=np.cos(w),np.sin(w); R=np.array([r[0] for r in rows]); M=np.array([r[1] for r in rows])
    X=np.stack([R[:,:1]*c,R[:,:1]*s*sy,np.broadcast_to(R[:,1:],(len(R),seg))],-1); N=unit(np.stack([M[:,:1]*c,M[:,:1]*s/sy,np.broadcast_to(M[:,1:],(len(R),seg))],-1))
    q=quads(len(R),seg,True); keep=np.repeat(np.array([rows[i][2] for i in range(len(rows)-1)],bool),seg); return X.reshape(-1,3),N.reshape(-1,3),q[keep],None
def ball(r=1,seg=(20,12)):
    r=np.array(r if isinstance(r,(tuple,list)) else (r,)*3,float); f=np.linspace(-math.pi/2+1e-3,math.pi/2-1e-3,seg[1]+1)[:,None]; w=(np.arange(seg[0])*TAU/seg[0])[None]; u=np.stack([np.cos(f)*np.cos(w),np.cos(f)*np.sin(w),np.sin(f)*np.ones_like(w)],-1).reshape(-1,3)
    return u*r,unit(u/r),quads(seg[1]+1,seg[0],True),None
def rbox(h,r=.02,seg=2):
    """A box with round edges. h: half its size."""
    h=np.array(h,float); r=min(r,*(h*.999)); a=np.linspace(0,math.pi/2,seg+1); lat=np.concatenate([a-math.pi/2,a]); up=np.repeat([-1,1],seg+1); lon=np.concatenate([a+math.pi/2*k for k in range(4)]); cx=np.repeat([1,-1,-1,1],seg+1); cy=np.repeat([1,1,-1,-1],seg+1)
    N=np.stack([np.cos(lat)[:,None]*np.cos(lon),np.cos(lat)[:,None]*np.sin(lon),np.broadcast_to(np.sin(lat)[:,None],(len(lat),len(lon)))],-1); C=np.stack(np.broadcast_arrays(cx[None]*(h[0]-r),cy[None]*(h[1]-r),up[:,None]*(h[2]-r)),-1); m=len(lon); s=seg+1; b=(len(lat)-1)*m
    return (C+N*r).reshape(-1,3),N.reshape(-1,3),np.concatenate([quads(len(lat),m,True),[[3*s,2*s,s,0],[b,b+s,b+2*s,b+3*s]]]),None
def plate(line,d=.02,r=.008):
    """A flat shape with a soft edge, its front to the camera. line: x and z of the outline, counter-clockwise seen from the front."""
    L=np.asarray(line,float); n=len(L); L=L[::-1] if (L[:,0]*np.roll(L[:,1],-1)-np.roll(L[:,0],-1)*L[:,1]).sum()<0 else L; e=unit(np.roll(L,-1,0)-L); m=np.stack([e[:,1],-e[:,0]],1); p=np.roll(m,1,0); s=unit(m+p); s/=np.maximum(.45,(s*m).sum(1))[:,None]; soft=((m*p).sum(1)>.8)[:,None]; na=np.where(soft,unit(m+p),m); nb=np.roll(np.where(soft,unit(m+p),p),-1,0)
    I=L-s*r; ring=lambda Q,y:np.stack([Q[:,0],np.full(n,y),Q[:,1]],1); P=[ring(I,-d),ring(I,d)]; N=[np.tile([0,-1,0],(n,1)),np.tile([0,1,0],(n,1))]; n3=lambda q:np.stack([q[:,0],np.zeros(n),q[:,1]],1); J=np.roll(L,-1,0)
    P+=[ring(L,-d+r),ring(J,-d+r),ring(L,d-r),ring(J,d-r)]; N+=[n3(na),n3(nb),n3(na),n3(nb)]; i=np.arange(n); k=(i+1)%n; f=lambda j:j*n+i
    Q=np.concatenate([np.stack([f(2),f(3),n*0+k,n*0+i],1),np.stack([f(4),f(5),f(3),f(2)],1),np.stack([n+i,n+k,f(5),f(4)],1)]); tr=np.array(tessellate_polygon([[V((x,z,0)) for x,z in I]]))
    a,b,c=I[tr[:,0]],I[tr[:,1]],I[tr[:,2]]; bad=((b-a)[:,0]*(c-a)[:,1]-(b-a)[:,1]*(c-a)[:,0])<0; tr[bad]=tr[bad][:,::-1]; return np.concatenate(P),np.concatenate(N),Q,np.concatenate([tr,tr[:,::-1]+n])
def sheet(P,loop=False,flip=False):
    """A surface through rows of points."""
    P=np.asarray(P,float); a,b=P.shape[:2]; du=np.gradient(P,axis=0); dv=(np.roll(P,-1,1)-np.roll(P,1,1)) if loop else np.gradient(P,axis=1); N=unit(np.cross(dv,du)); return P.reshape(-1,3),(-N if flip else N).reshape(-1,3),quads(a,b,loop,flip),None
def ngon(r,n,w=0,x=0,z=0): a=np.arange(n)*TAU/n+math.radians(w); return np.stack([x+r*np.cos(a),z+r*np.sin(a)],1)
def rrect(w,h,r=.03,k=4,x=0,z=0): a=np.linspace(0,math.pi/2,k+1); return np.concatenate([np.stack([x+sx*(w-r)+r*np.cos(a+q),z+sz*(h-r)+r*np.sin(a+q)],1) for sx,sz,q in((1,1,0),(-1,1,math.pi/2),(-1,-1,math.pi),(1,-1,1.5*math.pi))])
class Part:
    """Collects many shapes into one thing with a few materials."""
    def __init__(s): s.P,s.N,s.Q,s.T,s.mq,s.mt,s.C,s.mats,s.n=[],[],[],[],[],[],[],[],0
    def add(s,g,m,M=None,col=None):
        P,N,Q,Tr=g
        if m not in s.mats: s.mats.append(m)
        k=s.mats.index(m)
        if M is not None:
            a=np.array(M); r=a[:3,:3]; P=P@r.T+a[:3,3]; N=unit(N@np.linalg.inv(r))
            if np.linalg.det(r)<0: Q=Q[:,::-1]; Tr=None if Tr is None else Tr[:,::-1]
        s.P.append(P); s.N.append(N); s.Q.append(Q+s.n); s.mq.append(np.full(len(Q),k)); s.C.append(np.broadcast_to(np.asarray((1,1,1,0) if col is None else col,float),(len(P),4)))
        if Tr is not None: s.T.append(Tr+s.n); s.mt.append(np.full(len(Tr),k))
        s.n+=len(P); return s
    def obj(s,name,parent=None,live=False,at=None):
        if not s.P: return None
        P=np.concatenate(s.P); Q=np.concatenate(s.Q); T3=np.concatenate(s.T) if s.T else np.zeros((0,3),int); me=bpy.data.meshes.new(name); me.vertices.add(len(P)); me.vertices.foreach_set("co",P.astype("f4").ravel()); me.loops.add(Q.size+T3.size); me.loops.foreach_set("vertex_index",np.concatenate([Q.ravel(),T3.ravel()]).astype("i4"))
        me.polygons.add(len(Q)+len(T3)); me.polygons.foreach_set("loop_start",np.concatenate([np.arange(len(Q))*4,Q.size+np.arange(len(T3))*3]).astype("i4")); me.polygons.foreach_set("material_index",np.concatenate(s.mq+s.mt).astype("i4")); me.polygons.foreach_set("use_smooth",np.ones(len(Q)+len(T3),bool)); [me.materials.append(m) for m in s.mats]
        me.update(calc_edges=True); C=np.concatenate(s.C)
        if (C!=C[0]).any() or C[0][3]: a=me.color_attributes.new("Col","FLOAT_COLOR","POINT"); a.data.foreach_set("color",C.astype("f4").ravel())
        if not live: me.normals_split_custom_set_from_vertices(np.concatenate(s.N).tolist())
        o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); o.parent=parent; o.color=(1,1,1,0)
        if at is not None: o.matrix_basis=at
        return o
def live(c,key,parts,parent):
    """Shapes that change: made the first time, later only their points are moved."""
    o=c.live.get(key)
    if o is None:
        q=Part(); [q.add(g,m) for g,m in parts]; o=c.live[key]=q.obj(key,parent,True); return o
    o.data.vertices.foreach_set("co",np.concatenate([g[0] for g,m in parts]).astype("f4").ravel()); o.data.update(); return o
# ---------- what things are made of ----------
class Sh:
    """Writes a material as a small formula."""
    def __init__(s,name,blend=False):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear(); s.out=s.t.nodes.new("ShaderNodeOutputMaterial")
        if blend: s.m.surface_render_method="BLENDED"; s.m.show_transparent_back=False
    def node(s,kind,sock={},**props):
        n=s.t.nodes.new("ShaderNode"+kind)
        for k,v in props.items(): setattr(n,k,v)
        for k,v in sock.items(): s.set(n.inputs[k],v)
        return n
    def set(s,i,v):
        if isinstance(v,bpy.types.NodeSocket): s.t.links.new(v,i)
        else: i.default_value=v
    def f(s,op,a,b=0.,c=0.,clamp=False):
        n=s.t.nodes.new("ShaderNodeMath"); n.operation=op; n.use_clamp=clamp
        for i,v in zip(n.inputs,(a,b,c)): s.set(i,v)
        return n.outputs[0]
    def mix(s,a,b,k,kind="MIX"):
        n=s.t.nodes.new("ShaderNodeMix"); n.data_type="RGBA"; n.blend_type=kind; s.set(n.inputs[0],k); s.set(n.inputs[6],a); s.set(n.inputs[7],b); return n.outputs[2]
    def ramp(s,v,a,b,x=0.,y=1.,soft=True): return s.node("MapRange",{"Value":v,"From Min":a,"From Max":b,"To Min":x,"To Max":y},interpolation_type="SMOOTHSTEP" if soft else "LINEAR").outputs[0]
    def add(s,a,b): n=s.t.nodes.new("ShaderNodeAddShader"); s.t.links.new(a,n.inputs[0]); s.t.links.new(b,n.inputs[1]); return n.outputs[0]
    def over(s,a,b,k): n=s.t.nodes.new("ShaderNodeMixShader"); s.set(n.inputs[0],k); s.t.links.new(a,n.inputs[1]); s.t.links.new(b,n.inputs[2]); return n.outputs[0]
    def edge(s,p=1.): f=s.node("LayerWeight",{"Blend":.5}).outputs["Facing"]; return s.f("POWER",f,p) if p!=1 else f
    def xyz(s,what="Object"): return s.node("SeparateXYZ",{"Vector":s.node("TexCoord").outputs[what]}).outputs
    def bsdf(s,c,rough=.3,glow=None,k=0.,metal=0.,coat=0.,spec=.5): return s.node("BsdfPrincipled",{"Base Color":c,"Roughness":rough,"Metallic":metal,"Coat Weight":coat,"Coat Roughness":.08,"Specular IOR Level":spec,"Emission Color":c if glow is None else glow,"Emission Strength":k}).outputs[0]
    def done(s,x): s.t.links.new(x,s.out.inputs[0]); return s.m
def once(name):
    """Each material is made one time for a film."""
    def wrap(f):
        def g(*a):
            k=(name,)+a
            if k not in S["m"]: S["m"][k]=f(Sh(name,name in BLEND),*a)
            return S["m"][k]
        return g
    return wrap
BLEND=("clear","tint","halo","bubble")
@once("clear")
def m_clear(s,c="#F6E9F2"):
    """Blown glass by hand: see-through in the middle, a mirror and a bright line at the edge."""
    e=s.edge(); tr=s.node("BsdfTransparent",{"Color":rgb(c)}).outputs[0]; gl=s.node("BsdfAnisotropic",{"Color":(1,1,1,1),"Roughness":.06}).outputs[0]; em=s.node("Emission",{"Color":mixc(rgb(c),rgb(S["pal"][1]),.35),"Strength":s.f("MULTIPLY",s.f("POWER",e,5.),.5)}).outputs[0]
    return s.done(s.add(s.over(tr,gl,s.f("ADD",s.f("MULTIPLY",s.f("POWER",e,3.),.72),.05,clamp=True)),em))
@once("tint")
def m_tint(s,c,k=.55):
    """Coloured glass for drapes and leaves."""
    q=rgb(c); e=s.edge(); body=s.bsdf(q,.12,mixc(q,(1,1,1),.12),s.f("ADD",.22,s.f("MULTIPLY",s.f("POWER",e,2.),.9)),coat=1.); return s.done(s.over(s.node("BsdfTransparent").outputs[0],body,s.f("ADD",k,s.f("MULTIPLY",s.f("POWER",e,1.5),1-k),clamp=True)))
@once("liquid")
def m_liquid(s):
    """Lit from behind: bright in the middle, deep at the edge. Colour and glow come from the object."""
    i=s.node("ObjectInfo"); c=i.outputs["Color"]; e=s.edge(); z=s.xyz()[2]; deep=s.mix(s.node("Gamma",{"Color":c,"Gamma":1.9}).outputs[0],(0,0,0,1),.45); hot=s.mix(s.mix(c,(2.1,2.0,1.9,1),1.,"MULTIPLY"),(1,.82,.6,1),.07)
    q=s.mix(s.mix(hot,c,s.ramp(e,.05,.4)),deep,s.ramp(e,.32,.95)); g=s.f("MULTIPLY",i.outputs["Alpha"],s.ramp(z,0.,1.75,1.05,.42)); return s.done(s.bsdf(s.mix(deep,c,.25),.1,q,g,coat=.7))
@once("gold")
def m_gold(s,rough=.2,k=.13):
    g=(1.,.69,.33,1); return s.done(s.bsdf(g,rough,(1.,.56,.2,1),k,metal=1.))
@once("pearl")
def m_pearl(s,c):
    """Skin as warm pearl, with a blush that lies in the points of the mesh."""
    q=rgb(c); a=s.node("VertexColor",layer_name="Col"); b=s.mix(q,s.node("ObjectInfo").outputs["Color"],s.f("MULTIPLY",a.outputs["Alpha"],s.node("ObjectInfo").outputs["Alpha"])); e=s.edge()
    return s.done(s.bsdf(b,.34,s.mix(b,(1,.72,.5,1),.18),s.f("ADD",.13,s.f("MULTIPLY",s.f("POWER",e,2.6),.6)),coat=.75))
@once("hair")
def m_hair(s,c):
    """Sculpted smoked glass: dark inside, light in the thin edge."""
    q=rgb(c); up=mixc(q,rgb("#B98A66"),.34) if lum(q)<.3 else q; e=s.edge(); return s.done(s.bsdf(mixc(q,up,.18),.16,up,s.f("ADD",.05 if lum(q)<.3 else .16,s.f("MULTIPLY",s.f("POWER",e,2.2),.62)),coat=1.))
@once("enamel")
def m_enamel(s,c,k=.16): q=rgb(c); return s.done(s.bsdf(q,.2,q,s.f("ADD",k,s.f("MULTIPLY",s.edge(3.),.35)),coat=1.))
@once("ivory")
def m_ivory(s,c="#FFF6E8",k=.42): return s.done(s.bsdf(rgb(c),.3,rgb(c),k,coat=.6))
@once("ink")
def m_ink(s,c="#1A0F16",rough=.45): return s.done(s.bsdf(rgb(c),rough,rgb(c),.3,spec=.25))
@once("paint")
def m_paint(s,k=1.): return s.done(s.node("Emission",{"Color":s.node("VertexColor",layer_name="Col").outputs["Color"],"Strength":k}).outputs[0])
@once("halo")
def m_halo(s,c,k=1.):
    """A soft shine around a lamp: light that is only added."""
    u=s.node("VectorMath",{0:s.node("TexCoord").outputs["Object"]},operation="LENGTH").outputs["Value"]; f=s.f("POWER",s.ramp(u,1.,0.),2.); return s.done(s.add(s.node("BsdfTransparent").outputs[0],s.node("Emission",{"Color":rgb(c),"Strength":s.f("MULTIPLY",f,k)}).outputs[0]))
@once("marble")
def m_marble(s,c,v):
    n=s.node("TexNoise",{"Vector":s.node("TexCoord").outputs["Object"],"Scale":1.7,"Detail":3.5,"Distortion":2.2}).outputs[0]; d=s.f("ABSOLUTE",s.f("SUBTRACT",n,.5)); return s.done(s.bsdf(s.mix(rgb(v),rgb(c),s.ramp(d,.001,.011)),.16,rgb(c),.35,coat=.8))
@once("velvet")
def m_velvet(s,c): q=rgb(c); return s.done(s.bsdf(tone(q,.75),.7,q,s.f("ADD",.05,s.f("MULTIPLY",s.edge(2.),.42)),spec=.2))
@once("body")
def m_body(s,c,k=.24):
    """Enamel of a living thing; the feeling tints it (colour and strength of the object)."""
    q=rgb(c); i=s.node("ObjectInfo"); b=s.mix(q,i.outputs["Color"],i.outputs["Alpha"]); return s.done(s.bsdf(b,.2,s.mix(b,(1,.92,.85,1),.15),s.f("ADD",k,s.f("MULTIPLY",s.edge(3.),.40)),coat=1.))
@once("porcelain")
def m_porc(s,c):
    """Glazed porcelain; a painted blush lies in the points of the mesh."""
    q=rgb(c); a=s.node("VertexColor",layer_name="Col"); i=s.node("ObjectInfo"); b=s.mix(q,i.outputs["Color"],s.f("MULTIPLY",a.outputs["Alpha"],i.outputs["Alpha"])); return s.done(s.bsdf(b,.17,s.mix(b,(1,.9,.8,1),.22),s.f("ADD",.12,s.f("MULTIPLY",s.edge(3.),.42)),coat=1.,spec=.7))
@once("glaze")
def m_glaze(s,c):
    """Hair of a porcelain head: dark glaze that runs thin along brush strokes."""
    q=rgb(c); up=mixc(q,rgb("#C08A5A"),.45) if lum(q)<.3 else mixc(q,(1,1,1),.3); P=s.node("Mapping",{"Vector":s.node("TexCoord").outputs["Object"],"Scale":(9.,9.,1.6)}).outputs[0]; n=s.node("TexNoise",{"Vector":P,"Scale":2.2,"Detail":2.}).outputs[0]; return s.done(s.bsdf(s.mix(q,up,s.f("MULTIPLY",s.ramp(n,.45,.75),.55)),.13,up,s.f("ADD",.04 if lum(q)<.3 else .14,s.f("MULTIPLY",s.edge(3.),.35)),coat=1.))
@once("seam")
def m_seam(s):
    """Gold in the mended cracks; it lights up with the feeling."""
    i=s.node("ObjectInfo"); return s.done(s.bsdf((1.,.69,.33,1),.25,s.mix((1.,.56,.2,1),i.outputs["Color"],i.outputs["Alpha"]),s.f("ADD",.25,s.f("MULTIPLY",i.outputs["Alpha"],1.9)),metal=1.))
@once("opal")
def m_opal(s,c,level=False,k=1.):
    """Glass with swirls and a light behind it. The object tints it; with level the light stands only as high as the feeling lets it (its index)."""
    q=rgb(c); i=s.node("ObjectInfo"); X=s.node("TexCoord").outputs["Object"]; n=s.node("TexNoise",{"Vector":X,"Scale":3.4,"Detail":2.5,"Distortion":2.4}).outputs[0]; m_=max(q[:3]); hi=mixc(tone(q,min(1.55,.95/max(.05,m_))),(1,.90,.70,1),.07); b=s.mix(tone(q,.52),hi,s.ramp(n,.28,.72)); L=s.node("RGBToBW",{"Color":b}).outputs[0]; tn=s.node("VectorMath",{0:i.outputs["Color"],1:s.node("CombineXYZ",{"X":L,"Y":L,"Z":L}).outputs[0]},operation="MULTIPLY").outputs[0]; b=s.mix(b,tn,i.outputs["Alpha"]); g=.80*k
    if level: z=s.xyz()[2]; top=s.f("MULTIPLY",s.f("DIVIDE",i.outputs["Object Index"],1000.),2.05); w=s.f("MULTIPLY",s.f("SUBTRACT",n,.5),.25); g=s.f("MULTIPLY",s.ramp(s.f("SUBTRACT",s.f("ADD",z,w),top),.16,-.16,.26,1.),1.05*k)
    return s.done(s.bsdf(s.mix(b,(0,0,0,1),.55),.12,b,s.f("ADD",g,s.f("MULTIPLY",s.edge(3.),.25)),coat=1.))
@once("lens")
def m_lens(s,c):
    """A lens in the colour of the skin, light behind its middle."""
    q=rgb(c); a=s.node("VertexColor",layer_name="Col"); i=s.node("ObjectInfo"); e=s.edge(); b=s.mix(q,i.outputs["Color"],s.f("MULTIPLY",a.outputs["Alpha"],i.outputs["Alpha"])); return s.done(s.bsdf(s.mix(b,(0,0,0,1),.35),.14,s.mix(s.mix(b,(1,.80,.55,1),.16),s.mix(b,(.30,.06,.02,1),.45),s.ramp(e,.15,.95)),.62,coat=1.))
@once("bubble")
def m_bubble(s):
    """A soap bubble: only its edge shines, in the colours of the brand."""
    e=s.edge(); a,b=rgb(S["pal"][0]),rgb(S["pal"][1]); z=s.xyz("Normal")[2]; c=s.mix(mixc(a,(1,1,1),.35),mixc(b,(1,1,1),.35),s.ramp(z,-.6,.7)); gl=s.node("BsdfAnisotropic",{"Color":(1,1,1,1),"Roughness":.05}).outputs[0]; return s.done(s.add(s.over(s.node("BsdfTransparent").outputs[0],gl,s.f("ADD",.05,s.f("MULTIPLY",s.f("POWER",e,3.),.5))),s.node("Emission",{"Color":c,"Strength":s.f("MULTIPLY",s.f("POWER",e,2.2),.95)}).outputs[0]))
@once("glow")
def m_glow(s,c,k=1.): return s.done(s.node("Emission",{"Color":rgb(c),"Strength":k}).outputs[0])
# ---------- the head ----------
class Skull:
    """An egg that narrows to the chin. w, d, h: half its size, sq: how square. Things bring their own roundness (e) and narrowing (form)."""
    def __init__(s,w,d,h,sq=0,chin=.24,e=None,form=None): s.w,s.d,s.h,s.sq,s.chin,s.form,s.own,s.dz=w,d,h,sq,chin,form,bool(e),0.; s.e1,s.e2=e or (2+.7*sq,2+1.3*sq)
    def k(s,v):
        if s.form: return s.form(np.asarray(v,float))
        u=np.clip(-v,0,1); return 1-s.chin*(1-.55*s.sq)*u*u*(1.6-.6*u)+.03*np.clip(v,0,1)
    def pt(s,ang,lat,grow=0):
        """ang: 0 is the face, 90 its left ear (right in the picture); lat: -90 to 90. grow lifts it off the skin."""
        a,f=np.radians(ang),np.radians(lat); p=lambda v,e:np.sign(v)*np.abs(v)**(2/e); sv=p(np.sin(f),s.e1); cv=np.abs(np.cos(f))**(2/s.e1); k=s.k(sv); return np.stack(np.broadcast_arrays((s.w*k+grow)*cv*p(np.sin(a),s.e2),-(s.d*k+grow)*cv*p(np.cos(a),s.e2),(s.h+grow)*sv),-1)
    def front(s,x,z,push=0):
        x,z=np.broadcast_arrays(np.asarray(x,float),np.asarray(z,float)+s.dz); v=np.clip(z/s.h,-1,1); cv=np.maximum(1e-4,1-np.abs(v)**s.e1)**(1/s.e1); k=s.k(v); u=np.clip(np.abs(x)/(s.w*k*cv),0,1); y=-s.d*k*cv*(1-u**s.e2)**(1/s.e2); P=np.stack([x,y,z],-1); return P+s.nor(P)*(np.asarray(push,float)[...,None] if np.ndim(push) else push)
    def nor(s,P):
        if not s.own: return unit(P/A_(s.w**2,s.d**2,s.h**2))
        a=np.minimum(1.2,np.abs(P)/A_(s.w,s.d,s.h)); k=np.maximum(.3,s.k(np.clip(P[...,2]/s.h,-1,1))); x,y,z=a[...,0]/k,a[...,1]/k,a[...,2]; r=np.maximum(1e-6,x**s.e2+y**s.e2)**(s.e1/s.e2-1); return unit(np.sign(P)*np.stack([r*x**(s.e2-1)/s.w,r*y**(s.e2-1)/s.d,z**(s.e1-1)/s.h],-1)+A_(0,-1e-5,0))
    def lat(s,z): v=np.clip(np.asarray(z,float)/s.h,-1,1); return np.degrees(np.arcsin(np.sign(v)*np.abs(v)**(s.e1/2)))
    def mesh(s,U=56,W=36): f=np.linspace(-89.5,89.5,W+1)[:,None]; P=s.pt(np.arange(U)[None]*360/U,f); return sheet(P,True)
def line(sk,x,z,rad,push=.004,res=7,flat=1): P=sk.front(x,z,push); return tube(P,rad,res,sk.nor(P),flat)
def skin_patch(sk,x,up,lo,rows,push): j=np.linspace(0,1,rows+1)[:,None]; return sheet(sk.front(np.broadcast_to(x,(rows+1,len(x))),lo*(1-j)+up*j,push))
# feelings as numbers; between two of them everything glides
def F(brow,eye,gaze,mouth,head,body,liquid,left,right): return dict(brow=brow,eye=eye,gaze=gaze,mouth=mouth,head=head,body=body,liquid=liquid,L=left,R=right)
# brow: inner, outer, arch | eye: open, lower lid, slant, iris | gaze: x, z | mouth: curve, width, open, one side | head: nod, tilt, turn | body: lean side, lean front, forward, turn
# liquid: level, colour towards red, towards pale, glow, bubbles, sparkle, crown, waves | hands: wrist x y z, points to x y z, palm x y z, curl, spread, elbow x y z
H=lambda w,d,p,e,curl=.25,spread=.12:(*w,*d,*p,curl,spread,*e)
FEEL={
 "calm":F((0,0,.020),(.90,.06,0,1),(0,0),(.022,.064,0,0),(0,3,0),(0,0,0,0),(.84,0,0,.95,0,0,0,.25),H((.52,-.24,1.14),(.34,-.55,-.76),(-.5,-.75,.2),(.80,.02,1.58)),H((.52,-.24,1.14),(.34,-.55,-.76),(-.5,-.75,.2),(.80,.02,1.58))),
 "happy":F((.024,.012,.034),(.96,.52,-.004,1.08),(0,.004),(.056,.092,.40,0),(-5,-7,0),(1.5,-1,.02,4),(.99,0,0,1.35,.18,1,0,.55),H((.80,-.26,2.08),(.42,-.20,.88),(-.25,-.95,.1),(.86,-.02,1.56),.10,.30),H((.84,-.26,2.24),(.45,-.20,.88),(-.25,-.95,.1),(.92,-.02,1.60),.10,.30)),
 "proud":F((.006,.022,.028),(.60,.10,0,1),(.006,-.010),(.030,.068,0,.020),(-9,4,-6),(-1.5,-2,0,-5),(.95,0,0,1.15,0,.35,0,.2),H((.33,-.24,1.20),(-.72,-.30,-.55),(-.2,-.5,.8),(1.08,.06,1.56),.35,.05),H((.10,-.42,1.72),(-.80,-.10,.45),(.1,.95,.1),(.92,-.10,1.36),.20,.10)),
 "worried":F((.044,-.014,.006),(.98,.12,.010,.92),(-.020,-.006),(-.018,.046,.05,0),(6,-7,8),(-2,2,-.03,-4),(.72,0,.25,.75,0,0,0,.95),H((.10,-.42,1.80),(.55,-.10,.83),(.2,.9,-.1),(.74,-.10,1.24),.45,.04),H((.13,-.44,2.02),(-.50,-.05,.85),(.1,.95,-.1),(.86,-.12,1.36),.40,.04)),
 "sad":F((.040,-.034,.002),(.58,.0,.016,1),(-.004,-.026),(-.038,.060,0,0),(17,-7,0),(-1.5,4,-.04,-3),(.46,0,.78,.45,0,0,0,.12),H((.40,-.12,.98),(.05,-.12,-.98),(-.9,-.2,0),(.52,.02,1.50),.35,.02),H((.40,-.12,.98),(.05,-.12,-.98),(-.9,-.2,0),(.52,.02,1.50),.35,.02)),
 "angry":F((-.050,.034,-.004),(.64,.24,-.028,.94),(0,-.004),(-.034,.062,.06,0),(5,4,0),(1.5,7,.13,3),(.94,1,0,1.45,1,0,0,.8),H((.33,-.26,1.22),(-.70,-.35,-.50),(-.2,-.5,.8),(1.14,.06,1.58),.95,.0),H((.74,-.46,2.10),(-.12,-.35,.92),(-.35,.85,.3),(1.06,-.10,1.46),1.0,.0)),
 "shocked":F((.064,.046,.026),(1.24,0,0,.70),(0,.002),(-.004,.036,.66,0),(-4,0,0),(0,-6,-.13,0),(.70,0,.12,1.3,0,.2,1,.5),H((.33,-.40,2.32),(.04,-.02,1.0),(-.85,-.5,0),(1.02,-.06,1.70),.12,.26),H((.33,-.40,2.32),(.04,-.02,1.0),(-.85,-.5,0),(1.02,-.06,1.70),.12,.26)),
 "tired":F((.004,-.016,.004),(.24,.06,.008,1),(.004,-.016),(-.014,.052,.04,0),(11,12,4),(3.5,1,-.02,5),(.54,0,.5,.4,0,0,0,.15),H((.40,-.12,.99),(.05,-.12,-.98),(-.9,-.2,0),(.52,.02,1.50),.30,.02),H((.47,-.34,2.80),(-.80,-.06,.56),(-.1,-.90,-.4),(1.16,-.08,1.80),.20,.06))}
_sl={}; _i=0
for _k,_v in FEEL["calm"].items(): _sl[_k]=slice(_i,_i+len(_v)); _i+=len(_v)
FEEL={k:np.array([x for q in v.values() for x in q],float) for k,v in FEEL.items()}
def track(o,t,f,d=.62):
    """The value f(key) at time t: each change adds its own soft step, so nothing jumps, however close they come."""
    K=o["keys"]; v=np.asarray(f(K[0]),float)
    for a,b in zip(K,K[1:]):
        if t>b["t"]: v=v+(np.asarray(f(b),float)-np.asarray(f(a),float))*smooth((t-b["t"])/d)
    return v
def swing(o,t,weight,f=1.05,fade=1.9):
    """What is left at time t of all earlier moves: a sine that dies away."""
    K=o["keys"]; v=np.asarray(weight(K[0]),float)*0
    for a,b in zip(K,K[1:]):
        q=t-b["t"]
        if q>0: v=v+(np.asarray(weight(b),float)-np.asarray(weight(a),float))*math.exp(-fade*q)*math.sin(TAU*f*q)*min(1,q/.2)
    return v
def voice(o,t):
    """How loud it is just now, and whether somebody speaks around this time."""
    L=o.get("talk") or []; g=lambda i:L[i] if 0<=i<len(L) else 0
    if not L: return 0.,0.
    f=t*FPS; i=int(math.floor(f)); u=f-i; at=lambda j:g(j)*(1-u)+g(j+1)*u; w=[.25,.5,.25]; say=sum(k*at(i+j) for k,j in zip(w,(-1,0,1))); env=sum((1 if g(i+j)>.02 else 0)*(1-u)+(1 if g(i+j+1)>.02 else 0)*u for j in range(-5,6))/11
    return min(1,say*1.15),float(smooth(min(1,env*1.8)))
def draw_face(c,m,say,blink,t=0,shy=(0,0)):
    """Brows, eyes with lids of gold leaf, one line for the nose, and the lips."""
    sk,look=c.face,c.look; u,uw=(c.fs,c.fs) if c.thing else (sk.h/.41,sk.w/.31); AU=c.mats["line"]; IV=m_ivory(); INK=m_ink(look.get("eye") or "#1A0F16"); KO=m_ink("#1B0E12"); woman=bool(look.get("woman")); parts=[]
    bi,bo,ba=m["brow"]; eo,lu,sl,ir=m["eye"]; gx,gz=m["gaze"]; ex,ez,ew,uh,lh=.128*uw,.012*u,.088*uw,.066*u,.046*u; op=eo*(1-.96*blink); n=17; k=np.linspace(-1,1,n); arch=np.maximum(0,1-np.abs(k)**2.1)**.8
    for q in(-1,1):
        x=q*ex+ew*k*q; lift=.010*u*(k*.5+.5); base=ez+lift; full=base+uh*arch*max(1,eo); slant=sl*u*(-k)*arch # k: -1 at the nose, 1 outside
        lo=base-lh*arch*(1-1.25*lu*(1-.35*np.abs(k)))*(1 if eo<=1 else 1.12); hi=base-lh*arch*.55*(1-min(1,op*1.5))+uh*arch*op+slant*min(1,op+.25); hi=np.maximum(hi,lo+.002)
        P=lambda up,down,rows,push:skin_patch(sk,x if q>0 else x[::-1],up if q>0 else up[::-1],down if q>0 else down[::-1],rows,push)
        parts.append((P(hi,lo,5,.004),IV)); parts.append((P(np.maximum(hi,np.maximum(full,hi))+.012*u*arch,hi-.001,4,.007),c.mats["lid"]))
        cx,cz=q*ex+gx*uw+shy[0],ez+.010*u+gz*u+shy[1]
        for r,mt,ps in c.iris(ir,INK):
            w=np.arange(24)*TAU/24; rr=np.linspace(1,0,5)[:,None]; X=cx+r*uw*rr*np.cos(w); Z=cz+r*1.08*u*rr*np.sin(w); kk=(X-q*ex)/(ew*q); inr=np.clip((kk+1)/2*(n-1),0,n-1); X=q*ex+np.clip(kk,-.97,.97)*ew*q; Z=np.clip(Z,np.interp(inr,np.arange(n),lo)+.001,np.interp(inr,np.arange(n),hi)-.001); g=sheet(sk.front(X,Z,ps),True); parts.append((g,mt))
        for dx,dz,r in((.017,.020,.0135),(-.016,-.018,.0065)):
            zz=cz+dz*u; ok=min(1,max(0,((np.interp(((cx+dx-q*ex)/(ew*q)+1)/2*(n-1),np.arange(n),hi)-zz)/.012))); parts.append(((lambda g:(g[0]*r*ok*A_(1,.4,1)+sk.front(cx+dx*uw,zz,.0085),g[1],g[2],None))(ball(1,(10,6))),IV))
        wing=.016*uw if woman else .004; X=np.concatenate([x,[x[-1]+q*wing]]); Z=np.concatenate([hi,[hi[-1]+(.013*u if woman else .002)]]); R=np.interp(np.arange(n+1),[0,3,n-3,n],[.005,.0095 if woman else .008,.0115 if woman else .009,.003]); parts.append((line(sk,X,Z,R,.0085),KO)); parts.append((line(sk,x[1:-1],lo[1:-1],.0038,.006,5),AU))
        b=np.linspace(0,1,9); bx=q*(.052+.152*b)*uw; bz=.136*u+(bi+(bo-bi)*b+ba*np.sin(math.pi*b**.8)*1.25+.012*b*(1-b))*u*1.05; r=np.interp(b,[0,.25,.75,1],[.0165,.0215,.0150,.0045])*(1 if not woman else .76)*u; parts.append((line(sk,bx,bz,r,.006,8,.62),c.mats["brow"])); parts.append((line(sk,bx,bz+r*.80,r*.34+.0012,.0125,6),AU))
        if q<0 and c.nose: # one line runs from the brow down to the nose
            nx=np.array([bx[0],-.030*uw,-.021*uw,-.026*uw,-.040*uw,-.022*uw,.012*uw,.030*uw]); nz=np.array([bz[0]-.004,.070*u,-.010*u,-.066*u,-.100*u,-.118*u,-.118*u,-.106*u]); g=curve(np.stack([nx,nz],1),4); parts.append((line(sk,g[:,0],g[:,1],np.interp(np.arange(len(g)),[0,6,20,28],[.005,.0062,.0085,.004])*u,.007),AU))
    v=(t/2.7+.30)%1; w_=c.tear*math.sin(math.pi*v)**.5; tx=(ex+.030*uw+.012*v*uw); P=sk.front(tx,ez-.075*u-.125*u*v**1.6,.010); B=ball(1,(12,9)); X=B[0]*A_(1,.6,1); X[:,2]+=np.where(X[:,2]>0,X[:,2]**2*.9,0); X[:,0]*=np.where(X[:,2]>0,1-.42*np.clip(X[:,2],0,1),1); parts.append(((X*.0215*u*max(1e-4,w_)+P,B[1],B[2],None),m_enamel("#CFE4FF",.75)))
    # the mouth: one line that opens to an almond
    cu,mw,mo,side=m["mouth"]; o_=min(1,max(mo*(1-say*.4),0)+.62*say); w_=mw*uw*(1-.18*say+(.16*o_ if cu>.02 else 0)); z0=-.218*u; X=np.linspace(-1,1,19); bow=np.maximum(0,1-X**2)**.62
    mid=z0+(cu*(X**2)-.4*cu)*u+side*X*u*.8; dn=(.086 if cu<.02 else .100)*u*o_; upz=mid+(.020*u*o_ if cu<.02 else .006*u)*bow; low=mid-dn*bow; x=X*w_
    lip=c.mats["lip"]; parts.append((skin_patch(sk,x,upz,np.minimum(low,upz-.0005),6,.0045),m_ink("#4A0F1C"))); th=.024*u*np.clip((o_-.12)/.3,0,1)*(1 if cu>-.02 else .55); parts.append((skin_patch(sk,x*.88,upz-.003,np.minimum(upz-.0032,np.maximum(low+.004,upz-.003-th*bow)),2,.0062),IV)); tg=np.clip((o_-.3)/.4,0,1); parts.append((skin_patch(sk,x*.62,low+(.004+.030*u*tg)*bow,low+.003,2,.006),m_ink("#C2455A")))
    f=.55 if woman else .30; ru=np.interp(np.abs(X),[0,.12,.45,1],[.0125*(1+.5*f),.0165*(1+.6*f),.0125*(1+.4*f),.005])*u; rl=np.interp(np.abs(X),[0,.5,1],[.0165*(1+.9*f),.0135*(1+.6*f),.005])*u
    parts.append((line(sk,x,upz+.007*u*(1+f)*bow*(1-.3*np.exp(-(X/.13)**2)),ru,.006,8,.85),lip)); parts.append((line(sk,x,low-.007*u*(1+f)*bow,rl,.006,8,.85),lip))
    live(c,"face",parts,c.inner if c.thing else c.head)
# ---------- hands and arms ----------
def hand(q,curl,spread):
    """A small pearl hand along +Z, palm to -Y, thumb to the inside. q: -1 left in the picture, 1 right."""
    out=[((lambda g:(g[0]+A_(0,0,.052),g[1],g[2],None))(ball((.044,.022,.062),(12,8))),0)]
    for i,(x,l,a) in enumerate(((-.030,.108,-1.0),(-.010,.124,-.30),(.011,.118,.32),(.031,.094,1.0))):
        w=math.radians(a*(4+38*spread)); d=A_(math.sin(w),0,math.cos(w)); p=A_(x,0,.088); pts=[p]; g=0.
        for s_ in(.42,.34,.30): g+=curl*(1.25+.25*(s_<.4)); dd=A_(d[0]*math.cos(g),-math.sin(g),d[2]*math.cos(g)); pts.append(pts[-1]+dd*l*s_)
        out.append((tube(curve(pts,3),np.linspace(.0145,.0098,10),7,(0,-1,.01)),0))
    g=curl*.7; pts=[A_(-q*.030,-.004,.030),A_(-q*.066,-.016,.062),A_(-q*(.074-.045*curl),-.030-.022*curl,.100+.008*curl)]; out.append((tube(curve(pts,4),np.linspace(.0165,.0115,9),7,(0,-1,.01)),0)); return out
def pose_hand(h,q):
    """Reads one hand of a feeling. Left in the picture is the mirror of right."""
    k=A_(q,1,1); return h[0:3]*k,unit(h[3:6]*k),unit(h[6:9]*k),h[9],h[10],h[11:14]*k
def frame(d,p): p=unit(p-d*(p@d)); return np.stack([np.cross(p,d)*-1,-p,d],1) # local z along the fingers, local -y out of the palm
def draw_arm(c,q,h,key):
    w,d,p,curl,spread,e=pose_hand(h,q); a=c.shoulder*A_(q,1,1) if c.sh is None else np.array(c.head.matrix_basis@V((c.sh[0]*q,c.sh[1],c.sh[2]))); P=bez(a,a+(e-a)*.86,w+(e-w)*.74,w,30); AU=c.mats["arm"]; F_=frame(d,p); at=lambda g,k=1.:((g[0]*k)@F_.T+w,g[1],g[2],None)
    if c.kind==1: # a forearm of porcelain floats by itself, cut and closed with gold
        L=e-w; k=min(.62,.44/np.linalg.norm(L)); Q=bez(w,w+L*k*.35,w+L*k*.70+A_(q*.015,0,0),w+L*k,16); f=np.linspace(0,1,16); R=np.interp(f,(0,.18,.62,1),(.036,.041,.062,.067)); long=any(x[1]>.6 for x in c.sleeves) and not c.thing; m_=c.sleeves[0][4] if long or c.thing else c.mats["hand"]
        parts=[(tube(Q,R,18),c.mats["hand"]),(tube(Q[4:] if long else Q[9:],R[4:]+.007 if long else R[9:]+.004,18),m_),(tube(Q[-2:],.074,18),AU),(tube(Q[4:6] if long else Q[2:4],R[5]+.012 if long else R[3]+.008,16),AU)]; d_=unit(L); parts+=[((lambda g:(g[0]+Q[-1]+d_*.085,g[1],g[2],None))(ball(.022,(12,8))),AU)]+[(tube(Q[i:i+2],R[i]+.006,14),AU) for i in((5,) if "earrings" in c.look.get("extra",[]) and not long else ())]
        live(c,"arm"+key,parts,c.body); live(c,"hand"+key,[(at(g,c.hs),c.mats["hand"]) for g,_ in hand(q,curl,spread)],c.body); return
    if c.kind==2: # two wires wound round each other
        dd=unit(np.gradient(P,axis=0)); u=A_(0,1,0) if abs(dd[0][1])<.9 else A_(0,0,1); U=[]
        for x in dd: u=u-x*(u@x); u=u/max(1e-9,math.sqrt(u@u)); U.append(u)
        U=np.array(U); B=np.cross(dd,U); f=(np.linspace(0,1,30)*TAU*3.5)[:,None]; o=(U*np.cos(f)+B*np.sin(f))*.0165; parts=[(tube(P+o,.0128,7),AU),(tube(P-o,.0128,7),AU),((lambda g:(g[0]+a,g[1],g[2],None))(ball(.036,(12,8))),AU)]
    else: parts=[(tube(P,np.linspace(.029,.021,30),9),AU),((lambda g:(g[0]+a,g[1],g[2],None))(ball(.046,(14,9))),AU)]
    for s0,s1,r0,r1,m_ in c.sleeves: i=np.linspace(s0*29,s1*29,9); Q=np.stack([np.interp(i,np.arange(30),P[:,k]) for k in range(3)],1); parts+=[(tube(Q,np.interp(np.linspace(0,1,9),[0,.14,.86,1],[r0*.72,r0,r1,r1*.94]),14,ends=False),m_),(tube(Q[-2:],r1+.004,12,ends=False),AU)]
    parts.append((at(tube([(0,0,-.016),(0,0,.016)],.034,12,(0,1,0))),AU)); live(c,"arm"+key,parts,c.body)
    live(c,"hand"+key,[(at(g,c.hs),c.mats["hand"]) for g,_ in hand(q,curl,spread)],c.body)
# ---------- hair: sculpted smoked glass with grooves ----------
def shell(sk,edge,grow=.035,groove=(0,0,0),puff=None,top=None,U=108,rows=22):
    """Hair from its line upwards. edge: angle, height; groove: how many, how deep, how much they turn."""
    a=(np.arange(U)*360/U-180)[None]; lo=sk.lat(np.interp(a,edge[0],edge[1])*sk.h) if edge[0][0]<0 else sk.lat(np.interp(np.abs(a),edge[0],edge[1])*sk.h); hi=89.3 if top is None else sk.lat(np.interp(np.abs(a),top[0],top[1])*sk.h); j=np.linspace(0,1,rows+1)[:,None]**1.15; lat=lo+(hi-lo)*j
    g=grow*np.minimum(1,np.sqrt(np.clip(j/.10,0,1)))*(1 if top is None else np.minimum(1,np.sqrt(np.clip((1-j)/.10,0,1)))); g=g+groove[1]*np.cos(np.radians(a)*groove[0]+groove[2]*j*TAU)*np.clip(j/.08,0,1)*np.cos(np.radians(lat))**.5
    if puff: g=g+puff(a,j)*np.clip(j/.06,0,1)
    return sheet(sk.pt(a,lat,g),True),lambda ang,k,lift=0.: sk.pt(ang,np.interp(ang,a[0],np.broadcast_to(lo,a.shape)[0])+(hi-np.interp(ang,a[0],np.broadcast_to(lo,a.shape)[0]) if top is None else 0)*np.asarray(k)**1.15,np.interp(np.asarray(k)**1.0,j[:,0]**(1/1.15),g[:,int(round((ang+180)/360*U))%U])+lift)
CROP=((0,38,56,70,82,98,125,180),(.58,.62,.56,.36,.04,-.12,-.46,-.62)); SOFT=((0,8,22,45,66,82,96,125,180),(.78,.73,.66,.46,.12,-.12,-.24,-.55,-.72))
def comb(q,on,angs,k0=.02,k1=.86,r=.0048,lift=.002):
    for a in angs: k=np.linspace(k0,k1,16); P=on(a,k,lift); q.add(tube(P,r,6,unit(P)),m_gold())
def second(h):
    """A colour that goes with this one and is seen beside it: the brand's own, or a deeper tone."""
    a,b=rgb(h),rgb(S["pal"][0]); return S["pal"][0] if abs(lum(a)-lum(b))>.10 else mix_hex(h,"#140A12",.55)
def hair(c,look):
    sk=c.skull; k=look.get("hair","crop"); W,D,Hh=sk.w,sk.d,sk.h; M=c.hm(look.get("hairColor","#1B1512")); hat=look.get("hatColor") or look.get("top2","#EDBB72"); HT=c.hat(hat); AU=m_gold(); q=Part(); e=lambda a,b:np.exp(-(a/b)**2)
    if k=="crop": g,on=shell(sk,CROP,.034,(40,.0055,0),lambda a,j:.030*e(a,60)*e(j-.30,.25)); q.add(g,M)
    elif k=="side":
        g,on=shell(sk,((-180,-125,-98,-82,-70,-52,-40,-20,10,40,60,76,88,104,125,180),(-.62,-.46,-.12,.04,.38,.64,.74,.68,.60,.52,.32,.06,-.06,-.14,-.46,-.62)),.036,(9,.012,2.6),lambda a,j:.085*e(a-6,50)*e(j-.20,.17)+.02*e(a+30,60)*e(j-.6,.3)); q.add(g,M); comb(q,on,(-46,),.0,.92,.006)
    elif k=="slick": g,on=shell(sk,((0,10,24,46,60,74,84,100,125,180),(.54,.62,.69,.64,.44,.18,.02,-.14,-.46,-.64)),.036,(46,.0060,0),lambda a,j:.105*e(a,52)*e(j-.27,.20)+.03*e(a,90)*e(j-.6,.3)); q.add(g,M); comb(q,on,(-34,-17,0,17,34),.03,.80)
    elif k=="spark":
        g,on=shell(sk,CROP,.034,(40,.0055,0)); q.add(g,M)
        for x,l,t,r in((-.13,.27,-34,.058),(.015,.40,4,.070),(.145,.26,40,.056)):
            d=A_(math.sin(math.radians(t)),-.16,math.cos(math.radians(t))); b=A_(x,-.07,Hh*.93-abs(x)*.25); P=curve([b-d*.05,b+d*l*.35,b+d*l*.72+A_(.03*(1 if t>0 else -1),0,0),b+d*l+A_(-.02*(1 if t>0 else -1),0,.02)],6); f=np.linspace(0,1,len(P)); q.add(tube(P,r*np.sin(math.pi*np.clip(f*.86+.14,0,1))**.75+.003,14),M); q.add(tube(P[4:-3]+A_(0,-1,0)*(r*np.sin(math.pi*np.clip(f[4:-3]*.86+.14,0,1))**.75)[:,None],.0052,6),AU)
    elif k=="curly":
        g,on=shell(sk,CROP,.040); q.add(g,M); n=46
        for i in range(n):
            z=1-(i+.5)/n*1.32; a=i*2.39996; r=math.sqrt(max(0,1-z*z)); f=math.degrees(math.asin(z)); an=math.degrees(a)%360; an=an-360 if an>180 else an
            if abs(an)<64 and z<.52 or z<np.interp(abs(an),(64,84,180),(.5,-.1,-.30)): continue
            C=sk.pt(an,f,.052); N=unit(sk.nor(C)); t=unit(np.cross(N,A_(0,.2,1))); b=np.cross(N,t); w=np.linspace(0,TAU*1.75,30); R=np.linspace(.070,.014,30)*(1+.15*rnd(i)); s_=1 if i%2 else -1; P=C+t*(R*np.cos(w))[:,None]*s_+b*(R*np.sin(w))[:,None]+N*np.linspace(0,.030,30)[:,None]; q.add(tube(P,np.linspace(.024,.017,30),7,N),M)
    elif k=="bald":
        g,on=shell(sk,((0,72,80,92,125,180),(.02,.02,-.02,-.14,-.46,-.62)),.024,(44,.005,0),top=((0,74,84,120,180),(.021,.021,.22,.26,.20))); q.add(g,M)
    elif k=="cap":
        g,on=shell(sk,CROP,.026,(40,.005,0)); q.add(g,M); g,on=shell(sk,((0,90,180),(.56,.38,.16)),.062,(8,.006,0),lambda a,j:.050*e(j-.35,.3)); q.add(g,HT)
        A=np.radians(np.linspace(-62,62,25))[None]; j=np.linspace(0,1,7)[:,None]; r=.058+.20*j*np.cos(A)**.55; z=.63*Hh-.125*j**1.2*np.cos(A)**.5; P=np.stack([(W*.86+r)*np.sin(A),-(D*.90+r)*np.cos(A),np.broadcast_to(z,(7,25))],-1); VI=c.hat(second(hat)); q.add(sheet(P[::-1]),VI); q.add(sheet(P-A_(0,0,.018)),VI); q.add(tube(P[-1]-A_(0,0,.008),.0125,8),AU); a=np.linspace(-180,180,60); q.add(tube(sk.pt(a,sk.lat(np.interp(np.abs(a),(0,90,180),(.58,.40,.18))*Hh),.066),.0085,7,loop=True),AU); q.add(ball(.034,(14,9)),AU,T(0,0,Hh+.115,s=(1,1,.7)))
    elif k=="turban":
        g,on=shell(sk,((0,60,90,180),(.54,.40,.12,-.10)),.075,(0,0,0),lambda a,j:.055*np.sin(math.pi*np.clip(j*1.1,0,1))); q.add(g,HT); a=np.linspace(0,360,54,endpoint=False); ar=np.radians(a)
        for i,(zc,tl) in enumerate(((.58,.09),(.68,-.12),(.78,.11),(.89,-.08))): z=np.clip(zc+tl*np.sin(ar)-.12*(1-np.cos(ar))*(.9-i*.2),-.3,.985); P=sk.pt((a+180)%360-180,sk.lat(z*Hh),.092+.030*math.sin(i*1.1+.6)); q.add(tube(P,.064,12,unit(P*A_(1,1,.6)),.74,loop=True),HT if i%2 else c.hat(mix_hex(hat,"#FFFFFF",.14)))
        z=.64*Hh; B=sk.front(0,z,.158); N=A_(0,-.95,.32); q.add(ball((.050,.020,.060),(16,10)),AU,T(*B)); q.add(ball((.032,.020,.040),(14,9)),m_enamel(S["pal"][0],.5),T(*(B+N*.014))); q.add(ball(.017,(10,7)),m_ivory(),T(*(B+A_(0,-.01,-.074))))
        for t,l in((-20,.20),(-10,.27),(0,.32),(10,.27),(20,.20)): d=A_(math.sin(math.radians(t)),.22,math.cos(math.radians(t))); q.add(tube(curve([B+A_(0,.01,.03),B+d*l*.6,B+d*l+A_(.02*np.sign(t),0,-.004)],5),np.linspace(.0062,.0036,11),6),AU); q.add(ball((.014,.010,.026),(8,6)),m_ivory(),T(*(B+d*(l+.018)),0,t,0))
    elif k in("bun","plait","long"):
        g,on=shell(sk,SOFT,.040,(40,.0060,0) if k!="long" else (30,.007,.6),lambda a,j:.022*e(np.abs(a)-55,45)*e(j-.25,.3)); q.add(g,M); comb(q,on,(-26,26) if k!="bun" else (-52,-26,0,26,52),.03,.92)
        if k=="bun":
            a=np.arange(48)*TAU/48; f=np.linspace(-1.45,1.5,17)[:,None]; r=1+.055*np.cos(12*a+f*1.6); P=np.stack([.165*np.cos(f)*np.cos(a)*r,.150*np.cos(f)*np.sin(a)*r,.145*np.sin(f)*np.ones_like(a)],-1); q.add(sheet(P,True),M,T(0,.06,Hh+.145,-8)); q.add(tube([(.105*math.cos(w),.06+.100*math.sin(w),Hh+.032) for w in a[::2]],.0165,8,loop=True),AU); q.add(tube([(-.235,.02,Hh+.085),(.225,.02,Hh+.235)],.0085,7),AU); q.add(ball(.030,(12,8)),m_ivory(),T(-.245,.02,Hh+.081)); q.add(ball(.018,(10,7)),AU,T(.232,.02,Hh+.238))
        if k=="long": # two long falls beside the neck, hanging from the head but staying upright
            h=Part(); j=np.linspace(0,1,19)[:,None]
            for s_ in(-1,1):
                u=np.linspace(-1,1,17)[None]; cz=.10-c.fall*j; wd=.115+.045*np.sin(j*math.pi*.9)-.055*np.clip(j-.8,0,1)*5*.5; ph=u*(1.2+0*j); x=s_*(W*.80+.055*np.sin(j*4.6+.3)+.03*j)+s_*wd*np.sin(ph)*.55; y=.10-.02*j+wd*1.25*(-np.cos(ph)*.55+.35); g_=.010*np.cos(u*math.pi*4.5)*np.clip(j*6,0,1); P=np.stack([x+s_*g_,np.broadcast_to(y,x.shape)-g_*1.2,np.broadcast_to(cz,x.shape)-.05*np.cos(u*2)*j],-1); h.add(sheet(P[::-1],flip=False),M); h.add(tube(P[:,8]+A_(0,-.012,0),.0052,6),AU)
            u=np.linspace(-1,1,25)[None]; P=np.stack([u*(W*.96-.06*j),.17+.12*np.cos(u*1.5)-.05*j+.010*np.cos(u*math.pi*9),np.broadcast_to(.05-c.fall*.88*j,(19,25))],-1); h.add(sheet(P),M); c.hang=h.obj("fall",c.body); c.hang.location=(0,0,c.headz)
        if k=="plait": c.plait=(M,AU)
    elif k=="wrap":
        g,on=shell(sk,((0,20,45,62,76,90,120,180),(.76,.72,.48,.04,-.45,-.80,-.86,-.84)),.050,(11,.0085,.9),lambda a,j:.035*e(np.abs(a)-90,60)*e(j-.3,.4),U=132); q.add(g,HT); a=np.linspace(-118,118,60); P=sk.pt(a,sk.lat(np.interp(np.abs(a),(0,20,45,62,76,90,118),(.76,.72,.48,.04,-.45,-.80,-.86))*Hh),.036); q.add(tube(P,.0105,7,unit(P)),AU)
        n=Part(); a=np.arange(72)*TAU/72; f=np.linspace(0,1,15)[:,None]; r=np.interp(f,(0,.18,.45,.75,1),(.335,.30,.215,.205,.17)); z=c.nz-.13+(c.chin+.23-c.nz)*f+.030*np.sin(a*2+f*7)*(1-f)*1.0-.10*np.clip(-np.sin(a),0,1)**2*(1-f)**2; g_=r+.014*np.sin(f*21+1.3*np.sin(a+.6)); n.add(sheet(np.stack([g_*np.cos(a),g_*np.sin(a)*.86,z],-1),True),HT); n.add(tube(np.stack([g_[0]*np.cos(a),g_[0]*np.sin(a)*.86,z[0]],-1),.0115,7,loop=True),AU); n.obj("cowl",c.body)
    q.obj("hair",c.head)
def extras(c,look):
    """Beard, glasses and the small things people wear."""
    sk=c.skull; W,D,Hh=sk.w,sk.d,sk.h; u=Hh/.41; uw=W/.31; L=look.get("extra",[]); b=look.get("beard","none"); M=c.hm(look.get("beardColor",look.get("hairColor","#1B1512"))); AU=m_gold(); q=Part()
    if b in("beard","both"):
        a=np.linspace(-112,112,85)[None]; j=np.linspace(0,1,17)[:,None]; aa=np.abs(a); up=sk.lat(np.interp(aa,(0,14,24,40,62,84,100,112),(-.70,-.68,-.56,-.42,-.40,-.10,.10,.12))*Hh); lo=sk.lat(np.interp(aa,(0,30,60,85,112),(-.97,-.95,-.86,-.55,-.20))*Hh); lat=up+(lo-up)*j; g=.050*np.sqrt(np.clip(np.minimum(j,1-j)/.16,0,1))+.030*np.exp(-(aa/42)**2)*np.sin(math.pi*np.clip(j,0,1)); g=g+.009*np.cos(np.radians(a)*17)*np.clip(j*5,0,1); P=sk.pt(a,lat,g); P[...,2]-=(.17*np.exp(-(aa/34)**2)*j**1.3)*u; P[...,1]+=.02*np.exp(-(aa/34)**2)*j; q.add(sheet(P[::-1]),M)
        for t in(-24,-12,0,12,24): i=int(round((t+112)/224*84)); q.add(tube(P[2:-1,i]+A_(0,-.004,0),.0042,6),AU)
    if b in("moustache","both"):
        for s_ in(-1,1):
            X=np.array([.004,.045,.095,.140,.168,.160,.140])*s_*uw; Z=np.array([-.142,-.146,-.166,-.156,-.122,-.100,-.106])*u; P=curve(np.stack([X,Z],1),6); R=np.interp(np.linspace(0,1,len(P)),(0,.25,.5,.75,1),(.016,.030,.024,.012,.006))*u; q.add(line(sk,P[:,0],P[:,1],R,.018,10,.75),M); q.add(line(sk,P[3:-4,0],P[3:-4,1]+.004,.0040,.018+R[3:-4]*1.02,5),AU)
    if look.get("glasses","none")!="none":
        e=1 if look["glasses"]=="round" else .42; R0=.112*uw; w=np.linspace(0,TAU,36,endpoint=False); f=lambda v:np.sign(v)*np.abs(v)**e; ho=AU
        for s_ in(-1,1):
            X=s_*.132*uw+R0*f(np.cos(w))*(1 if e==1 else .98); Z=.030*u+R0*f(np.sin(w))*(1 if e==1 else .80); y=float(sk.front(s_*.132*uw,.03*u,.052)[1]); P=np.stack([X,y+.10*np.abs(X)**1.5,Z],1); q.add(tube(P,.0105,8,(0,-1,0),loop=True),ho); q.add(tube([(s_*(.132*uw+R0),P[0][1],.045*u),(s_*W*1.03,-.05,.045*u),(s_*W*1.02,.05,.02*u)],.0075,6),ho);
        y=float(sk.front(0,.05,.055)[1]); q.add(tube(curve([(-.022*uw,y,.036*u),(0,y-.012,.054*u),(.022*uw,y,.036*u)],5),.009,7),ho)
    if "bindi" in L: P=sk.front(0,.235*u,.004); q.add(ball((.0185,.010,.0215),(12,8)),m_enamel("#D0142E",.55),T(*P)); q.add(tube([P+A_(.024*math.cos(a),0,.027*math.sin(a)) for a in np.arange(18)*TAU/18],.0045,6,(0,-1,0),loop=True),AU)
    if "earrings" in L:
        for s_ in(-1,1):
            d=Part(); d.add(ball(.020,(10,7)),AU); d.add(tube([(0,0,-.015),(0,0,-.060)],.005,6),AU); d.add(lathe([(.004,-.185),(.034,-.150),(.040,-.120),(.022,-.080),(.004,-.055)],16),m_enamel(S["pal"][0],.55)); d.add(tube([(.041*math.cos(a),.041*math.sin(a),-.122) for a in np.arange(16)*TAU/16],.0065,6,loop=True),AU); d.add(ball(.013,(8,6)),m_ivory(),T(0,0,-.198)); o=d.obj("ear",c.head); o.location=(s_*(W*1.03),-.01,-.085*u); c.dangle.append(o)
    if "pencil" in L: q.add(tube([(-W*.84,-.34,.02),(-W*1.16,.08,.115)],.0195,8),AU); q.add(tube([(-W*.84,-.34,.02),(-W*.785,-.415,.003)],[.018,.004],8),m_ivory()); q.add(tube([(-W*1.16,.08,.115),(-W*1.19,.12,.124)],.0215,8),m_enamel(S["pal"][0],.45))
    if "headphones" in L:
        w=np.linspace(-1.42,1.42,26); X=(W+.052)*np.sin(w); Z=(Hh+.078)*np.cos(w)-.005; q.add(tube(np.stack([X,np.full(26,.01),Z],1),.0165,9,(0,-1,0)),AU)
        for s_ in(-1,1): q.add(lathe([(.0001,0),(.095,.002),(.108,.018),(.104,.042),(.060,.056),(.0001,.058)],28),m_enamel(look.get("top2","#FFFFFF"),.3),T(s_*(W+.012),.0,-.005,0,s_*90)); q.add(tube([(s_*(W+.060),.066*math.cos(a),.066*math.sin(a)-.005) for a in np.arange(24)*TAU/24],.0075,7,loop=True),AU)
    q.obj("extras",c.head); B_=look.get("top2","#EDBB72"); p=c.prof
    if "scarf" in L:
        n=Part(); a=np.linspace(0,TAU,40,endpoint=False); TT=c.cloth(B_,.78); z0=c.nz
        for dz,r,ph in((-.03,.180,0),(.02,.165,1.4)): P=np.stack([r*np.cos(a),r*.86*np.sin(a),z0+dz+.028*np.sin(a+ph)],1); n.add(tube(P,.046,10,(0,0,1),.72,loop=True),TT)
        l=.72 if c.kind==1 else 1.; zs=z0-A_(.03,.17,.41,.67,.91)*l; xs=A_(.10,.17,.13,.21,.17); ys=np.minimum.accumulate(np.array([-.17]+[float(p.at(math.degrees(math.asin(min(.95,x/p.r(z)))),z,.045)[1]) for x,z in zip(xs[1:],zs[1:])])); P=curve(np.stack([xs,ys,zs],1),8); w=np.linspace(0,1,len(P)); n.add(tube(P,np.interp(w,(0,.12,.9,1),(.034,.060,.082,.080)),12,(0,-1,.1),.14),TT); [n.add(tube(P+A_(s_,-.012,0)*np.interp(w,(0,.12,.9,1),(.034,.060,.082,.080))[:,None]*A_(1,0,1)+A_(0,-.010,0),.0065,6),AU) for s_ in(-1,1)]; [n.add(tube([P[-1]+A_(x,0,0),P[-1]+A_(x*1.1,0,-.085)],.006,6),AU) for x in np.linspace(-.072,.072,6)]; n.obj("scarf",c.body)
    if "lanyard" in L: n=Part(); P=np.concatenate([p.at(np.linspace(-34,-3,12),c.zmap(np.linspace(1.96,1.40,12)),.024),p.at(np.linspace(3,34,12),c.zmap(np.linspace(1.40,1.96,12)),.024)]); n.add(tube(P,.0075,6),AU); C=p.at(0,c.zmap(A_(1.31))[0],.036); n.add(plate(rrect(.068,.092,.014),.009,.004),m_ivory(),T(*C)); n.add(plate(rrect(.040,.010,.004),.004,.002),m_enamel(S["pal"][0],.3),T(C[0],C[1]-.011,C[2]-.045)); n.add(ball((.022,.006,.024),(12,8)),AU,T(C[0],C[1]-.010,C[2]+.025)); n.obj("badge",c.body)
# ---------- clothes: engraved gold, enamel and coloured glass on the bottle ----------
def fine(M,k=3):
    """More points in both directions, so that a flat piece follows a round form."""
    a,b=M.shape; y=np.linspace(0,a-1,(a-1)*k+1); x=np.linspace(0,b-1,(b-1)*k+1) if b<8 else np.arange(b); R=np.stack([np.interp(x,np.arange(b),M[i]) for i in range(a)]); return np.stack([np.interp(y,np.arange(a),R[:,j]) for j in range(R.shape[1])],1)
def clothes(c,look):
    p=c.prof; Z_=c.zmap; k=look.get("wear","tee"); top,top2=look.get("top","#8E2F56"),look.get("top2","#EDBB72"); AU=m_gold(); E1=c.piece(mix_hex(top,"#000000",.25),.12); E2=c.piece(top2,.18); TT=c.cloth(top,.62); IV=m_ivory(); q=Part()
    def L(u,z,r=.0105,push=.006,loop=False):
        u,z=np.broadcast_arrays(np.asarray(u,float),Z_(np.asarray(z,float))); ok=~np.isnan(z)
        if ok.sum()>1: q.add(tube(p.at(u[ok],z[ok],push),r,7,loop=loop),AU)
    ring=lambda z,r=.010:L(np.arange(48)*7.5,np.full(48,z),r,.004,True)
    def panel(U,Z,m,push=.010,rim=.0105):
        """A piece of enamel with a gold edge. U and Z are rows from below to above."""
        U,Z=np.broadcast_arrays(np.asarray(U,float),Z_(np.asarray(Z,float))); ok=~np.isnan(Z).any(1)
        if ok.sum()<2: return
        U,Z=fine(U[ok]),fine(Z[ok]); P=p.at(U,Z,push); q.add(sheet(P),m); o=np.concatenate([P[0],P[1:-1,-1],P[-1][::-1],P[1:-1,0][::-1]]); q.add(tube(o,rim,7,loop=True),AU)
    def dots(us,zs,r=.017,m=IV,push=.010):
        for u_,z in zip(us,Z_(np.asarray(zs,float))):
            if not np.isnan(z): q.add(ball((r,r*.6,r),(10,7)),m,T(*p.at(u_,z,push)))
    def strip(zz,ww,m,push):
        zz=Z_(np.asarray(zz,float)); U=np.degrees(np.arcsin(np.clip(np.asarray(ww)/p.r(zz),-1,1)))[:,None]*np.linspace(-1,1,5)[None]; q.add(sheet(p.at(U,np.broadcast_to(zz[:,None],U.shape),push)),m)
    i=lambda n:np.linspace(-1,1,n)[None]
    if k=="tee": L(np.arange(48)*7.5,1.90-.055*np.cos(np.radians(np.arange(48)*7.5))**3,.0115,.005,True); ring(.42); c.sleeves=[(.0,.26,.066,.086,TT)]
    elif k=="shirt":
        for s_ in(-1,1): panel(s_*np.array([[4,17],[3,31],[10,44],[20,56]])[:,::s_],np.array([[1.70,1.70],[1.79,1.79],[1.88,1.87],[1.965,1.945]]),E2,.014,.009)
        L(np.zeros(20),np.linspace(.36,1.72,20)); dots([0]*5,[1.62,1.38,1.14,.90,.66],.021); a=np.linspace(0,1,14); L(np.concatenate([22+0*a[:4],22+20*a,42+0*a[:4]]),np.concatenate([np.linspace(1.52,1.38,4),1.38-.05*np.sin(a*math.pi),np.linspace(1.38,1.52,4)]),.008); ring(.40); c.sleeves=[(0,.20,.060,.070,TT),(.84,.98,.044,.050,E2)]
    elif k=="hoodie":
        a=np.arange(44)*TAU/44; r=np.array([(.250 if c.kind==1 else .215)+.055*max(0,math.sin(x)) for x in a]); P=np.stack([r*np.cos(a),r*np.sin(a)*.95+.03,c.nz-.04+.10*np.clip(np.sin(a),-.4,1)],1); q.add(tube(P,.078,14,(0,0,1),loop=True),TT); q.add(tube(P*A_(1,1,1)+A_(0,-.02,.066),.0085,7,loop=True),AU)
        for s_ in(-1,1): P=curve(np.concatenate([[(s_*.075,-.21,c.nz-.07)],p.at(s_*A_(15,16,16),Z_(A_(1.80,1.62,1.50)),.040)]),6); q.add(tube(P,.0085,7),AU); q.add(ball((.024,.024,.034),(12,8)),IV,T(*P[-1]))
        a=np.linspace(0,1,24); L(-38+76*a,np.full(24,.98),.0095); L(np.array([-38,-30,-24]),np.array([.98,.84,.70]),.0095); L(np.array([38,30,24]),np.array([.98,.84,.70]),.0095); L(np.linspace(-24,24,14),np.full(14,.70),.0095); c.sleeves=[(0,.30,.070,.088,TT),(.82,.97,.052,.046,E1)]
    elif k=="apron":
        z=np.array([.64,.69,.85,1.10,1.25,1.33,1.50,1.66,1.70])[:,None]; w=np.array([27,33,36,37,36,27,25,24,21])[:,None]; panel(i(13)*w,np.broadcast_to(z,(9,13)),E2,.013,.0115); a=np.linspace(0,1,18); b=.30 if c.kind==1 else 0; U=np.concatenate([[-20,-20],-20+40*a,[20,20]]); Z=np.concatenate([[1.12,1.0],.94-.06*np.sin(a*math.pi),[1.0,1.12]])+b; L(U,Z,.010,.022); L([-20,20],[1.12+b,1.12+b],.010,.022)
        for s_ in(-1,1): L(s_*np.linspace(22,34,10),np.linspace(1.70,1.975,10),.0125,.012); L(s_*np.linspace(36,175,24),np.linspace(1.22,1.18,24),.010,.012)
        ring(.40); c.sleeves=[(0,.26,.064,.084,TT)]
    elif k in("jacket","coat"):
        jk=k=="jacket"; z=np.linspace(1.30 if jk else 1.42,1.955,9)[:,None]; w=np.linspace(.5,30 if jk else 26,9)[:,None]; panel(i(9)*w,np.broadcast_to(z,(9,9)),IV if jk else E2,.008,.006)
        if jk: strip((1.34,1.39,1.45,1.62,1.81),(.002,.030,.047,.034,.022),E2,.022); strip((1.820,1.86,1.90),(.024,.031,.036),E2,.030)
        for s_ in(-1,1):
            z=np.array([1.22,1.40,1.60,1.68,1.72,1.86,1.965] if jk else [1.34,1.48,1.62,1.68,1.72,1.86,1.965])[:,None]; a0=np.array([0,7,17,21,23,30,37] if jk else [0,8,16,19,20,26,33])[:,None]; a1=np.array([3,27,45,50,40,46,58] if jk else [4,28,46,50,41,45,56])[:,None]; k_=np.linspace(0,1,6)[None]; U=s_*(a0+(a1-a0)*k_); panel(U if s_>0 else U[:,::-1],np.broadcast_to(z,U.shape),E1,.016,.0105)
        if jk: dots([0],[1.14],.027,AU,.014); L([0]*12,np.linspace(.32,1.20,12),.010); L(np.linspace(30,48,6),[1.34]*6,.009); dots([38],[1.585],.018,m_enamel(S["pal"][1],.5),.018)
        else: [L(np.full(20,s_*4.0),np.linspace(.24,1.34,20),.0105) for s_ in(-1,1)]; dots([-15,15]*3,[1.24,1.24,1.02,1.02,.80,.80],.024,AU,.012); [L(s_*np.linspace(26,46,8),np.linspace(.92,.98,8),.0095) for s_ in(-1,1)]
        c.sleeves=[(0,.74,.060,.050,TT if jk else c.cloth(top,.72)),(.76,.84,.043,.043,IV if jk else E2)]
    elif k=="kurta":
        L(np.zeros(12),np.linspace(1.42,1.95,12),.0095); L([-7]*12,np.linspace(1.40,1.95,12),.0085); L([7]*12,np.linspace(1.40,1.95,12),.0085); L([-7,0,7],[1.40,1.375,1.40],.0085); dots([0]*4,[1.84,1.73,1.62,1.51],.019,IV,.012); ring(.52,.0115); ring(.27,.0115); n=20; dots([360/n*x for x in range(n)],[.395]*n,.021,AU,.004); dots([360/n*(x+.5) for x in range(n)],[.455]*n,.010,IV,.004); dots([360/n*(x+.5) for x in range(n)],[.335]*n,.010,IV,.004)
        if c.kind==1: dots(np.linspace(-66,66,15),[1.17]*15,.017,AU,.004); L(np.linspace(-80,80,30),[1.24]*30,.0085)
        for x in range(9): dots([-64+16*x],[1.12+.06*(x%2)],.012,AU,.005); dots([-64+16*x],[.86-.06*(x%2)],.012,AU,.005)
        c.sleeves=[(0,.66,.052,.088,TT),(.90,.94,.036,.036,AU)]
    else: # a drape: a wide band of coloured glass from the hip over the shoulder, folds below
        n=36; f=np.linspace(0,1,n); u0=np.interp(f,(0,.30,.62,.86,1),(-78,-40,8,30,38)); z0=np.interp(f,(0,.30,.62,.86,1),(1.06,1.14,1.50,1.80,1.96)); d=np.array([np.gradient(u0)*.006,np.gradient(z0)]); d/=np.linalg.norm(d,axis=0); wd=np.interp(f,(0,.3,.8,1),(.17,.15,.10,.075)); k_=np.linspace(-1,1,11)[:,None]; r=p.r(z0)
        U=u0-k_*d[1]*wd/r*57; Z=z0+k_*d[0]*wd; P=p.at(U,np.nan_to_num(Z_(Z),nan=c.zlow),.020+.012*np.cos(k_*math.pi*2.5)); q.add(sheet(P),c.cloth(top2,.80)); [q.add(tube(P[x],.0125,7),AU) for x in(0,-1)]; [q.add(ball((.013,.008,.013),(8,6)),AU,T(*(P[3+4*(x%2),x]+A_(0,-.014,0)))) for x in range(3,n-2,4)]
        for x in range(7): a=-30+10*x; L(np.linspace(a*.55,a,14),np.linspace(1.10,.22,14),.0085)
        L(np.arange(48)*7.5,1.08+.03*np.sin(np.radians(np.arange(48)*7.5-80)),.0125,.012,True); ring(.30,.012); ring(.24,.010); L(np.arange(48)*7.5,1.92-.10*np.clip(np.cos(np.radians(np.arange(48)*7.5)),0,1)**3,.0095,.004,True); c.sleeves=[(0,.22,.060,.064,E1),(.80,.825,.038,.038,AU),(.85,.875,.038,.038,E2),(.90,.925,.038,.038,AU)]
    q.obj("clothes",c.body)
def hexof(c): return "#"+"".join("%02X"%int(round(255*(12.92*v if v<=.0031308 else 1.055*v**(1/2.4)-.055))) for v in c[:3])
def mix_hex(a,b,k): f=lambda h:[int(h[i:i+2],16) for i in(1,3,5)]; return "#%02X%02X%02X"%tuple(int(round(x+(y-x)*k)) for x,y in zip(f(a),f(b)))
# ---------- one figure ----------
def body_profile(look):
    """Radius at eight heights: every cut has its own outline."""
    w=look.get("wear","tee"); wo=bool(look.get("woman")); R={"tee":(.20,.36,.40,.36,.31,.33,.33,.22),"shirt":(.24,.33,.34,.325,.32,.35,.365,.25),"hoodie":(.20,.38,.44,.42,.375,.37,.35,.24),"apron":(.24,.37,.385,.355,.33,.345,.355,.25),"jacket":(.17,.22,.25,.265,.29,.385,.42,.28),"coat":(.40,.47,.42,.36,.315,.36,.39,.27),"kurta":(.28,.36,.355,.335,.32,.345,.36,.25),"drape":(.44,.50,.40,.305,.25,.31,.31,.20)}[w]
    if wo: R=[r*k for r,k in zip(R,(1.25,1.16,1.03,.90,.76,.88,.86,.82))] if w!="drape" else R
    return R
class Prof:
    """The form round the middle: radius by height, sy: depth, e: 2 is round, more is square; the liquid stands from lo to hi."""
    def __init__(s,R,Z=(.14,.30,.60,.95,1.30,1.62,1.84,1.98),sy=.80,e=2.,lo=.20,hi=1.74,gap=.05,neck=True): s.P=curve(np.concatenate([np.stack([R,Z],1),[(R[-1]*.60+.02,2.022),(.112,2.040),(.095,2.062)]]),10) if neck else np.stack([R,Z],1); s.sy,s.e,s.lo,s.hi,s.gap=sy,e,lo,hi,gap
    def r(s,z): return np.interp(z,s.P[:,1],s.P[:,0])
    def at(s,u,z,push=0):
        """A place on the glass: u in degrees round it, 0 in front."""
        u,z=np.broadcast_arrays(np.asarray(u,float),np.asarray(z,float)); a=np.radians(u); r=s.r(z); n=unit(np.stack([np.sin(a),-np.cos(a)/s.sy,np.zeros_like(a)],-1)); return np.stack([r*np.sin(a),-r*s.sy*np.cos(a),z],-1)+n*(np.asarray(push,float)[...,None] if np.ndim(push) else push)
def draw_liquid(c,m,t,tilt,say):
    """The heart of the figure: level, colour, waves, bubbles, sparks and the crown."""
    p=c.vat; lv,red,pale,glow,bub,spk,crown,wav=m["liquid"]; z0,z1=p.lo,p.hi; sm=min(1.,(z1-z0)/1.1); crown=crown*sm; top=z0+(z1-z0)*(.12+.82*lv)+.02*math.sin(t*1.3+c.seed)*wav; U=44; w=np.arange(U)*TAU/U; f_=lambda v:np.sign(v)*np.abs(v)**(2/p.e); cw,sw=f_(np.cos(w)),f_(np.sin(w)); wall=lambda z:np.maximum(.03,p.r(z)-p.gap); r0=wall(top)
    wave=lambda r,a:(tilt[0]*r*np.cos(a)+tilt[1]*r*np.sin(a))+.014*wav*np.cos(3*a+t*2.1)*r/r0+.030*say*np.cos(r/r0*9-t*9)*(r/r0)*.6
    edge=top+wave(r0,w); j=np.linspace(0,1,15)[:,None]; Z=z0+(edge-z0)*j; R=wall(Z)*np.minimum(1,.55+.45*np.sqrt(np.clip(j*6,0,1))); side=np.stack([R*cw,R*sw*p.sy,Z],-1); parts=[(sheet(side,True),m_liquid())]
    k=np.linspace(1,0,8)[:,None]; r=r0*k; cr=crown*np.exp(-((k-.62)/.13)**2)*(.20+.055*np.cos(7*w+.6))*(1+.05*math.sin(t*2.2)); parts.append((sheet(np.stack([r*cw,r*sw*p.sy,top+wave(r,w)+cr],-1),True),m_liquid()))
    drops=[]
    for i in range(9): a=i*TAU/9+.35; h_=.27+.10*rnd(i,3)+.02*math.sin(t*1.7+i*2); s_=.020*(.7+.6*rnd(i,7))*crown; drops.append(A_(r0*.70*math.cos(a),r0*.70*p.sy*math.sin(a),top+h_*crown)[None]+ball(1,(10,6))[0]*max(1e-4,s_)*A_(1,1,1.25))
    B=ball(1,(10,6)); parts+=[((d,B[1],B[2],None),m_liquid()) for d in drops]; o=live(c,"liquid",parts,c.inner)
    base=rgb(c.liq); col=mixc(mixc(base,(.92,.045,.03),.88*red),mixc((lum(base),)*3,(.42,.50,.72),.6),.62*pale); o.color=(*col[:3],glow*(1+.95*say)*c.shine)
    P=[]; G=[]
    for i in range(20): # bubbles rise in front of the liquid, small at both ends of their way
        T_=1.5+1.3*rnd(i,1); u=(t/T_+rnd(i,2))%1; a=math.radians((-70+140*rnd(i,4)) if not c.thing else (1 if i%2 else -1)*(50+24*rnd(i,4))); z=z0+.06+(top-z0-.08)*u; r=wall(z)+.010; s_=(.012+.017*rnd(i,5))*math.sin(math.pi*u)**.6*bub; P.append(((B[0]*max(1e-4,s_))+A_(r*math.sin(a)+.012*math.sin(t*3+i),-r*p.sy*math.cos(a),z),B[1],B[2],None))
    st=np.array([(0,0,1),(.16,0,.16),(1,0,0),(.16,0,-.16),(0,0,-1),(-.16,0,-.16),(-1,0,0),(-.16,0,.16),(0,-.12,0)],float)
    for i in range(14): # gold sparks
        a=math.radians((-66+132*rnd(i,11)) if not c.thing else (1 if i%2 else -1)*(48+26*rnd(i,11))); z=z0+.10*sm+(top-z0-.05)*rnd(i,12)+.03*math.sin(t*.9+i); r=wall(z)+.022; s_=.052*(.55+.6*rnd(i,13))*max(0,math.sin(t*(1.5+rnd(i,14))+i*1.9))**2*spk; G.append((st*max(1e-4,s_)+A_(r*math.sin(a),-r*p.sy*math.cos(a),z),st*0+A_(0,-1,0),np.zeros((0,4),int),np.array([(8,(j+1)%8,j) for j in range(8)])))
    live(c,"bubbles",[(g,m_glow("#FFE9D2",.9)) for g in P]+[(g,m_glow("#FFE2A0",2.2)) for g in G],c.inner)
# ---------- things in the hand: gold, ivory, enamel and light, floating over the palm ----------
WIDE=("laptop","house","shop","kitchen","gift") # shown between both hands
class Prop:
    """One thing, made once. Parts that grow, ring or turn are objects of their own."""
    def __init__(s,kind,accent):
        s.kind=kind; s.root=bpy.data.objects.new("prop_"+kind,None); bpy.context.collection.objects.link(s.root); s.moves=[]; s.root.rotation_mode="XYZ"; q=Part(); A,B,DK=accent,S["pal"][1],S["pal"][2]; AU=m_gold(); IV=m_ivory(); AC=m_enamel(A,.30); BC=m_enamel(B,.30); INK=m_ink("#140C18"); GR=m_enamel("#1FA463",.55); RD=m_enamel("#D8262F",.50); GREY=m_ivory("#C9B7C4",.35); LT=m_glow("#FFF4E4",.96)
        def pl(line,m,y=0.,d=.006,r=.003,M=None,to=None): (to or q).add(plate(line,d,r),m,(Matrix.Translation((0,y,0)) if M is None else M))
        def tb(pts,r,m,loop=False,to=None,n=8,up=None): (to or q).add(tube(pts,r,n,up,loop=loop),m)
        def rim(line,r,y,m=AU,to=None): tb(np.stack([line[:,0],np.full(len(line),y),line[:,1]],1),r,m,True,to,7,(0,-1,0))
        def move(how,i,build,at=(0,0,0)): n=Part(); build(n); o=n.obj("part",s.root); o.location=at; s.moves.append((o,how,i,V(at)))
        def bar(x,z,w,h,m,y=-.022,i=0): move("wide",i,lambda n:n.add(plate(rrect(w,h,min(w,h)*.9),.005,.002),m,T(w,0,0)),(x-w,y,z))
        def phone():
            o=rrect(.140,.262,.036,6); pl(o,INK,0,.017,.006); rim(o,.0095,-.004); pl(rrect(.122,.244,.024,5),LT,-.0165,.003,.001)
        def padlock(to,k,m=RD):
            to.add(rbox((.090*k,.034*k,.074*k),.020*k),m,T(0,0,-.03*k)); to.add(tube(curve([(-.056*k,0,.03*k),(-.056*k,0,.085*k),(-.035*k,0,.125*k),(0,0,.140*k),(.035*k,0,.125*k),(.056*k,0,.085*k),(.056*k,0,.03*k)],5),.0155*k,9),AU); to.add(plate(rrect(.090*k,.012*k,.004*k),.036*k,.004*k),AU,T(0,0,.036*k)); to.add(ball((.018*k,.010*k,.018*k),(12,8)),INK,T(0,-.036*k,-.018*k)); to.add(plate([(-.008*k,-.018*k),(-.013*k,-.062*k),(.013*k,-.062*k),(.008*k,-.018*k)],.006*k,.002*k),INK,T(0,-.034*k,0))
        def page(m=IV,curl=.020):
            x=np.linspace(-.190,.190,9)[None]; z=np.linspace(-.262,.262,13)[:,None]; y=curl*np.cos(z*9+.4)*np.ones_like(x)+.02*(x/.19)**2; P=np.stack(np.broadcast_arrays(x,y,z),-1); q.add(sheet(P),m); q.add(sheet(P+A_(0,.008,0),flip=True),m); o=np.concatenate([P[0],P[1:-1,-1],P[-1][::-1],P[1:-1,0][::-1]]); q.add(tube(o+A_(0,.004,0),.0055,6,(0,-1,0),loop=True),AU); return lambda x_,z_:.020*math.cos(z_*9+.4)-.014
        if kind in("phone","ring","chat","lockphone"):
            phone()
            if kind=="ring":
                move("beat",0,lambda n:(n.add(plate(ngon(.068,32),.007,.004),GR),n.add(tube(curve([(-.032,-.010,.022),(-.026,-.012,-.008),(0,-.012,-.030),(.026,-.012,-.028)],5),np.interp(np.linspace(0,1,16),(0,.2,.5,.8,1),(.013,.012,.0075,.012,.013)),8,(0,-1,0)),IV)),(0,-.024,-.01)); bar(0,.150,.066,.013,AC,i=0); bar(0,.112,.040,.009,GREY,i=1)
                for i in range(2):
                    for s_ in(-1,1): r=.205+.065*i; a=np.linspace(-.62,.62,14); move("ring",i,lambda n:n.add(tube(np.stack([s_*r*np.cos(a),0*a,r*1.18*np.sin(a)],1),.0115,8,(0,-1,0)),AU),(0,-.004,.0))
            else:
                pl(rrect(.122,.030,.020,4,0,.214),GR if kind=="chat" else AC,-.021,.004,.002); pl(ngon(.017,16,0,-.088,.214),IV,-.026,.003,.001)
                for i in range(4): w=(.070,.056,.074,.044)[i]; bar((-.030,.044)[i%2] if kind=="chat" else -.100+w,.142-.082*i,w,.026 if kind=="chat" else .017,((GREY,GR) if kind=="chat" else (AC,GREY))[i%2],i=i)
            if kind=="lockphone": move("pop",0,lambda n:padlock(n,1.42),(0,-.085,-.050))
        elif kind=="laptop":
            q.add(rbox((.330,.200,.014),.012),m_enamel(mix_hex(DK,"#FFFFFF",.16),.10),T(0,-.02,-.185)); q.add(rbox((.300,.120,.004),.003),INK,T(0,-.03,-.169)); o=rrect(.330,.205,.022,4); M=T(0,.185,.035,-10); q.add(plate(o,.012,.005),INK,M); q.add(tube(np.stack([o[:,0],np.full(len(o),-.004),o[:,1]],1),.0085,7,(0,-1,0),loop=True),AU,M); q.add(plate(rrect(.306,.180,.010),.003,.001),LT,M@T(0,-.012,0)); q.add(plate(rrect(.306,.024,.008,3,0,.156),.003,.001),AC,M@T(0,-.016,0))
            for i,h in enumerate((.055,.085,.120,.165)): n=Part(); n.add(plate(rrect(.030,h/2,.008,3,0,h/2),.005,.002),AC if i==3 else BC if i==1 else GREY); o=n.obj("bar",s.root,at=M@T(-.165+.110*i,-.020,-.130)); s.moves.append((o,"tall",i,None))
        elif kind in("paper","form","report"):
            y=page(); head=GR if kind=="report" else AC; q.add(plate(rrect(.105,.018,.008,3,-.045,0),.004,.002),head,T(0,y(0,.200),.200)); 
            if kind=="paper": [bar(-.03*(i==3),.120-.068*i,.135-.03*(i==3),.0095,GREY,y(0,.12-.068*i)-.002,i) for i in range(5)]; q.add(plate(ngon(.030,20,0,.110,0),.007,.003),RD,T(0,y(0,-.20),-.205))
            if kind=="form":
                for i in range(4): z=.110-.085*i; q.add(tube(np.stack([-.135+.022*np.array([-1,1,1,-1]),np.full(4,y(0,z)-.002),z+.022*np.array([-1,-1,1,1])],1),.0048,6,(0,-1,0),loop=True),AU); bar(.040,z,.105,.0095,GREY,y(0,z)-.002,i); (move("pop",i+1,lambda n:n.add(tube([(-.016,0,.002),(-.004,0,-.014),(.022,0,.022)],.0072,7,(0,-1,0)),GR),(-.135,y(0,z)-.012,z)) if i<3 else None)
            if kind=="report":
                for i,h in enumerate((.06,.10,.085,.15)): n=Part(); n.add(plate(rrect(.026,h/2,.006,3,0,h/2),.005,.002),(GREY,BC,GREY,GR)[i]); o=n.obj("bar",s.root,at=T(-.115+.076*i,y(0,-.03)-.006,-.075)); s.moves.append((o,"tall",i,None))
                [bar(0,-.125-.050*i,.130,.0085,GREY,y(0,-.125-.05*i)-.002,i+2) for i in range(2)]
        elif kind=="mail":
            o=rrect(.275,.185,.016,3); pl(o,IV,0,.012,.005); rim(o,.0075,0); tb([(-.262,-.017,.168),(0,-.024,-.030),(.262,-.017,.168)],.0068,AU); tb([(-.262,-.015,-.168),(-.085,-.016,.030)],.0050,AU); tb([(.262,-.015,-.168),(.085,-.016,.030)],.0050,AU); move("pop",0,lambda n:(n.add(plate(ngon(.054,28),.011,.006),RD),n.add(plate(ngon(.030,5,90),.005,.002),AU,T(0,-.012,0))),(0,-.036,-.012))
        elif kind=="book":
            q.add(rbox((.205,.046,.272),.012),AC); q.add(rbox((.200,.036,.258),.004),IV,T(.012,0,0)); q.add(rbox((.205,.010,.272),.006),AC,T(0,-.040,0)); o=rrect(.165,.232,.012,4,.012); rim(o,.0055,-.052); q.add(plate(np.array([(math.cos(a)*(.062 if i%2==0 else .030)+.012,math.sin(a)*(.062 if i%2==0 else .030)+.04) for i,a in enumerate(np.arange(16)*TAU/16+math.pi/2)]),.006,.003),AU,T(0,-.053,0)); pl(rrect(.085,.011,.005,3,.012,-.100),AU,-.052,.004,.002); [q.add(rbox((.008,.050,.010),.003),AU,T(-.202,0,z)) for z in(-.17,.17)]; tb(curve([(.06,-.01,-.26),(.07,-.02,-.31),(.055,-.02,-.36)],4),[.010]*8+[.014],RD)
        elif kind=="key":
            q.add(tube([(0,0,.085),(0,0,-.275)],.021,12),AU); [tb(np.stack([.066*np.cos(a)+x,0*a,.066*np.sin(a)+z],1),.0185,AU,True) for x,z in((-.062,.150),(.062,.150),(0,.248)) for a in [np.arange(24)*TAU/24]]; q.add(ball((.036,.024,.036),(16,10)),AC,T(0,0,.170)); [q.add(rbox((w,.012,.019),.004),AU,T(w,0,z)) for w,z in((.070,-.245),(.050,-.195),(.062,-.150))]; q.add(lathe([(.021,-.012),(.032,-.008),(.032,.008),(.021,.012)],20),AU,T(0,0,.070)); q.add(lathe([(.021,-.008),(.028,-.005),(.028,.005),(.021,.008)],20),AU,T(0,0,.030))
        elif kind=="lock": padlock(q,2.35)
        elif kind=="money":
            for i,(a,x,z) in enumerate(((17,-.03,.06),(3,.01,.02),(-11,.04,-.03))): M=T(x,.020-.020*i,z,0,a); q.add(plate(rrect(.255,.128,.012,3),.005,.002),GR if i%2 else m_enamel("#46BE84",.5),M); o=rrect(.232,.106,.008,3); q.add(tube(np.stack([o[:,0],np.full(len(o),-.007),o[:,1]],1),.0038,6,(0,-1,0),loop=True),IV,M); q.add(plate(ngon(.050,24),.004,.002),IV,M@T(0,-.006,0))
            def coin(n): n.add(lathe([(.0001,-.016),(.098,-.016),(.108,-.008),(.108,.008),(.098,.016),(.0001,.016)],40),AU,T(0,0,0,90)); n.add(tube([(.084*math.cos(a),-.018,.084*math.sin(a)) for a in np.arange(32)*TAU/32],.0045,6,loop=True),AU); D=m_ink("#4A2408"); [n.add(tube(np.array(l),.0072,7,(0,-1,0)),D) for l in(((-.036,-.022,.048),(.040,-.022,.048)),((-.036,-.022,.018),(.040,-.022,.018)),curve([(-.030,-.022,.048),(.010,-.022,.044),(.020,-.022,.026),(.008,-.022,.002),(-.030,-.022,-.006)],5),((-.026,-.022,-.006),(.024,-.022,-.056)))]
            move("pop",0,coin,(.150,-.060,-.125))
        elif kind in("house","shop"):
            q.add(rbox((.225,.150,.150),.008),IV,T(0,0,-.080)); q.add(rbox((.262,.185,.014),.006),AU,T(0,0,-.236)); W_=m_glow("#FFD98C",1.15)
            if kind=="house":
                q.add(plate([(-.225,.068),(.225,.068),(0,.240)],.146,.004),IV); [q.add(rbox((.172,.182,.014),.007),RD,T(s_*.133,0,.160,0,s_*37.5)) for s_ in(-1,1)]; tb([(0,-.185,.262),(0,.185,.262)],.012,AU); q.add(rbox((.030,.030,.060),.005),IV,T(.130,.02,.235)); pl(np.concatenate([[(-.050,-.222),(.050,-.222)],[(.050*math.cos(a),-.090+.050*math.sin(a)) for a in np.linspace(0,math.pi,10)]]),m_enamel(A,.35),-.152,.006,.003); q.add(ball(.009,(8,6)),AU,T(.030,-.162,-.140)); [(pl(rrect(.036,.040,.006,2,x,-.070),W_,-.151,.004,.001),rim(rrect(.036,.040,.006,2,x,-.070),.0055,-.155),tb([(x,-.158,-.108),(x,-.158,-.032)],.0035,AU),tb([(x-.034,-.158,-.070),(x+.034,-.158,-.070)],.0035,AU)) for x in(-.140,.140)]; pl(ngon(.032,20,0,0,.140),W_,-.150,.004,.001); rim(ngon(.032,20,0,0,.140),.0055,-.152)
            else:
                pl(rrect(.120,.080,.008,3,-.075,-.090),W_,-.151,.004,.001); rim(rrect(.120,.080,.008,3,-.075,-.090),.0065,-.155); pl(rrect(.044,.105,.006,3,.140,-.118),m_enamel(A,.35),-.152,.006,.003); q.add(ball(.009,(8,6)),AU,T(.112,-.162,-.12)); [pl(rrect(.020,.026,.006,2,x,-.140),(AC,BC,RD)[i],-.158,.006,.003) for i,x in enumerate((-.150,-.080,-.010))]
                for i in range(6): x=-.215+.086*i; m=AC if i%2 else IV; a=np.linspace(0,1,8)[:,None]; X=x+.043*np.linspace(-1,1,7)[None]; q.add(sheet(np.stack(np.broadcast_arrays(X,-.30+.17*a,.070+.115*a-.018*(1-a)**6),-1)),m); q.add(plate(np.concatenate([[(x-.043,.078),(x-.043,.052)],[(x+.043*math.cos(t),.052-.034*math.sin(t)) for t in np.linspace(math.pi,0,9)[1:-1]],[(x+.043,.052),(x+.043,.078)]])[::-1],.005,.002),m,T(0,-.302,0))
                q.add(rbox((.235,.030,.050),.008),m_enamel(DK,.12),T(0,-.120,.215)); pl(rrect(.150,.014,.006,3,0,.215),AU,-.154,.005,.002)
        elif kind=="kitchen":
            q.add(rbox((.310,.120,.115),.006),AC,T(0,0,-.175)); q.add(rbox((.325,.138,.013),.006),IV,T(0,-.006,-.050)); q.add(rbox((.310,.010,.150),.004),m_enamel(mix_hex(A,"#FFFFFF",.62),.30),T(0,.105,.100)); q.add(rbox((.310,.060,.078),.006),AC,T(0,.050,.215)); [rim(rrect(.088,.090,.006,3,x,-.180),.0050,-.122) for x in(-.205,0,.205)]; [rim(rrect(.088,.058,.006,3,x,.215),.0045,-.012) for x in(-.205,0,.205)]; [tb([(x-.026,-.132,-.105),(x+.026,-.132,-.105)],.0058,AU) for x in(-.205,0,.205)]; tb(curve([(.150,.050,-.040),(.150,.050,.040),(.150,.018,.078),(.150,-.030,.060)],5),.0095,AU); q.add(ball((.062,.042,.010),(16,6)),INK,T(.150,-.020,-.040)); q.add(lathe([(.030,0),(.052,.012),(.054,.058),(.050,.062)],20),m_enamel(B,.3),T(-.160,-.020,-.037)); [tb(curve([(-.160+x,-.020,.040),(-.165+x*1.6,-.022,.072),(-.155+x*2,-.020,.100)],4),[.004]*8+[.002],IV) for x in(-.014,.014)]
        elif kind=="bottle":
            q.add(lathe(curve([(.052,-.255),(.108,-.250),(.120,-.215),(.120,.045),(.105,.105),(.050,.150),(.044,.172)],7),36,.72),m_clear()); q.add(lathe(curve([(.02,-.236),(.094,-.232),(.102,-.205),(.102,.020),(.0001,.024)],6),36,.72),m_enamel("#3FA9E0",.7)); q.add(rbox((.060,.045,.050),.014),AC,T(0,0,.222)); q.add(tube([(.050*math.cos(a),.038*math.sin(a),.172) for a in np.arange(28)*TAU/28],.011,8,loop=True),AU); pl(rrect(.076,.070,.010,3,0,-.095),IV,-.090,.004,.002); rim(rrect(.076,.070,.010,3,0,-.095),.0045,-.094); pl(rrect(.044,.009,.004,3,0,-.075),AC,-.097,.003,.001); pl(rrect(.032,.006,.003,3,0,-.105),GREY,-.097,.003,.001)
        elif kind=="gift":
            q.add(rbox((.205,.165,.140),.010),AC,T(0,0,-.060)); q.add(rbox((.222,.180,.040),.010),AC,T(0,0,.110)); q.add(rbox((.034,.186,.184),.005),AU,T(0,0,-.018)); q.add(rbox((.226,.034,.184),.005),AU,T(0,0,-.018))
            for s_ in(-1,1): q.add(tube(curve([(0,-.02,.158),(s_*.070,-.05,.250),(s_*.150,-.04,.245),(s_*.120,-.02,.180),(0,-.02,.158)],8),.030,10,(0,-1,0),.34),AU); q.add(tube(curve([(0,-.03,.160),(s_*.060,-.10,.165),(s_*.115,-.170,.150)],6),.024,8,(0,-.6,1),.25),AU)
            q.add(ball((.036,.030,.030),(14,9)),AU,T(0,-.035,.172))
        elif kind=="mega":
            M=T(-.03,0,.03)@Matrix.Rotation(math.radians(-34),4,"Z")@Matrix.Rotation(math.radians(-10),4,"Y"); H_=Matrix.Rotation(math.radians(90),4,"Y"); q.add(lathe(curve([(.052,-.205),(.056,-.16),(.070,-.05),(.110,.08),(.200,.205)],8),40),AC,M@H_); q.add(lathe(curve([(.198,.204),(.104,.08),(.050,-.05)],6)[::-1],40),m_enamel(B,.45),M@H_); q.add(tube([(.205,.202*math.cos(a),.202*math.sin(a)) for a in np.arange(40)*TAU/40],.0135,8,loop=True),AU,M); q.add(lathe([(.0001,-.250),(.040,-.245),(.050,-.205),(.052,-.200)],24),AU,M@H_); q.add(tube(curve([(-.085,0,-.060),(-.090,0,-.150),(-.125,0,-.215)],5),.022,10),AU,M); q.add(ball(.045,(14,9)),AU,M@T(.02))
            for i in range(3): r=.070+.055*i; a=np.linspace(-.70,.70,12); move("ring",i,lambda n:n.add(tube(np.stack([.175+r*np.cos(a),0*a,.075+r*np.sin(a)],1),.0115,8,(0,-1,0)),AU),(0,-.12,0))
        elif kind=="cup":
            q.add(lathe(curve([(.040,-.140),(.052,-.128),(.105,-.085),(.140,.010),(.150,.090)],7),40),IV,T(-.02)); q.add(lathe([(.0001,.070),(.140,.070)],40),m_enamel("#A8571F",.30),T(-.02)); q.add(tube([(-.02+.150*math.cos(a),.150*math.sin(a),.090) for a in np.arange(40)*TAU/40],.0085,8,loop=True),AU); q.add(tube([(-.02+.1435*math.cos(a),.1435*math.sin(a),.030) for a in np.arange(40)*TAU/40],.0055,7,loop=True),AC); q.add(tube(curve([(.108,0,.055),(.185,0,.070),(.205,0,.010),(.160,0,-.050),(.092,0,-.065)],7),.0145,9),AU); q.add(lathe(curve([(.050,-.150),(.150,-.138),(.215,-.112),(.222,-.104)],6),44),IV,T(-.02)); q.add(tube([(-.02+.222*math.cos(a),.222*math.sin(a),-.104) for a in np.arange(44)*TAU/44],.0065,7,loop=True),AU)
            for i,x in enumerate((-.07,.0)): move("steam",i,lambda n:n.add(tube(curve([(0,0,0),(.022,0,.05),(-.016,0,.10),(.010,0,.155)],6),np.interp(np.linspace(0,1,19),(0,.4,1),(.004,.0105,.003)),8),IV),(x,0,.115))
        elif kind=="clock":
            q.add(lathe([(.0001,-.030),(.200,-.030),(.222,-.016),(.222,.016),(.200,.030),(.0001,.030)],48),AU,T(0,0,0,90)); pl(ngon(.188,48),IV,-.031,.004,.002); q.add(tube([(.190*math.cos(a),-.036,.190*math.sin(a)) for a in np.arange(48)*TAU/48],.010,8,loop=True),AU); [pl(rrect(.0075,.019 if i%3 else .030,.003,2,0,.146),INK if i%3 else AC,0,.004,.001,Matrix.Rotation(math.radians(30*i),4,"Y")@T(0,-.036,0)) for i in range(12)]; tb([(.026*math.cos(a),0,.268+.026*math.sin(a)) for a in np.arange(20)*TAU/20],.0085,AU,True); q.add(rbox((.018,.014,.018),.006),AU,T(0,0,.232))
            move("hour",0,lambda n:n.add(tube([(0,0,-.018),(0,0,.092)],[.0125,.0085],8),INK),(0,-.046,0)); move("minute",0,lambda n:n.add(tube([(0,0,-.022),(0,0,.142)],[.0095,.0060],8),AC),(0,-.054,0)); q.add(ball((.018,.012,.018),(12,8)),AU,T(0,-.060,0))
        elif kind=="star":
            R=[(.255 if i%2==0 else .108) for i in range(10)]; L=np.array([(r*math.sin(i*TAU/10),0,r*math.cos(i*TAU/10)) for i,r in enumerate(R)]); f=A_(0,-.075,0); b_=A_(0,.075,0)
            for i in range(10):
                k=(i+1)%10
                for tip,o in((f,(L[i],L[k])),(b_,(L[k],L[i]))): P=np.array([tip,o[1],o[0]]); N=unit(np.cross(P[1]-P[0],P[2]-P[0])); N=N*(-1 if N@A_(0,tip[1],0)<0 else 1); q.add((P,np.tile(N,(3,1)),np.zeros((0,4),int),np.array([[0,1,2]])),m_gold(.24,(.30,.62,.42,.75)[(i*3+(0 if tip[1]<0 else 1))%4]))
            for i in range(4): a=.7+i*1.6; move("twinkle",i,lambda n:n.add((np.array([(0,0,1),(.16,0,.16),(1,0,0),(.16,0,-.16),(0,0,-1),(-.16,0,-.16),(-1,0,0),(-.16,0,.16),(0,-.12,0)])*.055,np.tile([0,-1.,0],(9,1)),np.zeros((0,4),int),np.array([(8,(j+1)%8,j) for j in range(8)])),m_glow("#FFE2A0",2.)),(.245*math.cos(a),-.05,.235*math.sin(a)))
        else: # chart
            o=rrect(.285,.215,.018,4); pl(o,IV,.012,.010,.004); rim(o,.0095,.010); tb([(-.235,-.004,.150),(-.235,-.004,-.160),(.240,-.004,-.160)],.0062,AU)
            for i,h in enumerate((.075,.125,.170,.255)): n=Part(); n.add(plate(rrect(.036,h/2,.008,3,0,h/2),.012,.004),(GREY,BC,BC,AC)[i]); o=n.obj("bar",s.root,at=T(-.165+.112*i,-.014,-.152)); s.moves.append((o,"tall",i,None))
            move("pop",4,lambda n:(n.add(tube([(-.170,0,-.045),(-.055,0,.030),(.045,0,.015),(.170,0,.125)],.0085,8,(0,-1,0)),GR),n.add(plate([(.205,.158),(.142,.142),(.186,.092)],.008,.003),GR)),(0,-.040,.020))
        o=q.obj("thing",s.root); s.hide()
    def hide(s): s.root.location=(0,0,-60)
    def show(s,M,t,dt):
        """dt: seconds since this thing came. Its small parts follow one after the other."""
        s.root.matrix_basis=M; g=lambda i,d=.45:float(smooth((dt-.28-.10*i)/d)); 
        for o,how,i,at in s.moves:
            if how=="wide": o.scale=(max(.002,g(i)),1,1)
            elif how=="tall": o.scale=(1,1,max(.004,g(i,.6)))
            elif how=="pop": k=max(.002,g(i,.5)); o.scale=(k,)*3
            elif how=="beat": o.scale=(1+.07*math.sin(t*5.2),)*3
            elif how=="ring": u=(t*.85-i*.22)%1; k=math.sin(math.pi*u)**1.2; o.scale=(.90+.12*u,)*3 if k>.02 else (.002,)*3; o.scale=(o.scale[0],max(.05,k),o.scale[2]); o.location=(0,at[1] if k>.05 else .5,at[2])
            elif how=="steam": u=(t*.42+i*.5)%1; o.location=(at[0]+.010*math.sin(t*1.7+i),at[1],at[2]+.045*u); k=max(.01,math.sin(math.pi*u)**.7); o.scale=(k,k,.55+.45*k)
            elif how in("hour","minute"): o.rotation_euler=(0,(t*.22+.9 if how=="hour" else t*1.6+3.6),0)
            elif how=="twinkle": o.scale=(max(.002,max(0,math.sin(t*2.1+i*1.7))**2),)*3
def show_props(o,t,R):
    """Which thing is in the hand now: the old one turns away on its edge, the new one turns in."""
    c=o["c"]; K=o["keys"]; kind=lambda k:("phone" if k.get("call") else k.get("prop","")) or ""; i=max([0]+[j for j,k in enumerate(K) if k["t"]<=t+1e-6]); j=i
    while j>0 and kind(K[j])==kind(K[j-1]): j-=1
    now,was=kind(K[j]),kind(K[j-1]) if j else ""; dt=t-K[j]["t"] if j else 9.; u=dt/.52
    for q in c.props.values(): q.hide()
    if u<.42 and was: name,a,k=was,90*float(smooth(u/.42)),1; age=9.
    else: name,a=now,-88*(1-float(smooth((u-(.42 if was else .12))/.58))); k=1 if was else max(.001,float(smooth((u-.05)/.7))); age=dt
    if name and name in c.props and k>.002: s=o["seed"]; c.props[name].show(R@T(0,0,.012*math.sin(t*1.1+s),0,0,a+4*math.sin(t*.8+s))@Matrix.Scale(k*c.size*c.grow,4),t,age)
def make_figure(c,look):
    """Build 0: a tall bottle. The liquid in it is the feeling."""
    q=Part(); G=m_clear(); AU=m_gold(); p=c.prof=c.vat=Prof(body_profile(look)); c.shoulder=A_(p.r(1.86)-.015,0,1.86)
    q.add(lathe(np.concatenate([[(.10,.10)],p.P]),64,p.sy,60),G); q.obj("shell",c.body)
    f=Part(); f.add(lathe([(.02,0),(.33,0),(.34,.012),(.335,.03),(.20,.045),(.10,.06),(.07,.09),(.07,.12)],56),AU); f.obj("foot",c.root)
    n=Part(); n.add(lathe([(.088,2.025),(.118,2.03),(.126,2.045),(.118,2.06),(.092,2.066),(.092,2.074),(.108,2.08),(.112,2.09),(.106,2.10),(.080,2.106)],32),AU); n.add(lathe(curve([(.078,2.09),(.066,2.18),(.064,2.27),(.080,2.36),(.105,2.44)],5),24),c.mats["skin"]); n.obj("neck",c.body); clothes(c,look); hair(c,look); extras(c,look)
def column(q,shape,r,h,m):
    """A plinth of dark marble: round with flutes, square with a gold frame, or eight-sided."""
    AU=m_gold(); ring=lambda z,k,t=.010:q.add(tube([(k*math.cos(a),k*math.sin(a),z) for a in np.arange(56)*TAU/56],t,8,loop=True),AU)
    if shape==0:
        a=np.arange(160)*TAU/160; z=np.array([.07,.085,.12,h-.12,h-.085,h-.07])[:,None]; d=np.array([0,.3,1,1,.3,0])[:,None]; R=r*(1-.075*d*(.5-.5*np.cos(20*a))**.7); q.add(sheet(np.stack([R*np.cos(a),R*np.sin(a),np.broadcast_to(z,R.shape)],-1),True),m)
        for z0,z1 in((0,.07),(h-.07,h)): q.add(lathe([(.0001,z0),(r*1.13,z0),(r*1.13,z1),(.0001,z1)],56),m)
        ring(.074,r*1.05); ring(h-.074,r*1.05)
    elif shape==1:
        b=r*.90; q.add(rbox((b,b*.86,(h-.12)/2),.014),m,T(0,0,h/2)); [q.add(rbox((b*1.12,b*.97,.030),.008),m,T(0,0,z)) for z in(.030,h-.030)]
        for k,t in((.80,.0085),(.70,.0045)): o=rrect(b*k,(h-.12)/2-.05*(1+(.8-k)*3),.02,4,0,h/2); q.add(tube(np.stack([o[:,0],np.full(len(o),-b*.86-.002),o[:,1]],1),t,7,(0,-1,0),loop=True),AU)
    else:
        q.add(lathe([(.0001,0),(r*1.16,0),(r*1.16,.06),(r*1.02,.09),(r*.86,h-.09),(r*1.04,h-.06),(r*1.04,h),(.0001,h)],8,1,10),m,T(0,0,0,0,0,22.5)); [q.add(tube([(k*math.cos(a),k*math.sin(a),z) for a in np.radians(22.5+45*np.arange(8))],.009,7,loop=True),AU) for z,k in((.075,r*1.09),(h-.075,r*.95))]
def make_bust(c,look):
    """Build 1: a porcelain bust, mended with gold, on a drum of glass and a plinth. The forearms float free."""
    wear=look.get("wear","tee"); wo=bool(look.get("woman")); AU=m_gold(); w={"tee":.45,"shirt":.46,"hoodie":.49,"apron":.455,"jacket":.545,"coat":.525,"kurta":.46,"drape":.43}[wear]*(.87 if wo else 1); K=A_(.36,.42,.57,.80,.96,1.,.97 if wear in("jacket","coat") else .93,.72,.42,.27)
    P=curve(np.stack([K*w,A_(1.385,1.42,1.52,1.66,1.80,1.90,1.98,2.05,2.11,2.16)],1),8); p=c.prof=Prof(P[:,0],P[:,1],.57,neck=False); c.shoulder=A_(w,0,1.88); c.vat=Prof(A_(.25,.265,.265,.25),A_(.80,.84,1.28,1.34),1.,2.,.86,1.29,.030,False); skin=c.mats["skin"]
    q=Part(); q.add(lathe(np.concatenate([[(.0001,1.385)],P]),76,p.sy,60),c.cloth(look.get("top","#8E2F56"))); bare={"tee":1.985,"drape":1.94,"kurta":2.06,"apron":2.0}.get(wear,2.075); i=P[:,1]>bare; q.add(lathe(P[i]+A_(.004,0),64,p.sy,60),skin); a=np.arange(56)*TAU/56; e=lambda z,g:np.stack([(p.r(z)+g)*np.cos(a),(p.r(z)+g)*p.sy*np.sin(a),np.full(56,z)],1); q.add(tube(e(bare,.003),.0105,7,loop=True),AU); q.add(tube(e(1.392,.004),.016,8,loop=True),AU)
    q.add(lathe(curve([(.150,2.11),(.104,2.19),(.093,2.27),(.104,2.36),(.13,2.44)],5),30),skin); q.obj("bust",c.body); clothes(c,look); hair(c,look); extras(c,look)
    b=Part(); C=S["c"]; shape={"tee":0,"shirt":1,"hoodie":2,"apron":1,"jacket":1,"coat":2,"kurta":0,"drape":0}[wear]; column(b,shape,.31,.79,m_marble(hexof(lit(C["line"],.034)),mix_hex(S["pal"][1],"#FFFFFF",.2)))
    b.add(lathe([(.0001,.80),(.25,.80),(.265,.84),(.265,1.28),(.25,1.34),(.0001,1.342)],56),m_clear()); b.add(lathe([(.0001,.788),(.262,.788),(.276,.800),(.262,.814),(.0001,.814)],48),AU); b.add(lathe([(.0001,1.330),(.252,1.330),(.264,1.344),(.250,1.358),(.17,1.372),(.0001,1.386)],48),AU); [b.add(tube([(.268*math.cos(x),.268*math.sin(x),.80),(.268*math.cos(x),.268*math.sin(x),1.34)],.0065,6),AU) for x in np.radians((-28,-152,45,135))]; b.obj("base",c.root)
    n=Part(); f=1 if c.seed%2 else -1; pts=lambda L:p.at(f*np.array([x[0] for x in L],float),np.array([x[1] for x in L],float),.002); M=m_seam()
    for L in([(62,1.97),(55,1.90),(44,1.86),(41,1.76),(30,1.70),(27,1.60),(14,1.53)],[(41,1.76),(52,1.70),(56,1.62)],[(30,1.70),(20,1.74)]): n.add(tube(pts(L),np.linspace(.0085,.0045,len(L)),6),M)
    c.seams.append(n.obj("seam",c.body))
def make_wire(c,look):
    """Build 2: drawn from gold wire and filled with coloured glass. The light in the glass is the feeling."""
    wear=look.get("wear","tee"); wo=bool(look.get("woman")); AU=m_gold(); top=look.get("top","#8E2F56"); hem,flare,low={"tee":(1.02,.265,1.02),"shirt":(.96,.265,.96),"hoodie":(1.0,.31,1.0),"apron":(.58,.27,1.02),"jacket":(.92,.30,.92),"coat":(.36,.42,.36),"kurta":(.52,.35,.52),"drape":(.05,.45,.05)}[wear]; sh,ch,wa,hi=(.285,.262,.172,.262) if wo else (.355,.312,.235,.260); x=dict(hoodie=.035,jacket=.030,coat=.025).get(wear,0.)
    p=c.prof=Prof(A_(flare,hi+(flare-hi)*.42,hi+x*.5,wa+x,ch+x,sh+x,sh*.78+x),A_(hem,(hem+1.14)/2,1.14,1.36,1.64,1.84,1.96),.50); c.shoulder=A_(p.r(1.87)-.010,0,1.87); c.zmap=lambda z:np.where(np.asarray(z)<1.10,np.maximum(hem,hem+(np.asarray(z)-.24)/.86*(1.10-hem)),z); c.zlow=hem
    q=Part(); z=np.linspace(low,2.06,30)[:,None]; tones=(mix_hex(top,"#FFFFFF",.20),top,mix_hex(top,"#000000",.28)); J=lambda u:np.broadcast_to(u,(30,np.shape(u)[-1]))
    for i in range(12): u=-180+30*i; k=int(abs(u+15)//30); q.add(sheet(p.at(J(np.linspace(u,u+30,5)[None]),z,0)),c.cloth(tones[(0,1,2,1,2,1)[k]]))
    for u in range(-90,91,30): q.add(tube(p.at(np.full(30,u),z[:,0],.003),.0145 if abs(u)==90 else .0068,7),AU)
    n=Part(); n.add(tube(curve([(0,0,2.0),(0,.02,2.18),(0,.10,2.32),(0,.19,2.43)],5),np.linspace(.066,.070,16),14,(0,1,.2),.6),c.mats["skin"]); n.obj("neck",c.body); [q.add(tube(curve([(s_*.090,0,2.045),(s_*.066,.012,2.12),(s_*.064,.085,2.30),(s_*.070,.19,2.43)],5),.0095,7),AU) for s_ in(-1,1)]; q.add(tube([(.105*math.cos(a),.075*math.sin(a),2.052) for a in np.arange(32)*TAU/32],.015,8,loop=True),AU); c.lit.append(q.obj("shell",c.body))
    g=Part(); LO=c.cloth(look.get("low","#33415F")); SH=m_enamel(look.get("shoe") or mix_hex(look.get("low","#33415F"),"#000000",.4),.25)
    for s_ in(-1,1):
        if wear!="drape":
            P=curve([(s_*.112,.0,max(low+.10,1.0)),(s_*.140,-.03,.62),(s_*.120,.01,.34),(s_*.128,.0,.11)],8); R=np.interp(np.linspace(0,1,len(P)),(0,.45,.75,1),(.112,.090,.070,.058)); g.add(tube(P,R,14,(0,-1,0),.55),LO); [g.add(tube(P+A_(k,0,0)*R[:,None],.0105,7),AU) for k in(-1,1)]; g.add(tube(P+A_(0,-.56,0)*R[:,None],.0058,6),AU)
        X=s_*(.128 if wear!="drape" else .11); g.add(ball((.062,.130,.046),(16,9)),SH,T(X,-.085,.052,0,0,s_*7)); g.add(tube([(X,.03,.018),(X-s_*.012,-.20,.018)],[.050,.018],9,(0,0,1),.35),AU)
    c.lit.append(g.obj("legs",c.body)); clothes(c,look); wire_hair(c,look); extras(c,look)
    f=Part(); f.add(lathe([(.0001,0),(.36,0),(.37,.008),(.36,.018),(.0001,.018)],56),AU); f.obj("foot",c.root)
def wire_hair(c,look):
    """Hair as panes of glass between bent wires, flat like a drawing. Places are given round the face: angle from the crown, 1 is its edge."""
    sk=c.skull; W,Hh=sk.w,sk.h; k=look.get("hair","crop"); hc=look.get("hairColor","#1B1512"); hc=mix_hex(hc,"#7A4322",.55) if lum(rgb(hc))<.05 else hc; HA,HB=c.hm(hc),c.hm(mix_hex(hc,"#D08A4A" if lum(rgb(hc))<.3 else "#FFFFFF",.22)); hat=look.get("hatColor") or look.get("top2","#EDBB72"); HT,HU=c.hat(hat),c.hat(mix_hex(hat,"#3A1408",.28)); AU=m_gold(); q=Part(); I=np.interp
    def at(a,r,push=.014):
        a=np.radians(np.asarray(a,float)); a,r=np.broadcast_arrays(a,np.asarray(r,float)); P=sk.front(W*r*np.sin(a),Hh*r*np.cos(a)); P[...,1]-=push; return P
    def fan(a0,a1,ri,ro,m,strands=(),n=41,rw=.0105,push=.014,rows=6,puff=.030):
        """A pane between two lines round the face."""
        a=np.linspace(a0,a1,n); i,o=I(a,*ri),I(a,*ro); j=np.linspace(0,1,rows)[:,None]; P=at(a[None],i+(o-i)*j,push); P[...,1]-=puff*np.sin(j*math.pi); q.add(sheet(P),m); ring=abs(a1-a0)>=359
        if ring: [q.add(tube(P[x,:-1],rw,7,loop=True),AU) for x in(0,-1)]
        else: q.add(tube(np.concatenate([P[0],P[1:-1,-1],P[-1][::-1],P[1:-1,0][::-1]]),rw,7,loop=True),AU)
        for f in strands: J=f if callable(f) else (lambda x,f=f:np.full(len(x),f)); y=np.clip(J(np.linspace(0,1,n)),0,1); q.add(tube(at(a,i+(o-i)*y,push+.004+puff*np.sin(y*math.pi)),.0058,6),AU)
    CR=((-104,-84,-66,-40,0,40,66,84,104),(1.0,.97,.84,.70,.62,.70,.84,.97,1.0)); SF=((-128,-100,-70,-40,0,40,70,100,128),(1.0,.99,.90,.80,.80,.80,.90,.99,1.0)); flat=lambda *v:((-180,-128,-104,-80,-50,-20,0,20,50,80,104,128,180),(v[-1],v[-1],*v[::-1][:-1],v[0],*v[1:],v[-1]) if False else tuple(v[min(len(v)-1,x)] for x in(6,5,4,3,2,1,0,1,2,3,4,5,6)))
    if k=="crop": fan(-102,102,CR,flat(1.17,1.17,1.16,1.12,1.03,1.02,1.0),HA,(.5,))
    elif k=="side": fan(-104,-24,((-104,-84,-60,-24),(1.0,.96,.80,.74)),((-104,-70,-24),(1.03,1.13,1.16)),HB,(.5,)); fan(-26,104,((-26,0,36,60,84,104),(.74,.62,.58,.76,.97,1.0)),((-26,-4,24,56,86,104),(1.16,1.36,1.38,1.24,1.07,1.02)),HA,(.33,.66),puff=.05)
    elif k=="slick":
        for i in range(5): a=-66+26.4*i; fan(a,a+26.4,((-104,-66,-30,0,30,66,104),(1.0,.86,.70,.64,.70,.86,1.0)),((-104,-66,-34,0,34,66,104),(1.03,1.13,1.28,1.35,1.28,1.13,1.03)),HA if i%2 else HB,(),n=11,puff=.05)
        [fan(*x,((-104,-66,66,104),(1.0,.86,.86,1.0)),((-104,-66,66,104),(1.02,1.14,1.14,1.02)),HA,(),n=15) for x in((-104,-66),(66,104))]
    elif k=="spark":
        fan(-102,102,CR,flat(1.13,1.13,1.13,1.10,1.03,1.02,1.0),HA,(.5,))
        for a,l,w in((-30,.34,.080),(1,.48,.098),(32,.33,.078)): d=A_(math.sin(math.radians(a)),0,math.cos(math.radians(a))); n=A_(d[2],0,-d[0]); b=at(a*.55,1.06)+A_(0,.01,0); f=np.linspace(0,1,15); L=w*np.sin(math.pi*np.clip(f*.82+.18,0,1))**.8; M=b+d*l*f[:,None]+n*(.05*np.sin(f*3.0))[:,None]; o=np.concatenate([M+n*L[:,None],(M-n*L[:,None])[::-1]]); q.add(sheet(np.stack([M-n*L[:,None],M,M+n*L[:,None]],1)),HB); q.add(tube(o,.0105,7,loop=True),AU); q.add(tube(M[1:-2]+A_(0,-.006,0),.0058,6),AU)
    elif k=="curly":
        fan(-100,100,CR,flat(1.10,1.10,1.10,1.08,1.02,1.0,1.0),HA)
        for i in range(17):
            row=0 if i<10 else 1; n=10 if row==0 else 7; j=i if row==0 else i-10; a=-104+208*j/(n-1) if row==0 else -72+144*j/(n-1); C=at(a,1.14 if row==0 else 1.40,.02+.012*(i%2)); R=.112*(1+.12*rnd(i)); w=np.linspace(0,TAU*2.1,34); g=np.linspace(1,.12,34)*R; s_=1 if i%2 else -1; q.add(plate(ngon(R,20),.004,.002),HA if i%2 else HB,T(*(C+A_(0,.008,0)))); q.add(tube(C+np.stack([s_*g*np.cos(w),0*w-.008,g*np.sin(w)],1),.0098,7),AU)
    elif k=="bald":
        for s_ in(-1,1): a,b=(-112,-72) if s_<0 else (72,112); fan(a,b,((-112,-72,72,112),(.93,.95,.95,.93)),((-112,-92,-72,72,92,112),(1.04,1.14,1.02,1.02,1.14,1.04)),HA,(.5,),n=15)
        q.add(tube(at(np.linspace(-38,-8,9),.80,.010),.0062,6),AU)
    elif k=="cap":
        fan(-103,103,((-103,-84,-66,0,66,84,103),(1.0,.97,.84,.62,.84,.97,1.0)),flat(1.05,1.05,1.05,1.05,1.02,1.0,1.0),HA); fan(-88,88,((-88,-60,0,60,88),(1.0,.72,.50,.72,1.0)),((-88,-60,-30,0,30,60,88),(1.10,1.22,1.30,1.33,1.30,1.22,1.10)),HT,(),puff=.06,push=.03)
        for a in(-46,0,46): r0,r1=I(a,(-88,-60,0,60,88),(1.0,.72,.50,.72,1.0)),I(a,(-88,-60,-30,0,30,60,88),(1.10,1.22,1.30,1.33,1.30,1.22,1.10)); f=np.linspace(0,1,9); q.add(tube(at(a*(1-f*.8),r0+(r1-r0)*f,.036+.06*np.sin(f*math.pi)),.0062,6),AU)
        x=np.linspace(-1,1,25)[None]; j=np.linspace(0,1,5)[:,None]; P=np.stack([W*1.0*x*(1+.16*j),-.12-(.05+.26*j)*np.sqrt(np.maximum(.02,1-x**2)),Hh*(.60-.27*(1-x**2)*j-.26*x**2)],-1); q.add(sheet(P[::-1]),m_enamel(second(hat),.20)); q.add(tube(np.concatenate([P[0],P[1:-1,-1],P[-1][::-1],P[1:-1,0][::-1]]),.0110,7,loop=True),AU); q.add(ball(.034,(14,9)),AU,T(*at(0,1.36)))
    elif k=="turban":
        fan(-106,106,((-106,-86,-60,0,60,86,106),(1.0,.96,.74,.60,.74,.96,1.0)),flat(1.05,1.05,1.05,1.05,1.0,1.0,1.0),HA)
        for i,(b0,b1,tl,m) in enumerate(((1.20,1.56,.02,HU),(1.02,1.42,-.10,HT),(.84,1.26,.10,HU),(.62,1.06,-.10,HT))): X=np.linspace(-98,98,15); e_=np.abs(X/98)**2.2; lo=b0+tl*X/98+(.92-b0)*e_*.75; up=b1+tl*X/98-(b1-1.18)*e_*.8; fan(-98,98,(X,lo),(X,np.maximum(up,lo+.06)),m,(.5,),push=.03+.018*i,puff=.045)
        B=at(0,.96,.13); q.add(ball((.050,.020,.060),(16,10)),AU,T(*B)); q.add(ball((.032,.020,.040),(14,9)),m_enamel(S["pal"][0],.6),T(*(B+A_(0,-.014,0)))); [(q.add(tube(curve([B+A_(0,.02,.05),B+A_(math.sin(math.radians(x))*l*.6,.02,.05+l*.6),B+A_(math.sin(math.radians(x*1.4))*l,.02,.05+l)],5),.0062,6),AU),q.add(ball((.015,.010,.028),(9,7)),m_ivory(),T(*(B+A_(math.sin(math.radians(x*1.4))*(l+.02),.02,.07+l))))) for x,l in((-22,.24),(-11,.33),(0,.40),(11,.33),(22,.24))]
    elif k in("bun","plait","long"):
        [fan(*x,SF,flat(1.13,1.13,1.13,1.12,1.08,1.04,1.0),m,(.36,.70),puff=.04) for x,m in(((-126,0),HA),((0,126),HB))]
        if k=="bun": C=at(0,1.40,.0); q.add(plate(ngon(.158,40),.006,.003),HA,T(*C)); [q.add(tube(C+np.stack([r*np.cos(w),0*w-.012,r*np.sin(w)],1),t,7,loop=True),AU) for r,t in((.158,.0115),(.105,.0062),(.052,.0062)) for w in[np.arange(40)*TAU/40]]; q.add(tube([C+A_(-.24,-.02,-.09),C+A_(.23,-.02,.09)],.0095,7),AU); q.add(ball(.032,(12,8)),m_ivory(),T(*(C+A_(-.25,-.02,-.094)))); q.add(ball(.019,(10,7)),AU,T(*(C+A_(.235,-.02,.093))))
        if k=="long":
            h=Part(); j=np.linspace(0,1,21)[:,None]
            for s_ in(-1,1):
                for n_,m in((0,HA),(1,HB)): w0,w1=(-.55,.16) if n_==0 else (.16,.95); u=np.linspace(w0,w1,6)[None]; x=s_*(W*1.02+.165*u*(1-.55*np.clip(j-.72,0,1)/.28*.8)+.045*np.sin(j*7.5+n_*.4)); P=np.stack([x,-.02-.03*np.sin(j*3)-.02*n_*0+0*x,np.broadcast_to(-.02-1.0*j-.04*np.sin(u*3),x.shape)],-1); P=P if s_<0 else P[:,::-1]; h.add(sheet(P[::-1]),m); h.add(tube(np.concatenate([P[0],P[1:-1,-1],P[-1][::-1],P[1:-1,0][::-1]]),.0095,7,loop=True),AU)
            c.hang=h.obj("fall",c.body); c.hang.location=(0,0,c.headz)
        if k=="plait": c.plait=(HA,AU)
    else: # wrap
        fan(-180,180,((-180,-120,-80,-40,0,40,80,120,180),(.965,.95,.93,.84,.80,.84,.93,.95,.965)),((-180,-120,-60,0,60,120,180),(1.10,1.16,1.20,1.22,1.20,1.16,1.10)),HT,(.5,),n=61,puff=.05,push=.02); n=Part(); a=np.arange(60)*TAU/60; f=np.linspace(0,1,9)[:,None]; r=I(f,(0,.3,.7,1),(.33,.29,.19,.16)); z=1.90+.52*f-.10*np.clip(-np.sin(a),0,1)**2*(1-f)**2; n.add(sheet(np.stack([r*np.cos(a),r*np.sin(a)*.62,z],-1),True),HU); [n.add(tube(np.stack([I(v,(0,.3,.7,1),(.33,.29,.19,.16))*np.cos(a),I(v,(0,.3,.7,1),(.33,.29,.19,.16))*np.sin(a)*.62-.004,1.90+.52*v-.10*np.clip(-np.sin(a),0,1)**2*(1-v)**2],1),.0100,7,loop=True),AU) for v in(0,.33,.66)]; n.obj("cowl",c.body)
    q.obj("hair",c.head)
def style(c,look):
    """What this build is made of."""
    g=m_gold(); br=look.get("brow") or "#1B1512"; sk=look.get("skin","#B87444"); lip=look.get("lip") or ("#B4364E" if look.get("woman") or c.thing else "#7A3328"); c.mats=dict(line=g,arm=g,lid=m_gold(.3),lip=m_enamel(lip,.10),brow=m_ink(mix_hex(br,"#1B0E12",.4)) if lum(rgb(br))<.35 else m_ivory()); c.nose=True; c.iris=lambda ir,INK:((.0495*ir,INK,.0072),)
    if c.kind==0: c.hm,c.hat,c.cloth,c.piece,body=m_hair,(lambda h:m_enamel(h,.14)),(lambda h,k=.62:m_tint(h,k)),m_enamel,m_pearl
    if c.kind==1: c.hm,c.hat,c.cloth,c.piece,body=m_glaze,m_porc,(lambda h,k=0:m_porc(h)),(lambda h,k=0:m_enamel(h,.10)),m_porc; c.nose=c.thing; am=m_enamel(mix_hex(look.get("eye") or "#5A3018","#C07A34",.55),.30); c.iris=lambda ir,INK:((.0515*ir,am,.0066),(.0310*ir,INK,.0080)); c.mats["lid"]=(m_body if c.thing else m_porc)(mix_hex(sk,"#5A1F1A",.22))
    if c.kind==2: c.hm,c.hat,c.cloth,c.piece,body=m_opal,m_opal,(lambda h,k=0:m_opal(h,True)),(lambda h,k=0:m_opal(h,True)),m_lens; c.mats["lid"]=m_opal(mix_hex(sk,"#5A1F1A",.25))
    c.mats["skin"]=c.mats["hand"]=body(sk)
def make_person(c,look):
    w,h,s=look.get("head",[1,1,0]); wo=bool(look.get("woman")); k=.95 if wo else 1; e=1+(w-1)*.5; c.skull,c.headz=((Skull(.355*w*k,.335*e,.465*h,s,.30 if wo else .22),2.36+.45*h),(Skull(.405*w*k,.385*e,.500*h,s,.27 if wo else .20),2.385+.49*h),(Skull(.350*w*k,.115,.455*h,s*.8,.34 if wo else .26),2.345+.445*h))[c.kind]; sk=c.face=c.skull; c.eyez=c.headz; c.chin=c.headz-sk.h; c.head.location=(0,0,c.headz); M=c.mats["skin"]; u=sk.h/.41; uw=sk.w/.31; AU=m_gold()
    c.nz,c.fall=(2.03,1.05) if c.kind!=1 else (2.15,.80); c.zmap=(lambda z:np.asarray(z,float)) if c.kind!=1 else (lambda z:np.where(np.asarray(z)<1.08,np.nan,1.42+(np.asarray(z,float)-1.10)*.80)); c.zlow=1.42; c.hold=(V((.36,-.66,2.12)),V((0,-.74,1.93))) if c.kind!=1 else (V((.44,-.68,2.12)),V((0,-.76,1.93)))
    g=sk.mesh(); P=g[0]; bl=np.zeros(len(P))
    for x in(-.6,.6): bl=np.maximum(bl,np.where(P[:,1]<0,np.exp(-(((P[:,0]/sk.w-x)/.26)**2+((P[:,2]/sk.h+.22)/.21)**2)),0)*(.62 if c.kind!=1 else .85))
    q=Part(); q.add(g,M,col=np.concatenate([np.ones((len(P),3)),bl[:,None]],1)); o_=(1,1,1,.35)
    for s_ in(-1,1):
        if c.kind==2: q.add(tube([(s_*(sk.w*1.0+.030*math.cos(a)),.0,-.01+.060*math.sin(a)) for a in np.arange(20)*TAU/20],.0085,7,loop=True),AU)
        else: q.add(ball((.030,.052,.075) if c.kind==0 else (.036,.056,.088),(14,10)),M,T(s_*sk.w*.985,.03,-.01,0,s_*8,0),col=o_)
    if c.kind==1: # a nose with a bridge and two wings
        q.add(tube(sk.front(0,A_(.105,.05,-.01,-.060,-.092,-.108)*u,A_(-.006,.004,.018,.032,.030,.014)),A_(.016,.020,.025,.034,.036,.026)*u,14),M,col=(1,1,1,.12)); [q.add(ball((.021*uw,.020,.017*u),(12,8)),M,T(*sk.front(s_*.030*uw,-.094*u,.010)),col=(1,1,1,.25)) for s_ in(-1,1)]
        n=Part(); f=1 if c.seed%2 else -1
        for L in([(.44,.70),(.60,.52),(.64,.40),(.83,.24),(.80,.02),(.66,-.20),(.70,-.36),(.50,-.60)],[(.66,-.20),(.47,-.30),(.36,-.44)],[(.64,.40),(.46,.38)]): A=np.array(L); n.add(tube(sk.front(f*A[:,0]*sk.w,A[:,1]*sk.h,.001),np.linspace(.0085,.0045,len(A)),6),m_seam())
        c.seams.append(n.obj("seam",c.head))
    if c.kind==2: a=np.arange(72)*TAU/72; v=np.sin(a); q.add(tube(np.stack([sk.w*sk.k(v)*np.sign(np.cos(a))*np.abs(np.cos(a))**(2/sk.e1),0*a-.004,sk.h*np.sign(v)*np.abs(v)**(2/sk.e1)],1),.0155,8,(0,-1,0),loop=True),AU)
    o=q.obj("head",c.head); o.color=(*rgb(look.get("blush","#D9604A"))[:3],1); c.skinobj=o; (make_figure,make_bust,make_wire)[c.kind](c,look)
    if c.kind==1: c.inner=c.root
# ---------- living things: precious vessels ----------
THINGS={ # half width, depth, height | how round (up, across) | glass with liquid | size of the face | face higher or lower
 "drop":((.52,.47,.60),(2.,2.),True,1.22,-.10),"keycap":((.56,.30,.54),(4.6,4.2),False,1.32,-.02),"pot":((.54,.46,.44),(3.2,2.),False,1.16,-.02),"bottle":((.48,.32,.62),(4.2,3.6),True,1.18,-.04),"bar":((.62,.30,.44),(2.6,2.6),False,1.22,-.01),"box":((.53,.42,.50),(9.,9.),False,1.22,-.10),"bulb":((.52,.50,.58),(2.,2.),True,1.14,.02),"leaf":((.50,.20,.72),(2.,2.2),False,1.10,-.06),"cup":((.54,.50,.46),(3.0,2.),False,1.12,.075)}
def make_thing(c,look):
    """Nine things of the trade as jewels on a stem, with a face, thin arms and hands."""
    b=look["body"]; (w,d,h),e,wet,fs,dz=THINGS[b]; col=look.get("skin","#35B8EE"); trim=look.get("top2","#0B7FC2"); AU=m_gold(); CL=m_clear(); IV=m_ivory(); wet=wet and c.kind==0; TR=c.piece(trim,.26) if c.kind!=2 else m_opal(trim); EN=(m_body,m_body,m_opal)[c.kind](col); G=m_enamel("#2F8F6B",.30) if c.kind!=2 else m_opal("#3FA97C"); SO=m_enamel(look.get("shoe") or "#FFFFFF",.3); up=lambda v:np.clip(v,0,1); lo=lambda v:np.clip(-v,0,1)
    form={"drop":lambda v:1-.42*up(v)**1.5,"keycap":lambda v:1-.155*v,"pot":lambda v:1+.10*v,"bottle":lambda v:1-.03*v,"bar":lambda v:1+0*v,"box":lambda v:1+0*v,"bulb":lambda v:1-.36*lo(v)**1.3,"leaf":lambda v:1-.42*up(v)**1.4-.10*lo(v)**2,"cup":lambda v:1+.17*v}[b]
    sk=c.skull=Skull(w,d,h,e=e,form=form); c.face=Skull(w,d,h,e=e,form=form); c.face.dz=dz; c.fs=fs*1.15; two=len(S["shot"].get("people") or [])>1 and not S["shot"].get("still"); c.grow=min(.92,.50/(w*(1.35 if b=="cup" else 1.))) if two else 1.22; stem=c.stem=2./c.grow-.03-h-dz if two else .86; c.root.scale=(c.size*c.grow,)*3; c.inner=c.empty("I",c.head); c.head.location=(0,0,stem); c.inner.location=(0,0,h+.03); c.shine=.86; c.eyez=(stem+.03+h+dz)*c.grow; c.sh=A_(w*float(form(A_(-.22)))*.97,-.03,h*.80); c.shoulder=A_(c.sh[0],-.03,stem+h*.80); c.hold=(V((.34,-.82,stem-.09)),V((0,-.80,stem-.16))); f=Part(); ST=T(0,0,stem-1.24); q=Part()
    if c.kind==0: f.add(lathe([(.02,0),(.36,0),(.37,.012),(.365,.03),(.22,.045),(.09,.07),(.045,.14),(.026,.24),(.024,.34)],56),AU); f.add(tube([(.30*math.cos(a),.30*math.sin(a),.036) for a in np.arange(48)*TAU/48],.013,7,loop=True),SO); f.add(lathe(curve([(.024,.34),(.062,.375),(.070,.42),(.032,.465),(.024,.50)],5),28),TR); f.add(tube([(0,0,.48),(0,0,1.0+stem-1.24)],.024,10),AU); f.add(lathe(curve([(.024,.88),(.026,1.02),(.050,1.13),(.105,1.20),(.135,1.235),(.13,1.25)],5),36),AU,ST)
    if c.kind==1: column(f,"drop keycap pot bottle bar box bulb leaf cup".split().index(b)%3,.27,stem-.14,m_marble(hexof(lit(S["c"]["line"],.034)),mix_hex(S["pal"][1],"#FFFFFF",.2))); f.add(lathe([(.0001,1.10),(.19,1.10),(.20,1.12),(.13,1.15),(.12,1.20),(.16,1.24),(.0001,1.25)],40),AU,ST); f.add(lathe([(.205,1.10),(.225,1.108),(.205,1.125)],40),SO,ST)
    if c.kind==2:
        for s_ in(-1,1): k=stem/.86; P=curve([(s_*.03,0,.87*k),(s_*.12,0,.62*k),(s_*.085,0,.36*k),(s_*.14,0,.06)],8); f.add(tube(P,.016,8),AU); f.add(ball((.060,.115,.045),(14,8)),SO,T(s_*.14,-.05,.050,0,0,s_*10)); f.add(tube([(s_*.12,0,.62*k),(0,-.01,.52*k),(-s_*.095,0,.40*k)],.0085,6),AU)
        f.add(lathe([(.0001,0),(.32,0),(.33,.008),(.32,.018),(.0001,.018)],48),AU); f.add(lathe([(.03,1.14),(.14,1.235),(.13,1.25)],32),AU,ST)
    f.obj("stem",c.root); c.sleeves=[(.80,.88,.040,.044,m_enamel(trim,.26) if c.kind!=2 else TR)]
    ring=lambda z,g=.012,r=.0125,n=60:(lambda a:q.add(tube(sk.pt(a,sk.lat(z*h),g),r,8,loop=True),AU))(np.arange(n)*360/n-180); front=lambda X,Z,r=.013,push=.004,loop=True,m=AU:q.add(tube(sk.front(X,Z,push),r,8,(0,-1,0),loop=loop),m); f_=lambda v,k:np.sign(v)*np.abs(v)**(2/k)
    if wet: z=np.linspace(-h*.985,h*.985,40); v=z/h; c.vat=Prof(w*form(v)*np.maximum(0,1-np.abs(v)**e[0])**(1/e[0]),z,d/w,e[1],-h*.93,h*.86,.045,False); c.liq=col; q.add(sk.mesh(72,44),CL)
    elif b=="box": q.add(rbox((w,d,h),.045,4),EN)
    else: q.add(sk.mesh(84,48),EN)
    if c.kind==2 and b not in("box","leaf","keycap","bar"): z=np.linspace(-.97,.97,30)*h; [q.add(tube(sk.pt(np.full(30,a),sk.lat(z),.002),.0105 if abs(a)==90 else .0062,7),AU) for a in(-90,-58,58,90)]; ring(-.66,.002,.0062)
    if c.kind==1:
        n=Part()
        for L in([(-.62,.62),(-.70,.40),(-.60,.22),(-.74,.02),(-.66,-.20)],[(-.60,.22),(-.46,.30)],[(.56,-.42),(.66,-.60),(.52,-.74)]): A=np.array(L)*A_(.92,1.); n.add(tube(sk.front(A[:,0]*w,A[:,1]*h,.001),np.linspace(.0095,.005,len(A)),6),m_seam())
        c.seams.append(n.obj("seam",c.inner))
    th=np.arange(72)*TAU/72; t48=np.arange(48)*TAU/48
    if b=="drop": P=curve([(0,0,h*.93),(.01,0,h*1.10),(.055,0,h*1.27),(.125,0,h*1.36)],7); q.add(tube(P,np.interp(np.linspace(0,1,len(P)),(0,.35,1),(.150,.075,.010)),20),CL if wet else EN); q.add(tube(P[6:],np.linspace(.030,.006,len(P)-6),8),AU); ring(-.90,.010)
    if b=="keycap":
        front(w*.74*f_(np.cos(th),4.2),h*.78*f_(np.sin(th),4.2),.014); q.add(tube(np.stack([w*1.01*f_(np.cos(th),4.2),np.full(72,.05),h*1.0*f_(np.sin(th),4.2)],1),.030,10,(0,-1,0),loop=True),TR); q.add(rbox((w*1.27,d*1.15,.055),.030,3),TR,T(0,.03,-h*.93)); front(-w*.50+A_(-.045,0,.045),h*.52+A_(-.03,.045,-.03),.0095,.006,False); front(-w*.50+A_(-.027,.027),h*.52+A_(-.004,-.004),.0075,.006,False); q.add(tube([(0,0,h),(0,0,h+.17)],.013,8),AU); q.add(plate(np.array([(math.cos(a)*(.095 if i%2==0 else .038),math.sin(a)*(.095 if i%2==0 else .038)) for i,a in enumerate(np.arange(8)*TAU/8+math.pi/2)]),.014,.006),AU,T(0,0,h+.245))
    if b=="pot":
        ring(.80,.030,.028); ring(.66,.012); q.add(lathe([(.0001,h*.80),(w*.98,h*.80)],40,d/w),m_enamel("#3A2016",.12))
        for a_,l,r in((-46,.34,.8),(-22,.48,1.),(2,.60,1.12),(25,.50,1.),(48,.36,.84)): D=A_(math.sin(math.radians(a_)),-.10,math.cos(math.radians(a_))); b0=A_(a_*.0035,0,h*.78); P=curve([b0,b0+D*l*.5,b0+D*l+A_(.03*np.sign(a_),0,-.01)],5); q.add(tube(P,.0085,7),AU); q.add(ball((.085*r,.024,.165*r),(16,11)),G,T(*(P[-1]+D*.10),0,a_,0)); q.add(tube([P[-1]+A_(0,-.026,0),P[-1]+D*.22+A_(0,-.026,0)],.0052,6),AU)
        q.add(ball(.040,(12,8)),IV,T(.15,-.10,h*.78+.40)); [q.add(ball((.030,.020,.045),(10,7)),m_enamel(S["pal"][0],.45),T(.15+.052*math.sin(a),-.10,h*.78+.40+.052*math.cos(a),0,math.degrees(a),0)) for a in np.arange(5)*TAU/5]
    if b=="bottle": q.add(lathe([(.15,h*.985),(.17,h*1.0),(.17,h*1.07),(.13,h*1.09)],36,.8),AU); q.add(rbox((.20,.16,.135),.045,4),TR,T(0,0,h*1.09+.14)); q.add(tube(np.stack([.185*np.cos(t48),.145*np.sin(t48),np.full(48,h*1.09+.045)],1),.010,7,loop=True),AU); q.add(ball(.030,(12,8)),AU,T(0,0,h*1.09+.295)); ring(-.80,.010)
    if b=="bar":
        front(w*.80*f_(np.cos(th),2.6),h*.78*f_(np.sin(th),2.6)); q.add(tube(np.stack([w*1.0*f_(np.cos(th),2.6),0*th,h*1.0*f_(np.sin(th),2.6)],1),.012,8,(0,-1,0),loop=True),AU)
        for x,y,z,r in((-.40,-.02,.44,.115),(-.20,-.10,.53,.155),(.06,-.04,.58,.185),(.32,-.08,.50,.135),(.50,.0,.36,.090),(-.06,.08,.78,.105),(.20,.02,.80,.075),(-.30,.04,.74,.070)): q.add(ball(r,(22,14)),m_bubble(),T(x,y,z))
    if b=="box":
        q.add(rbox((w*1.07,d*1.07,.085),.018),TR,T(0,0,h*.86)); q.add(rbox((.055,d*1.10,.090),.006),AU,T(0,0,h*.86)); o=rrect(w*.93,h*.93,.03,4); q.add(tube(np.stack([o[:,0],np.full(len(o),-d-.002),o[:,1]],1),.010,7,(0,-1,0),loop=True),AU)
        for s_ in(-1,1): q.add(tube(curve([(0,-.02,h+.05),(s_*.14,-.06,h+.24),(s_*.30,-.04,h+.23),(s_*.24,-.02,h+.10),(0,-.02,h+.05)],8),.055,12,(0,-1,0),.34),AU); q.add(tube(curve([(0,-.04,h+.055),(s_*.10,-.22,h+.06),(s_*.20,-.44,h*.90)],6),.040,9,(0,-.5,1),.22),AU)
        q.add(ball((.065,.055,.055),(16,10)),AU,T(0,-.05,h+.075))
    if b=="bulb":
        q.add(lathe([(.20,-h*1.02),(.23,-h*.99),(.235,-h*.90),(.21,-h*.86)],36),AU); c.shine=1.15; [q.add(tube([A_(math.sin(a),0,math.cos(a))*(h+.10),A_(math.sin(a),0,math.cos(a))*(h+.21)],[.013,.009],8),AU) for a in np.radians((-62,-31,0,31,62))]
        if wet: q.add(tube(curve([(-.13,.0,h*.10),(-.17,.0,h*.52),(-.10,.0,h*.66),(-.05,.0,h*.50),(0,.0,h*.68),(.05,.0,h*.50),(.10,.0,h*.66),(.17,.0,h*.52),(.13,.0,h*.10)],7),.013,8),m_glow("#FFD27A",2.4))
    if b=="leaf":
        z=np.linspace(-h*.92,h*1.0,24); front(0*z,z,np.interp(z,(-h,h),(.017,.007)),loop=False)
        for z0 in(-.62,-.38,.34,.56):
            for s_ in(-1,1): a=np.linspace(0,1,12); zz=z0*h+a*.24; ww=w*np.asarray(form(zz/h))*np.sqrt(np.maximum(0,1-(zz/h)**2)); front(s_*a*ww*.93,zz,np.linspace(.0095,.005,12),.003,False)
        v=np.sin(th); q.add(tube(np.stack([w*np.asarray(form(v))*np.cos(th),0*th,h*v],1),.015,8,(0,-1,0),loop=True),AU); q.add(tube(curve([(0,0,h),(.02,0,h+.11),(.09,0,h+.20)],6),np.linspace(.020,.008,13),8),AU); q.add(ball(.042,(14,9)),m_bubble(),T(.22,-.17,.34))
    if b=="cup":
        ring(.90,.012,.020); q.add(lathe([(.0001,h*.80),(w*1.10,h*.80)],44,d/w),m_enamel("#A8571F",.34)); ring(-.70,.010); q.add(tube(curve([(w*1.10,.05,h*.50),(w*1.52,.05,h*.52),(w*1.60,.05,-h*.02),(w*1.34,.05,-h*.44),(w*.94,.05,-h*.52)],8),.040,12),AU); q.add(lathe(curve([(.12,-.05),(.36,-.03),(.60,.018),(.62,.03)],6),52),IV,T(0,0,-h)); q.add(tube([(.62*math.cos(a),.62*math.sin(a),-h+.03) for a in np.arange(56)*TAU/56],.013,8,loop=True),AU)
        for i,x in enumerate((-.16,.02,.20)): n=Part(); n.add(tube(curve([(0,0,0),(.035,0,.08),(-.026,0,.17),(.016,0,.27)],6),np.interp(np.linspace(0,1,19),(0,.4,1),(.006,.017,.004)),8),IV); o=n.obj("steam",c.inner); o.location=(x,0,h*.86); c.wisps.append((o,i,V((x,0,h*.90))))
    o=q.obj("vessel",c.inner); c.lit=[o] if not wet else []
def for_thing(c,h):
    """The hands of a person, put where the arms of a round thing are."""
    h=np.array(h,float); a=c.shoulder; mid=max(0,1-abs(h[0])/.30); h[0]+=(a[0]-.34)*(1-.55*mid); h[1]-=.22*mid+.05; h[2]=a[2]+(h[2]-1.86)*.80-.40*mid; h[11]+=a[0]-.30; h[13]=a[2]+(h[13]-1.86)*.80; return h
def make(name,look,at,turn=0,scale=1):
    c=Ch(name,at,turn,scale); c.look=look; c.kind=S["kind"]%3; c.thing=bool(look.get("body")); c.live={}; c.sleeves=[]; c.dangle=[]; c.wisps=[]; c.seams=[]; c.lit=[]; c.hang=c.plait=c.vat=c.sh=c.skinobj=None; c.sway=(0,0); c.size=scale; c.grow=1.; c.hs=1.22 if c.kind==1 else 1.06; c.seed=sum(map(ord,name))%7; c.liq=look.get("top","#8E2F56"); c.shine=1.; c.tear=0.
    def empty(n,par): o=bpy.data.objects.new(name+n,None); bpy.context.collection.objects.link(o); o.parent=par; return o
    c.empty=empty; c.body=empty("B",c.root); c.head.parent=c.body; c.inner=c.body; style(c,look); (make_thing if c.thing else make_person)(c,look)
    me=(S["shot"].get("people") or [{}]*9)[int(name[1:]) if name[1:].isdigit() else 0]; kinds={("phone" if k.get("call") else k.get("prop","")) for k in me.get("keys",[])}|{me.get("prop","")}; c.props={k:Prop(k,S["shot"].get("accent") or S["pal"][0]) for k in sorted(kinds) if k}; m=mood(dict(keys=[dict(t=0,face="calm")]),0); fit=(lambda h:for_thing(c,h)) if c.thing else (lambda h:h); draw(c,m,fit(m["L"]),fit(m["R"]),0,0,0,(0,0)); return c
def draw_plait(c,t):
    """A braid of three glass strands: it starts at the head and hangs down the front of the bottle, late behind every move."""
    M,AU=c.plait; h=np.array(c.head.matrix_basis); sk=c.skull; top=h[:3,:3]@A_(-sk.w*.80,.10,-sk.h*.42)+h[:3,3]; r=c.prof.r(1.66 if c.kind!=1 else 1.72); y=r*c.prof.sy; k=c.sway; end=A_(-.235+k[0]*1.6,-y-.085,1.20 if c.kind!=1 else 1.46); P=bez(top,top+A_(-.075,-.02,-.20),A_(-r*.92-.02+k[0]*.5,-y*.78-.07,1.78 if c.kind!=1 else 1.98),end,46); s_=np.linspace(0,1,46); w=np.interp(s_,(0,.12,.8,1),(.030,.046,.040,.026)); d=unit(np.gradient(P,axis=0)); n=unit(A_(-.25,-1,.1)-d*(d@A_(-.25,-1,.1))[:,None]); b=np.cross(d,n); ph=s_*TAU*3.1; parts=[]
    for i in range(3): f=ph+i*TAU/3; parts.append((tube(P+b*(np.sin(f)*w)[:,None]+n*(np.sin(2*f)*w*.52)[:,None],w*.80,8,n),M))
    parts+=[(tube(P[-2:]+A_(0,0,.004),.040,12),AU),(tube(P[:3]+A_(0,0,-.01),.036,10),AU)]; e=d[-1]
    for i in range(5): x=(i-2)*.016; parts.append((tube(curve([P[-1],P[-1]+e*.06+A_(x*1.2,0,0),P[-1]+e*.15+A_(x*1.9,0,0)],4),(.0085,)*8+(.004,),6),AU))
    live(c,"plait",parts,c.body)
def mood(o,t): v=track(o,t,lambda k:FEEL[k["face"]]); return {k:v[s] for k,s in _sl.items()}
def draw(c,m,L,R,t,say,blink,tilt):
    if c.plait: draw_plait(c,t)
    c.tear=float(np.clip((m["liquid"][2]-.62)/.14,0,1)); draw_face(c,m,say,blink,t); draw_arm(c,-1,L,"L"); draw_arm(c,1,R,"R")
    if c.vat: draw_liquid(c,m,t,tilt,say)
HOLDR=H((.50,-.36,1.60),(-.42,-.84,.20),(-.10,.30,1.),(1.00,.04,1.36),.16,.22); WIDER=H((.33,-.40,1.62),(-.55,-.78,.10),(-.10,.25,1.),(.98,.02,1.34),.14,.20); CALLR=H((.50,-.16,2.30),(-.10,-.05,1.),(-1.,-.25,.1),(1.08,-.06,1.70),.30,.05)
def act(o,t,st,shot):
    c=o["c"]; m=mood(o,t); say,env=voice(o,t); s=o["seed"]; idle=lambda f,p=0:math.sin(t*f+s+p); one=lambda f:float(track(o,t,lambda k:1. if f(k) else 0.)); D=math.radians; lv,red,pale,glow,bub,spk,crown,wav=m["liquid"]
    bl=max([0]+[math.cos(min(1,abs(t-b)/.13)*math.pi/2)**2 for b in o["blinks"]]); lean,front,fwd,turn=m["body"]; sw=swing(o,t,lambda k:FEEL[k["face"]][_sl["body"]])
    has=one(lambda k:k.get("prop") and not k.get("call")); wide=one(lambda k:k.get("prop") in WIDE and not k.get("call")); call=one(lambda k:k.get("call")); lift=float(track(o,t,lambda k:{"happy":.05,"proud":.05,"sad":-.05,"tired":-.05}.get(k["face"],0)))
    # the body: a bottle leans from its foot, a bust turns on its ring, a thing sways on its stem
    x,y,z=o["at"]; c.root.location=(x,y-fwd*c.size,z); a,b,g=front+.5*idle(.7),lean+.8*idle(.55,1),turn+2.5*idle(.35,2); add=(0,0)
    if c.thing: c.body.rotation_euler=(0,0,D(g*1.4)); add=(a*.8,b*1.2)
    else:
        c.body.rotation_euler=(D(a),D(b),D(g*(1.7 if c.kind==1 else 1)))
        if c.kind==1: v=V((0,0,1.37)); c.body.location=v-c.body.rotation_euler.to_matrix()@v+V((0,0,.012*idle(.8)))
    nod,til,tw=m["head"]; look=has*(1-env)*.6; c.head.rotation_euler=(D(nod*(1-.35*call)-4*say+1.2*idle(.6,2)+5*look+add[0]),D(til*(1-.6*call)+7*call+1.6*idle(.5,4)+2.5*env*idle(1.7)+add[1]),D(tw+o.get("face",0)+2*idle(.4,5)-5*look))
    # the hands
    fit=(lambda h:for_thing(c,h)) if c.thing else (lambda h:np.array(h,float)); L,R=fit(m["L"]),fit(m["R"]); h,w=c.hold; HO,WI=np.array(HOLDR),np.array(WIDER); HO[0],HO[2]=h.x+.14,h.z-(.52 if not c.thing else .40); WI[2]=w.z-.31; talk=env*(1-has)*(1-call); q=A_(.07*idle(1.9),-.10,.16+.07*idle(2.3,1))*(.7 if c.thing else 1)
    if c.thing: HO[11]=WI[11]=c.shoulder[0]+.42; HO[13]=WI[13]=c.stem-.22
    L[:3]+=q*A_(-1,1,1)*talk*.8; R[:3]+=q*talk; HO[2]+=lift; WI[2]+=lift; sd=-1 if o["n"]>1 and o["i"]==1 else 1
    if sd>0: R=R+(HO-R)*has*(1-wide)
    else: L=L+(HO-L)*has*(1-wide); h=V((-h.x,h.y,h.z))
    R=R+(WI-R)*wide; L=L+(WI-L)*wide
    ear=np.array(c.head.matrix_basis@V((c.skull.w*1.06,-.05,-.05 if not c.thing else c.eyez/c.grow-c.stem))); CR=np.array(CALLR); CR[:3]=ear+A_(.055,-.050,-.30)
    if c.thing: CR[11]=c.shoulder[0]+.45; CR[13]=c.stem-.12
    R=R+(CR-R)*call; k=2. if c.kind==1 else 1.; L[:3]+=A_(.012*idle(.9),0,.018*idle(.8,1))*k; R[:3]+=A_(.012*idle(.8,2),0,.018*idle(.9,3))*k; c.sway=(.005*sw[0]+.012*idle(.8),0)
    if o["n"]>1:
        for q in(L,R): q[0],q[11]=[v if v<.40 else .40+(v-.40)*.28 for v in(q[0],q[11])]
    tilt=(.045*idle(1.15)*(.4+wav)+.05*sw[0]+.02*sw[3],.10*sw[2]+.04*idle(.9,2)*wav); draw(c,m,L,R,t,say,bl,tilt)
    # colour and light that tell the feeling
    if c.skinobj: c.skinobj.color=(*c.skinobj.color[:3],.55+.45*max(red,spk))
    for q in c.seams: q.color=(1.,.62-.54*red,.26-.23*red,min(1,.08+.92*red+.55*spk+.6*crown+.35*say))
    if c.lit:
        if c.thing and c.kind!=2: k=min(1,.62*red+.45*pale); v=(.90*red+.42*pale,.05*red+.47*pale,.03*red+.62*pale); n=max(1e-3,red+pale); col=(*[j/n for j in v],k)
        else: n=max(1e-3,red+pale); col=((2.6*red+.75*pale)/n,(.22*red+.90*pale)/n,(.14*red+1.25*pale)/n,min(1,.9*red+.6*pale))
        for q in c.lit+[c.live[j] for j in("armL","armR") if c.kind==2 and not c.thing]: q.color=col; q.pass_index=int(1000*min(1.2,.06+1.0*lv+.10*say+.012*math.sin(t*1.4+s)))
    if c.hang: c.hang.rotation_euler=[v*k for v,k in zip(c.head.rotation_euler,(.30,.45,1))]
    for i,q in enumerate(c.dangle): q.rotation_euler=(-.85*c.head.rotation_euler.x+.05*idle(2.1,i)*(.3+wav),-.85*c.head.rotation_euler.y+.05*sw[0]+.05*idle(1.7,i+1)*(.3+wav),0)
    for q,i,v in c.wisps: u=(t*.30+i*.37)%1; k=max(.01,math.sin(math.pi*u)**.7)*(1+.4*red); q.scale=(k,k,(.6+.5*k)); q.location=(v.x+.02*math.sin(t*1.3+i*2),v.y,v.z+.10*u)
    if c.props:
        B=c.root.matrix_basis@c.body.matrix_basis; at=B@(h.lerp(w,wide)+V((0,0,lift))); at=at.lerp(B@V(ear+A_(.050,-.035,-.045)),call); show_props(o,t,Matrix.Translation(at)@Matrix.Rotation(D(-7*(1-call)),4,"X")@Matrix.Rotation(D(16*call),4,"Y")@Matrix.Rotation(D(-6*sd*(1-wide)*(1-call)+64*call),4,"Z")@Matrix.Scale((1.22*(1-.08*wide) if not c.thing else 1.02-.10*wide)*(1-call)+.98*call,4))
# ---------- light, wall, floor ----------
def world_light():
    """Long strips beside and behind, seen only in the glass and the gold."""
    w=bpy.data.worlds.new("w"); bpy.context.scene.world=w; w.use_nodes=True; w.probe_resolution="512"; w.sun_threshold=0; w.use_sun_shadow=False; s=Sh.__new__(Sh); s.t=w.node_tree; s.t.nodes.clear(); o=s.t.nodes.new("ShaderNodeOutputWorld"); X,Y,Z=s.node("SeparateXYZ",{"Vector":s.node("TexCoord").outputs["Generated"]}).outputs; az=s.f("ARCTAN2",X,s.f("MULTIPLY",Y,-1.)); D=math.radians
    def strip(a,b,z0,z1,p): return s.f("MULTIPLY",s.f("MULTIPLY",s.ramp(s.f("ABSOLUTE",s.f("SUBTRACT",az,D(a))),D(b),D(b*.55)),s.ramp(Z,z0,z0+.2)),s.f("MULTIPLY",s.ramp(Z,z1,z1-.2),p))
    warm=s.f("ADD",strip(-72,11,-.55,.95,7.),strip(140,9,-.6,.9,9.)); cool=s.f("ADD",strip(100,6.5,-.55,.95,6.),strip(-140,9,-.6,.9,8.)); front=strip(20,16,.25,.95,1.6)
    e=lambda c,k:s.node("Emission",{"Color":c,"Strength":k}).outputs[0]; amb=lit(mixc(rgb(S["pal"][0]),rgb(S["pal"][2]),.35),.12); s.t.links.new(s.add(s.add(e((1,.82,.62,1),s.f("ADD",warm,front)),e((.82,.78,1,1),cool)),e(mixc(amb,(.5,.42,.5),.5),s.ramp(Z,-.3,1.,.12,.75))),o.inputs[0])
def start(shot):
    S.clear(); pal=list(shot.get("pal") or ["#8E2F56","#EDBB72","#1C1026"]); S.update(shot=shot,m={},pal=pal,kind=shot.get("kind",0)); A,B,D=[rgb(x) for x in pal[:3]]; w=rgb(shot.get("wall") or pal[2]); k={"problem":0,"answer":2}.get(shot.get("mood"),1); base=mixc(A,w,.3)
    S["c"]=dict(deep=lit(mixc(mixc(D,w,.2),A,.12),(.0065,.0085,.011)[k]),hot=lit(mixc(mixc(base,D,(.35,.12,0)[k]),B,(0,.05,.16)[k]),(.042,.062,.092)[k]),niche=lit(mixc(A,B,(.45,.60,.72)[k]),(.20,.29,.38)[k]),dim=lit(mixc(A,D,.25),(.030,.040,.055)[k]),sky=lit(mixc(rgb("#2B3A9E"),A,.30),.040),night=lit(mixc(rgb("#151E55"),D,.45),.0085),line=lit(mixc(D,A,.35),.020))
def stand(q,x,y,z,m,r=.13,h=.02): q.add(lathe([(.0001,0),(r*.92,0),(r,h*.4),(r,h*.7),(r*.94,h),(.0001,h)],28),m,T(x,y,z))
def goods_(q,kind,spots,A,B):
    """The things of the trade as jewels on a shelf. spots: x, y, height, size."""
    AU=m_gold(); IV=m_ivory(); CL=m_clear(); pal=[A,B,mix_hex(A,"#FFFFFF",.45),mix_hex(A,B,.5),"#F3E6DA"]; e=lambda i,k=.42:m_enamel(pal[i%5],k)
    for i,(x,y,z,k) in enumerate(spots):
        M=T(x,y,z,s=k); M=M@T(rz=-14 if x<0 else 14); P=lambda g,m,N=None:q.add(g,m,M if N is None else M@N); rim=lambda z_,r,t=.006:P(tube([(r*math.cos(w),r*math.sin(w),z_) for w in np.arange(24)*TAU/24],t,6,loop=True),AU)
        if kind=="bottles": h=(.30,.38,.26)[i%3]; P(lathe(curve([(.03,.0),(.088,.006),(.094,.05),(.094,h*.62),(.070,h*.80),(.032,h*.90),(.030,h)],5),28),CL); P(lathe(curve([(.02,.014),(.076,.018),(.082,.05),(.082,h*.52),(.0001,h*.53)],5),24),e(i,.8)); rim(h,.032,.009); P(ball((.036,.036,.040),(14,9)),e(i+1),T(z=h+.040)); P(plate(rrect(.052,.044,.006,2),.003,.001),IV,T(0,-.094,h*.32))
        elif kind=="perfume":
            f=i%3
            if f==0: P(rbox((.105,.055,.125),.022),CL,T(z=.127)); P(rbox((.088,.040,.088),.014),e(i,.85),T(z=.108)); P(lathe([(.030,.0),(.034,.004),(.034,.034),(.028,.038)],20),AU,T(z=.252)); P(ball((.052,.052,.052),(16,10)),AU,T(z=.335))
            elif f==1: P(lathe(curve([(.03,0),(.075,.01),(.125,.10),(.105,.19),(.040,.235),(.034,.25)],6),32,.7),CL); P(lathe(curve([(.02,.016),(.065,.022),(.108,.10),(.095,.155),(.0001,.158)],6),28,.7),e(i,.85)); rim(.252,.034,.010); P(lathe([(.012,.0),(.048,.03),(.060,.085),(.0001,.16)],6),m_tint(pal[i%5],.7),T(z=.262))
            else: P(lathe([(.060,0),(.094,.03),(.094,.20),(.060,.235),(.034,.245)],8),CL); P(lathe([(.050,.012),(.080,.036),(.080,.15),(.0001,.152)],8),e(i,.85)); P(lathe([(.036,0),(.044,.006),(.044,.075),(.0001,.095)],24),AU,T(z=.243))
        elif kind=="soap":
            P(plate(rrect(.150,.010,.008,2,0,.010),.085,.003),AU); 
            for j in range(1+(i+1)%3): P(lathe(curve([(.0001,0),(.10,.003),(.128,.030),(.10,.058),(.0001,.061)],5),28,.66),e(i+j,.4),T(.008*(-1)**j,0,.022+.063*j,0,0,8*j)); P(tube([(.129*math.cos(w),.085*math.sin(w),.052+.063*j) for w in np.arange(28)*TAU/28],.0035,5,loop=True),AU,T(.008*(-1)**j,0,0,0,0,8*j))
        elif kind=="laptops": P(rbox((.165,.11,.009),.006),m_enamel(mix_hex(S["pal"][2],"#FFFFFF",.22),.15),T(z=.010)); N=T(0,.105,.125,-14); o=rrect(.165,.108,.012,3); P(plate(o,.007,.003),m_ink(),N); P(tube(np.stack([o[:,0],np.full(len(o),-.003),o[:,1]],1),.0052,6,(0,-1,0),loop=True),AU,N); P(plate(rrect(.150,.094,.006,2),.002,.001),m_glow(mix_hex(pal[i%2],"#FFFFFF",.55),.95),N@T(0,-.008)); P(plate(rrect(.060,.012,.004,2,-.06,.045),.002,.001),m_enamel(A,.4),N@T(0,-.011)); [P(plate(rrect(.016,.012+.012*j,.002,2,-.03+.045*j,-.062+.012*j),.002,.001),m_enamel(A,.4),N@T(0,-.011)) for j in range(3)]
        elif kind=="food": # sweets under a glass bell
            stand(q,x,y,z,AU,.150*k,.022*k)
            for lv,(n,r) in enumerate(((6,.074),(3,.042),(1,0))):
                for j in range(n): w=j*TAU/n+lv*.5; P(ball(.041,(12,8)),m_enamel(("#E88A2A",pal[i%5],"#F3C46A")[(lv+i)%3],.3),T(r*math.cos(w),r*math.sin(w),.058+.062*lv))
            P(lathe(curve([(.136,.024),(.138,.12),(.112,.205),(.045,.262),(.012,.268)],6),28),CL); rim(.026,.138,.006); P(ball(.018,(10,7)),AU,T(z=.284))
        elif kind=="books":
            for j in range(4): h=.15+.022*((i*2+j*3)%4); X=-.105+.066*j; P(rbox((.029,.092,h),.008),e(i+j,.34),T(X,0,h)); [P(rbox((.0302,.0935,.0035),.002),AU,T(X,0,h*v)) for v in(.45,1.55)]
        elif kind=="plants":
            P(lathe(curve([(.04,0),(.075,.01),(.085,.07),(.050,.13),(.056,.15)],5),24),e(i,.34)); rim(.150,.056,.007); G=m_enamel("#2F8F6B",.28)
            for a_,l in((-52,.17),(-26,.24),(0,.28),(24,.23),(50,.16)): d=A_(math.sin(math.radians(a_)),-.15,math.cos(math.radians(a_))); b0=A_(0,0,.14); P(tube(curve([b0,b0+d*l*.5,b0+d*l+A_(.02*np.sign(a_),0,-.01)],4),.0048,6),AU); P(ball((.030,.010,.066),(12,8)),G,T(*(b0+d*l),0,a_,0))
        elif kind=="screens": o=rrect(.170,.110,.012,3); N=T(0,0,.165,-5); P(plate(o,.010,.004),m_ink(),N); P(tube(np.stack([o[:,0],np.full(len(o),-.006),o[:,1]],1),.0060,6,(0,-1,0),loop=True),AU,N); P(plate(rrect(.154,.094,.006,2),.002,.001),m_glow(mix_hex(pal[i%4],"#FFFFFF",.25),.9),N@T(0,-.011)); P(plate([(-.03,-.035),(.045,0),(-.03,.035)],.002,.001),IV,N@T(0,-.015)); P(tube([(0,.01,.055),(0,.01,.012)],.012,8),AU); stand(q,x,y,z,AU,.070*k,.012*k)
        elif kind=="tools":
            P(rbox((.150,.070,.016),.006),e(i,.3),T(z=.016)); IR=m_metal("#C9CBD8")
            P(tube([(-.095,0,.03),(-.095,0,.235)],.013,8),m_enamel(A,.35)); P(rbox((.050,.020,.021),.007),IR,T(-.095,0,.250)); P(tube([(0,0,.03),(0,0,.155)],.019,10),m_enamel(B,.35)); P(tube([(0,0,.155),(0,0,.285)],[.0085,.0065],8),IR)
            w=np.linspace(.7,TAU-.7,18)+math.pi/2; P(tube([(.095,0,.03),(.095,0,.21)],.0135,8),IR); P(tube(np.stack([.095+.030*np.cos(w),0*w,.245+.030*np.sin(w)],1),.0125,8),IR)
        else: # boxes with a ribbon
            for j in range(1+i%2): w=.115-.025*j; z0=.0 if j==0 else .150; P(rbox((w,w*.8,.060),.008),e(i+j,.32),T(0,0,z0+.062)); P(rbox((w*1.06,w*.86,.017),.006),e(i+j,.32),T(0,0,z0+.130)); P(rbox((.013,w*.88,.076),.002),AU,T(0,0,z0+.074)); [P(tube(curve([(0,0,z0+.150),(s_*.030,-.01,z0+.190),(s_*.062,-.01,z0+.178),(0,0,z0+.150)],5),.0095,7,(0,-1,0),.45),AU) for s_ in(-1,1) if j==i%2]
@once("metal")
def m_metal(s,c,rough=.25): q=rgb(c); return s.done(s.bsdf(q,rough,q,.10,metal=1.))
def arch_line(x,y,w,z0,zs,n=26,k=1.):
    """Up one side, over and down the other. zs: where the bow begins, k: how pointed."""
    a=np.linspace(math.pi,0,n); return np.concatenate([[(x-w,y,z0)],np.stack([x+w*np.cos(a),np.full(n,y),zs+w*k*np.sin(a)**(1/k if k>1 else 1)],1),[(x+w,y,z0)]])
def glow_arch(q,x,y,w,z0,zs,hot,cold,k=1.,c=.62):
    """The lit back of a niche: bright in the middle, deep to the edge."""
    top=zs+w*k; rows=np.linspace(0,1,24)[:,None]; z=z0+(top-z0)*rows; half=np.where(z<=zs,w,w*np.sqrt(np.clip(1-((z-zs)/(w*k))**2,0,1))); u=np.linspace(-1,1,13)[None]; X=x+half*u; P=np.stack([X,np.full_like(X,y),np.broadcast_to(z,X.shape)],-1); d=np.sqrt((u*np.ones_like(X))**2*.8+((z-(z0+(top-z0)*c))/((top-z0)*.62))**2); f=smooth(1-d*.92)[...,None]; C=np.concatenate([np.array(cold[:3])*(1-f)+np.array(hot[:3])*f,np.ones_like(f)],-1).reshape(-1,4); q.add(sheet(P),m_paint(),col=C)
def halo(s,x,y,z,r,c,k=.8): q=Part(); q.add((A_((-1,0,-1),(1,0,-1),(1,0,1),(-1,0,1)),np.tile([0,-1.,0],(4,1)),np.array([[0,1,2,3]]),None),m_halo(c,k)); return q.obj("halo",s.root,at=T(x,y,z,s=r))
def lamp(q,s,x,y,z,r=.13,top=None,B="#FFE3B8"):
    """A pearl of light on a thin gold line."""
    q.add(ball(r,(20,13)),m_glow("#FFE9CC",1.25),T(x,y,z)); q.add(lathe([(r*.42,0),(r*.46,.012),(r*.30,.05),(.010,.06)],18),m_gold(),T(x,y,z+r*.90)); halo(s,x,y-.02,z,r*4.6,B,.55)
    if top: q.add(tube([(x,y,z+r+.04),(x,y,top)],.0065,6),m_gold())
def curtain(q,x0,x1,y,z0,z1,m,tie=None,side=1):
    """Heavy folds; tie: the height where a gold cord draws it to the side."""
    u=np.linspace(0,1,61)[None]; z=np.linspace(z0,z1,30)[:,None]; w=np.ones_like(z) if tie is None else np.interp(z,(z0,tie-.25,tie,tie+.5,z1),(.62,.46,.34,.70,1.)); a,b=(x0,x1) if side<0 else (x1,x0); X=a+(b-a)*u*w; Y=y+.055*np.cos(u*TAU*7.5+.3*np.sin(z*2))*np.minimum(1.2,1/np.maximum(.5,w)); P=np.stack([X,Y,np.broadcast_to(z,X.shape)],-1); q.add(sheet(P,flip=(b<a)),m)
    if tie: x=np.linspace(0,1,10); q.add(tube(np.stack([a+(b-a)*x*.36,y-.115-.02*np.sin(x*math.pi),tie+.04-.07*np.sin(x*math.pi)],1),.017,8),m_gold())
def plinth(q,x,y,h,r=.26,m=None): q.add(lathe([(.0001,0),(r*1.10,0),(r*1.10,.05),(r,.065),(r,h-.055),(r*1.08,h-.04),(r*1.08,h),(.0001,h)],40),m or m_marble(hexof(S["c"]["line"]),mix_hex(S["pal"][1],"#FFFFFF",.2)),T(x,y,0)); [q.add(tube([(x+r*1.10*math.cos(a),y+r*1.10*math.sin(a),z) for a in np.arange(40)*TAU/40],.009,7,loop=True),m_gold()) for z in(.055,h-.045)]
def place(shot):
    """Thin gold lines draw the place; the light stands in niches and lamps."""
    s=Ch("set"); q=Part(); k=shot["place"]; A,B,DK=S["pal"][0],S["pal"][1],S["pal"][2]; A=shot.get("accent") or A; AU=m_gold(); W1,W2=(shot.get("wood") or ["#C98B4E","#A8683A"])[:2]; G=shot.get("goods","boxes"); C=S["c"]; hot,cold=lit(C["hot"],lum(C["hot"])*1.5),lit(C["hot"],lum(C["hot"])*.42); IV=m_ivory(); DG=m_enamel(hexof(C["line"]),.35); MB=m_marble(hexof(C["line"]),mix_hex(B,"#FFFFFF",.2)); line=lambda P,r=.013:q.add(tube(P,r,7,(0,-1,0)),AU); two=len(shot.get("people") or [])>1
    def niche(x,y,w,zs,shelves,z0=.0,g=True,per=2):
        glow_arch(q,x,y+.30,w,z0,zs,C["niche"],C["dim"]); line(arch_line(x,y,w,z0,zs),.018); line(arch_line(x,y+.02,w+.060,z0,zs),.0075)
        for i,z in enumerate(shelves):
            q.add(rbox((w-.01,.15,.012),.004),DG,T(x,y+.13,z)); line([(x-w,y-.02,z),(x+w,y-.02,z)],.0095)
            if g: n=per; goods_(q,G,[(x+(j-(n-1)/2)*(2*w/(n+.15)),y+.10,z+.013,1.) for j in range(n)] if i%2==0 else [(x+(j-(n-1)/2)*(2*w/(n+.15)),y+.10,z+.013,1.05) for j in range(n)][::-1],A,B)
    if k!="street": # panel lines on the wall behind everything
        for x in(-1.62,1.62): line([(x,5.6,0),(x,5.6,5.4)],.010); line([(x*1.05,5.6,0),(x*1.05,5.6,5.4)],.005)
    if k=="shop":
        glow_arch(q,0,2.9,.94,0,2.72,hot,cold,1.,.80); [line(arch_line(0,2.6,w,0,2.72),r) for w,r in((.96,.022),(1.03,.009),(1.10,.009))]
        for x in(-1.02,1.02): niche(x,1.15,.33,3.02,(.62,1.28,1.94,2.60),per=1 if G in("laptops","books","soap","screens","tools") else 2)
        P_=[(0,1.25,.86,.23)] if two else [(-.98,-.35,.52,.21),(.96,-.55,.38,.22)]; [plinth(q,x,y,h,r_) for x,y,h,r_ in P_]; goods_(q,G,[(x,y,h,1.35) for x,y,h,r_ in P_],A,B); lamp(q,s,-.50,1.7,3.66,.085,6.); lamp(q,s,.55,1.9,3.46,.070,6.)
    if k=="office":
        # the tall window and the city lights behind it
        zs=2.95; x0,w=.52,.98; glow_arch(q,x0,4.3,w,.45,zs,C["sky"],C["night"],1.,.12); r=[(.10,.6,.030,B),(.34,.9,.022,A),(.78,.75,.034,B),(1.12,1.1,.022,"#FFFFFF"),(.60,1.25,.020,B),(.22,1.45,.016,"#FFFFFF"),(1.22,.62,.034,A),(.94,1.45,.018,B),(-.10,1.0,.026,A),(-.28,.66,.030,B),(1.36,1.45,.020,B),(.48,.62,.024,"#FFFFFF"),(-.22,1.35,.017,B),(1.02,.92,.020,B),(-.36,1.1,.018,"#FFFFFF")]
        for i,(x,z,rr,c) in enumerate(r): q.add(plate(ngon(rr*1.5,14),.002,.001),m_glow(mix_hex(c,"#FFFFFF",.3),.95),T(x,4.25-.001*i,z))
        for x,h,bw in((-.30,1.05,.16),(.02,1.42,.13),(.34,.92,.18),(.70,1.55,.14),(1.02,1.18,.15),(1.34,1.62,.12)): line([(x-bw,4.24,.45),(x-bw,4.24,h),(x+bw,4.24,h),(x+bw,4.24,.45)],.0060)
        halo(s,x0+.42,4.2,2.95,.42,"#FFF1DC",.35); q.add(plate(ngon(.115,32),.003,.001),m_glow("#FFF3E2",1.05),T(x0+.42,4.22,2.95)); line(arch_line(x0,4.0,w,.45,zs),.030); line(arch_line(x0,3.96,w+.085,.36,zs),.010); [line([(x0+x,4.0,.45),(x0+x,4.0,zs+math.sqrt(max(0,w*w-x*x)))],.013) for x in(-w/3,w/3)]; [line([(x0-w,4.0,z),(x0+w,4.0,z)],.013) for z in(1.28,2.11,zs)]; q.add(rbox((w+.14,.14,.030),.008),MB,T(x0,3.9,.42))
        curtain(q,-.98,-.56,3.8,.0,5.2,m_velvet(A)); 
        # the desk: a slab of dark glass on gold lines
        z=.93; X,Y=(0.,1.30) if two else (-.98,-.10); q.add(rbox((.72,.36,.016),.008),DG,T(X,Y,z)); o=rrect(.72,.36,.02,3); q.add(tube(np.stack([o[:,0]+X,o[:,1]+Y,np.full(len(o),z)],1),.013,7,loop=True),AU); [line([(X+x,Y+y,z),(X+x*.97,Y+y,0)],.012) for x in(-.62,.62) for y in(-.30,.30)]; line([(X+.62,Y-.30,.18),(X+.62,Y+.30,.18)],.009)
        goods_(q,"laptops" if G in("laptops","screens","bottles") else G,[(X+.06,Y-.10,z+.016,1.22)],A,B); P=curve([(X-.24,Y+.20,z+.02),(X-.26,Y+.20,1.50),(X-.12,Y+.16,1.82),(X+.12,Y+.10,1.78)],8); q.add(tube(P,.0115,8),AU); stand(q,X-.24,Y+.20,z+.016,AU,.105,.02); q.add(lathe([(.030,.10),(.052,.08),(.125,.0),(.119,-.004)],28),AU,T(X+.13,Y+.10,1.68)); q.add(ball((.062,.062,.045),(14,9)),m_glow("#FFE9CC",1.3),T(X+.13,Y+.10,1.675)); halo(s,X+.13,Y+.05,1.58,.46,"#FFDDA8",.5)
        q.add(rbox((.34,.12,.012),.004),DG,T(1.02,1.1,1.30)); line([(.70,1.0,1.30),(1.40,1.0,1.30)],.012); line([(.72,1.0,1.30),(.72,1.0,0)],.011); goods_(q,G,[(.92,1.08,1.313,1.15)],A,B)
    if k=="home":
        glow_arch(q,.0,4.4,1.02,0,2.66,C["sky"],C["night"],1.,.45); line(arch_line(0,4.1,1.02,0,2.66),.026); line(arch_line(0,4.08,1.10,0,2.66),.009); halo(s,.46,4.3,3.05,.40,"#FFF1DC",.35); q.add(plate(ngon(.105,32),.003,.001),m_glow("#FFF3E2",1.05),T(.46,4.33,3.05)); [q.add(ball(.012,(8,6)),m_glow("#FFFFFF",1.),T(x,4.3,z)) for x,z in((-.60,3.0),(-.30,3.32),(.10,3.45),(-.72,2.4),(.74,2.55),(-.12,2.95))]
        curtain(q,-1.62,-.46,3.6,0,4.6,m_velvet(A),1.55,-1); curtain(q,.46,1.62,3.6,0,4.6,m_velvet(A),1.55,1)
        SO=m_velvet(mix_hex(W1,A,.35)); q.add(rbox((1.02,.34,.115),.09,4),SO,T(0,1.15,.48)); a=np.linspace(-1,1,15)
        for i in range(9): x=-.92+.23*i; q.add(rbox((.122,.105,.36),.10,4),SO,T(x,1.44-.10*(x*x),.86+.10*math.cos(x*1.3),-8)) 
        [q.add(rbox((.10,.34,.25),.09,4),SO,T(x,1.12,.60)) for x in(-1.08,1.08)]; [q.add(tube([(x,.92,.36),(x*1.04,.88,0)],[.017,.010],8),AU) for x in(-.86,.86)]; q.add(rbox((.17,.06,.17),.055,4),m_velvet(B),T(-.62,.96,.76,-14,0,8)); q.add(rbox((.16,.06,.16),.055,4),m_velvet(mix_hex(A,"#FFFFFF",.3)),T(.66,.98,.75,-14,0,-10))
        q.add(tube([(1.02,.55,0),(1.02,.55,2.36)],.0125,8),AU); stand(q,1.02,.55,0,AU,.19,.03); lamp(q,s,1.02,.55,2.50,.150); X=0. if two else -1.; q.add(tube([(X,.45,0),(X,.45,.84)],.016,8),AU); stand(q,X,.45,0,AU,.17,.02); q.add(lathe([(.0001,0),(.235,0),(.245,.012),(.235,.024),(.0001,.024)],40),MB,T(X,.45,.84)); q.add(tube([(X+.245*math.cos(t_),.45+.245*math.sin(t_),.852) for t_ in np.arange(40)*TAU/40],.008,7,loop=True),AU); goods_(q,G,[(X-.02,.40,.866,1.35)],A,B)
    if k=="street":
        for i,(x,w,h,y) in enumerate(((-1.42,.30,3.05,4.6),(-.86,.24,2.30,4.2),(-.36,.22,3.30,4.9),(.16,.24,2.05,4.4),(.66,.26,2.78,4.7),(1.20,.28,3.50,4.3))):
            q.add(rbox((w,.30,h/2),.006),m_enamel(hexof(lit(C["line"],.012+.006*(i%2))),.45),T(x,y+.30,h/2)); line([(x-w,y-.02,0),(x-w,y-.02,h),(x+w,y-.02,h),(x+w,y-.02,0)],.0115); line([(x-w+.045,y-.02,0),(x-w+.045,y-.02,h-.045),(x+w-.045,y-.02,h-.045),(x+w-.045,y-.02,0)],.0050)
            if i%3==0: line([(x,y-.02,h),(x,y-.02,h+.34)],.009); q.add(ball(.024,(10,7)),m_glow(B,1.3),T(x,y-.02,h+.36))
            if i%3==1: line(arch_line(x,y-.02,w*.62,h,h+.02),.010)
            if i%3==2: line([(x-w,y-.02,h),(x,y-.02,h+.30),(x+w,y-.02,h)],.010)
            for r_ in range(int((h-.5)/.27)):
                for c_ in(-1,0,1):
                    on=rnd(i,r_,c_+5); 
                    if on>.30: q.add(plate(rrect(.034,.066,.030,4),.003,.001),m_glow((B,"#FFE9C8",mix_hex(A,"#FFFFFF",.4))[int(on*9)%3],.95 if on>.5 else .45),T(x+c_*w*.56,y-.03,h-.24-.27*r_))
        halo(s,.36,5.6,3.62,.62,"#FFF1DC",.42); q.add(plate(ngon(.19,40),.003,.001),m_glow("#FFF3E2",1.05),T(.36,5.7,3.62)); [q.add(ball(.011,(8,6)),m_glow("#FFFFFF",.9),T(x,5.7,z)) for x,z in((-1.2,3.7),(-.72,3.35),(-.1,4.0),(.95,4.1),(-.55,4.1),(.85,3.2),(-1.05,4.15))]
        for x,y,z in((-1.02,.9,2.62),(1.12,2.4,2.36)):
            q.add(tube([(x,y,0),(x,y,z)],[.026,.014],10),AU); stand(q,x,y,0,AU,.13,.05); [q.add(tube(curve([(x,y,z-.10),(x+s_*.10,y,z-.02),(x+s_*.20,y,z-.08),(x+s_*.22,y,z+.02)],5),.0095,7),AU) for s_ in(-1,1)]; [lamp(q,s,x+dx,y,z+dz,.085) for dx,dz in((-.22,.10),(.22,.10),(0,.17))]
        niche(1.04,.75,.34,1.62,(.58,1.14),per=1); q.add(sheet(np.stack(np.broadcast_arrays(np.linspace(.64,1.44,9)[None],.75-.34*np.linspace(1,0,6)[:,None],2.02+.20*np.linspace(0,1,6)[:,None]),-1)),m_velvet(A)); line([(.64,.41,2.02),(1.44,.41,2.02)],.013)
    if k=="workshop":
        CU=m_copper(); glow_arch(q,-.05,3.3,1.0,0,2.66,hot,cold,1.,.80); [line(arch_line(-.05,3.0,w,0,2.66),r) for w,r in((1.02,.022),(1.10,.009))]
        # the still: pot, swan neck, cooler with a coil
        X,Y=.90,1.05; q.add(lathe([(.30,0),(.33,.02),(.33,.42),(.30,.46)],40),m_enamel(hexof(C["line"]),.4),T(X,Y,0)); [q.add(ball((.040,.030,.075),(12,8)),m_glow(("#FFB24A","#FF7A3A")[i%2],1.3),T(X-.12+.08*i,Y-.335,.24+.02*(i%2))) for i in range(4)]; line(arch_line(X,Y-.335,.17,.10,.26),.011); q.add(lathe(curve([(.20,.46),(.33,.56),(.375,.80),(.31,1.05),(.17,1.18),(.12,1.24)],7),48),CU,T(X,Y,0)); [q.add(tube([(X+r*math.cos(a),Y+r*math.sin(a),z) for a in np.arange(44)*TAU/44],.013,8,loop=True),AU) for r,z in((.375,.80),(.125,1.24),(.29,.50))]; q.add(lathe(curve([(.12,1.24),(.165,1.34),(.19,1.50),(.14,1.66),(.075,1.76)],7),40),CU,T(X,Y,0)); q.add(tube(curve([(X,Y,1.72),(X,Y,2.00),(X+.10,Y,2.20),(X+.30,Y+.1,2.22),(X+.5,Y+.2,2.05)],9),np.linspace(.078,.040,37),14),CU)
        # shelves with flasks and the goods of the trade, tools on a gold rail
        for z in(1.52,2.20,2.86): q.add(rbox((.36,.15,.014),.005),DG,T(-1.04,1.3,z)); line([(-1.40,1.14,z),(-.68,1.14,z)],.0105)
        line([(-.68,1.14,1.2),(-.68,1.14,3.2)],.013); goods_(q,G,[(-.92,1.26,1.534,1.1),(-1.24,1.26,1.534,1.1),(-.92,1.26,2.214,1.1),(-1.24,1.26,2.214,1.1)],A,B)
        for x,c,h in((-.86,A,.30),(-1.10,B,.24)): q.add(lathe(curve([(.02,0),(.105,.008),(.112,.05),(.040,h*.68),(.030,h),(.040,h+.012)],6),28),m_clear(),T(x,1.24,2.874)); q.add(lathe(curve([(.02,.012),(.092,.018),(.096,.05),(.070,.105),(.0001,.108)],5),24),m_enamel(c,.8),T(x,1.24,2.874))
        line([(.52,1.75,3.02),(1.40,1.75,3.02)],.013); IR=m_metal("#C9CBD8")
        for i,x in enumerate((.62,.82,1.02,1.20)):
            line([(x,1.72,3.02),(x,1.72,2.94)],.006); M=T(x,1.70,2.66)
            if i==0: q.add(tube([(0,0,-.16),(0,0,.20)],.015,8),m_enamel(A,.3),M); q.add(rbox((.080,.028,.032),.009),IR,M@T(0,0,-.18))
            if i==1: [q.add(tube(curve([(s_*.045,0,.24),(s_*.030,0,.02),(0,0,-.06),(-s_*.030,0,-.16),(-s_*.012,0,-.22)],5),.0115,8),IR,M) for s_ in(-1,1)]
            if i==2: q.add(tube([(0,0,.05),(0,0,.24)],.018,10),m_enamel(B,.3),M); q.add(tube([(0,0,.05),(0,0,-.21)],[.009,.006],8),IR,M)
            if i==3: q.add(plate([(-.035,.24),(-.035,-.04),(-.050,-.20),(.050,-.20),(.035,-.04),(.035,.24)],.007,.003),IR,M)
        # the bench
        X,Y=(-.05,1.75) if two else (-1.02,-.25); q.add(rbox((.56,.30,.026),.008),MB,T(X,Y,.86)); o=rrect(.56,.30,.01,2); q.add(tube(np.stack([o[:,0]+X,o[:,1]+Y,np.full(len(o),.86)],1),.012,7,loop=True),AU); [line([(X+x,Y+y,.85),(X+x,Y+y,0)],.014) for x in(-.49,.49) for y in(-.25,.25)]; goods_(q,G,[(X+.16,Y-.03,.886,1.25)],A,B); lamp(q,s,-.62,2.2,3.50,.075,6.)
    q.obj("set",s.root); return s
@once("copper")
def m_copper(s): c=(.95,.44,.24,1); return s.done(s.bsdf(c,.22,(1.,.34,.13,1),.14,metal=1.))
def sweep(t):
    """One soft light wanders slowly along the glass."""
    q=S["sweep"]; u=(t/8.5+.16)%1; q.location=(-4.6+9.2*u,-4.6,3.3); q.rotation_euler=(V((0,0,2.1))-q.location).to_track_quat("-Z","Y").to_euler(); q.data.energy=210*math.sin(math.pi*u)**1.3
def light(shot,w,h):
    sc=bpy.context.scene; R=sc.render; R.engine="BLENDER_EEVEE"; sc.eevee.taa_render_samples=12; sc.eevee.use_raytracing=True; sc.eevee.ray_tracing_options.trace_max_roughness=.16; sc.eevee.use_fast_gi=False; R.resolution_x=w; R.resolution_y=h; R.fps=FPS; R.use_persistent_data=True; sc.view_settings.view_transform="Khronos PBR Neutral"; R.image_settings.file_format="PNG"; R.image_settings.compression=5
    world_light(); wall=shot.get("wall","")
    if wall:
        C=S["c"]; q=Part(); x=np.linspace(-14,14,57)[None]; z=np.linspace(-1,13,57)[:,None]; g=np.exp(-((x/2.5)**2+((z-2.3)/2.3)**2)); h=.40*np.exp(-((x/6)**2+((z-.2)/1.4)**2)); f=np.clip(g+h,0,1)[...,None]; q.add(sheet(np.stack(np.broadcast_arrays(x,6.,z),-1)),m_paint(),col=np.concatenate([np.array(C["deep"][:3])*(1-f)+np.array(C["hot"][:3])*f,np.ones_like(f)],-1).reshape(-1,4))
        f=Sh("floor"); q.add((A_((-30,-16,0),(30,-16,0),(30,6,0),(-30,6,0)),np.tile([0,0,1],(4,1)),np.array([[0,1,2,3]]),None),f.done(f.bsdf(tone(C["deep"],.8),.13,C["deep"],.35,spec=.9))); q.obj("room")
    else: R.film_transparent=True; R.image_settings.color_mode="RGBA"
    area((-3.2,-5.5,5.0),1.8,300,(1,.93,.86),(0,0,2.2)); area((3.4,2.6,3.8),1.4,170,(1,.80,.86),(0,0,2.2),shadow=False)
    L=bpy.data.lights.new("sweep","AREA"); L.use_shadow=False; L.size=.9; L.color=(1,.95,.88); S["sweep"]=bpy.data.objects.new("sweep",L); bpy.context.collection.objects.link(S["sweep"]); sweep(1.4)
    c=bpy.data.cameras.new("c"); q=bpy.data.objects.new("c",c); bpy.context.collection.objects.link(q); sc.camera=q; c.clip_end=60; return q
def view(cam,shot,people_,c,t):
    """A long lens on a slow orbit with a slow push. Under a thing in the hand there is always room for the words."""
    sweep(t); n=len(people_); i=c["who"] if 0<=c["who"]<n else -1; q=t-c["t"]; sd=rnd(shot.get("seed",1),c["t"]+1.3); side=1 if sd>.5 else -1; ang=side*(3.6-1.15*q) if q<7 else side*(3.6-1.15*7-.6*(q-7)); D=13.
    if i<0 and n>1: x,z,h=0.,1.70,4.50
    else:
        o=people_[max(0,i)]; K=o["keys"]; e=o["c"].eyez*o["c"].size; near=c.get("near"); g=lambda k:np.array([bool(k.get("prop") and not k.get("call")),k.get("prop") in WIDE and not k.get("call"),bool(k.get("call"))],float); first=[k for k in K if k["t"]<=c["t"]+.05][-1:] or K[:1]; v=g(first[0]); last=v.copy()
        for k in K:
            if k["t"]>c["t"]+.05: w=g(k); v=v+(w-last)*smooth((t-k["t"])/.8); last=w
        sd=-1 if n>1 and i==1 else 1; two=n>1; hold,wide,call=v; x=o["at"][0]
        if o["c"].thing:
            if near: x+=.02+sd*(.10+.06*two)*(hold-wide)+.14*call-sd*.06*two*(1-hold)*(1-call); z=e-.10-.27*hold-.10*wide-.12*call; h=2.30+.62*hold+.10*wide+.45*call
            else: z,h=1.36,3.25
        elif near: x+=.03+sd*(.06+.13*two)*(hold-wide)+.10*call-sd*.12*two*(1-hold)*(1-call); z=e-.30-.15*hold-.09*wide-.06*call; h=1.98+(.46+.14*two)*hold+.20*wide+.26*call
        else: x+=.02; z,h=1.93,3.72
    h*=1-.012*min(q,8)-.004*max(0,q-8); a=math.radians(ang); cam.data.lens=36/h*D; aim(cam,(x+D*math.sin(a),-D*math.cos(a),z+.42),(x,0,z),36/h*D)
