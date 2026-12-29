"""World: folded paper. Cartons, cones and folded sheets live in a pop-up book: hard sun, hinges, bellows."""
from stage import *
import kit, bmesh, numpy as np
from mathutils.geometry import tessellate_polygon
S={}; BUILT=[False]; GAP=.74; TURN=7; SIDE=1.80
BLUSH="#E8604C"; INK="#1D1626"; WHITE="#F8F4EA"
# ---------- colours ----------
def mix(a,b,k): return "#"+"".join("%02X"%max(0,min(255,round(int(a[i:i+2],16)*(1-k)+int(b[i:i+2],16)*k))) for i in(1,3,5))
def lum(c): return sum(int(c[i:i+2],16)*w for i,w in((1,.30),(3,.59),(5,.11)))/255
tint=lambda c,k:mix(c,"#FFFFFF",k); shade=lambda c,k:mix(c,"#170B2B",k)
def pap(col,kind="card"):
    """A sheet of card. card: matt with a fine grain, cut: its light edge, foil: metal paper, board: brown board with fibres, lit: shines a little itself."""
    key=("P"+kind,col)
    if key in kit._m: return kit._m[key]
    m=bpy.data.materials.new(kind+col); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; p=next(x for x in n if x.type=="BSDF_PRINCIPLED"); kit._m[key]=m; m["col"]=col; m["kind"]=kind
    def s(k,v): p.inputs[k].default_value=v
    s("Base Color",rgb(col)); s("Roughness",.30 if kind=="foil" else .88); s("Specular IOR Level",.5 if kind=="foil" else .22)
    if kind=="foil": s("Metallic",.42)
    if kind=="lit": s("Emission Color",rgb(col)); s("Emission Strength",.55)
    if kind in("card","board","lit"):
        u=n.new("ShaderNodeTexCoord"); t=n.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value=7 if kind!="board" else 5; t.inputs["Detail"].default_value=6; t.inputs["Roughness"].default_value=.72; l.new(u.outputs["UV"],t.inputs["Vector"])
        r=n.new("ShaderNodeMapRange"); a=.09 if kind!="board" else .20; r.inputs["From Min"].default_value=.3; r.inputs["From Max"].default_value=.7; r.inputs["To Min"].default_value=1-a; r.inputs["To Max"].default_value=1+a*.6; l.new(t.outputs[0],r.inputs["Value"])
        x=n.new("ShaderNodeMix"); x.data_type="RGBA"; x.blend_type="MULTIPLY"; x.inputs[0].default_value=1; x.inputs[6].default_value=rgb(col); l.new(r.outputs[0],x.inputs[7]); l.new(x.outputs[2],p.inputs["Base Color"])
    return m
def cut(m):
    """The edge where this sheet was cut: the light inside of the card."""
    c=m.get("col",WHITE); return pap(mix(c,"#FFF6E4",.62 if lum(c)>.12 else .42),"foil" if m.get("kind")=="foil" else "cut")
def crease(m):
    """A scored fold: the print is a little worn there."""
    c=m.get("col",WHITE); return pap(mix(c,"#FFF6E4",.26 if lum(c)>.12 else .20),"foil" if m.get("kind")=="foil" else "cut")
def restyle(name,col,asked):
    if name=="metal": return pap("#EDB23A" if col in("#F3BE4B","#E7B24A") else col,"foil")
    if name in("scr","lp","lamp"): return pap(col,"lit")
    return pap(col,"board" if name in("w1","w2","kw") else "card")
# ---------- sheets ----------
def spot(x=0,y=0,z=0,rx=0,ry=0,rz=0,s=1): return Matrix.Translation((x,y,z))@Matrix.Rotation(math.radians(rz),4,'Z')@Matrix.Rotation(math.radians(ry),4,'Y')@Matrix.Rotation(math.radians(rx),4,'X')@Matrix.Scale(s,4)
def area2(P): return sum(P[i-1][0]*P[i][1]-P[i][0]*P[i-1][1] for i in range(len(P)))
def inset(P,w):
    n=len(P); o=[]
    for i in range(n):
        a,b,c=P[i-1],P[i],P[(i+1)%n]; e=(b[0]-a[0],b[1]-a[1]); f=(c[0]-b[0],c[1]-b[1]); j=math.hypot(*e) or 1; k=math.hypot(*f) or 1; n1=(-e[1]/j,e[0]/j); n2=(-f[1]/k,f[0]/k); q=max(.4,1+n1[0]*n2[0]+n1[1]*n2[1]); o.append((b[0]+(n1[0]+n2[0])/q*w,b[1]+(n1[1]+n2[1])/q*w))
    return o
def disc(r,n=28,rz=None,x=0,z=0,a0=0): rz=rz or r; return [(x+r*math.cos(a0+2*math.pi*i/n),z+rz*math.sin(a0+2*math.pi*i/n)) for i in range(n)]
def rect(w,h,x=0,z=0,c=0):
    """Rectangle from half sizes, with cut corners if c is given."""
    return [(x-w,z-h),(x+w,z-h),(x+w,z+h),(x-w,z+h)] if not c else [(x-w+c,z-h),(x+w-c,z-h),(x+w,z-h+c),(x+w,z+h-c),(x+w-c,z+h),(x-w+c,z+h),(x-w,z+h-c),(x-w,z-h+c)]
def curve(P,n=5,close=True):
    """Points on a soft line through the given ones."""
    N=len(P); o=[]
    for i in range(N if close else N-1):
        a,b,c,d=(P[(i-1)%N],P[i],P[(i+1)%N],P[(i+2)%N]) if close else (P[max(0,i-1)],P[i],P[i+1],P[min(N-1,i+2)])
        for k in range(n): t=k/n; o.append(tuple(.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t**3) for j in range(len(b))))
    return o if close else o+[tuple(P[-1])]
class Bag:
    """Many sheets that become one object. Local places are (right, up, towards the viewer)."""
    def __init__(s): s.v=[]; s.f=[]; s.k=[]; s.m=[]; s.u=[]; s.n=0
    def slot(s,m):
        for i,q in enumerate(s.m):
            if q==m: return i
        s.m.append(m); return len(s.m)-1
    def raw(s,vs,fs,ks,M=None):
        b=len(s.v); s.n+=1; ox,oy=(s.n*2.37)%9,(s.n*1.71)%7; s.u+=[(p[0]+p[1]*.7+ox,p[2]+p[1]*.4+oy) for p in vs]; s.v+=[tuple(M@V(p)) for p in vs] if M else [tuple(p) for p in vs]; s.f+=[tuple(b+i for i in f) for f in fs]; s.k+=ks
    def card(s,P,m,M=None,th=.018,holes=(),w=.010,e=None,push=0,top=False,soft=None):
        """One flat sheet: its face, the light edge around it and its back. top: its upper edge is a fold, not a cut ("mid": the edge on the middle line)."""
        P=[p for i,p in enumerate(P) if math.dist(p,P[i-1])>1e-4]; P=P[::-1] if area2(P)<0 else P; hi=max(z for x,z in P)-.03; tf=s.slot(m) if top or soft else 0
        rings=[P]+[h if area2(h)<0 else h[::-1] for h in holes]; a,b=s.slot(m),s.slot(e or cut(m)); vs=[]; fs=[]; ks=[]; ins=[inset(r,w) for r in rings]; base=[]
        for r,i in zip(rings,ins):
            o=len(vs); n=len(r); base.append(o); vs+=[(x,-push-th,z) for x,z in i]+[(x,-push-th+min(w*.8,th*.9),z) for x,z in r]+[(x,-push,z) for x,z in r]
            for q in range(2): fs+=[(o+q*n+j,o+(q+1)*n+j,o+(q+1)*n+(j+1)%n,o+q*n+(j+1)%n) for j in range(n)]; ks+=[tf if soft and soft(r[j],r[(j+1)%n]) or top and (r[j][1]>hi and r[(j+1)%n][1]>hi if top is True else abs(r[j][0])<1e-6 and abs(r[(j+1)%n][0])<1e-6) else b for j in range(n)]
        if holes:
            idx=[o+j for o,i in zip(base,ins) for j in range(len(i))]; T=tessellate_polygon([[V((x,z,0)) for x,z in i] for i in ins])
            for t in T:
                q=[vs[idx[j]] for j in t]; up=(q[1][0]-q[0][0])*(q[2][2]-q[0][2])-(q[2][0]-q[0][0])*(q[1][2]-q[0][2]); fs.append(tuple(idx[j] for j in (t if up>0 else t[::-1]))); ks.append(a)
        else: n=len(P); fs.append(tuple(range(n))); ks.append(a); fs.append(tuple(range(3*n-1,2*n-1,-1))); ks.append(a)
        s.raw(vs,fs,ks,M)
    def solid(s,vs,fs,ms,M=None,w=.009,e=None):
        """A folded carton: flat sides and a light scored line on every fold. ms: one material or one for each side."""
        bm=bmesh.new(); q=[bm.verts.new(p) for p in vs]; many=isinstance(ms,(list,tuple))
        for i,f in enumerate(fs): g=bm.faces.new([q[j] for j in f]); g.material_index=i if many else 0
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
        if w: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=w,offset_type="OFFSET",segments=1,profile=.5,affect="EDGES",clamp_overlap=True,material=900)
        bm.verts.index_update(); L=list(ms) if many else [ms]; sl=[s.slot(m) for m in L]; ed=s.slot(e or crease(L[0])); s.raw([v.co[:] for v in bm.verts],[[v.index for v in f.verts] for f in bm.faces],[ed if f.material_index==900 else sl[f.material_index] for f in bm.faces],M); bm.free()
    def box(s,r,m,M=None,w=.009,top=(1,1),e=None):
        """A carton from half sizes; top makes the upper end smaller or larger."""
        x,y,z=r; a,b=top; s.solid([(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x*a,-y*b,z),(x*a,-y*b,z),(x*a,y*b,z),(-x*a,y*b,z)],[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7),(3,2,1,0)],m,M,w,e)
    def hull(s,pts,m,M=None,w=.008,e=None):
        """The folded skin around some points: origami without counting faces."""
        bm=bmesh.new(); [bm.verts.new(p) for p in pts]; r=bmesh.ops.convex_hull(bm,input=bm.verts[:]); bmesh.ops.delete(bm,geom=[g for g in set(r["geom_interior"]+r["geom_unused"]) if isinstance(g,bmesh.types.BMVert)],context="VERTS"); bmesh.ops.dissolve_limit(bm,angle_limit=.02,verts=bm.verts[:],edges=bm.edges[:]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
        if w: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=w,offset_type="OFFSET",segments=1,profile=.5,affect="EDGES",clamp_overlap=True,material=900)
        bm.verts.index_update(); a,b=s.slot(m),s.slot(e or crease(m)); s.raw([v.co[:] for v in bm.verts],[[v.index for v in f.verts] for f in bm.faces],[b if f.material_index==900 else a for f in bm.faces],M); bm.free()
    def prism(s,P,y,m,M=None,w=.009,e=None):
        """An outline seen from the front, y deep to both sides."""
        if area2(P)<0: P=P[::-1]
        n=len(P); s.solid([(x,-y,z) for x,z in P]+[(x,y,z) for x,z in P],[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,n+i,n+(i+1)%n,(i+1)%n) for i in range(n)],m,M,w,e)
    def lathe(s,prof,n,m,M=None,w=.007,sq=1,e=None,a0=0):
        """A cone or cup of n flat sides from (radius, height) pairs; sq flattens it from front to back."""
        vs=[]; R=len(prof)
        for r,z in prof: vs+=[(r*math.sin(a0+2*math.pi*i/n),-r*sq*math.cos(a0+2*math.pi*i/n),z) for i in range(n)]
        s.solid(vs,[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(R-1) for i in range(n)]+[tuple(range(n-1,-1,-1)),tuple((R-1)*n+i for i in range(n))],m,M,w,e)
    def zig(s,path,wd,ms,n=9,full=1.2,M=None,view=(0,1,0),e=None,lo=.012,hi=.075,w=.011):
        """A strip of card folded n times along a path; it keeps its length, so it closes when the ends come together. ms(i) gives the card of fold i."""
        P=[V(p) for p in path]; L=[0]
        for a,b in zip(P,P[1:]): L.append(L[-1]+(b-a).length)
        T=L[-1] or 1e-6; amp=max(lo,min(hi,.5*math.sqrt(max(0,(full/n)**2-(T/n)**2)))); vs=[]; fs=[]; ks=[]; j=0; back=V(view); W0=None
        for i in range(n+1):
            d=T*i/n
            while j<len(L)-2 and L[j+1]<d: j+=1
            q=(d-L[j])/((L[j+1]-L[j]) or 1); c=P[j].lerp(P[j+1],q); tg=(P[min(j+2,len(P)-1)]-P[max(0,j-1)]).normalized(); W=tg.cross(back)
            if W.length<.25: W=W0 or V((1,0,0))
            W.normalize(); W=W if W0 is None or W.dot(W0)>0 else -W; W0=W; N=W.cross(tg); c=c+N*(amp if i%2 else -amp); h=(wd(i/n) if callable(wd) else wd)/2; vs+=[c-W*h,c-W*(h-w),c+W*(h-w),c+W*h]
        for i in range(n):
            m=ms(i) if callable(ms) else ms; a,b=s.slot(m),s.slot(e or cut(m)); o=i*4
            for k in range(3): fs.append((o+k,o+k+1,o+k+5,o+k+4)); ks.append(a if k==1 else b)
        s.raw(vs,fs,ks,M)
    def fan(s,r0,r1,a0,a1,n,m,M=None,dep=.03,w=.012,m2=None,e=None,push=0,wave=0):
        """A pleated fan between two angles (0 is up, degrees to the right); n pleats, dep deep. wave cuts the rim in points."""
        a,b,c=s.slot(m),s.slot(e or cut(m)),s.slot(m2 or m); vs=[]; fs=[]; ks=[]
        for i in range(2*n+1):
            g=math.radians(a0+(a1-a0)*i/(2*n)); d=dep if i%2 else 0; R=r1+(wave if i%2 else 0); u,v=math.sin(g),math.cos(g); q=(r0-R+w)/(r0-R) if r0!=R else 0
            for r,k in((r0,.25),(R-w,1),(R,1)): vs.append((u*r,-push-d*k,v*r))
        for i in range(2*n):
            o=i*3; fs+=[(o,o+1,o+4,o+3),(o+1,o+2,o+5,o+4)]; ks+=[a if i%2 else c,b]
        s.raw(vs,fs,ks,M)
    def coil(s,r,dep,m,M=None,turns=2.3,t=.013,spin=0,out=1,e=None):
        """A rolled strip of paper seen from its cut side, the curl of paper people."""
        n=int(turns*13); a,b=s.slot(m),s.slot(e or cut(m)); vs=[]; fs=[]; ks=[]
        for i in range(n+1):
            q=i/n; g=spin+out*2*math.pi*turns*q; R=r*(.16+.84*q); u,v=math.cos(g),math.sin(g); d=dep*(1-.25*q)
            for k,y in((R-t,-d),(R,-d),(R,0),(R-t,0)): vs.append((k*u,y,k*v))
        for i in range(n):
            o=i*4; fs+=[(o,o+4,o+5,o+1),(o+1,o+5,o+6,o+2),(o+3,o+7,o+4,o)]; ks+=[b,a,a]
        s.raw(vs,fs,ks,M)
    def band(s,T,B,F,m,w=.010,e=None,M=None):
        """A bent strip between an upper and a lower line, given as (x, z, how far it stands off) and laid on the surface F."""
        a,b=s.slot(m),s.slot(e or cut(m)); n=len(T); vs=[]; fs=[]; ks=[]
        for p,q in zip(T,B):
            L=max(1e-4,math.dist(p,q)); k=min(.45,w/L)
            for j,d in((0,-.6*w),(k,0),(1-k,0),(1,-.6*w)): vs.append(F(p[0]+(q[0]-p[0])*j,p[1]+(q[1]-p[1])*j,p[2]+(q[2]-p[2])*j+d))
        for i in range(n-1):
            for j in range(3): o=i*4+j; fs.append((o,o+1,o+5,o+4)); ks.append(a if j==1 else b)
        s.raw(vs,fs,ks,M)
    def line(s,P,w,m,M=None,push=.003):
        """A printed line."""
        n=len(P); vs=[]
        for i in range(n):
            a,b,c=P[max(0,i-1)],P[i],P[min(n-1,i+1)]; d=V((b[0]-a[0],b[1]-a[1])); e=V((c[0]-b[0],c[1]-b[1])); d=d if d.length>1e-6 else e; e=e if e.length>1e-6 else d; d.normalize(); e.normalize(); k=(d+e); k=k.normalized() if k.length>.1 else d; q=w/2/max(.5,k.dot(d)); vs+=[(b[0]-k.y*q,-push,b[1]+k.x*q),(b[0]+k.y*q,-push,b[1]-k.x*q)]
        s.raw(vs,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(n-1)],[s.slot(m)]*(n-1),M)
    def gem(s,P,k,d,m,M=None,back=.6,w=.009,at=(0,0),e=None):
        """A folded body with a flat front: the outline, and a smaller one that stands forward."""
        if area2(P)<0: P=P[::-1]
        n=len(P); I=[(at[0]+(x-at[0])*k,at[1]+(z-at[1])*k) for x,z in P]; s.solid([(x,-d,z) for x,z in I]+[(x,0,z) for x,z in P]+[(x,d*back,z) for x,z in I],[tuple(range(n)),tuple(range(3*n-1,2*n-1,-1))]+[(o+i,o+n+i,o+n+(i+1)%n,o+(i+1)%n) for o in(0,n) for i in range(n)],m,M,w,e)
    def leaf(s,l,w,m,M=None,vein=None,fold_=.28,side=5):
        """A cut leaf with a crease down the middle, growing upwards."""
        E=[(math.sin(math.pi*(i/side)**.82)*w/2,l*i/side) for i in range(side+1)]; a,b=s.slot(m),s.slot(cut(m)); c=s.slot(vein or crease(m)); vs=[]; fs=[]; ks=[]
        for q in(-1,1):
            o=len(vs)
            for x,z in E: vs+=[(0,0,z),(q*.006,-.002,z),(q*max(0,x-.009),-(max(0,x-.009))*fold_,z),(q*x,-x*fold_+.004,z)]
            for i in range(side):
                for j,k in((0,c),(1,a),(2,b)): f=(o+i*4+j,o+i*4+j+1,o+i*4+j+5,o+i*4+j+4); fs.append(f if q>0 else f[::-1]); ks.append(k)
        s.raw(vs,fs,ks,M)
    def done(s,name,parent=None,at=(0,0,0)):
        if not s.f: return None
        me=bpy.data.meshes.new(name); me.from_pydata([(x-at[0],y-at[1],z-at[2]) for x,y,z in s.v] if any(at) else s.v,[],s.f); [me.materials.append(m) for m in s.m]; me.polygons.foreach_set("material_index",s.k)
        ix=np.empty(len(me.loops),"i"); me.loops.foreach_get("vertex_index",ix); me.uv_layers.new(name="u").data.foreach_set("uv",np.array(s.u,"f")[ix].ravel()); me.update()
        o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); o.parent=parent; return o
def empty(name,parent,at): e=bpy.data.objects.new(name,None); bpy.context.collection.objects.link(e); e.parent=parent; e.location=at; return e
class Paper(Ch):
    """Whatever stage.py builds from soft shapes comes out cut and folded here."""
    def blob(s,c,r,m,e=(1,1),head=False,rot=None,bend=None,seg=None,col=None,sub=0):
        b=Bag(); M=Matrix.Translation(c)@((Matrix.Rotation(math.radians(rot[2]),4,'Z')@Matrix.Rotation(math.radians(rot[1]),4,'Y')@Matrix.Rotation(math.radians(rot[0]),4,'X')) if rot else Matrix()); x,y,z=r; w=min(.009,.3*min(r)); m=m or pap(WHITE)
        if e[0]<.58 and e[1]<.58: b.box((x,max(y,.004),z),m,M,w)
        elif e[0]<.65: b.lathe([(x,-z),(x,z)],12,m,M,w,sq=y/x)
        elif y<.62*min(x,z): b.card(disc(x,20,z),m,M,th=2*y,push=-y,w=w)
        else: b.lathe([(x*.02,-z),(x*.75,-z*.66),(x,0),(x*.75,z*.66),(x*.02,z)],9,m,M,w,sq=y/x)
        return b.done(s.n,s.head if head else s.root)
    def tube(s,pts,rad,m,head=False,res=20):
        P=[V(p) for p in (curve([tuple(p) for p in pts],4,False) if len(pts)>2 else pts)]; n=len(P); rad=rad if isinstance(rad,(list,tuple)) else [rad]*len(pts); b=Bag(); T=[]; q=lambda i:i/(n-1)*(len(rad)-1)
        a,k_=b.slot(m),b.slot(cut(m)); vs=[]; fs=[]; ks=[]; U=None
        for i,p in enumerate(P):
            d=(P[min(i+1,n-1)]-P[max(0,i-1)]).normalized(); W=d.cross(V((0,1,0)))
            if W.length<.2: W=U or V((1,0,0))
            W.normalize(); W=W if U is None or W.dot(U)>0 else -W; U=W; N=W.cross(d); N=N if N.y<0 else -N; f=q(i); j=min(int(f),len(rad)-1); r=rad[j]+(rad[min(j+1,len(rad)-1)]-rad[j])*(f-j); w=min(.009,r*.35); h=min(.016,r*.6)
            for u,v in((-1,-1),(-1,.4),(-1+w/r,1),(1-w/r,1),(1,.4),(1,-1)): vs.append(p+W*u*r+N*v*h)
        for i in range(n-1):
            for j in range(6): o=i*6; fs.append((o+j,o+(j+1)%6,o+6+(j+1)%6,o+6+j)); ks.append(a if j in(2,5) else k_)
        fs+=[tuple(range(6)),tuple((n-1)*6+j for j in range(6))]; ks+=[k_,k_]; b.raw(vs,fs,ks); return b.done(s.n,s.head if head else s.root)
# ---------- how each feeling looks ----------
# brow inner height, outer height, fold in its middle | upper lid, its slant (+ is inner side up), lower lid | pupil size, look x, look z | mouth
MOOD={"calm":(.222,.205,.034,.115,0,.05,1.02,0,.004),"happy":(.245,.215,.050,0,0,.24,1.06,0,.012),"proud":(.215,.235,.030,.28,-4,.16,1,0,-.012),"worried":(.285,.165,.006,.06,15,.06,.86,.014,.022),"sad":(.262,.135,.004,.30,17,0,.98,0,-.040),"angry":(.120,.250,-.006,.26,-24,.12,.80,0,0),"shocked":(.330,.300,.045,-.10,0,-.05,.66,0,.004),"tired":(.180,.150,.010,.56,6,.12,.92,0,-.030)}
# corner height, half width, opening, how round the opening is (0 corner to corner, 1 a tall O), teeth, crookedness
MOUTH={"calm":(.030,.115,0,0,0,0),"happy":(.062,.165,.62,0,1,0),"proud":(.050,.130,0,0,0,.030),"worried":(-.016,.120,0,0,0,.016),"sad":(-.088,.135,0,0,0,0),"angry":(-.040,.135,.30,0,2,0),"shocked":(-.004,.085,.95,1,0,0),"tired":(-.030,.085,.20,.6,0,.010)}
# each hand: x outwards, y, z, turn of the hand (0 fingers up, 90 outwards, 180 down), how far the elbow goes out | body: stretch, lean, shoulders | head: nod, tilt, turn
POSE={"calm":((.66,-.20,1.16,168,.13,0),(.66,-.20,1.16,168,.13,0),(0,0,0),(1,2,0)),"happy":((.98,-.24,2.30,20,.16,0),(1.00,-.24,2.46,14,.16,0),(.07,-3,.03),(-5,-6,0)),"proud":((.50,-.26,1.27,222,.46,0),(.50,-.26,1.27,222,.46,0),(.09,-6,.02),(-9,4,0)),
 "worried":((.12,-.66,1.42,-58,.34,.25),(.19,-.72,1.62,-34,.36,.25),(-.06,4,.06),(5,-7,-6)),"sad":((.47,-.10,1.00,182,.03,0),(.47,-.10,1.00,182,.03,0),(-.19,9,-.08),(17,-5,0)),"angry":((.60,-.50,1.52,-14,.52,1),(.62,-.52,1.86,-10,.50,1),(-.02,11,.07),(3,-4,0)),
 "shocked":((.70,-.34,2.40,-10,.34,0),(.70,-.34,2.40,-10,.34,0),(.19,-7,.06),(-5,0,0)),"tired":((.52,-.22,.90,186,.03,0),(.50,-.12,.88,182,.03,0),(-.15,6,-.09),(12,12,0))}
def spring(dt,w=15,d=7.5): return 1-math.exp(-d*dt)*(math.cos(w*dt)+d/w*math.sin(w*dt)) if dt>0 else 0
hill=lambda u:math.sin(math.pi*u)**2 if 0<u<1 else 0
# ---------- the face ----------
def lid(R,cov,slant,up=1):
    """The part of a disc above a line; the line sinks as the lid folds down. Gives the line and the whole outline."""
    c=max(0,min(1,cov)); z=R*(1-2.0*c); k=math.tan(math.radians(slant)); b=.46*R*max(0,c-.40)/.60; A,B,C=1+k*k,2*k*z,z*z-R*R; q=math.sqrt(max(1e-6,B*B-4*A*C)); x0,x1=(-B-q)/(2*A),(-B+q)/(2*A); N=10
    if c>.93: x0,x1=-R*.94,R*.94; z=-R*.34; k*=.3
    L=[(x0+(x1-x0)*i/N,z+k*(x0+(x1-x0)*i/N)-b*(1-(2*i/N-1)**2)) for i in range(N+1)]; a0,a1=math.atan2(L[-1][1],L[-1][0]),math.atan2(L[0][1],L[0][0]); a1+=2*math.pi if a1<=a0 else 0; T=[(R*math.cos(a0+(a1-a0)*i/16),R*math.sin(a0+(a1-a0)*i/16)) for i in range(1,16)]
    return [(x,y*up) for x,y in L],[(x,y*up) for x,y in L+T]
def lidcut(E,cov,slant):
    """The same for an eye with corners: the upper part of its outline above a line."""
    zs=[z for x,z in E]; hi,lo=max(zs),min(zs); c=max(0,min(1,cov)); k=math.tan(math.radians(slant))*(1-c); z0=hi-(hi-lo)*(.93*c); o=[]; L=[]; f=lambda p:p[1]-(z0+k*p[0])
    for i in range(len(E)):
        a,b=E[i-1],E[i]; fa,fb=f(a),f(b)
        if fa*fb<0: t=fa/(fa-fb); q=(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t); o.append(q); L.append(q)
        if fb>=0: o.append(b)
    return sorted(L),o
def visage(b,c,E,Q,say,blink,see):
    """Eyes, brows and the pop-up mouth of this very moment, all cut from paper."""
    bi,bo,bm_,lu,sl,ll,ps,px,pz=E; look=c.look; D=c.face; F=D["F"]; at=D["at"]; R=D["eye"]; er=D.get("er",1.06); ex,ez=D["ex"],D["ez"]; fem=look.get("woman"); sk=look.get("skin","#B87444"); dark=look.get("eye","#17120F"); dark=dark if lum(dark)<.4 else "#17120F"; thing=c.thing; cor=D.get("corner")
    ink=pap(shade(dark,.15)); wh=pap("#FBF9F2"); LID=pap(c.lidc); br=pap(tint(look.get("brow","#241C1A"),.06)) if not thing else pap(c.browc); k=R/.135; kz=k*er/1.06; fl=lambda P,q:[(x*q,z) for x,z in P]
    for q in(-1,1):
        x=q*ex; W=fl([(u*R,v*R) for u,v in cor],q) if cor else disc(R*1.02,26,R*er); b.card(W,wh,at(x,ez,.012),th=.020)
        r=.078*k*ps*D.get("pu",1); dx=max(-.045,min(.045,(px+see[0])))*k; dz=max(-.05,min(.05,(pz+see[1])))*k; dx-=q*.008*k; n=8 if cor else 20
        b.card(disc(r,n,r*er*1.03,a0=math.pi/8 if cor else 0),ink,at(x+dx,ez+dz,.034),th=.012,w=.006,e=pap(tint(dark,.22),"cut")); b.card(disc(.024*k,4 if cor else 9),wh,at(x+dx+.026*k,ez+dz+.034*kz,.047),th=.006,w=.003); b.card(disc(.011*k,7),wh,at(x+dx-.028*k,ez+dz-.034*kz,.047),th=.005,w=.002)
        cov=max(-.02,lu)+(1.0-max(0,lu))*blink; RL=R*1.10; Ek=[(u*1.10,v*1.12) for u,v in W]; H=(max(v for u,v in Ek)-min(v for u,v in Ek))/2
        if fem or thing and look.get("woman"):
            for g,l in((38,.060),(58,.066),(78,.052)): a=math.radians(g); u,v=math.sin(a)*q,math.cos(a); p0=(u*R*.95,(v*R*.98*er/1.06 if not cor else v*H*.95)-2*H*.50*max(0,cov-.1)); b.card([(p0[0]-v*.016*k,p0[1]+u*.016*k),(p0[0]+v*.016*k,p0[1]-u*.016*k),(p0[0]+u*(l*k+.03),p0[1]+v*(l*k+.03)+.012)],ink,at(x,ez,.046),th=.008,w=.003)
        if cov>.03:
            if cor: L,T=lidcut(Ek,cov,-sl*q)
            else: L,T=lid(RL,cov,-sl*q); L=[(u,v*er/1.06) for u,v in L]; T=[(u,v*er/1.06) for u,v in T]
            if len(L)>1 and len(T)>2: up=.022*min(1,cov); th=(.015 if fem else .009)+.010*blink; b.card(T,LID,at(x,ez,.050+up),th=.016); b.band([(u,v+.004,.072+up) for u,v in L],[(u,v-th*k,.070+up) for u,v in L],lambda X,Z,P,G=at(x,ez,0):G@V((X,-P,Z)),ink,w=.002,e=ink)
        if ll>.03 and blink<.8:
            if cor: L,T=lidcut([(u,-v) for u,v in Ek],ll*1.1,0); T=[(u,-v) for u,v in T]
            else: L,T=lid(RL,ll,0,-1); T=[(u,v*er/1.06) for u,v in T]
            if len(T)>2: b.card(T,pap(c.lowc),at(x,ez,.050),th=.014)
        h=(.034 if fem else .052)*k*(1.15 if thing else 1); up=D.get("brow",0); d=-.018*blink; i0,i1,i2=(x-q*.112*k,bi),(x+q*.004*k,(bi+bo)/2+bm_),(x+q*.128*k,bo); o=[(px_,ez+(z+up)*kz+d) for px_,z in(i0,i1,i2)]; o=curve(o,4,False) if D.get("round") else o; g_=[(.52,.62,.24)[0]+((.62-.52)*i/(len(o)//2) if i<=len(o)//2 else .10-(.62-.24)*(i-len(o)//2)/(len(o)//2)) for i in range(len(o))] if len(o)>3 else (.52,.62,.24)
        b.band([(X,Z+h*g,.060) for (X,Z),g in zip(o,g_)],[(X,Z-h*min(g,.45),.044) for (X,Z),g in zip(o,g_)],lambda X,Z,P:F(X,Z,P),br,w=.009)
    # the mouth: a slit in the face with one flap above and one below that fold out from their creases
    cu,w,op,ro,te,cr=Q; my=D["mz"]; n=D.get("mn",7); w*=D.get("mw",1); lip=pap(c.lipc); lp2=pap(shade(c.lipc,.10)); D_=pap("#5E1220"); T_=pap("#F0695F"); op=max(op,0); full=min(1,op); X=[-1+2*i/(n-1) for i in range(n)]
    ww=w*(1-.18*full*(1-ro)*(1 if cu<0 else 0)-.10*say*(1-ro)); H=(.215 if ro>.5 else .175)*full; slit=lambda x:cu*(abs(x)**1.6)+cr*x-(.4*cu)
    env=lambda x:max(0,1-abs(x)**(2.0+1.2*(1-ro)))**(.55 if ro>.5 else .75); wob=lambda x:0
    if cu<0 and te!=2 and ro<.3: U=[slit(x)+H*.62*env(x) for x in X]; B=[slit(x)-H*.38*env(x) for x in X]
    elif te==2: U=[slit(x)+H*.55*env(x)**.4 for x in X]; B=[slit(x)-H*.75*env(x)**.35 for x in X]
    elif ro>.5: U=[slit(x)+H*.5*env(x) for x in X]; B=[slit(x)-H*.55*env(x) for x in X]
    else: U=[slit(x)-.006*env(x) for x in X]; B=[slit(x)-H*env(x) for x in X]
    if c.zigzag and op<.12: U=[u+(.017 if i%2 else -.017)*c.zigzag for i,u in enumerate(U)]; B=[u+(.017 if i%2 else -.017)*c.zigzag for i,u in enumerate(B)]
    gap=.010; hu=[(.018+.034*env(x)) for x in X]; hl=[(.020+.042*env(x)) for x in X]; tu=math.radians(18+58*full); G=lambda x,z,p:F(x,my+z,p); P=[x*ww for x in X]
    b.band([(p,u+gap+h*.3,.016) for p,u,h in zip(P,U,hu)],[(p,v-gap-h*.3,.016) for p,v,h in zip(P,B,hl)],G,D_,w=.002,e=D_)
    if te==1 and full>.2: j=[i for i,x in enumerate(X) if abs(x)<.9]; t=min(1,(full-.2)/.3); b.band([(P[i],U[i]+.012,.024) for i in j],[(P[i],max(B[i]+.012,U[i]-.050*t),.024) for i in j],G,wh,w=.004)
    if te==2 and full>.1:
        j=list(range(1,n-1)); mid=[(U[i]+B[i])/2 for i in range(n)]; g=.008+.05*say
        b.band([(P[i]*.97,U[i]+.008,.024) for i in j],[(P[i]*.97,mid[i]+g,.024) for i in j],G,wh,w=.004); b.band([(P[i]*.97,mid[i]-g,.024) for i in j],[(P[i]*.97,B[i]-.008,.024) for i in j],G,wh,w=.004)
        for i in j[1:-1] if n>5 else []: b.band([(P[i]-.004,U[i]+.008,.027),(P[i]+.004,U[i]+.008,.027)],[(P[i]-.004,B[i]-.008,.027),(P[i]+.004,B[i]-.008,.027)],G,D_,w=.001,e=D_)
    if full>.30 and te!=2: t=min(1,(full-.3)/.3); j=[i for i,x in enumerate(X) if abs(x)<.72]; b.band([(P[i]*.86,B[i]+(.010+.055*t*env(X[i]/.72 if abs(X[i])<.72 else 1)),.023) for i in j],[(P[i]*.86,B[i]-.006,.023) for i in j],G,T_,w=.004)
    b.band([(p,u+gap+h,.018) for p,u,h in zip(P,U,hu)],[(p,u+gap+h-(h*math.cos(tu)),.018+h*math.sin(tu)+.010) for p,u,h in zip(P,U,hu)],G,lip,w=.007)
    b.band([(p,v-gap-h+(h*math.cos(tu)),.018+h*math.sin(tu)+.012) for p,v,h in zip(P,B,hl)],[(p,v-gap-h,.018) for p,v,h in zip(P,B,hl)],G,lp2,w=.007)
# ---------- hands, arms and legs ----------
MITT=[(-.070,0),(-.104,.075),(-.112,.165),(-.098,.245),(-.050,.292),(.008,.300),(.058,.272),(.080,.215),(.084,.150),(.080,.075),(.068,0)]; THUMB=[(-.050,.050),(-.118,.098),(-.172,.158),(-.190,.205),(-.164,.232),(-.126,.212),(-.085,.165),(-.045,.130)]
FIST=[(-.070,0),(-.118,.050),(-.128,.112),(-.118,.170),(-.066,.200),(.004,.204),(.066,.194),(.100,.158),(.104,.100),(.088,.050),(.068,0)]; FTHUMB=[(-.105,.060),(-.122,.092),(-.096,.128),(-.030,.140),(.034,.132),(.052,.100),(.022,.074),(-.045,.058)]
def hand(b,at_,ang,q,m,s=1,grip=0,near=(0,-1,0),fist=0):
    """A cut mitten. ang: 0 fingers up, 90 outwards, 180 down; it turns over like a card on the way."""
    a=math.radians(ang)*q; Fd=V((math.sin(a),0,math.cos(a))); N=V(near); N=(N-Fd*N.dot(Fd)).normalized(); U=Fd.cross(N); fl=math.pi*ease((abs(ang)-62)/56); R=Matrix.Rotation(fl*q,3,Fd); N,U=R@N,R@U
    M=Matrix(((U.x*q*s,-N.x*s,Fd.x*s,at_[0]),(U.y*q*s,-N.y*s,Fd.y*s,at_[1]),(U.z*q*s,-N.z*s,Fd.z*s,at_[2]),(0,0,0,1)))
    sh=lambda A,B:[((x+(u-x)*fist)*q,y+(v-y)*fist) for (x,y),(u,v) in zip(A,B)]; b.card(curve(sh(MITT,FIST),2),m,M,th=.026+.03*fist,w=.011); T=sh(THUMB,FTHUMB)
    if grip: T=[(x*.55+(.02*(1 if q>0 else -1)),y+.06) for x,y in T]
    b.card(curve(T,2),m,M,th=.022,push=.030+.03*fist+grip,w=.010)
    for x in(-.028,.026): b.card(rect(.0035,.052-.022*fist,x*(1+.35*fist),.225-.055*fist),pap(shade(m["col"],.42),"cut"),M,th=.003,push=.026+.03*fist,w=.001)
def bow(a,c,bulge,q):
    """The way of an arm from the shoulder to the hand, the elbow outwards."""
    a,c=V(a),V(c); d=c-a; n=V((q,.10,-.30)); u=d.normalized() if d.length>1e-5 else V((0,0,-1)); n=(n-u*n.dot(u)).normalized(); m=(a+c)/2+n*bulge*1.35; return [a*(1-t)**2+m*2*t*(1-t)+c*t*t for t in[i/12 for i in range(13)]]
# ---------- kind 0: little gable-top cartons ----------
HIP=.98; NECK=2.04
def onface(Y,zc): return (lambda x,z,p:V((x,-Y-p,z+zc))),(lambda x,z,p:Matrix.Translation((x,-Y-p,z+zc)))
def pencil(b,M):
    y=pap("#F2A32C"); b.card(rect(.022,.15),y,M,th=.03); b.card([(-.022,.15),(.022,.15),(.006,.195),(-.006,.195)],pap("#F3D9B0"),M,th=.03); b.card([(-.007,.192),(.007,.192),(0,.215)],pap(INK),M,th=.031,w=.002); b.card(rect(.024,.024,0,-.165),pap("#E8604C"),M,th=.031)
def specs(b,c,round_,col):
    D=c.face; m=pap(col); R=D["eye"]*1.36
    for q in(-1,1):
        P=(lambda r:disc(r,22)) if round_ else (lambda r:rect(r*1.02,r*.86,c=r*.22)); b.card(P(R),m,D["at"](q*D["ex"],D["ez"]-.004,.094),th=.018,holes=[P(R-.034)],w=.008)
        b.card([(0,-.014),(q*.10,-.010),(q*.10,.012),(0,.014)],m,D["at"](q*(D["ex"]+R-.006),D["ez"]+.03,.084),th=.014,w=.005)
    g=D["ex"]-R; b.band([(-g-.02,D["ez"]+.028,.100),(0,D["ez"]+.044,.112),(g+.02,D["ez"]+.028,.100)],[(-g-.02,D["ez"]+.002,.100),(0,D["ez"]+.016,.112),(g+.02,D["ez"]+.002,.100)],D["F"],m,w=.006)
def tash(b,c,m):
    D=c.face; z=D["mz"]+.098
    for q in(-1,1): b.card(curve([(q*x,y) for x,y in((-.006,.026),(.070,.044),(.150,.022),(.232,.074),(.214,-.008),(.130,-.052),(.045,-.046),(-.006,-.020))],3),m,D["at"](0,z,.052)@Matrix.Rotation(q*.10,4,'Z'),th=.020)
def fanbeard(b,c,m,m2,X,Z):
    D=c.face; z=D["mz"]; b.fan(.205,.43,97,263,9,m,D["at"](0,z+.012,.012),dep=.045,m2=m2,wave=.020); b.fan(.19,.34,104,256,7,m2,D["at"](0,z+.006,.045),dep=.030,m2=m,wave=.014)
    for q in(-1,1): b.card([(q*x*X,y*Z) for x,y in((1.05,.16),(1.05,-.50),(.80,-.62),(.62,-.52),(.84,-.36),(.90,.16))],m,D["at"](0,0,.008),th=.018)
def head0(c,look,b):
    w,h,sq=look.get("head",[1,1,0]); X,Y,Z=.50*w,.38,.47*h; zc=Z+.03; F,at=onface(Y,zc); hair=look.get("hair","crop"); sk=pap(look.get("skin","#B87444")); hc=look.get("hairColor","#241C1A"); c.hairc=hc=tint(hc,.07) if lum(hc)<.3 else mix(hc,"#F4F0E6",.3)
    m=pap(hc); m2=pap(tint(hc,.10) if lum(hc)<.5 else shade(hc,.10)); m3=pap(shade(hc,.25)); hat=pap(look.get("hatColor",S["pal"][1])); hat2=pap(shade(look.get("hatColor",S["pal"][1]),.12)); hat3=pap(tint(look.get("hatColor",S["pal"][1]),.25))
    c.face=dict(F=F,at=at,eye=.136,ex=.208*w,ez=.025,mz=-.262*h if look.get("beard","none") in("moustache","both") else -.245*h,mn=7,mw=w); ch=.13*(1-sq)+.012; X0=X*(.88+.10*sq)
    b.prism([(-X0,-Z+ch),(-X0+ch*.9,-Z),(X0-ch*.9,-Z),(X0,-Z+ch),(X,Z*.2),(X,Z),(-X,Z),(-X,Z*.2)],Y,sk,spot(0,0,zc)); up=lambda P:[(x*X,z*Z) for x,z in P]; front=lambda P,mm,push=.004,**k:b.card(up(P),mm,at(0,0,push),top=True,**k)
    H=.20; ro=.022
    def roof(mm,H,fin=None,xs=1.04,tilt=0,rg=.97):
        x=X*xs; b.solid([(-x,-Y-ro,Z),(x,-Y-ro,Z),(x,Y+ro,Z),(-x,Y+ro,Z),(-x*rg,tilt,Z+H),(x*rg,tilt,Z+H)],[(0,1,5,4),(2,3,4,5),(1,2,5),(3,0,4),(3,2,1,0)],mm,spot(0,0,zc),e=pap(tint(mm["col"],.10),"cut"))
        if fin: b.card([(u*X,Z+H-.03+v) for u,v in fin],mm,spot(0,tilt,zc),th=.04,push=-.02)
    def sides(z1,z2,mm=None):
        mm=mm or m
        for q in(-1,1): b.card([(q*u,v) for u,v in((-Y-ro,Z),(-Y-ro,z1),(-Y*.45,z1),(-Y*.30,z2),(Y,z2),(Y,Z))],mm,spot(q*X,0,zc,rz=90*q),th=.022)
        b.card([(-X,Z),(-X,z2),(X,z2),(X,Z)],mm,spot(0,Y,zc,rz=180),th=.02)
    teeth=[(-1.05,1),(-1.05,.10),(-.90,.06),(-.84,.44),(-.66,.66),(-.45,.50),(-.24,.68),(-.02,.52),(.20,.68),(.42,.50),(.64,.66),(.84,.44),(.90,.06),(1.05,.10),(1.05,1)]; clean=[(-1.05,1),(-1.05,.10),(-.90,.06),(-.86,.52),(-.66,.80),(.66,.80),(.86,.52),(.90,.06),(1.05,.10),(1.05,1)]
    if hair=="crop": roof(m,H,[(-1,0),(1,0),(.96,.10),(.78,.06),(.62,.13),(.42,.07),(.22,.15),(.02,.08),(-.20,.15),(-.42,.07),(-.62,.13),(-.80,.06),(-.96,.10)]); front(teeth,m); sides(.04,-.10)
    elif hair=="side":
        roof(m,H,[(-1,0),(1,0),(1.10,.07),(.80,.055),(.86,.15),(.44,.10),(.46,.215),(.02,.14),(-.02,.26),(-.42,.17),(-.52,.25),(-.90,.12)]); front(clean,m3); sides(.04,-.10); front([(-.62,1.03),(-.70,.72),(-.20,.62),(.30,.50),(.70,.26),(.93,-.02),(1.10,.30),(1.10,.80),(1.03,1.03)],m2,.030); front([(-.62,1.05),(-.62,.86),(0,.80),(.52,.62),(.86,.36),(1.12,.44),(1.12,.82),(1.03,1.05)],m,.056); front([(-.55,1.05),(-.66,.70),(-.88,.42),(-1.10,.30),(-1.10,.82),(-1.03,1.05)],m,.030)
    elif hair=="slick":
        roof(m3,.22,None); front(clean,m3); sides(.02,-.14)
        for i,(x0,z0,x1,z1,v,k) in enumerate(((.62,.70,1.16,1.62,.62,.10),(.34,.72,.92,1.92,.64,.12),(.04,.74,.52,2.08,.66,.12),(-.28,.74,.06,2.06,.66,.12),(-.58,.70,-.42,1.90,.62,.10),(-.84,.60,-.86,1.58,.52,.06))): b.card(up(lock(x0,z0,x1,z1,v,k,n=8,root=.80)),(m,m2,m,m2,m,m2)[i],at(0,0,.006+.015*i)@Matrix.Rotation(math.radians(-9),4,'X'),th=.018)
        front([(-1.02,.50),(-.60,.80),(0,.90),(.60,.80),(1.02,.50),(1.04,.72),(.60,.98),(0,1.08),(-.60,.98),(-1.04,.72)],m,.100)
    elif hair=="spark":
        roof(m,H); front(teeth,m); sides(.04,-.10)
        for y,mm,P in((.08,m3,[(-.9,0),(.9,0),(.98,.26),(.60,.20),(.46,.50),(.16,.24),(-.04,.62),(-.26,.26),(-.60,.48),(-.66,.18),(-1.0,.24)]),(-.03,m,[(-.94,0),(.94,0),(.80,.14),(.74,.42),(.40,.18),(.24,.56),(-.02,.22),(-.30,.52),(-.42,.18),(-.86,.38),(-.82,.12)])): b.card([(u*X,Z+H-.04+v) for u,v in P],mm,spot(0,y,zc),th=.03)
    elif hair=="curly":
        roof(m3,.20,None); front(teeth,m3); sides(.0,-.22)
        for i,(x,z,r,y) in enumerate(((-.86,.62,.15,.02),(.88,.60,.15,.02),(-.50,.98,.17,.05),(0,1.06,.18,.07),(.50,.98,.17,.05),(-1.10,1.02,.16,-.12),(1.10,1.02,.16,-.12),(-.72,1.42,.18,-.10),(-.18,1.56,.19,-.08),(.40,1.52,.18,-.10),(.86,1.34,.16,-.12),(-1.12,.36,.14,-.16),(1.12,.36,.14,-.16),(-.42,1.84,.15,-.26),(.12,1.94,.16,-.28),(.62,1.80,.14,-.26))): b.coil(r,.15,(m,m2,m)[i%3],at(x*X,z*Z,y),spin=i*1.7,out=-1 if x>0 else 1,t=.016)
    elif hair=="bald":
        b.prism([(-X,Z),(X,Z),(X*.94,Z+.05),(X*.62,Z+.10),(-X*.62,Z+.10),(-X*.94,Z+.05)],Y*.98,sk,spot(0,0,zc)); b.card(rect(X*.55,.010),pap(shade(look["skin"],.16),"cut"),at(0,Z+.045,.0)@Matrix.Rotation(-.9,4,'X'),th=.004)
        for q in(-1,1): [b.card([(q*x,z) for x,z in((X-.06,.24-.085*i),(X+.085-.012*i,.21-.085*i),(X+.06-.012*i,.10-.085*i),(X-.05,.09-.085*i))],m if i%2 else m2,at(0,0,-.10-.02*i),th=.02) for i in range(4)]
    elif hair in("plait","long","bun"):
        x=X*1.04; b.solid([(-x,-Y-ro,Z),(x,-Y-ro,Z),(x,Y+ro,Z),(-x,Y+ro,Z),(-x*.84,-Y*.55,Z+.155),(x*.84,-Y*.55,Z+.155),(x*.84,Y*.7,Z+.155),(-x*.84,Y*.7,Z+.155),(-x*.42,-Y*.12,Z+.225),(x*.42,-Y*.12,Z+.225),(x*.42,Y*.4,Z+.225),(-x*.42,Y*.4,Z+.225)],[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,9,8),(5,6,10,9),(6,7,11,10),(7,4,8,11),(8,9,10,11),(3,2,1,0)],m,spot(0,0,zc),e=pap(tint(hc,.12),"cut")); b.raw([(-.014,-Y-ro-.004,Z+.012),(.014,-Y-ro-.004,Z+.012),(.009,-Y*.55-.005,Z+.160),(-.009,-Y*.55-.005,Z+.160)],[(0,1,2,3)],[b.slot(pap(shade(look["skin"],.12)))],spot(0,0,zc)); low=-.10 if hair!="long" else -.95; sides(low,low)
        for q in(-1,1): front([(q*x,z) for x,z in((0,1.03),(0,.92),(.20,.74),(.55,.60),(.84,.30),(.90,low+.12),(1.0,low),(1.09,low),(1.09,.80),(1.03,1.03))],m if q<0 else m2,.006 if q<0 else .010); front([(q*x,z) for x,z in((.02,1.05),(.30,.90),(.66,.74),(.98,.42),(1.12,.40),(1.12,.78),(1.03,1.05))],m2 if q<0 else m,.032)
        if hair=="bun":
            for i,(r,mm) in enumerate(((.27,m),(.20,m2),(.115,m))): b.fan(.03,r,0,360,11-2*i,mm,spot(0,-.02-.035*i,Z+H+zc+.17),dep=.03,m2=m2 if i%2==0 else m,wave=.012)
            b.card(disc(.045,8),pap(S["pal"][0]),spot(0,-.14,Z+H+zc+.17),th=.02); b.card([(-.17,-.02),(.17,-.02),(.14,.05),(-.14,.05)],hat,spot(0,-.05,Z+H+zc-.05),th=.03)
        if hair=="long":
            for q in(-1,1):
                for i in range(3): x0=X*1.02-.02+.055*i; b.card([(q*x,z) for x,z in((x0-.07,.30),(x0+.055,.34-.05*i),(x0+.075,-Z*.9),(x0+.10-.02*i,-Z*1.62+.07*i),(x0+.02,-Z*1.50+.07*i),(x0-.05,-Z*1.0))],(m,m2,m3)[i],at(0,0,.012-.05*i),th=.02)
        if hair=="plait":
            p=Bag(); L=6
            for i in range(L):
                s_=1-.075*i; z=-.105*i
                for q in(-1,1): p.card([(q*x*s_,y+z) for x,y in((-.012,-.105),(.105,-.005),(.115,.075),(-.012,-.018))],m if q<0 else m2,spot(0,-.012*(i%2),0,rz=0),th=.030)
            p.box((.05,.034,.030),hat,spot(0,0,-.105*L-.055)); [p.card([(q*.012-.014,0),(q*.012+.014,0),(q*.05+.012,-.15),(q*.05-.012,-.13)],m,spot(0,0,-.105*L-.08),th=.02) for q in(-1,0,1)]
            o=p.done("plait",c.head); o.location=(-X-.05,-Y*.72,zc-.13); o.rotation_euler=(-.10,math.radians(4),0); c.swing.append((o,1.0,.3))
    elif hair=="cap":
        front([(-1.05,.5),(-1.05,.02),(-.90,-.02),(-.84,.5)],m); front([(1.05,.5),(1.05,.02),(.90,-.02),(.84,.5)],m); sides(.0,-.12); x=X*1.09; y=Y+.05
        b.solid([(-x,-y,Z*.52),(x,-y,Z*.52),(x,y,Z*.52),(-x,y,Z*.52),(-x*.96,-y*.94,Z+.14),(x*.96,-y*.94,Z+.14),(x*.96,y*.94,Z+.14),(-x*.96,y*.94,Z+.14),(-x*.55,-y*.45,Z+.29),(x*.55,-y*.45,Z+.29),(x*.55,y*.45,Z+.29),(-x*.55,y*.45,Z+.29)],[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,9,8),(5,6,10,9),(6,7,11,10),(7,4,8,11),(8,9,10,11),(3,2,1,0)],[hat,hat2,hat,hat2,hat3,hat2,hat,hat2,hat3,hat],spot(0,0,zc))
        P=[(-1,0),(1,0),(.96,.62),(.70,.95),(-.70,.95),(-.96,.62)]; b.card([(u*x*.98,v*.40) for u,v in P],hat2,Matrix.Translation((0,-y+.02,zc+Z*.56))@Matrix.Rotation(math.radians(98),4,'X'),th=.024); b.box((.045,.045,.022),hat3,spot(0,0,zc+Z+.31)); b.card(rect(.15,.075,c=.02),pap(WHITE),at(0,Z*.86,.068)@Matrix.Rotation(-.09,4,'X'),th=.014); b.card(disc(.042,6),pap(S["pal"][0]),at(0,Z*.86,.086)@Matrix.Rotation(-.09,4,'X'),th=.012)
    elif hair=="turban":
        front([(-1.05,.6),(-1.05,.02),(-.90,-.02),(-.84,.6)],m); front([(1.05,.6),(1.05,.02),(.90,-.02),(.84,.6)],m); sides(.0,-.12); b.box((X*1.10,Y*1.02,.27),hat2,spot(0,0,zc+Z+.10),top=(1.02,.85)); mm=(hat,hat3,hat2)
        for i in range(5):
            z=Z*.50+.105*i; g=1.12+.035*math.sin(i*.8+.4)-.07*max(0,i-2)
            for q in((-1,1) if i%2 else(1,-1)): b.card([(q*u*X,v) for u,v in((-g,z+.02),(-.10,z-.045+.03*(i==0)),(g+.02,z+.10),(g,z+.255),(.10,z+.105),(-g+.03,z+.13))],mm[(i+(q>0))%3],at(0,0,.012+.012*(4-i)+(.012 if q>0 else 0)),th=.022)
        b.card(disc(.062,6),pap("#EDB23A","foil"),at(0,Z*.86,.115),th=.02); b.fan(.02,.36,-6,62,6,hat3,spot(X*.30,.02,zc+Z+.33),dep=.03,m2=hat,wave=.016)
    elif hair=="wrap":
        x=X*1.12; y=Y+.04; b.solid([(-x,-y*.6,-Z*.9),(x,-y*.6,-Z*.9),(x,y,-Z*.9),(-x,y,-Z*.9),(-x,-y*.9,Z*.95),(x,-y*.9,Z*.95),(x,y,Z*.95),(-x,y,Z*.95),(-x*.66,-y*.55,Z+.20),(x*.66,-y*.55,Z+.20),(x*.66,y*.6,Z+.20),(-x*.66,y*.6,Z+.20)],[(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,9,8),(5,6,10,9),(6,7,11,10),(7,4,8,11),(8,9,10,11)],[hat2,hat,hat2,hat3,hat2,hat,hat2,hat3],spot(0,0,zc))
        O=[(-1.14,-.98),(-.60,-1.24),(.60,-1.24),(1.14,-.98),(1.16,.95),(.72,1.30),(-.72,1.30),(-1.16,.95)]; I=[(-.80,-.66),(-.44,-.92),(.44,-.92),(.80,-.66),(.88,.26),(.52,.70),(-.52,.70),(-.88,.26)]; b.card(up(O),hat,at(0,0,.006),holes=[up(I)],th=.026); b.card(up([(-.52,.70),(-.88,.26),(-1.16,.95),(-.72,1.30),(.40,1.30),(.10,1.0)]),hat3,at(0,0,.036),th=.02)
        b.card(up([(-1.14,-.72),(-.44,-.96),(.52,-.98),(1.18,-.60),(1.24,-1.30),(.40,-1.72),(-.70,-1.55)]),hat3,at(0,0,.040),th=.022); b.card(up([(1.20,-.62),(.30,-1.10),(-.30,-1.70),(.55,-2.0),(1.26,-1.40)]),hat,at(0,0,.066),th=.022); b.card(disc(.030,6),pap("#EDB23A","foil"),at(X*.86,-Z*.86,.092),th=.012)
    # ears are tabs that stick out of a slot, the nose is a small tent fold
    if hair!="wrap":
        for q in(-1,1): b.card([(q*x,z) for x,z in((-.03,-.12),(.055,-.105),(.105,-.02),(.105,.06),(.060,.105),(-.03,.10))],sk,spot(q*X,-Y*.30,zc-.01),th=.034); b.card([(q*x,z) for x,z in((.0,-.065),(.045,-.058),(.070,-.01),(.066,.040),(.0,.050))],pap(mix(look["skin"],BLUSH,.45)),spot(q*X,-Y*.30-.034,zc-.01),th=.008)
        if "earrings" in look.get("extra",[]):
            g=pap("#EDB23A","foil")
            for q in(-1,1):
                p=Bag(); p.card(disc(.028,8),g,th=.02); p.card([(-.022,-.028),(.022,-.028),(.062,-.115),(-.062,-.115)],g,th=.022); [p.card(disc(.015,6,x=u,z=-.132),pap(S["pal"][0]),th=.014) for u in(-.040,0,.040)]; o=p.done("ring",c.head); o.location=(q*(X+.062),-Y*.30-.05,zc-.135); c.swing.append((o,1.3,q*.5))
    n=pap(tint(look["skin"],.05)); b.solid([(0,-Y+.01,.015),(-.062,-Y+.01,-.118),(.062,-Y+.01,-.118),(0,-Y-.115,-.108)],[(0,1,3),(0,3,2),(1,2,3),(0,2,1)],n,spot(0,0,zc-.03),w=.007)
    for q in(-1,1): b.card(disc(.068,18),pap(mix(look["skin"],BLUSH,.42)),at(q*(c.face["ex"]+.125*w),-.155*h,.002),th=.007,w=.005)
    c.top=Z+H+zc; return X,Y,Z,zc
# ---------- kind 1: round heads of layered card ----------
def lock(x0,z0,x1,z1,w,bend=0,n=6,root=.55):
    """One strand of cut paper: round where it grows, pointed at its end, bent to one side."""
    dx,dz=x1-x0,z1-z0; L=math.hypot(dx,dz) or 1; nx,nz=-dz/L,dx/L; A=[]; B=[]
    for i in range(n+1):
        t=i/n; k=4*t*(1-t)*bend; h=w/2*((root+(1-root)*min(1,t*2.6))*(1-max(0,(t-.30)/.70)**1.7)); x,z=x0+dx*t+nx*k,z0+dz*t+nz*k; A.append((x+nx*h,z+nz*h)); B.append((x-nx*h,z-nz*h))
    return A+B[::-1][1:]
def head1(c,look,b):
    w,h,sq=look.get("head",[1,1,0]); X,Y,Z=.52*w,.15,.50*h; zc=Z+.02; F,at=onface(Y,zc); hair=look.get("hair","crop"); SK=look.get("skin","#B87444"); sk=pap(SK); hc=look.get("hairColor","#241C1A"); c.hairc=hc=tint(hc,.07) if lum(hc)<.3 else mix(hc,"#F4F0E6",.3)
    m=pap(hc); m2=pap(tint(hc,.12) if lum(hc)<.5 else shade(hc,.10)); m3=pap(shade(hc,.25)); HC=look.get("hatColor",S["pal"][1]); hat=pap(HC); hat2=pap(shade(HC,.13)); hat3=pap(tint(HC,.25)); g=pap("#EDB23A","foil"); e=1/(1+.75*sq); sg=lambda v:math.copysign(abs(v)**e,v)
    A=lambda r,a:(r*sg(math.sin(math.radians(a))),r*sg(math.cos(math.radians(a)))); arc=lambda r,a0,a1,n=18:[A(r(a0+(a1-a0)*i/n) if callable(r) else r,a0+(a1-a0)*i/n) for i in range(n+1)]; up=lambda P:[(x*X,z*Z) for x,z in P]; f=lambda P,mm,push=.0,dz=0,**k:b.card(up(P),mm,at(0,dz,push),**k); L=lambda *a,**k:lock(*a,**k)
    c.face=dict(F=F,at=at,eye=.118,er=1.24,ex=.200*w,ez=.030,mz=(-.262 if look.get("beard","none") in("moustache","both") else -.250)*h,mn=9,mw=.95*w,round=1,wide=X)
    b.prism(up(arc(.86,0,342,18)),.13,pap(shade(SK,.22)),spot(0,.02,zc),w=0); f(arc(.955,0,354,44),pap(shade(SK,.14)),-Y-.16,th=.045); f(arc(.98,0,354,44),pap(shade(SK,.07)),-Y-.02,th=.045); f(arc(1,0,354,44),sk,-.040,th=.040)
    if hair!="wrap":
        for q in(-1,1):
            M=spot(q*X*.99,-.035,zc-.02); b.card(disc(.105,18,.125,x=q*.035),sk,M,th=.030); b.card(disc(.058,14,.075,x=q*.045),pap(mix(SK,BLUSH,.45)),M,th=.010,push=.030)
            if "earrings" in look.get("extra",[]):
                p=Bag(); p.coil(.052,.022,g,turns=1.6,t=.012); p.card(disc(.026,8,z=-.080),pap(S["pal"][0]),th=.016); p.card(disc(.018,8,z=-.118),g,th=.016); o=p.done("ring",c.head); o.location=(q*(X*.99+.052),-.085,zc-.185); c.swing.append((o,1.3,q*.5))
    capo=lambda r,lo,mm,push,a=96,**k:f(arc(r,-a,a,26)+lo,mm,push,**k); line_=[(.93,.02),(.88,.30),(.70,.52),(.35,.66),(0,.70),(-.35,.66),(-.70,.52),(-.88,.30),(-.93,.02)]
    if hair=="crop":
        f([A(1.05+.085*abs(math.sin(math.radians(a*4.5+20)))**.7,a) for a in range(-112,113,4)]+[(0,-.3)],m3,-.13,th=.03); capo(1.055,line_,m,.004)
        for i,(x0,z0,x1,z1,v,k) in enumerate(((-.62,.70,-.95,-.02,.34,.05),(.64,.70,.96,-.02,.34,-.05),(-.42,.92,-.70,.38,.36,.05),(.50,.92,.72,.40,.36,-.04),(-.12,1.0,-.40,.50,.38,.05),(.30,.98,.42,.52,.38,-.03),(.10,1.04,.02,.54,.40,.04))): f(L(x0,z0,x1,z1,v,k),(m,m,m2,m2,m,m,m2)[i],.020+.012*i,th=.016)
        for i,(a,r,k) in enumerate(((-34,1.24,.05),(-12,1.32,.06),(12,1.28,.05),(34,1.22,-.05))): x,z=A(r,a); f(L(x*.72,z*.74,x,z,.30,k),(m2,m)[i%2],.012+.006*(i%2),th=.016)
    elif hair=="side":
        f([A(1.05+.17*math.exp(-((a-28)/46)**2),a) for a in range(-104,105,5)]+[(0,-.3)],m3,-.13,th=.03); capo(1.055,line_,m,.004)
        for i,(x0,z0,x1,z1,v,k) in enumerate(((-.46,.88,-.97,-.06,.46,.13),(-.50,.96,-.84,.22,.30,.09),(-.50,.86,1.02,-.04,.52,-.40),(-.48,.98,.94,.24,.46,-.34),(-.46,1.08,.98,.52,.42,-.26),(-.42,1.14,.92,.80,.34,-.17))): f(L(x0,z0,x1,z1,v,-k,n=9),(m,m2,m3,m,m2,m)[i],.020+.014*i,th=.016)
    elif hair=="slick":
        f([A(1.05,a) for a in range(-104,105,5)]+[(0,-.3)],m3,-.13,th=.03); capo(1.04,[(.93,.02),(.90,.34),(.74,.56),(.35,.70),(0,.74),(-.35,.70),(-.74,.56),(-.90,.34),(-.93,.02)],m3,.004)
        for i,(x0,z0,x1,z1,v,k) in enumerate(((-.86,.40,-.98,1.02,.40,-.10),(-.60,.56,-.62,1.26,.46,-.10),(-.32,.66,-.20,1.42,.48,-.10),(-.02,.70,.24,1.50,.50,-.10),(.28,.68,.68,1.46,.50,-.10),(.56,.58,1.02,1.26,.46,-.09),(.80,.42,1.20,.94,.38,-.07))): f(L(x0,z0-.06,x1,z1,v,k,n=9,root=.78),(m,m2)[i%2],.030+.012*i,th=.016)
        for q in(-1,1): f(L(q*.86,.52,q*.97,-.16,.20,0),m,.016,th=.014)
    elif hair=="spark":
        for j,(r,n,mm,ps) in enumerate(((1.50,7,m3,-.15),(1.38,6,m,-.09))): f([A(r if i%2 else 1.06,-92+184*i/(2*n)+4*j) for i in range(2*n+1)]+[(0,-.2)],mm,ps,th=.03)
        capo(1.05,[(.93,.02),(.88,.26),(.76,.60),(.60,.34),(.46,.68),(.26,.38),(.10,.72),(-.10,.36),(-.28,.70),(-.46,.38),(-.60,.66),(-.78,.32),(-.90,.44),(-.93,.02)],m,.004)
        for i,(a,r) in enumerate(((-56,1.26),(-28,1.38),(0,1.44),(28,1.38),(56,1.26))): x,z=A(r,a); u,v=A(.62,a-19); p_,q_=A(.62,a+19); f([(u,v+.10),(p_,q_+.10),(x,z)],(m2,m)[i%2],.024+.012*(i%2),th=.018)
    elif hair=="curly":
        f([A(1.12+.075*abs(math.sin(math.radians(a*5))),a) for a in range(-116,117,3)]+[(0,-.3)],m3,-.13,th=.03); capo(1.05,line_,m3,.004)
        for i,(a,r,u) in enumerate(((-100,1.08,.12),(100,1.08,.12),(-78,1.10,.14),(78,1.10,.14),(-54,1.14,.155),(54,1.14,.155),(-30,1.18,.165),(30,1.18,.165),(-4,1.22,.175),(-66,.86,.125),(66,.86,.125),(-42,.82,.145),(42,.82,.145),(-14,.84,.155),(14,.84,.15))): x,z=A(r,a); b.coil(u,.075,(m,m2,m)[i%3],at(x*X,z*Z,-.05 if i<9 else .012),spin=i*1.9,out=-1 if a>0 else 1,t=.032,turns=1.75,e=pap(tint(hc,.17) if lum(hc)<.5 else hc,"cut"))
    elif hair=="bald":
        f([A(.93,a) for a in range(-34,-7,6)]+[A(.89,a) for a in range(-8,-35,-6)],pap(tint(SK,.30)),.002,th=.006,w=.004)
        for q in(-1,1): [f(L(q*.86,.34-.15*i,q*(1.24-.03*i),.16-.20*i,.26,-.03*q),(m,m2)[i%2],-.09+.016*i,th=.018) for i in range(4)]
    elif hair in("plait","long","bun"):
        if hair=="long":
            for j,(u,z1,mm,ps) in enumerate(((1.20,-2.05,m3,-.17),(1.10,-1.86,m,-.115))): f(curve([(-.90,.80),(-u*.98,.40),(-u*1.04,-.40),(-u*1.02,-1.0),(-u*1.14,z1+.10),(-u*.84,z1),(-.62,z1+.24),(-.44,-.90),(.44,-.90),(.62,z1+.24),(u*.84,z1),(u*1.14,z1+.10),(u*1.02,-1.0),(u*1.04,-.40),(u*.98,.40),(.90,.80),(0,1.12)],3),mm,ps,th=.026); [f(L(q*.95,.42,q*(.93+.10*j),-1.40+.22*j,.36,.10*q,n=9,root=.7),(m2,m)[j],.004+.014*j,th=.016) for q in(-1,1)] if hair=="long" else None
        else: f([A(1.075,a) for a in range(-128,129,6)]+[(0,-.3)],m3,-.12,th=.03)
        for q in(-1,1):
            f([(0,1.07)]+[A(1.065,q*a) for a in range(8,101,7)]+curve([(q*.99,-.20),(q*.92,-.14),(q*.90,.20),(q*.74,.52),(q*.38,.74),(0,.90)],3,False),m if q<0 else m2,.006 if q<0 else .012,th=.018); f(L(q*.02,1.0,q*.985,.10,.27,.20*q,n=9),m2 if q<0 else m,.034,th=.016); f(L(q*.02,1.05,q*.99,.44,.22,.16*q,n=8),m if q<0 else m2,.052,th=.016)
        if hair=="bun":
            for i,(r,mm) in enumerate(((.250,m3),(.215,m),(.160,m2))): b.card(disc(r,22),mm,spot(0,.02-.045*i,zc+Z*1.0+.20),th=.026)
            b.coil(.118,.035,m,spot(0,-.095,zc+Z+.20),turns=2.2,t=.016); b.card(curve([(-.20,-.03),(0,-.055),(.20,-.03),(.17,.045),(0,.02),(-.17,.045)],2),hat,spot(0,-.10,zc+Z+.035),th=.022); [b.card(disc(.040,5,x=.20+.05*math.cos(a),z=.055+.05*math.sin(a),a0=a),pap(S["pal"][0]),spot(0,-.07,zc+Z+.17),th=.014) for a in(0,2.1,4.2)]; b.card(disc(.026,8,x=.20,z=.055),g,spot(0,-.088,zc+Z+.17),th=.014)
        if hair=="plait":
            p=Bag(); N=6
            for i in range(N):
                s_=1-.07*i; z=-.108*i
                for q in(-1,1): p.card([(x*s_,y+z) for x,y in L(q*.125,.045,-q*.040,-.115,.135,-.020*q,n=5,root=.8)],m if q<0 else m2,spot(0,-.014*((i+(q>0))%2),0),th=.026)
            p.card(disc(.052,12,z=-.108*N-.030),hat,th=.036); p.card(disc(.026,8,z=-.108*N-.030),pap(S["pal"][0]),th=.012,push=.036); [p.card(L(0,-.108*N-.05,.055*q,-.108*N-.22,.055,0),m,th=.018) for q in(-1,0,1)]; o=p.done("plait",c.head); o.location=(-X-.03,-Y-.03,zc-.17); o.rotation_euler=(-.05,math.radians(5),0); c.swing.append((o,1.0,.3))
    elif hair=="cap":
        f([A(1.03,a) for a in range(-118,119,6)]+[(0,-.3)],m3,-.12,th=.03); [f(L(q*.90,.40,q*.95,-.20,.24,0),m,.004,th=.016) for q in(-1,1)]
        lo=[(1.02,.30),(.55,.40),(0,.43),(-.55,.40),(-1.02,.30)]; f(arc(1.13,-74,74,20)+lo,hat,.012,th=.024,dz=.085)
        for q in(-1,1): f([(q*.05,1.13)]+[A(1.13,q*a) for a in(12,20,28,36)]+[(q*.58,.40),(q*.30,.42)],hat2 if q<0 else hat3,.036,th=.010,dz=.085)
        f(arc(1.13,-9,9,4)+[(.22,.43),(-.22,.43)],hat,.050,th=.010,dz=.085); b.card(disc(.045,12),hat3,at(0,Z*1.15+.085,.02),th=.05); B=curve([(-1.04,0),(-.60,.05),(0,.075),(.60,.05),(1.04,0),(.82,-.40),(.36,-.62),(-.36,-.62),(-.82,-.40)],3); b.card([(x*X,z*Z*.56) for x,z in B],hat2,at(0,Z*.50+.085,.04)@Matrix.Rotation(math.radians(-30),4,'X'),th=.024); b.card([(x*X*.90,z*Z*.42-.012) for x,z in B],hat,at(0,Z*.50+.085,.066)@Matrix.Rotation(math.radians(-30),4,'X'),th=.010); b.card(disc(.105,20),pap(WHITE),at(0,Z*.80+.085,.062),th=.012); b.card(disc(.066,5,a0=math.pi/2),pap(S["pal"][0]),at(0,Z*.80+.085,.076),th=.012); c.face["brow"]=-.030
    elif hair=="turban":
        f([A(1.03,a) for a in range(-114,115,6)]+[(0,-.3)],m3,-.12,th=.03); [f(L(q*.92,.36,q*.95,-.20,.20,0),m,.004,th=.016) for q in(-1,1)]
        f(curve([(-1.08,.28),(-1.24,.74),(-1.0,1.22),(-.45,1.46),(.25,1.46),(.88,1.26),(1.22,.78),(1.08,.28),(.5,.40),(-.5,.40)],3),hat2,.0,th=.03); T=(hat,hat3,hat2)
        for i in range(5):
            for q in((1,-1) if i%2 else(-1,1)): z=.24+.215*i; u=1.12-.02*abs(i-1)-.12*max(0,i-2); f(curve([(q*u,z+.03),(q*u*1.06,z+.22),(q*u*.62,z+.34),(-q*.02,z+.50-.05*i),(-q*.42,z+.50-.05*i),(-q*.10,z+.30-.03*i),(q*.45,z+.10)],3),T[(i+(q>0))%3],.016+.013*(4-i)+(.013 if q>0 else 0),th=.018)
        b.fan(.03,.36,-22,58,7,hat3,at(X*.42,Z*1.36,-.02),dep=.03,m2=hat,wave=.016); b.card(disc(.075,8),g,at(0,Z*.92,.115),th=.018); b.card(disc(.040,8),pap(S["pal"][0]),at(0,Z*.92,.133),th=.016)
    elif hair=="wrap":
        for j,(k,mm,ps) in enumerate(((1.34,hat2,-.20),(1.26,hat,-.10))): f(curve([(-.70*k,-1.05),(-.98*k,-.45),(-1.0*k,.20),(-.80*k,.80),(-.34*k,1.10*k/1.2),(.34*k,1.10*k/1.2),(.80*k,.80),(1.0*k,.20),(.98*k,-.45),(.70*k,-1.05),(0,-1.30)],3),mm,ps,th=.03)
        O=curve([(-.80,-1.04),(-1.08,-.45),(-1.10,.25),(-.84,.88),(-.34,1.16),(.34,1.16),(.84,.88),(1.10,.25),(1.08,-.45),(.80,-1.04),(0,-1.30)],4); I=curve([(-.52,-.72),(-.82,-.30),(-.86,.20),(-.62,.62),(-.25,.78),(.25,.78),(.62,.62),(.86,.20),(.82,-.30),(.52,-.72),(0,-.88)],4); f(O,hat,.004,holes=[up(I)],th=.026)
        f(curve([(-1.10,.22),(-.86,.24),(-.60,.66),(-.15,.82),(.45,.74),(.62,1.02),(.10,1.24),(-.60,1.10)],3),hat3,.032,th=.018); f(curve([(-1.02,-.62),(-.52,-.80),(.20,-.92),(.86,-.42),(1.14,-.36),(1.06,-1.0),(.40,-1.50),(-.50,-1.44)],3),hat3,.034,th=.020); f(curve([(1.10,-.40),(.55,-.94),(-.25,-1.30),(-.30,-1.72),(.45,-1.86),(1.12,-1.36)],3),hat,.058,th=.020); f(curve([(.72,-1.0),(1.10,-.86),(1.22,-1.60),(1.0,-2.02),(.62,-1.70)],3),hat2,.082,th=.018); b.card(disc(.036,8),g,at(X*.86,-Z*.86,.108),th=.014)
    b.card(curve([(-.040,.055),(.040,.055),(.068,-.045),(0,-.082),(-.068,-.045)],3),pap(tint(SK,.05)),at(0,-.050,.004)@Matrix.Rotation(math.radians(-30),4,'X'),th=.022); [b.coil(.066,.014,pap(mix(SK,BLUSH,.55)),at(q*(c.face["ex"]+.130*w),-.165*h,.001),turns=1.9,t=.021,spin=.8,out=-q,e=pap(mix(SK,BLUSH,.72),"cut")) for q in(-1,1)]
    c.top=zc+Z*1.10; return X,Y,Z,zc
def beard1(b,c,look,m,m2,X,Z):
    """Layered crescents around the chin."""
    D=c.face; at=D["at"]; z0=D["mz"]/Z; bd=look.get("beard","none")
    if bd in("beard","both"):
        for j,(r,ri,mm,ps) in enumerate(((1.20,.70,m,.004),(1.10,.62,m2,.024),(1.00,.54,m,.044))):
            O=[]; n=15-2*j
            for i in range(2*n+1): a=math.radians(96+168*i/(2*n)); k=r*(1 if i%2 else .93); O.append((X*k*math.sin(a),Z*k*math.cos(a)))
            I=curve([(-X*.90,Z*.10),(-X*(ri+.06),z0*Z+.02),(-X*ri*.62,z0*Z-.115),(0,z0*Z-.135),(X*ri*.62,z0*Z-.115),(X*(ri+.06),z0*Z+.02),(X*.90,Z*.10)],3,False); b.card(O+I,mm,at(0,0,ps),th=.018)
    if bd in("moustache","both"):
        z=D["mz"]+.090
        for q in(-1,1): b.card(lock(q*.004,z+.012,q*.205,z+.022,.090,-.034*q,n=8,root=.75),m,at(0,0,.066),th=.020); b.coil(.034,.022,m,at(q*.216,z+.044,.064),turns=1.5,t=.013,spin=-1.2 if q>0 else -1.9,out=q)
# ---------- kind 2: origami ----------
OY=.42; OK=.46
def head2(c,look,b):
    w,h,sq=look.get("head",[1,1,0]); X,Z=.50*w,.50*h; zc=Z+.02; hair=look.get("hair","crop"); SK=look.get("skin","#B87444"); sk=pap(SK); hc=look.get("hairColor","#241C1A"); c.hairc=hc=tint(hc,.07) if lum(hc)<.3 else mix(hc,"#F4F0E6",.3); k=OK/w; nl=math.hypot(1,k)
    m=pap(hc); m2=pap(tint(hc,.12) if lum(hc)<.5 else shade(hc,.10)); m3=pap(shade(hc,.25)); HC=look.get("hatColor",S["pal"][1]); hat=pap(HC); hat2=pap(shade(HC,.13)); hat3=pap(tint(HC,.25)); g=pap("#EDB23A","foil"); sgn=lambda x:(x>0)-(x<0)
    F=lambda x,z,p:V((x+sgn(x)*k*p/nl,-OY+k*abs(x)-p/nl,z+zc)); at=lambda x,z,p=0:Matrix.Translation(F(x,z,p))@Matrix.Rotation(sgn(x)*math.atan(k),4,'Z')
    H=lambda P,mm,both=False,**q:b.hull([V((x*w,y,z*2*Z+zc)) for x,y,z in P]+([V((-x*w,y,z*2*Z+zc)) for x,y,z in P] if both else []),mm,**q)
    def on(q,P,mm,push=.004,**kw):
        """A sheet that lies on the right (1) or left (-1) half of the face; P in x outwards from the ridge and height."""
        b.card([(q*x*w*nl,z*2*Z) for x,z in P],mm,Matrix.Translation(F(q*1e-4,0,push))@Matrix.Rotation(q*math.atan(k),4,'Z'),**kw)
    c.face=dict(F=F,at=at,eye=.128,er=1.0,ex=.232*w,ez=.030,mz=(-.250 if look.get("beard","none") in("moustache","both") else -.235)*h,mn=5,mw=1.02*w,pu=1.02,wide=X,corner=[(-1.02,-.16),(-.66,.70),(.18,.98),(1.04,.44),(.84,-.58),(-.06,-.98)])
    f_=lambda x:-OY+OK*x; j=.20+.16*sq; H([(0,-OY,.30),(0,-OY,-.36),(j,f_(j),-.47),(.45,f_(.45),-.20),(.47,f_(.47),.16),(.35+.08*sq,f_(.35+.08*sq),.42),(0,-.32,-.51),(j*.8,-.18,-.51),(0,-.30,.50),(.22,-.16,.54),(.28,.20,.46),(.52,.05,.14),(.50,.07,-.18),(.30,.10,-.44),(0,.36,.12),(.28,.30,.10),(0,.18,-.44)],sk,True)
    if hair!="wrap":
        for q in(-1,1):
            b.hull([V((q*x*w,y,z+zc)) for x,y,z in((.49,-.06,.085),(.49,.04,.07),(.49,-.05,-.135),(.49,.03,-.12),(.625,-.055,.095),(.600,-.075,-.030))],sk)
            if "earrings" in look.get("extra",[]):
                p=Bag(); p.hull([V(v) for v in((0,0,0),(.040,-.012,-.065),(-.040,-.012,-.065),(0,-.040,-.070),(0,.02,-.065),(0,0,-.135))],g); p.card([(-.026,-.150),(0,-.200),(.026,-.150),(0,-.128)],pap(S["pal"][0]),th=.016); o=p.done("ring",c.head); o.location=(q*.565*w,-.07,zc-.125); c.swing.append((o,1.3,q*.5))
    def crown(mm,lo=.27,side=.02,top=.70,peak=0,bk=0): H([(0,-OY-.045,lo),(.30,f_(.30)-.050,lo+.02),(.52,f_(.50)-.030,.16),(0,-.34,.55),(.26,-.20,.60),(.555,.02,side),(.56,.02,.24),(.50,.34+bk,side),(0,.42+bk,side),(0,.40+bk,.34),(.36,.24,.50),(.40,-.29,.46),(peak,.02,top)],mm); H([(0,-OY-.045,lo),(-.30,f_(.30)-.050,lo+.02),(-.52,f_(.50)-.030,.16),(0,-.34,.55),(-.26,-.20,.60),(-.555,.02,side),(-.56,.02,.24),(-.50,.34+bk,side),(0,.42+bk,side),(0,.40+bk,.34),(-.36,.24,.50),(-.40,-.29,.46),(peak,.02,top)],mm)
    tri=lambda q,x0,x1,z0,x2,z2,mm,p=.050,**kw:on(q,[(x0,z0),(x1,z0),(x2,z2)],mm,p,th=.016,**kw)
    if hair=="crop":
        crown(m); [tri(q,x0,x1,.33,x2,z2,(m,m2)[i%2],.050+.012*(i%2)) for q in(-1,1) for i,(x0,x1,x2,z2) in enumerate(((.0,.17,.05 if q>0 else .10,.17),(.12,.32,.20,.15),(.28,.47,.36,.12)))]; [on(q,[(.42,.22),(.515,.22),(.500,-.05),(.455,-.02)],m2,.028,th=.016) for q in(-1,1)]; [H([(x-.10,-.22,.54),(x+.10,-.22,.54),(x,-.04,.56),(x-.03+.10*s_,-.16,.76-.05*abs(i-2))],(m,m2)[i%2]) for i,(x,s_) in enumerate(((-.28,-1),(-.13,-.4),(.02,.2),(.16,.6),(.29,1)))]
    elif hair=="side":
        crown(m,peak=.10,top=.74); H([(-.30,-.40,.40),(-.24,-.20,.62),(.30,-.36,.66),(.62,-.20,.46),(.66,-.10,.62),(.20,-.05,.80),(.56,-.30,.24),(.10,-.50,.36)],m2); H([(-.26,-.36,.52),(-.10,-.16,.72),(.44,-.28,.80),(.70,-.12,.72),(.30,-.02,.90),(.20,-.44,.50)],m); on(-1,[(.22,.38),(.50,.30),(.515,.02),(.44,.12),(.34,.20)],m2,.052,th=.016); on(1,[(.0,.34),(.50,.34),(.53,.04),(.45,.16),(.24,.24)],m2,.050,th=.016)
    elif hair=="slick":
        crown(m3,lo=.31,top=.56)
        for i in range(6):
            x0,x1=[-.48+.96*j/6 for j in(i,i+1)]; xm=(x0+x1)/2; yb=lambda x:-OY-.062+OK*abs(x); lean=lambda x:x*.86+.07; zt=(.56,.66,.74,.76,.70,.60)[i]; H([(x0,yb(x0),.325),(x1,yb(x1),.325),(xm,yb(xm)-.026,.318),(lean(x0),-.16,zt-.10),(lean(x1),-.16,zt-.10),(lean(xm)+.05,-.17,zt),(lean(x0)*.8,.20,.50),(lean(x1)*.8,.20,.50)],(m,m2)[i%2])
        [on(q,[(.40,.26),(.515,.26),(.500,-.08),(.460,-.04)],m,.028,th=.016) for q in(-1,1)]
    elif hair=="spark":
        crown(m); [tri(q,x0,x1,.33,x2,z2,(m2,m)[i%2],.050+.012*(i%2)) for q in(-1,1) for i,(x0,x1,x2,z2) in enumerate(((.0,.20,.12,.14),(.18,.36,.30,.11),(.33,.50,.45,.06)))]
        for i,(x,y,dx,dy,l) in enumerate(((-.40,-.10,-.24,-.04,.34),(-.20,-.20,-.12,-.10,.46),(.02,-.22,.02,-.12,.54),(.23,-.20,.14,-.10,.46),(.42,-.10,.25,-.04,.34),(-.28,.10,-.16,.08,.44),(0,.08,.0,.10,.52),(.28,.10,.17,.08,.44))): H([(x-.13,y-.02,.46),(x+.13,y-.02,.46),(x,y-.13,.48),(x,y+.14,.48),(x+dx,y+dy,.46+l*.86)],(m,m2,m3)[i%3])
    elif hair=="curly":
        crown(m3,top=.62)
        for i,(x,y,z,r) in enumerate(((-.50,-.14,.14,.12),(.50,-.14,.14,.12),(-.44,-.22,.34,.135),(.44,-.22,.34,.135),(-.26,-.36,.40,.13),(.26,-.36,.40,.13),(0,-.46,.40,.13),(-.13,-.32,.58,.14),(.14,-.32,.58,.14),(-.38,-.12,.56,.14),(.38,-.12,.56,.14),(-.22,-.08,.74,.14),(.22,-.08,.74,.14),(0,-.14,.80,.14),(-.58,.04,.32,.13),(.58,.04,.32,.13),(-.58,.06,.06,.11),(.58,.06,.06,.11),(0,.14,.78,.15))): a=i*1.3; H([(x+r*math.cos(a_)*math.cos(e_),y+r*math.sin(a_)*math.cos(e_),z+r*math.sin(e_)) for a_,e_ in((a,0),(a+1.57,.1),(a+3.14,0),(a+4.71,-.1),(a+.7,1.3),(a+.5,-1.3))],(m,m2,m)[i%3])
    elif hair=="bald":
        on(-1,[(.05,.33),(.20,.36),(.17,.28)],pap(tint(SK,.28)),.002,th=.004,w=.003)
        for q in(-1,1): [b.hull([V((q*x*w,y,z*2*Z+zc)) for x,y,z in((.45,-.18+.03*i,.20-.13*i),(.47,.14,.22-.13*i),(.46,-.14,.03-.13*i),(.47,.14,.06-.13*i),(.70-.03*i,-.04,.13-.14*i))],(m,m2)[i%2]) for i in range(3)]
    elif hair in("plait","long","bun"):
        crown(m,lo=.36,side=-.14 if hair!="long" else -.30,top=.64); on(1,[(0,.47),(.34,.42),(.52,.20),(.515,-.12),(.47,-.10),(.43,.12),(.26,.29),(0,.40)],m2,.050,th=.016); on(-1,[(0,.47),(.34,.42),(.52,.20),(.515,-.12),(.47,-.10),(.43,.12),(.26,.29),(0,.40)],m,.050,th=.016); on(1,[(0,.50),(.34,.46),(.535,.24),(.40,.27),(.20,.38)],m,.068,th=.014); on(-1,[(0,.50),(.34,.46),(.535,.24),(.40,.27),(.20,.38)],m2,.068,th=.014)
        if hair=="bun": H([(0,-.24,.88),(.22,0,.88),(0,.22,.88),(-.22,0,.88),(0,-.02,1.12),(0,-.02,.66),(.14,-.14,1.0),(-.14,-.14,1.0),(.14,-.14,.77),(-.14,-.14,.77)],m2); H([(-.15,-.16,.66),(.15,-.16,.66),(-.13,.12,.66),(.13,.12,.66),(-.15,-.16,.72),(.15,-.16,.72),(-.13,.12,.72),(.13,.12,.72)],hat); [H([(.17+.10*math.sin(a),-.17,.80+.10*math.cos(a)),(.17+.07*math.sin(a+.5),-.19,.80+.07*math.cos(a+.5)),(.17+.07*math.sin(a-.5),-.19,.80+.07*math.cos(a-.5)),(.17,-.18,.80),(.17+.06*math.sin(a),-.225,.80+.06*math.cos(a))],pap(S["pal"][0]),w=.004) for a in(0,1.26,2.51,3.77,5.03)]
        if hair=="long":
            for q in(-1,1): [b.hull([V((q*x*w,y,z*2*Z+zc)) for x,y,z in((.415+.08*i,-.27+.12*i,.22),(.56+.07*i,-.17+.10*i,.20),(.45+.08*i,.04+.09*i,.16),(.36+.13*i,-.32+.12*i,-.50),(.58+.09*i,-.20+.10*i,-.62),(.46+.10*i,-.10+.10*i,-.60),(.44+.13*i,-.24+.12*i,-1.02+.16*i))],(m,m2)[i]) for i in(0,1)]
        if hair=="plait":
            p=Bag(); N=6
            for i in range(N): r=.105-.008*i; z=-.120*i; p.hull([V(v) for v in((0,-.055,z),(r,0,z+.02),(-r,0,z+.02),(0,.05,z),(0,-.01,z+.085),(0,-.01,z-.085))],(m,m2)[i%2])
            z=-.12*N+.02; p.hull([V(v) for v in((-.055,-.04,z),(.055,-.04,z),(-.045,.03,z),(.045,.03,z),(-.050,-.045,z-.05),(.050,-.045,z-.05),(0,.03,z-.05))],hat); p.hull([V(v) for v in((-.02,-.02,z-.05),(.02,-.02,z-.05),(0,.02,z-.05),(-.085,-.02,z-.21),(.085,-.02,z-.21),(0,.02,z-.20))],m); o=p.done("plait",c.head); o.location=(-X-.10,-.16,zc-.12); o.rotation_euler=(-.06,math.radians(5),0); c.swing.append((o,1.0,.3))
    elif hair=="cap":
        crown(m,lo=.36,side=-.10,top=.56); [on(q,[(.41,.30),(.525,.30),(.505,-.06),(.455,-.02)],m2,.040,th=.016) for q in(-1,1)]; Q=[(0,-OY-.09,.30),(.60,-.16,.30),(.58,.40,.34),(-.58,.40,.34),(-.60,-.16,.30)]; H(Q+[(0,-OY-.05,.52),(.56,-.14,.50),(-.56,-.14,.50),(0,-.02,.98),(.10,.30,.84),(-.10,.30,.84),(.54,.36,.50),(-.54,.36,.50)],hat)
        for q in(-1,1): b.hull([V((q*x*w,y,z*2*Z+zc)) for x,y,z in((0,-OY-.115,.285),(.63,-.175,.285),(.605,-.165,.47),(0,-OY-.095,.52),(.61,-.13,.285),(0,-OY-.06,.285))],hat3 if q<0 else hat2)
        on(1,[(.10,.60),(.17,.68),(.24,.60),(.17,.52)],pap(S["pal"][0]),.055,th=.016)
    elif hair=="turban":
        crown(m,lo=.36,side=-.10,top=.56); [on(q,[(.42,.30),(.52,.30),(.50,-.06),(.46,-.02)],m,.040,th=.016) for q in(-1,1)]; H([(0,-OY-.06,.32),(.62,-.14,.26),(.60,.42,.30),(-.60,.42,.30),(-.62,-.14,.26),(.66,-.10,.60),(-.66,-.10,.60),(0,-.38,.82),(.40,-.10,.92),(-.40,-.10,.92),(0,.30,.86),(.5,.36,.6),(-.5,.36,.6)],hat2)
        for i in range(4):
            for q in((1,-1) if i%2 else(-1,1)): z=.27+.145*i; y0=.10*max(0,i-1)*.55; b.hull([V((q*x*w,y,zz*2*Z+zc)) for x,y,zz in((-.10,-OY-.075+y0,z+.02+.02),(-.10,-OY-.05+y0,z+.17),(.30,-.34+y0,z+.01),(.655-.05*i,-.155+y0*.6,z-.02),(.665-.05*i,-.13+y0*.6,z+.16),(.30,-.36+y0,z+.10),(.28,-.30+y0,z+.20))],(hat,hat3,hat2)[(i+(q>0))%3])
        for i in range(5): a=math.radians(-34+17*i); b.hull([V((x*w,y,z*2*Z+zc)) for x,y,z in((math.sin(a-.13)*.06,-.40,.78+math.cos(a)*.06),(math.sin(a+.13)*.06,-.40,.78+math.cos(a)*.06),(math.sin(a-.15)*.36,-.36,.78+math.cos(a-.15)*.36),(math.sin(a+.15)*.36,-.36,.78+math.cos(a+.15)*.36),(math.sin(a)*.40,-.42,.78+math.cos(a)*.40),(0,-.36,.76))],(hat3,hat)[i%2],w=.006)
        b.hull([V((x*w,y,z*2*Z+zc)) for x,y,z in((0,-.56,.74),(.09,-.46,.74),(-.09,-.46,.74),(0,-.47,.85),(0,-.47,.63))],g)
    elif hair=="wrap":
        H([(.60,-.10,.10),(.56,-.10,-.42),(.50,.36,-.44),(.56,.40,.30),(.30,.10,.70),(0,-.10,.74),(0,.46,.40),(0,.44,-.44),(.40,-.16,.56)],hat2,True); O=[(0,.66),(.36,.58),(.60,.28),(.62,-.30),(.42,-.60),(0,-.72)]; I=[(0,.42),(.26,.36),(.425,.14),(.42,-.24),(.24,-.45),(0,-.53)]
        for q in(-1,1):
            for i in range(5): y=lambda x,s:-OY+OK*min(x,.52)-(.075 if s else .02)+max(0,x-.50)*.9; b.hull([V((q*x*w,y(x,s)+d,z*2*Z+zc)) for (x,z),s in((O[i],0),(O[i+1],0),(I[i+1],1),(I[i],1)) for d in(0,.05)],(hat,hat3,hat,hat2,hat3)[i] if q<0 else(hat3,hat,hat2,hat,hat2)[i])
        b.hull([V((x*w,y,z*2*Z+zc)) for x,y,z in((-.58,-.20,-.44),(-.30,-.42,-.50),(.20,-.50,-.62),(.56,-.24,-.48),(.40,-.36,-.86),(-.16,-.40,-.80),(0,-.52,-.56))],hat); b.hull([V((x*w,y,z*2*Z+zc)) for x,y,z in((.14,-.52,-.62),(.54,-.30,-.50),(.62,-.30,-1.02),(.40,-.42,-1.18),(.30,-.50,-.90),(.44,-.50,-.66))],hat3); b.hull([V((x*w,y,z*2*Z+zc)) for x,y,z in((.44,-.55,-.60),(.48,-.52,-.555),(.52,-.52,-.60),(.48,-.52,-.645),(.48,-.57,-.60))],g,w=.004)
    H([(0,-OY,.045),(0,-OY-.125,-.090),(.072,f_(.072),-.125),(-.072,f_(.072),-.125),(0,-OY+.01,-.130)],pap(tint(SK,.06)))
    for q in(-1,1): on(q,[(.300,-.135),(.365,-.075),(.430,-.135),(.365,-.195)],pap(mix(SK,BLUSH,.45)),.002,th=.006,w=.004)
    c.top=zc+.60*2*Z; c.on=on; return X,.30,Z,zc
def beard2(b,c,look,m,m2,X,Z):
    """Folded blades that hang from the jaw."""
    bd=look.get("beard","none"); on=c.on; z0=c.face["mz"]/(2*Z); w=X/.5; zc=Z+.02
    if bd in("beard","both"):
        for q in(-1,1):
            ma,mb=(m,m2) if q<0 else (m2,m); on(q,[(0,z0-.175),(.10,z0-.170),(.25,z0-.115),(.375,-.13),(.40,.12),(.515,.12),(.530,-.24),(.470,-.20),(.455,-.50),(.375,-.43),(.340,-.72),(.250,-.60),(.205,-.90),(.110,-.76),(0,-1.04)],ma,.012,th=.020)
            on(q,[(0,z0-.185),(.09,z0-.180),(.23,z0-.150),(.34,-.30),(.35,-.42),(.285,-.40),(.255,-.60),(.170,-.52),(.130,-.74),(.060,-.64),(0,-.84)],mb,.044,th=.018); b.hull([V((q*x*w,-OY+OK*x-y,zz*2*Z+zc)) for x,y,zz in((0,.03,z0-.20),(0,.115,z0-.27),(.115,.03,z0-.21),(.10,.075,z0-.27),(.055,.075,z0-.50),(0,.075,z0-.56),(.12,.03,z0-.33))],ma)
    if bd in("moustache","both"):
        z=z0+.095
        for q in(-1,1): on(q,[(0,z+.040),(.075,z+.062),(.165,z+.030),(.300,z+.095),(.245,z-.012),(.135,z-.060),(.035,z-.045),(0,z-.020)],m if q<0 else m2,.054,th=.020); b.hull([V((q*x*w,-OY+OK*x-y,zz*2*Z+zc)) for x,y,zz in((0,.07,z+.036),(0,.125,z+.004),(0,.07,z-.020),(.10,.105,z+.004),(.13,.07,z+.036),(.12,.07,z-.046),(.215,.07,z+.030))],m2 if q<0 else m)
def strip_(P,lo,hi):
    """The part of an outline between two upright lines."""
    for sg_,c_ in((1,lo),(-1,hi)):
        o=[]
        for i in range(len(P)):
            a,b=P[i-1],P[i]; fa,fb=sg_*(a[0]-c_),sg_*(b[0]-c_)
            if fa*fb<0: t=fa/(fa-fb); o.append((c_,a[1]+(b[1]-a[1])*t))
            if fb>=-1e-9: o.append(b)
        P=o
        if len(P)<3: return []
    return P
def dresser(b,fr,cuts):
    """Lays cut sheets on a body whose flat sides meet at the given lines. fr(u,v,p) is the place on the body."""
    def C(P,m,p=.004,holes=(),**q):
        for lo,hi in zip(cuts,cuts[1:]):
            K=strip_(P,lo,hi)
            if len(K)<3 or abs(area2(K))<1e-5: continue
            c_=max(min((lo+hi)/2,1.2),-1.2); o=fr(c_,.5); U=(fr(c_+.01,.5)-o).normalized(); W=fr(c_,.51)-o; W=(W-U*W.dot(U)).normalized(); N=U.cross(W); L=lambda u,v:((fr(u,v)-o).dot(U),(fr(u,v)-o).dot(W)); M=Matrix(((U.x,-N.x,W.x,o.x),(U.y,-N.y,W.y,o.y),(U.z,-N.z,W.z,o.z),(0,0,0,1))); E=[(L(e,0),L(e,1)) for e in(lo,hi) if abs(e)<5]
            on=lambda p_,q_:any(all(abs((B[0]-A[0])*(r[1]-A[1])-(B[1]-A[1])*(r[0]-A[0]))<4e-4 for r in(p_,q_)) for A,B in E); b.card([L(*p_) for p_ in K],m,M,push=p,soft=on if E else None,holes=[[L(*p_) for p_ in h] for h in holes if lo<sum(x for x,z in h)/len(h)<hi],**q)
    return C
def cone1(z): return .60-.38*(z-.10)/1.70 if z<=1.80 else .22-.12*(z-1.80)/.13
def body(c,look,b,b2):
    """The figure under the clothes. Gives the place on its front, the lines where its sides meet, and how low it reaches. b2 stays on the ground."""
    k=look.get("wear","tee"); a=pap(look.get("top",S["pal"][0])); long_={"kurta":.50,"drape":.44,"coat":.62}.get(k,1.0); wb={"kurta":.47,"drape":.50,"coat":.45}.get(k,.365); lo=pap(look.get("low","#33415F")); sk=pap(look["skin"])
    if c.kind==1:
        n=12; a0=math.pi/n; z0=.34 if long_<1 else .86; sq=.82; c.bell=False; Z=[z0,1.2,1.80,1.93]; b.lathe([(cone1(z)+.012,z) for z in Z],n,a,None,a0=a0,sq=sq,w=.006); b2.lathe([(cone1(.10),.10),(cone1(1.30)*.97,1.30)],n,lo if long_==1 else pap(shade(look.get("top",S["pal"][0]),.16)),None,a0=a0,sq=sq,w=.006)
        fr=lambda u,v,p=0:V((u*max(.62,(.60-.38*(.9+v)/1.70)/.345),-(.60-.38*(.9+v)/1.70)*sq*.985-.016-p,1+v))
        c.long=z0; c.hem=lambda z,h,m:b.lathe([(cone1(z-h)+.022,z-h),(cone1(z+h)+.022,z+h)],n,m,None,a0=a0,sq=sq,w=.005); b.card(rect(.055,.13),sk,spot(0,-.0,2.0),th=.05); return fr,[-9,9]
    if c.kind==2:
        c.bell=False; kx=.42; y=lambda z:-.20-.20*(1.86-z)/1.80; X=lambda z:.33+.29*((1.86-z)/1.80)**1.25; bt=.06; b.hull([(0,y(1.86),1.86),(0,y(bt),bt)]+[(q*X(z),y(z)+X(z)*kx,z) for q in(-1,1) for z in(1.86,bt)]+[(q*X(z)*.9,.24+.10*(1.86-z)/1.8,z) for q in(-1,1) for z in(1.86,bt)]+[(0,-.13,2.0),(-.13,0,2.0),(.13,0,2.0),(0,.12,2.0)],a)
        for q in(-1,1): b.hull([(q*.30,.02,1.62),(q*.52,.06,.05),(q*.80,.02,.05),(q*.66,.24,.05),(q*.34,.12,1.50)],pap(shade(look.get("top",S["pal"][0]),.16)))
        c.long=bt; fr=lambda u,v,p=0:V((u,y(1+v)+abs(u)*kx-p,1+v)); C=dresser(b,fr,[-9,0,9]); c.hem=lambda z,h,m:C([(-X(z-h)+.01,z-h-1),(X(z-h)-.01,z-h-1),(X(z+h)-.01,z+h-1),(-X(z+h)+.01,z+h-1)],m,.008); b.hull([(0,-.13,1.92),(-.10,-.02,1.92),(.10,-.02,1.92),(0,.08,1.92),(0,-.12,2.10),(-.09,-.02,2.10),(.09,-.02,2.10),(0,.08,2.10)],sk); return fr,[-9,0,9]
    y0=.30 if long_<1 else .25; b.solid([(-wb,-y0,long_),(wb,-y0,long_),(wb,.25,long_),(-wb,.25,long_),(-.345,-.222,1.87),(.345,-.222,1.87),(.345,.21,1.87),(-.345,.21,1.87),(-.15,-.12,2.0),(.15,-.12,2.0),(.15,.12,2.0),(-.15,.12,2.0)],[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,9,8),(5,6,10,9),(6,7,11,10),(7,4,8,11),(8,9,10,11),(3,2,1,0)],a)
    c.bell=long_==1.0; c.long=long_; fr=(lambda u,v,p=0:V((u,-(.302-.078*(v+1-long_)/(1.87-long_))-p,1.0+v))) if long_<1 else (lambda u,v,p=0:V((u,-.252+.032*v-p,1.0+v))); C=dresser(b,fr,[-9,9]); W=wb*.985; c.hem=lambda z,h,m:C(rect(W,h,0,z-1),m,.006,w=min(.010,h*.4)); b.box((.088,.075,.10),sk,spot(0,0,NECK-.01)); return fr,[-9,9]
def dress(c,look,b,b2):
    """Everything worn on the body, cut from sheets that lie on it."""
    k=look.get("wear","tee"); A=look.get("top",S["pal"][0]); B_=look.get("top2",S["pal"][1]); a=pap(A); a2=pap(shade(A,.13)); a3=pap(tint(A,.14)); t2=pap(B_); t3=pap(shade(B_,.14)); w_=pap(WHITE); gold=pap("#EDB23A","foil"); sk=pap(look["skin"]); L=look.get("extra",[])
    fr,cuts=body(c,look,b,b2); C=dresser(b,fr,cuts); two=lambda P,m,p=.004,**q:[C([(s*x,y) for x,y in P],m,p,**q) for s in(-1,1)]; long_=c.long; kd=c.kind
    if k in("jacket","coat") and kd: c.hem(1.02 if k=="jacket" else .72,.012,a2)
    if kd==2:
        lw=pap(look.get("low","#33415F")); g_=.30 if k!="apron" else .20; C([(0,(-.02 if long_<.2 and k in("tee","shirt","hoodie","jacket") else -.30)),(-g_*.62,-.55),(-g_,-.935),(g_,-.935),(g_*.62,-.55)],lw,.004,th=.006); two([(0,(-.02 if k in("tee","shirt","hoodie","jacket") else -.30)),(g_*.62,-.55),(g_,-.935),(g_+.065,-.935),(g_*.62+.050,-.53),(.028,(.03 if k in("tee","shirt","hoodie","jacket") else -.25))],t2,.012,th=.012)
    if k in("tee","shirt","hoodie","apron") and kd==2: C([(-.40,.20),(0,.10),(.40,.20),(.40,.30),(0,.20),(-.40,.30)],t2 if k!="apron" else a2,.012)
    if k=="tee": C([(-.15,1.0),(-.10,.86),(0,.80),(.10,.86),(.15,1.0)],sk,.018); C([(-.185,.99),(-.125,.83),(0,.755),(.125,.83),(.185,.99),(.15,1.0),(.10,.86),(0,.80),(-.10,.86),(-.15,1.0)],t2,.020); [C(rect(.352,.034,0,.40),t2,.006),C(rect(.355,.034,0,.29),t3,.006)] if kd!=1 else [c.hem(1.40,.034,t2),c.hem(1.29,.034,t3)]
    if k=="shirt": C(rect(.034,.41,0,.42),a3,.004); [C(disc(.019,8,x=0,z=z),t2,.022,th=.012,w=.004) for z in(.16,.34,.52,.70)]; two([(.0,.84),(.035,.70),(.185,.86),(.150,1.02),(.06,1.0)],t2,.040); C([(.10,.62),(.27,.62),(.27,.44),(.185,.39),(.10,.44)],a2,.006); C([(.095,.63),(.275,.63),(.275,.565),(.185,.53),(.095,.565)],a3,.024)
    if k=="hoodie":
        C([(-.25,.06),(.25,.06),(.17,.34),(-.17,.34)] if kd!=1 else [(-.19,.08),(.19,.08),(.13,.33),(-.13,.33)],a3,.006,th=.03); two([(.02,.78),(.27,.92),(.25,1.08),(.10,1.10),(.03,.92)],a2,.034,th=.03); b.card([(-.40,-.10),(.40,-.10),(.46,.12),(.30,.34),(-.30,.34),(-.46,.12)],a2,spot(0,.10,1.92,rx=8),th=.05); b.card([(-.33,-.06),(.33,-.06),(.36,.10),(.24,.27),(-.24,.27),(-.36,.10)],a3,spot(0,.05,1.92,rx=8),th=.02)
        for q in(-1,1): C([(q*.075-.011,.80),(q*.075+.011,.80),(q*.085+.011,.50),(q*.085-.011,.50)],t2,.066); C(rect(.019,.030,q*.085,.485),t3,.068)
        C(rect(.366,.045,0,.03),a2,.008) if kd!=1 else c.hem(.93,.040,a2)
    if k=="apron":
        C([(-.15,1.0),(-.08,.86),(.08,.86),(.15,1.0)],sk,.010); two([(.0,.85),(.03,.76),(.165,.89),(.13,1.0)],a3,.026); C([(-.300,-.28),(.300,-.28),(.325,.32),(.215,.42),(.185,.72),(-.185,.72),(-.215,.42),(-.325,.32)],t2,.020,th=.022); two([(.150,.70),(.190,.70),(.200,.98),(.155,1.0)],t2,.030); C(rect(.185,.028,0,.690),t3,.044); C([(-.175,.02),(.175,.02),(.175,.20),(.12,.245),(-.12,.245),(-.175,.20)],t3,.044); C(rect(.175,.016,0,.232),a,.062); b.card(disc(.05,5,a0=math.pi/2),a,Matrix.Translation(fr(0,.50,.044)),th=.014); two([(.29,.30),(.40,.27),(.40,.23),(.30,.24)],t3,.010)
    if k in("jacket","coat"):
        un=w_ if k=="jacket" else t2; C([(-.15,1.0),(-.12,.42),(0,.34),(.12,.42),(.15,1.0)],un,.004)
        if k=="jacket": C([(-.036,.86),(.036,.86),(.050,.80),(.026,.76),(.062,.46),(0,.385),(-.062,.46),(-.026,.76),(-.050,.80)],t2,.024)
        else: [C(disc(.017,8,x=0,z=z),pap(shade(B_,.3)),.022,th=.012,w=.004) for z in(.50,.64,.78)]
        two([(.012,.86),(.035,.77),(.115,.90),(.14,1.02),(.07,1.0)],un,.044); g=.03 if k=="coat" else 0; two([(.10,1.02),(.05,.62),(.002,.33),(.055,.35),(.205+g,.62),(.265+g,.66),(.215+g,.73),(.275+g,.84),(.195,1.0)],a2 if k=="jacket" else a3,.060); C([(-.004,.36),(.004,.36),(.004,-1+long_+.02),(-.004,-1+long_+.02)],pap(shade(A,.45),"cut"),.004,th=.006,w=.001); [C(disc(.024,8,x=.045,z=z),gold,.008,th=.014,w=.005) for z in((.24,.10) if k=="jacket" else(.22,.06,-.10))]; two([(.17,.16),(.30,.16),(.30,.10),(.17,.10)],a2,.006); C([(-.27,.60),(-.17,.60),(-.17,.565),(-.27,.565)],a2,.006); C([(-.265,.60),(-.235,.66),(-.215,.615),(-.190,.655),(-.175,.60)],w_ if k=="coat" else t2,.018)
        if k=="coat": two([(.08,-.33),(.40 if kd!=1 else .26,-.33),(.40 if kd!=1 else .26,-.27),(.08,-.27)],a2,.008)
    if k in("kurta","drape"):
        lo_=long_-1; C([(-.12,.96 if kd else 1.0),(-.045,.80),(.045,.80),(.12,1.0)],sk,.008); two([(.030,.80),(.055,.80),(.155,1.0),(.10,1.02)],t2,.022); C(rect(.040,.17,0,.63),a3,.006); [C(disc(.018,8,x=0,z=z),gold,.024,th=.012,w=.004) for z in(.52,.63,.74)]
        n=9; z=long_+.075
        if kd==0:
            W=.462 if k=="kurta" else .492; C([(-W,lo_+.015),(W,lo_+.015),(W-.006,lo_+.13)]+[(W-.006-(2*W-.012)*(i+.5*j)/n,lo_+(.075 if j==1 else .13)) for i in range(n) for j in(1,2)],t2,.006); C(rect(W,.012,0,lo_+.165),t2,.006,w=.004)
            for i in range(n): C([(-W+2*W*(i+.5)/n+dx,lo_+.045+dz) for dx,dz in((0,-.022),(.018,0),(0,.022),(-.018,0))],a,.024,th=.008,w=.003)
        else: c.hem(z,.055,t2); c.hem(z+.10,.012,t2); [C([(x_+dx,lo_+.075+dz) for dx,dz in((0,-.028),(.022,0),(0,.028),(-.022,0))],a,.030 if kd==1 else .020,th=.008,w=.003) for x_ in((-.40,-.20,0,.20,.40) if kd==2 else(-.20,-.10,0,.10,.20))]
        if k=="kurta": two([(.30,lo_+.19),(.306,lo_+.19),(.300,lo_+.42)],a2,.006,th=.004,w=.001)
        if k=="drape":
            x_=1 if kd!=1 else .80; C(rect(.375,.035,0,.20),t3,.05) if kd!=1 else c.hem(1.20,.036,t3); b.fan(.05,.70 if kd else .64,164,196,7,t2,Matrix.Translation(fr(.05,.24,.055))@Matrix.Rotation(math.radians((0,11,7)[kd]),4,'X'),dep=.040,m2=t3,wave=.012)
            for i in range(6): d=.074*i; J=lambda x,z,p:(x*x_,z,p); b.band([J(-.395+d*.36,.13+d*1.02,.016+.013*i),J(-.12+d*.66,.50+d*.76,.034+.013*i),J(.19+d*.30,.97+d*.16,.010+.011*i)],[J(-.395+d*.36,.035+d*1.02,.012+.013*i),J(-.04+d*.66,.435+d*.76,.030+.013*i),J(.275+d*.30,.955+d*.10,.008+.011*i)],lambda x,z,p:fr(x,z,p),t2 if i%2 else t3,w=.011)
    if "scarf" in L:
        two([(-.03,.72),(.10,.74),(.33,.93),(.30,1.06),(.14,1.04)],t2,.050,th=.024); p=Bag(); p.zig([(0,-.0,0),(.015,-.0,-.62)],lambda q:.150+.03*q,t2,8,.72,lo=.022,hi=.03); [p.card([(-.080+.040*i,-.63),(-.052+.040*i,-.63),(-.058+.040*i,-.72),(-.074+.040*i,-.72)],t3,th=.01,w=.004) for i in range(5)]; o=p.done("scarf",c.chest); o.location=fr(.17,.80,.085)-V((0,0,HIP)); o.rotation_euler=(math.radians((-1,-12,-8)[kd]),0,0); c.swing.append((o,.7,.9)); C([(.08,.72),(.27,.74),(.26,.88),(.10,.87)],t3,.080,th=.03)
    if "lanyard" in L:
        two([(.0,.40),(.020,.40),(.175,.96),(.140,.98)],t2,.078,th=.010,w=.005); p=Bag(); p.card(rect(.085,.115,0,-.12,c=.014),w_,th=.018); p.card(rect(.020,.012,0,.0),gold,th=.03); p.card(rect(.040,.036,0,-.085),pap(S["pal"][0]),spot(0,-.019,0),th=.006,w=.004); [p.card(rect(.055-.015*i,.007,0,-.155-.032*i),pap("#B9B3C4"),spot(0,-.019,0),th=.005,w=.002) for i in range(2)]; o=p.done("badge",c.chest); o.location=fr(0,.39,.09)-V((0,0,HIP)); o.rotation_euler=(math.radians((0,-11,-7)[kd]),0,0); c.swing.append((o,.6,.2))
def bellows(b,z0,z1,a,m,n=3):
    """The soft part between body and legs: folds that open and close."""
    x,y=a; R=[]
    for i in range(2*n+1): k=1 if i%2==0 else .80; z=z0+(z1-z0)*i/(2*n); R+=[(-x*k,-y*k,z),(x*k,-y*k,z),(x*k,y*k,z),(-x*k,y*k,z)]
    b.solid(R,[(j*4+i,j*4+(i+1)%4,(j+1)*4+(i+1)%4,(j+1)*4+i) for j in range(2*n) for i in range(4)],m,None,w=.007)
def shoes(b,x,m,so,dy=0):
    for q in(-1,1): P=[(y+dy,z) for y,z in [(-.33,0),(-.32,.085),(-.10,.175),(.10,.175),(.12,0)]]; n=5; b.solid([(q*x-.125,y,z+.018) for y,z in P]+[(q*x+.125,y,z+.018) for y,z in P],[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],m); b.box((.140,.245,.012),so,spot(q*x,-.105+dy,.012))
# ---------- things of the trade that came alive ----------
def thing(c,look,hb):
    """The body is the head: one folded shape with a face, legs and arms of folded strips."""
    kind=look["body"]; col=look.get("skin","#35B8EE"); a_=look.get("top2",S["pal"][2]); m=pap(col); m2=pap(shade(col,.12)); m3=pap(tint(col,.28)); d=pap(a_); d2=pap(tint(a_,.18)); w=pap(WHITE); g=pap("#EDB23A","foil"); zc=.66; Y=.34; ex,ez,mz,mw,R=.215,.05,-.215,1.05,.150; f=lambda P,mm,push=0,**k:hb.card(P,mm,spot(0,-Y-push,zc),**k)
    def loose(name,b,at,rot=(0,0,0),amp=1,ph=0): o=b.done(name,c.head); o.location=at; o.rotation_euler=[math.radians(v) for v in rot]; c.swing.append((o,amp,ph)); return o
    if kind=="drop":
        P=curve([(0,-.62),(.36,-.54),(.59,-.24),(.55,.12),(.34,.44),(.17,.70),(.10,.98),(-.02,.80),(-.20,.54),(-.47,.22),(-.60,-.16),(-.38,-.53)],2); Y=.36; hb.gem(P,.74,Y,m,spot(0,0,zc),at=(0,-.10)); f([(-.33,.20),(-.24,.30),(-.13,.42),(-.17,.44),(-.30,.33),(-.38,.20)],pap(tint(col,.65)),.0,th=.012); ez=.0; mz=-.255
    if kind=="keycap":
        Y=.40; hb.gem(rect(.70,.64,c=.10),.80,Y,m,spot(0,0,zc),back=.2); hb.box((.76,.10,.70),d,spot(0,.16,zc)); f([(-.42,.33),(-.33,.42),(-.24,.33),(-.285,.33),(-.285,.255),(-.375,.255),(-.375,.33)],d2,.0,th=.006,w=.003); ez=-.01; mz=-.27
    if kind=="pot":
        Y=.42; hb.prism([(-.42,-.62),(.42,-.62),(.60,.34),(-.60,.34)],.42,m,spot(0,0,zc)); hb.box((.67,.49,.095),d,spot(0,0,zc+.40)); hb.box((.60,.42,.012),pap("#4A2E22"),spot(0,0,zc+.50)); ez=.0; mz=-.27; ex=.20; n=7; f([(-.435,-.52),(.435,-.52),(.445,-.45)]+[(.445-.89*(i+.5*j)/n,-.40 if j==2 and i<n-1 or j==1 and False else -.455) for i in range(n) for j in(1,2)]+[(-.445,-.45)],d2,.0,th=.008)
        for i,(x,t,l,wd) in enumerate(((-.34,-50,.62,.26),(.34,48,.60,.26),(-.18,-24,.86,.30),(.20,22,.84,.30),(0,-2,1.02,.32))): q=Bag(); G=pap(("#2F8F4E","#46A85B","#3A9C54","#55B567","#2F8F4E")[i]); q.leaf(l,wd,G,vein=pap(tint(G["col"],.4),"cut")); loose("leaf",q,(x,-.10+.05*(i%2)-.12*(i>3),zc+.46),(0,t,0),2.2,i*.8)
    if kind=="bottle":
        Y=.36; hb.prism([(-.50,-.64),(.50,-.64),(.50,.36),(.27,.60),(.27,.74),(-.27,.74),(-.27,.60),(-.50,.36)],Y,m,spot(0,0,zc)); hb.box((.31,.27,.13),d,spot(0,0,zc+.86)); hb.box((.33,.29,.03),d2,spot(0,0,zc+.76)); hb.box((.512,.372,.105),w,spot(0,0,zc-.47)); [f(curve([(x,-.47),(x+q*.05,-.42),(x+q*.10,-.47),(x+q*.05,-.50)],2),pap("#46A85B"),.014,th=.010,w=.004) for x,q in((0,-1),(0,1))]; ez=.10; mz=-.17; ex=.205
    if kind=="bar":
        Y=.34; hb.gem(rect(.74,.50,c=.13),.88,Y,m,spot(0,0,zc-.08)); hb.box((.755,.325,.10),d,spot(0,0,zc-.44)); f(rect(.10,.055,0,-.44,c=.02),w,.0,th=.012); f(rect(.60,.355,0,-.03,c=.10),m3,.0,th=.004,holes=[rect(.578,.333,0,-.03,c=.10)],w=.002); ez=.06; mz=-.19
        for i,(x,z,r) in enumerate(((-.50,.50,.13),(-.22,.60,.19),(.13,.57,.15),(.42,.52,.18),(-.02,.88,.12),(.27,.86,.10))): q=Bag(); q.card(disc(r,18),pap("#EAF7FF"),th=.02); q.card(disc(r*.72,16),pap("#D3EEFB"),th=.008,push=.02); q.card(disc(r*.20,8,x=-r*.35,z=r*.38),w,th=.008,push=.028); loose("bubble",q,(x,-.10-.05*(i%3),zc+z),(0,0,0),1.6,i*1.1)
    if kind=="box":
        Y=.50; hb.box((.62,Y,.58),pap(col,"board"),spot(0,0,zc-.04)); hb.box((.57,.45,.01),pap("#5A3B22"),spot(0,0,zc+.545)); k_=pap(shade(col,.10),"board"); ez=.02; mz=-.245
        for q in(-1,1): z=pap(shade(col,.55),"cut"); f([(q*.44-.045,-.52),(q*.44+.045,-.52),(q*.44+.045,-.44),(q*.44+.085,-.44),(q*.44,-.345),(q*.44-.085,-.44),(q*.44-.045,-.44)],z,.0,th=.003,w=.001) if q>0 else f(rect(.10,.075,q*.44,-.44,c=.012),w,.0,th=.008)
        for nm,P,at_,rz,rx in(("fl",[(0,-.44),(.40,-.38),(.40,.38),(0,.44)],(.61,0,zc+.54),0,0),("fr",[(0,-.44),(.40,-.38),(.40,.38),(0,.44)],(-.61,0,zc+.54),180,0)): q=Bag(); q.card([(x,z) for x,z in P],k_,Matrix.Rotation(math.radians(-90),4,'X'),th=.022); o=loose(nm,q,at_,(0,-38,rz),3.0,.4 if rz else 1.7)
        q=Bag(); q.card([(-.60,0),(.60,0),(.52,.36),(-.52,.36)],pap(tint(col,.10),"board"),th=.022); loose("ff",q,(0,-.49,zc+.545),(62,0,0),3.0,.9); q=Bag(); q.card([(-.60,0),(.60,0),(.52,.36),(-.52,.36)],k_,th=.022); loose("fb",q,(0,.48,zc+.545),(-24,0,0),2.0,2.2); hb.card(rect(.075,.10,0,.44),pap("#E9D9B4"),spot(0,-Y,zc),th=.005,w=.002)
    if kind=="bulb":
        Y=.36; hb.gem(curve([(-.22,-.62),(.22,-.62),(.30,-.44),(.52,-.16),(.60,.16),(.46,.50),(.18,.68),(-.18,.68),(-.46,.50),(-.60,.16),(-.52,-.16),(-.30,-.44)],2),.78,Y,pap(col,"lit"),spot(0,0,zc+.06),at=(0,.05)); [hb.box((.235-.02*i,.20,.035),pap(("#B9BECB","#D5D9E2")[i%2],"foil"),spot(0,0,zc-.585-.066*i)) for i in range(3)]; ez=.10; mz=-.16; r=Bag()
        for i in range(9): a=math.radians(-100+25*i); r.card([(math.sin(a+u)*q,math.cos(a+u)*q) for u,q in((-.075,.74),(-.055,.98+.06*(i%2)),(.055,.98+.06*(i%2)),(.075,.74))],pap(S["pal"][1] if i%2 else S["pal"][0]),th=.02)
        o=r.done("rays",c.head); o.location=(0,.12,zc+.10); c.rays=o
    if kind=="leaf":
        Y=.24; E=curve([(0,-.70),(.30,-.52),(.55,-.18),(.56,.18),(.36,.56),(.02,.98),(-.34,.58),(-.56,.20),(-.55,-.18),(-.30,-.52)],2); hb.gem(E,.80,Y,m,spot(0,0,zc+.02),at=(0,.02)); v=pap(tint(col,.42),"cut"); f([(-.008,.30),(.008,.30),(.004,.76),(-.004,.76)],v,.0,th=.006,w=.002); f([(-.008,-.52),(.008,-.52),(.008,-.36),(-.008,-.36)],v,.0,th=.006,w=.002)
        for q in(-1,1): [hb.line([(q*x0,z0),(q*x1,z1)],.012,v,spot(0,-Y,zc+.02),.003) for x0,z0,x1,z1 in((.02,.46,.20,.60),(.02,.34,.32,.44),(.05,-.42,.24,-.36))]
        q=Bag(); q.card(curve([(-.022,0),(.022,0),(.05,.14),(.12,.24),(.08,.27),(.01,.16)],2),d,th=.03); loose("stem",q,(0,-.05,zc+.96),(0,0,0),1.5,0); ez=.04; mz=-.21
    if kind=="cup":
        Y=.43; hb.prism([(-.45,-.62),(.45,-.62),(.60,.46),(-.60,.46)],Y,m,spot(0,0,zc)); hb.prism([(-.47,-.55),(.47,-.55),(.505,-.345),(-.505,-.345)],Y+.014,d,spot(0,0,zc)); [f([(x-.006,-.54),(x+.006,-.54),(x*1.06+.006,-.355),(x*1.06-.006,-.355)],d2,.016,th=.005,w=.002) for x in[-.42+.084*i for i in range(11)]]; hb.box((.66,.49,.045),w,spot(0,0,zc+.50)); hb.box((.52,.38,.04),w,spot(0,0,zc+.58)); ez=.10; mz=-.155
        for i,(x,h) in enumerate(((-.22,.34),(.04,.46),(.28,.32))): q=Bag(); q.band([(.045+.03*math.sin(u*7+i),h*u,0) for u in[j/9 for j in range(10)]],[(-.03+.03*math.sin(u*7+i)+.05*u,h*u,0) for u in[j/9 for j in range(10)]],lambda x,z,p:V((x,-p,z)),w,w=.008); loose("steam",q,(x,-.10,zc+.64),(0,0,0),2.4,i*1.3)
    hb.done(c.n+"body",c.head); F=lambda x,z,p:V((x,-Y-p,z+zc)); c.face=dict(F=F,at=lambda x,z,p:Matrix.Translation((x,-Y-p,z+zc)),eye=R,ex=ex,ez=ez,mz=mz,mn=7,mw=mw); q=Bag(); [q.card(disc(.072,18),pap(mix(col,BLUSH,.50)),c.face["at"](u*(ex+.165),mz+.075,.002),th=.007,w=.005) for u in(-1,1)]; q.done(c.n+"cheek",c.head)
# ---------- one character ----------
def make(name,look,at=(0,0,0),turn=0,scale=1):
    """Everything that is folded once and stays."""
    c=Paper(name,at,turn,scale); c.look=look; c.size=scale; c.thing=bool(look.get("body")); c.swing=[]; c.kind=S.get("kind",0); sk=look.get("skin","#B87444"); fem=look.get("woman"); c.zigzag=0; c.hairc="#222222"; c.browc="#17120F"
    c.lidc=shade(sk,.16) if not c.thing else shade(sk,.14); c.lowc=mix(sk,BLUSH,.18); c.lipc=mix(sk,"#C23A48",.62) if fem else mix(sk,"#8E3A36",.40); c.skin=(pap(sk),None)
    c.chest=empty(name+"C",c.root,(0,0,HIP)); c.head.parent=c.chest; c.rays=None
    if c.thing:
        c.head.location=(0,0,.60-HIP); c.zb=.60; c.browc=look.get("brow","#17120F") if lum(sk)>.16 else "#F4EFE4"; c.lipc=look.get("lip") or shade(sk,.30); c.bell=False; thing(c,look,Bag()); sb=Bag(); shoes(sb,.21,pap(look.get("shoe","#FFFFFF")),pap(shade(look.get("shoe","#FFFFFF"),.2))); sb.done(name+"shoe",c.root); c.sleeve=pap(look.get("top2",S["pal"][2])); c.skin=(c.sleeve,None); c.cuff=None; c.short=False; c.low=c.sleeve; w_={"leaf":.46,"drop":.52,"bulb":.50,"bottle":.49,"cup":.52,"pot":.50}.get(look["body"],.60); c.sh=(w_,-.05,1.24); c.eyez=1.30; return c
    c.zb=None; kd=c.kind; c.head.location=(0,(-.06,-.10,-.05)[kd],NECK-HIP); hb=Bag(); X,Y,Z,zc=(head0,head1,head2)[kd](c,look,hb); x=look.get("extra",[]); h=pap(c.hairc); h2=pap(tint(c.hairc,.10) if lum(c.hairc)<.5 else shade(c.hairc,.10)); bd=look.get("beard","none")
    if kd==1: beard1(hb,c,look,h,h2,X,Z)
    elif kd==2: beard2(hb,c,look,h,h2,X,Z)
    else:
        if bd in("beard","both"): fanbeard(hb,c,h,h2,X,Z)
        if bd in("moustache","both"): tash(hb,c,h2 if bd=="both" else h)
    if look.get("glasses","none")!="none": specs(hb,c,look["glasses"]=="round",look.get("frame","#1D1626"))
    if "bindi" in x: hb.card(disc(.024,10) if kd<2 else [(-.022,0),(0,-.034),(.022,0),(0,.034)],pap("#C4122F"),c.face["at"](0,.215,.004 if kd<2 else .020),th=.012,w=.004)
    if "pencil" in x: pencil(hb,spot(X+(.035,.055,.075)[kd],(-Y-.02,-.10,-.13)[kd],zc+.10,ry=24))
    if "headphones" in x:
        t=pap(look.get("top2","#FFFFFF")); a=pap(S["pal"][1]); r=X+.13; top=c.top-zc+(.05,.03,.10)[kd]; N=14; yb=(-.27,-.02,-.20)[kd]; O=[(-r*math.cos(math.pi*i/N),top*math.sin(math.pi*i/N)**.62) for i in range(N+1)]; I=[(u*(1-.060/r),max(0,v-.060)) for u,v in O]; hb.prism(O+I[::-1],.050,t,spot(0,yb,zc+.02))
        for q in(-1,1): M=spot(q*(X+.10),yb*.75-.02,zc-.02,ry=90*q); hb.lathe([(.135,-.07),(.170,-.02),(.170,.03),(.12,.06)],8,t,M,a0=math.pi/8); hb.lathe([(.085,.055),(.075,.075)],8,a,M,a0=math.pi/8)
    hb.done(name+"head",c.head); tb=Bag(); dress(c,look,tb,tb); bo=tb.done(name+"body",c.chest,(0,0,HIP)); c.bodyo=None
    if kd: # the lower half of a cone or robe closes like a paper lantern when the figure sinks
        me=bo.data; bo.shape_key_add(name="b"); ky=bo.shape_key_add(name="sink"); ky.slider_min=-1; n=len(me.vertices); co=np.empty(n*3,"f"); me.vertices.foreach_get("co",co); co=co.reshape(n,3); low_=np.clip(-co[:,2]/HIP,0,1.1); co[:,2]+=low_; ky.data.foreach_set("co",co.ravel()); c.bodyo=ky
    sb=Bag(); shoes(sb,(.19,.20,.21)[kd],pap(look.get("shoe","#4E2D18")),pap("#EADFCB"),(0,-.36,-.30)[kd]); sb.done(name+"shoe",c.root)
    A=look.get("top",S["pal"][0]); k=look.get("wear","tee"); c.sleeve=pap(A if k!="apron" else A); c.cuff=pap(look.get("top2",S["pal"][1])) if k in("shirt","jacket","coat","kurta") else None; c.short=k=="tee" or k=="drape"; c.low=pap(look.get("low","#33415F")); c.sh=((.335,-.03,1.82),(.215,-.04,1.74),(.315,-.06,1.74))[kd]; c.eyez=NECK+zc+.02; return c
def settle(st,t):
    for e,lean,wait in getattr(st,"layers",[]): u=t+.06-wait; e.rotation_euler=(-math.radians(lean)*(1 if u<=0 else math.exp(-6.5*u)*(math.cos(13*u)+.5*math.sin(13*u))),0,0)
    for ob,amp,sp,ph,ax in getattr(st,"sway",[]): a=math.radians(amp)*math.sin(t*sp+ph)+math.radians(amp*.4)*math.sin(t*sp*1.7+ph*2); ob.rotation_euler=(a if ax==0 else 0,math.radians(ob.get("tilt",0))+(a if ax==1 else 0),0)
def act(o,t,st,shot):
    if o["i"]==0: settle(st,t)
    c,look=o["c"],o["look"]; now,was,dt,i=beat(o,t); first=i==0; a,z_=was["face"],now["face"]; dt=9 if first else dt; sd=o["seed"]; f=int(round(t*FPS)); talk=o["talk"]; g=lambda n:talk[max(0,min(n,len(talk)-1))] if talk else 0; say=.25*g(f-1)+.5*g(f)+.25*g(f+1); soon=ease(sum(1 for n in range(f-4,f+5) if g(n)>0)/4)
    q=spring(dt); qb=spring(dt,11,6.5); fold=hill(dt/.40); k=ease((dt-.10)/.14); strong=z_ in("shocked","angry") and not first; bl=max([0]+[math.cos(math.pi/2*min(1,abs(t-b)/.13))**2 for b in o["blinks"]]); mv=lambda A,B,k:tuple(x+(y-x)*k for x,y in zip(A,B))
    call=bool(now.get("call")); held=now.get("prop","") or ("phone" if call else ""); called=call if first else bool(was.get("call")); had=held if first else was.get("prop","") or ("phone" if called else "")
    def arms(m,pr,cl):
        L,R,B,H=POSE[m]
        if cl: R=(X_+.20,-.20,2.20,8,.52,0)
        elif pr: up=.06 if m in("happy","proud","shocked") else -.06 if m in("sad","tired") else 0; R=L=(.36,-.62,(1.45,1.41,1.41)[c.kind if not c.thing else 0]+up,-24,.34,0) if pr in TWO else None; R=R or (.68,-.60,1.58+up,8,.24,0); L=L or POSE[m][0]
        return L,R,B,H
    X_=c.face["wide"] if "wide" in c.face else .5; L0,R0,B0,H0=arms(a,had,called); L1,R1,B1,H1=arms(z_,held,call); Lh=mv(L0,L1,q); Rh=mv(R0,R1,q); B=mv(B0,B1,qb); H=mv(H0,H1,ease(dt/.34)); idle=math.sin(t*1.35+sd); id2=math.sin(t*2.05+sd*1.7)
    lift=B[0]+.010*math.sin(t*1.9+sd)-.10*fold*(0 if z_=="shocked" else 1); lean=B[1]+3.0*fold; sh=B[2]+.02*say
    if c.thing: u=c.sh[0]-.30; v=c.sh[2]-1.82; Lh,Rh=[(h_[0]+u*(1 if h_[0]>.3 else .4),h_[1]-.12,h_[2]*.86+v+.22)+tuple(h_[3:]) for h_ in(Lh,Rh)]; wo=(1 if z_=="worried" else 0)*(q if a!="worried" else 1)+(1-q if a=="worried" and z_!="worried" else 0); mz_=.60+c.face["F"](0,c.face["mz"],0).z; Lh=mv(Lh,(.21,-.64,mz_-.30,-62,.30,.3),wo); Rh=mv(Rh,(.19,-.70,mz_-.19,-44,.32,.3),wo if not held else 0); H=(H[0]*.42,H[1]*.8,H[2])
    if soon and held not in TWO: w=.5+.5*math.sin(t*4.3+sd); Lh=mv(Lh,(.80+(.24 if c.thing else 0),-.50,1.62+.26*w-(.50 if c.thing else 0),34-20*w,.26,Lh[5]*.4),.85*soon)
    nod=H[0]+(34 if not c.thing else 11)*fold-7*say*(1 if z_ not in("sad","tired") else .5)+1.2*id2; tilt=H[1]+1.8*idle; yaw=H[2]+o.get("face",0); down=0
    if held and not call and not first: down=ease((dt-.30)/.2)*(1-ease((dt-1.25)/.3))*(1-soon)
    nod+=5*down; yaw+=8*down
    if strong and dt<1: s_=math.exp(-dt*6)*math.sin(dt*24); tilt+=5*s_ if z_=="angry" else 0; nod-=6*s_
    c.chest.location=(0,.012*lean*-1 if False else 0,HIP+lift); c.chest.rotation_euler=(math.radians(lean),math.radians(.55*idle),0); c.head.rotation_euler=[math.radians(v) for v in(nod,tilt,yaw)]; x,y,_=o["at"]; c.root.location=(x,y,0); c.root.rotation_euler=(0,math.radians(.45*idle),math.radians(o["turn"]))
    for ob,amp,ph in c.swing: r=ob.get("rest"); r=r if r is not None else ob.rotation_euler[:]; ob["rest"]=r; ob.rotation_euler=(r[0]-math.radians(.7*nod*amp)*.6+math.radians(2.2*amp)*math.sin(t*2.3+ph+sd),r[1]-math.radians(tilt*.8*amp)+math.radians(2.4*amp)*math.sin(t*1.7+ph),r[2])
    fb=Bag(); see=(.030*down+(.022 if o.get("face",0)>0 else -.022 if o.get("face",0)<0 else 0)+.010*math.sin(t*.8+sd),-.040*down); E=mv(MOOD[a],MOOD[z_],k); Q=mv(MOUTH[a],MOUTH[z_],k); Q=Q[:4]+(MOUTH[z_][4] if k>.5 else MOUTH[a][4],Q[5]); c.zigzag=(1 if z_=="worried" else 0)*k+(1 if a=="worried" else 0)*(1-k) if not first else z_=="worried"
    if soon: Q=(Q[0],Q[1],Q[2]*(1-soon)+soon*(.10+.85*say)*(1 if z_!="shocked" else 1),Q[3],Q[4],Q[5]*(1-soon)); c.zigzag*=1-soon
    visage(fb,c,E,Q,say*soon,bl if z_!="shocked" or dt>.8 else 0,see); fb.done("face",c.head)
    if c.rays: c.rays.scale=(1,1,1) if False else (lambda k:(k,1,k))({"happy":1.10,"proud":1.05,"shocked":1.16,"sad":.80,"tired":.78,"worried":.90}.get(a,1)*(1-qb)+{"happy":1.10,"proud":1.05,"shocked":1.16,"sad":.80,"tired":.78,"worried":.90}.get(z_,1)*qb+.02*math.sin(t*2.4+sd)); c.rays.rotation_euler=(0,math.radians(6*math.sin(t*.7+sd)),0)
    M=Matrix.Translation((0,0,HIP+lift))@Matrix.Rotation(math.radians(lean),4,'X')@Matrix.Rotation(math.radians(.55*idle),4,'Y')@Matrix.Translation((0,0,-HIP)); b=Bag(); hs=[]
    for s,h_ in((-1,Lh),(1,Rh)):
        p=M@V((s*c.sh[0],c.sh[1],c.sh[2]+sh)); w=V((s*(h_[0]+(0,.07,.10)[c.kind]*(not c.thing)*ease((1.45-h_[2])/.35)),h_[1],h_[2]+lift*.6+.010*math.sin(t*1.9+sd+s))); P=bow(p,w,h_[4],s); n=9 if c.kind<2 or c.thing else 7; b.zig(P,(lambda u:.170-.030*u) if c.kind<2 or c.thing else (lambda u:.150+.085*u*(0 if c.short and u>.4 else 1)-(.02*u if c.short else 0)),(lambda i:c.sleeve if i<3 else c.skin[0]) if c.short else (lambda i:c.cuff if c.cuff and i==n-1 else c.sleeve),n,1.24); hand(b,w,h_[3],s,c.skin[0],1.04,fist=max(0,min(1,h_[5])),grip=.105 if s>0 and held and not call and held not in TWO else 0); hs.append(w)
    hz=.86+lift*.45 if not c.thing else c.zb+lift+.08; lx=.19 if not c.thing else .21
    if c.kind and not c.thing: c.bodyo.value=-lift
    else:
      for s in(-1,1): b.zig([(s*lx,-.0,hz+.02),(s*lx,-.01,hz*.58),(s*lx,-.02,.17)],.20 if not c.thing else .17,c.low,8 if not c.thing else 6,.92 if not c.thing else .66)
    if c.bell: bellows(b,hz,1.02+lift,(.335,.235),c.low)
    b.done("limbs",c.root)
    if held:
        kind="phone" if call else held; new=not first and held!=had; op=1 if not new else spring(dt-.04,13,7); w=hs[1]; tl=-7
        if held in TWO: w=(hs[0]+hs[1])/2+V((0,0,.02)); tl=0
        if call: M=Matrix.Translation(w+V((-.06,-.07,-.10)))@Matrix.Rotation(math.radians(-11),4,'Y')@Matrix.Rotation(math.radians(30),4,'Z')
        else: M=Matrix.Translation(w+V((0,-.085,.085)))@Matrix.Rotation(math.radians(tl+1.5*idle),4,'Y')@Matrix.Rotation(math.radians(-6),4,'X')@Matrix.Rotation(math.radians(84*(1-op)),4,'Z')@Matrix.Scale(.55+.45*op,4)
        pb=Bag(); held_(pb,kind,M,dt if new else 9,t,call); pb.done("prop",c.root)
TWO={"laptop","kitchen"}
# ---------- things in a hand: they stand on the hand, 0 is the grip ----------
def rupee(b,x,z,h,w,m,M,push):
    P=lambda L:[(x+u*h,z+v*h) for u,v in L]; b.line(P([(-.32,.45),(.34,.45)]),w,m,M,push); b.line(P([(-.32,.20),(.34,.20)]),w,m,M,push); b.line(P([(-.20,.45),(-.02,.44),(.12,.34),(.14,.20),(.10,.06),(-.03,-.04),(-.22,-.05),(.16,-.52)]),w,m,M,push)
def tick(b,x,z,h,w,m,M,push): b.line([(x-.4*h,z),(x-.08*h,z-.34*h),(x+.5*h,z+.42*h)],w,m,M,push)
def padlock(b,M,k,open_=0,col="#E23B33",z=0):
    m=pap(col); f=pap("#C9CEDA","foil"); O=[(-.62,0),(-.62,.42),(-.50,.72),(-.26,.90),(0,.95),(.26,.90),(.50,.72),(.62,.42),(.62,0)]; I=[(u*.62,min(v*.80,v)) for u,v in O]; P=lambda L,dz=0:[(u*.20*k,z+.22*k+dz+v*.24*k) for u,v in L]
    b.card(P(O)+P(I)[::-1],f,M,th=.022); b.card(rect(.205*k,.165*k,0,z+.10*k,c=.035*k),m,M,th=.050,push=.008); b.card(rect(.205*k,.030*k,0,z+.215*k),pap(tint(col,.22)),M,th=.012,push=.058); b.card(disc(.036*k,10,x=0,z=z+.115*k),pap("#4A0E12"),M,th=.006,push=.058,w=.004); b.card([(-.014*k,z+.02*k),(.014*k,z+.02*k),(.020*k,z+.10*k),(-.020*k,z+.10*k)],pap("#4A0E12"),M,th=.006,push=.058,w=.003)
def held_(b,kind,M,dt,t,call=False):
    p0,p1,p2=S["pal"][:3]; acc=pap(p0); hi=pap(p1); dk=pap(p2); w=pap("#FBF8F0"); row=pap("#C3C8D6","cut"); ink=pap(INK); green=pap("#1FA463"); red=pap("#E23B33"); g=pap("#EDB23A","foil"); kr=pap("#C99A62","board"); lit=pap("#FFFFFF","lit"); grow=lambda i,a=.22,k=.09:max(.02,back((dt-a-k*i)/.32)); C=lambda P,m,push=0,**q:b.card(P,m,M,push=push,**q); L=lambda P,w_,m,push:b.line(P,w_,m,M,push)
    if kind in("phone","ring","chat","lockphone"):
        C(rect(.185,.335,0,.335,c=.035),ink,0,th=.045,e=pap("#6B6478","cut"))
        if call: # at the ear one sees its back
            C(rect(.158,.308,0,.335,c=.030),acc,.045,th=.012,w=.006); C(rect(.046,.082,-.080,.530,c=.020),ink,.057,th=.012,w=.004); [C(disc(.026,12,x=-.080,z=.530+.036*q),w,.069,th=.006,w=.004) for q in(-1,1)]; C(disc(.050,10,x=0,z=.300),hi,.057,th=.010,w=.005); return
        C(rect(.160,.290,0,.340,c=.012),lit,.045,th=.004,w=.002)
        if kind=="phone":
            C(rect(.160,.040,0,.590),acc,.049,th=.006,w=.003); C(rect(.125,.085*grow(0),0,.440),hi,.049,th=.016,w=.006); C(disc(.042*grow(0),8,x=0,z=.440),acc,.066,th=.008,w=.004); [C(rect((.125-.03*(i%2))*grow(i+1),.014,-.03*(i%2)*1.0,.300-.060*i),row,.049,th=.004,w=.001) for i in range(3)]; C(rect(.075*grow(3),.028,0,.105,c=.012),acc,.049,th=.014,w=.005)
        if kind=="ring":
            C(disc(.105,18,x=0,z=.430),green,.049,th=.022); L(curve([(-.05,.47),(-.035,.42),(.0,.385),(.05,.375)],3,False),.030,w,.074); [C(disc(.036,12,x=q*.075,z=.150),m,.049,th=.016,w=.006) for q,m in((-1,red),(1,green))]
            for i in range(3):
                f=(t*1.15+i/3)%1; h=math.sin(math.pi*f); r=.235+.17*f
                if h>.08: [L([(q*r*math.sin(a),.40+r*1.15*math.cos(a)) for a in[math.radians(90+34*(j/6*2-1)) for j in range(7)]],.032*h,hi if i%2 else acc,.03) for q in(-1,1)]
        if kind=="chat":
            C(rect(.160,.040,0,.590),green,.049,th=.006,w=.003)
            for i,(q,z,u) in enumerate(((-1,.500,.095),(1,.405,.085),(-1,.310,.100))): k=grow(i); C(rect(u*k,.034,q*(.145-u*k),z,c=.012),row if q<0 else pap("#BFE9C9"),.049,th=.010,w=.004)
            k=grow(3); O=[(-.02,.04),(.05,.10),(.30,.10),(.34,.14),(.34,.31),(.30,.35),(.02,.35),(-.02,.31),(-.02,.14)]; C([(.02+(x-.02)*k,.06+(z-.04)*k) for x,z in O],green,.085,th=.022); [C(disc(.020*k,8,x=.02+(.07+.07*j)*k,z=.06+.185*k),w,.108,th=.008,w=.004) for j in range(3)]
        if kind=="lockphone": C(rect(.160,.040,0,.590),red,.049,th=.006,w=.003); [C(rect(.120,.012,0,.20-.05*i),row,.049,th=.004,w=.001) for i in range(2)]; padlock(b,M@Matrix.Translation((0,-.07,0)),1.02*grow(0),z=.26+.10*(1-grow(0)))
    elif kind=="laptop":
        d=pap("#3A3550"); b.box((.37,.215,.016),pap("#D8D6DF"),M@spot(0,-.03,.03,rx=20)); [b.box((.30,.012,.004),pap("#8F8AA0","cut"),M@spot(0,-.05-.045*i+.02,.055-.016*i,rx=20),w=.001) for i in range(3)]; Q=M@spot(0,.13,.10,rx=-9); b.card(rect(.37,.245,0,.245,c=.02),d,Q,th=.026); b.card(rect(.335,.205,0,.252),lit,Q,th=.004,push=.026,w=.002); b.card(rect(.335,.030,0,.427),acc,Q,th=.006,push=.030,w=.003)
        [b.card(rect(.040,(.045+.035*i)*grow(i),-.05+.105*i,.075+(.045+.035*i)*grow(i)),(hi,hi,acc)[i],Q,th=.014,push=.030,w=.006) for i in range(3)]; [b.card(rect(.075-.015*(i%2),.010,-.215,.34-.055*i),row,Q,th=.004,push=.030,w=.001) for i in range(4)]
    elif kind in("paper","form","report"):
        c=.075; C([(-.225,0),(.225,0),(.225,.60-c),(.225-c,.60),(-.225,.60)],w,0,th=.014); C([(.225-c,.60),(.225,.60-c),(.225-c,.60-c)],pap("#DDD6C6"),.016,th=.010)
        if kind=="paper": C(rect(.120,.030,-.055,.525),acc,.014,th=.010,w=.004); [C(rect((.165-.045*(i%3==2))*grow(i,.12,.06),.011,-.045*(i%3==2)*1.0,.435-.055*i),row,.014,th=.003,w=.001) for i in range(6)]; L(curve([(.02,.075),(.05,.115),(.075,.065),(.105,.105),(.13,.075),(.17,.090)],3,False),.012,dk,.020)
        if kind=="form":
            C(rect(.250,.325,0,.300,c=.02),kr,-.030,th=.022); C(rect(.085,.030,0,.600,c=.012),g,.016,th=.030)
            for i in range(3): z=.455-.125*i; C(rect(.036,.036,-.150,z),w,.014,th=.010,e=dk); C(rect(.095,.012,.035,z),row,.014,th=.004,w=.001); k=grow(i,.3,.16); tick(b,-.145,z,.095*k,.022,acc,M,.030) if k>.05 else None
            C(rect(.080,.026,.115,.060,c=.01),acc,.014,th=.012,w=.005)
        if kind=="report":
            C(rect(.225,.045,0,.500),green,.014,th=.008,w=.004); n=20; k=min(1,grow(0)); [C([(-.095,.330)]+[(-.095+.095*math.sin(a),.330+.095*math.cos(a)) for a in[a0+(a1-a0)*j/8 for j in range(9)]],m,.014,th=u,w=.005) for a0,a1,m,u in((0,4.0*k,acc,.014),(4.0*k,2*math.pi*max(.67,k),hi,.026)) if a1-a0>.05]; [C(rect((.052+.012*i)*grow(i),.013,.115,.385-.055*i),row,.014,th=.004,w=.001) for i in range(3)]; [C(rect(.024,(.024+.018*i)*grow(i+1),-.150+.075*i,.075+(.024+.018*i)*grow(i+1)),(green,acc)[i==4],.014,th=.010,w=.004) for i in range(5)]
    elif kind=="mail":
        k=min(1.05,grow(0,.05)); C(rect(.260,.170,0,.170+.13*k),w,-.012,th=.012); C(rect(.180,.020,-.03,.44+.02*k),acc,.0,th=.006,w=.003); C([(-.31,0),(.31,0),(.31,.36),(0,.17),(-.31,.36)],hi,.012,th=.018); C([(-.31,0),(0,.215),(.31,0)],pap(tint(p1,.22)),.031,th=.014); C([(-.31,.36),(.31,.36),(0,.62)],pap(shade(p1,.14)),-.026,th=.010); C(disc(.062,12,x=.285,z=.385),red,.05,th=.020); L([(.285,.42),(.285,.375)],.018,w,.073); L([(.285,.362),(.285,.350)],.018,w,.073)
    elif kind=="book":
        C(rect(.225,.300,0,.300),acc,0,th=.016); C(rect(.205,.285,.012,.300),w,.016,th=.050,e=pap("#E6DDC9","cut")); C(rect(.225,.300,0,.300),acc,.066,th=.018); C(rect(.030,.300,-.195,.300),pap(shade(p0,.22)),.084,th=.006,w=.003); C(rect(.130,.075,.030,.420,c=.015),w,.084,th=.008); [C(rect(.090-.03*i,.010,.030,.440-.040*i),dk,.092,th=.003,w=.001) for i in range(2)]; C(disc(.055,6,x=.030,z=.200),hi,.084,th=.014); C([(.13,.60),(.17,.60),(.17,-.075),(.15,-.050),(.13,-.075)],hi,.058,th=.006,w=.003)
    elif kind=="key":
        z=.52; C(disc(.150,14,x=0,z=z),g,0,th=.040,holes=[disc(.072,12,x=0,z=z)],w=.014); C([(-.034,z-.135),(-.034,-.04),(0,-.075),(.034,-.04),(.034,0),(.125,0),(.125,.045),(.085,.045),(.085,.085),(.034,.085),(.034,.125),(.105,.125),(.105,.175),(.034,.175),(.034,z-.135)],g,.0,th=.040,w=.012); L([(0,z-.16),(0,.0)],.010,pap("#F3D28A","foil"),.043); q=.09*math.sin(t*2.1); C([(.06+q*.3,z-.10),(.10+q*.3,z-.09),(.21+q,z-.30),(.13+q,z-.33)],acc,.046,th=.010)
    elif kind=="lock": padlock(b,M,1.42)
    elif kind=="money":
        for i,a in enumerate((-20,0,20)): Q=M@Matrix.Rotation(math.radians(a),4,'Y')@Matrix.Translation((0,-.022*i,.02)); m=pap(("#1E8E57","#2FAE6E","#23A063")[i]); b.card(rect(.150,.285,0,.300),m,Q,th=.012); b.card(rect(.120,.250,0,.300),pap("#BFE6C8"),Q,th=.003,push=.012,holes=[rect(.108,.238,0,.300)],w=.001); b.card(disc(.078,14,x=0,z=.300),pap("#E9F6E6"),Q,th=.008,push=.012,w=.004); rupee(b,0,.300,.095,.018,pap("#176C43"),Q,.023) if i==2 else None
        C(disc(.105,14,x=.17,z=.10),g,.075,th=.026,w=.016); rupee(b,.17,.10,.110,.022,pap("#8A5A12"),M,.104)
    elif kind in("house","shop","kitchen"):
        b.box((.31 if kind!="kitchen" else .36,.17,.014),dk,M@spot(0,-.02,.014)); wl=pap("#FBF1DE")
        if kind=="house":
            b.solid([(-.22,-.13,.028),(.22,-.13,.028),(.22,.13,.028),(-.22,.13,.028),(-.22,-.13,.29),(.22,-.13,.29),(.22,.13,.29),(-.22,.13,.29),(0,-.13,.47),(0,.13,.47)],[(0,1,5,8,4),(1,2,6,5),(2,3,7,9,6),(3,0,4,7),(3,2,1,0),(4,8,9,7),(8,5,6,9)],wl,M)
            for q in(-1,1): N=M@Matrix.Translation((0,0,.500))@Matrix.Rotation(math.radians(q*40),4,'Y'); b.box((.175,.185,.014),pap(tint(p0,.10) if q<0 else p0),N@Matrix.Translation((q*.165,0,0)))
            b.box((.035,.035,.075),pap(shade(p0,.25)),M@spot(.125,.02,.50)); C(rect(.055,.095,-.09,.125),dk,.135,th=.012); C(disc(.009,6,x=-.055,z=.125),g,.148,th=.006,w=.002); C(rect(.058,.052,.10,.165),lit,.135,th=.008,e=w); L([(.10,.115),(.10,.215)],.010,w,.147); L([(.045,.165),(.155,.165)],.010,w,.147); C(disc(.036,8,x=0,z=.345),hi,.135,th=.010)
        if kind=="shop":
            b.box((.27,.13,.215),wl,M@spot(0,0,.243)); [b.solid([(x-.055,-.13,.46),(x+.055,-.13,.46),(x+.055,-.27,.335),(x-.055,-.27,.335),(x-.055,-.13,.445),(x+.055,-.13,.445),(x+.055,-.27,.32),(x-.055,-.27,.32)],[(0,1,2,3),(7,6,5,4),(0,3,7,4),(1,5,6,2),(3,2,6,7),(0,4,5,1)],m,M,w=.005) or C([(x-.055,.33),(x+.055,.33),(x+.055,.285),(x+.03,.262),(x-.03,.262),(x-.055,.285)],m,.268,th=.010) for x,m in((-.22,acc),(-.11,w),(0,acc),(.11,w),(.22,acc))]
            C(rect(.060,.110,-.15,.14),dk,.132,th=.010); C(rect(.125,.075,.09,.150),lit,.132,th=.008,e=w); [C(rect(.022,.034,.02+.07*i,.115),(acc,hi,green)[i],.142,th=.010,w=.004) for i in range(3)]; b.box((.20,.02,.055),hi,M@spot(0,-.10,.525)); C(disc(.030,5,x=0,z=.525,a0=math.pi/2),acc,.125,th=.010)
        if kind=="kitchen":
            b.box((.34,.012,.265),pap(tint(p1,.45)),M@spot(0,.12,.29)); b.box((.32,.115,.095),acc,M@spot(0,.0,.12)); b.box((.335,.130,.012),kr,M@spot(0,-.005,.226)); [C(rect(.090,.070,-.21+.21*i,.115),pap(tint(p0,.16)),.118,th=.010) for i in range(3)]; [C(rect(.030,.007,-.21+.21*i,.165),g,.130,th=.010,w=.003) for i in range(3)]
            b.box((.105,.075,.070),acc,M@spot(-.21,.04,.475)); b.box((.090,.075,.070),acc,M@spot(.23,.04,.475)); b.solid([(-.06,-.05,.40),(.09,-.05,.40),(.09,.10,.40),(-.06,.10,.40),(-.02,.03,.545),(.05,.03,.545),(.05,.10,.545),(-.02,.10,.545)],[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7),(3,2,1,0)],pap("#D8D6DF"),M); b.lathe([(.045,.238),(.050,.30)],8,hi,M@spot(.015,-.03,0)); L([(.20,.238),(.20,.32),(.25,.33),(.25,.30)],.014,g,.02); [L(curve([(x,.33),(x+.012,.355),(x-.008,.375),(x+.006,.395)],3,False),.010,w,.03) for x in(0,.032)]
    elif kind=="bottle": b.lathe([(.110,0),(.122,.025),(.122,.335),(.052,.455),(.052,.505)],8,pap("#4DB7E3"),M,a0=math.pi/8); b.lathe([(.127,.115),(.127,.275)],8,w,M,a0=math.pi/8); b.lathe([(.068,.495),(.062,.585)],8,acc,M,a0=math.pi/8); C(disc(.040,8,x=0,z=.195),acc,.125,th=.010); C([(-.035,.36),(-.02,.36),(-.02,.33),(-.035,.31)],w,.105,th=.004,w=.001)
    elif kind=="gift":
        b.box((.225,.165,.160),w,M@spot(0,0,.160)); b.box((.240,.180,.045),pap(tint(p0,.0)),M@spot(0,0,.345)); b.box((.042,.170,.162),hi,M@spot(0,-.003,.160)); b.box((.044,.186,.047),hi,M@spot(0,-.003,.345))
        for q in(-1,1): C([(0,.385),(q*.075,.500),(q*.185,.525),(q*.205,.440),(q*.125,.392)],hi,.02,th=.040); C([(q*.035,.400),(q*.090,.462),(q*.155,.478),(q*.160,.440),(q*.110,.410)],pap(shade(p1,.22)),.062,th=.004,w=.002); C([(0,.39),(q*.030,.39),(q*.115,.315),(q*.070,.300)],pap(tint(p1,.15)),.176,th=.010)
        b.box((.032,.040,.030),pap(shade(p1,.10)),M@spot(0,-.05,.410)); [C(disc(.018,6,x=x,z=z),pap(tint(p0,.35)),.166,th=.004,w=.002) for x,z in((-.14,.09),(-.10,.22),(.12,.12),(.16,.24),(.09,.04),(-.17,.17))]
    elif kind=="mega":
        N=M@spot(.03,0,.30,ry=62); b.lathe([(.060,-.24),(.072,-.10),(.215,.20)],8,acc,N,a0=math.pi/8); b.lathe([(.225,.185),(.240,.215)],8,w,N,a0=math.pi/8); b.lathe([(.195,.214),(.055,.02)],8,pap(shade(p0,.45)),N,a0=math.pi/8); b.lathe([(.078,-.12),(.078,-.08)],8,hi,N,a0=math.pi/8); b.lathe([(.068,-.30),(.068,-.235)],8,dk,N,a0=math.pi/8); C([(-.06,.0),(.02,.0),(.035,.21),(-.035,.24)],dk,-.01,th=.05)
        for i in range(3): f=(t*1.1+i/3)%1; h=math.sin(math.pi*f); r=.30+.20*f; b.line([(r*math.sin(a),r*math.cos(a)) for a in[math.radians(-30+10*j) for j in range(7)]],.030*h,hi if i%2 else pap(tint(p0,.2)),N@Matrix.Translation((0,0,.02)),.05) if h>.08 else None
    elif kind=="cup":
        b.lathe([(.120,0),(.150,.265)],8,acc,M,a0=math.pi/8); b.lathe([(.137,.070),(.147,.170)],8,w,M,a0=math.pi/8); b.lathe([(.158,.262),(.158,.285)],8,pap(shade(p0,.16)),M,a0=math.pi/8); b.lathe([(.135,.2851),(.135,.2885)],8,pap("#8A4B24"),M,w=0,a0=math.pi/8); C([(.135,.225),(.235,.225),(.265,.190),(.245,.090),(.205,.060),(.130,.060),(.130,.095),(.195,.098),(.218,.120),(.226,.175),(.210,.190),(.135,.190)],acc,-.02,th=.030); C([(0,.090),(.035,.125),(.020,.152),(0,.140),(-.020,.152),(-.035,.125)],acc,.142,th=.008,w=.004)
        for i,x in enumerate((-.055,.020,.085)): h=.10+.03*(i%2); L(curve([(x+.018*math.sin(t*1.8+i+k*1.6),.30+h*k/2+.035*((t*.5+i*.3)%1)) for k in range(5)],3,False),.022,w,.0)
    elif kind=="clock":
        z=.27; [C([(q*.08,z-.19),(q*.13,z-.16),(q*.17,z-.27),(q*.13,z-.28)],dk,-.01,th=.03) for q in(-1,1)]; C(disc(.250,20,x=0,z=z),acc,0,th=.045,w=.014); C(disc(.200,20,x=0,z=z),w,.045,th=.008,w=.004); [L([(math.sin(a)*.155,z+math.cos(a)*.155),(math.sin(a)*(.182),z+math.cos(a)*.182)],.018 if i%3==0 else .009,dk,.055) for i,a in enumerate([math.pi*j/6 for j in range(12)])]; a=t*.9; C([(-.012,z),(.012,z),(.006,z+.095),(-.006,z+.095)],dk,.062,th=.006,w=.002); Q=M@Matrix.Translation((0,0,z))@Matrix.Rotation(a,4,'Y'); b.card([(-.010,-.03),(.010,-.03),(.005,.145),(-.005,.145)],red,Q,th=.006,push=.070,w=.002); C(disc(.020,8,x=0,z=z),dk,.070,th=.014,w=.004); [C([(q*.10,z+.235),(q*.17,z+.180),(q*.205,z+.225),(q*.175,z+.275),(q*.125,z+.275)],hi,.0,th=.040) for q in(-1,1)]
    elif kind=="star":
        z=.30; a,b_=b.slot(pap("#E2AC42","foil")),b.slot(pap("#C98E2A","foil")); e=b.slot(pap("#FBE3A6","foil")); pts=[((.30 if i%2==0 else .135)*math.sin(math.pi*i/5),(.30 if i%2==0 else .135)*math.cos(math.pi*i/5)) for i in range(10)]; vs=[(x,-.02,z+y) for x,y in pts]+[(x*.95,-.03,z+y*.95) for x,y in pts]+[(0,-.12,z)]; b.raw(vs,[(20,10+i,10+(i+1)%10) for i in range(10)]+[(10+i,i,(i+1)%10,10+(i+1)%10) for i in range(10)],[a if i%2 else b_ for i in range(10)]+[e]*10,M); C([(x,z+y) for x,y in pts],pap("#C98E2A","foil"),0,th=.018); C([(-.02,-.02),(.02,-.02),(.014,.12),(-.014,.12)],kr,-.01,th=.02)
    elif kind=="chart":
        C(rect(.300,.255,0,.290,c=.02),w,0,th=.018); C(rect(.300,.032,0,.513),dk,.018,th=.008,w=.004); [C(rect(.044,(.055+.042*i)*grow(i),-.205+.120*i,.085+(.055+.042*i)*grow(i)),acc if i==3 else (hi,pap(tint(p2,.45)),hi)[i],.018,th=.022) for i in range(4)]; L([(-.265,.080),(.265,.080)],.012,dk,.020); k=min(1,grow(3)); A=[(-.22,.235),(-.09,.300),(.02,.285),(.02+.19*k,.285+.140*k)]; L(A,.020,green,.050); C([(A[-1][0]+u,A[-1][1]+v) for u,v in((-.045,.012),(.012,-.045),(.042,.042))],green,.045,th=.012,w=.004)
# ---------- goods, tools and trees for the sets ----------
def five(i): p0,p1,p2=S["pal"][:3]; return pap([p0,WHITE,p1,tint(p2,.28),mix(p0,p1,.5)][i%5])
def ware(b,kind,M,i=0):
    """One piece of the trade, standing on 0, about .45 high."""
    p0,p1,p2=S["pal"][:3]; m=five(i); m2=five(i+2); w=pap(WHITE); ink=pap(p2); kr=pap("#CF9F66","board"); g=pap("#EDB23A","foil"); C=lambda P,mm,push=0,**k:b.card(P,mm,M,push=push,**k); a8=math.pi/8
    if kind=="bottles": h=(.0,.06,-.03)[i%3]; b.lathe([(.088,0),(.100,.02),(.100,.27+h),(.044,.36+h),(.044,.41+h)],8,m if i%5!=1 else five(i+3),M,a0=a8); b.lathe([(.104,.075),(.104,.205)],8,w if i%5!=1 else pap(p1),M,a0=a8,w=.005); b.lathe([(.056,.40+h),(.056,.47+h)],8,ink if i%2 else pap(p0),M,a0=a8,w=.005); C(disc(.028,8,x=0,z=.14),pap(p0) if i%2 else ink,.100,th=.006,w=.003)
    elif kind=="soap":
        b.box((.165,.105,.072),m,M@spot(0,0,.072)); b.box((.056,.108,.075),w,M@spot(0,0,.073)); C(disc(.036,8,x=0,z=.072),pap(p0),.110,th=.006,w=.003); N=M@spot(.02,0,.147,rz=9)
        if i%3!=2: b.box((.150,.095,.066),m2,N@spot(0,0,.066)); b.box((.050,.098,.069),w,N@spot(0,0,.067)); [C(disc(r,12,x=x,z=z),pap("#EAF7FF"),.02,th=.012,w=.006) for x,z,r in((-.10,.335,.045),(-.02,.375,.062),(.075,.340,.040))]
    elif kind=="laptops": Q=M@spot(0,.05,.02,rx=-10); b.box((.215,.120,.010),pap("#D8D6DF"),M@spot(0,-.03,.010)); b.card(rect(.215,.145,0,.150,c=.012),pap("#3A3550"),Q,th=.016); b.card(rect(.192,.118,0,.156),pap(tint([p0,p1,p2][i%3],.12),"lit"),Q,th=.003,push=.016,w=.002); b.card(rect(.07,.05,-.07,.165),w,Q,th=.006,push=.019,w=.003); [b.card(rect(.05,.008,.08,.19-.035*j),w,Q,th=.003,push=.019,w=.001) for j in range(3)]
    elif kind=="perfume": c_=pap((("#F2A65A","#EE8DA8","#B9A5F0")[i%3])); b.solid([(-.075,-.05,0),(.075,-.05,0),(.075,.05,0),(-.075,.05,0),(-.115,-.07,.13),(.115,-.07,.13),(.115,.07,.13),(-.115,.07,.13),(-.045,-.035,.27),(.045,-.035,.27),(.045,.035,.27),(-.045,.035,.27)],[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,9,8),(5,6,10,9),(6,7,11,10),(7,4,8,11),(8,9,10,11),(3,2,1,0)],c_,M); b.box((.030,.026,.018),g,M@spot(0,0,.285)); b.box((.052,.045,.045),g if i%2 else ink,M@spot(0,0,.345)); C(rect(.046,.030,0,.12),w,.072,th=.005,w=.003)
    elif kind=="food":
        if i%2: b.solid([(-.12,-.075,0),(.12,-.075,0),(.12,.075,0),(-.12,.075,0),(-.13,-.075,.27),(.13,-.075,.27),(.13,.075,.27),(-.13,.075,.27),(-.13,-.012,.37),(.13,-.012,.37),(.13,.012,.37),(-.13,.012,.37)],[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,9,8),(5,6,10,9),(6,7,11,10),(7,4,8,11),(8,9,10,11),(3,2,1,0)],kr if i%4==1 else m,M); C([(-.13+.026*j,.36+(.03 if j%2 else 0)) for j in range(11)]+[(.13,.34),(-.13,.34)],kr if i%4==1 else m,.0,th=.02); C(disc(.070,12,x=0,z=.145),pap(p0),.076,th=.008); q=M@spot(0,-.085,.150); b.leaf(.075,.045,pap("#46A85B"),q@spot(.012,0,.04,ry=35))
        else: b.lathe([(.020,0),(.135,.30)],8,m,M,a0=a8); b.lathe([(.120,.301),(.030,.36)],8,pap("#F6C453"),M,a0=a8); [b.card(disc(.034,6,x=x,z=z,a0=x*9),pap(("#F8DD8A","#F2B544")[j%2]),M,th=.03,push=.02+.02*(j%3)) for j,(x,z) in enumerate(((-.09,.32),(-.03,.36),(.04,.345),(.09,.315),(.0,.31),(-.055,.395),(.03,.405)))]
    elif kind=="books":
        for j in range(4): h=.20+.022*((i+j*2)%3); N=M@spot(-.135+.080*j,0,0,ry=(0 if j<3 else 11)); mm=five(i+j); b.box((.034,.110,h),mm,N@spot(0,0,h)); b.card(rect(.022,.030,0,h*1.35),w if (i+j)%5!=1 else ink,N,th=.004,push=.110,w=.002); b.card(rect(.022,.007,0,h*.45),pap(shade(mm["col"],.35),"cut"),N,th=.003,push=.110,w=.001)
    elif kind=="plants": b.solid([(-.075,-.075,0),(.075,-.075,0),(.075,.075,0),(-.075,.075,0),(-.11,-.10,.17),(.11,-.10,.17),(.11,.10,.17),(-.11,.10,.17)],[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7),(3,2,1,0)],m,M); b.box((.120,.108,.022),m2,M@spot(0,0,.170)); [b.leaf(l,.115,pap(c_),M@spot(x,-.02-.03*(j%2),.18,ry=t)) for j,(x,t,l,c_) in enumerate(((-.05,-52,.23,"#2F8F4E"),(.05,50,.23,"#3A9C54"),(-.03,-24,.30,"#46A85B"),(.03,22,.30,"#2F8F4E"),(0,-2,.34,"#55B567")))]
    elif kind=="screens": b.box((.075,.055,.010),ink,M@spot(0,0,.010)); b.box((.018,.012,.05),ink,M@spot(0,.01,.06)); b.card(rect(.205,.135,0,.235,c=.015),pap("#2B2540"),M,th=.022,push=-.005); b.card(rect(.185,.115,0,.235),pap(tint([p0,p1,p2][i%3],.15),"lit"),M,th=.003,push=.017,w=.002); C([(-.15,.14),(-.06,.26),(.0,.19),(.07,.29),(.16,.14)],pap(tint(p1,.4)),.020,th=.005,w=.003); C(disc(.024,8,x=-.11,z=.30),w,.020,th=.005,w=.003)
    elif kind=="tools": b.box((.175,.095,.100),m,M@spot(0,0,.100)); b.box((.180,.100,.018),ink,M@spot(0,0,.205)); C(rect(.030,.026,0,.185),g,.096,th=.012); tool(b,("hammer","spanner","driver")[i%3],M@spot(-.08,.0,.30,ry=-12,s=.85)); tool(b,("driver","brush","spanner")[i%3],M@spot(.07,.02,.30,ry=10,s=.85))
    else:
        N=M@spot(0,0,0,rz=(8,-10,4)[i%3]); h=(.15,.19,.13)[i%3]; k_=pap(("#CF9F66","#C08C50","#DDB27C")[i%3],"board"); b.box((.175,.135,h),k_,N@spot(0,0,h)); b.box((.030,.137,h+.002),pap("#EBD9B2"),N@spot(0,0,h)); b.card([(.085,.035),(.115,.035),(.115,.075),(.135,.075),(.100,.115),(.065,.075),(.085,.075)],pap("#7A5430","cut"),N,th=.002,push=.136,w=.001); b.card(rect(.045,.032,-.105,.065),w,N,th=.003,push=.136,w=.002)
        if i%2: b.box((.120,.10,.085),pap(p0 if i%4==1 else p1),N@spot(.01,0,2*h+.085,rz=14)); b.box((.024,.102,.087),w,N@spot(.01,0,2*h+.085,rz=14))
def tool(b,kind,M):
    p0,p1,p2=S["pal"][:3]; st_=pap("#C9CEDA","foil"); kr=pap("#C08C50","board"); C=lambda P,m,push=0,**k:b.card(P,m,M,push=push,**k)
    if kind=="hammer": C(rect(.024,.20),kr,.01,th=.03); C([(-.125,.155),(.045,.150),(.120,.175),(.165,.225),(.105,.222),(.045,.240),(-.125,.245)],st_,.0,th=.055)
    if kind=="spanner": C([(-.026,-.17),(0,-.19),(.026,-.17),(.024,.10),(.085,.15),(.090,.235),(.036,.285),(.034,.205),(-.034,.205),(-.036,.285),(-.090,.235),(-.085,.15),(-.024,.10)],st_,.0,th=.03)
    if kind=="driver": C([(-.030,-.21),(.030,-.21),(.042,-.17),(.036,-.03),(.014,.005),(-.014,.005),(-.036,-.03),(-.042,-.17)],pap(p0),.0,th=.045); C(rect(.010,.11,0,.11),st_,.012,th=.02); C([(-.018,.22),(.018,.22),(.012,.245),(-.012,.245)],st_,.012,th=.02)
    if kind=="saw": n=11; C([(-.30,.035),(-.30,-.030)]+[(-.29+.043*j,-.036-.004*j-(.018 if j%2 else 0)) for j in range(n)]+[(.17,-.08),(.17,.065)],st_,.0,th=.016); C([(.13,-.10),(.27,-.12),(.33,-.02),(.30,.09),(.14,.085)],pap(p0),.0,th=.04,holes=[[(.19,-.055),(.255,-.060),(.275,-.01),(.255,.040),(.19,.035)]])
    if kind=="square": C([(-.20,-.17),(.20,-.17),(-.20,.23)],pap(p1),.0,th=.022,holes=[[(-.135,-.105),(.045,-.105),(-.135,.075)]])
    if kind=="brush": C(rect(.020,.11,0,-.10),kr,.0,th=.03); C([(-.055,.0),(.055,.0),(.060,.065),(-.060,.065)],st_,.0,th=.04); C([(-.058,.065),(.058,.065),(.066,.17)]+[(.066-.022*j,.185-(.022 if j%2 else 0)) for j in range(1,6)]+[(-.066,.17)],pap(p2),.0,th=.034)
    if kind=="scissors":
        for q in(-1,1): N=M@Matrix.Rotation(math.radians(q*13),4,'Y'); b.card([(-.020,-.02),(.022,-.02),(.012,.25),(-.004,.27)],st_,N,th=.014,push=.008*(q+1)); b.card(disc(.062,12,.078,x=-q*.030,z=-.095),pap(p0),N,th=.022,push=.006*(q+1),holes=[disc(.032,10,.046,x=-q*.030,z=-.095)])
        C(disc(.014,6),pap(p1),.03,th=.01)
def cloud(w,h): return curve([(-w,0),(-w*.92,h*.42),(-w*.55,h*.58),(-w*.30,h*.98),(w*.14,h),(w*.40,h*.68),(w*.74,h*.62),(w,h*.20),(w*.94,0)],2)
def palm(b,M,h=2.1):
    tr=pap("#A8713F","board"); n=7; [b.solid([(x0-.052,-.04,z0),(x0+.052,-.04,z0),(x0+.052,.04,z0),(x0-.052,.04,z0),(x1-.066,-.05,z1),(x1+.066,-.05,z1),(x1+.066,.05,z1),(x1-.066,.05,z1)],[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7),(3,2,1,0)],tr,M) for x0,z0,x1,z1 in[(.10*(i/n)**2,h*i/n,.10*((i+.9)/n)**2,h*(i+.98)/n) for i in range(n)]]
    for i,(t,l) in enumerate(((-112,.62),(108,.62),(-78,.80),(76,.80),(-40,.72),(42,.72),(4,.60))): b.leaf(l,.20,pap(("#2F8F4E","#3A9C54","#55B567")[i%3]),M@spot(.10,-.03-.02*(i%3),h,ry=t),side=6)
    [b.card(disc(.062,8,x=.10+x,z=h-.04+z),pap("#7A5430"),M,th=.05,push=.06) for x,z in((-.07,-.03),(.07,-.02),(0,-.07))]
def roundtree(b,M,h=1.25,r=.52,c1="#3A9C54"):
    b.card([(-.06,0),(.06,0),(.035,h*.7),(.10,h),(-.10,h),(-.035,h*.7)],pap("#8A5C34","board"),M,th=.05)
    for i,(x,z,k,c_) in enumerate(((-.24,.30,.72,shade(c1,.14)),(.26,.34,.70,shade(c1,.05)),(0,.52,1.0,c1),(-.08,.60,.62,tint(c1,.16)))): b.card(disc(r*k,11,x=x*r/.52,z=h+z*r/.52,a0=i),pap(c_),M,th=.022,push=.04*i)
def rickshaw(b,M):
    y=pap("#F7C531"); g=pap("#2F8F4E"); k=pap("#241C2C"); C=lambda P,m,push=0,**q:b.card(P,m,M,push=push,**q)
    C([(-.60,.50),(-.56,.98),(-.36,1.14),(.26,1.14),(.46,.98),(.56,.56),(.60,.50)],y,.0,th=.05,holes=[[(-.30,.52),(.10,.52),(.10,.98),(-.24,.98)],[(.18,.60),(.46,.60),(.38,.94),(.18,.97)]]); C(rect(.42,.24,-.05,.76),pap("#3A2E46"),-.03,th=.01); C([(-.64,.20),(-.62,.52),(.12,.52),(.16,.36),(.30,.36),(.34,.56),(.60,.52),(.70,.34),(.70,.20)],g,.05,th=.04); C(rect(.40,.022,-.06,1.16),k,.0,th=.06)
    for x in(-.38,.50): C(disc(.150,14,x=x,z=.15),k,.08,th=.05); C(disc(.070,10,x=x,z=.15),pap("#D8D6DF"),.13,th=.012)
    C(disc(.048,8,x=.66,z=.42),pap("#FFF3C4","lit"),.09,th=.02); C(rect(.12,.05,-.42,.40),y,.09,th=.008)
# ---------- the pop-up book ----------
def clip(P,q):
    o=[]
    for i in range(len(P)):
        a,b=P[i-1],P[i]; ia,ib=q*a[0]>=-1e-9,q*b[0]>=-1e-9
        if ia!=ib: t=a[0]/(a[0]-b[0]); o.append((0.0,a[1]+(b[1]-a[1])*t))
        if ib: o.append(b)
    return o
class Layer:
    """A standing sheet of the pop-up: two halves in a wide V on the middle crease, glued down with tabs. It leans back a little when the page opens and settles."""
    def __init__(s,st,y,a=8,lean=12,wait=0,tabs=None): s.b=Bag(); s.st=st; s.y=y; s.a=math.radians(a); s.lean=lean; s.wait=wait; s.tabs=tabs
    def M(s,q=1): return Matrix.Translation((0,s.y,0))@Matrix.Rotation(-q*s.a,4,'Z')
    def card(s,P,m,push=0,holes=(),**k):
        for q in(-1,1):
            C=clip(P,q)
            if len(C)>2 and abs(area2(C))>1e-5: s.b.card(C,m,s.M(q),push=push,holes=[h for h in holes if sum(x for x,z in h)*q>0],top="mid",**k)
    def put(o,x,z,push=0,**k): return o.M(1 if x>=0 else -1)@spot(x,-push,z,**k)
    def flat(o,x,z,push=0,**k): v=o.put(x,z,push).translation; return Matrix.Translation(v)@spot(**k)
    def end(s):
        if s.tabs:
            m,X=s.tabs
            for x in X: s.b.raw([(x-.13,-.15,.006),(x+.13,-.15,.006),(x+.18,0,.012),(x-.18,0,.012)],[(0,1,2,3)],[s.b.slot(m)],Matrix.Translation((0,s.y-abs(x)*math.tan(s.a),0)))
        e=empty("layer",s.st.root,(0,s.y,0)); s.b.done("layer",e,(0,s.y,0)); s.st.layers.append((e,s.lean,s.wait)); return e
def corrugated(b,x0,x1,z,h,y,m):
    """The open side of thick board: a wave between two sheets."""
    n=int((x1-x0)/.055); l=pap(tint(m["col"],.42),"cut"); b.raw([(x0,y,z-h),(x1,y,z-h),(x1,y,z+h),(x0,y,z+h)],[(0,1,2,3)],[b.slot(pap(shade(m["col"],.42),"cut"))]); b.line([(x0+(x1-x0)*i/n,z+(h*.62 if i%2 else -h*.62)) for i in range(n+1)],.011,l,spot(0,y,0),.004); [b.line([(x0,z+q*h*.86),(x1,z+q*h*.86)],.014,l,spot(0,y,0),.005) for q in(-1,1)]
def book(st,page,ground=None):
    """The open book everything stands on: two pages, the crease between them, the pile of pages below and the cover."""
    b=Bag(); X=4.4; F=-1.12; B=4.9; xs=[0,.035,.08,.15,.26,.42,.7,X]; hz=lambda x:-.075*math.exp(-x/.11); m=b.slot(pap(page)); 
    for q in(-1,1):
        vs=[(q*x,y,hz(x)) for x in xs for y in(F,B)]; b.raw(vs,[(2*i,2*i+2,2*i+3,2*i+1) if q>0 else(2*i+1,2*i+3,2*i+2,2*i) for i in range(len(xs)-1)],[m]*(len(xs)-1))
        for j in range(7): z=-.004-.026*j; c_=b.slot(pap(("#F4EBD8","#D9CDB4")[j%2],"cut")); vs=[(q*x,F-.004*j,hz(x)*(1-j/8)+z-k) for x in xs for k in(0,.026)]; b.raw(vs,[(2*i+1,2*i+3,2*i+2,2*i) if q>0 else(2*i,2*i+2,2*i+3,2*i+1) for i in range(len(xs)-1)],[c_]*(len(xs)-1))
    cv=pap(S["pal"][2]); b.box((X+.2,3.2,.035),cv,spot(0,F+3.2-.20,-.225)); b.done("book",st.root)
def swinging(st,b,at,amp=2,speed=1.3,ph=0,axis=1): o=b.done("hang",st.root); o.location=at; st.sway.append((o,amp,speed,ph,axis)); return o
def place(shot):
    BUILT[0]=True; st=Paper("set"); st.layers=[]; st.sway=[]; k=shot["place"]; G=shot["goods"]; p0,p1,p2=shot["pal"][:3]; wl=shot["wall"] or "#9ED8CF"; W1,W2=[pap(c,"board") for c in shot["wood"]]; w=pap(WHITE); cr=pap("#F6E9CF"); L0,L1,L2=pap(tint(wl,.34)),pap(shade(wl,.07)),pap(shade(wl,.17)); acc,hi,dk=pap(p0),pap(p1),pap(p2); thread=pap(shade(wl,.4),"cut")
    r=Bag(); T=12; r.raw([(-T,6.4,-1),(T,6.4,-1),(T,6.4,11),(-T,6.4,11)],[(0,1,2,3)],[r.slot(pap(wl))]); r.raw([(-T,-9,-.27),(T,-9,-.27),(T,6.4,-.27),(-T,6.4,-.27)],[(0,1,2,3)],[r.slot(pap(shade(wl,.22)))]); r.done("room",st.root)
    page={"street":"#EADFC8","workshop":"#DDE3D2"}.get(k,"#F3E8D2"); book(st,page)
    def hang(b,x,y,z,top=5.6,**q): b.line([(0,0),(0,top-z)],.010,thread,None,-.004); return swinging(st,b,(x,y,z),**q)
    def counter(y,front,top,z=.90,trim=None):
        c=Layer(st,y,0,lean=7,wait=.0); b=c.b; b.box((2.15,.30,z/2-.03),front,spot(0,y+.02,z/2-.03)); b.box((2.25,.36,.045),top,spot(0,y-.0,z-.01)); corrugated(b,-2.25,2.25,z-.01,.040,y-.364,top); return c
    if k=="shop":
        l=Layer(st,3.4,5,14); l.card([(-2.6,0),(2.6,0),(2.6,5.2),(-2.6,5.2)],L1); [l.card([(x-.10,.0),(x+.10,.0),(x+.10,5.2),(x-.10,5.2)],L2,.018,th=.004,w=.002) for x in[-2.25+.45*i for i in range(11)]]; l.end()
        l=Layer(st,2.15,9,12,.05,(W2,(-1.2,1.2))); b=l.b
        for q in(-1,1):
            l.card([(q*.50,0),(q*1.86,0),(q*1.86,3.52),(q*.50,3.52)],pap(mix(shot["wood"][0],"#FFF3DC",.58),"board")); [l.card([(q*x-.035,0),(q*x+.035,0),(q*x+.035,3.55),(q*x-.035,3.55)],W1,.018,th=.26) for x in(.50,1.86)]; l.card([(q*.42,3.50),(q*1.94,3.50),(q*1.94,3.60),(q*.42,3.60)],W1,.018,th=.30)
            for j,z in enumerate((1.18,1.95,2.72)): l.card([(q*.50,z-.030),(q*1.86,z-.030),(q*1.86,z+.030),(q*.50,z+.030)],W1,.018,th=.29); [ware(b,G,l.flat(q*x,z+.032,.17,s=1.16),i+3*j+(q>0)*2) for i,x in enumerate((.79,1.19,1.60))]
        l.end()
        l=Layer(st,.95,-7,10,.03); n=7; X=2.03
        for q in(-1,1): l.card([(q*1.46,0),(q*1.62,0),(q*1.62,4.0),(q*1.46,4.0)],cr,th=.05); l.card([(q*1.43,0),(q*1.65,0),(q*1.65,.12),(q*1.43,.12)],acc,.05,th=.02)
        l.card([(-X,4.18),(X,4.18),(X,4.50),(-X,4.50)],dk,th=.04); aw=l.b
        for i in range(2*n+1):
            x0,x1=-X+2*X*i/(2*n+1),-X+2*X*(i+1)/(2*n+1); m=acc if i%2==0 else w; sl=pap(shade(m["col"],.12)); q=1 if (x0+x1)/2>=0 else -1; M=l.M(q)
            aw.solid([(x0,-.03,4.30),(x1,-.03,4.30),(x1,-.42,3.92),(x0,-.42,3.92),(x0,-.03,4.27),(x1,-.03,4.27),(x1,-.42,3.89),(x0,-.42,3.89)],[(0,1,2,3),(7,6,5,4),(0,3,7,4),(1,5,6,2),(3,2,6,7),(0,4,5,1)],m,M,w=.006); xm=(x0+x1)/2; h=(x1-x0)/2; aw.card([(x0,3.93),(x1,3.93),(x1,3.80)]+[(xm+h*math.cos(a),3.80+h*.8*math.sin(a)) for a in[-math.pi*j/7 for j in range(1,7)]]+[(x0,3.80)],m,M,push=.42,th=.014,top=True)
        l.end(); f=Bag(); P=[(-1.62+3.24*i/12,.30*(2*i/12-1)**2) for i in range(13)]; f.line(P,.012,dk)
        for i in range(12): (x0,z0),(x1,z1)=P[i],P[i+1]; f.card([(x0+.02,(z0*.9+z1*.1)),(x1-.02,(z1*.9+z0*.1)),((x0+x1)/2,(z0+z1)/2-.20)],(hi,acc,w,dk)[i%4],th=.010)
        swinging(st,f,(0,1.45,3.56),.8,1.1,0,0)
        c=counter(-.66,W2,W1); [c.b.card([(x-.1535,.80),(x+.1535,.80),(x+.1535,.74)]+[(x+.1535*math.cos(a),.74+.12*math.sin(a)) for a in[-math.pi*j/7 for j in range(1,7)]]+[(x-.1535,.74)],hi if i%2 else cr,spot(0,-.945,0),th=.014) for i,x in enumerate([-2.0+.307*i for i in range(14)])]; c.end()
    if k=="office":
        l=Layer(st,3.4,5,14); l.card([(-2.6,0),(2.6,0),(2.6,5.2),(-2.6,5.2)],L0); l.card([(-2.6,0),(2.6,0),(2.6,1.55),(-2.6,1.55)],L2,.018); l.card([(-2.6,1.55),(2.6,1.55),(2.6,1.64),(-2.6,1.64)],w,.018,th=.05); l.end()
        l=Layer(st,2.5,8,13,.04); b=l.b; X0,X1,Z0,Z1=.50,1.72,1.92,3.86; sky=pap("#CFEBF7"); l.card([(X0,Z0),(X1,Z0),(X1,Z1),(X0,Z1)],sky); l.card(disc(.17,16,x=1.42,z=3.28),pap("#FFE08A","lit"),.018,th=.008)
        for m,push,B in((pap("#A9D3E4"),.022,((.50,.72,.95),(.72,.94,1.35),(.94,1.16,.80),(1.16,1.40,1.15),(1.40,1.72,.75))),(pap(tint(p2,.45)),.050,((.50,.64,.50),(.64,.90,.78),(.90,1.08,.42),(1.08,1.28,.90),(1.28,1.50,.48),(1.50,1.72,.64)))):
            for x0,x1,h in B: l.card([(x0,Z0),(x1,Z0),(x1,Z0+h),(x0,Z0+h)],m,push,th=.012); [l.card(rect(.022,.030,x,z),pap("#FFF0B8","cut"),push+.012,th=.002,w=.001) for x in(x0+.06,x1-.06) for z in[Z0+.14+.16*j for j in range(int((h-.2)/.16))] if push>.04 and x1-x0>.17]
        l.card([(X0-.07,Z0-.07),(X1+.07,Z0-.07),(X1+.07,Z1+.07),(X0-.07,Z1+.07)],w,.075,th=.05,holes=[[(X0+.03,Z0+.03),((X0+X1)/2-.025,Z0+.03),((X0+X1)/2-.025,Z1-.03),(X0+.03,Z1-.03)],[((X0+X1)/2+.025,Z0+.03),(X1-.03,Z0+.03),(X1-.03,Z1-.03),((X0+X1)/2+.025,Z1-.03)]]); l.card([(X0-.13,Z0-.13),(X1+.13,Z0-.13),(X1+.13,Z0-.05),(X0-.13,Z0-.05)],w,.075,th=.16); xm=(X0+X1)/2; c_=l.put(xm,0,.0); b.zig([c_@V((0,-.21,Z1+.02)),c_@V((0,-.21,3.34))],1.24,lambda i:hi,8,.70,lo=.03,hi=.05); ware(b,"plants",l.flat(.70,Z0-.05,.17,s=.80),1)
        l.card([(-1.74,2.62),(-.56,2.62),(-.56,3.72),(-1.74,3.72)],w,.02,th=.02); l.card([(-1.80,2.56),(-.50,2.56),(-.50,3.78),(-1.80,3.78)],dk,.02,th=.045,holes=[[(-1.73,2.63),(-.57,2.63),(-.57,3.71),(-1.73,3.71)]]); [l.card(rect(.082,h/2,-1.52+.255*i,2.76+h/2),(hi,pap(tint(p2,.45)),hi,acc)[i],.040,th=.030) for i,h in enumerate((.24,.38,.52,.74))]; A=[(-1.62,3.10),(-1.35,3.22),(-1.05,3.36),(-.74,3.60)]; Q=l.M(-1); b.line(A,.022,pap("#1FA463"),Q,.075); [b.card(disc(.034,8,x=x,z=z),pap("#1FA463"),Q,push=.07,th=.012) for x,z in A]
        l.card([(-1.82,2.02),(-.50,2.02),(-.50,2.08),(-1.82,2.08)],W1,.0,th=.30); [ware(b,G if i!=1 else "books",l.flat(x,2.085,.17,s=1.08),i) for i,x in enumerate((-1.52,-1.12,-.74))]; l.end()
        l=Layer(st,1.3,6,10,.02,(cr,(-1.2,1.2))); b=l.b; [b.leaf(h,.34,pap(c_),l.put(-1.32+x,.62,.05*(j%3),ry=t),side=6) for j,(x,t,h,c_) in enumerate(((-.10,-40,.95,"#2F8F4E"),(.12,38,.92,"#3A9C54"),(-.05,-16,1.20,"#46A85B"),(.07,15,1.14,"#2F8F4E"),(0,0,1.36,"#55B567")))]; l.card([(-1.52,0),(-1.12,0),(-1.05,.64),(-1.59,.64)],acc,.05,th=.10); l.card([(-1.62,.58),(-1.02,.58),(-1.02,.70),(-1.62,.70)],pap(tint(p0,.25)),.05,th=.13); l.end()
        for i,(x,z,m) in enumerate(((-1.12,4.22,acc),(1.10,4.36,hi))):
            q=Bag(); N=20; q.solid([((.30 if j%2 else .255)*math.sin(2*math.pi*j/N)*u,-(.30 if j%2 else .255)*math.cos(2*math.pi*j/N)*u,v) for u,v in((1,0),(.30,.30)) for j in range(N)],[(j,(j+1)%N,N+(j+1)%N,N+j) for j in range(N)],m); q.lathe([(.075,-.05),(.09,.02)],8,pap("#FFF3C4","lit")); hang(q,x,1.5,z,amp=1.5,speed=.9,ph=i*2)
        c=counter(-.66,pap(tint(p2,.10)),cr); b=c.b; [b.card(rect(.60,.30,x,.41,c=.03),pap(tint(p2,.20)),spot(0,-.945,0),th=.010) for x in(-1.35,0,1.35)]; [b.card(rect(.12,.018,x,.62),hi,spot(0,-.955,0),th=.022) for x in(-1.35,0,1.35)]
        ware(b,"laptops",spot(-1.02,-.72,.94,rz=16,s=1.30),0); b.lathe([(.075,0),(.085,.17)],8,acc,spot(.86,-.72,.94),a0=math.pi/8); pencil(b,spot(.83,-.70,1.15,ry=-9,s=.8)); pencil(b,spot(.89,-.72,1.14,ry=12,s=.8)); [b.box((.20,.14,.013),(w,cr)[i%2],spot(1.24,-.66,.955+.026*i,rz=(4,-5,8,-2)[i])) for i in range(4)]; c.end()
    if k=="home":
        l=Layer(st,4.6,4,14); sky=pap(tint(wl,.42)); l.card(curve([(-3.4,0),(-3.4,2.5),(-2.2,3.0),(-1.2,2.7),(0,3.3),(1.3,2.8),(2.4,3.2),(3.4,2.6),(3.4,0)],3),L2); l.end()
        for i,(x,z,sc) in enumerate(((-1.55,4.05,.46),(1.62,4.18,.40))): q=Bag(); q.card([(a*sc/.5,c*sc/.5) for a,c in cloud(.5,.30)],w,th=.03); hang(q,x,3.9,z,amp=1.6,speed=.9,ph=i*2)
        l=Layer(st,2.7,7,13,.04,(cr,(-1.3,1.3))); b=l.b; wa=pap(mix(p1,"#FFF4DC",.62)); wb=pap(mix(p1,"#F0D9A8",.50)); H=[(-2.0,0),(2.0,0),(2.0,3.16),(0,4.24),(-2.0,3.16)]; l.card(H,wa); [l.card([(x-.07,1.32),(x+.07,1.32),(x+.07,4.24-abs(x+.07*(1 if x>0 else -1))*.54-.05),(x-.07,4.24-abs(x-.07*(1 if x>0 else -1))*.54-.05)],wb,.018,th=.003,w=.001) for x in[-1.75+.35*i for i in range(11)]]; l.card([(-2.0,0),(2.0,0),(2.0,1.25),(-2.0,1.25)],pap(shade(wl,.10)),.018); l.card([(-2.0,1.25),(2.0,1.25),(2.0,1.33),(-2.0,1.33)],w,.018,th=.05)
        for q in(-1,1): R=[(0,4.24),(q*2.28,3.01),(q*2.28,3.20),(0,4.46)]; l.card(R,acc,.0,th=.30); [l.card([(q*(.19*i),4.24-.54*.19*i+.02),(q*(.19*i+.19),4.24-.54*(.19*i+.19)+.02),(q*(.19*i+.16),4.24-.54*(.19*i+.16)-.11),(q*(.19*i+.05),4.24-.54*(.19*i+.05)-.11)],(acc,pap(tint(p0,.22)))[i%2],.30,th=.02) for i in range(12)]
        X0,X1,Z0,Z1=.66,1.56,1.98,3.02; l.card([(X0,Z0),(X1,Z0),(X1,Z1),(X0,Z1)],pap("#CFEBF7","lit"),.018); l.card(curve([(X0,Z0),(X1,Z0),(X1,Z0+.30),(1.3,Z0+.42),(1.0,Z0+.28),(X0,Z0+.38)],2),pap("#7CC58A"),.036,th=.01); l.card([(X0-.06,Z0-.06),(X1+.06,Z0-.06),(X1+.06,Z1+.06),(X0-.06,Z1+.06)],w,.05,th=.045,holes=[[(X0+.02,Z0+.02),(1.09,Z0+.02),(1.09,Z1-.02),(X0+.02,Z1-.02)],[(1.13,Z0+.02),(X1-.02,Z0+.02),(X1-.02,Z1-.02),(1.13,Z1-.02)]])
        for q,x0 in((1,X0-.10),(-1,X1+.10)): c_=l.put(0,0); [l.card([(x0+q*(.075*i),3.13),(x0+q*(.075*i+.085),3.13),(x0+q*(.062*i+.070),1.84+.03*(i%2)),(x0+q*(.062*i),1.84)],(acc,pap(tint(p0,.18)))[i%2],.12+.02*(i%2),th=.014) for i in range(4)]
        l.card([(X0-.18,3.10),(X1+.18,3.10),(X1+.18,3.16),(X0-.18,3.16)],W1,.14,th=.05)
        for (x,z,a_,c_),m in zip(((-1.42,2.76,.20,.26),(-.92,2.92,.22,.18),(-.90,2.44,.18,.20)),(dk,acc,W1)): l.card(rect(a_,c_,x,z),w,.018,th=.012); l.card(rect(a_+.045,c_+.045,x,z),m,.018,th=.040,holes=[rect(a_-.005,c_-.005,x,z)])
        l.card(disc(.085,12,x=-1.42,z=2.84),hi,.032,th=.010); l.card([(-1.55,2.55),(-1.29,2.55),(-1.33,2.70),(-1.42,2.74),(-1.51,2.70)],acc,.032,th=.010); l.card([(-1.09,2.78),(-.98,2.95),(-.90,2.86),(-.80,3.0),(-.74,2.78)],pap("#46A85B"),.032,th=.010); l.card(curve([(-.90,2.36),(-.82,2.45),(-.86,2.53),(-.90,2.50),(-.94,2.53),(-.98,2.45)],2),pap("#E8604C"),.032,th=.010)
        l.card([(-1.74,2.00),(-1.16,2.00),(-1.16,2.05),(-1.74,2.05)],W1,.0,th=.26); [ware(b,G,l.flat(x,2.055,.14,s=.92),i) for i,x in enumerate((-1.60,-1.29))]; l.end()
        l=Layer(st,1.25,-4,9,.02); b=l.b; so=pap(tint(p2,.30) if lum(p2)<.4 else mix(p2,wl,.3)); s2=pap(tint(so["col"],.13)); s3=pap(shade(so["col"],.13)); l.card([(-1.62,.25),(1.62,.25),(1.62,1.46),(1.50,1.62),(-1.50,1.62),(-1.62,1.46)],so,.0,th=.12); [l.card(rect(.70,.42,q*.76,1.10,c=.05),s2,.12,th=.05) for q in(-1,1)]
        for q in(-1,1): b.box((.17,.50,.52),s3,spot(q*1.52,.78,.58),top=(1.06,1)); b.box((.66,.42,.115),s2,spot(q*.67,.78,.62)); b.box((.05,.05,.07),W1,spot(q*1.45,.42,.03))
        b.box((1.36,.44,.20),s3,spot(0,.82,.31)); b.card(rect(.25,.25,c=.03),hi,spot(-1.02,.52,1.04,ry=16,rx=-14),th=.09); b.card(disc(.07,6),w,spot(-1.02,.42,1.02,ry=16,rx=-14),th=.012,push=.0); b.card(rect(.23,.23,c=.03),acc,spot(1.0,.54,1.02,ry=-12,rx=-14),th=.09); l.end()
        l=Layer(st,1.75,0,9,.05); b=l.b; b.box((.022,.022,1.18),dk,spot(1.42,1.72,1.18)); n=16; b.solid([((.30 if i%2 else .26)*math.sin(2*math.pi*i/n)*k+1.42,1.72-(.30 if i%2 else .26)*math.cos(2*math.pi*i/n)*k,z) for k,z in((1,2.02),(.62,2.52)) for i in range(n)],[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],pap("#FFE9B0","lit")); l.end()
        r=Bag(); [r.raw([(a*x,-.05+a*y,.008+.006*i) for x,y in disc(1,30,.50)],[tuple(range(30))],[r.slot(m)]) for i,(a,m) in enumerate(((1.42,acc),(1.26,cr),(1.12,hi),(.80,cr),(.70,acc)))]; r.done("rug",st.root)
    if k=="street":
        l=Layer(st,5.0,3,12); l.card(curve([(-3.6,0),(-3.6,2.2),(-2.4,2.9),(-1.3,2.5),(-.2,3.1),(1.2,2.6),(2.3,3.0),(3.6,2.3),(3.6,0)],3),L1); sun=l.put(.98,3.92,.3); l.b.card(disc(.30,20),pap("#FFD75E","lit"),sun,th=.03); l.b.fan(.35,.52,0,360,12,hi,sun,dep=.02,wave=.09); l.card([(-2.2,0),(-2.2,2.3),(-1.9,2.3),(-1.9,2.75),(-1.72,3.02),(-1.54,2.75),(-1.54,2.3),(-1.2,2.3),(-1.2,1.9),(-.6,1.9),(-.6,2.6),(-.2,2.6),(-.2,0)],L2,.02); l.end()
        for i,(x,y,z,sc) in enumerate(((-1.30,4.2,3.92,.52),(.55,4.4,4.32,.42),(2.0,4.1,3.6,.5))): q=Bag(); P=[(a*sc/.5,c*sc/.5) for a,c in cloud(.5,.28)]; q.card(P,w,th=.03); q.card([(a*.62-.05,c*.62-.02) for a,c in P],pap("#FFFFFF"),th=.02,push=.05); hang(q,x,y,z,amp=1.6,speed=.8,ph=i*2.1)
        for i,(x,z,a_,m,n_) in enumerate(((-.78,4.02,14,acc,hi),(.30,3.86,-12,hi,dk))): q=Bag(); u=.17; q.card([(0,-u),(u*.86,0),(0,u)],m,th=.010); q.card([(0,-u),(0,u),(-u*.86,0)],n_,th=.010); q.card([(0,-u),(.06,-u-.09),(-.06,-u-.09)],m,th=.010); q.line(curve([(0,-u),(-.10,-u-.5),(-.02,-u-1.1),(-.3,-u-2.2)],4,False),.007,thread); o=swinging(st,q,(x,2.3,z),5,1.1,i*1.9); o["tilt"]=a_
        l=Layer(st,3.0,7,13,.04,(cr,(-1.3,1.3))); b=l.b
        def house(x0,x1,h,m,roof,push=0,door=True,win=None,cols=2):
            l.card([(x0,0),(x1,0),(x1,h),(x0,h)],m,push,th=.05); u=push+.05; ww=x1-x0
            if roof=="gable": l.card([(x0-.08,h-.02),(x1+.08,h-.02),((x0+x1)/2,h+.42)],acc,push,th=.09)
            elif roof=="flat": l.card([(x0-.05,h-.04),(x1+.05,h-.04),(x1+.05,h+.07),(x0-.05,h+.07)],w,push,th=.10); l.card(rect(.105,.10,x0+ww*.68,h+.22,c=.025),pap("#4A4360"),push,th=.05); l.card(rect(.070,.018,x0+ww*.68,h+.335),pap("#6B6482"),push,th=.05); [l.card(rect(.010,.04,x0+ww*.68+u_,h+.09),pap("#4A4360"),push,th=.03) for u_ in(-.07,.07)]
            else: l.card([(x0-.04,h-.02),(x1+.04,h-.02)]+[(x1+.04-(ww+.08)*(i/6),h+(.13 if i%2 else .02)) for i in range(7)],hi,push,th=.08)
            for r_ in range(int((h-.95)/.62)):
                for c_ in range(cols): x=x0+ww*(c_+.5)/cols; z=h-.40-.62*r_; l.card(rect(.125,.165,x,z),pap("#CFEBF7") if (r_+c_)%2 else pap("#FFF0B8","lit"),u,th=.006); l.card(rect(.155,.195,x,z),w,u,th=.022,holes=[rect(.115,.155,x,z)]); l.card(rect(.17,.022,x,z-.205),win or dk,u,th=.05)
            if door: x=x0+ww*.5; l.card([(x-.17,0),(x+.17,0),(x+.17,.52)]+[(x+.17*math.cos(a),.52+.17*math.sin(a)) for a in[math.pi*j/6 for j in range(1,6)]]+[(x-.17,.52)],dk,u,th=.014); l.card(disc(.020,6,x=x+.10,z=.34),hi,u+.014,th=.010,w=.004); [l.card([(x-.30+.12*j,.98),(x-.18+.12*j,.98),(x-.18+.12*j,.82),(x-.24+.12*j,.78),(x-.30+.12*j,.82)],(acc,w)[j%2],u+.02,th=.05) for j in range(5)]
        house(-2.75,-1.92,2.5,pap(tint(p2,.40)),"flat"); house(-1.88,-1.02,3.08,pap(mix(p1,"#FFF0D0",.35)),"flat",.0,True,acc); house(-.98,-.10,2.46,pap(tint(p0,.30)),"gable",.02,False); house(-.06,.78,2.80,cr,"step",.0,False,acc); house(.82,1.62,3.20,pap(mix(wl,"#3C8C86",.35)),"flat",.02,True,hi); house(1.66,2.60,2.3,pap(tint(p0,.30)),"gable")
        l.end(); q=Bag(); P=[(-1.0+1.0*i/8*1.0,-.10*(1-(2*i/8-1)**2)) for i in range(9)]; q.line([(x+.5,z) for x,z in P],.010,thread); [q.card([(x-.07,z),(x+.07,z),(x+.07,z-.19),(x-.07,z-.19)],m,th=.008) for (x,z),m in zip([(P[i][0]+.5,P[i][1]) for i in(1,3,5,7)],(w,acc,hi,dk))]; swinging(st,q,(1.02,2.35,2.64),2.5,1.5,1,0)
        l=Layer(st,1.75,5,11,.03,(pap("#3A9C54"),(-1.5,1.4))); b=l.b; palm(b,l.put(1.42,0,.05),2.35); roundtree(b,l.put(-1.62,0,.0),1.0,.42); rickshaw(b,l.flat(-.92,0,.42,s=.98)); l.card(curve([(.62,0),(.66,.20),(.82,.30),(.98,.24),(1.10,.38),(1.30,.34),(1.42,.22),(1.62,.30),(1.80,.18),(1.84,0)],2),pap("#46A85B"),.12,th=.03); l.end()
        l=Layer(st,-.92,0,6); b=l.b; n=16; [b.box((.14,.05,.055),(w,dk)[i%2],spot(-2.1+.28*i,-.92,.055)) for i in range(n)]; [b.leaf(h,.07,pap(c_),spot(x,-.95,.0,ry=t)) for x,t,h,c_ in((-1.24,-22,.22,"#2F8F4E"),(-1.20,2,.30,"#46A85B"),(-1.15,22,.24,"#3A9C54"),(1.16,-20,.24,"#46A85B"),(1.21,4,.32,"#2F8F4E"),(1.26,24,.22,"#55B567"))]; l.end()
        r=Bag(); r.raw([(-4,-.80,.004),(4,-.80,.004),(4,.75,.004),(-4,.75,.004)],[(0,1,2,3)],[r.slot(pap(mix("#8D8798",wl,.25)))]); [r.raw([(x-.22,-.06,.008),(x+.22,-.06,.008),(x+.22,.02,.008),(x-.22,.02,.008)],[(0,1,2,3)],[r.slot(w)]) for x in[-2.4+.8*i for i in range(7)]]; r.done("road",st.root)
    if k=="workshop":
        l=Layer(st,3.4,5,14); l.card([(-2.6,0),(2.6,0),(2.6,5.2),(-2.6,5.2)],L1); l.card([(-2.6,0),(2.6,0),(2.6,1.35),(-2.6,1.35)],L2,.018); l.end()
        l=Layer(st,2.6,8,13,.04); b=l.b; l.card(rect(1.92,1.18,0,2.92,c=.05),W1,.0,th=.05); hole=b.slot(pap(shade(shot["wood"][0],.45),"cut"))
        for i in range(17):
            for j in range(11): x,z=-1.76+.22*i,1.86+.21*j; q=1 if x>=0 else -1; b.raw([(x+u*.016,-.0525,z+v*.016) for u,v in((-1,-1),(1,-1),(1,1),(-1,1))],[(0,1,2,3)],[hole],l.M(q)) if abs(x)>.35 or z>3.4 else None
        for kd,x,z,t,sc in(("hammer",-1.48,3.42,8,1.20),("driver",-1.06,3.40,-4,1.05),("scissors",-.70,3.44,0,1.05),("saw",1.16,3.62,-6,1.25),("square",.86,3.14,0,.95),("spanner",1.52,3.12,-8,1.12)): M=l.put(x,z,.05,ry=t,s=sc); tool(b,kd,M); b.card(rect(.016,.030,0,.235 if kd in("driver","spanner") else .10),dk,M,th=.05)
        for q in(-1,1): l.card([(q*.52,2.18),(q*1.86,2.18),(q*1.86,2.25),(q*.52,2.25)],W2,.05,th=.34); [ware(b,G,l.flat(q*x,2.255,.24,s=1.12),i+(q>0)*3) for i,x in enumerate((.76,1.16,1.58))]; [l.card([(q*x-.02,2.18),(q*x+.02,2.18),(q*x+.02,1.98),(q*x-.02,1.98)],W2,.05,th=.10) for x in(.66,1.70)]
        l.end(); l=Layer(st,1.45,6,10,.02,(W2,(-1.2,1.2))); b=l.b
        for x,z,h,c_ in((-1.62,0,1.62,WHITE),(-1.40,0,1.86,p0),(-1.17,0,1.46,p1)): M=l.flat(x,z,.02*(x>-1.5)); b.lathe([(.105,0),(.105,h)],9,pap(c_),M); b.lathe([(.060,h),(.060,h+.012)],9,pap(shade(c_ if c_!=WHITE else "#BFB6A2",.45)),M,w=0)
        for i,(x,z,sc) in enumerate(((1.42,0,2.2),(1.36,.68,1.9))): ware(b,"boxes",l.flat(x,z,.0,s=sc),i*2)
        l.end(); q=Bag(); N=8; q.lathe([(.30,0),(.115,.24),(.07,.30)],N,acc,a0=math.pi/8); q.lathe([(.27,-.004),(.27,.004)],N,pap("#FFF3C4","lit"),w=0,a0=math.pi/8); q.box((.028,.028,.045),dk,spot(0,0,.34)); hang(q,.02,1.1,3.86,amp=2.2,speed=1.0)
        c=counter(-.66,W2,W1,.90); b=c.b
        for x in(-1.62,-.54,.54,1.62): b.box((.055,.02,.43),W1,spot(x,-.955,.43))
        for x in(-1.08,0,1.08): [b.card([(-.52,-.028),(.52,-.028),(.52,.028),(-.52,.028)],pap(tint(shot["wood"][1],.10),"board"),spot(x,-.948,.44)@Matrix.Rotation(q*.62,4,'Y'),th=.012,push=.005*(q+1)) for q in(-1,1)]
        b.card(disc(.125,16),pap("#EBD9B2"),spot(1.02,-.80,1.06),th=.09,holes=[disc(.075,14)]); b.lathe([(.090,0),(.105,.20)],8,dk,spot(-.98,-.72,.94),a0=math.pi/8); tool(b,"scissors",spot(-1.02,-.72,1.24,ry=180-8,s=.9)); tool(b,"brush",spot(-.93,-.70,1.22,ry=8,s=.9)); b.card(rect(.30,.032),hi,spot(1.30,-.93,.98,rx=0),th=.012); c.end()
    return st
# ---------- light and camera ----------
def light(shot,w,h):
    sc=bpy.context.scene; R=sc.render; R.engine="BLENDER_EEVEE"; e=sc.eevee; e.taa_render_samples=12; e.use_raytracing=False; e.use_fast_gi=False; R.resolution_x=w; R.resolution_y=h; R.fps=FPS; R.use_persistent_data=True; sc.view_settings.view_transform="Standard"; sc.view_settings.look="None"; R.image_settings.file_format="PNG"; R.image_settings.compression=5
    wd=bpy.data.worlds.new("w"); sc.world=wd; wd.use_nodes=True; b=next(x for x in wd.node_tree.nodes if x.type=="BACKGROUND"); b.inputs[0].default_value=(.70,.80,1,1); b.inputs[1].default_value=.62
    if shot.get("wall"):
        if not BUILT[0]: plain(shot["wall"])
    else: R.film_transparent=True; R.image_settings.color_mode="RGBA"
    area((-5.2,-7.0,8.2),.22,1500,(1,.93,.80),to=(0,0,1.4)); area((5.5,-6,3.4),5,150,(.86,.90,1),shadow=False); area((0,-9,1.0),6,60,(1,.92,.86),shadow=False)
    c=bpy.data.cameras.new("c"); q=bpy.data.objects.new("c",c); bpy.context.collection.objects.link(q); sc.camera=q; c.sensor_width=41 if shot.get("fit")=="face" and not shot["people"][0]["look"].get("body") else 36; return q
def plain(wall):
    b=Bag(); f=pap(tint(wall,.18)); w=pap(wall); X=14
    for q in(-1,1): b.raw([(0,-9,0),(q*X,-9,.0),(q*X,2.6,.0),(0,2.6,0)],[(0,1,2,3) if q>0 else(3,2,1,0)],[b.slot(f)]); b.raw([(0,2.6,0),(q*X,2.6,0),(q*X,3.0,14),(0,3.0,14)],[(0,1,2,3) if q>0 else(3,2,1,0)],[b.slot(w)])
    b.done("plain")
def start(shot): S.clear(); S.update(shot); S.setdefault("pal",["#F0592A","#FFD166","#3B2A55"]); kit.RESTYLE[0]=restyle; BUILT[0]=False
def view(cam,shot,people_,c,t):
    """Straight on, a little from above, always drifting sideways so that the layers move against each other."""
    who=people_[c["who"]] if c["who"]>=0 and len(people_)>c["who"] else None; n=int(c["t"]*10)+shot["seed"]; q=1 if math.sin(n*2.4)>0 else -1; dr=q*(.62*math.cos((t-c["t"])*.42+.35)-.10); near=c["near"]
    if who is None: aim(cam,(dr*1.1,-11.4,3.45),(0,0,2.02),75); return
    x=who["at"][0]; x+=.09*(x>0)-.09*(x<0); cc=who["c"]; ez=cc.eyez*cc.size; b=beat(who,t)[0]; pr=b.get("prop") or b.get("call"); wide=b.get("prop") in TWO and not b.get("call"); low=cc.thing
    if near: aim(cam,(x+dr*.8,-11,ez+.75),(x+(.15 if pr and not wide else .02),0,ez-(.40 if not low else .16)),(126 if pr else 136) if not low else 128)
    else: aim(cam,(x+dr,-11.2,ez+.85 if not low else 2.9),(x+(.07 if pr and not wide else 0),0,1.86 if not low else 1.36),84 if not low else 104)
