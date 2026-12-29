"""Soft shapes for 3D characters: rounded boxes, tubes, hair shells and what they are made of."""
import bpy, math, sys
from mathutils import Vector as V, Matrix
rgb=lambda h:tuple(((int(h[i:i+2],16)/255)/12.92 if int(h[i:i+2],16)/255<=.04045 else ((int(h[i:i+2],16)/255+.055)/1.055)**2.4) for i in (1,3,5))+(1,)
sg=lambda v,e:math.copysign(abs(v)**e,v)
_m={}
RESTYLE=[None] # a world puts its own maker of materials here: f(name, colour, what the maker asked for) gives a material or None
def mat(name,col,rough=.5,sss=0,bump=0,scale=60,coat=0,sheen=0,vcol=False,kind="noise"):
    key=(name,col); 
    if key in _m: return _m[key]
    if RESTYLE[0]:
        m=RESTYLE[0](name,col,dict(rough=rough,sss=sss,bump=bump,scale=scale,coat=coat,sheen=sheen,vcol=vcol,kind=kind))
        if m: _m[key]=m; return m
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; p=next(x for x in n if x.type=="BSDF_PRINCIPLED")
    def s(k,v):
        if k in p.inputs: p.inputs[k].default_value=v
    s("Base Color",rgb(col)); s("Roughness",rough); s("Coat Weight",coat); s("Coat Roughness",.15); s("Sheen Weight",sheen); s("Sheen Roughness",.4)
    if sss: s("Subsurface Weight",sss); s("Subsurface Radius",(1,.35,.2)); s("Subsurface Scale",.09)
    if vcol: a=n.new("ShaderNodeVertexColor"); a.layer_name="Col"; l.new(a.outputs[0],p.inputs["Base Color"])
    if bump:
        c=n.new("ShaderNodeTexCoord"); b=n.new("ShaderNodeBump"); b.inputs["Strength"].default_value=bump; b.inputs["Distance"].default_value=.03
        if kind=="knit":
            t=n.new("ShaderNodeTexWave"); t.inputs["Scale"].default_value=scale; t.inputs["Distortion"].default_value=1.5; t.bands_direction="X"
        else: t=n.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value=scale; t.inputs["Detail"].default_value=3
        l.new(c.outputs["Object"],t.inputs["Vector"]); l.new(t.outputs[1] if len(t.outputs)>1 else t.outputs[0],b.inputs["Height"]); l.new(b.outputs[0],p.inputs["Normal"])
    _m[key]=m; return m
STYLE={"finish":"soft","eyes":"gloss","nose":"ball"}
FIN={ # what the whole cast is made of: how rough, how bumpy, how shiny
 "soft":dict(rough=.62,bump=.35,scale=75,coat=0,sheen=.25),"clay":dict(rough=.86,bump=.95,scale=15,coat=0,sheen=0),"toy":dict(rough=.22,bump=0,scale=60,coat=.9,sheen=0),"felt":dict(rough=.97,bump=.8,scale=130,coat=0,sheen=.8),"wood":dict(rough=.5,bump=.4,scale=7,coat=.3,sheen=0)}
def cloth(n,c): f=FIN[STYLE["finish"]]; return mat(n,c,f["rough"]+.15 if f["rough"]<.8 and not f["coat"] else f["rough"],bump=f["bump"],scale=f["scale"],coat=f["coat"]*.6,sheen=f["sheen"])
def hard(n,c): f=FIN[STYLE["finish"]]; return mat(n,c,max(.25,f["rough"]-.2),bump=f["bump"]*.4,scale=f["scale"],coat=max(.3,f["coat"]))
class Ch:
    """One character. Everything hangs on one empty, faces -Y, feet at z=0."""
    def __init__(s,name,loc=(0,0,0),turn=0,scale=1):
        s.root=bpy.data.objects.new(name,None); bpy.context.collection.objects.link(s.root); s.root.location=loc; s.root.rotation_euler=(0,0,math.radians(turn)); s.root.scale=(scale,)*3
        s.head=bpy.data.objects.new(name+"H",None); bpy.context.collection.objects.link(s.head); s.head.parent=s.root; s.n=name
    def add(s,verts,faces,m,sub=0,head=False,smooth=True,solid=0,col=None):
        me=bpy.data.meshes.new(s.n); me.from_pydata([tuple(v) for v in verts],[],faces); me.update(); o=bpy.data.objects.new(s.n,me); bpy.context.collection.objects.link(o); o.parent=s.head if head else s.root
        me.materials.append(m)
        if smooth:
            for p in me.polygons: p.use_smooth=True
        if col:
            a=me.color_attributes.new("Col","FLOAT_COLOR","POINT")
            for i,v in enumerate(verts): a.data[i].color=col(v)
        if not col and m.name.startswith("skin#"): K=rgb(m.name[4:11]); col=lambda v:K
        if col and "Col" not in me.color_attributes:
            a=me.color_attributes.new("Col","FLOAT_COLOR","POINT")
            for i,v in enumerate(verts): a.data[i].color=col(v)
        if solid: d=o.modifiers.new("s","SOLIDIFY"); d.thickness=solid; d.offset=1
        if sub: d=o.modifiers.new("u","SUBSURF"); d.levels=d.render_levels=sub
        return o
    def blob(s,c,r,m,e=(1,1),head=False,rot=None,bend=None,seg=(56,32),col=None,sub=0):
        """Rounded box to ball: e below 1 is squarer. The shapes are round enough as they are; dividing them again only makes the Mac work."""
        U,W=seg; vs=[]; R=Matrix.Identity(3) if rot is None else (Matrix.Rotation(math.radians(rot[2]),3,'Z')@Matrix.Rotation(math.radians(rot[1]),3,'Y')@Matrix.Rotation(math.radians(rot[0]),3,'X'))
        for j in range(1,W):
            f=-math.pi/2+math.pi*j/W
            for i in range(U):
                t=2*math.pi*i/U; p=V((r[0]*sg(math.cos(f),e[0])*sg(math.cos(t),e[1]),r[1]*sg(math.cos(f),e[0])*sg(math.sin(t),e[1]),r[2]*sg(math.sin(f),e[0])))
                if bend: p=bend(p)
                vs.append(V(c)+R@p)
        lo,hi=V((0,0,-r[2])),V((0,0,r[2]))
        if bend: lo,hi=bend(lo),bend(hi)
        vs+= [V(c)+R@lo,V(c)+R@hi]; a,b=len(vs)-2,len(vs)-1; fs=[]
        for j in range(W-2):
            for i in range(U): k=(i+1)%U; fs.append((j*U+i,j*U+k,(j+1)*U+k,(j+1)*U+i))
        fs+=[(a,(i+1)%U,i) for i in range(U)]+[(b,(W-2)*U+i,(W-2)*U+(i+1)%U) for i in range(U)]
        return s.add(vs,fs,m,sub,head,col=col)
    def tube(s,pts,rad,m,head=False,res=20):
        """A soft tube with round ends through the points; rad is one size or one for each point."""
        rad=rad if isinstance(rad,(list,tuple)) else [rad]*len(pts); P=[V(p) for p in pts]; N=len(P)
        def cr(a,b,c,d,t): return .5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3)
        path=[];rs=[]
        for i in range(N-1):
            a,b,c,d=P[max(0,i-1)],P[i],P[i+1],P[min(N-1,i+2)]
            for k in range(12): t=k/12; path.append(cr(a,b,c,d,t)); rs.append(rad[i]+(rad[i+1]-rad[i])*(t*t*(3-2*t)))
        path.append(P[-1]); rs.append(rad[-1]); d0=(path[1]-path[0]).normalized(); d1=(path[-1]-path[-2]).normalized(); K=8
        head_=[(path[0]-d0*rs[0]*math.cos(a),rs[0]*math.sin(a)) for a in [math.pi/2*(k+.35)/K for k in range(K)]]; tail=[(path[-1]+d1*rs[-1]*math.cos(a),rs[-1]*math.sin(a)) for a in [math.pi/2*(k+.35)/K for k in reversed(range(K))]]
        ring=head_+list(zip(path,rs))+tail; up=V((0,0,1)) if abs(d0.z)<.9 else V((0,1,0)); vs=[]; pn=None
        for i,(c,r) in enumerate(ring):
            d=(ring[min(i+1,len(ring)-1)][0]-ring[max(i-1,0)][0]).normalized(); nn=(up-d*up.dot(d)) if pn is None else (pn-d*pn.dot(d)); nn.normalize(); pn=nn; bb=d.cross(nn)
            vs+=[c+(nn*math.cos(2*math.pi*k/res)+bb*math.sin(2*math.pi*k/res))*r for k in range(res)]
        L=len(ring); fs=[(i*res+k,i*res+(k+1)%res,(i+1)*res+(k+1)%res,(i+1)*res+k) for i in range(L-1) for k in range(res)]+[tuple(reversed(range(res))),tuple((L-1)*res+k for k in range(res))]
        return s.add(vs,fs,m,0,head)
# ---------- the head ----------
HR=(.66,.60,.64); HE=(.86,.88)
def shape(r=(.66,.60,.64),e=(.86,.88)):
    global HR,HE; HR=r; HE=e
def front(x,z,r=None,e=None,push=0):
    """The skin at x, z, seen from the front."""
    r=r or HR; e=e or HE; a=min(1,abs(z)/r[2]); cf=max(1e-4,(1-a**(2/e[0])))**(e[0]/2); b=min(1,abs(x)/(r[0]*cf)); return V((x,-(r[1]*cf*max(0,1-b**(2/e[1]))**(e[1]/2))-push,z))
def skinmap(base,blush,cheeks=1):
    B,P=rgb(base),rgb(blush)
    def f(v):
        k=0
        for cx,cz,w in((-.37,-.17,.17),(.37,-.17,.17),(0,-.06,.09)): 
            if v[1]<0: k=max(k,math.exp(-((v[0]-cx)**2+(v[2]-cz)**2)/(w*w))*(.62 if cx else .4)*cheeks)
        for q in(-1,1): k=max(k,math.exp(-((v[0]-q*.68)**2+(v[2]+.03)**2)/.01)*.5)
        return tuple(B[i]*(1-k)+P[i]*k for i in range(3))+(1,)
    return f
def patch(c,pts,m,push,sub=0,rows=8,head=True):
    """A flat shape given by its upper and lower edge, laid on the skin."""
    up,lo=pts; n=len(up); vs=[]
    for j in range(rows+1):
        for i in range(n): x=up[i][0]+(lo[i][0]-up[i][0])*j/rows; z=up[i][1]+(lo[i][1]-up[i][1])*j/rows; vs.append(front(x,z,push=push))
    return c.add(vs,[(j*n+i,j*n+i+1,(j+1)*n+i+1,(j+1)*n+i) for j in range(rows) for i in range(n-1)],m,sub,head)
def shell(c,m,edge,grow=.045,lift=(0,.02,.03),rows=26,U=96,solid=0,puff=None):
    """Hair that starts at the crown and ends at a line of its own, given as height for each side. angle 0 is the face, 180 the back."""
    vs=[]
    for i in range(U):
        t=2*math.pi*i/U; ang=(math.degrees(t)+180)%360-180; z1=edge(ang); f1=math.asin(max(-1,min(1,sg(z1/HR[2],1/HE[0]))))
        for j in range(rows+1):
            k=j/rows; f=math.pi/2+(f1-math.pi/2)*k; g=grow*(1-max(0,(k-.86)/.14)**2*.9)+(puff(ang,k) if puff else 0); th=t-math.pi/2
            vs.append(V(((HR[0]+g)*sg(math.cos(f),HE[0])*sg(math.cos(th),HE[1]),(HR[1]+g)*sg(math.cos(f),HE[0])*sg(math.sin(th),HE[1]),(HR[2]+g)*sg(math.sin(f),HE[0])))+V(lift))
    r=rows+1; return c.add(vs,[(i*r+j,((i+1)%U)*r+j,((i+1)%U)*r+j+1,i*r+j+1) for i in range(U) for j in range(rows)],m,0,True)
def glass(col,tr=.85,rough=.08):
    m=mat("glass",col,rough,coat=1)
    if RESTYLE[0]: return m
    p=next(x for x in m.node_tree.nodes if x.type=="BSDF_PRINCIPLED"); p.inputs["Transmission Weight"].default_value=tr; p.inputs["IOR"].default_value=1.2; return m
def metal(col,rough=.22):
    m=mat("metal",col,rough)
    if RESTYLE[0]: return m
    p=next(x for x in m.node_tree.nodes if x.type=="BSDF_PRINCIPLED"); p.inputs["Metallic"].default_value=1; return m
def ease(t): t=max(0,min(1,t)); return t*t*(3-2*t)
def back(t): t=max(0,min(1,t)); s=1.4; return 1+(s+1)*(t-1)**3+s*(t-1)**2
def lerp(a,b,k): return tuple(x+(y-x)*k for x,y in zip(a,b))
def clear(): bpy.ops.wm.read_factory_settings(use_empty=True); _m.clear(); RESTYLE[0]=None
