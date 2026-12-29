"""World: people grown from plants. Seeds, buds and fruits with leaf hair, clothes of leaves and arms of living vines, in a garden in the morning sun."""
from stage import *
import kit, numpy as np
S={}; BUILT=[False]; GAP=.80; TURN=8; SIDE=1.80; PI=math.pi; RAD=math.radians
BLUSH="#E4573F"; BERRY="#A8263F"; CREAM="#FFF6E2"; BARK="#7A5233"; VINE="#8CBF4B"; SUN=(-.52,-.62,.59)
# ---------- colours ----------
def mix(a,b,k): return "#"+"".join("%02X"%max(0,min(255,round(int(a[i:i+2],16)*(1-k)+int(b[i:i+2],16)*k))) for i in(1,3,5))
def lum(c): return sum(int(c[i:i+2],16)*w for i,w in((1,.30),(3,.59),(5,.11)))/255
tint=lambda c,k:mix(c,"#FFFDF2",k); shade=lambda c,k:mix(c,"#0E2415",k); warm=lambda c,k:mix(c,"#4A1810",k)
def green(c):
    """Is this already a leaf colour?"""
    r,g,b=[int(c[i:i+2],16) for i in(1,3,5)]; return g>=r*1.02 and g>b*1.08
# ---------- what everything is made of ----------
class Net:
    """Short words for shader nodes."""
    def __init__(s,m): t=m.node_tree; s.n=t.nodes; s.l=t.links; s.p=next(x for x in t.nodes if x.type=="BSDF_PRINCIPLED")
    def new(s,t,**k):
        q=s.n.new("ShaderNode"+t)
        for a,b in k.items(): setattr(q,a,b)
        return q
    def put(s,i,v):
        if isinstance(v,bpy.types.NodeSocket): s.l.new(v,i)
        else: i.default_value=v
    def m(s,op,a,b=0.0,c=None):
        q=s.new("Math",operation=op); s.put(q.inputs[0],a); s.put(q.inputs[1],b)
        if c is not None: s.put(q.inputs[2],c)
        return q.outputs[0]
    def ramp(s,x,a,b,lo=0.0,hi=1.0): q=s.new("MapRange",interpolation_type="SMOOTHSTEP"); [s.put(q.inputs[i],v) for i,v in enumerate((x,a,b,lo,hi))]; return q.outputs[0]
    def mix(s,f,a,b,how="MIX"): q=s.new("Mix",data_type="RGBA",blend_type=how); s.put(q.inputs[0],f); s.put(q.inputs[6],a); s.put(q.inputs[7],b); return q.outputs[2]
    def uv(s,which="UV"): q=s.new("TexCoord"); x=s.new("SeparateXYZ"); s.l.new(q.outputs[which],x.inputs[0]); return x.outputs[0],x.outputs[1],x.outputs[2]
    def noise(s,vec=None,scale=5,detail=4,rough=.6,at=None):
        q=s.new("TexNoise"); q.inputs["Scale"].default_value=scale; q.inputs["Detail"].default_value=detail; q.inputs["Roughness"].default_value=rough
        if at: c=s.new("CombineXYZ"); [s.put(c.inputs[i],v) for i,v in enumerate(at)]; s.l.new(c.outputs[0],q.inputs["Vector"])
        elif vec is not None: s.l.new(vec,q.inputs["Vector"])
        return q.outputs[0]
    def obj(s): return s.new("TexCoord").outputs["Object"]
    def set(s,**k):
        for a,v in k.items(): s.put(s.p.inputs[a.replace("_"," ")],v)
    def bump(s,h,k,d=.02): q=s.new("Bump"); s.put(q.inputs["Strength"],k); s.put(q.inputs["Distance"],d); s.l.new(h,q.inputs["Height"]); s.l.new(q.outputs[0],s.p.inputs["Normal"])
    def tone(s): return s.new("Attribute",attribute_name="tone").outputs["Fac"]
    def toned(s,c):
        t=s.tone(); q=s.new("HueSaturation"); s.put(q.inputs["Hue"],s.m("ADD",.5,s.m("MULTIPLY",s.m("SUBTRACT",t,1.0),.10))); s.put(q.inputs["Value"],t); s.put(q.inputs["Color"],c); return q.outputs[0]
    def through(s,col,k,rest=.0):
        """Thin things shine where the sun stands behind them."""
        g=s.new("NewGeometry"); d=s.new("VectorMath",operation="DOT_PRODUCT"); s.l.new(g.outputs["Normal"],d.inputs[0]); d.inputs[1].default_value=SUN; s.put(s.p.inputs["Emission Color"],col); s.put(s.p.inputs["Emission Strength"],s.ramp(d.outputs["Value"],.25,-.75,rest,k))
def gm(kind,col,k=0):
    """leaf petal skin bark wood moss soil seed clay paper honey gold glow vine blur"""
    key=("G"+kind,col,k)
    if key in kit._m: return kit._m[key]
    m=bpy.data.materials.new(kind+col); m.use_nodes=True; kit._m[key]=m; m["col"]=col; q=Net(m); C=rgb(col); q.set(Base_Color=C,Roughness=.5,Specular_IOR_Level=.35)
    if kind in("leaf","petal"):
        tip=k if isinstance(k,str) else None; k=0 if tip else k; u,v,_=q.uv(); x=q.m("MULTIPLY",q.m("ABSOLUTE",q.m("SUBTRACT",u,.5)),2.0)
        if kind=="leaf":
            w=q.m("ABSOLUTE",q.m("SUBTRACT",q.m("FRACT",q.m("SUBTRACT",q.m("MULTIPLY",v,k or 6.0),q.m("MULTIPLY",x,1.05))),.5)); side=q.m("MULTIPLY",q.ramp(w,.02,.11,.8,0.0),q.m("SUBTRACT",1.0,q.m("MULTIPLY",x,.5))); mid=q.ramp(x,.02,.11,1.0,0.0); vein=q.m("MAXIMUM",mid,side); dark=rgb(shade(col,.42) if green(col) else warm(col,.34)); light=rgb(tint(col,.42) if green(col) else tint(col,.36))
            c=q.mix(q.ramp(v,.0,.55,.75,.0),C,dark); c=q.mix(q.ramp(w,.05,.5,.0,.22),c,light); c=q.mix(q.m("MULTIPLY",vein,.62),c,light); c=q.mix(q.ramp(x,.84,1.0,0.0,.35),c,light); q.set(Roughness=.50,Specular_IOR_Level=.30); q.through(rgb(mix(col,"#E8F268",.45) if green(col) else tint(col,.18)),.55,.02)
        else:
            w=q.m("ABSOLUTE",q.m("SUBTRACT",q.m("FRACT",q.m("MULTIPLY",x,3.5)),.5)); lines=q.m("MULTIPLY",q.ramp(w,.0,.16,.30,0.0),q.ramp(v,.95,.3)); c=q.mix(q.ramp(v,.0,.62,.85,.0),C,rgb(warm(col,.38) if lum(col)<.72 else mix(col,"#E8A73C",.55))); c=q.mix(lines,c,rgb(warm(col,.30))); c=q.mix(q.ramp(v,.70,1.0,0.0,.42),c,rgb(tint(col,.50))); c=q.mix(q.ramp(x,.72,1.0,0.0,.25),c,rgb(tint(col,.5))); q.set(Roughness=.62,Sheen_Weight=.2); q.through(rgb(tint(col,.12)),.42,.04)
        if tip: c=q.mix(q.ramp(v,.785,.80),c,rgb(tip)); c=q.mix(q.m("MULTIPLY",q.ramp(v,.835,.85),q.ramp(v,.875,.86)),c,rgb(shade(tip,.35) if lum(tip)>.5 else tint(tip,.5)))
        q.set(Base_Color=q.toned(c))
    elif kind=="skin":
        a=q.new("VertexColor",layer_name="Col"); d=q.new("TexVoronoi"); d.inputs["Scale"].default_value=k or 15; q.l.new(q.obj(),d.inputs["Vector"]); dot=q.ramp(d.outputs["Distance"],.10,.20,.20,0.0); c=q.mix(dot,a.outputs[0],rgb(warm(col,.45) if lum(col)>.38 else tint(col,.35))); q.set(Base_Color=c,Roughness=.52,Coat_Weight=.45 if k==11 else .30 if k==17 else .10,Coat_Roughness=.24 if k==11 else .3 if k==17 else .35,Sheen_Weight=.35,Sheen_Roughness=.45,Sheen_Tint=rgb(tint(col,.55)),Emission_Color=rgb(tint(col,.2)),Emission_Strength=.03)
    elif kind=="vine":
        u,v,_=q.uv(); n=q.noise(at=(q.m("MULTIPLY",u,7.0),q.m("MULTIPLY",v,1.5),0.0),scale=2,detail=3); c=q.mix(q.ramp(n,.32,.68),rgb(shade(col,.13)),rgb(tint(col,.10))); q.set(Base_Color=q.toned(c),Roughness=.45,Specular_IOR_Level=.4); q.through(rgb(mix(col,"#E8F268",.35)),.22,.03)
    elif kind=="bark":
        u,v,_=q.uv(); n=q.noise(at=(q.m("MULTIPLY",u,9.0),q.m("MULTIPLY",v,1.3),0.0),scale=1.6,detail=6,rough=.65); c=q.mix(q.ramp(n,.36,.62),rgb(warm(mix(col,"#1D120B",.45),.1)),C); c=q.mix(q.ramp(n,.58,.74,.0,.6),c,rgb(tint(col,.30))); q.set(Base_Color=q.toned(c),Roughness=.88); q.bump(n,.55,.05)
    elif kind=="wood":
        u,v,_=q.uv(); n=q.noise(at=(q.m("MULTIPLY",u,1.1),q.m("MULTIPLY",v,7.0),0.0),scale=2.2,detail=5,rough=.6); r=q.m("ABSOLUTE",q.m("SUBTRACT",q.m("FRACT",q.m("MULTIPLY",n,5.0)),.5)); c=q.mix(q.ramp(n,.32,.68,.0,.55),C,rgb(warm(col,.35))); c=q.mix(q.ramp(r,.0,.12,.30,.0),c,rgb(warm(col,.5))); q.set(Base_Color=q.toned(c),Roughness=.55,Specular_IOR_Level=.35)
    elif kind in("moss","soil"):
        n=q.noise(q.obj(),scale=k or (9 if kind=="moss" else 6),detail=5,rough=.72); calm=k==5; c=q.mix(q.ramp(n,.35,.66),rgb(shade(col,.20 if calm else .38) if kind=="moss" else warm(col,.26 if calm else .5)),rgb(tint(col,.08 if calm else .16))); q.set(Base_Color=c,Roughness=1.0,Specular_IOR_Level=.1); q.bump(n,.45 if calm else .9,.10)
        if kind=="moss": q.set(Sheen_Weight=.5,Sheen_Roughness=.6,Sheen_Tint=rgb(tint(col,.5)))
    elif kind=="eye": q.set(Roughness=.20,Coat_Weight=.8,Coat_Roughness=.05,Emission_Color=C,Emission_Strength=.16)
    elif kind=="mouth": q.set(Roughness=.60,Emission_Color=C,Emission_Strength=.10)
    elif kind=="reed": # canes side by side, each round, with a knot here and there
        u,v,_=q.uv(); n_=float(k or 20); x=q.m("FRACT",q.m("MULTIPLY",u,n_)); row=q.m("FLOOR",q.m("MULTIPLY",u,n_)); rn=q.m("FRACT",q.m("MULTIPLY",q.m("SINE",q.m("MULTIPLY",row,12.9898)),43758.5453)); r=q.m("MULTIPLY",q.m("MULTIPLY",x,q.m("SUBTRACT",1.0,x)),4.0); kn=q.m("ABSOLUTE",q.m("SUBTRACT",q.m("FRACT",q.m("ADD",q.m("MULTIPLY",v,3.2),rn)),.5)); c=q.mix(q.ramp(r,.0,.62),rgb(warm(col,.55)),C); c=q.mix(q.m("MULTIPLY",rn,.30),c,rgb(warm(col,.45))); c=q.mix(q.ramp(kn,.03,.008,.0,.55),c,rgb(warm(col,.6))); c=q.mix(q.m("MULTIPLY",q.ramp(x,.22,.36),q.ramp(x,.52,.38,.0,.35)),c,rgb(tint(col,.5))); q.set(Base_Color=c,Roughness=.62)
    elif kind=="pane": # greenhouse glass: only its shine
        u,v,_=q.uv(); d=q.m("FRACT",q.m("ADD",q.m("MULTIPLY",u,2.1),q.m("MULTIPLY",v,1.4))); a=q.m("MULTIPLY",q.ramp(d,.30,.36),q.ramp(d,.62,.54)); a2=q.m("MULTIPLY",q.ramp(d,.68,.70),q.ramp(d,.76,.74)); q.set(Base_Color=(0,0,0,1),Specular_IOR_Level=0.0,Roughness=1.0,Emission_Color=(1,1,1,1),Emission_Strength=1.0,Alpha=q.m("ADD",.05,q.m("MULTIPLY",q.m("ADD",a,a2),.15))); m.surface_render_method="BLENDED"; m.use_transparent_shadow=False
    elif kind=="garden": # everything far behind: soft greens and round spots of light, never sharp
        x,y,z=q.uv("Object"); at_=lambda s_,o:(q.m("MULTIPLY",x,s_),o,q.m("MULTIPLY",z,s_)); n=q.noise(at=at_(.55,1.7),scale=1.0,detail=1.5,rough=.4); n2=q.noise(at=at_(1.5,6.2),scale=1.0,detail=1,rough=.4); sky=q.ramp(z,.6,4.6); lo,hi=(mix(col,"#5F9148",.62),tint(col,.45)) if k!=1 else(mix(col,"#8FBF78",.50),tint(col,.55)); c=q.mix(sky,rgb(lo),rgb(hi)); c=q.mix(q.ramp(n,.40,.66,.0,.62 if k!=1 else .28),c,rgb(mix(col,"#4F8A42",.55))); c=q.mix(q.ramp(n2,.52,.72,.0,.45),c,rgb(tint(col,.35)))
        for s_,o,am in((1.15,0,.50),(2.1,3.7,.30)):
            w=q.new("TexVoronoi"); w.inputs["Scale"].default_value=1.0; xyz=q.new("CombineXYZ"); [q.put(xyz.inputs[i],v_) for i,v_ in enumerate((q.m("MULTIPLY",x,s_),o,q.m("MULTIPLY",z,s_)))]; q.l.new(xyz.outputs[0],w.inputs["Vector"]); sp=q.new("SeparateColor"); q.l.new(w.outputs["Color"],sp.inputs[0]); rad=q.m("ADD",.14,q.m("MULTIPLY",sp.outputs[0],.20)); spot_=q.m("MULTIPLY",q.ramp(q.m("SUBTRACT",w.outputs["Distance"],rad),.05,-.04),q.ramp(sp.outputs[1],.45,1.0,.0,am)); c=q.mix(spot_,c,rgb(tint(col,.80)))
        q.set(Base_Color=(0,0,0,1),Specular_IOR_Level=0.0,Roughness=1.0,Emission_Color=c,Emission_Strength=1.0)
    elif kind=="dew": # water: a light rim all round, and the light it gathers low on the far side from the sun
        lw=q.new("LayerWeight"); lw.inputs["Blend"].default_value=.30; x,y,z=q.uv("Normal"); low=q.ramp(q.m("SUBTRACT",q.m("MULTIPLY",x,.55),q.m("MULTIPLY",z,.85)),.10,.95,.0,.62); c=q.mix(low,q.mix(q.ramp(z,.0,1.0,.0,.30),C,rgb(shade(col,.35))),rgb(tint(col,.72))); c=q.mix(q.ramp(lw.outputs["Facing"],.45,.95,.0,.65),c,rgb(tint(col,.60))); q.set(Base_Color=c,Roughness=.07,Coat_Weight=1.0,Coat_Roughness=.02,Specular_IOR_Level=.6,Emission_Color=c,Emission_Strength=.20)
    elif kind=="lamp": # a glowing fruit: lightest in the middle, honey at the rim
        lw=q.new("LayerWeight"); lw.inputs["Blend"].default_value=.42; c=q.mix(q.ramp(lw.outputs["Facing"],.12,.90),rgb(tint(col,.42)),rgb(mix(col,"#F08A1C",.55))); q.set(Base_Color=c,Roughness=.12,Coat_Weight=.9,Coat_Roughness=.04,Emission_Color=c,Emission_Strength=.42)
    elif kind=="wax": q.set(Roughness=.45,Coat_Weight=.15,Coat_Roughness=.3,Sheen_Weight=.25,Sheen_Tint=rgb(tint(col,.5)))
    elif kind=="ear": u,v,_=q.uv(); q.set(Base_Color=q.mix(q.ramp(v,.55,1.0),C,rgb(mix(col,"#9DBB55",.45))),Roughness=.5); q.through(rgb(mix(col,BLUSH,.4)),.30,.02)
    elif kind=="lip": q.set(Roughness=.42,Coat_Weight=.30,Coat_Roughness=.25,Emission_Color=C,Emission_Strength=.05)
    elif kind=="skinny": # the skin of a fruit or a mushroom: a shine, fine streaks from top to bottom
        u,v,_=q.uv(); n=q.noise(at=(q.m("MULTIPLY",u,26.0),q.m("MULTIPLY",v,1.6),0.0),scale=1.5,detail=3); c=q.mix(q.ramp(n,.42,.62,.0,.30),C,rgb(warm(col,.35))); q.set(Base_Color=q.mix(q.ramp(n,.60,.75,.0,.30),c,rgb(tint(col,.4))),Roughness=.36,Coat_Weight=.45,Coat_Roughness=.18)
    elif kind=="seed": q.set(Roughness=.16,Coat_Weight=.9,Coat_Roughness=.06,Specular_IOR_Level=.6)
    elif kind=="clay": n=q.noise(q.obj(),scale=9,detail=4); q.set(Base_Color=q.mix(q.ramp(n,.35,.7),rgb(warm(col,.16)),rgb(tint(col,.10))),Roughness=.78)
    elif kind=="paper": n=q.noise(q.obj(),scale=26,detail=3); q.set(Base_Color=q.mix(q.ramp(n,.35,.7),rgb(mix(col,"#B79B6C",.10)),C),Roughness=.92,Specular_IOR_Level=.1)
    elif kind=="honey": u,v,_=q.uv(); q.set(Base_Color=q.mix(q.ramp(v,.0,1.0,.0,.5),C,rgb(warm(col,.4))),Roughness=.10,Coat_Weight=1.0,Coat_Roughness=.03,Emission_Color=C,Emission_Strength=.22)
    elif kind=="gold": q.set(Metallic=.5,Roughness=.34,Emission_Color=C,Emission_Strength=.05)
    elif kind=="glow": q.set(Base_Color=C,Emission_Color=C,Emission_Strength=k or .8,Roughness=.7)
    elif kind=="flat": q.set(Base_Color=(0,0,0,1),Roughness=1.0,Specular_IOR_Level=0.0,Emission_Color=C,Emission_Strength=k or 1.0)
    elif kind=="blur": # a leaf or a spot of light far out of focus: its edge melts away
        u,v,_=q.uv(); x=q.m("MULTIPLY",q.m("SUBTRACT",u,.5),2.0); y=q.m("MULTIPLY",q.m("SUBTRACT",v,.5),2.0)
        if k==1: d=q.m("SQRT",q.m("ADD",q.m("MULTIPLY",x,x),q.m("MULTIPLY",y,y))); a=q.ramp(d,.98,.55)
        else: w=q.m("POWER",q.m("MAXIMUM",q.m("SUBTRACT",1.0,q.m("MULTIPLY",y,y)),0.0),1.10); a=q.m("MULTIPLY",q.ramp(q.m("SUBTRACT",q.m("MULTIPLY",w,.92),q.m("ABSOLUTE",x)),-.05,.40),q.ramp(q.m("ABSOLUTE",y),1.0,.70))
        mid=q.ramp(q.m("ABSOLUTE",x),.0,.40,.22,.0) if k!=1 else 0.0; q.set(Base_Color=(0,0,0,1),Specular_IOR_Level=0.0,Roughness=1.0,Emission_Color=q.mix(mid,C,rgb(tint(col,.35))),Emission_Strength=1.0,Alpha=q.m("MULTIPLY",a,.90 if k!=1 else .55)); m.surface_render_method="BLENDED"; m.use_transparent_shadow=False
    return m
def restyle(name,col,asked):
    """Whatever stage.py still builds itself comes from the garden too."""
    if name in("leaf","gg"): return gm("leaf",col)
    if name=="metal": return gm("gold",col)
    if name in("scr","lp","lamp","sky"): return gm("glow",col)
    if name in("w1","w2","kw"): return gm("wood",col)
    return gm("clay",col)
# ---------- numbers ----------
AR=lambda a:np.asarray(a,float)
def unit(a): return a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-9)
def spot(x=0,y=0,z=0,rx=0,ry=0,rz=0,s=1): return Matrix.Translation((x,y,z))@Matrix.Rotation(math.radians(rz),4,'Z')@Matrix.Rotation(math.radians(ry),4,'Y')@Matrix.Rotation(math.radians(rx),4,'X')@Matrix.Scale(s,4)
def put(M,P): M=AR(M); return P@M[:3,:3].T+M[:3,3]
def disc(r,n=28,rz=None,x=0,z=0,a0=0): rz=rz or r; return [(x+r*math.cos(a0+2*PI*i/n),z+rz*math.sin(a0+2*PI*i/n)) for i in range(n)]
def rect(w,h,x=0,z=0,c=.02,k=4):
    """Rectangle from half sizes with round corners."""
    c=min(c,w*.98,h*.98); return [(x+sx*(w-c)+c*math.cos(a0+PI/2*i/k),z+sz*(h-c)+c*math.sin(a0+PI/2*i/k)) for sx,sz,a0 in((-1,-1,PI),(1,-1,1.5*PI),(1,1,0),(-1,1,PI/2)) for i in range(k+1)]
def curve(P,n=5,close=True):
    """Points on a soft line through the given ones."""
    N=len(P); o=[]
    for i in range(N if close else N-1):
        a,b,c,d=(P[(i-1)%N],P[i],P[(i+1)%N],P[(i+2)%N]) if close else (P[max(0,i-1)],P[i],P[i+1],P[min(N-1,i+2)])
        for k in range(n): t=k/n; o.append(tuple(.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t**3) for j in range(len(b))))
    return o if close else o+[tuple(P[-1])]
def rnd(P,b):
    """Rounds the corners of an open line."""
    o=[P[0]]
    for a,p,c in zip(P,P[1:],P[2:]):
        for q in(a,c):
            d=math.dist(q,p); k=min(.45,b/d) if d else 0; o.append(tuple(p[i]+(q[i]-p[i])*k for i in range(len(p))))
        o.insert(-1,tuple(p[i]*.5+(o[-1][i]+o[-2][i])*.25 for i in range(len(p))))
    return o+[P[-1]]
def area2(P): return sum(P[i-1][0]*P[i][1]-P[i][0]*P[i-1][1] for i in range(len(P)))
def inset(P,w):
    n=len(P); o=[]
    for i in range(n):
        a,b,c=P[i-1],P[i],P[(i+1)%n]; e=(b[0]-a[0],b[1]-a[1]); f=(c[0]-b[0],c[1]-b[1]); j=math.hypot(*e) or 1; k=math.hypot(*f) or 1; n1=(-e[1]/j,e[0]/j); n2=(-f[1]/k,f[0]/k); q=max(.4,1+n1[0]*n2[0]+n1[1]*n2[1]); o.append((b[0]+(n1[0]+n2[0])/q*w,b[1]+(n1[1]+n2[1])/q*w))
    return o
# ---------- leaves ----------
PROF={ # half width along the length, 0 where it grows and 1 at the tip
 "leaf":lambda v:np.sin(PI*np.clip(v,0,1)**.74)**.88,"lance":lambda v:np.sin(PI*np.clip(v,0,1)**.62)**1.05,"petal":lambda v:(1-(1-v)**2.2)**.85*np.maximum(0,1-v**6.5)**.55,"heart":lambda v:np.where(v<.16,(v/.16)**.45*.93,np.sin(PI*(.5+.5*np.clip((v-.16)/.84,0,1)**1.05))**.80*.07+.93*np.maximum(0,1-np.clip((v-.16)/.84,0,1)**1.75)**.95),
 "blade":lambda v:np.minimum(1,.45+v*3)*np.maximum(0,1-v**1.9)**.85,"scale":lambda v:np.minimum(1,.55+v*2.4)*np.maximum(0,1-v**4.2)**.5,"finger":lambda v:(.42+.58*np.sin(PI*np.clip(v,0,1)**.80))*np.maximum(0,1-v**5)**.5,"oak":lambda v:np.sin(PI*np.clip(v,0,1)**.80)**.75*(1+.26*np.sin(v*PI*7.0+.6))}
def rows(R): return 1-(1-np.linspace(0,1,R))**1.35
def field(p,g,n,L,W,lift=0,bend=0,cup=0,twist=0,knee=1,side=0,wave=0,ph=0,shape="leaf",R=7,C=5,fern=False):
    """Many leaves at once. p: where they grow, g: the way they grow, n: away from the body. lift turns them outwards, bend rolls them along their length, side bends them sideways, cup folds them across. Gives (leaf, row, column, xyz)."""
    p,g,n=[np.atleast_2d(AR(a)) for a in(p,g,n)]; N=len(p); e=lambda a:np.broadcast_to(AR(a),(N,))[:,None]; L,W,lift,bend,cup,twist,knee,side,wave,ph=[e(a) for a in(L,W,lift,bend,cup,twist,knee,side,wave,ph)]
    g=unit(np.broadcast_to(g,(N,3))); n=np.broadcast_to(n,(N,3)); n=unit(n-g*(n*g).sum(-1,keepdims=True)); s=np.cross(g,n); v=rows(R); f=np.minimum(1,v/knee); f=np.where(knee<1,f*f*(3-2*f),v[None,:]); th=lift+bend*f; sv=side*v; x3=lambda a:a[...,None]
    gv=x3(np.cos(sv))*g[:,None]+x3(np.sin(sv))*s[:,None]; w=-x3(np.sin(sv))*g[:,None]+x3(np.cos(sv))*s[:,None]; d=x3(np.cos(th))*gv+x3(np.sin(th))*n[:,None]; nn=-x3(np.sin(th))*gv+x3(np.cos(th))*n[:,None]
    dv=np.diff(v); c=np.concatenate([np.zeros((N,1,3)),np.cumsum((d[:,1:]+d[:,:-1])/2*dv[None,:,None],1)],1)*x3(L)+p[:,None]; tw=twist*v; w,nn=x3(np.cos(tw))*w+x3(np.sin(tw))*nn,-x3(np.sin(tw))*w+x3(np.cos(tw))*nn
    pr=np.stack([PROF[a](v) for a in shape]) if isinstance(shape,(list,tuple)) else PROF[shape](v)[None,:]; hw=W/2*pr
    if fern: return c,d,w,nn,hw
    x=np.linspace(-1,1,C); ax=np.abs(x); return c[:,:,None]+w[:,:,None]*(x[None,None,:]*hw[...,None])[...,None]+nn[:,:,None]*(((cup[...,None]*ax**1.7+(wave*np.sin(v*11+ph))[...,None]*ax**2)*hw[...,None]))[...,None]
def quads(R,C,closed=False):
    i=np.arange(R*C).reshape(R,C)
    if closed: j=np.roll(i,-1,1); return np.stack([i[:-1],j[:-1],j[1:],i[1:]],-1).reshape(-1,4)
    return np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],-1).reshape(-1,4)
def mesh(name,V_,F,K,mats,U,T,parent,col=None):
    me=bpy.data.meshes.new(name); n,f=len(V_),len(F); me.vertices.add(n); me.vertices.foreach_set("co",V_.astype("f").ravel()); me.loops.add(4*f); me.loops.foreach_set("vertex_index",F.astype("i").ravel()); me.polygons.add(f); me.polygons.foreach_set("loop_start",np.arange(0,4*f,4,dtype="i"))
    for m in mats: me.materials.append(m)
    me.polygons.foreach_set("material_index",K.astype("i")); me.uv_layers.new(name="u").data.foreach_set("uv",U[F.ravel()].astype("f").ravel()); me.attributes.new("tone","FLOAT","POINT").data.foreach_set("value",T.astype("f"))
    if col is not None: me.color_attributes.new("Col","FLOAT_COLOR","POINT").data.foreach_set("color",col.astype("f").ravel())
    me.update(calc_edges=True); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); o.parent=parent; return o
class Sprig:
    """Many grown parts that become one object."""
    def __init__(s): s.v=[]; s.f=[]; s.k=[]; s.u=[]; s.t=[]; s.m=[]; s.n=0
    def slot(s,m):
        for i,q in enumerate(s.m):
            if q==m: return i
        s.m.append(m); return len(s.m)-1
    def raw(s,P,F,m,uv,tone=1.0,M=None): P=P if M is None else put(M,P); n=len(P); s.v.append(P); s.f.append(F+s.n); s.k.append(np.full(len(F),s.slot(m))); s.u.append(uv); s.t.append(np.broadcast_to(AR(tone),(n,))); s.n+=n
    def grid(s,P,m,closed=False,M=None,uv=None,tone=1.0):
        R,C=P.shape[:2]
        if uv is None: a,b=np.meshgrid(np.linspace(0,1,C),np.linspace(0,1,R)); uv=np.stack([a,b],-1)
        s.raw(P.reshape(-1,3),quads(R,C,closed),m,uv.reshape(-1,2),tone,M)
    def ball(s,c,r,m,M=None,e=(1,1),n=(18,11),tone=1.0):
        r=(r,)*3 if np.isscalar(r) else r; f=np.linspace(-PI/2,PI/2,n[1])[:,None]; t=np.linspace(0,2*PI,n[0],endpoint=False)[None,:]+PI/2; p_=lambda v,q:np.sign(v)*np.abs(v)**q; cf=p_(np.cos(f),e[0]); s.grid(np.stack([r[0]*cf*p_(np.cos(t),e[1])+c[0],r[1]*cf*p_(np.sin(t),e[1])+c[1],np.broadcast_to(r[2]*p_(np.sin(f),e[0]),(n[1],n[0]))+c[2]],-1),m,True,M,None,tone)
    def lathe(s,prof,m,M=None,n=22,sq=1,soft=0,tone=1.0,wob=None):
        """Turned from (radius, height) pairs; soft: one line through all points, a number rounds the corners."""
        P=AR(curve(prof,5,False) if soft is True else rnd(prof,soft) if soft else prof); t=np.linspace(0,2*PI,n,endpoint=False)+PI/2; r=np.maximum(P[:,:1],1e-4)*np.broadcast_to(1.0 if wob is None else 1+wob(t),(n,))[None,:]; s.grid(np.stack([r*np.cos(t),r*np.sin(t)*sq,np.broadcast_to(P[:,1:],r.shape)],-1),m,True,M,None,tone)
    def pipe(s,path,rad,m,M=None,n=8,tone=1.0,cap=True):
        """A stem: a tube with round ends through the points."""
        P=AR(path); N=len(P); r=np.broadcast_to(AR(rad),(N,)).copy(); d=unit(np.gradient(P,axis=0))
        if cap: a,b=P[0]-d[0]*r[0],P[-1]+d[-1]*r[-1]; P=np.vstack([a,P[0]-d[0]*r[0]*.6,P,P[-1]+d[-1]*r[-1]*.6,b]); r=np.concatenate([[1e-4,r[0]*.78],r,[r[-1]*.78,1e-4]]); d=np.vstack([d[0],d[0],d,d[-1],d[-1]]); N+=4
        up=AR((0,1,0)) if abs(d[0][1])<.9 else AR((0,0,1)); A=[]; q=unit(np.cross(d[0],up))
        for i in range(N): q=q-d[i]*q.dot(d[i]); l=math.sqrt(q.dot(q)); q=q/l if l>1e-6 else unit(np.cross(d[i],up)); A.append(q)
        A=AR(A); B=np.cross(d,A); t=np.linspace(0,2*PI,n,endpoint=False); s.grid(P[:,None]+(A[:,None]*np.cos(t)[None,:,None]+B[:,None]*np.sin(t)[None,:,None])*r[:,None,None],m,True,M,None,tone)
    def slab(s,O,th,m,M=None,b=.014,push=0,edge=None,ctr=None,back=True,tone=1.0):
        """A flat piece with soft edges, its face towards the viewer; the outline must be seen whole from its middle."""
        O=O[::-1] if area2(O)<0 else O; b=min(b,th*.95); I=inset(O,b*.55); J=inset(O,b); K_=inset(O,b*1.8); c=ctr or (sum(x for x,z in O)/len(O),sum(z for x,z in O)/len(O)); Y=lambda P,y:[(x,-push-y,z) for x,z in P]; g=lambda L,m_: s.grid(AR(L),m_,True,M,np.stack([AR(L)[...,0]*1.0+.5,AR(L)[...,2]*1.0+.5],-1),tone)
        g([Y(O,0),Y(O,th-b),Y(I,th-b*.30),Y(J,th)],edge or m); g([Y(J,th),Y(K_,th),Y([(c[0]+(x-c[0])*.5,c[1]+(z-c[1])*.5) for x,z in K_],th),Y([(c[0]+(x-c[0])*1e-3,c[1]+(z-c[1])*1e-3) for x,z in K_],th)],m)
        if back: g([Y([(c[0]+(x-c[0])*1e-3,c[1]+(z-c[1])*1e-3) for x,z in O],0),Y(O,0)],edge or m)
    def frame(s,O,I,th,m,M=None,b=.010,push=0,tone=1.0):
        O=O[::-1] if area2(O)<0 else O; I=I[::-1] if area2(I)<0 else I; Y=lambda P,y:[(x,-push-y,z) for x,z in P]; s.grid(AR([Y(I,0),Y(I,th-b),Y(inset(I,-b),th),Y(inset(O,b),th),Y(O,th-b),Y(O,0)]),m,True,M,None,tone)
    def line(s,P,w,m,M=None,push=.004,n=6): s.pipe([(x,-push,z) for x,z in P],w/2,m,M,n)
    def leaves(s,P,m,tone=1.0,M=None):
        """Leaves from field(); m is one material or one for each leaf."""
        N,R,C=P.shape[:3]; q=quads(R,C); a,b=np.meshgrid(np.linspace(0,1,C),rows(R)); uv=np.tile(np.stack([a,b],-1).reshape(-1,2),(N,1)); F=(q[None]+(np.arange(N)*R*C)[:,None,None]).reshape(-1,4); P_=P.reshape(-1,3); P_=P_ if M is None else put(M,P_); ks=[s.slot(x) for x in m] if isinstance(m,(list,tuple)) else [s.slot(m)]*N
        s.v.append(P_); s.f.append(F+s.n); s.k.append(np.repeat(ks,len(q))); s.u.append(uv); s.t.append(np.repeat(np.broadcast_to(AR(tone),(N,)),R*C)); s.n+=len(P_)
    def ribbon(s,P,N,hw,m,M=None,C=5,crown=0,cup=0,tone=1.0):
        """A long leaf along a line; N points away from what it lies on."""
        P=AR(P); n=len(P); N=np.broadcast_to(AR(N),(n,3)); d=unit(np.gradient(P,axis=0)); sd=unit(np.cross(d,N)); nn=unit(np.cross(sd,d)); x=np.linspace(-1,1,C); hw=np.broadcast_to(AR(hw),(n,))[:,None,None]; s.grid(P[:,None]+sd[:,None]*x[None,:,None]*hw+nn[:,None]*((crown*(1-x*x)+cup*np.abs(x)**1.7)[None,:,None])*hw,m,False,M,None,tone)
    def leaf(s,L,W,m,M=None,lift=0,bend=0,cup=.25,shape="leaf",tone=1.0,R=7,C=5,**k): s.leaves(field([(0,0,0)],[(0,0,1)],[(0,-1,0)],L,W,lift,bend,cup,shape=shape,R=R,C=C,**k),m,tone,M)
    def done(s,name,parent=None,col=None):
        if not s.v: return None
        return mesh(name,np.concatenate(s.v),np.concatenate(s.f),np.concatenate(s.k),s.m,np.concatenate(s.u),np.concatenate(s.t),parent,col)
def ride(r,dl,db):
    """How far a point on the clothes moves outwards when their leaves open; r is its way from the shoulders."""
    r=np.broadcast_to(r,np.broadcast(r,dl).shape); return r*.45*dl+r*r/1.56*.65*db
class Foliage:
    """Leaves that stay on the body and move with it: hair, petals, clothes. The points are worked out again for every picture."""
    KEYS="p g n L W lift bend cup twist knee side wave ph rl rb late tone k ride".split()
    def __init__(s,R=7,C=5,fern=False): s.q=[]; s.sh=[]; s.mats=[]; s.R=R; s.C=C; s.fern=fern
    def m(s,x):
        """A material or a list of them, one for each leaf, becomes numbers."""
        if isinstance(x,(list,tuple)): return [s.m(y) for y in x]
        for i,q in enumerate(s.mats):
            if q==x: return i
        s.mats.append(x); return len(s.mats)-1
    def add(s,p,g,n,L,W,lift=0,bend=0,cup=.2,twist=0,knee=1,side=0,wave=0,ph=0,rl=1,rb=1,late=0,tone=1,k=0,ride=0,shape="leaf"):
        p=np.atleast_2d(AR(p)); N=len(p); s.sh+=list(shape) if isinstance(shape,(list,tuple)) else [shape]*N; s.q.append([np.broadcast_to(AR(a),(N,3)) for a in(p,g,n)]+[np.broadcast_to(AR(a),(N,)) for a in(L,W,lift,bend,cup,twist,knee,side,wave,ph,rl,rb,late,tone,k,ride)])
    def grow(s,name,parent):
        s.o=None
        if not s.q: return s
        s.a={k:np.concatenate([q[i] for q in s.q]) for i,k in enumerate(s.KEYS)}; P=s.points(0,0,0,1); N=len(s.sh); R,C=s.R,s.C
        if s.fern:
            M=R-2; q=np.arange(M*2*4).reshape(-1,4); st=quads(R,2)+M*8; F0=np.concatenate([q,st]); n=M*8+R*2; uv=np.concatenate([np.tile([(.5,0),(0,.42),(.5,1),(1,.42)],(M*2,1)),np.stack([np.tile([.42,.58],R),np.repeat(rows(R),2)],-1)])
        else: F0=quads(R,C); n=R*C; a,b=np.meshgrid(np.linspace(0,1,C),rows(R)); uv=np.stack([a,b],-1).reshape(-1,2)
        F=(F0[None]+(np.arange(N)*n)[:,None,None]).reshape(-1,4); s.o=mesh(name,P,F,np.repeat(s.a["k"],len(F0)),s.mats,np.tile(uv,(N,1)),np.repeat(s.a["tone"],n),parent); return s
    def points(s,dl,db,fl,sc):
        a=s.a; p=a["p"]
        if a["ride"].any(): p=p+unit(p*AR((1,1,0)))*ride(a["ride"],dl,db)[:,None] # what lies on other leaves is lifted when they open
        k=dict(lift=a["lift"]+a["rl"]*dl+fl,bend=a["bend"]+a["rb"]*db+fl*.6,cup=a["cup"],twist=a["twist"],knee=a["knee"],side=a["side"],wave=a["wave"],ph=a["ph"],shape=s.sh,R=s.R,C=s.C)
        if not s.fern: return field(p,a["g"],a["n"],a["L"]*sc,a["W"]*sc,**k).reshape(-1,3)
        c,d,w,nn,hw=field(p,a["g"],a["n"],a["L"]*sc,a["W"]*sc,fern=True,**k); N,R=c.shape[:2]; j=slice(1,R-1); c1,d1,w1,n1,h1=c[:,j],d[:,j],w[:,j],nn[:,j],hw[:,j][...,None]; st=(a["L"][:,None]/(R-1)*.62)[...,None]; o=[]
        for q in(-1,1): di=unit(w1*q*.80+d1*.60-n1*.10); wi=unit(np.cross(di,n1)); o.append(np.stack([c1,c1+di*h1*.46+wi*st,c1+di*h1*1.05-n1*h1*.12,c1+di*h1*.46-wi*st],2))
        L=np.stack(o,2).reshape(N,-1,3); r=w*(.010*(1-rows(R)*.8))[None,:,None]; return np.concatenate([L,np.stack([c-r+nn*.004,c+r+nn*.004],2).reshape(N,-1,3)],1).reshape(-1,3)
    def pose(s,a,b,dt,t,seed,flut=1,sc=1,warp=None):
        """a, b: how far the leaves open and roll before and after the change (open, roll). warp bends them with the body."""
        if s.o is None: return
        A=s.a; q=spring(dt-A["late"]*.22,8.5,4.6); fl=flut*(.030*np.sin(t*1.7+A["ph"]*1.0+seed)+.018*np.sin(t*2.9+A["ph"]*1.7+seed*2)); P=s.points(a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q,fl,sc); s.o.data.vertices.foreach_set("co",(warp(P) if warp else P).astype("f").ravel()); s.o.data.update()
def spring(dt,w=10,d=5.5):
    dt=np.maximum(0,dt); r=1-np.exp(-d*dt)*(np.cos(w*dt)+d/w*np.sin(w*dt)); return r if np.ndim(r) else float(r)
hill=lambda u:math.sin(PI*u)**2 if 0<u<1 else 0
def empty(name,parent,at): e=bpy.data.objects.new(name,None); bpy.context.collection.objects.link(e); e.parent=parent; e.location=at; return e
# ---------- the forms of heads and bodies, as numbers ----------
A=np.linspace; WHITE="#FBF8EC"
def rr(n,seed,a=0,b=1): return a+(b-a)*np.random.RandomState(seed).rand(n)
class Skull:
    """The form of a head. kind 0 a bud, 1 a fruit, 2 a seed with a pointed chin. phi in degrees: 0 is the face, 90 its side on the right of the picture; v from -1 (chin) to 1 (crown)."""
    def __init__(s,X,Y,Z,zc,kd,sq=0,fruit=0,ribs=0): s.X,s.Y,s.Z,s.zc,s.kd,s.sq,s.fruit,s.ribs=X,Y,Z,zc,kd,sq,fruit,ribs; s.e=1/(1+.75*sq)
    def r(s,v):
        v=AR(v); a=np.clip(np.abs(v),0,.9999); k=1.1*s.sq
        if s.kd==0: return np.where(v>0,(1-a**(2.35+k))**.46,(1-a**(2.05+k))**.50)*(1-.06*v)
        if s.kd==1: r=np.where(v>0,(1-a**(2.5+k))**.44,(1-a**(2.7+k))**.42); return r*(1-.26*np.clip(v+.1,0,1)**1.2 if s.fruit==1 else 1-.05*v)
        return np.where(v>0,(1-a**(2.6+k))**.42,(1-a**(1.55+k))**.80)
    def raw(s,f,v):
        f,v=np.broadcast_arrays(AR(f),AR(v)); r=s.r(v); pw=lambda t:np.sign(t)*np.abs(t)**s.e; g=1-s.ribs*(1-np.abs(np.sin(5*f))**.55)*np.clip((np.abs(np.arctan2(np.sin(f),np.cos(f)))-.80)/.5,0,1) if s.ribs else 1.0
        return np.stack([s.X*r*pw(np.sin(f))*g,-s.Y*r*pw(np.cos(f))*g,s.Z*v+s.zc],-1)
    def P(s,phi,v,p=0):
        """Point, outwards, down and sideways on the skin."""
        f,v=np.broadcast_arrays(np.radians(AR(phi)),np.clip(AR(v),-.985,.985)); h=.012; a=unit(s.raw(f+h,v)-s.raw(f-h,v)); b=unit(s.raw(f,v+h)-s.raw(f,v-h)); n=unit(np.cross(a,b)); return s.raw(f,v)+n*AR(p)[...,None],n,-b,a
    def F(s,x,z,p=0):
        """The skin at x, z seen from the front, z from the middle of the head; and the way it looks."""
        x,z=np.broadcast_arrays(AR(x),AR(z)); f=lambda x,z:(lambda r:-s.Y*r*(1-np.clip(np.abs(x)/(s.X*r),0,.992)**(2/s.e))**(s.e/2))(s.r(np.clip(z/s.Z,-.975,.975))); h=.01; y=f(x,z); n=unit(np.stack([(f(x+h,z)-f(x-h,z))/(2*h),-np.ones_like(y),(f(x,z+h)-f(x,z-h))/(2*h)],-1)); return np.stack([x,y,z+s.zc],-1)+n*AR(p)[...,None],n
class Trunk:
    """The form of a body: a radius for each height."""
    def __init__(s,prof,flat=.86): P=AR(curve(prof,6,False)); s.R=P[:,0]; s.z=np.maximum.accumulate(P[:,1]+np.arange(len(P))*1e-6); s.flat=flat; s.prof=[tuple(x) for x in P]
    def r(s,z): return np.interp(z,s.z,s.R)
    def P(s,phi,z,p=0):
        f,z=np.broadcast_arrays(np.radians(AR(phi)),AR(z)); r=s.r(z); d=(s.r(z+.02)-s.r(z-.02))/.04; sn,cs=np.sin(f),np.cos(f); n=unit(np.stack([sn,-cs/s.flat,-d],-1)); return np.stack([r*sn,-r*cs*s.flat,z],-1)+n*AR(p)[...,None],n,unit(np.stack([-d*sn,d*cs*s.flat,-np.ones_like(r)],-1)),unit(np.stack([cs,sn*s.flat,0*r],-1))
class Bend:
    """Bends a whole body like a stem in the wind: the ground stays, every height has its own angle."""
    def __init__(s,top): s.top=top; s.set((0,)*4,(0,)*4,0)
    def set(s,ax,ay,st):
        u=A(0,1,15); f=lambda a:np.interp(u,(0,.33,.66,1),a); s.u=u; s.ax,s.ay=f(ax),f(ay); d=s.top/14*(1+st); g=lambda a:np.concatenate([[0],np.cumsum((a[1:]+a[:-1])/2)])*d; s.cx,s.cy,s.cz=g(np.sin(s.ay)),g(-np.sin(s.ax)),g(np.cos(s.ax)*np.cos(s.ay))
    def __call__(s,P):
        P=AR(P); u=P[...,2]/s.top; I=lambda a:np.interp(u,s.u,a); ax,ay=I(s.ax),I(s.ay); x,y=P[...,0],P[...,1]; e=(u-np.clip(u,0,1))*s.top
        return np.stack([I(s.cx)+x*np.cos(ay)+e*np.sin(ay),I(s.cy)+y*np.cos(ax)-e*np.sin(ax),I(s.cz)-x*np.sin(ay)+y*np.sin(ax)+e],-1)
    def frame(s,z): u=z/s.top; return s(AR((0,0,z))),float(np.interp(u,s.u,s.ax)),float(np.interp(u,s.u,s.ay))
def sow(f,form,phi,v,L,W,m,dir=0,lift=.1,bend=-.4,push=.01,**o):
    """Leaves on a form. dir: the way they grow over the skin, 0 down, 90 towards larger phi, 180 up."""
    phi,v=np.broadcast_arrays(AR(phi),AR(v)); p,n,d,a=form.P(phi,v,push); q=np.radians(AR(dir))[...,None]; f.add(p,d*np.cos(q)+a*np.sin(q),n,L,W,lift,bend,k=f.m(m),**o)
def alt(m,n): return [m[i%len(m)] for i in range(n)]
def tendril(s,at_,r,m,M=None,turns=1.6,w=.010,q=1,a0=0,up=(0,0,1),side=(1,0,0)):
    """A stem end that curls into a spiral."""
    n=22; at_,up,side=AR(at_),AR(up),AR(side)*q; P=[at_+side*(r-r*(1-.80*i/n)*math.cos(a0+2*PI*turns*i/n))+up*(r*(1-.80*i/n)*math.sin(a0+2*PI*turns*i/n)) for i in range(n+1)]; s.pipe(P,[w*(1-.55*i/n) for i in range(n+1)],m,M,6)
def flower(f,T,p,n,R,m,heart,count=6,W=.72,lift=.42,bend=-.25,late=.6,up=(0,0,1),**o):
    """A blossom: petals round a seed heart."""
    n=unit(AR(n)); a=unit(np.cross(AR(up),n)); b=np.cross(n,a); t=A(0,2*PI,count,endpoint=False); g=np.cos(t)[:,None]*a+np.sin(t)[:,None]*b; f.add(AR(p)+g*R*.10,g,n,R,R*W,lift,bend,k=f.m(m),shape="petal",late=late,**o); T.ball(tuple(AR(p)+n*R*.12),(R*.24,)*3,heart,n=(10,7))
class Plant(Ch):
    """One person of the garden. Soft parts are bent in numbers for every picture; the head hangs on an empty at the top of the stem."""
    def __init__(s,name,at=(0,0,0),turn=0,scale=1): super().__init__(name,at,turn,scale); s.soft=[]; s.hairs=[]; s.leafy=[]; s.swing=[]; s.rays=None; s.size=scale; s.fly=None
    def bendable(s,sprig,name,top):
        """top: the height of the shoulders for things that lie on the clothes, 0 for the body itself."""
        if not sprig.v: return
        P=np.concatenate(sprig.v); s.soft.append((sprig.done(name,s.root),P,np.clip(top-P[:,2],0,2) if top else None,unit(P*AR((1,1,0)))))
# ---------- feelings ----------
# brows: height of the inner end, of the outer end, arch | upper lid, its slant (+ is the inner side up), lower lid | size of the seed, look x, look z
MOOD={"calm":(.205,.190,.040,.13,0,.05,1.0,0,.004),"happy":(.240,.205,.055,.02,0,.25,1.06,0,.012),"proud":(.205,.225,.040,.30,-5,.18,1,0,-.012),"worried":(.275,.150,.010,.08,16,.06,.84,.012,.022),"sad":(.255,.120,.006,.32,18,0,.98,0,-.040),"angry":(.105,.250,-.004,.25,-25,.14,.78,0,0),"shocked":(.330,.300,.050,-.10,0,-.05,.62,0,.004),"tired":(.175,.140,.012,.58,7,.14,.92,0,-.030)}
# the corners, half width, opening, how round the opening is, teeth, crookedness
MOUTH={"calm":(.034,.112,0,0,0,0),"happy":(.070,.160,.64,0,1,0),"proud":(.054,.128,0,0,0,.030),"worried":(-.018,.112,0,0,0,.012),"sad":(-.085,.125,0,0,0,0),"angry":(-.045,.130,.34,0,2,0),"shocked":(-.004,.082,.95,1,0,0),"tired":(-.032,.082,.22,.6,0,.010)}
# each hand, from its shoulder: outwards, y, up, turn of the hand (0 fingers up, 90 outwards, 180 down), how far the elbow goes out, fist | body: growth, lean, to the side, shoulders | head: nod, tilt, turn
POSE={"calm":((.32,-.20,-.62,166,.13,.10),(.32,-.20,-.62,166,.13,.10),(0,0,0,0),(1,2,0)),"happy":((.62,-.26,.46,24,.14,0),(.66,-.26,.62,18,.14,0),(.05,-4,2,.03),(-6,-7,0)),"proud":((.20,-.30,-.50,232,.48,.2),(.20,-.30,-.50,232,.48,.2),(.06,-7,0,.02),(-9,4,0)),
 "worried":((-.10,-.62,-.36,-58,.34,.35),(-.02,-.70,-.17,-36,.36,.35),(-.05,6,-3,.05),(6,-7,-6)),"sad":((.16,-.12,-.76,182,.03,.1),(.16,-.12,-.76,182,.03,.1),(-.11,13,2,-.07),(17,-6,0)),"angry":((.30,-.52,-.30,-14,.50,1),(.32,-.54,.06,-10,.48,1),(0,10,0,.06),(3,-4,0)),
 "shocked":((.38,-.36,.55,-8,.34,0),(.38,-.36,.55,-8,.34,0),(.13,-8,0,.05),(-6,0,0)),"tired":((.20,-.24,-.82,186,.03,.2),(.18,-.14,-.84,182,.03,.2),(-.09,9,6,-.07),(12,13,0))}
# leaves: how far they open, how far they roll outwards
OPEN={"calm":(0,0),"happy":(.24,.20),"proud":(.12,.26),"worried":(-.10,-.42),"sad":(-.12,-.24),"angry":(.46,-.10),"shocked":(.66,.10),"tired":(-.10,-.30)}
# ---------- the face ----------
def eyeframes(K,D):
    o=[]
    for q in(-1,1):
        p,n=K.F(q*D["ex"],D["ez"],-.018); n=unit(n*.40+AR((0,-1,0))*.60); u=unit(np.cross(AR((0,0,1)),n)*1.0); u=u if u[0]>0 else -u; w=unit(np.cross(u,-n)); w=w if w[2]>0 else -w; M=np.eye(4); M[:3,0]=u; M[:3,1]=-n; M[:3,2]=w; M[:3,3]=p; o.append(M)
    return o
def visage(s,c,E,Q,say,blink,see):
    """Eyes like a peeled lychee with its dark seed, leaves as lids and brows, petals as lips: all of this very moment."""
    bi,bo,ba,lu,sl,ll,ps,px,pz=E; K=c.skull; D=c.face; R,er,ex,ez,mz,mw=[D[k] for k in("eye","er","ex","ez","mz","mw")]; fem=c.look.get("woman"); k=R/.135; rx,rz,ry=R*.97,R*er,R*.52; ink=gm("seed",c.ink); lm=gm("leaf",c.lidc,3.0); bm=gm("leaf",c.browc)
    U=A(-1,1,13); env=np.sqrt(1-U*U)**.85; a_,b_=rx*1.12,rz*1.11; g=A(0,1,6)
    for q,M in zip((-1,1),c.eyes):
        s.ball((0,0,0),(rx,ry,rz),gm("eye",CREAM),M,n=(20,12)); yy=lambda x,z:-ry*math.sqrt(max(.04,1-(x/rx)**2-(z/rz)**2))
        r=.61*R*ps; dx=max(-.05,min(.05,px+see[0]))*k-q*.008*k; dz=max(-.055,min(.055,pz+see[1]))*k; y=yy(dx,dz)+.010*k; s.ball((dx,y,dz),(r,r*.36,r*1.07),gm("seed",c.eyec),M,n=(18,10)); s.ball((dx,y-.008*k,dz-.02*k),(r*.80,r*.345,r*.80),ink,M,n=(14,8))
        for ux,uz,ur in((.36,.42,.27),(-.34,-.36,.13)): s.ball((dx+ux*r,y-r*.31,dz+uz*r),(ur*r,.012*k,ur*r),gm("flat",WHITE,1.05),M,n=(9,5))
        def lid(cov,slant,up):
            top=b_*env; line=b_*env*(1-2*cov)+math.tan(RAD(slant))*U*a_*env**.35*(1-min(1,max(0,cov))**3); line=np.clip(line,-top,top); Z=(top+(line-top)*g[:,None])*up; X=np.broadcast_to(U*a_+q*.13*R*np.maximum(0,q*U)**5,Z.shape); Y=-ry*1.12*np.sqrt(np.clip(1-(X/(a_*1.05))**2-(Z/(b_*1.04))**2,0,1))-.010*k; s.grid(np.stack([X,Y,Z],-1),lm if up>0 else gm("wax",c.lowc),False,M,np.stack([np.broadcast_to(g[:,None],Z.shape),np.broadcast_to((U*q+1)/2,Z.shape)],-1)); return np.stack([X[-1],Y[-1]-.006*k,Z[-1]],-1)
        cov=max(0,lu)+(1.0-max(0,lu))*blink; J=lid(max(.03,cov),-sl*q,1); s.pipe(J,[(.013 if fem else .0075)*k*(.35+.65*e) for e in env**.5],ink,M,6)
        if ll>.03 and blink<.85: lid(ll*1.05,0,-1)
        if fem: j=[int(round((q*u+1)*6)) for u in(.50,.74,.97)]; gg=unit(AR([(q*.55,-.30,.85),(q*.85,-.26,.62),(q*1.0,-.2,.30)])); s.leaves(field(J[j],gg,[(0,-1,0)],[.070*k,.082*k,.072*k],.026*k,0,.35,0,shape="blade",R=4,C=3),ink,1.0,M)
        t=A(0,1,9); P0,P1,P2=[AR(v) for v in((q*(ex-.115*k),bi),(q*(ex+.010*k),(bi+bo)/2+ba),(q*(ex+.150*k),bo))]; C_=2*P1-.5*(P0+P2); B=((1-t)**2)[:,None]*P0+(2*t*(1-t))[:,None]*C_+(t*t)[:,None]*P2; pp,nn=K.F(B[:,0],ez+B[:,1]*k*D.get("bz",1)+D.get("brow",0)-.014*blink,.030); s.ribbon(pp,nn,(.029 if fem else .045)*k*(np.sin(PI*np.clip(t*.93+.035,0,1)**.62)**.9+.03),bm,crown=.45)
    # the mouth: petals round a dark hollow
    cu,w,op,ro,te,cr=Q; full=min(1,max(0,op)); X=A(-1,1,15); aX=np.abs(X); en=np.maximum(0,1-aX**(2.0+1.2*(1-ro)))**(.55 if ro>.5 else .75); ww=w*mw*(1-.10*say*(1-ro))*(1-.14*full*(cu<0)*(ro<.5)); H=D["mh"]*(1.22 if ro>.5 else 1)*full; sl_=cu*aX**1.6+cr*X-.4*cu+.013*c.wavy*np.sin(X*8.5)*(1-aX**4)
    if cu<0 and te!=2 and ro<.3: Up,Lo=sl_+H*.62*en,sl_-H*.38*en
    elif te==2: Up,Lo=sl_+H*.55*en**.4,sl_-H*.75*en**.35
    elif ro>.5: Up,Lo=sl_+H*.50*en,sl_-H*.55*en
    else: Up,Lo=sl_-.004*en,sl_-.004*en-H*en
    Fm=lambda x,z,p:K.F(x*ww,mz+z,p); rowz=lambda a,b,n:a+(b-a)*A(0,1,n)[:,None]; dk=gm("mouth","#4F1020"); wh=gm("eye","#FFF9EA")
    s.grid(Fm(np.broadcast_to(X,(5,15)),rowz(Up+.006,Lo-.006,5),.006)[0],dk)
    if te==1 and full>.2: j=aX<.90; h=.052*k*min(1,(full-.2)/.3); s.grid(Fm(np.broadcast_to(X[j],(4,j.sum())),rowz(Up[j]+.006,np.maximum(Lo[j]+.010,Up[j]-h),4),(.012+.010*np.sin(PI*A(0,1,4)))[:,None])[0],wh)
    if te==2 and full>.1:
        for u in A(-.80,.80,7): U_,L_=np.interp(u,X,Up),np.interp(u,X,Lo); h=max(.010,(U_-L_)*.5-.006-.045*say); [s.ball(tuple(Fm(u,zz,.012)[0]),(.118*ww,.012,h*.52),wh,n=(9,6)) for zz in(U_-h*.50,L_+h*.50)]
    if full>.30 and te!=2: j=aX<.70; h=.062*k*min(1,(full-.3)/.3)*np.sqrt(np.maximum(0,1-(X[j]/.70)**2)); s.grid(Fm(np.broadcast_to(X[j]*.92,(5,j.sum())),rowz(Lo[j]+.004+h,Lo[j]-.004,5),(.010+.016*np.sin(PI*A(0,1,5)*.8))[:,None])[0],gm("petal","#F0788C"))
    lk=D.get("lip",1)*(1.12 if fem else 1); hu=(.004+.0240*en*(1-.38*np.exp(-(X/.15)**2)))*lk*k; hl=(.004+.0290*en)*lk*k; p1,n1=Fm(X,Up+hu*.80,.014); p2,n2=Fm(X,Lo-hl*.80,.016); s.ribbon(p1,n1,hu,gm("lip",c.lipc),crown=1.0); s.ribbon(p2,n2,hl,gm("lip",shade(c.lipc,.05)),crown=1.05)
# ---------- hair, hats and beards ----------
def hairtone(c):
    r,g,b=[int(c[i:i+2],16) for i in(1,3,5)]; return mix(c,"#6B2D3E" if r-b>14 else "#1F5A38",.62) if lum(c)<.30 else mix(c,"#F6F3E6",.35) if lum(c)>.6 else c
def cover(T,K,m,front=.60,side=.12,back=-.42,push=.012,n=40,rows_=7,top=.985):
    """A close layer from the crown down to the hairline."""
    n,push=(80,push+.02) if K.ribs else (n,push); f=A(-180,180,n,endpoint=False); a=np.abs(f); hl=np.where(a<48,front,np.where(a<72,front+(side-front)*np.clip((a-48)/24,0,1)**.8,np.where(a<100,side,side+(back-side)*np.clip((a-100)/40,0,1)))); vv=top+(hl-top)*A(0,1,rows_)[:,None]; T.grid(K.P(np.broadcast_to(f,vv.shape),vv,push)[0],m,True)
def hair(c,look,H,B,T,K):
    """H: the living leaves of the hair, B: petals of hats and flowers, T: what sits still."""
    kd=c.kind; hr=look.get("hair","crop"); hc=c.hairc; ma,mb,mc=[gm("leaf",x) for x in(hc,tint(hc,.10),shade(hc,.18))]; m3=[ma,mb,mc]; HC=look.get("hatColor",S["pal"][1]); h1,h2,h3=[gm("petal",x) for x in(HC,tint(HC,.24),warm(HC,.12))]; dark=gm("moss",shade(hc,.12),14); p0,p1=S["pal"][:2]; gr=gm("leaf","#5E9E3E"); st=gm("vine","#6B8E3A"); w=(1,1.18,1.55)[kd]; rad=(K.X+K.Y)/2; top=K.zc+K.Z
    sh=("leaf","heart","leaf")[kd]; a=lambda f,v,L,W,m,**o:sow(H,K,f,v,L,W*w,m,**{"shape":sh,**o}); sides=lambda v=.30,L=.44,n=9,**o:a(A(72,288,n),v,L,.31,alt(m3,n),bend=-.55,lift=.12,late=.7,**o)
    def parted():
        for q in(-1,1): [a(q*(6+2*i),.965-.105*i,.74-.03*i,.34,(ma,mb,mc)[i],dir=q*(76-5*i),bend=-(.74/rad)*.92,lift=.20,push=.014+.010*(2-i),late=.1*i,cup=.12,rl=.65,rb=.30) for i in range(3)]
        a(A(96,264,7),.62,.62,.34,alt(m3,7),bend=-.85,late=.6)
    if hr not in("wrap","turban"): cover(T,K,dark,*((.66,.12,-.42) if hr not in("bald",) else (.985,.98,.97)),top=.985) if hr!="bald" else None
    if hr not in("wrap","turban","bald"): T.ball((0,0,top-.045),(.17,.17,.066),dark,n=(16,9))
    if hr=="crop":
        sides(); a(A(84,276,7),.72,.44,.33,alt(m3,7),bend=-.62,late=.4); a(A(-66,66,8),.82,.29,.24,alt([mb,ma,mc],8),bend=-.42,lift=.20,late=.3,push=.02); a(A(0,360,9,endpoint=False)+12,.96,.35,.27,alt(m3,9),bend=-.62,lift=.20,late=.1,push=.03)
    elif hr=="side":
        sides(); a(A(70,250,6),.76,.44,.33,alt(m3,6),bend=-.62,late=.4)
        for i,(f_,v_,d_,l_) in enumerate(((-34,.76,87,.74),(-34,.80,91,.82),(-33,.84,95,.86),(-30,.90,103,.80),(-24,.95,114,.72),(-10,.975,128,.62))): a(f_,min(.975,v_+.07*(kd==1)),l_,.31 if kd!=1 else .23,(ma,mb,mc)[i%3],dir=d_,bend=-(l_/rad)*.96,lift=.27+.02*i,push=.016+.010*i,late=.08*i,cup=.14,rl=.15,rb=.12)
        for i in range(3): a(-40-2*i,.92-.13*i,.46,.30,(mb,ma,mc)[i],dir=-(66-8*i),bend=-.80,lift=.20,push=.02,late=.2+.1*i)
    elif hr=="slick":
        sides(); f=A(-60,60,7); a(f,.60,.66,.25,alt(m3,7),dir=196+f*.20,bend=-1.30,lift=.44,push=.004,late=.2,rl=.6,shape="blade",cup=.05); f=A(-46,40,6); a(f,.72,.64,.25,alt([mb,mc,ma],6),dir=200+f*.22,bend=-1.20,lift=.50,push=.012,late=.05,rl=.6,shape="blade",cup=.05); a(A(-30,24,4),.84,.52,.25,alt([mb,ma],4),dir=204,bend=-1.0,lift=.46,push=.02,rl=.6,shape="blade",cup=.05); [a(q*A(74,112,3),.22,.46,.26,[ma,mc,mb],dir=q*140,bend=-.6,lift=.14) for q in(-1,1)]
    elif hr=="spark":
        n=70 if kd<2 else 30; v=1-.52*(np.arange(n)+.5)/n; f=np.arange(n)*137.5; keep=~((np.abs((f+180)%360-180)<62)&(v<.66)); f,v=f[keep],v[keep]; n=len(f); a(f,v,rr(n,3,.34,.62)*(1.15 if kd==2 else 1),(.085,.10,.17)[kd],alt([ma,mb,mc,mb],n),dir=180+rr(n,4,-24,24),lift=rr(n,5,.85,1.30),bend=rr(n,6,-.45,.55),shape="blade",late=rr(n,7),rl=-.25,rb=-2.4,ph=rr(n,8,0,6),push=0); sides(.18,.30,8)
    elif hr=="curly":
        n=(132,84,60)[kd]; v=1-1.22*(np.arange(n)+.5)/n; f=np.arange(n)*137.5; af=np.abs((f+180)%360-180); keep=~((af<60)&(v<.66)|(af<98)&(v<.20)); f,v=f[keep],v[keep]; n=len(f); a(f,v,rr(n,3,.20,.28),rr(n,4,.24,.33)/w,alt([ma,mb,mc,mb,ma],n),dir=rr(n,5,0,360),lift=rr(n,6,.85,1.30),bend=rr(n,7,.2,.9),wave=.45,ph=rr(n,8,0,6),shape="petal",late=rr(n,9),push=.02,rl=.5,rb=.6)
    elif hr=="bald":
        T.pipe(curve([(0,0,top-.03),(.015,-.01,top+.08),(-.01,-.02,top+.17)],4,False),[.020*(1-.03*i) for i in range(9)],st); B.add([(-.012,-.02,top+.16)]*2,[(-.80,-.25,.62),(.86,-.25,.50)],[(-.5,-.55,.75),(.45,-.55,.75)],[.30,.26],[.17,.15],0,-.35,.25,k=B.m(gr),late=.2)
        for q in(-1,1): n=9; a(q*rr(n,3,78,128),rr(n,4,-.20,.20),rr(n,5,.14,.22),.14/w,alt([ma,mb],n),dir=rr(n,6,-60,60),lift=rr(n,7,.4,1.0),bend=.2,shape="petal",wave=.3,late=.5)
    elif hr=="cap":
        sides(.16,.36,9); a(A(-64,64,6),.62,.16,.18,alt(m3,6),bend=-.2,lift=.1,push=.008)
        if kd==0: t=A(0,2*PI,7,endpoint=False)+PI/2-PI/7; g=np.stack([np.cos(t),np.sin(t),0*t],-1); B.add(g*.03+AR((0,.02,top-.010)),g,(0,0,1),.86,.74,.30,-1.62,-.10,wave=.10,ph=t,k=B.m(alt([h1,h2,h3],7)),shape="petal",rl=.35,rb=.5,late=.2); B.add(g*.02+AR((0,.02,top+.045)),g,(0,0,1),.24,.14,.24,-.85,k=B.m(gr),rl=.4); T.pipe(curve([(0,.02,top+.04),(.02,.02,top+.16),(.09,0,top+.25)],4,False),.024,st); tendril(T,(.09,0,top+.25),.05,st,w=.012)
        elif kd==1:
            Q=spot(0,.03,top-.20,rx=-4); r_=K.X*1.16; T.lathe([(.001,.34),(r_*.42,.315),(r_*.80,.20),(r_,.02),(r_*.985,-.045),(r_*.90,-.050),(.40,.0)],gm("skinny",HC),Q,n=30,soft=.05,sq=.90); T.lathe([(r_*.93,-.048),(.38,.004)],gm("petal",mix(HC,"#FFF3D8",.75)),Q,n=30,sq=.90)
            for i,(f_,h_,z_) in enumerate(((-32,.19,.085),(14,.23,.10),(52,.15,.07),(-74,.17,.075),(95,.2,.09),(-5,.10,.06),(150,.2,.09),(-130,.2,.09))): rr_=r_*(.58+.30*(.25-h_)/.15); T.ball((rr_*math.sin(RAD(f_)),-rr_*math.cos(RAD(f_))*.90,h_+.002),(z_,z_,z_*.42),gm("petal","#FFF6E4"),Q,n=(12,7))
        else:
            r_=K.X*1.10; Q=Trunk([(r_*1.0,0),(r_*1.03,.09),(r_*.86,.24),(r_*.50,.35),(.05,.39)],.92); z0=top-.30; ac=gm("clay",warm(HC,.20)); T.lathe([(r_*.9,-.01)]+Q.prof+[(.001,.395)],ac,spot(0,0,z0),n=28,sq=.92)
            for j,z_ in enumerate((.30,.215,.13,.045)): n=(9,14,18,20)[j]; p,nn,d,_=Q.P(A(0,360,n,endpoint=False)+j*9,z_,.004); B.add(p+AR((0,0,z0)),d,nn,.135,.17,.16,-.12,.1,k=B.m(alt([h1,h2,h3],n)),shape="scale",rl=.25,rb=.2)
            T.pipe(curve([(0,0,top+.06),(.01,0,top+.16),(.05,0,top+.23)],4,False),.030,gm("bark",BARK))
    elif hr=="turban": # long petals wound round the head, a rosebud on top
        cover(T,K,h3,.46,.34,.12,push=.040,rows_=8); a(np.concatenate([A(74,122,3),-A(74,122,3)]),.18,.24,.18,alt(m3,6),lift=.2,bend=-.2,shape="petal",wave=.2)
        def wind(f0,f1,v0,v1,hw,m,push,sag=0): t=A(0,1,30); f=f0+(f1-f0)*t; v=v0+(v1-v0)*t+sag*np.sin(t*PI); P_,N_,_,_=K.P(f,v,push+.028*np.sin(PI*t)); T.ribbon(P_,N_,hw*(np.sin(PI*np.clip(t*.96+.02,0,1))**.45+.02),m,crown=.42)
        for i,(f0,f1,v0,v1,hw,m,ph) in enumerate(((-200,150,.52,.50,.095,h1,.050),(-150,190,.70,.52,.098,h2,.062),(150,-185,.72,.56,.092,h3,.074),(-170,160,.90,.62,.100,h1,.080),(170,-150,.93,.70,.092,h2,.092),(-150,120,.965,.84,.080,h3,.098))): wind(f0,f1,v0,v1,hw*(1 if kd!=1 else .95),m,ph)
        t=A(0,2*PI,7,endpoint=False); g=np.stack([np.cos(t),np.sin(t),0*t],-1); B.add(g*.15+AR((0,.0,top+.035)),(0,0,1),g,.25,.27,.42,-1.15,.2,twist=.3,k=B.m(alt([h2,h1,h3],7)),shape="petal",rl=.3,rb=.4); B.add(g[:4]*.06+AR((0,.0,top+.05)),(0,0,1),g[:4],.25,.20,.18,-1.0,.2,twist=.5,k=B.m(alt([h1,h3],4)),shape="petal",rl=.2,rb=.3)
        pj=K.P(0,.70,.155)[0]; T.ball(tuple(pj),(.056,.040,.056),gm("seed",mix(p0,"#C0263A",.35)),n=(14,9)); T.pipe([tuple(pj+AR((.071*math.cos(q),-.010,.071*math.sin(q)))) for q in A(0,2*PI,17)],.013,gm("gold","#E2A83A"),cap=False)
        n=7; t=A(-.85,.85,n); B.add(np.tile(pj+AR((0,.02,.05)),(n,1)),np.stack([np.sin(t),0*t-.02,np.cos(t)],-1),(0,-1,0),.33-.06*np.abs(t),.080,.05,-.12,.2,k=B.m(alt([gr,gm("leaf","#8CBF4B")],n)),shape="lance",late=.2)
    elif hr=="bun":
        f=A(-70,290,13,endpoint=False); fr=np.abs((f+180)%360-180)<56; a(f,np.where(fr,.64,.10),np.where(fr,.46,.66),.30,alt(m3,13),dir=180,bend=np.where(fr,-.95,-1.2),lift=.16,late=.3); a(A(-60,60,5),.80,.34,.30,alt([mb,ma],5),dir=180,bend=-.7,lift=.2,push=.02)
        for n,r_,L,W,l_,z_ in((8,.150,.40,.27,.66,.00),(6,.095,.40,.25,.36,.05),(4,.045,.36,.20,.10,.10)): t=A(0,2*PI,n,endpoint=False)+r_*9; g=np.stack([np.cos(t),np.sin(t),0*t],-1); H.add(g*r_+AR((0,.05,top+z_)),(0,0,1),g,L,W*(1 if kd<2 else 1.5),l_,-1.05,.3,k=H.m(alt(m3,n)),shape="petal" if kd<2 else "leaf",late=.1,rl=.6,rb=.8)
        flower(B,T,K.P(46,.80,.06)[0],K.P(40,.66)[1],.15,alt([gm("petal",HC),gm("petal",tint(HC,.3))],6),gm("seed",p1))
    elif hr in("plait","long"):
        parted()
        if hr=="long":
            for q in(-1,1): f=A(60,156,7); a(q*f,.36,A(1.02,1.24,7),.21,alt(m3,7),lift=.10,bend=-.16,shape="lance" if kd<2 else "leaf",late=A(.1,.9,7),rl=.30,rb=.45,push=.02); a(q*50,.52,.86,.17,mb,lift=.16,bend=-.30,shape="lance",late=.2,push=.03,rl=.3,rb=.4)
        else:
            p=K.P(82,-.34,.05)[0]; e=empty(c.n+"plait",c.head,p); c.swing.append((e,1.0,0)); G=Foliage(6,5); Y=Sprig(); W_=AR(curve([(0,.02,.10),(.03,-.06,-.12),(.06,-.17,-.40),(.05,-.20,-.72)],4,False)); n=9; j=np.linspace(0,len(W_)-3,n).astype(int)
            for i,q in enumerate(j): z=1-.045*i; [G.add(W_[q]+AR((s*.022,-.012*(1 if (i+(s>0))%2 else -1),0)),(s*.62,-.10,-.80),(-.12*s,-1,.10),.225*z,.150*z,.16,-.30,.30,k=G.m((ma,mb,mc)[(i+(s>0))%3]),rl=.4,rb=.5,late=.1*i) for s in(-1,1)]
            Y.pipe(W_,.035,mc); en=W_[-1]; t=A(-.6,.6,5); G.add(np.tile(en,(5,1)),np.stack([np.sin(t),0*t-.05,-np.cos(t)],-1),(0,-1,0),.20,.07,.1,-.2,k=G.m(alt(m3,5)),shape="blade"); flower(G,Y,en+AR((0,-.045,.02)),(0,-1,.1),.105,[gm("petal",HC),gm("petal",tint(HC,.3))]*3,gm("seed",p0)); G.grow(c.n+"plaitleaf",e); Y.done(c.n+"plaitstem",e); c.hairs.append((G,.6))
    elif hr=="wrap":
        t=A(0,2*PI,34,endpoint=False); k=A(0,1,11)[:,None]; ex,ez=.80*np.sin(t),-.05+.77*np.cos(t); ey=-np.sqrt(np.clip(1-ex**2-ez**2,.04,1)); d0=np.stack([ex,ey,ez],-1); d1=AR((0,1,-.15)); om=np.arccos(np.clip((d0*unit(d1)).sum(-1),-1,1)); sl=(np.sin((1-k)*om)[...,None]*d0+np.sin(k*om)[...,None]*unit(d1))/np.sin(om)[...,None]; roll=np.exp(-(k*11/1.6)**2); sc=1.075+.05*roll; P=sl*sc[...,None]*AR((K.X,K.Y,K.Z))+AR((0,0,K.zc)); P[...,1]-=.030*roll*(1-np.cos(t))*.5; P[...,2]+=.10*np.exp(-((t-PI+PI)%(2*PI)-0)**2*2)*(1-k)*0
        T.grid(P,h1,True,uv=np.stack([np.broadcast_to((t/(2*PI)*6)%1,(11,34)),np.broadcast_to(1-k*.8,(11,34))],-1)); f=A(-150,150,9); pp,nn,dd,aa=K.P(f,-.62,.05); B.add(pp,dd*.8+nn*.35,nn,.44,.42,.22,-.25,.15,k=B.m(alt([h2,h1,h3],9)),shape="petal",late=.5,rl=.4,rb=.4); pp=K.P(34,-.70,.11)[0]; B.add(pp,(.12,-.25,-1),(0,-1,0),.62,.30,.05,.05,-.2,k=B.m(h2),shape="petal",rl=.2,rb=.5,late=.7); T.ball(tuple(pp+AR((0,-.03,-.03))),.040,gm("gold","#E2A83A"),n=(10,7))
        T.leaves(field([(0,.02,top+.03)],[(0,.9,.45)],[(0,-.4,1)],.46,.30,.0,-.9,-.5,shape="petal"),h2)
    if kd==1 and hr not in("cap","turban","wrap","bald","bun"): t=A(0,2*PI,5,endpoint=False)+.3; g=np.stack([np.cos(t),np.sin(t),0*t],-1); B.add(g*.02+AR((0,0,top+.035)),g,(0,0,1),.27,.16,.14,-.55,.25,k=B.m(gr),rl=.6,rb=.8); T.pipe(curve([(0,0,top),(.02,0,top+.10),(.075,-.01,top+.19)],4,False),[.034,.032,.030,.028,.027,.027,.027,.029,.032],st); tendril(T,(.02,-.02,top+.06),.075,st,w=.011,turns=1.9,side=(-1,-.2,.1))
    if kd==2 and hr not in("cap","turban","wrap","bald","bun"): T.pipe(curve([(0,0,top),(.01,0,top+.08),(-.03,0,top+.15)],4,False),.026,gm("bark",BARK)); [T.ball((x,y,top+z),(r,r,r*.62),gm("moss",g_,16),n=(13,8)) for x,y,z,r,g_ in((-.11,-.10,.025,.115,"#7CA04A"),(.07,-.14,.02,.085,"#8FB35A"),(.14,.0,.02,.10,"#7CA04A"),(-.21,-.02,-.02,.075,"#8FB35A"))]
def beard(c,look,G,T,K):
    bd=look.get("beard","none"); hc=c.hairc; ms=[gm("petal" if lum(hc)>.55 else "leaf",x) for x in(hc,tint(hc,.12),shade(hc,.10))]; D=c.face; kd=c.kind; mv=D["mz"]/K.Z
    if bd in("beard","both"):
        for j,(v,n,f1,L) in enumerate(((mv-.74*.62,7,40,.26),(mv-.24,11,66,.23),(mv+.02,10,78,.20),(mv+.26,6,84,.17))):
            f=A(-f1,f1,n) if j<2 else np.concatenate([A(-f1,-38-4*(j-2)*3,n//2),A(38+4*(j-2)*3,f1,n//2)]); n=len(f); sow(G,K,f,max(v,-.93)+.03*(np.arange(n)%2),L*rr(n,j+2,.9,1.15),(.17,.17,.24)[kd],alt(ms,n),dir=f*-.12,lift=.30,bend=-.25,shape="petal" if kd<2 else "leaf",wave=.22,ph=rr(n,9+j,0,6),late=.6,rl=.35,rb=.5,push=.006+.008*j)
        [sow(G,K,q*A(80,92,3),A(.10,-.12,3),.17,.13,ms,lift=.3,bend=0,shape="petal",wave=.2,rl=.3) for q in(-1,1)]
    if bd in("moustache","both"):
        p,n=K.F(AR((-.014,.014)),D["mz"]+.088*D["k"],.022); s_=(1.0,1.12,.95)[kd]*D["k"]
        for q in(0,1): u=q*2-1; T.leaves(field(p[q],(u*.95,-.10,-.10),n[q],.215*s_,.125*s_,.10,-.75,.30,side=-u*.62,shape="leaf",R=9),ms[q]); T.leaves(field(p[q]+AR((0,-.010,.012)),(u*.9,-.10,.05),n[q],.150*s_,.085*s_,.12,-.6,.30,side=-u*.5,shape="leaf",R=7),ms[1-q])
def specs(c,T,round_,col):
    m=gm("vine" if round_ else "bark",col if round_ else tint(col,.12)); R=c.face["eye"]*(1.36 if round_ else 1.24); er=c.face["er"]; y=-c.face["eye"]*.70; I=[]
    for q,M in zip((-1,1),c.eyes):
        if round_: P=[(R*math.cos(a),y,R*er*.99*math.sin(a)) for a in A(0,2*PI,25)]; T.pipe(P,.0165,m,M,7,cap=False); tendril(T,(q*R*.98,y,.0),.045,m,M,w=.013,q=q,a0=0)
        else:
            O=rect(R*1.02,R*.98*er,c=R*.26,k=3); O=O+O[:2]; T.pipe([(x,y,z) for x,z in O],.0175,m,M,7,cap=False); [T.ball((x*R*.93,y-.004,z*R*.90*er),(.024,.020,.024),m,M,n=(8,6)) for x in(-1,1) for z in(-1,1)]; T.leaves(field([(q*R*.96,y-.02,R*.93*er)],[(q*.8,-.15,.6)],[(0,-1,0)],.085,.050,0,.25,.2,R=5,C=3),gm("leaf","#7DB343"),1.0,M)
        I.append(put(M,AR([(-q*R*(1.0 if round_ else .98),y,.02)]))[0]); o=put(M,AR([(q*R*1.0,y,.03)]))[0]; e=c.skull.P(q*84,.10,.03)[0]; T.pipe([tuple(o),tuple((o+e)/2+AR((q*.03,0,.01))),tuple(e)],.012,m,None,6)
    T.pipe(curve([tuple(I[0]),tuple((I[0]+I[1])/2+AR((0,-.01,.025))),tuple(I[1])],3,False),.013,m,None,6)
# ---------- clothes: leaves that hang on the body ----------
NECK=(2.02,1.46,1.80); ZS=(1.80,1.28,1.60); HEM=(1.02,.50,.78); LONG=(.50,.22,.40); BODY=([(.004,.86),(.10,.87),(.165,.95),(.185,1.08),(.165,1.25),(.195,1.45),(.235,1.65),(.205,1.80),(.115,1.92),(.082,2.0),(.082,2.12)],[(.004,.07),(.26,.09),(.42,.20),(.50,.42),(.47,.68),(.385,.92),(.33,1.10),(.29,1.25),(.17,1.38),(.115,1.46),(.11,1.56)],[(.004,.52),(.13,.54),(.25,.66),(.32,.88),(.335,1.06),(.30,1.30),(.255,1.52),(.15,1.68),(.088,1.76),(.085,1.88)])
def dress(c,look,G,U):
    """All clothes from leaves and petals. G: what moves, U: seeds, vines and buttons that bend with the body."""
    kd=c.kind; k=look.get("wear","tee"); L=look.get("extra",[]); t1=look.get("top",S["pal"][0]); t2=look.get("top2",S["pal"][1]); low=look.get("low","#33415F"); T=c.trunk; Z=ZS[kd]; hs,hl=HEM[kd],LONG[kd]; wd=(1,1.34,1.16)[kd]; seed=gm("seed","#5A3218"); pale=gm("seed","#F3E3BE"); st=gm("vine","#7FA848")
    lf=lambda q,tip=0:[gm("leaf",q,tip),gm("leaf",tint(q,.10),tip),gm("leaf",shade(q,.12),tip)]; seeds=lambda f,zs,p=.03,r=.026,m=None:[U.ball(pp(f,z,p),(r,r*.6,r),m or seed,n=(10,7)) for z in zs]
    hem=hl if k in("coat","kurta") else Z-.36 if k=="drape" else hs; H=(Z-hem)*1.03; bd=(-.44,-.52,0)[kd]; d0=float(T.r(Z-.02)-T.r(Z+.02))/.04
    if kd==2: q_=[(float(T.r(z))+.085,z) for z in A(.45,Z-.05,16)]
    else:
        q_=[]; r_,z_=float(T.r(Z))+.05,Z; an=math.atan(max(0,d0))+.06
        for i in range(25): q_.append((max(r_,float(T.r(z_))+.035),z_)); al=an+bd*i/24; r_+=math.sin(al)*H/24; z_-=math.cos(al)*H/24
        q_=q_[::-1]
    F_=c.shell=Trunk.__new__(Trunk); N_=[(float(T.r(z))+.05*max(0,1-(z-Z)/.26),z) for z in A(Z+.03,Z+.30,8)]; F_.R=AR([x for x,z in q_+N_]); F_.z=AR([z for x,z in q_+N_]); F_.flat=T.flat+.04*(kd==0); F_.prof=q_+N_
    ex_=.04*(kd==2); pp=lambda x,z,p=.0:tuple(F_.P(x,z,p+ex_)[0])
    def lay(f,z,Le,W,m,**o): o={"push":.03,"cup":-.26,"bend":bd*Le/H if kd<2 else -.66,"knee":1 if kd<2 else .42,"lift":.03,"rl":.45,"rb":.65*Le/H,"late":.35,"ride":max(0,Z-float(z)),**o}; o.update(dict(push=o["push"]+ex_),**(dict(rl=.2,rb=.1) if kd==2 else {})); sow(G,F_,f,z,Le,W,m,**o)
    def shell_(q,hem,gap=0,tip=0,n=None,top=None,push=.02,flare=0):
        ms=lf(q,tip); top=top or Z; H=(top-hem)*1.03
        if kd==2:
            zs=np.arange(top,hem+.16,-.185); m=len(zs)
            for j,z in enumerate(zs): n_=10; f=A(gap,360-gap,n_) if gap else (np.arange(n_)+.5*(j%2))*360/n_; sow(G,T,f,z,.33,.30,alt(ms,n_),lift=.17,bend=-.05+flare,push=push+.014*(m-j),shape="scale",cup=-.22,rl=.45,rb=.5,late=.1+.8*j/m)
            return
        n=n or 8; W=2*PI*(.235,.50)[kd]/n*1.72
        for j in(1,0): f=(A(gap+j*8,360-gap-j*8,n) if gap else (np.arange(n)+.5*j)*360/n); sow(G,T,f,top-.01*j,H*(1.0+.07*j),W,alt(ms if j==0 else [ms[2]],n),lift=.06+flare*.5,bend=bd+flare,push=push+.030*(1-j),shape="petal",cup=-.20,rl=.45,rb=.65,late=.35,ph=f*.05)
    if kd==1: # the belly is a gourd in the colour of the trousers
        c.bd.lathe([(.004,.055),(.30,.08),(.465,.20),(.535,.40),(.50,.62),(.38,.80)],gm("skinny",low),n=72,sq=T.flat,soft=True,wob=lambda t:-.11*(1-np.abs(np.sin(4.5*t))**.55)); q_=T.P(-58,.44,.10)[0]; c.bd.leaves(field([tuple(q_)]*2,[(-.75,-.35,-.25),(.35,-.5,-.65)],[(-.4,-1,.4)]*2,[.27,.21],[.20,.15],.1,-.3,.2,shape="heart"),[gm("leaf","#6DA83E"),gm("leaf","#8CBF4B")]); tendril(c.bd,tuple(q_),.055,st,w=.012)
    if kd==2: # the body is a nut, the clothes are its cup
        if k not in("kurta","coat","drape"): c.bd.lathe([(.002,.335),(.020,.375),(.11,.405),(.25,.48),(.355,.62),(.39,.80),(.34,1.0)],gm("skinny",low),n=34,sq=T.flat,soft=True)
        for f_,z_,r_,g_ in((-74,Z+.02,.085,"#7CA04A"),(-96,Z-.03,.10,"#8FB35A"),(-55,Z+.035,.055,"#8FB35A"),(82,Z+.0,.075,"#7CA04A"),(100,Z+.02,.06,"#8FB35A")): c.bd.ball(tuple(T.P(f_,z_,.055)[0]),(r_,r_,r_*.62),gm("moss",g_,16),n=(12,7))
    ring=lambda z,n,Le,W,m,**o:sow(G,T,(np.arange(n)+.5)*360/n,z,Le,W,m,**{"shape":"petal","lift":.45,"bend":-.1,"push":.03,"rl":.6,"rb":.6,"late":.5,**o})
    if k!="tee": n=(11,11,10)[kd]; f=A(48,312,n) if k in("jacket","coat") else (np.arange(n)+.5)*360/n; sow(G,T,f,Z+.06,(.24,.26,.22)[kd],(.17,.22,.17)[kd],alt(lf(t1),n),lift=.10,bend=-.25,push=.050,shape="petal",rl=.6,rb=.6,late=.5) # the neckline
    if k=="tee": shell_(t1,hs,tip=t2 if t2.upper()!=t1.upper() else 0); ring(Z+.07,10,.15,.13,alt([gm("petal",t2),gm("petal",tint(t2,.15))],10))
    if k=="shirt":
        shell_(t1,hs); ms=lf(t1); lay(-30,Z+.02,.84,.44*wd,ms[2],dir=17,push=.030,shape="petal"); lay(30,Z+.02,.86,.46*wd,ms[1],dir=-16,push=.052,shape="petal"); seeds(2,[Z-.18,Z-.33,Z-.48],.080,m=pale); [lay(q*17,Z+.125,.27,.165,gm("leaf",t2),dir=q*34,push=.085,lift=.20,bend=-.2,ride=0) for q in(-1,1)]; lay(31,Z-.25,.17,.17,ms[0],push=.085,shape="petal",tone=.86)
    if k=="hoodie":
        shell_(t1,hs,tip=t2); ms=lf(t1); [sow(G,T,q*f,Z+.05,.50,.52,ms[j],dir=180,lift=.95,bend=.55,cup=.55,push=.02,shape="petal",rl=.4,rb=.4) for q in(-1,1) for j,f in enumerate((100,150))]; [lay(q*24,Z+.12,.30,.24,ms[1],dir=q*24,push=.075,lift=.25,shape="petal",ride=0) for q in(-1,1)]
        for q in(-1,1): U.pipe(curve([pp(q*13,Z+.03,.10),pp(q*11,Z-.14,.060),pp(q*12,Z-.32,.045)],4,False),.012,st); U.ball(pp(q*12,Z-.35,.045),(.026,.024,.034),gm("seed",t2 if lum(t2)<.9 else S["pal"][1]),n=(9,7))
        lay(0,Z-.42,.28,.46*wd,ms[1],push=.045,shape="petal",tone=1.06); U.pipe([pp(x,Z-.43-.0010*abs(x),.060) for x in A(-28,28,11)],.011,gm("vine",shade(t1,.28)))
    if k=="apron":
        shell_(t1,hs); ex_+=.075*(kd==1); ms=lf(t2); lay(0,Z-.05,(.92,.86,.88)[kd],.62*wd,ms[1] if lum(t2)<.4 else ms[0],push=.034,shape="heart",cup=-.34,wave=.02); m=gm("vine",tint(t2,.20)); [U.pipe(curve([pp(q*34,Z-.20,.045),pp(q*38,Z-.04,.055),pp(q*52,Z+.075,.075),pp(q*120,Z+.05,.07)],4,False),.018,m) for q in(-1,1)]; [U.pipe(curve([pp(q*34,Z-.38,.030),pp(q*56,Z-.40,.006),pp(q*78,Z-.42,-.08),pp(q*100,Z-.44,-.20)],4,False),.017,m) for q in(-1,1)]
        lay(0,Z-.42,.21,.30*wd,gm("leaf",tint(t2,.15)),push=.052,shape="petal"); U.pipe([pp(x,Z-.425,.066+.035*(kd==1)) for x in A(-17,17,9)],.011,gm("gold","#E2A83A")); flower(G,U,pp(0,Z-.24,.052+.02*(kd==1)),(0,-1,.1),.085,[gm("petal",S["pal"][1])]*5,gm("seed","#8A4B1E"),count=5,rl=.3,rb=.3,ride=.24)
    if k in("jacket","coat"):
        lg=k=="coat"; shell_(t1,hem,gap=(24,24,22)[kd]); ms=lf(t1); [lay(q*22,Z+.01,H*1.0,(.36,.52,.30)[kd],ms[1 if q<0 else 0],push=.010+.012*(q>0),dir=-q*(6 if not lg else 3.4),shape="petal") for q in(-1,1)]; w_=gm("petal","#FBF6E8"); lay(-7,Z+.09,.66,.32*wd,w_,push=-.004,shape="petal",ride=0); lay(7,Z+.09,.64,.32*wd,gm("petal","#F3ECDA"),push=.004,shape="petal",ride=0); tl=gm("leaf",tint(t1,.16) if lum(t1)<.5 else shade(t1,.14)); [lay(q*17,Z+.125,.62 if not lg else .54,.22 if not lg else .27,tl,dir=q*6,push=.050,lift=.08,shape="leaf",ride=0) for q in(-1,1)]; [lay(q*13,Z+.130,.16,.12,w_,dir=q*38,push=.060,lift=.2,ride=0) for q in(-1,1)]
        if not lg: ti=t2 if lum(t2)<.86 else S["pal"][0]; P_=AR([pp(x,z,.045) for x,z in curve([(0,Z+.06),(2,Z-.10),(3,Z-.27),(1,Z-.42),(-6,Z-.50)],4,False)]); n=len(P_); U.pipe(P_,[.034*math.sin(PI*min(1,.16+.84*(i/(n-1))**.8))**.7+.006 for i in range(n)],gm("seed",mix(ti,"#D8281E",.25))); U.ball(pp(0,Z+.075,.050),(.036,.028,.026),gm("vine","#5E9E3E"),n=(9,6))
        seeds(15 if lg else 16,[Z-.49,Z-.61] if not lg else [Z-.55,Z-.69,Z-.83,Z-.97],.085,.028,gm("gold","#D9A24A")); lay(34,Z-.27,.11,.10,gm("petal",t2),dir=172,push=.040,shape="petal",bend=0)
        if lg: [lay(q*38,Z-.66,.20,.17,tl,dir=q*14,push=.035,shape="petal") for q in(-1,1)]
    if k=="kurta":
        shell_(t1,hl,tip=t2,n=(9,9,9)[kd]); ring(Z+.09,9,.13,.12,alt([gm("petal",t2),gm("petal",tint(t2,.2))],9),lift=.7); lay(0,Z+.04,.52,.115,gm("petal",t2),push=.045,shape="blade",cup=-.1); seeds(0,[Z-.05,Z-.17,Z-.29],.062,.020)
    if k=="drape":
        shell_(t1,Z-.36 if kd<2 else Z-.30,tip=0); W=Z-.36; n=9
        if kd<2: [sow(G,T,(np.arange(n)+.5*j)*40,W-.02*j,(W-hl)*(1.04+.05*j),(.36,.52)[kd],alt(lf(t1,t2),n),lift=(.44,.12)[kd],bend=(-.38,-.12)[kd],push=.045-.03*j,shape="petal",cup=-.2,rl=.4,rb=.6,late=.4) for j in(1,0)]
        else: shell_(t1,hl,tip=t2,top=W-.02,push=.0)
        for i in range(6):
            q=i/5-.5; Q=[(62-q*10,W-.03-q*.10),(36-q*12,W+.10-q*.13),(8-q*16,W+.25-q*.13),(-20-q*20,W+.40-q*.10),(-52-q*24,W+.475-q*.03),(-96-q*20,W+.44),(-140-q*16,W+.24),(-160-q*14,W-.10),(-166-q*14,W-.45)]; C_=curve(Q,3,False); P_,N_,_,_=F_.P([x for x,z in C_],[z for x,z in C_],.050+.022*(i%2)); U.ribbon(P_,N_,.036*(1.2 if kd else 1),gm("petal",(warm(t2,.10),tint(t2,.22))[i%2]),crown=.55)
        U.pipe([tuple(T.P(x,W+.01,.085)[0]) for x in A(0,360,31)],.024,gm("vine",t2),cap=False)
    # what is worn over the clothes
    if "scarf" in L: q_=t2 if lum(t2)<.93 else S["pal"][1]; m=[gm("petal",q_),gm("petal",tint(q_,.18)),gm("petal",warm(q_,.10))]; ring(Z+.10,9,.25,.22,alt(m,9),lift=.62,bend=-.75,push=.055,wave=.15); ring(Z+.15,8,.19,.18,alt(m[::-1],8),lift=.85,bend=-.8,push=.045,wave=.15); lay(19,Z+.05,.60,.19,gm("petal",q_,t1 if lum(t1)<.8 else S["pal"][0]),push=.105,shape="petal",late=.8,ride=0); lay(9,Z+.05,.46,.17,m[1],push=.090,dir=-6,shape="petal",late=.7,ride=0)
    if "lanyard" in L:
        m=gm("vine",t2 if lum(t2)<.9 else S["pal"][0]); [U.pipe(curve([pp(q*54,Z+.09,.10),pp(q*30,Z-.02,.135),pp(q*12,Z-.24,.125),pp(0,Z-.36,.115)],4,False),.013,m) for q in(-1,1)]; M=Matrix.Translation(pp(0,Z-.36,.125)); U.slab(rect(.098,.125,0,-.135,c=.03),.018,gm("paper","#F6EFDD"),M); U.pipe([(-.04,-.012,-.012),(.04,-.012,-.012)],.012,gm("bark",BARK),M,6); U.leaf(.10,.062,gm("leaf","#5E9E3E"),M@spot(0,-.022,-.145),cup=.1); [U.slab(rect(w,.007,0,z,c=.004),.004,gm("bark",BARK),M,push=.018) for w,z in((.055,-.175),(.040,-.205))]
def holding(now,was,first):
    """What the hand holds now and held before; a call without a thing means the phone."""
    call=bool(now.get("call")); held="phone" if call else now.get("prop") or ""; called=call if first else bool(was.get("call")); return held,held if first else "phone" if called else was.get("prop") or "",call,called
def winks(o,t,dt,first): b=max([0]+[math.cos(PI/2*min(1,abs(t-b)/.14))**2 for b in o["blinks"]]); return max(b,.85*hill((dt-.02)/.30) if not first else 0)
def limbs_low(b,c,look):
    """Pods with roots, or twigs with buds as shoes."""
    kd=c.kind; low=look.get("low","#33415F"); wood=gm("bark",mix(BARK,"#4A3220",.25)); J=c.bend
    if kd==0:
        m=gm("vine",low if lum(low)<.8 else mix(low,"#E9E2C6",.3)); sm=gm("vine","#86A64E"); long_=look.get("wear") in("kurta","coat","drape")
        for s in(-1,1):
            hip=J(AR((s*.095,0,.99))); u=A(0,1,17); foot=AR((s*.175,-.02,.10)); knee=(hip+foot)/2+AR((s*.035,-.05,0)); P=((1-u)**2)[:,None]*hip+(2*u*(1-u))[:,None]*knee+(u*u)[:,None]*foot; pod=u<=.74; k=u[pod]/.74; b.pipe(P[pod],.096*(1-.36*k)*(1+.15*np.abs(np.sin(k*PI*3+.2)))*np.minimum(1,(1.02-k)*9)**.5+.012,m,n=12); b.pipe(P[u>=.68],.036,sm)
            b.lathe([(.100,.0),(.074,.030),(.050,.075),(.040,.13),(.036,.17)],wood,Matrix.Translation(tuple(foot-AR((0,0,.10)))),n=14,wob=lambda t:.16*np.sin(t*5+s))
            for j,(a_,l) in enumerate(((-88,.20),(-58,.15),(-30,.17),(4,.13),(33,.18),(62,.14),(92,.19),(150,.12),(-150,.12))): e=RAD(a_*s); d=AR((math.sin(e),-math.cos(e)*.8,0)); n_=AR((-d[1],d[0],0))*(1 if j%2 else -1); b.pipe([tuple(foot+d*.05+AR((0,0,-.055))),tuple(foot+d*(.06+l*.35)+n_*.018+AR((0,0,-.078))),tuple(foot+d*(.06+l*.7)-n_*.016+AR((0,0,-.088))),tuple(foot+d*(.06+l)+n_*.012+AR((0,0,-.093)))],[.030,.020,.013,.005],wood,None,6)
    if kd==2:
        for s in(-1,1): hip=J(AR((s*.13,0,.66))); foot=AR((s*.165,-.03,.13)); kn=(hip+foot)/2+AR((s*.045,-.06,.0)); b.pipe(curve([tuple(hip),tuple(kn),tuple(foot)],5,False),[.050,.046,.043,.042,.048,.058,.046,.041,.040,.040,.042],wood); b.ball((s*.175,-.075,.075),(.098,.150,.078),gm("skinny","#9A6434"),None,(.9,1),(16,9)); b.ball((s*.215,-.02,.125),(.055,.060,.035),gm("moss","#7CA04A",16),n=(10,6)); b.lathe([(.001,.082),(.055,.070),(.085,.030),(.080,.0)],gm("clay","#6B4426"),Matrix.Translation((s*.172,-.02,.10))@Matrix.Rotation(RAD(18),4,'X'),n=14)
# ---------- arms and hands ----------
def way(a,c,bulge,q,n=15):
    """The way of a vine from the shoulder to the hand: the elbow outwards and a light swing."""
    d=c-a; l=math.sqrt(d.dot(d)) or 1e-5; u=d/l; m=AR((q,.10,-.30)); m=m-u*m.dot(u); m=m/(math.sqrt(m.dot(m)) or 1); t=A(0,1,n)[:,None]; return a*(1-t)**2+((a+c)/2+m*bulge*1.30)*2*t*(1-t)+c*t*t+m*.018*np.sin(t*PI*2)*min(1,l)
def leafhand(b,at_,ang,q,m,s=1,grip=0,fist=0,twig=False,dm=None):
    """Four leaflets and a thumb on a small bud. ang: 0 fingers up, 90 outwards, 180 down."""
    a=RAD(ang)*q; Fd=V((math.sin(a),0,math.cos(a))); N=V((0,-1,0)); N=(N-Fd*N.dot(Fd)).normalized(); U_=Fd.cross(N); fl=PI*ease((abs(ang)-62)/56); R=Matrix.Rotation(fl*q,3,Fd); N,U_=R@N,R@U_
    M=Matrix(((U_.x*q*s,-N.x*s,Fd.x*s,at_[0]),(U_.y*q*s,-N.y*s,Fd.y*s,at_[1]),(U_.z*q*s,-N.z*s,Fd.z*s,at_[2]),(0,0,0,1)))
    e=np.radians(AR([-33,-11,11,33])*(1-.35*fist)*(1 if not grip else .75)); g=np.stack([np.sin(e)*q,0*e-.04,np.cos(e)],-1); p=np.stack([AR([-.040,-.014,.014,.040])*q,0*e-.004,AR([.068,.088,.088,.066])],-1); Le=AR([.225,.285,.280,.210])*(1-.10*fist); bd=.30+2.35*fist if not grip else 1.55
    b.leaves(field(p,g,(0,-1,0),Le,.098,(.05,.10,.10,.05) if not fist else .05+.75*fist,bd,.30,shape="finger",R=8,C=5),alt([m,dm or m],4),1.0,M); T=field([(-.046*q,-.010,.036)],[(-.86*q,-.10-.35*fist-(.75 if grip else 0),.52)],[(.25*q,-1,.2)],.200,.092,.05,.25+1.5*fist+(.5 if grip else 0),.30,shape="finger",R=7,C=5); b.leaves(T,m,1.0,M); b.ball((0,-.012*fist,.050+.030*fist),(.056+.030*fist,.034+.030*fist,.062+.012*fist),gm("vine",m["col"]),M,n=(12,8))
def arm(b,c,p,w,h,s,held,short,dt,t,sd,first,cuff):
    """One vine: a sleeve of leaves, leaflets on the way, a leaf hand at the end."""
    kd=c.kind; P=way(p,w,h[4]*c.al,s); n=len(P); r=(.034,.040,.030)[kd]; vm=c.vine; d=unit(np.gradient(P,axis=0)); b.pipe(P,r*(1+(.22*np.abs(np.sin(A(0,1,n)*PI*4)) if kd==2 else 0)),vm,n=8)
    e=int(round((.40 if short else .74)*(n-1))); R=(.080,.104,.082)[kd]; k=A(0,1,e+1); nn=AR((s*.35,-1,.15)); b.pipe(P[:e+1],R*(1-.22*k)*np.minimum(1,.72+k*3),c.sleeve[0],n=12) if c.sleeve else None; jj=[0,int(e*.34),int(e*.66)] if not short else [0,int(e*.5)]
    L_=float(np.linalg.norm(P[e]-P[0]))
    if c.sleeve: b.leaves(field(P[jj]+nn*R*.42-d[jj]*.02,d[jj],nn,L_*(.56 if not short else .74)+.06,R*3.0,.05,-.10,-.62,shape="petal",R=6),[c.sleeve[(i+1)%3] for i in range(len(jj))])
    if cuff: a=A(0,2*PI,7,endpoint=False); u=unit(np.cross(d[e],nn)); v=np.cross(u,d[e]); rad=np.cos(a)[:,None]*u+np.sin(a)[:,None]*v; b.leaves(field(P[e]+rad*R*.55,d[e]+rad*.35,rad,.125,.105,.10,.25,.1,shape="petal",R=5,C=3),alt(cuff,7))
    i=[int(n*.80),int(n*.88)] if not short else [int(n*.52),int(n*.66),int(n*.80)]; z=AR([(1 if j%2 else -1) for j in range(len(i))])[:,None]; u=unit(np.cross(d[i],AR((0,-1,0)))); b.leaves(field(P[i],d[i]*.75+u*z*.8,(0,-1,.2),(.125,.115,.105)[:len(i)],.062,.10+.06*np.sin(t*2.1+sd+A(0,2,len(i))),.25,.3,R=5),c.leaflet)
    leafhand(b,w,h[3],s,c.hand,(1.0,1.04,.96)[kd],grip=held,fist=max(0,min(1,h[5])),dm=c.hand2)
# ---------- one person ----------
def make(name,look,at=(0,0,0),turn=0,scale=1):
    c=Plant(name,at,turn,scale); c.look=look; c.thing=bool(look.get("body")); kd=c.kind=S.get("kind",0); c.wavy=0; sk=look.get("skin","#B87444"); fem=look.get("woman"); c.eyec=mix(look.get("eye","#2A1408"),"#6B3514",.42); c.ink="#1A0B05"; EX=look.get("extra",[])
    if c.thing: return thing(c,look)
    w,h,sq=look.get("head",[1,1,0]); fruit=1 if kd==1 and sq>.35 else 0
    K=c.skull=(Skull(.505*w,.455,.545*h,.525*h,0,sq),Skull(.665*w,.53,.475*h,.455*h,1,sq,fruit,.095 if not fruit else 0),Skull(.525*w,.475,.585*h,.565*h,2,sq))[kd]; tash=look.get("beard","none") in("moustache","both")
    D=c.face=dict(eye=(.134,.138,.120)[kd],er=(1.10,1.0,1.0)[kd],ex=(.205,.262,.198)[kd]*w,ez=(.035,.045,.070)[kd]*h,mz=((-.225,-.200,-.200)[kd]-(.022 if tash else 0))*h,mw=(1,1.12,.95)[kd],mh=(.165,.160,.150)[kd],k=(1,1.05,.92)[kd],bz=(1,.92,1)[kd])
    c.eyes=eyeframes(K,D); T=c.trunk=Trunk(BODY[kd],(.86,.90,.88)[kd]); c.bend=Bend(NECK[kd]); c.sh=((.205,-.03,1.75),(.27,-.05,1.24),(.225,-.04,1.55))[kd]; c.al=(1.0,.88,.96)[kd]; c.eyez=NECK[kd]+K.zc+D["ez"]
    c.hairc=hairtone(look.get("hairColor","#241C1A")); br=look.get("brow","#241C1A"); c.browc=mix(br,"#16351F",.30) if lum(br)<.35 else br; c.lidc=mix(sk,look.get("top","#3C8F45"),.34) if fem else mix(sk,"#6F9A3C",.24); c.lowc=mix(sk,BLUSH,.10); c.lipc=look.get("lip") or (mix(sk,BERRY,.66) if fem else mix(sk,"#A3402F",.40))
    # the head: warm skin, red cheeks, a little green where it grows from the stem
    n,m=48,25; f=A(-180,180,n,endpoint=False); v=np.sin(A(-PI/2,PI/2,m))[:,None]*.99999; sp=Sprig(); f_,v_=np.broadcast_arrays(np.radians(f),v); P=K.raw(f_,v_); sp.grid(P,gm("skin",sk,(15,11,17)[kd]),True); lin=lambda x:AR(rgb(x)[:3]); Q=P.reshape(-1,3)-AR((0,0,K.zc)); col=np.tile(lin(sk),(len(Q),1)); fr=np.clip(-Q[:,1]/K.Y*2.2,0,1)
    def dab(c_,k): col[:]=col*(1-k[:,None])+lin(c_)*k[:,None]
    g2=lambda x,z,r:np.exp(-((Q[:,0]-x)**2+(Q[:,2]-z)**2)/(r*r))*fr
    dab(tint(sk,.30),.30*np.clip(Q[:,2]/K.Z,0,1)**2*fr); [dab(mix(sk,"#E2614A",.62),.72*g2(q*(D["ex"]+.095),D["mz"]+.085,.115*D["k"])) for q in(-1,1)]; dab(mix(sk,"#E2614A",.5),.34*g2(0,D["mz"]+.15,.085)); dab(mix(sk,"#8FB04A",.62),np.clip((-.70-v_.ravel())/.26,0,1)*.75)
    if K.ribs: dab(warm(sk,.42),.55*np.clip(1-np.abs(np.sin(5*f_.ravel()))*2.6,0,1)*np.maximum(.30*np.clip(Q[:,2]/K.Z*1.6-.6,0,1),np.clip((np.abs(f_.ravel())-.80)/.5,0,1)))
    sp.done(name+"skull",c.head,np.concatenate([col,np.ones((len(col),1))],1))
    X=Sprig(); np_,nn=K.F(0,D["mz"]+(.148,.140,.142)[kd]*h,.014); X.ball(tuple(np_),((.056,.066,.050)[kd]*(.88 if fem else 1.08),.056,(.046,.050,.050)[kd]),gm("wax",mix(sk,BLUSH,.20)),n=(16,10))
    if look.get("hair") not in("wrap",): # ears: small curled leaves in the tone of the skin
        for q in(-1,1): p,nn,dn,a=K.P(q*92,(.02,.0,.06)[kd],-.015); X.leaves(field(p,(q*.80,-.10,.58),(0,-1,.05),(.25,.21,.23)[kd],(.21,.20,.17)[kd],.0,.20,.55,shape="heart"),gm("ear",sk)); X.leaves(field(p+AR((q*.02,-.012,.01)),(q*.80,-.10,.58),(0,-1,.05),(.16,.13,.15)[kd],(.12,.115,.10)[kd],.0,.20,.55,shape="leaf"),gm("ear",mix(sk,BLUSH,.45)))
    if kd==0: # the green cup the bud sits in
        f=A(0,360,11,endpoint=False); p,nn,dn,a=K.P(f,-.93,.006); X.leaves(field(p,-dn,nn,.185,.155,.10,-.35,.15,shape="leaf",R=6),alt([gm("leaf","#6FA63E"),gm("leaf","#83B84A")],11))
    H=Foliage(9 if kd==2 else 8,5,kd==2); B=Foliage(8,5); hair(c,look,H,B,X,K); G=Foliage(6,3); beard(c,look,G,X,K); c.hairs+=[(H.grow(name+"hair",c.head),1.0),(B.grow(name+"petals",c.head),.7),(G.grow(name+"beard",c.head),.5)]
    if look.get("glasses","none")!="none": specs(c,X,look["glasses"]=="round",look.get("frame") or "#5B3A22")
    if "pencil" in EX: p,nn,dn,a=K.P(80,.42,.055); d=unit(AR((.10,-.60,.80))); X.pipe([tuple(p-d*.20),tuple(p+d*.16)],.024,gm("bark","#B5793F"),n=8); X.pipe([tuple(p+d*.17),tuple(p+d*.235)],[.022,.007],gm("wax","#F3DDB4"),n=8); X.pipe([tuple(p+d*.24),tuple(p+d*.262)],[.007,.003],gm("seed","#1A1512"),n=6); X.leaves(field(p-d*.20,(.5,-.3,-.6),(0,-1,0),.10,.055,0,.2),gm("leaf","#7DB343"))
    if "bindi" in EX: p,nn=K.F(0,.30*K.Z+D["ez"],.010); X.ball(tuple(p),(.021,.012,.021),gm("seed","#C41E3A"),n=(10,7))
    if "earrings" in EX:
        for q in(-1,1): e=empty(name+"ear",c.head,tuple(K.P(q*90,(-.20,-.26,-.18)[kd],.055)[0]+AR((q*.035,-.05,0)))); c.swing.append((e,1.5,q)); Y=Sprig(); Y.pipe([(0,0,0),(0,0,-.07)],.006,gm("vine","#7DB343")); Y.ball((0,0,-.105),(.036,.034,.040),gm("seed",S["pal"][1] if lum(S["pal"][1])<.8 else "#E2A83A"),n=(12,8)); Y.ball((0,0,-.163),(.022,.021,.024),gm("seed","#C4283A"),n=(10,7)); Y.leaves(field([(0,0,-.062)]*3,[(-.8,-.3,-.5),(.8,-.3,-.5),(0,-.9,-.5)],(0,-.2,1),.05,.035,0,-.4),gm("leaf","#7DB343")); Y.done(name+"ring",e)
    if "headphones" in EX:
        t=A(-1.50,1.50,25); X.pipe([(K.X*1.19*math.sin(a),-.05,K.zc+.03+K.Z*1.24*math.cos(a)) for a in t],.036,gm("bark","#B5854E"),n=10); hp=look.get("top2") or S["pal"][1]; hp=hp if lum(hp)<.9 else S["pal"][1]
        for q in(-1,1):
            Q=Matrix.Translation((q*K.X*1.10,-.05,K.zc+.0))@Matrix.Rotation(q*PI/2,4,'Y')@Matrix.Rotation(q*RAD(-24),4,'X'); X.lathe([(.001,-.03),(.17,-.03),(.185,.01),(.165,.065),(.09,.105),(.001,.115)],gm("skinny",hp),Q,n=24); X.lathe([(.05,.112),(.035,.125),(.001,.128)],gm("clay","#7A5A34"),Q,n=10); X.leaves(field((q*K.X*1.15,-.13,K.zc+.17),(q*.5,-.35,.8),(0,-1,.2),.15,.085,0,.3),gm("leaf","#7DB343"))
    X.done(name+"still",c.head)
    # the body: a stem under leaves
    U=Sprig(); T_=T.prof; zc_=ZS[kd]+.03; low_=[p for p in T_ if p[1]<zc_]; up=[p for p in T_ if p[1]>=zc_-.05]; BD=Sprig(); sp_=1.26 if kd==0 else 0; BD.lathe([p for p in low_ if p[1]>=sp_-.04],gm("moss",shade(look.get("top","#3C8F45"),.35),12),n=20,sq=T.flat); lo_=look.get("low","#33415F")
    if sp_: BD.lathe([p for p in low_ if p[1]<sp_],gm("vine",lo_ if lum(lo_)<.8 else mix(lo_,"#E9E2C6",.3)),n=20,sq=T.flat)
    BD.lathe(up,gm("wax",mix(sk,"#8FA84C",.16)),n=20,sq=T.flat); CL=Foliage(8,5); c.bd=BD; dress(c,look,CL,U)
    if kd==1:
        for i,a in enumerate((-70,-42,-16,12,38,66,110,160,-160,-112)): e=RAD(a); d=AR((math.sin(e),-math.cos(e)*.9,0)); l=(.18,.15,.19,.15,.18,.16)[i%6]; BD.pipe([tuple(d*.24+AR((0,0,.13))),tuple(d*(.36+l*.2)+AR((0,0,.085))),tuple(d*(.36+l*.7)+AR((0,0,.040))),tuple(d*(.36+l)+AR((0,0,.022)))],[.062,.052,.036,.014],gm("bark",mix(BARK,"#4A3220",.25)),None,8)
    c.bendable(BD,name+"body",0); c.bendable(U,name+"trim",ZS[kd]); c.stiff=min(1,.90/(ZS[kd]-(LONG if look.get("wear") in("coat","kurta") else HEM)[kd])); c.leafy=[(CL.grow(name+"cloth",c.root),c.stiff)]
    k=look.get("wear","tee"); t1=look.get("top",S["pal"][0]); t2=look.get("top2",S["pal"][1]); s1=t1; c.sleeve=[gm("leaf",s1),gm("leaf",tint(s1,.10)),gm("leaf",shade(s1,.10))]; c.short=k in("tee","drape"); c.cuff=[gm("petal",t2),gm("petal",tint(t2,.15))] if k in("shirt","kurta","coat") else [gm("petal","#FBF6E8")]*2 if k=="jacket" else [gm("petal",t2)]*2 if k=="tee" and t2!=t1 else None
    c.vine=gm("vine",mix(VINE,sk,.16)) if kd<2 else gm("bark",mix(BARK,sk,.35)); c.hand=gm("leaf",("#A5CC55","#B4C94E","#B9B457")[kd],5.0); c.hand2=gm("leaf",("#97C24A","#A5BE45","#A9A54C")[kd],5.0); c.leaflet=gm("leaf",("#7DB343","#8AB53C","#7C9A3E")[kd]); return c
def step(c):
    """Short people stand on a step behind a counter."""
    return (.48 if c.thing else (0,.42,.14)[c.kind]) if S.get("counter") else 0
def settle(st,t):
    for f in getattr(st,"moves",[]): f(t)
def act(o,t,st,shot):
    if o["i"]==0: settle(st,t)
    c,look=o["c"],o["look"]; now,was,dt,i=beat(o,t); first=i==0; a,z_=was["face"],now["face"]; a=z_ if first else a; dt=9.0 if first else dt; sd=o["seed"]; kd=c.kind; f=int(round(t*FPS)); talk=o["talk"]; g=lambda n:talk[max(0,min(n,len(talk)-1))] if talk else 0; say=.25*g(f-1)+.5*g(f)+.25*g(f+1); soon=ease(sum(1 for n in range(f-4,f+5) if g(n)>0)/4)
    if c.thing: return act_thing(o,t,c,now,was,dt,first,a,z_,say,soon)
    q=spring(dt-.05,9.5,5.4); k=ease((dt-.10)/.17); mv=lambda A_,B_,k:tuple(x+(y-x)*k for x,y in zip(A_,B_)); held,had,call,called=holding(now,was,first); bl=winks(o,t,dt,first)
    # the wave from the ground to the top: every height follows a little later
    B0,B1,H0,H1=POSE[a][2],POSE[z_][2],POSE[a][3],POSE[z_][3]; W=[spring(dt-d,8.5,4.8) for d in(0,.06,.12)]; dip=hill(dt/.50); id_=[math.sin(t*1.25+sd-.55*j) for j in range(3)]; lean=[RAD((B0[1]+(B1[1]-B0[1])*w)*r+dip*r*5*(-1 if z_=="shocked" else 1)-2.0*say*r) for w,r in zip(W,(.25,.70,1.0))]; side=[RAD((B0[2]+(B1[2]-B0[2])*w)*r+1.5*r*s_+.6*r*math.sin(t*2.7+sd*1.3-j)) for j,(w,r,s_) in enumerate(zip(W,(.3,.75,1.0),id_))]; st_=B0[0]+(B1[0]-B0[0])*W[0]-.045*dip*(-1 if z_=="shocked" else 1)+.006*math.sin(t*1.9+sd); c.bend.set([0]+lean,[0]+side,st_); J=c.bend
    x,y,_=o["at"]; c.root.location=(x,y,step(c)); c.root.rotation_euler=(0,0,RAD(o["turn"])); p,ax,ay=J.frame(NECK[kd]); qh=spring(dt-.13,9,5); H=mv(H0,H1,qh); nod=H[0]+4*dip-6*say+1.3*math.sin(t*1.6+sd+1); tilt=H[1]+2.0*id_[2]; yaw=H[2]*1.0+o.get("face",0); down=ease((dt-.30)/.25)*(1-ease((dt-1.30)/.35))*(1-soon) if held and not call and not first else 0; nod+=5*down; yaw+=8*down
    c.head.location=tuple(p); c.head.rotation_euler=(ax+RAD(nod),ay+RAD(tilt),RAD(yaw))
    O0,O1=OPEN[a],OPEN[z_]; ta=lambda O,k_:(O[0]*k_+.10*say*k_,O[1]*k_); d_=dt if not first else 9; q_=spring(d_-.077,8.5,4.6); u0,u1=ta(O0,.62*c.stiff),ta(O1,.62*c.stiff); dl,db=u0[0]+(u1[0]-u0[0])*q_,u0[1]+(u1[1]-u0[1])*q_
    for ob,P,R_,N_ in c.soft: ob.data.vertices.foreach_set("co",J(P+N_*ride(R_,dl,db)[:,None] if R_ is not None else P).astype("f").ravel()); ob.data.update()
    for F_,k_ in c.leafy: F_.pose(ta(O0,k_*.62),ta(O1,k_*.62),d_,t,sd,.8,warp=J)
    for F_,k_ in c.hairs: F_.pose(ta(O0,k_),ta(O1,k_),d_-.06,t,sd+1)
    for ob,am,ph in c.swing: ob.rotation_euler=(RAD(-.45*nod*am+2.4*am*math.sin(t*2.2+ph+sd)),RAD(-.75*tilt*am+2.6*am*math.sin(t*1.6+ph)-7*am*(q-1 if not first else 0)),0)
    # the face
    fb=Sprig(); see=(.030*down+(.024 if o.get("face",0)>0 else -.024 if o.get("face",0)<0 else 0)+.010*math.sin(t*.8+sd),-.040*down); E=mv(MOOD[a],MOOD[z_],k); Q=mv(MOUTH[a],MOUTH[z_],k); Q=Q[:4]+(MOUTH[z_][4] if k>.5 else MOUTH[a][4],Q[5]); c.wavy=((z_=="worried")*k+(a=="worried")*(1-k))*(1-soon)
    if soon: Q=(Q[0],Q[1],Q[2]*(1-soon)+soon*(.10+.88*say),Q[3],Q[4],Q[5]*(1-soon))
    visage(fb,c,E,Q,say*soon,bl if z_!="shocked" or dt>.8 else 0,see); fb.done("face",c.head)
    # arms: they draw back, then grow to the new place while the fingers uncurl
    sh=c.sh; hx=lambda h_:(sh[0]+h_[0]*c.al,h_[1],sh[2]+h_[2]*c.al)+tuple(h_[3:]); ex=((c.skull.X+.10-sh[0])/c.al,-.30,(NECK[kd]+c.skull.zc-.14-sh[2])/c.al,6,.55,.25)
    def hands(m,pr,cl):
        L,R=POSE[m][:2]
        if cl: R=ex
        elif pr: up=.05 if m in("happy","proud","shocked") else -.05 if m in("sad","tired") else 0; two=pr in TWO; R=(.13,(-.62,-.74,-.62)[kd],(-.42,-.60,-.44)[kd]+up,-22,.34,0) if two else ((.40,.63,.42)[kd],-.58,(-.24,-.36,-.24)[kd]+up,8,.24,0); L=R if two else L
        return hx(L),hx(R)
    L0,R0=hands(a,had,called); L1,R1=hands(z_,held,call); Lh,Rh=mv(L0,L1,q),mv(R0,R1,q); shr=B0[3]+(B1[3]-B0[3])*W[1]
    if soon and held not in TWO: w=.5+.5*math.sin(t*3.9+sd); tk=hx((.50,-.46,-.12+.24*w,36-22*w,.26,.05+.2*(1-w))); Lh=mv(Lh,tk,.85*soon)
    top=J(AR((0,0,NECK[kd])))-AR((0,0,NECK[kd])); b=Sprig(); hs=[]; moved=[a!=z_ and not first,(a!=z_ or had!=held or called!=call) and not first]; gone=.34*hill(dt/.56)
    for s,h_,mo in((-1,Lh,moved[0]),(1,Rh,moved[1])):
        p=J(AR((s*sh[0],sh[1],sh[2])))+AR((0,0,shr)); w=AR((s*h_[0],h_[1],h_[2]))+top*.62+AR((.012*math.sin(t*1.3+sd+s),0,.012*math.sin(t*1.8+sd+s*2))); w=p+(w-p)*(1-(gone if mo else 0)); fist=min(1,h_[5]+(1.6*gone if mo else 0)); arm(b,c,p,w,h_[:5]+(fist,),s,bool(held) and s>0 and not call and held not in TWO,c.short,dt,t,sd,first,c.cuff); hs.append(w)
    limbs_low(b,c,look); b.done("limbs",c.root)
    if held: hold(c,held,hs,dt if held!=had and not first else 9.0,t,call)
    if z_=="shocked" and not first and dt<1.7: # one petal flies off
        u=dt; e=ease((1.7-u)/.35); m=Sprig(); top_=c.head.location+V((0,0,c.skull.zc+c.skull.Z)); pt=gm("petal",look.get("hatColor",S["pal"][1])); p=AR(top_)+AR((.18+.62*u+.05*math.sin(u*7),-.25-.15*u,.05+1.05*u-1.05*u*u)); an=2.2*u+.6*math.sin(5*u); m.leaves(field(p,(math.sin(an),-.25,math.cos(an)),(math.sin(u*4)*.5,-1,.3),.24*e*min(1,.4+u*5),.18*e*min(1,.4+u*5),0,.5,.3,shape="petal"),pt); m.done("flown",c.root)
TWO={"laptop","kitchen"}
def hold(c,kind,hs,dt,t,call):
    op=1 if dt>5 else spring(dt-.08,11,6.2); w=V(hs[1])
    if kind in TWO and not call: w=(V(hs[0])+V(hs[1]))/2+V((0,0,.03))
    if call: M=Matrix.Translation(w+V((-.06,-.07,-.10)))@Matrix.Rotation(RAD(-11),4,'Y')@Matrix.Rotation(RAD(30),4,'Z')
    else: M=Matrix.Translation(w+V((0,-.075,.075)))@Matrix.Rotation(RAD((0 if kind in TWO else -6)+1.8*math.sin(t*1.5)),4,'Y')@Matrix.Rotation(RAD(-6),4,'X')@Matrix.Rotation(RAD(26*(1-op)),4,'Y')@Matrix.Scale(max(.02,.30+.70*op)*(1.10 if kind not in TWO else 1.04),4)
    b=Sprig(); held_(b,kind,M,dt,t,call); b.done("prop",c.root)
# ---------- things of the trade that came alive ----------
class Fruit(Skull):
    """The body of a living object: turned from (half width, height) pairs, round or nearly square. Heights count from its middle."""
    def __init__(s,prof,flat,zc,e=1.0,soft=True): P=AR(curve(prof,6,False)) if soft else AR(prof); z=np.maximum.accumulate(P[:,1]+np.arange(len(P))*1e-6); m=(z[0]+z[-1])/2; s.zs=z-m; s.R=P[:,0]; s.X=float(s.R.max()); s.Y=s.X*flat; s.Z=float(z[-1]-z[0])/2; s.zc=zc+m; s.m=m; s.e=e; s.sq=s.kd=s.ribs=s.fruit=0
    def r(s,v): return np.interp(AR(v)*s.Z,s.zs,s.R)/s.X
    def body(s,T,m,n=44,rows_=30,front=False):
        """The skin with evenly spread points; front: seen as a leaf, its veins run over the front and over the back."""
        d=np.hypot(np.diff(s.R),np.diff(s.zs)); l=np.concatenate([[0],np.cumsum(d)]); v=np.interp(A(0,l[-1],rows_),l,s.zs)/s.Z; pw=lambda t:np.sign(t)*np.abs(t)**s.e; f=A(-PI,PI,2881); q=np.concatenate([[0],np.cumsum(np.hypot(np.diff(s.X*pw(np.sin(f))),np.diff(s.Y*pw(np.cos(f)))))])
        if not front: T.grid(s.raw(np.interp(A(0,q[-1],n,endpoint=False),q,f)[None],v[:,None]),m,True); return
        for a,b in((-PI/2,PI/2),(PI/2,PI*1.5)): g=A(a,b,n//2); P=s.raw(g[None],v[:,None]); T.grid(P,m,False,uv=np.stack([np.broadcast_to((np.sin(g)*(1 if a<0 else -1)+1)/2,P.shape[:2]),np.broadcast_to((v[:,None]+1)/2,P.shape[:2])],-1))
class Plate:
    """A flat front that is a little round, for bodies made of a thick board."""
    def __init__(s,X,Z,Y,zc,b=.05): s.X,s.Z,s.Y,s.zc,s.b=X,Z,Y,zc,b; s.kd=0
    def F(s,x,z,p=0): x,z=np.broadcast_arrays(AR(x),AR(z)); u,w=np.clip(x/s.X,-1,1),np.clip(z/s.Z,-1,1); n=unit(np.stack([.25*u,-np.ones_like(x),.25*w],-1)); return np.stack([x,-s.Y-s.b*(1-u*u)*(1-w*w),z+s.zc],-1)+n*AR(p)[...,None],n
def leafline(L,W,x=0,z=0,ang=0,n=9,shape="leaf"): v=A(0,1,n); h=PROF[shape](v)*W/2; a=RAD(ang); return [(x+u*math.cos(a)+w*math.sin(a),z-u*math.sin(a)+w*math.cos(a)) for u,w in list(zip(h,v*L))+list(zip(-h[::-1],v[::-1]*L))[1:-1]]
def patch(T,K,O,m,p=.010,ang=0):
    """A thin piece that lies close on a form; O is its outline seen from the front, from the middle of the form."""
    O=AR(O if area2(O)>0 else O[::-1]); c=O.mean(0); a=RAD(ang); R=AR([[math.cos(a),math.sin(a)],[-math.sin(a),math.cos(a)]]); u=AR([1e-3,.35,.7,.93,1.0,1.015])[:,None,None]; X=c+(O-c)[None]*u; q=(X-c)@R; lo,hi=q.min((0,1)),q.max((0,1)); T.grid(K.F(X[...,0],X[...,1],AR([p,p,p,p,p*.5,-.004])[:,None])[0],m,True,uv=(q-lo)/(hi-lo))
def ladybird(T,M,s=1,col="#D8342B"): T.ball((0,0,.035*s),(.060*s,.075*s,.052*s),gm("seed",col),M,n=(14,8)); T.ball((0,-.070*s,.028*s),(.036*s,.030*s,.030*s),gm("seed","#1A1512"),M,n=(10,7)); [T.ball((x*s,y*s,z*s),(.013*s,.013*s,.008*s),gm("seed","#1A1512"),M,n=(7,5)) for x,y,z in((-.032,.01,.074),(.032,.01,.074),(-.028,-.036,.068),(.028,-.036,.068),(0,.045,.070))]; T.pipe([(0,-.07*s,.086*s),(0,.07*s,.066*s)],.005*s,gm("seed","#1A1512"),M,5)
def thing(c,look):
    """The body is the head: something that grew in the garden, with a face, vines as arms and buds as shoes."""
    what=look["body"]; kd=c.kind; col=look.get("skin","#35B8EE"); a_=look.get("top2",S["pal"][2]); p0,p1=S["pal"][:2]; wx,wz=((1,1),(1.10,.93),(.95,1.05))[kd]; w_=lambda P:[(x*wx,z*wz) for x,z in P]; zc=.68; X=Sprig(); H=Foliage(8,5,kd==2 and what in("pot","box")); B=Foliage(8,5); G=[gm("leaf",g) for g in("#5E9E3E","#7DB343","#4C8A3C")]; D=dict(eye=.150,er=1.06,ex=.218,ez=.07,mz=-.195,mw=1.06,mh=.165,k=1.06); tr=gm("leaf",a_); K=None; at_=lambda x,z,p=.02:tuple(K.F(x,z,p)[0])
    if what=="drop":
        K=Fruit(w_([(.004,-.62),(.34,-.585),(.57,-.33),(.60,-.06),(.47,.24),(.27,.50),(.12,.74),(.05,.90),(.004,.93)]),.86,zc); K.body(X,gm("dew",col)); D.update(ez=.0,mz=-.255); m=gm("flat","#FFFFFF",.95); O=curve([(-.40,.02),(-.34,.21),(-.235,.355),(-.195,.33),(-.285,.19),(-.335,.02),(-.37,-.02)],3); patch(X,K,[(x*wx,z-K.m) for x,z in O],m,.006); patch(X,K,disc(.030,12,x=-.375*wx,z=-.115-K.m),m,.006); patch(X,K,curve([(.20*wx,-.505-K.m),(.36*wx,-.40-K.m),(.455*wx,-.24-K.m),(.42*wx,-.24-K.m),(.33*wx,-.36-K.m),(.19*wx,-.47-K.m)],3),gm("flat",tint(col,.60),.9),.005)
        top=zc+.90*wz; n=7; f=A(0,360,n,endpoint=False)+12; sow(H,K,f,.80,.50,.27,alt(G,n),lift=.42,bend=-.55,push=.0,late=rr(n,3),ph=f*.05); X.pipe(curve([(0,0,top-.10),(.01,0,top+.06),(.06,0,top+.19)],4,False),[.05,.045,.04,.036,.032,.030,.028,.026,.026],gm("vine","#6B8E3A")); tendril(X,(.06,0,top+.19),.070,gm("vine","#6B8E3A"),w=.022); [X.ball(at_(x*wx,z-K.m,.02),(r,)*3,gm("dew",tint(col,.25)),n=(12,8)) for x,z,r in((.46,.33,.060),(-.55,.20,.040),(.54,.16,.036))]
    if what=="keycap":
        R_=lambda q,y,dz=0:[(x*wx,y,z*wz+zc+dz) for x,z in rect(.70*q,.64*q,c=.17*q,k=5)]; X.grid(AR([R_(.02,.32),R_(.90,.32),R_(1.0,.26),R_(1.02,.0),R_(1.0,-.06)]),gm("bark",mix(BARK,a_,.35)),True); X.grid(AR([R_(1.0,-.06),R_(.985,-.10),R_(.86,-.335),R_(.83,-.365),R_(.79,-.375)]),gm("wood",shade(col,.12) if lum(col)>.75 else shade(col,.10)),True); K=Plate(.553*wx,.505*wz,.375,zc,.035); g=A(-1,1,13); xx,zz=np.meshgrid(g,g); e=1-.075*(xx**4*zz**4); X.grid(K.F(xx*e*.553*wx,zz*e*.505*wz,.0)[0],gm("wood",col)); D.update(ez=.01,mz=-.245,ex=.205); O=leafline(.20,.13,-.46*wx,.27*wz,28); patch(X,K,O,tr,.008,28); patch(X,K,disc(.024,10,x=.44*wx,z=-.38*wz),tr,.007)
        top=zc+.63*wz; H.add([(-.03,-.05,top),(.03,-.05,top),(0,-.02,top)],[(-.75,-.1,.62),(.75,-.1,.62),(.05,-.05,1)],[(-.5,-.6,.75),(.5,-.6,.75),(0,-1,.1)],[.42,.42,.34],[.22,.22,.17],[.1,.1,.0],-.35,.2,k=H.m([G[1],G[0],G[2]]),late=[.2,.5,.1]); X.ball((0,-.05,top-.01),(.10,.09,.05),gm("moss","#7CA04A"),n=(14,7)); [X.ball((x*wx,y,zc+z*wz),(r,r*.8,r*.6),gm("moss",g_),n=(12,7)) for x,y,z,r,g_ in((-.62,-.05,-.585,.13,"#7CA04A"),(-.45,-.11,-.62,.10,"#8FB35A"),(.60,-.07,-.60,.11,"#7CA04A"))]
    if what=="pot":
        K=Fruit(w_([(.004,-.62),(.36,-.62),(.415,-.55),(.475,-.20),(.545,.22),(.575,.36)]),.92,zc); K.body(X,gm("clay",col)); D.update(ez=.0,mz=-.255,ex=.205); m=gm("clay",tint(col,.10)); r=.575*wx; z0=zc+.36*wz; X.lathe([(r*.98,-.03),(r+.075,-.02),(r+.095,.02),(r+.09,.14),(r+.06,.17),(r-.01,.165),(r-.03,.09)],m,Matrix.Translation((0,0,z0)),n=40,sq=.92); X.lathe([(r,.10),(r*.5,.125),(.001,.13)],gm("soil","#4A3022"),Matrix.Translation((0,0,z0)),n=26,sq=.92); f=A(-150,150,15); q=K.P(f,(-.47-K.m*0)/K.Z,.004); X.pipe(np.stack([q[0][:,0],q[0][:,1],q[0][:,2]+.030*np.cos(np.arange(15)*PI)],-1),.013,gm("clay",tint(col,.55)))
        n=9; an=A(-1.15,1.15,n); L=np.where(np.abs(an)<.5,.88,.70); p=np.stack([np.sin(an)*.24,.05-.16*(np.arange(n)%2),0*an+z0+.12],-1); H.add(p,np.stack([np.sin(an)*.8,-.10-.10*(np.arange(n)%2),np.cos(an)],-1),np.stack([np.sin(an)*-.5,0*an-1,0*an+.55],-1),L,.30 if kd<2 else .42,-.05,-.55,.25,k=H.m(alt([G[0],G[1],G[2],G[1]],n)),ph=an*3,late=rr(n,2),shape=("leaf","heart","leaf")[kd]); [flower(B,X,(x,-.30,z0+.34+dz),(x*.6,-1,.35),.13,[gm("petal",q),gm("petal",tint(q,.25))]*3,gm("seed","#8A4B1E"),count=6) or X.pipe([(x*.6,-.12,z0+.10),(x*.9,-.22,z0+.24+dz),(x,-.28,z0+.33+dz)],.018,gm("vine","#6B8E3A")) for x,dz,q in((-.33,.03,p1),(.30,-.06,p0 if not green(p0) else "#F2F0E2"))]
    if what=="bottle":
        K=Fruit(w_([(.004,-.63),(.28,-.615),(.50,-.40),(.575,-.10),(.505,.18),(.33,.38),(.245,.50),(.255,.60),(.315,.74),(.275,.90),(.175,1.0),(.155,1.06)]),.92,zc); K.body(X,gm("skinny",col)); D.update(ez=.03-K.m,mz=-.225-K.m,ex=.205); z=zc+1.06*wz; X.lathe([(.150,-.02),(.185,.0),(.185,.05),(.150,.06),(.150,.20),(.125,.225),(.001,.225)],gm("wood","#C79A62"),Matrix.Translation((0,0,z)),n=20); X.lathe([(.172*wx,-.015),(.20,-.01),(.20,.035),(.160,.045)],gm("bark",BARK),Matrix.Translation((0,0,z)),n=20)
        r=.26*wx; [X.lathe([(r-.01,-.022),(r+.020,-.010),(r+.020,.010),(r-.01,.022)],gm("bark","#C8A268"),spot(0,0,zc+.52*wz+.034*(i-.5),ry=3*(1-2*i)),n=24,sq=.92) for i in(0,1)]; q=(.09,-r*.92-.04,zc+.50*wz); X.ball((q[0],q[1]-.01,q[2]-.07),(.050,.046,.050),gm("seed","#C4283A"),n=(12,8)); X.pipe([q,(q[0],q[1]-.01,q[2]-.05)],.007,gm("vine","#6B8E3A")); H.add([q,q,(-.05,q[1]+.02,q[2])],[(.85,-.35,-.25),(.25,-.3,-1),(-.9,-.35,-.10)],[(0,-1,.35)]*3,[.30,.24,.27],[.15,.12,.14],.1,-.25,k=H.m([G[1],G[0],G[2]]),rl=.5,rb=.6); n=16; f=A(0,360,n,endpoint=False); [sow(B,K,f+11*j,-.955+.075*j,.27,.27,alt([tr,gm("leaf",tint(a_,.14))],n),dir=180,lift=.12,bend=.05,push=.004+.012*(1-j),rl=.25,rb=.3,late=rr(n,4+j)) for j in(1,0)]
    if what=="bar":
        K=Fruit([(.004,-.50*wz),(.52*wx,-.50*wz),(.67*wx,-.455*wz),(.725*wx,-.33*wz),(.74*wx,.0),(.725*wx,.33*wz),(.67*wx,.455*wz),(.52*wx,.50*wz),(.004,.505*wz)],.50,zc-.08,e=.42); K.body(X,gm("wax",col),n=60); D.update(ez=.09,mz=-.155,ex=.215); f=A(-180,180,73); hi=np.where(np.arange(73)%2,-.60,-.54); P=[K.P(f,v,.014)[0] for v in(np.full(73,-.99),np.full(73,-.86),np.full(73,-.70),hi)]; X.grid(AR(P),gm("petal",a_) if lum(a_)>.35 else tr,uv=np.stack([np.broadcast_to((f/40)%1,(4,73)),np.broadcast_to(A(.2,.95,4)[:,None],(4,73))],-1)); q=K.P(f,-.77,.028)[0]; X.pipe(q,.013,gm("bark","#C8A268"),cap=False); flower(B,X,K.F(-.02,-.385*wz,.03)[0],(0,-1,0),.10,[gm("petal",p1),gm("petal",tint(p1,.3))]*3,gm("seed","#8A4B1E"),count=6)
        for i,(x,z,a) in enumerate(((-.56,.30,30),(-.47,.06,-50),(.57,.12,70),(.50,.34,-20),(.26,.40,100),(-.27,.41,-80))): patch(X,K,leafline(.15,.085,x*wx,z*wz,a,shape="petal"),gm("petal",(tint(col,.55),mix(col,BERRY,.45),mix(col,"#7DB343",.6))[i%3]),.007,a)
        for i,(x,z,r) in enumerate(((-.46,.46,.13),(-.20,.55,.18),(.13,.53,.15),(.40,.47,.17),(-.02,.80,.11),(.27,.77,.09),(-.36,.72,.07))): e=empty(c.n+"b%d"%i,c.head,(x*wx,-.06-.05*(i%3),zc-.08+z*wz)); c.swing.append((e,1.5,i*1.1)); Y=Sprig(); Y.ball((0,0,0),(r,r*.92,r),gm("dew","#DDF1F4"),n=(18,11)); Y.ball((-.38*r,-.78*r,.42*r),(.20*r,.10*r,.16*r),gm("flat","#FFFFFF",1.0),n=(9,6)); Y.done(c.n+"foam",e)
    if what=="box":
        K=Fruit([(.004,-.585*wz),(.60*wx,-.585*wz),(.635*wx,-.55*wz),(.635*wx,.50*wz),(.61*wx,.525*wz)],.80,zc-.03,e=.13,soft=False); K.body(X,gm("wood",col),n=56,rows_=26); D.update(ez=.05,mz=-.215,ex=.222); W_,Y_=.635*wx,.635*wx*.80; z0=zc-.03; dk=gm("bark",shade(warm(col,.5),.35)); [X.pipe([tuple(K.P(f,v,.004)[0]) for f in A(-180,180,61)],.010,dk,cap=False) for v in(-.36,.62)]; X.lathe([(.60*wx,.50*wz),(.50*wx,.40*wz),(.001,.38*wz)],gm("soil","#4A3022"),Matrix.Translation((0,0,z0)),n=30,sq=.80)
        tw=gm("bark","#C8A268"); [X.pipe([(x,y,z) for x,y,z in((q*.47*wx,-Y_-.012,z0-.58*wz),(q*.47*wx,-Y_-.026,z0-.1),(q*.47*wx,-Y_-.022,z0+.51*wz))],.017,tw) for q in(-1,1)]; [X.ball((x*wx,-Y_-.004,z0+z*wz),(.020,.012,.020),gm("gold","#8A6A3A"),n=(8,5)) for x in(-.57,.57) for z in(-.50,.44)]; patch(X,K,leafline(.24,.16,.46*wx,-.50*wz-K.m*0,-16),tr,.022,-16)
        gg=[gm("leaf",mix(x["col"],col,.12)) for x in G]; q=[(-1,0),(1,0)]; H.add([(-W_*.98,-.18,z0+.50*wz),(-W_*.98,.22,z0+.50*wz),(W_*.98,-.18,z0+.50*wz),(W_*.98,.22,z0+.50*wz)],[(-.75,-.10,.65),(-.7,.2,.7),(.75,-.10,.65),(.7,.2,.7)],[(-.6,-.4,-.8),(-.6,.2,-.8),(.6,-.4,-.8),(.6,.2,-.8)],.62,.50,-.10,.95,-.3,k=H.m([gg[0],gg[2],gg[1],gg[0]]),shape="petal",late=[.1,.4,.2,.5],rl=1.0,rb=.8); H.add([(-.33,.30,z0+.48*wz),(.0,.34,z0+.48*wz),(.33,.30,z0+.48*wz)],[(-.2,.10,1),(0,.12,1),(.2,.1,1)],[(0,-1,.2)]*3,[.66,.80,.66],.52,.0,-.35,.3,k=H.m([gg[2],gg[1],gg[2]]),shape="petal",late=[.3,.0,.3]); H.add([(-.30,-Y_*.96,z0+.50*wz),(.28,-Y_*.96,z0+.50*wz)],[(-.10,-.85,.30),(.10,-.85,.30)],[(0,-.3,-1)]*2,.36,.56,.0,.9,-.3,k=H.m([gg[1],gg[0]]),shape="petal",rl=.6,rb=.6); flower(B,X,(.0,.0,z0+.80*wz),(0,-1,.35),.20,[gm("petal",p1),gm("petal",tint(p1,.25))]*4,gm("seed","#8A4B1E"),count=8); X.pipe([(0,.10,z0+.40),(0,.06,z0+.78*wz)],.022,gm("vine","#6B8E3A"))
    if what=="bulb":
        K=Fruit(w_([(.004,-.50),(.235,-.50),(.27,-.40),(.40,-.20),(.56,.06),(.585,.28),(.49,.52),(.29,.665),(.004,.71)]),.90,zc+.0); K.body(X,gm("lamp",col)); D.update(ez=.20-K.m,mz=-.065-K.m,ex=.212); z=zc-.50*wz; b_=gm("bark",mix("#A87B4A",a_,.25)); [X.lathe([(.20-.022*i,-.042),(.265-.026*i,-.020),(.265-.026*i,.020),(.20-.022*i,.042)],b_,Matrix.Translation((0,0,z-.035-.072*i)),n=22) for i in range(3)]; O=curve([(-.37*wx,.24-K.m),(-.32*wx,.42-K.m),(-.21*wx,.535-K.m),(-.18*wx,.51-K.m),(-.265*wx,.40-K.m),(-.31*wx,.24-K.m)],3); patch(X,K,O,gm("flat","#FFFFFF",1.0),.006)
        n=15; an=np.radians(A(-112,112,n)); g=np.stack([np.sin(an),0*an,np.cos(an)],-1); C_=AR((0,.10,zc+.20*wz)); c.rays=1; [B.add(C_+g[j::2]*(.50*wx,.47*wx)[j]+AR((0,.05*j,0)),g[j::2],(0,-1,0),(.52,.56)[j],.25,.06,-.10,.25,k=B.m([gm("petal",p1),gm("petal",p0 if not green(p0) else tint(p1,.35))][j]),shape="petal",late=rr(len(an[j::2]),j+3),ph=an[j::2]*2,rl=.35,rb=.5) for j in(0,1)]
    if what=="leaf":
        K=Fruit(w_([(.004,-.66),(.20,-.63),(.47,-.42),(.585,-.10),(.55,.18),(.40,.46),(.23,.70),(.10,.90),(.004,1.04)]),.40,zc); K.body(X,gm("leaf",col,7.0),n=48,front=True); D.update(ez=.05-K.m,mz=-.205-K.m,ex=.212); X.pipe(curve([(0,.0,zc+.98*wz),(.03,-.01,zc+1.09*wz),(.11,-.02,zc+1.15*wz)],4,False),[.030,.028,.026,.024,.022,.021,.020,.019,.018],gm("vine",tint(col,.10))); tendril(X,(.11,-.02,zc+1.15*wz),.055,gm("vine",tint(col,.10)),w=.018); [X.ball(at_(x*wx,z-K.m,.018),(r,r*.6,r),gm("dew","#CDEBF2"),n=(12,8)) or X.ball(tuple(AR(at_(x*wx,z-K.m,.018))+AR((-.4*r,-.52*r,.4*r))),(r*.2,)*3,gm("flat","#FFFFFF",1.0),n=(6,5)) for x,z,r in((.36,.32,.055),(-.42,.24,.036),(.25,.52,.034),(-.36,-.36,.046))]
        ladybird(X,Matrix.Translation(at_(-.20*wx,.47-K.m,.0))@Matrix.Rotation(RAD(76),4,'X')@Matrix.Rotation(RAD(28),4,'Z'),1.15); n=2; H.add([(-.34*wx,.02,zc-.46*wz),(.34*wx,.02,zc-.46*wz)],[(-.9,-.1,.25),(.9,-.1,.25)],[(0,-1,.2)]*2,[.42,.38],.24,.05,-.3,k=H.m([gm("leaf",tint(col,.12)),gm("leaf",shade(col,.10))]),rl=.5)
    if what=="cup":
        K=Fruit(w_([(.004,-.62),(.31,-.62),(.35,-.57),(.40,-.45),(.50,-.10),(.575,.26),(.60,.46)]),.94,zc); K.body(X,gm("clay",col)); D.update(ez=.09-K.m,mz=-.165-K.m,ex=.212); z0=zc+.46*wz; r=.60*wx; X.lathe([(r-.005,-.05),(r+.030,-.035),(r+.040,.0),(r+.022,.035),(r-.015,.042),(r-.045,.02),(r-.06,-.04)],gm("clay",tint(col,.10)),Matrix.Translation((0,0,z0)),n=40,sq=.94); X.lathe([(r-.04,-.045),(.001,-.040)],gm("honey","#B8672B"),Matrix.Translation((0,0,z0)),n=30,sq=.94); [X.pipe([tuple(K.P(f,v,.002)[0]) for f in A(-180,180,61)],.012,gm("clay",shade(warm(col,.2),.05)),cap=False) for v in(.70,.78)]
        n=15; f=A(0,360,n,endpoint=False); [sow(B,K,f+12*j,-.93+.16*j,.30,.24,alt([tr,gm("leaf",tint(a_,.16))],n),dir=180,lift=.16,bend=.05,push=.004+.012*(1-j),rl=.25,rb=.3,late=rr(n,4+j)) for j in(1,0)]; flower(B,X,(.24,-.18,z0+.01),(0,-.6,1),.13,[gm("petal","#FFF6E4")]*6,gm("seed","#F2B632"),count=6)
        for i,(x,h) in enumerate(((-.24,.36),(.02,.50),(.26,.34))): e=empty(c.n+"s%d"%i,c.head,(x,.0,z0-.02)); c.swing.append((e,2.2,i*1.3)); Y=Sprig(); m=gm("wax","#F4F6EC"); q=(1,-1,1)[i]; Y.pipe(curve([(0,0,0),(.05*q,0,h*.30),(-.03*q,0,h*.65),(.01*q,0,h)],4,False),[.034*(.55+.45*math.sin(PI*(.15+.8*j/12))) for j in range(13)],m); tendril(Y,(.01*q,0,h),.060,m,w=.022,q=q); Y.done(c.n+"steam",e)
    if not isinstance(K,Plate): D["ez"]=D["ez"] if what!="pot" else D["ez"]-K.m; D["mz"]=D["mz"] if what!="pot" else D["mz"]-K.m
    cr,_,cb=[int(col[i:i+2],16) for i in(1,3,5)]; ch=gm("wax",mix(tint(col,.35),"#FF6F9C",.62) if cb>cr+20 else mix(col,BLUSH,.46 if lum(col)<.85 else .34)); [patch(X,K,disc(.072,16,.060,x=q*(D["ex"]+.150),z=D["mz"]+.075),ch,.006) for q in(-1,1)]; c.skull=K; c.face=D; c.hip=.56; c.head.location=(0,0,c.hip); X.done(c.n+"thing",c.head); c.hairs+=[(H.grow(c.n+"leaf",c.head),1.0),(B.grow(c.n+"petal",c.head),.7)]; c.eyes=eyeframes(K,D)
    c.browc=look.get("brow","#17120F") if lum(col)>.16 else "#F4EFE4"; c.browc=mix(c.browc,"#2E4A1E",.35) if lum(c.browc)<.3 else c.browc; c.lidc=mix(shade(col,.10),"#7DB343",.18); c.lowc=mix(col,BLUSH,.14); c.lipc=look.get("lip") or(mix(shade(col,.25),"#9A2F35",.45) if cb<=cr+20 else mix(shade(col,.30),"#7A1E55",.55)); c.eyec=mix(look.get("eye","#17120F"),"#6B3514",.42); c.eyez=c.hip+K.zc+D["ez"]
    c.vine=gm("vine" if kd<2 else "bark",a_ if kd<2 else mix(a_,BARK,.35)); c.sleeve=c.cuff=None; c.short=True; hc=tint(mix(a_,p0,.62),.16) if lum(a_)<.36 else a_; c.hand=gm("leaf",hc,5.0); c.hand2=gm("leaf",tint(hc,.10),5.0); c.leaflet=gm("leaf","#7DB343"); c.al=.90; wd={"leaf":.44,"drop":.53,"bulb":.40,"bottle":.53,"cup":.47,"pot":.49,"box":.63,"bar":.72,"keycap":.70}[what]*wx; c.sh=(wd,-.06,c.hip+zc-(.16 if what!="bar" else .24)); return c
def act_thing(o,t,c,now,was,dt,first,a,z_,say,soon):
    look=o["look"]; sd=o["seed"]; K,D=c.skull,c.face; mv=lambda A_,B_,k:tuple(x+(y-x)*k for x,y in zip(A_,B_)); q=spring(dt-.05,9.5,5.4); k=ease((dt-.10)/.17); held,had,call,called=holding(now,was,first); bl=winks(o,t,dt,first); hip=c.hip
    B0,B1,H0,H1=POSE[a][2],POSE[z_][2],POSE[a][3],POSE[z_][3]; w0,w1=spring(dt,8.5,4.8),spring(dt-.07,8.5,4.6); dip=hill(dt/.50); up=-1 if z_=="shocked" else 1; gr=(B0[0]+(B1[0]-B0[0])*w0)*.85-.055*dip*up+.008*math.sin(t*1.9+sd)+.018*say; lean=(B0[1]+(B1[1]-B0[1])*w1)*.62+3*dip*up-1.5*say+(H0[0]+(H1[0]-H0[0])*w1)*.18; side=(B0[2]+(B1[2]-B0[2])*w1)*.8+(H0[1]+(H1[1]-H0[1])*w1)*.55+1.5*math.sin(t*1.25+sd)+.5*math.sin(t*2.7+sd); down=ease((dt-.30)/.25)*(1-ease((dt-1.30)/.35))*(1-soon) if held and not call and not first else 0; yaw=(H0[2]+(H1[2]-H0[2])*w1)+o.get("face",0)+8*down
    x,y,_=o["at"]; c.root.location=(x,y,step(c)); c.root.rotation_euler=(0,0,RAD(o["turn"])); lift=.10*max(0,gr)+.45*min(0,gr); c.head.location=(0,0,hip+lift); c.head.rotation_euler=(RAD(lean+3*down),RAD(side),RAD(yaw*.8)); c.head.scale=(1-.45*gr,1-.45*gr,1+gr); R=c.head.rotation_euler.to_matrix(); J=lambda P:tuple(AR(R@V((P[0]*(1-.45*gr),P[1]*(1-.45*gr),(P[2]-hip)*(1+gr))))+AR((0,0,hip+lift)))
    O0,O1=OPEN[a],OPEN[z_]; ta=lambda O,k_:(O[0]*k_+.10*say*k_,O[1]*k_); d_=dt if not first else 9
    for F_,k_ in c.hairs: F_.pose(ta(O0,k_),ta(O1,k_),d_-.05,t,sd+1)
    for ob,am,ph in c.swing: ob.rotation_euler=(RAD(2.4*am*math.sin(t*2.2+ph+sd)),RAD(-.9*side*am*.4+3.0*am*math.sin(t*1.6+ph)-6*am*((w0-1) if not first else 0)),0); ob.scale=(1+.03*math.sin(t*2.6+ph),)*3
    fb=Sprig(); see=(.030*down+(.024 if o.get("face",0)>0 else -.024 if o.get("face",0)<0 else 0)+.010*math.sin(t*.8+sd),-.040*down); E=mv(MOOD[a],MOOD[z_],k); Q=mv(MOUTH[a],MOUTH[z_],k); Q=Q[:4]+(MOUTH[z_][4] if k>.5 else MOUTH[a][4],Q[5]); c.wavy=((z_=="worried")*k+(a=="worried")*(1-k))*(1-soon)
    if soon: Q=(Q[0],Q[1],Q[2]*(1-soon)+soon*(.10+.88*say),Q[3],Q[4],Q[5]*(1-soon))
    visage(fb,c,E,Q,say*soon,bl if z_!="shocked" or dt>.8 else 0,see); fb.done("face",c.head)
    sh=c.sh; hx=lambda h_:(sh[0]+h_[0]*c.al,h_[1]-.10,sh[2]+h_[2]*c.al)+tuple(h_[3:]); zm=hip+K.zc+D["mz"]
    def hands(m,pr,cl):
        L,R_=[hx(h_) for h_ in POSE[m][:2]]
        if m=="worried": L,R_=(.20,-K.Y-.20,zm-.36,-62,.30,.35),(.15,-K.Y-.27,zm-.24,-44,.32,.35)
        if cl: R_=(K.X+.10,-.24,c.eyez-.20,6,.52,.25)
        elif pr: u=.05 if m in("happy","proud","shocked") else -.05 if m in("sad","tired") else 0; R_=(.12,-K.Y-.30,zm-.62+u,-22,.34,0) if pr in TWO else (max(.80,K.X+.20),-K.Y-.16,1.02+u,8,.24,0); L=R_ if pr in TWO else L
        return L,R_
    L0,R0=hands(a,had,called); L1,R1=hands(z_,held,call); Lh,Rh=mv(L0,L1,q),mv(R0,R1,q)
    if soon and held not in TWO: w=.5+.5*math.sin(t*3.9+sd); Lh=mv(Lh,(sh[0]+.42,-.52,sh[2]+.02+.24*w,36-22*w,.26,.05),.85*soon)
    b=Sprig(); hs=[]; gone=.34*hill(dt/.56); mo=(a!=z_ and not first,(a!=z_ or had!=held or called!=call) and not first)
    for s,h_,m_ in((-1,Lh,mo[0]),(1,Rh,mo[1])): p=AR(J((s*sh[0],sh[1],sh[2]))); w=AR((s*h_[0]+.012*math.sin(t*1.3+sd+s),h_[1],h_[2]+lift*.5+.012*math.sin(t*1.8+sd+s*2))); w=p+(w-p)*(1-(gone if m_ else 0)); arm(b,c,p,w,h_[:5]+(min(1,h_[5]+(1.6*gone if m_ else 0)),),s,bool(held) and s>0 and not call and held not in TWO,True,dt,t,sd,first,None); hs.append(w)
    sc=look.get("shoe","#FFFFFF"); m=gm("petal",sc); m2=gm("petal",shade(sc,.10))
    for s in(-1,1):
        u=A(0,1,9)[:,None]; h=AR(J((s*.20,0,hip+.10))); f=AR((s*.225,-.03,.15)); kn=(h+f)/2+AR((s*(.05-.5*min(0,lift)),-.05,0)); b.pipe((1-u)**2*h+2*u*(1-u)*kn+u*u*f,.052 if c.kind<2 else .044,c.vine,n=9); b.ball((s*.225,-.075,.085),(.128,.185,.085),gm("wax",sc),None,(.85,1),(20,11)); b.leaves(field([(s*.225+x,.035,.125) for x in(-.05,.05,0)],[(-.42,-.85,.12),(.42,-.85,.12),(0,-1,.10)],[(-.35,-.15,1),(.35,-.15,1),(0,-.2,1)],[.235,.235,.265],[.16,.16,.17],.12,-1.15,-.35,shape="petal",R=8),[m2,m2,m]); b.lathe([(.075,.0),(.070,.04),(.050,.07)],gm("leaf","#7DB343"),Matrix.Translation((s*.225,-.02,.15)),n=12)
    b.done("limbs",c.root)
    if held: hold(c,held,hs,dt if held!=had and not first else 9.0,t,call)
# ---------- things in a hand: they stand on the hand, 0 is the grip ----------
INK="#3B2A1E"; PAPER="#FFFBEF"
def rupee(b,x,z,h,w,m,M,push):
    L=lambda P:b.line(P,w,m,M,push,5); L([(x-.34*h,z+.5*h),(x+.36*h,z+.5*h)]); L([(x-.34*h,z+.22*h),(x+.36*h,z+.22*h)]); L(curve([(x-.30*h,z+.5*h),(x+.02*h,z+.46*h),(x+.12*h,z+.22*h),(x+.0*h,z-.02*h),(x-.30*h,z-.06*h)],3,False)); L([(x-.30*h,z-.06*h),(x+.20*h,z-.52*h)])
def tick(b,x,z,h,w,m,M,push): b.line(curve([(x-.42*h,z),(x-.08*h,z-.34*h),(x+.50*h,z+.46*h)],3,False),w,m,M,push)
def padlock(b,M,k,col="#D92F2B",z=0,open_=0):
    """A lock like a ripe berry with a twig as its bow."""
    N=M@Matrix.Translation((0,-.05,z))@Matrix.Scale(k,4); h=.215; b.pipe(curve([(-.085,0,h-.02),(-.088,0,h+.09),(-.050,0,h+.165),(0,0,h+.182),(.050,0,h+.165),(.088,0,h+.09),(.085,0,h-.02)],4,False),.0225,gm("bark","#C9A15F"),N,8); b.ball((0,0,.115),(.160,.075,.125),gm("seed",col),N,(.62,.55),(26,15)); b.ball((0,-.066,.135),(.030,.018,.030),gm("seed","#4A0E10"),N,n=(12,7)); b.pipe([(0,-.070,.125),(0,-.068,.072)],.0135,gm("seed","#4A0E10"),N,7); b.ball((-.085,-.062,.182),(.032,.012,.016),gm("flat","#FFFFFF",.9),N,n=(9,5)); b.leaves(field([(.075,-.01,h+.005)],[(.85,-.35,.45)],[(-.2,-1,.4)],.13,.070,.0,.3,.2),gm("leaf","#6DA83E"),1.0,N)
def arcs(b,M,x,z,r0,t,m,m2,q=1,wide=34,n=3,w=.030,dep=.03,sp=1.15):
    """Sound that spreads: curved tendrils that come and go."""
    for i in range(n):
        f=(t*sp+i/n)%1; h=math.sin(PI*f); r=r0+.17*f
        if h>.06: b.pipe([(x+q*r*math.cos(RAD(a)),-dep,z+r*math.sin(RAD(a))*1.1) for a in A(-wide,wide,9)],[w*.5*h*(.45+.55*math.sin(PI*(.08+.84*j/8))) for j in range(9)],m if i%2 else m2,M,7)
def held_(b,kind,M,dt,t,call=False):
    p0,p1,p2=S["pal"][:3]; acc=gm("petal",p0) if not green(p0) else gm("leaf",p0,5.0); a_=gm("wax",p0); hi=gm("wax",p1); dk=gm("wax",p2); w=gm("wax",PAPER); row=gm("wax","#D9CFB6"); ink=gm("wax",INK); gn=gm("wax","#3F9B45"); red=gm("seed","#D92F2B"); g=gm("gold","#E8AE3C"); wd=gm("wood","#C99A62"); bk=gm("bark",BARK); lf=gm("leaf","#6DA83E"); l2=gm("leaf","#8CBF4B"); lit=gm("glow","#FFFDF4",.50); vn=gm("vine","#6B8E3A")
    grow=lambda i,a=.20,k=.09:1.0 if dt>5 else max(.02,spring(dt-a-k*i,11,6.5)); C=lambda P,m,push=0,th=.012,**q:b.slab(P,th,m,M,push=push,**{"b":min(.010,th*.6),**q}); L=lambda P,w_,m,push:b.line(P,w_,m,M,push); F=lambda x,z,ang,l,wd_,m,push=.02,shape="leaf",**q:b.leaves(field([(x,-push,z)],[(math.sin(RAD(ang)),-.10,math.cos(RAD(ang)))],[(0,-1,.05)],l,wd_,0,.10,.18,shape=shape,**q),m,1.0,M)
    if kind in("phone","ring","chat","lockphone"):
        O=rect(.190,.340,0,.340,c=.055)
        if call: C(O,a_,0,th=.055,b=.018); C(rect(.050,.085,-.080,.530,c=.040),ink,.055,th=.012); [C(disc(.027,12,x=-.080,z=.530+.036*q),g,.067,th=.008) for q in(-1,1)]; F(.0,.14,0,.30,.17,l2 if not green(p0) else gm("leaf",tint(p0,.45)),.060); return
        C(O,wd,0,th=.050,b=.016); C(rect(.163,.305,0,.340,c=.030),lit,.050,th=.005); [b.leaves(field([(q*.10,-.01,.675)],[(q*.6,-.05,.8)],[(-q*.3,-1,.2)],.12,.066,0,.3,.2,R=5),l2,1.0,M) for q in(1,)]
        if kind=="phone":
            C(rect(.163,.045,0,.600,c=.028),a_,.055,th=.007); C(rect(.128*grow(0),.090*grow(0),0,.440,c=.04),hi,.055,th=.016); F(-.0,.375,0,.13*grow(0),.085*grow(0),acc,.080); [C(rect((.125-.03*(i%2))*grow(i+1),.014,-.03*(i%2),.300-.060*i,c=.012),row,.055,th=.008) for i in range(3)]; C(rect(.080*grow(3),.030,0,.108,c=.028),a_,.055,th=.016)
        if kind=="ring": C(disc(.110,22,x=0,z=.430),gn,.055,th=.026,b=.014); L(curve([(-.050,.475),(-.040,.425),(.0,.385),(.052,.372)],4,False),.034,w,.088); [b.ball((q*.050-.0,-.088,z),(.022,.012,.022),w,M,n=(9,6)) for q,z in((-1,.478),(1.04,.374))]; [C(disc(.040,14,x=q*.080,z=.150),m,.055,th=.018) for q,m in((-1,red),(1,gn))]; arcs(b,M,.10,.42,.13,t,hi,acc,1); arcs(b,M,-.10,.42,.13,t,hi,acc,-1)
        if kind=="chat":
            C(rect(.163,.045,0,.600,c=.028),gn,.055,th=.007); [C(rect(u*grow(i),.036,q*(.145-u*grow(i)),z,c=.030),row if q<0 else gm("wax","#BFE0A2"),.055,th=.012) for i,(q,z,u) in enumerate(((-1,.500,.095),(1,.405,.085),(-1,.310,.100)))]
            k=grow(3); C([(.155+(x-.155)*k,.225+(z-.225)*k) for x,z in rect(.185,.125,.165,.225,c=.085,k=6)],gn,.085,th=.030,b=.014); C([(.155+(x-.155)*k,.225+(z-.225)*k) for x,z in((.02,.13),(.12,.11),(.005,.025))],gn,.088,th=.020); [b.ball((.155+(-.075+.085*j)*k,-.120,.228),(.024*k,.012,.024*k),w,M,n=(10,6)) for j in range(3)]
        if kind=="lockphone": C(rect(.163,.045,0,.600,c=.028),red,.055,th=.007); [C(rect(.120,.012,0,.17-.05*i,c=.011),row,.055,th=.006) for i in range(2)]; padlock(b,M@Matrix.Translation((0,-.055,0)),1.10*grow(0),z=.25+.10*(1-grow(0)))
    elif kind=="laptop":
        Q=M@spot(0,-.03,.03,rx=20); b.slab(rect(.385,.018,0,0,c=.017),.42,wd,Q@Matrix.Translation((0,.21,0)),b=.012); [b.slab(rect(.30,.005,0,.020,c=.004),.030,ink,Q@Matrix.Translation((0,-.02-.055*i+.06,0)),b=.003) for i in range(3)]; Q=M@spot(0,.14,.10,rx=-9); b.slab(rect(.385,.255,0,.255,c=.045),.030,wd,Q,b=.012); b.slab(rect(.345,.215,0,.262,c=.022),.005,lit,Q,push=.030); b.slab(rect(.345,.032,0,.445,c=.018),.007,a_,Q,push=.035); b.leaves(field([(.32,-.02,.505)],[(.5,-.05,.85)],[(-.3,-1,.2)],.13,.07,0,.3,.2,R=5),l2,1.0,Q)
        for i in range(3): h=(.10+.075*i)*grow(i); x=-.045+.115*i; b.pipe([(x,-.044,.082),(x,-.044,.082+h*.8)],.012,vn,Q,6); b.leaves(field([(x,-.050,.082+h*.35)]*2,[(-.8,-.2,.6),(.8,-.2,.6)],[(0,-1,.1)]*2,.07*grow(i),.038,0,.2,.2,R=5),l2,1.0,Q); b.ball((x,-.050,.082+h),(.034,.016,.034),(hi,hi,a_)[i],Q,n=(12,7))
        [b.slab(rect(.075-.015*(i%2),.010,-.215,.365-.058*i,c=.009),.006,row,Q,push=.035) for i in range(4)]
    elif kind in("paper","form","report"):
        n=9; wob=lambda i,k:.006*math.sin(i*2.7+k); O=[(-.23+wob(i,0),.0+.62*i/n) for i in range(n+1)]+[(-.23+.46*i/n,.62+wob(i,1)) for i in range(1,n)]+[(.23+wob(i,2),.62-.62*i/n) for i in range(n+1)]+[(.23-.46*i/n,wob(i,3)) for i in range(1,n)]; C(O,gm("paper","#FFF8E6"),0,th=.016,b=.004)
        if kind=="paper": C(rect(.125,.034,-.050,.535,c=.030),a_,.016,th=.012); F(.115,.490,18,.12,.072,l2,.024); [C(rect((.165-.045*(i%3==2))*grow(i,.12,.06),.012,-.045*(i%3==2),.430-.054*i,c=.011),gm("wax","#9C8C72"),.016,th=.005) for i in range(6)]; L(curve([(.02,.075),(.05,.115),(.075,.065),(.105,.105),(.13,.075),(.18,.095)],4,False),.014,dk,.024)
        if kind=="form":
            C(rect(.262,.340,0,.310,c=.04),wd,-.030,th=.028); C(rect(.085,.034,0,.620,c=.030),g,.016,th=.030)
            for i in range(3): z=.465-.130*i; b.frame(rect(.040,.040,-.150,z,c=.012),rect(.028,.028,-.150,z,c=.008),.012,dk,M,.004,push=.016); C(rect(.098,.012,.040,z,c=.011),gm("wax","#9C8C72"),.016,th=.005); k=grow(i,.3,.16); tick(b,-.142,z+.006,.105*k,.026,gn,M,.040) if k>.05 else None
            C(rect(.085,.028,.110,.062,c=.026),a_,.016,th=.014)
        if kind=="report": # a slice of an orange as the round chart, stems as bars
            C(rect(.23,.045,0,.545,c=.02),a_,.016,th=.008); C(disc(.112,26,x=-.095,z=.335),gm("seed","#F28C28"),.016,th=.020); C(disc(.098,26,x=-.095,z=.335),gm("wax","#FFE9C0"),.036,th=.004); ns=8; k=min(1,grow(0)); [C([(-.095+.016*math.sin(a),.335+.016*math.cos(a))]+[(-.095+.088*math.sin(a+u),.335+.088*math.cos(a+u)) for u in A(-.33,.33,5)],gm("seed","#F7A23B") if i<5 else gm("seed","#7DB343"),.040,th=.012 if i<5 else .024,b=.006) for i,a in enumerate([2*PI*(i+.5)/ns for i in range(ns)]) if i<ns*k]; [C(rect((.052+.012*i)*grow(i),.013,.115,.395-.055*i,c=.012),gm("wax","#9C8C72"),.016,th=.005) for i in range(3)]
            for i in range(5): h=(.055+.036*i)*grow(i+1); x=-.155+.077*i; b.pipe([(x,-.034,.045),(x,-.034,.045+h)],.017,(gn,a_)[i==4],M,7); b.leaves(field([(x,-.034,.045+h)],[(.45,-.1,.9)],[(0,-1,.1)],.060,.034,0,.2,.2,R=5),l2,1.0,M)
    elif kind=="mail":
        k=min(1.05,grow(0,.05)); C(rect(.255,.170,0,.175+.13*k,c=.02),gm("paper","#FFFBEF"),-.012,th=.012); C(rect(.175,.018,-.03,.445+.02*k,c=.016),row,.0,th=.006); e_=gm("paper",tint(p1,.10)); C([(-.31,.02),(-.29,0),(.29,0),(.31,.02),(.31,.355),(.155,.262),(0,.170),(-.155,.262),(-.31,.355)],e_,.012,th=.020); C([(-.305,.004),(0,.222),(.305,.004)],gm("paper",tint(p1,.32)),.032,th=.014); C([(-.31,.36),(.31,.36),(.02,.60),(-.02,.60)],gm("paper",shade(p1,.12)),-.030,th=.012); C(disc(.055,16,x=0,z=.165),gm("seed",mix(p0,"#C0263A",.35) if not green(p0) else p0),.046,th=.018); F(0,.135,0,.070,.045,l2,.072)
        b.ball((.285,-.065,.385),(.072,.036,.072),red,M,n=(18,11)); L([(.285,.418),(.285,.380)],.020,w,.103); b.ball((.285,-.103,.352),(.012,.008,.012),w,M,n=(8,5))
    elif kind=="book":
        cv=gm("wax",p0); C(rect(.225,.305,0,.305,c=.03),cv,0,th=.018); C(rect(.205,.288,.014,.305,c=.012),gm("paper","#FFF6DF"),.016,th=.056); C(rect(.225,.305,0,.305,c=.03),cv,.070,th=.020); C(rect(.022,.303,-.190,.305,c=.012),gm("wax",shade(p0,.28)),.090,th=.007); b.frame(rect(.150,.225,.025,.305,c=.05),rect(.138,.213,.025,.305,c=.042),.006,hi,M,.003,push=.090); F(.025,.17,0,.28,.155,l2 if not green(p0) else gm("leaf",tint(p0,.5)),.098); b.leaves(field([(.15,-.05,-.055)],[(0,0,1)],[(0,-1,0)],.10,.05,0,0,0,shape="blade"),hi,1.0,M@Matrix.Translation((.15,-.05,-.055))@Matrix.Rotation(PI,4,'Y')@Matrix.Translation((-.15,.05,.055))); C(rect(.018,.030,.15,.0,c=.006),hi,.050,th=.008)
    elif kind=="key": # its bow is a clover leaf
        for x,z,r in((0,.625,.098),(-.105,.480,.098),(.105,.480,.098)): b.pipe([(x+r*math.cos(a),-.02,z+r*math.sin(a)) for a in A(0,2*PI,21)],.032,g,M,9,cap=False)
        b.pipe([(0,-.02,.52),(0,-.02,-.04)],.034,g,M,10); b.ball((0,-.02,.515),(.052,.044,.052),g,M,n=(14,9)); b.ball((0,-.02,.385),(.050,.044,.022),g,M,n=(14,8)); [b.slab(rect(l,.026,l,z,c=.010),.045,g,M@Matrix.Translation((.02,0,0)),b=.010) for l,z in((.062,.005),(.045,.085),(.054,.155))]; q=.05*math.sin(t*2.1); b.pipe([(.01,-.055,.40),(.06+q*.4,-.075,.32),(.085+q,-.075,.23)],.008,vn,M,6); b.leaves(field([(.085+q,-.078,.235)],[(.25+q*2,-.1,-1)],[(0,-1,0)],.20,.12,0,.15,.2),acc,1.0,M)
    elif kind=="lock": padlock(b,M,1.62)
    elif kind=="money":
        for i,a in enumerate((-21,0,21)): Q=M@Matrix.Rotation(RAD(a),4,'Y')@Matrix.Translation((0,-.022*i,.02)); b.slab(rect(.152,.290,0,.300,c=.03),.014,gm("wax",("#4C8F3E","#6BAA4A","#5B9C44")[i]),Q,b=.005); b.frame(rect(.128,.262,0,.300,c=.03),rect(.118,.252,0,.300,c=.026),.004,gm("wax","#D6EBB4"),Q,.002,push=.014); b.slab(disc(.082,20,x=0,z=.300),.006,gm("wax","#EAF5D2"),Q,push=.014,b=.003); [b.leaves(field([(0,-.020,.300+q*.110)],[(0,-.05,q)],[(0,-1,0)],.105,.060,0,0,.1,R=5),gm("leaf","#BFDC8C"),1.0,Q) for q in(-1,1)]; rupee(b,0,.300,.100,.018,gm("wax","#2F6B2A"),Q,.026) if i==2 else None
        C(disc(.110,26,x=.17,z=.105),g,.075,th=.030,b=.012); b.frame(disc(.090,26,x=.17,z=.105),disc(.080,26,x=.17,z=.105),.006,gm("gold","#B9822A"),M,.003,push=.104); rupee(b,.17,.105,.110,.022,gm("wax","#7A4A12"),M,.108)
    elif kind in("house","shop","kitchen"):
        b.lathe([(.001,-.012),(.30,-.010),(.33,.010),(.30,.032),(.001,.036)],gm("moss","#7CA04A",22),M@spot(0,-.02,0),n=26,sq=.62); wl=gm("clay","#FBEFD6")
        if kind=="house": # a mushroom one can live in
            b.lathe([(.205,.03),(.218,.10),(.205,.24),(.190,.33)],wl,M@spot(0,0,0),n=26,sq=.80); cp=gm("skinny",p0 if not green(p0) else "#D8402F"); b.lathe([(.190,.300),(.345,.275),(.372,.300),(.350,.375),(.265,.480),(.140,.555),(.001,.580)],cp,M,n=32,soft=.03,sq=.84); b.lathe([(.350,.285),(.19,.305)],gm("petal","#FFF3DC"),M,n=32,sq=.84); [b.ball((.36*math.sin(RAD(f))*c_,-.30*math.cos(RAD(f))*c_,z),(r,r*.45,r),w,M,n=(12,7)) for f,c_,z,r in((-38,.90,.395,.048),(6,.80,.445,.056),(48,.90,.390,.042),(-8,.50,.540,.034),(-72,.93,.360,.036),(24,.98,.325,.026))]
            C(rect(.055,.075,-.075,.120,c=.054,k=6),wd,.165,th=.016); b.ball((-.043,-.186,.115),(.011,)*3,g,M,n=(7,5)); C(disc(.056,18,x=.085,z=.185),lit,.158,th=.010); b.frame(disc(.066,18,x=.085,z=.185),disc(.052,18,x=.085,z=.185),.018,wd,M,.005,push=.158); L([(.085,.130),(.085,.240)],.011,wd,.176); L([(.030,.185),(.140,.185)],.011,wd,.176); b.pipe([(.15,.03,.46),(.155,.03,.62)],.034,wl,M,10); b.leaves(field([(-.17,-.16,.03),(.19,-.15,.03),(.15,-.17,.03)],[(-.5,-.2,.8),(.5,-.2,.8),(.0,-.3,.9)],[(0,-1,.2)]*3,.11,.055,0,.3,.2,R=5),[lf,l2,lf],1.0,M)
        if kind=="shop": # a stall under big petals
            C(rect(.255,.20,0,.235,c=.02),wl,-.09,th=.03); [b.pipe([(q*.255,y,.03),(q*.26,y,.47)],.019,bk,M,7) for q in(-1,1) for y in(-.16,.06)]; b.slab(rect(.285,.085,0,.115,c=.012),.05,wd,M@Matrix.Translation((0,-.13,0)),b=.008); b.slab(rect(.300,.014,0,.208,c=.012),.10,gm("wood","#A8683A"),M@Matrix.Translation((0,-.105,0)),b=.006); n=7; b.leaves(field([(x,.0,.525) for x in A(-.255,.255,n)],[(0,-.86,-.42)]*n,[(0,-.42,.86)]*n,.345,.115,0,-.35,-.25,shape="petal",R=7),alt([gm("petal",p0),gm("petal","#FFF6E4"),gm("petal",p1),gm("petal","#FFF6E4")],n),1.0,M); b.pipe([(-.30,.0,.53),(.30,.0,.53)],.022,bk,M,7)
            [b.ball((-.17+.085*i,-.19,.248),(.038,)*3,(red,gm("seed","#F2B632"),gm("seed","#6DA83E"))[i%3],M,n=(10,7)) for i in range(5)]; C(rect(.13,.045,0,.585,c=.040),hi,-.02,th=.03); F(0,.550,0,.085,.055,lf,.016)
        if kind=="kitchen":
            b.slab(rect(.355,.265,0,.300,c=.03),.02,gm("clay",tint(p1,.50)),M@Matrix.Translation((0,.14,0)),b=.008); b.slab(rect(.335,.100,0,.125,c=.02),.21,a_,M@Matrix.Translation((0,.12,0)),b=.012); b.slab(rect(.355,.015,0,.238,c=.013),.25,wd,M@Matrix.Translation((0,.13,0)),b=.006); [C(rect(.092,.074,-.215+.215*i,.120,c=.02),gm("wax",tint(p0,.18)),.090,th=.012) or b.ball((-.215+.215*i,-.108,.165),(.014,)*3,g,M,n=(8,6)) for i in range(3)]
            [b.slab(rect(.100,.075,x,.480,c=.018),.13,a_,M@Matrix.Translation((0,.12,0)),b=.010) for x in(-.225,.240)]; b.lathe([(.105,.385),(.100,.41),(.050,.50),(.042,.56)],g,M@spot(.01,.03,0),n=18); b.lathe([(.055,.255),(.070,.275),(.068,.33),(.050,.335)],gm("clay","#C96F45"),M@spot(.01,-.02,0),n=18); b.pipe([(.06,-.02,.31),(.13,-.04,.33)],.012,bk,M,6); b.pipe(curve([(.225,.02,.25),(.225,.02,.33),(.255,-.02,.35),(.262,-.05,.32)],3,False),.012,g,M,7); b.lathe([(.040,.255),(.048,.30)],gm("clay","#E8D5B0"),M@spot(-.23,-.02,0),n=14); b.leaves(field([(-.23,-.02,.295)]*4,[(-.6,-.1,.8),(.6,-.1,.8),(-.15,-.4,1),(.2,.1,1)],[(0,-1,.2)]*4,.12,.06,0,-.2,.2,R=5),alt([lf,l2],4),1.0,M)
            for i,x in enumerate((-.01,.035)): b.pipe([(x+.010*math.sin(t*2+k*1.4+i),-.03,.36+.028*k) for k in range(5)],[.004,.010,.012,.009,.003],w,M,6)
    elif kind=="bottle":
        b.lathe([(.001,0),(.105,.0),(.128,.03),(.132,.20),(.120,.33),(.066,.435),(.052,.48),(.052,.53)],gm("honey","#C9782A"),M,n=26,soft=.03); b.lathe([(.135,.09),(.1355,.27)],gm("paper","#FFF6DF"),M,n=26); F(0,.110,0,.145,.095,lf,.141); b.lathe([(.060,.52),(.072,.53),(.072,.60),(.062,.615),(.001,.615)],wd,M,n=20); b.pipe([(.058*math.cos(a),.058*math.sin(a),.470) for a in A(0,2*PI,17)],.012,gm("bark","#C8A268"),M,6,cap=False); b.leaves(field([(.03,-.06,.47)],[(.6,-.3,-.7)],[(0,-1,.2)],.12,.066,0,.2,.2,R=5),l2,1.0,M); b.ball((-.075,-.095,.345),(.016,.008,.050),gm("flat","#FFFFFF",.9),M,n=(8,6))
    elif kind=="gift": # wrapped in a leaf, tied with petals
        bx=gm("leaf",tint(p0,.06),3.0) if green(p0) else gm("wax",p0); b.ball((0,0,.170),(.235,.175,.170),bx,M,(.30,.30),(30,17)); b.ball((0,0,.330),(.252,.192,.042),gm("wax",shade(p0,.10)),M,(.30,.30),(30,11)); rb=gm("wax",p1); b.slab(rect(.040,.155,0,.160,c=.012),.012,rb,M,push=.172); b.slab(rect(.042,.042,0,.332,c=.010),.014,rb,M,push=.188); z=.385; f=lambda a_1,l,wd_,lift,y=0:b.leaves(field([(0,-.06+y,z)],[(math.sin(RAD(a_1)),-.32,math.cos(RAD(a_1)))],[(0,-.8,.6)],l,wd_,lift,-1.0,.25,shape="petal"),gm("petal",(p1,tint(p1,.25))[int(a_1/72)%2]),1.0,M); [f(a_1,.23,.155,.55) for a_1 in(-72,0,72,144,216)]; [f(a_1,.15,.10,.75,-.03) for a_1 in(-36,36,108,180,252)]; b.ball((0,-.125,z+.02),(.036,)*3,gm("seed","#8A4B1E"),M,n=(10,7)); b.leaves(field([(-.03,-.10,z-.02),(.04,-.10,z-.02)],[(-.75,-.4,-.4),(.75,-.4,-.4)],[(0,-1,.4)]*2,.21,.11,0,.2,.2),[lf,l2],1.0,M)
    elif kind=="mega": # a trumpet flower that carries the voice
        N=M@spot(.02,0,.30,ry=60,rz=-38); m=gm("petal",p0 if not green(p0) else p1); n=6; b.lathe([(.040,-.30),(.052,-.14),(.085,.02),(.150,.13),(.205,.17)],m,N,n=26); a=A(0,2*PI,n,endpoint=False); gg=np.stack([np.cos(a),np.sin(a),0*a+.55],-1); b.leaves(field(np.stack([.150*np.cos(a),.150*np.sin(a),0*a+.11],-1),gg,np.stack([-.45*np.cos(a),-.45*np.sin(a),0*a+1],-1),.235,.265,.0,-.55,.15,shape="petal",R=6),m,1.0,N); b.lathe([(.148,.115),(.080,.02),(.001,-.02)],gm("petal",tint(p1,.35)),N,n=22); [b.pipe([(0,0,0),(.03*q,.0,.20)],.009,gm("vine","#F2D36B"),N,6) or b.ball((.03*q,0,.215),(.018,)*3,gm("seed","#E8952B"),N,n=(8,6)) for q in(-1,0,1)]; b.lathe([(.060,-.30),(.070,-.20),(.040,-.13)],lf,N,n=14); q=A(0,2*PI,5,endpoint=False); b.leaves(field(np.stack([.05*np.cos(q),.05*np.sin(q),0*q-.27],-1),np.stack([np.cos(q)*.45,np.sin(q)*.45,0*q+1],-1),np.stack([np.cos(q),np.sin(q),0*q],-1),.17,.08,0,.5,-.2,R=5),l2,1.0,N); b.pipe(curve([(-.055,-.02,-.03),(-.045,-.03,.08),(-.090,-.02,.185)],3,False),.028,vn,M,8)
        arcs(b,N@Matrix.Rotation(-PI/2,4,'Y'),.16,0,.22,t,hi if not green(p0) else gm("wax",p0),gm("wax",tint(p0,.25)),1,wide=38,w=.034,dep=.05)
    elif kind=="cup": # a kulhad, the clay cup of the tea seller
        c_=gm("clay","#C96F45"); b.lathe([(.001,0),(.098,0),(.108,.02),(.125,.13),(.150,.26),(.158,.285),(.150,.298),(.136,.285),(.130,.26)],c_,M,n=28); b.lathe([(.136,.262),(.001,.264)],gm("honey","#B8672B"),M,n=24); [b.pipe([((r)*math.cos(a),(r)*math.sin(a),z) for a in A(0,2*PI,25)],.006,gm("clay","#A9552F"),M,5,cap=False) for r,z in((.140,.205),(.143,.222))]; n=11; a=A(0,2*PI,n,endpoint=False); b.leaves(field(np.stack([.106*np.cos(a),.106*np.sin(a),0*a+.02],-1),np.stack([.12*np.cos(a),.12*np.sin(a),0*a+1],-1),np.stack([np.cos(a),np.sin(a),0*a],-1),.155,.085,.06,.05,-.2,R=5),alt([acc,gm("leaf",tint(p0,.2)) if green(p0) else gm("petal",tint(p0,.2))],n),1.0,M)
        for i,x in enumerate((-.060,.005,.070)): h=.17+.05*(i%2); b.pipe([(x+.020*math.sin(t*1.8+i+k*1.0),-.0,.30+h*k/8+.02*math.sin(t*1.1+i)) for k in range(9)],[.017*math.sin(PI*(.10+.82*k/8)) for k in range(9)],gm("wax","#F4F6EC"),M,7)
    elif kind=="clock": # a slice of a tree
        z=.285; b.lathe([(.001,0),(.245,0),(.262,.012),(.262,.052),(.240,.060)],gm("bark",BARK),M@Matrix.Translation((0,0,z))@Matrix.Rotation(PI/2,4,'X'),n=34); C(disc(.242,34,x=0,z=z),gm("wax","#F6DFB4"),.050,th=.014); [b.pipe([(r*math.cos(a)*(1+.012*math.sin(3*a+r*9)),-.066,z+r*math.sin(a)) for a in A(0,2*PI,33)],.0032,gm("wax","#D9B57A"),M,5,cap=False) for r in(.060,.105,.150)]
        for i in range(12): a=PI*i/6; b.ball((.200*math.sin(a),-.068,z+.200*math.cos(a)),(.020 if i%3==0 else .010,)*3,(gm("seed","#6A3A1C"),red)[i%3==0],M,n=(9,6))
        a=t*.9; b.pipe([(0,-.078,z),(.085,-.078,z+.055)],[.016,.008],ink,M,7); b.pipe([(-.03*math.sin(a),-.088,z-.03*math.cos(a)),(.160*math.sin(a),-.088,z+.160*math.cos(a))],[.012,.006],red,M,7); b.ball((0,-.088,z),(.022,.014,.022),g,M,n=(10,6)); [b.leaves(field([(q*.10,-.02,z+.235)],[(q*.75,-.1,.7)],[(-q*.3,-1,.2)],.18,.10,0,.2,.2),(lf,l2)[q>0],1.0,M) for q in(-1,1)]; [b.pipe([(q*.12,-.03,z-.215),(q*.165,-.04,.0)],[.020,.026],bk,M,7) for q in(-1,1)]
    elif kind=="star": # a gold star with round points, a leaf at its foot
        z=.32; pts=curve([((.30 if i%2==0 else .158)*math.sin(PI*i/5),(.30 if i%2==0 else .158)*math.cos(PI*i/5)) for i in range(10)],4); k=[(1.0,0),(1.0,.028),(.93,.050),(.70,.078),(.35,.104),(.001,.112)]; b.grid(AR([[(x*s_,-y,z+q*s_) for x,q in pts] for s_,y in k]),gm("gold","#F2B233"),True,M); b.grid(AR([[(x*s_,-y,z+q*s_) for x,q in pts] for s_,y in((.001,0),(1.0,0))]),gm("gold","#C98B22"),True,M); b.pipe([(0,-.02,-.02),(0,-.03,.17)],.020,vn,M,8); b.leaves(field([(0,-.03,.03),(0,-.03,.05)],[(-.8,-.2,.55),(.8,-.2,.55)],[(0,-1,.2)]*2,.20,.11,0,.2,.2),[lf,l2],1.0,M); s_=.5+.5*math.sin(t*2.2); b.ball((-.085,-.098,z+.105),(.034+.006*s_,.010,.018),gm("flat","#FFFDF0",1.0),M@Matrix.Translation((-.085,0,z+.105))@Matrix.Rotation(RAD(-35),4,'Y')@Matrix.Translation((.085,0,-z-.105)),n=(10,6))
    elif kind=="chart": # stems that grow, with a vine that climbs
        C(rect(.315,.270,0,.300,c=.05),wd,-.022,th=.026); C(rect(.285,.240,0,.300,c=.035),gm("paper","#FFF8E6"),.004,th=.008); L([(-.255,.095),(.255,.095)],.014,bk,.022)
        for i in range(4): h=(.10+.070*i)*grow(i); x=-.195+.125*i; m=(hi,gm("wax",mix(p0,p1,.45)),hi,a_)[i]; b.pipe([(x,-.040,.110),(x,-.040,.098+h)],.032,m,M,10); b.leaves(field([(x,-.045,.110+h)]*2,[(-.6,-.1,.8),(.6,-.1,.8)],[(0,-1,.1)]*2,.085,.048,0,.2,.2,R=5),[lf,l2],1.0,M)
        k=min(1,grow(3)); P=curve([(-.235,.245),(-.115,.330),(.0,.320),(.0+.175*k,.320+.130*k)],4,False); b.pipe([(x,-.092,z) for x,z in P],.014,gn,M,8); x,z=P[-1]; u=unit(AR(P[-1])-AR(P[-3])); v=AR((-u[1],u[0])); C([tuple(AR((x,z))+u*.075),tuple(AR((x,z))-u*.012+v*.056),tuple(AR((x,z))-u*.012-v*.056)],gn,.080,th=.024)
# ---------- goods, tools and plants for the sets ----------
def five(i): p0,p1,p2=S["pal"][:3]; return [p0,"#FBF3DF",p1,tint(p2,.30),mix(p0,p1,.5)][i%5]
def ware(b,kind,M,i=0):
    """One piece of the trade, standing on 0, about .45 high."""
    p0,p1,p2=S["pal"][:3]; c1,c2=five(i),five(i+2); m,m2=gm("wax",c1),gm("wax",c2); w=gm("paper","#FFF8E6"); wd=gm("wood","#C99A62"); lf=gm("leaf","#6DA83E"); l2=gm("leaf","#8CBF4B"); tw=gm("bark","#C8A268"); red=gm("seed","#D4362C"); g=gm("gold","#E0A53A"); C=lambda P,mm,push=0,th=.012,**k:b.slab(P,th,mm,M,push=push,**{"b":min(.008,th*.6),**k}); F=lambda x,z,a,l,wd_,mm,push:b.leaves(field([(x,-push,z)],[(math.sin(RAD(a)),0,math.cos(RAD(a)))],[(0,-1,0)],l,wd_,0,0,.12,R=5,C=3),mm,1.0,M); twigs=lambda pts,r=.007,mm=None:b.pipe(pts,r,mm or tw,M,5)
    if kind=="bottles": h=(.0,.05,-.03)[i%3]; b.lathe([(.001,0),(.088,0),(.100,.022),(.102,.24+h),(.050,.335+h),(.040,.37+h),(.040,.41+h)],gm("honey",("#C9782A","#7E9E35","#B8503C")[i%3]),M,n=16,soft=.02); b.lathe([(.1045,.070),(.1055,.200)],w if c1!="#FBF3DF" else m2,M,n=16); F(0,.080,0,.115,.075,lf,.110); b.lathe([(.050,.39+h),(.056,.40+h),(.056,.455+h),(.001,.465+h)],wd if i%2 else m,M,n=12)
    elif kind=="soap":
        for j in range(2 if i%3!=2 else 1): N=M@spot(.018*j,0,.150*j,rz=11*j); b.ball((0,0,.074),(.168,.112,.074),(m,m2)[j],N,(.38,.38),(20,9)); b.ball((0,0,.074),(.062,.1155,.0775),gm("leaf",("#6DA83E","#8CBF4B")[j]),N,(.38,.38),(16,7))
        z=.150*(2 if i%3!=2 else 1); a=A(0,2*PI,5,endpoint=False); b.leaves(field([(0,-.03,z)]*5,np.stack([np.cos(a),np.sin(a)*.8,0*a+.35],-1),(0,-.3,1),.085,.060,0,-.3,.2,shape="petal",R=4,C=3),gm("petal","#FFF3DC"),1.0,M); b.ball((0,-.035,z+.018),(.020,)*3,gm("seed","#F0A830"),M,n=(7,5))
    elif kind=="laptops": Q=M@spot(0,.06,.02,rx=-10); b.slab(rect(.225,.010,0,.010,c=.009),.22,wd,M@Matrix.Translation((0,.05,0)),b=.006); b.slab(rect(.225,.150,0,.155,c=.03),.018,wd,Q,b=.007); b.slab(rect(.200,.125,0,.160,c=.015),.003,gm("glow",tint((p0,p1,mix(p0,p1,.5))[i%3],.45),.45),Q,push=.018,b=.002); b.leaves(field([(-.03,-.024,.075)],[(.1,0,1)],[(0,-1,0)],.17,.10,0,0,.1,R=5,C=3),lf,1.0,Q); [b.slab(rect(.04,.008,.12,.19-.035*j,c=.007),.003,w,Q,push=.021,b=.002) for j in range(3)]
    elif kind=="perfume":
        k=("#E98BA0","#B79AE0","#F0B04E")[i%3]; b.lathe([(.001,0),(.052,.0),(.085,.02),(.118,.095),(.100,.175),(.048,.225),(.038,.262)],gm("honey",k),M,n=18,soft=.02); b.lathe([(.046,.250),(.050,.262),(.046,.280),(.001,.284)],g,M,n=12); a=A(0,2*PI,6,endpoint=False); b.leaves(field(np.stack([.018*np.cos(a),.018*np.sin(a),0*a+.275],-1),np.stack([np.cos(a)*.62,np.sin(a)*.62,0*a+1],-1),np.stack([-np.cos(a),-np.sin(a),0*a+.5],-1),.135,.085,0,-.5,.25,shape="petal",R=5),gm("petal",tint(k,.45)),1.0,M); b.ball((0,0,.325),(.026,)*3,gm("seed","#F2C94C"),M,n=(8,6)); F(0,.060,0,.085,.055,l2,.108)
    elif kind=="food":
        if i%2: b.lathe([(.001,0),(.100,0),(.122,.025),(.125,.195),(.100,.235)],gm("honey",("#E09A2C","#A8323A")[(i//2)%2]),M,n=18,soft=.02); b.lathe([(.108,.225),(.132,.235),(.140,.215)],gm("petal",c1 if c1!="#FBF3DF" else p1),M,n=18); b.lathe([(.108,.225),(.108,.285),(.080,.300),(.001,.302)],gm("petal",c1 if c1!="#FBF3DF" else p1),M,n=18); b.pipe([(.112*math.cos(a),.112*math.sin(a),.238) for a in A(0,2*PI,15)],.008,tw,M,5,cap=False); b.lathe([(.1275,.055),(.1285,.165)],w,M,n=18); F(0,.062,0,.095,.062,lf,.133)
        else: b.lathe([(.001,0),(.070,0),(.130,.055),(.185,.130),(.190,.140),(.172,.138),(.120,.09)],wd,M,n=20); [b.ball((x,y,z),(r,)*3,mm,M,n=(12,8)) for x,y,z,r,mm in((-.095,-.03,.165,.066,red),(.015,-.06,.170,.070,gm("seed","#F2B632")),(.110,-.02,.165,.062,gm("seed","#7DB343")),(-.040,.02,.235,.064,gm("seed","#F08A2C")),(.060,.01,.238,.060,red))]; [b.leaves(field([(x,-.03,z)],[(dx,-.2,1)],[(0,-1,.2)],.09,.05,0,.3,.2,R=4,C=3),l2,1.0,M) for x,z,dx in((-.035,.290,.4),(.070,.290,-.4))]
    elif kind=="books":
        for j in range(4): h=.195+.022*((i+j*2)%3); N=M@spot(-.135+.080*j,.10,0,ry=(0 if j<3 else 10)); mm=five(i+j); b.slab(rect(.036,h,0,h,c=.014,k=2),.22,gm("wax",mm),N,b=.010); b.leaves(field([(0,-.224,h*1.10)],[(0,0,1)],[(0,-1,0)],.12,.046,0,0,0,R=4,C=3),gm("leaf",tint(mm,.55) if lum(mm)<.7 else "#6DA83E"),1.0,N); b.slab(rect(.026,.007,0,h*.42,c=.006,k=2),.004,g,N,push=.220,b=.002)
    elif kind=="plants": n=8; a=A(-1.25,1.25,n); b.lathe([(.001,0),(.074,0),(.082,.012),(.108,.150),(.122,.152),(.124,.195),(.104,.196),(.096,.170),(.001,.168)],gm("clay",("#C96F45",c1,"#D88A5C")[i%3]),M,n=16); b.leaves(field(np.stack([np.sin(a)*.03,-.03*(np.arange(n)%3),0*a+.17],-1),np.stack([np.sin(a),-.15*(np.arange(n)%3),np.cos(a)],-1),(0,-1,.4),.31-.05*np.abs(a),(.10,.135,.075)[i%3],0,-.45,.2,shape=("leaf","heart","lance")[i%3],R=6,C=3),alt([lf,l2,gm("leaf","#4C8A3C")],n),1.0,M); [b.ball((x,-.07,z),(.034,)*3,gm("seed",(p1,"#D4362C")[j%2]),M,n=(8,6)) for j,(x,z) in enumerate(((-.07,.31),(.06,.36)))] if i%3==1 else None
    elif kind=="screens": b.lathe([(.085,0),(.080,.018),(.020,.028),(.016,.10)],wd,M,n=14); b.slab(rect(.215,.145,0,.240,c=.03),.026,wd,M,push=-.010,b=.008); b.slab(rect(.190,.120,0,.240,c=.015),.004,gm("glow",tint((p1,p0,mix(p0,p1,.5))[i%3],.50),.45),M,push=.016,b=.002); a=(-.10,-.02,.06); [b.pipe([(x,-.028,.145),(x,-.028,.185+.045*j)],.008,gm("vine","#6B8E3A"),M,5) or b.ball((x,-.028,.200+.045*j),(.020,.010,.020),m if c1!="#FBF3DF" else m2,M,n=(8,5)) for j,x in enumerate(a)]; b.leaves(field([(.205,0,.375)],[(.5,-.05,.8)],[(-.3,-1,.2)],.11,.06,0,.3,.2,R=4,C=3),l2,1.0,M)
    elif kind=="tools": b.lathe([(.001,.01),(.120,0),(.135,.02),(.165,.215),(.172,.222),(.160,.235),(.120,.215),(.001,.20)],gm("reed","#D0A466",14),M,n=20); b.pipe([(.168*math.cos(a),.168*math.sin(a),.225) for a in A(0,2*PI,19)],.014,tw,M,6,cap=False); tool(b,("trowel","hammer","shears")[i%3],M@spot(-.07,.0,.32,ry=-13,s=.80)); tool(b,("spanner","rake","brush")[i%3],M@spot(.075,.03,.33,ry=11,s=.80))
    else:
        h=(.135,.17,.12)[i%3]; N=M@spot(0,.12,0,rz=(7,-9,4)[i%3]); k=("#D9B27A","#C99A62","#E2C08C")[i%3]; b.slab(rect(.175,h,0,h,c=.022),.25,gm("paper",k),N,b=.012); mid=lambda N_,h_,d_,x=0:[b.pipe([(x,-d_-.006,.0),(x,-d_-.006,2*h_),(x,-.0,2*h_+.006)],.0085,tw,N_,5),b.pipe([(-.177,-d_-.006,h_),(.177,-d_-.006,h_)],.0085,tw,N_,5)]; mid(N,h,.25); b.leaves(field([(0,-.262,h)]*2,[(-.75,0,.55),(.75,0,.55)],[(0,-1,0)]*2,.105,.062,.1,0,.1,R=5,C=3),[lf,l2],1.0,N)
        if i%2: N=N@spot(.01,-.02,2*h,rz=13); b.slab(rect(.120,.080,0,.080,c=.018),.18,gm("wax",(p0,p1)[(i//2)%2]),N,b=.010); mid(N,.080,.18); b.ball((0,-.190,.165),(.026,.020,.022),red,N,n=(8,6))
def tool(b,kind,M):
    """A tool, about .45 long, its handle down."""
    p0,p1,p2=S["pal"][:3]; st_=gm("gold","#C3CBC6"); wd=gm("wood","#B9834C"); hd=gm("wax",p0); C=lambda P,m,push=0,th=.02,**k:b.slab(P,th,m,M,push=push,**k); T=lambda P,r,m,n=8:b.pipe(P,r,m,M,n)
    if kind=="hammer": T([(0,0,-.20),(0,0,.17)],[.026,.019],wd); T([(-.11,0,.19),(.05,0,.19)],.040,st_,10); T([(.05,0,.19),(.11,0,.185),(.165,0,.15)],[.034,.026,.010],st_)
    if kind=="trowel": T([(0,0,-.215),(0,0,-.05)],[.032,.024],wd); T(curve([(0,0,-.05),(0,-.03,.0),(0,-.01,.05)],3,False),.012,st_); b.leaves(field([(0,-.01,.02)],[(0,-.02,1)],[(0,-1,0)],.25,.17,0,-.1,.35,shape="petal",R=9,C=7),st_,1.0,M)
    if kind=="rake": T([(0,0,-.215),(0,0,-.05)],[.032,.024],wd); T([(0,0,-.05),(0,0,.05)],.012,st_); [T(curve([(0,0,.05),(q*.055,-.01,.11),(q*.080,-.02,.20),(q*.075,-.045,.235)],3,False),.010,st_,6) for q in(-1,0,1)]
    if kind=="shears":
        for q in(-1,1): T(curve([(q*-.01,0,.0),(q*.055,0,-.08),(q*.075,0,-.17),(q*.055,0,-.235)],4,False),.020,hd); C([(-q*.034,-.02),(q*.018,-.01),(q*.030,.10),(q*.004,.235),(-q*.018,.12)],st_,.004*(q+1),.012,b=.004)
        b.ball((0,-.02,.0),(.022,.014,.022),gm("gold","#E0A53A"),M,n=(9,6))
    if kind=="saw": C([(-.30,.055),(-.30,-.010),(.15,-.075),(.17,.0),(.17,.070),(-.06,.065)],st_,.0,.012,b=.003); [C([(-.285+.044*j,-.010-.0063*j*1.0),(-.263+.044*j,-.040-.0063*j),(-.241+.044*j,-.016-.0063*j)],st_,.0,.010,b=.002) for j in range(10)]; T([(.17,-.01,.055),(.24,-.01,.075),(.305,-.01,.02),(.290,-.01,-.065),(.21,-.01,-.085),(.165,-.01,-.05)],.026,wd)
    if kind=="spanner": T([(0,0,-.20),(0,0,.12)],.022,st_); T([(.075*math.sin(a),0,.185-.075*math.cos(a)) for a in A(-2.35,2.35,13)],[.020+.012*math.sin(PI*j/12) for j in range(13)],st_)
    if kind=="brush": T([(0,0,-.21),(0,0,.0)],[.022,.018],wd); C(rect(.058,.030,0,.03,c=.01),gm("gold","#E0A53A"),-.02,.05); b.leaves(field([(x,-.0,.055) for x in A(-.045,.045,7)],[(x*.6,0,1) for x in A(-.045,.045,7)],[(0,-1,0)],.135,.034,0,0,0,shape="blade",R=4,C=3),gm("leaf",p2 if lum(p2)>.12 else tint(p2,.2)),1.0,M)
def tufts(f,L,h=.26,n=7,seed=1,cols=("#6DA83E","#8CBF4B","#4F8F3C")):
    """Grass: L has (x, y, z, size)."""
    for i,(x,y,z,s) in enumerate(L): a=A(-.75,.75,n)+rr(n,seed+i,-.12,.12); f.add(np.stack([x+np.sin(a)*.05*s,y+rr(n,seed+i+50,-.05,.05),0*a+z],-1),np.stack([np.sin(a),rr(n,seed+i+90,-.35,.05),np.cos(a)],-1),(0,-1,.2),h*s*rr(n,seed+i+20,.65,1.15),.052*s,0,rr(n,seed+i+30,-.7,.4),.2,ph=a*3+i,k=f.m(alt([gm("leaf",c) for c in cols],n)),shape="blade",rl=0,rb=0)
def bloom(b,f,x,y,h,R,c1,c2,lean=.12,leaves=2,n=11):
    """A flower as high as a house."""
    st_=gm("vine","#7FA848"); P=AR(curve([(x,y,0),(x+lean*.2,y,h*.35),(x+lean*.75,y-.02,h*.7),(x+lean,y-.05,h)],5,False)); b.pipe(P,A(.075,.050,len(P)),st_,n=10); top=P[-1]; a=A(0,2*PI,n,endpoint=False); N=unit(AR((lean*.4,-1,.38))); u=unit(np.cross(AR((0,0,1)),N)); v=np.cross(N,u); g=np.cos(a)[:,None]*u+np.sin(a)[:,None]*v
    f.add(top+g*R*.16,g,N,R,R*.56,.22,-.35,.2,k=f.m(alt([gm("petal",c1),gm("petal",tint(c1,.18))],n)),ph=a,shape="petal",rl=0,rb=0); g2=np.cos(a+.28)[:,None]*u+np.sin(a+.28)[:,None]*v; f.add(top+g2*R*.10+N*.03,g2,N,R*.66,R*.42,.42,-.40,.2,k=f.m(gm("petal",mix(c1,c2,.35))),ph=a+1,shape="petal",rl=0,rb=0); b.ball(tuple(top+N*.07),(R*.30,)*3,gm("clay",c2),n=(18,11)); b.lathe([(.05,-.10),(.11,-.03),(.15,.0)],gm("leaf","#6DA83E"),Matrix.Translation(tuple(top-N*.03))@AR_(N),n=14)
    for i in range(leaves): j=int(len(P)*(.30+.24*i)); q=(-1)**i*(1 if x<0 else -1); f.add(P[j],(q*.85,-.25,.55),(0,-.75,.65),.95-.15*i,.40,0,-.75,.25,k=f.m(gm("leaf",("#6DA83E","#5C9A40")[i%2],7.0)),ph=i*2+x,rl=0,rb=0)
def AR_(n): return V(tuple(n)).to_track_quat("Z","Y").to_matrix().to_4x4()
def shroom(b,x,y,h,r,col,z=0,dots=True,flat=.55):
    b.lathe([(r*.30,0),(r*.24,h*.12),(r*.18,h*.55),(r*.24,h*.92)],gm("clay","#FBEFD6"),spot(x,y,z),n=16); b.lathe([(r*.25,h*.90),(r*.96,h*.88),(r,h*.93),(r*.92,h+r*flat*.45),(r*.60,h+r*flat*.85),(.001,h+r*flat)],gm("skinny",col),spot(x,y,z),n=26,soft=.02)
    if dots: [b.ball((x+r*c*math.sin(RAD(a)),y-r*c*math.cos(RAD(a)),z+h+r*flat*d),(r*.12*s,r*.12*s,r*.05),gm("wax","#FFF6E4"),n=(9,6)) for a,c,d,s in((-40,.80,.62,1),(10,.86,.50,1.2),(55,.78,.64,.9),(-5,.42,.90,1),(80,.90,.42,.8),(-80,.90,.42,.8))]
def stones(b,L,cols=("#B9B2A0","#CFC8B4","#A59C88","#DAD3C0")): [b.ball((x,y,s*.18),(s*(1+.25*math.sin(i*3.1)),s*.80,s*.36),gm("clay",cols[i%len(cols)]),n=(11,7)) for i,(x,y,s) in enumerate(L)]
def marigold(b,p,r,col):
    p=AR(p); n=9; a=A(0,2*PI,n,endpoint=False); m=gm("petal",col); b.ball(tuple(p),(r*.62,)*3,gm("petal",shade(warm(col,.12),.0)),n=(10,7))
    for j,(w,k) in enumerate(((.15,1.0),(.75,.86))): g=np.stack([np.cos(a+j*.35),0*a-w,np.sin(a+j*.35)],-1); b.leaves(field(p+unit(g)*r*.30,g,(0,-1,.1),r*.78*k,r*.70,0,.3,.3,shape="petal",R=4,C=3),m,(1.0,1.06)[j])
def lantern(b,M,col,s=1):
    """A physalis, the lamp of the garden."""
    b.lathe([(.001,-.235*s),(.05*s,-.20*s),(.155*s,-.08*s),(.170*s,.02*s),(.110*s,.13*s),(.03*s,.18*s)],gm("glow",col,.62),M,n=30,soft=.03,wob=lambda t:.07*np.abs(np.sin(2.5*t))**.6); [b.pipe([(r*math.cos(a)*s,r*math.sin(a)*s,z*s) for r,z in((.02,-.235),(.165,-.08),(.182,.02),(.120,.13),(.03,.185))],.006*s,gm("bark","#C8742A"),M,5) for a in A(0,2*PI,5,endpoint=False)+.3]; b.pipe([(0,0,.17*s),(.01*s,0,.30*s)],.016*s,gm("vine","#6B8E3A"),M,7); a=A(0,2*PI,4,endpoint=False)+.4; b.leaves(field([(0,0,.18*s)]*4,np.stack([np.cos(a),np.sin(a),0*a-.25],-1),(0,0,1),.16*s,.09*s,0,-.3,.2,R=5,C=3),gm("leaf","#7DB343"),1.0,M)
def gourdhouse(b,f,x,y,prof,col,roof,door=1,s=1,win=((-.32,.0),(.32,.0)),ribs=5,ph=0):
    """A house that grew: a gourd with a door, lit windows and a hat of leaves."""
    M=Matrix.Translation((x,y,0))@Matrix.Scale(s,4); K=Fruit(prof,.92,0); P=lambda x_,z_,p=.02:tuple(K.F(x_,z_-K.m,p)[0]); b.lathe([(r,z) for r,z in zip(K.R,K.zs+K.m)],gm("skinny",col),M,n=40,sq=.92,wob=lambda t:-.075*(1-np.abs(np.sin(ribs*(t+PI/2)+ph))**.5)); top=max(z for r,z in prof); n=11; a=A(0,2*PI,n,endpoint=False); L=.62*K.X/.62; f.add(np.stack([x+s*np.cos(a)*.06,y+s*np.sin(a)*.06,0*a+s*(top-.02)],-1),np.stack([np.cos(a),np.sin(a),0*a-.10],-1),(0,0,1),s*K.X*1.16,s*K.X*.66,0,-1.05,-.1,k=f.m(alt([gm("leaf",roof),gm("leaf",tint(roof,.12)),gm("leaf",shade(roof,.10))],n)),ph=a,rl=0,rb=0); b.pipe(curve([(0,0,top-.05),(.02,0,top+.16),(.12,0,top+.30)],4,False),.045,gm("vine","#6B8E3A"),M)
    fr=gm("wood","#B9834C")
    if door: O=rect(.17,.27,0,.27,c=.168,k=6); q=P(0,.27,.0); N=M@Matrix.Translation((0,q[1]+.05,0)); b.slab(rect(.215,.315,0,.29,c=.21,k=6),.05,fr,N,b=.012); b.slab(O,.02,gm("wood",mix(S["pal"][0],"#8A5A30",.45)),N,push=.045,b=.006); b.ball((.10,-.075,.27),(.020,)*3,gm("gold","#E8AE3C"),N,n=(8,6)); b.ball((0,-.05,-.0),(.30,.14,.030),gm("clay","#CFC8B4"),N,n=(12,6))
    for wx,wz in win: q=AR(P(wx,wz,.0)); nn=K.F(wx,wz-K.m,0)[1]; yaw=math.degrees(math.atan2(nn[0],-nn[1])); N=M@Matrix.Translation(tuple(q))@Matrix.Rotation(RAD(yaw),4,'Z'); b.slab(disc(.118,18),.03,gm("glow","#FFE9A6",.75),N,b=.004); b.frame(disc(.142,18),disc(.108,18),.055,fr,N,.010); b.pipe([(0,-.045,-.115),(0,-.045,.115)],.012,fr,N,5); b.pipe([(-.115,-.045,0),(.115,-.045,0)],.012,fr,N,5)
# ---------- the garden ----------
def place(shot):
    BUILT[0]=True; S["counter"]=shot["place"] in("shop","office","workshop"); st=Ch("set"); st.moves=[]; two=len(shot["people"])>1; k=shot["place"]; G=shot["goods"]; p0,p1,p2=shot["pal"][:3]; wl=shot["wall"] or "#DDE9B8"; w0,w1=shot["wood"][:2]; b=Sprig(); f=Foliage(6,5); W1,W2=gm("wood",w0),gm("wood",w1); bk=gm("bark",BARK); vn=gm("vine","#7FA848"); wh=gm("wax","#FBF6E6"); tw=gm("bark","#C8A268"); T=lambda x,y,z,**q:spot(x,y,z,**q); lf,l2,l3=[gm("leaf",c) for c in("#6DA83E","#8CBF4B","#4F8F3C")]; pc=[gm("petal",p0) if not green(p0) else gm("leaf",p0),gm("petal","#FFF6E2"),gm("petal",p1),gm("petal","#FFF6E2")]
    def hang(sp,at,amp=2,speed=1.2,ph=0): o=sp.done("hang",st.root); o.location=at; st.moves.append(lambda t:setattr(o,"rotation_euler",(RAD(amp*.5*math.sin(t*speed*.8+ph+1)),RAD(amp*math.sin(t*speed+ph)+amp*.35*math.sin(t*speed*1.8+ph*2)),0)))
    def board(x0,x1,z,y,d,m,th=.045): b.slab(rect((x1-x0)/2,th/2,(x0+x1)/2,z,c=th*.45,k=3),d,m,Matrix.Translation((0,y,0)),b=th*.3)
    def pole(x,y,z0,z1,r=.045,m=None,lean=0): h=z1-z0; b.pipe(curve([(x,y,z0),(x+.02+lean*.3,y,z0+h*.33),(x-.015+lean*.7,y,z0+h*.68),(x+lean,y,z1)],3,False),r,m or bk,n=9)
    def tie(x,y,z,r=.058): b.lathe([(r,-.03),(r+.012,-.02),(r+.004,-.007),(r+.014,.004),(r+.004,.014),(r+.010,.026),(r,.034)],tw,T(x,y,z,ry=6),n=12)
    def counter(front,top,z=.90,trim=True):
        board(-2.7,2.7,z-.035,-.58,.54,top,.075); n=9; [b.slab(rect(.302,z/2-.05,-2.44+.61*i,z/2-.05,c=.03,k=2),.05,gm("wood",mix(front,tint(front,.12),(i%3)/2)),Matrix.Translation((0,-.92,0)),b=.012) for i in range(n)]
        if trim: m=26; x=A(-2.6,2.6,m); f.add(np.stack([x,0*x-1.115,0*x+z-.045],-1),(0,-.12,-1),(0,-1,0),.15,.17,0,.12,-.15,k=f.m(alt([pc[0],pc[2]],m)),shape="petal",ph=x*2,rl=0,rb=0)
    ground=mix(wl,"#7E9C46",.55); street=k=="street"; X=9; sky=mix(wl,"#CBE9F2",.45) if street else wl; b.grid(AR([[(-X,7.6,-1),(X,7.6,-1)],[(-X,7.6,12),(X,7.6,12)]]),gm("garden",sky,1 if street else 0)); gx,gy=np.meshgrid(A(-6,6,33),np.concatenate([A(-5,2,12),A(2.6,7.6,8)])); gz=.030*np.sin(gx*1.9+gy*.7)*np.sin(gy*1.6+.4)*np.clip((gy+.2)/1.5,0,1)-.03; b.grid(np.stack([gx,gy,gz],-1),gm("moss" if k in("street","shop") else "soil",ground if k in("street","shop") else mix(mix("#8A6444",wl,.30),ground,.18),5))
    if k=="shop":
        b.grid(AR([[(-2.7,2.9,0),(2.7,2.9,0)],[(-2.7,2.9,4.25),(2.7,2.9,4.25)]]),gm("reed",mix(w0,"#FFF0CC",.52),46)); [b.pipe([(-2.7,2.86,z),(2.7,2.86,z)],.030,tw,n=6) for z in(1.55,2.9,4.05)]
        for q in(-1,1):
            [pole(q*x,2.15,0,3.72,.050) for x in(.50,1.90)]
            for j,z in enumerate((1.20,1.98,2.76)): board(*sorted((q*.44,q*1.96)),z-.03,2.42,.50,W1,.055); [tie(q*x,2.15,z-.03) for x in(.50,1.90)]; [ware(b,G,T(q*x,2.12,z,s=1.16,rz=-q*4),i+3*j+(q>0)*2) for i,x in enumerate((.80,1.20,1.61))]
        b.pipe([(-2.5,1.0,4.34),(-.8,1.0,4.38),(.9,1.0,4.33),(2.5,1.0,4.37)],.050,bk,n=9); [pole(q*2.02,1.0,0,4.40,.060) for q in(-1,1)]; n=13; x=A(-2.4,2.4,n); f.add(np.stack([x+.18,0*x+.98,0*x+4.36],-1),(0,-.42,-.9),(0,-.9,.42),.74,.50,.05,-.22,-.2,k=f.m(alt([l3,lf],n)),shape="petal",ph=x,rl=0,rb=0); f.add(np.stack([x,0*x+.92,0*x+4.38],-1),(0,-.55,-.85),(0,-.85,.55),.68,.46,.12,-.30,-.2,k=f.m(alt(pc,n)),shape="petal",ph=x+1,rl=0,rb=0)
        for q,x0,x1,s in((1,-1.62,0,.30),(2,0,1.62,.30)):
            Y=Sprig(); m=8; P=[(x0+(x1-x0)*i/m,0,-s*(1-(2*i/m-1)**2)) for i in range(m+1)]; Y.pipe(P,.010,vn,n=5); [marigold(Y,(P[i][0],-.02,P[i][2]-.01),.088,("#F59A23","#FFC83D",p1 if lum(p1)<.9 else "#F7B733")[i%3]) for i in range(m+(q==2))]; hang(Y,(0,1.15,3.72),.8,1.1,q)
        counter(w1,W1); bx=.0 if two else -1.02; b.lathe([(.001,0),(.11,0),(.17,.05),(.225,.135),(.232,.150),(.215,.150),(.16,.09)],gm("reed","#D0A466",18),T(bx,-.84,.90),n=24); [b.ball((bx+dx,-.86+dy,1.04+dz),(r,)*3,gm("seed",c),n=(12,8)) for dx,dy,dz,r,c in((-.12,-.02,.0,.075,"#D4362C"),(.0,-.07,.01,.080,"#F2B632"),(.12,-.01,.0,.074,"#D4362C"),(-.05,.05,.07,.074,"#F08A2C"),(.07,.05,.08,.070,"#8CBF4B"))]; ware(b,"plants",T(1.66 if two else 1.10,-.84,.90,s=.72),0); stones(b,[(-1.7,-1.6,.12),(1.5,-1.5,.15),(1.75,-1.7,.09)])
    if k=="office":
        fr=wh; R=2.02; z0=2.50; th=A(0,PI,33); [b.pipe(np.stack([r*np.cos(th),0*th+2.9,z0+r*np.sin(th)],-1),h,fr,n=8) for r,h in((R,.052),(R*.52,.030))]; [b.pipe([(q*R,2.9,0),(q*R,2.9,z0)],.052,fr,n=8) for q in(-1,1)]; [b.pipe([(-R,2.9,z),(R,2.9,z)],h,fr,n=8) for z,h in((z0,.040),(1.40,.052))]; [b.pipe([(x,2.9,1.4),(x,2.9,z0)],.028,fr,n=6) for x in(-1.35,-.68,0,.68,1.35)]; [b.pipe([(R*.52*math.cos(a),2.9,z0+R*.52*math.sin(a)),(R*math.cos(a),2.9,z0+R*math.sin(a))],.026,fr,n=6) for a in np.radians([30,60,90,120,150])]; b.pipe([(0,2.9,z0),(0,2.9,z0+R*.52)],.026,fr,n=6)
        b.grid(AR([[(-R,2.93,1.4),(R,2.93,1.4)],[(-R,2.93,4.55),(R,2.93,4.55)]]),gm("pane","#FFFFFF")); b.grid(AR([[(-3.2,2.86,0),(3.2,2.86,0)],[(-3.2,2.86,1.38),(3.2,2.86,1.38)]]),gm("reed",mix(wl,"#F3EAD0",.55),22)); [b.grid(AR([[(q*R,2.97,0),(q*4.2,2.97,0)],[(q*R,2.97,5.2),(q*4.2,2.97,5.2)]]),gm("moss",mix(wl,"#6E9A4A",.5),5)) for q in(-1,1)]
        n=26; a=A(.15,PI*.62,n); f.add(np.stack([-R*np.cos(a)*1.0,0*a+2.84,z0+R*np.sin(a)],-1),np.stack([-np.cos(a)*.3+rr(n,3,-.7,.7),0*a-.35,rr(n,4,-1.1,.2)],-1),(0,-1,.2),rr(n,5,.20,.34),rr(n,6,.15,.24),0,-.25,.2,k=f.m(alt([lf,l2,l3],n)),shape="heart",ph=a*5,rl=0,rb=0); b.pipe(np.stack([-R*np.cos(a),0*a+2.84+.02*np.sin(a*9),z0+R*np.sin(a)+.03*np.sin(a*14)],-1),.020,vn,n=6)
        board(-1.80,-.50,2.06,2.80,.46,W1,.06); [ware(b,G if i!=1 else "books",T(x,2.52,2.09,s=1.05),i) for i,x in enumerate((-1.50,-1.10,-.72))]; Q=T(-1.14,2.70,3.18); b.slab(rect(.66,.50,c=.07),.05,W2,Q,b=.014); b.slab(rect(.60,.44,c=.05),.010,gm("paper","#FFF8E6"),Q,push=.050,b=.004); [b.pipe([(-.42+.27*i,-.090,-.36),(-.42+.27*i,-.090,-.36+.17+.17*i)],.040,gm("wax",(p1,mix(p0,p1,.45),p1,p0)[i]),Q,10) or b.leaves(field([(-.42+.27*i,-.10,-.19+.17*i)]*2,[(-.6,-.1,.8),(.6,-.1,.8)],[(0,-1,.1)]*2,.15,.085,0,.2,.2,R=5,C=3),[lf,l2],1.0,Q) for i in range(4)]; b.pipe([(x,-.150,z) for x,z in curve([(-.52,-.02),(-.25,.10),(.05,.14),(.40,.36)],4,False)],.018,gm("wax","#3F9B45"),Q,8); b.ball((.40,-.150,.36),(.040,.030,.040),gm("wax","#3F9B45"),Q,n=(10,7))
        P_=T(1.36,1.55,0); b.lathe([(.001,0),(.24,0),(.26,.03),(.33,.50),(.37,.51),(.375,.62),(.33,.625),(.31,.56),(.001,.55)],gm("clay",p0),P_,n=26); n=11; a=A(-1.2,1.2,n); L=np.where(np.arange(n)%2,1.12,.86); p=np.stack([1.36+np.sin(a)*.10,1.50-.12*(np.arange(n)%3),0*a+.58],-1); f.add(p,np.stack([np.sin(a)*.85,-.18*(np.arange(n)%3),np.cos(a)],-1),(0,-.9,.5),L*1.02,.44,0,-.80,.2,k=f.m(alt([lf,l3,l2],n)),shape="oak",ph=a*4,rl=0,rb=0)
        for i,(x,z,c) in enumerate(((1.38,3.66,p1),(-.02,4.12,p0))):
            Y=Sprig(); Y.lathe([(.001,-.17),(.10,-.15),(.17,-.05),(.175,.03),(.150,.05),(.001,.05)],gm("clay",c),None,n=20); [Y.pipe([(q*.16,0,.03),(0,0,.62),(0,0,1.6)],.008,tw,n=5) for q in(-1,1)]; n=16; a=rr(n,i+7,0,2*PI); Y.leaves(field(np.stack([.12*np.cos(a),.10*np.sin(a)-.02,0*a+.05],-1),np.stack([np.cos(a),np.sin(a)-.3,rr(n,i+8,-.2,.9)],-1),(0,-.3,1),rr(n,i+9,.24,.42),.12,.0,-1.3,.2,shape="lance",R=6,C=3),alt([lf,l2,l3],n)); hang(Y,(x,1.7,z),1.8,.9,i*2)
        counter(mix(p0,"#F6EDD6",.50),gm("wood",mix(w0,"#FFF0D0",.35)),trim=False); b.pipe([(x,-1.115,.862+.010*math.sin(x*7)) for x in A(-2.7,2.7,40)],.034,bk,n=7); ox=-1.70 if two else -1.0; px=.02 if two else .90; ware(b,"laptops",T(ox,-.86,.90,rz=22 if two else 16,s=1.30),0); qx=1.62 if two else 1.22; b.lathe([(.080,0),(.082,.19),(.070,.19),(.068,.05)],gm("reed","#A9BE5A",8),T(px,-.82,.90),n=16); [b.pipe([(px-.02+.03*q,-.82,1.0),(px-.04+.085*q,-.83,1.27)],.014,gm("bark",("#B5793F","#8A5A30",p0)[q+1]),n=6) for q in(-1,0,1)]; [b.slab(rect(.19,.012,0,.013+.026*i,c=.010,k=2),.26,gm("paper",("#FFF8E6","#EBDDBE")[i%2]),T(qx,-.66,.90,rz=(4,-5,7)[i%3]),b=.004) for i in range(4)]; b.leaves(field([(qx-.02,-.86,1.01)],[(.6,-.5,.12)],[(0,0,1)],.22,.13,0,.2,.2),l2)
    if k=="home":
        cw=mix(w0,"#F6E0B4",.56); fa=np.radians(A(-108,108,41)); zz=A(0,5.4,14); FF,ZZ=np.meshgrid(fa,zz); r=2.45+.05*np.sin(FF*9)+.03*np.sin(FF*17+ZZ*.8); P=np.stack([r*np.sin(FF),.55+r*np.cos(FF),ZZ],-1); b.grid(P,gm("wood",cw),uv=np.stack([ZZ/2.2,FF*1.1],-1)); wy=lambda x:.55+math.sqrt(max(.1,2.45**2-x*x))-.06
        for x,r_ in((-2.02,.20),(2.05,.22),(-1.70,.10),(1.78,.11)): b.pipe(curve([(x*1.02,wy(x)-.25,0),(x*.98,wy(x)-.15,1.4),(x*1.03,wy(x)-.12,2.9),(x*.80,wy(x)-.35,4.3),(x*.45,wy(x)-.6,5.1)],4,False),r_,gm("bark",mix(w1,"#8A5A34",.4)),n=12)
        wn=1.24; yy=wy(wn)-.05; Q=T(wn,yy,2.92,rz=-14); b.slab(disc(.58,36),.02,gm("garden",mix(wl,"#E6F5DC",.5),1),Q,b=.004); b.pipe([(.60*math.cos(a),-.05,.60*math.sin(a)) for a in A(0,2*PI,41)],[.070+.012*math.sin(a*5) for a in A(0,2*PI,41)],bk,Q,9,cap=False); [b.pipe(P_,.026,bk,Q,7) for P_ in([(0,-.05,-.58),(.02,-.05,0),(0,-.05,.58)],[(-.58,-.05,0),(0,-.05,-.02),(.58,-.05,0)])]; b.slab(rect(.62,.035,0,-.66,c=.03),.24,W1,Q,b=.010); ware(b,"plants",Q@T(-.30,-.14,-.625,s=.72),1); ware(b,"plants",Q@T(.28,-.14,-.625,s=.62),2); n=8; x=A(-.68,.68,n); f.add(np.stack([wn+x,0*x+yy-.18,0*x+3.64],-1),np.stack([x*.10,0*x-.06,0*x-1],-1),(0,-1,0),np.where(np.arange(n)%2,.34,.40),.235,0,.12,-.2,k=f.m(alt([pc[2],pc[1]],n)),shape="petal",ph=x*4,rl=0,rb=0)
        b.pipe([(wn-.80,yy-.16,3.64),(wn+.80,yy-.16,3.66)],.024,bk,n=7)
        x0=-1.10; ys=wy(x0); board(-1.62,-.58,2.18,ys-.02,.42,W2,.06); [ware(b,G,T(x,ys-.24,2.21,s=1.0),i) for i,x in enumerate((-1.36,-.86))]
        for i,(x,z,a_,c_) in enumerate(((-1.42,3.06,.20,.26),(-.90,3.18,.21,.17))): N=T(x,wy(x)-.02,z,rz=math.degrees(-math.atan2(x,2.2))); b.slab(rect(a_+.05,c_+.05,c=.04),.04,W2,N,b=.010); b.slab(rect(a_,c_,c=.02),.006,gm("paper","#FFF8E6"),N,push=.040,b=.003); b.leaves(field([(0,-.055,-c_*.75)],[(.12,0,1)],[(0,-1,0)],c_*1.45,c_*.85,0,0,.1,R=7),(lf,pc[2])[i],1.0,N)
        Y=Sprig(); lantern(Y,None,mix(p1,"#FFB347",.35),1.35); Y.pipe([(.01,0,.38),(0,0,1.7)],.010,tw,n=5); hang(Y,(-1.12,1.0,3.98),2.0,.9)
        sf=gm("moss",mix("#7CA04A",wl,.12),7); b.ball((0,.98,.42),(1.62,.56,.34),sf,None,(.42,.42),(40,14)); n=7; x=A(-1.36,1.36,n); f.add(np.stack([x,0*x+1.32,0*x+.52],-1),np.stack([x*.16,0*x+.10,0*x+1],-1),(0,-1,.12),1.10-.10*np.abs(x),.66,.0,.18,.30,k=f.m(alt([pc[0],gm("petal",tint(p0,.20)) if not green(p0) else gm("leaf",tint(p0,.18))],n)),shape="petal",ph=x,rl=0,rb=0); [b.ball((q*1.50,.86,.72),(.20,.50,.30),sf,None,(.7,.7),(20,11)) for q in(-1,1)]
        for x,c,a_ in((-1.02,p1,14),(1.02,"#FFF3DC",-12)): N=T(x,.62,1.02,ry=a_,rx=-12); b.ball((0,0,0),(.25,.10,.25),gm("petal",c),N,(.55,.55),(20,12)); b.leaves(field([(0,-.10,-.15)],[(0,0,1)],[(0,-1,0)],.30,.17,0,0,.1),l2,1.0,N)
        shroom(b,1.42,-.15,.62,.30,mix(p0,"#D8402F",.0) if not green(p0) else "#D8402F",flat=.42); b.lathe([(.001,0),(.055,0),(.075,.12),(.068,.12),(.05,.02)],gm("clay","#C96F45"),T(1.40,-.20,.745),n=14); [b.lathe([(r0,-.002+.004*i),(r1,.0+.004*i)],gm("wax",c),T(0,.1,.0),n=44,sq=.52) for i,(r0,r1,c) in enumerate(((1.62,.001,"#8A5A34"),(1.52,.001,"#F0D6A4"),(1.10,1.04,"#D2A768"),(.72,.67,"#D2A768"),(.36,.32,"#D2A768")))]
    if k=="street":
        for y,z,c,s_ in((6.9,2.05,mix(wl,"#8FBF8A",.50),1.0),(5.9,1.45,mix(wl,"#7FB05A",.62),2.3)): x=A(-6,6,41); h=z+.38*np.sin(x*.9+s_)+.16*np.sin(x*2.1+s_*2); b.grid(AR([np.stack([x,0*x+y-.6,0*x-.1],-1),np.stack([x,0*x+y-.25,h*.7],-1),np.stack([x,0*x+y,h],-1),np.stack([x,0*x+y+.5,h*1.02],-1)]),gm("moss",c,6))
        gourdhouse(b,f,-1.34,4.1,[(.004,0),(.62,.0),(.86,.30),(.88,.66),(.70,1.06),(.40,1.30),(.004,1.38)],"#F08A34","#5C9A40",win=((-.44,.86),(.46,.86)),ribs=7,s=1.18); gourdhouse(b,f,1.22,4.4,[(.004,0),(.50,.0),(.72,.32),(.70,.72),(.46,1.12),(.36,1.36),(.44,1.66),(.40,1.92),(.20,2.10),(.004,2.14)],mix(p1,"#F7D774",.4),"#6DA83E",win=((-.36,.98),(.38,.98),(0,1.68)),ribs=4,s=1.18); gourdhouse(b,f,.02,6.0,[(.004,0),(.42,.0),(.56,.26),(.52,.60),(.36,.92),(.004,1.02)],p0 if not green(p0) else "#D8574A","#4F8F3C",win=((-.24,.60),(.26,.60)),ribs=5,s=1.25)
        rs=np.random.RandomState(5); L=[]
        for y in A(-1.6,4.6,17):
            for q in(-1,0,1): L.append((.10*math.sin(y*1.3)+q*(.36-.018*y)+rs.uniform(-.06,.06),y+rs.uniform(-.08,.08),(.190-.012*y)*rs.uniform(.8,1.1)))
        stones(b,L); c_=p0 if not green(p0) else "#E8604C"; bloom(b,f,-1.52,1.6,3.62,.50,p1,"#7A4A20",.16); bloom(b,f,1.64,2.1,2.95,.44,c_,"#F2C14E",-.12); bloom(b,f,-.98,3.0,2.20,.32,"#FFF3DC","#F2B632",.08,1)
        P=AR(curve([(1.18,1.2,0),(1.16,1.2,1.5),(1.22,1.2,2.8),(1.10,1.15,3.52),(.86,1.10,3.62),(.72,1.08,3.42)],5,False)); b.pipe(P,A(.055,.026,len(P)),gm("vine","#5E8E3E"),n=9); Y=Sprig(); Y.lathe([(.020,0),(.085,-.03),(.150,-.15),(.165,-.26),(.215,-.33)],gm("petal","#FFF3DC"),None,n=24,soft=.02,wob=lambda t:.05*np.sin(5*t)); Y.ball((0,0,-.27),(.095,.095,.105),gm("glow","#FFE08A",1.0),n=(14,9)); Y.leaves(field([(0,0,0)]*3,[(-.7,-.3,-.4),(.7,-.3,-.4),(0,-.8,-.4)],(0,0,1),.14,.08,0,-.5,.2,R=5,C=3),l2); hang(Y,tuple(P[-1]),3.0,1.3); f.add([(1.17,1.18,1.2),(1.18,1.18,1.9)],[(.8,-.2,.6),(-.8,-.2,.6)],(0,-.8,.6),[.55,.46],[.24,.20],0,-.7,.2,k=f.m([lf,l3]),rl=0,rb=0)
        shroom(b,-1.16,.95,.34,.24,"#D8402F"); shroom(b,-.90,1.15,.22,.15,"#D8402F"); ladybird(b,Matrix.Translation((-1.50,1.525,1.52))@Matrix.Rotation(RAD(90),4,'X')@Matrix.Rotation(RAD(12),4,'Z'),1.5); tufts(f,[(x,y,0,s) for x,y,s in((-1.9,.6,1.5),(-1.45,1.1,1.3),(-1.0,1.7,1.2),(-1.75,2.5,1.4),(-.72,2.7,1.0),(.86,2.6,1.1),(1.45,1.0,1.4),(1.9,1.4,1.6),(1.0,1.9,1.1),(1.7,3.0,1.3),(-1.25,-.6,.9),(1.30,-.5,1.0),(-1.7,-.9,1.1),(1.75,-1.0,1.1),(-.62,4.0,1.0),(.62,3.6,1.0))]); [b.ball((x,y,.20+.04*i%.1),(.030,)*3,gm("petal",("#FFFFFF",p1)[i%2]),n=(7,5)) for i,(x,y) in enumerate(((-1.36,1.02),(-1.62,.72),(1.56,.95),(1.02,1.74),(1.82,1.25),(-.80,2.5)))]
    if k=="workshop":
        n=13; [b.slab(rect(.208,2.6,-2.6+.434*i,2.6,c=.02,k=2),.05,gm("wood",mix(mix(w0,wl,.38),"#8A6A48",(.0,.16,.07,.22)[i%4])),T(0,2.95,0),b=.012) for i in range(n)]; [b.slab(rect(2.9,.075,0,z,c=.02),.06,gm("wood",mix(w1,wl,.18)),T(0,2.90,0),b=.012) for z in(1.55,4.25)]
        Q=T(-1.02,2.84,3.06); b.slab(rect(.56,.58,c=.03),.01,gm("garden",mix(wl,"#E6F5DC",.5),1),Q,b=.002); b.frame(rect(.64,.66,c=.05),rect(.53,.55,c=.02),.09,wh,Q,.014); b.slab(rect(.022,.56,c=.01),.07,wh,Q,b=.008); b.slab(rect(.54,.022,0,.06,c=.01),.07,wh,Q,b=.008); board(-1.78,-.26,2.30,2.86,.40,W1,.06); [b.lathe([(.001,0),(.085,0),(.095,.012),(.130,.18),(.146,.182),(.148,.235),(.126,.236),(.116,.20),(.001,.198)],gm("clay",("#C96F45","#D88A5C","#B9603A")[i%3]),T(x,2.62,2.33,s=1.0),n=18) for i,x in enumerate((-1.52,-1.14,-.76))]; f.add([(x+dx,2.58,2.52) for x in(-1.52,-1.14,-.76) for dx in(-.03,0,.03)],[(d,-.1,1) for _ in range(3) for d in(-.55,.05,.6)],(0,-.8,.5),[.30,.38,.28,.22,.26,.22,.30,.40,.30],.12,0,-.5,.2,k=f.m(alt([lf,l2,l3],9)),rl=0,rb=0,ph=A(0,5,9))
        board(.36,1.95,3.72,2.86,.10,W2,.11); [tool(b,kd,T(x,2.70,z,ry=180+a_,s=s_)) or b.ball((x,2.72,3.72),(.022,.05,.022),gm("gold","#C3CBC6"),n=(8,5)) for kd,x,z,a_,s_ in(("trowel",.58,3.44,5,1.10),("rake",.94,3.44,-4,1.10),("shears",1.30,3.44,3,1.10),("brush",1.62,3.44,-6,1.05))]
        for z in(2.30,): board(.36,1.92,z,2.86,.44,W1,.06); [ware(b,G,T(x,2.62,z+.03,s=1.14),i+1) for i,x in enumerate((.66,1.08,1.52))]; [b.slab([(x-.02,z-.03),(x+.02,z-.03),(x+.02,z-.26),(x-.02,z-.22)],.34,W2,T(0,2.88,0),b=.006) for x in(.50,1.76)]
        for i,x in enumerate((-.62,.10,1.42)):
            Y=Sprig(); n=13; a=rr(n,i+3,0,2*PI); Y.leaves(field(np.stack([.03*np.cos(a),.03*np.sin(a),0*a],-1),np.stack([np.cos(a)*.42,np.sin(a)*.42,0*a-1],-1),(0,-1,.2),rr(n,i+4,.34,.52),.11,0,.25,.2,shape="lance",R=6,C=3),alt([[lf,l3],[gm("leaf","#8FA65A"),l2],[gm("petal",p1),lf]][i],n)); Y.lathe([(.03,-.05),(.055,-.03),(.05,.0),(.055,.02),(.03,.05)],tw,None,n=10); Y.pipe([(0,0,.05),(0,0,.42)],.009,tw,n=5); hang(Y,(x,1.35,4.02),2.2,1.0,i*1.9)
        b.pipe([(-2.4,1.35,4.42),(0,1.35,4.45),(2.4,1.35,4.41)],.045,bk,n=8); [b.lathe([(.001,0),(.17,0),(.185,.02),(.245,.32),(.275,.325),(.278,.42),(.245,.425),(.225,.36),(.001,.35)],gm("clay",c),T(x,y,z,s=s_),n=24) for x,y,z,s_,c in((-1.42,1.55,0,1.25,"#C96F45"),(-1.42,1.55,.40,1.08,"#D88A5C"),(-1.42,1.55,.76,.95,"#B9603A"))]; n=9; a=A(-1.2,1.2,n); f.add(np.stack([-1.42+np.sin(a)*.08,0*a+1.48,0*a+1.12],-1),np.stack([np.sin(a),0*a-.15,np.cos(a)],-1),(0,-.9,.5),.62,.22,0,-.75,.2,k=f.m(alt([lf,l2],n)),ph=a*3,rl=0,rb=0)
        cn=gm("wax",p0); Q=T(1.36,1.45,.62,s=1.15); b.lathe([(.001,0),(.21,0),(.22,.02),(.20,.34),(.17,.36),(.001,.35)],cn,Q,n=26); b.pipe([(-.19,0,.10),(-.40,-.05,.30),(-.52,-.08,.44)],[.045,.032,.030],cn,Q,9); b.lathe([(.03,0),(.085,.06),(.001,.07)],gm("wax",p1),Q@T(-.53,-.08,.44,ry=-46),n=14); b.pipe(curve([(.16,0,.34),(.34,0,.40),(.40,0,.22),(.20,0,.08)],4,False),.024,cn,Q,8); b.pipe(curve([(-.12,0,.34),(-.06,0,.52),(.10,0,.52),(.15,0,.35)],4,False),.022,cn,Q,8); b.slab(rect(.44,.30,1.36,.30,c=.04),.60,gm("wood",mix(w1,"#8A5A34",.3)),T(0,1.75,0),b=.02); [b.slab(rect(.40,.012,1.36,z,c=.01),.006,bk,T(0,1.15,0),b=.003) for z in(.20,.40)]
        counter(w1,W1,trim=False); [b.slab(rect(.055,.40,x,.41,c=.02),.05,W1,T(0,-.97,0),b=.014) for x in(-1.68,-.56,.56,1.68)]; tx,sx_,ux=(.14,-1.66,-.20) if two else (1.04,-1.02,-.70); b.ball((tx,-.84,1.015),(.120,.115,.115),gm("reed","#D9B983",16),n=(20,12)); [b.pipe([(tx+.122*math.cos(a)*math.cos(u),-.84+.117*math.sin(a),1.015+.117*math.cos(a)*math.sin(u)) for a in A(0,2*PI,21)],.0085,tw,n=5,cap=False) for u in(.2,.9,1.6,2.4)]; ware(b,"plants",T(sx_,-.82,.90,s=.95),0); b.slab(rect(.085,.115,0,.115,c=.012),.012,gm("paper",tint(p1,.25)),T(ux,-.80,.90,rx=-14,rz=8),b=.004); b.leaves(field([(0,-.02,.06)],[(0,0,1)],[(0,-1,0)],.12,.075,0,0,.1,R=5,C=3),lf,1.0,T(ux,-.80,.90,rx=-14,rz=8)); [b.ball((x,y,.905),(.016,.013,.008),gm("seed","#5A3218"),n=(6,4)) for x,y in((-.52,-.98),(-.46,-.93),(-.40,-1.0),(.78,-.99),(.84,-.95))]
    b.done("garden",st.root); f.grow("green",st.root); st.moves.append(lambda t:f.pose((0,0),(0,0),9,t,shot["seed"],.55)); return st
# ---------- light, wall and camera ----------
def start(shot): S.clear(); S.update(shot); S.setdefault("pal",["#3C8F45","#F9CB4B","#1E3D2D"]); kit.RESTYLE[0]=restyle; BUILT[0]=False
def plain(wall):
    b=Sprig(); X=14; L=[(-9,0),(1.6,0)]+[(1.6+1.3*math.sin(a),1.3-1.3*math.cos(a)) for a in A(.15,PI/2,9)]+[(2.95,14)]; b.grid(AR([[(-X,y,z),(X,y,z)] for y,z in L]),gm("paper",mix(wall,"#B9CB86",.30))); b.done("plain")
def gobo():
    """Real leaves outside the picture, between the sun and the wall."""
    f=Foliage(6,5); n=30; m=gm("leaf","#3F7A34"); r=np.random.RandomState(7); c=AR((-2.75,.35,4.75)); p=c+np.stack([r.uniform(-1.0,.85,n),r.uniform(-.35,.35,n),r.uniform(-1.45,1.3,n)],-1); g=np.stack([r.uniform(-1,1,n),r.uniform(-.4,.4,n),r.uniform(-1,.4,n)],-1); f.add(p,g,(.5,.6,-.55),r.uniform(.40,.70,n),r.uniform(.18,.28,n),0,.2,.1,k=f.m(m)); f.grow("gobo",None); f.o.visible_camera=False; return f
def light(shot,w,h):
    sc=bpy.context.scene; R=sc.render; R.engine="BLENDER_EEVEE"; e=sc.eevee; e.taa_render_samples=12; e.use_raytracing=False; e.use_fast_gi=False; R.resolution_x=w; R.resolution_y=h; R.fps=FPS; R.use_persistent_data=True; sc.view_settings.view_transform="Standard"; sc.view_settings.look="None"; R.image_settings.file_format="PNG"; R.image_settings.compression=5
    wd=bpy.data.worlds.new("w"); sc.world=wd; wd.use_nodes=True; b=next(x for x in wd.node_tree.nodes if x.type=="BACKGROUND"); b.inputs[0].default_value=(.80,.90,.78,1); b.inputs[1].default_value=.55
    if shot.get("wall"):
        if not BUILT[0]: plain(shot["wall"])
        gobo()
    else: R.film_transparent=True; R.image_settings.color_mode="RGBA"
    area((-5.4,-7.0,8.6),.20,1300,(1,.94,.83),to=(0,0,1.4)); area((5.0,-6.5,3.0),5,150,(.90,.95,1),shadow=False); area((3.2,6.0,6.4),2.0,290,(1,.88,.58),to=(0,0,1.9),shadow=False); area((0,-9,1.0),6,55,(1,.94,.86),shadow=False)
    c=bpy.data.cameras.new("c"); q=bpy.data.objects.new("c",c); c.sensor_width=45 if shot.get("fit")=="face" and shot.get("kind")==1 and not shot["people"][0]["look"].get("body") else 36; bpy.context.collection.objects.link(q); sc.camera=q
    if shot.get("wall") and BUILT[0]: S["near"]=nearleaves(q,shot["wall"])
    return q
def nearleaves(cam,wall):
    """One or two leaves right in front of the lens, far out of focus, in the upper corners."""
    o=[]
    for u,v,l,w,ang,col,d in((-1.20,1.07,.92,.60,-133,mix(wall,"#3F7A34",.74),2.6),(1.20,1.0,.70,.46,124,mix(wall,mix(S["pal"][0],"#4F8F3C",.55),.72),2.9)): b=Sprig(); b.grid(AR([[(-w/2,0,0),(w/2,0,0)],[(-w/2,l,0),(w/2,l,0)]]),gm("blur",col)); q=b.done("nearleaf",cam); o.append((q,u,v,ang,d))
    return o
def view(cam,shot,people_,c,t):
    """At the height of the eyes, a slow push along a small arc."""
    who=people_[c["who"]] if c["who"]>=0 and len(people_)>c["who"] else None; u=t-c["t"]; n=int(c["t"]*10)+shot["seed"]; q=1 if math.sin(n*2.4)>0 else -1; dr=q*(.42*math.cos(u*.34+.45)-.10); push=.55*(1-math.exp(-u*.28)); near=c["near"]
    up=lambda o:o["c"].eyez*o["c"].size+step(o["c"])
    if who is None: m=sum(map(up,people_))/len(people_); aim(cam,(dr*1.2,-11.7+push,m+.30),(0,0,m-.62),75)
    else:
        x=who["at"][0]; x+=.09*(x>0)-.09*(x<0); cc=who["c"]; ez=up(who); kd=cc.kind; b=beat(who,t)[0]; pr=b.get("prop") or b.get("call"); wide=b.get("prop") in TWO and not b.get("call"); low=cc.thing; sx=(.15,.24,.16)[kd] if pr and not wide else .02
        if near: aim(cam,(x+dr*.8,-11.3+push,ez+.35),(x+sx+(.08 if low and sx>.1 else 0),0,ez-(.42 if not low else .20)),((124,101,126)[kd] if pr else (134,126,138)[kd]) if not low else (112 if pr else 126))
        else: aim(cam,(x+dr,-11.5+push,ez+(.45 if not low else .90)),(x+sx*.6,0,ez-(.74,.66,.72)[kd] if not low else ez+.04),(84,90,87)[kd] if not low else (94 if pr else 102))
    L=cam.data.lens
    for i,(o,u_,v_,ang,d) in enumerate(S.get("near",[])): hw=10.125/L*d; o.location=(u_*hw*(1-.05*dr*q),v_*hw*16/9,-d); o.scale=(hw,)*3; o.rotation_euler=(0,0,RAD(ang+2.2*math.sin(t*.8+i*2)))
