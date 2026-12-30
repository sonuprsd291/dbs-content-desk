"""World: a modern studio. People with real proportions, soft skin, sculpted hair and well cut clothes, in calm rooms.
Everything of a person that keeps its shape is built once in make(). Arms, brows, eyes and mouth are drawn again for every picture in act()."""
from stage import *
import kit, random, zlib, bmesh
import toy as TOY
SC=1.42; GAP,TURN,SIDE=.50,14,1.30; KIND=0; R_=random.Random(4); rad=math.radians
def start(shot):
    global KIND; KIND=int(shot.get("kind",0))%3; STYLE.update(shot["style"]); FIN["modern"]=dict(rough=.60,bump=.05,scale=90,coat=0,sheen=.12); STYLE["finish"]="modern"
def lin(h): return rgb(h)
def mixh(a,b,k): return "#%02X%02X%02X"%tuple(int(int(a[i:i+2],16)*(1-k)+int(b[i:i+2],16)*k) for i in(1,3,5))
def lum(h): return sum(w*int(h[i:i+2],16)/255 for w,i in((.3,1),(.59,3),(.11,5)))
# ---------- shapes ----------
def mat(n, col, rough=.6, sss=0, coat=0, metal=0, sheen=0, bump=0, scale=200):
    if n in bpy.data.materials: return bpy.data.materials[n]
    m = bpy.data.materials.new(n); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; p = next(x for x in N if x.type == "BSDF_PRINCIPLED"); I = p.inputs
    I["Base Color"].default_value = lin(col); I["Roughness"].default_value = rough; I["Coat Weight"].default_value = coat; I["Coat Roughness"].default_value = .12; I["Metallic"].default_value = metal; I["Sheen Weight"].default_value = sheen
    if sss: I["Subsurface Weight"].default_value = sss; I["Subsurface Radius"].default_value = (1, .3, .15); I["Subsurface Scale"].default_value = .02
    if bump:
        t = N.new("ShaderNodeTexNoise"); c = N.new("ShaderNodeTexCoord"); b = N.new("ShaderNodeBump"); t.inputs["Scale"].default_value = scale; t.inputs["Detail"].default_value = 4; b.inputs["Strength"].default_value = bump; b.inputs["Distance"].default_value = .004
        L.new(c.outputs["Object"], t.inputs["Vector"]); L.new(t.outputs[0], b.inputs["Height"]); L.new(b.outputs[0], p.inputs["Normal"])
    return m
def mesh(vs, fs, name="m"):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in vs], [], fs); me.update(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    for p in me.polygons: p.use_smooth = True
    return o
def ball(c, r, rot=(0, 0, 0), U=40, W=24, e=1.0):
    R = (Matrix.Rotation(math.radians(rot[2]), 3, 'Z') @ Matrix.Rotation(math.radians(rot[1]), 3, 'Y') @ Matrix.Rotation(math.radians(rot[0]), 3, 'X')); r = r if isinstance(r, (tuple, list)) else (r,)*3; g = lambda v: math.copysign(abs(v)**e, v); vs = []
    for j in range(1, W):
        f = -math.pi/2+math.pi*j/W
        for i in range(U): t = 2*math.pi*i/U; vs.append(V(c)+R@V((r[0]*g(math.cos(f))*g(math.cos(t)), r[1]*g(math.cos(f))*g(math.sin(t)), r[2]*g(math.sin(f)))))
    vs += [V(c)+R@V((0, 0, -r[2])), V(c)+R@V((0, 0, r[2]))]; a = len(vs)-2; fs = [(j*U+i, j*U+(i+1)%U, (j+1)*U+(i+1)%U, (j+1)*U+i) for j in range(W-2) for i in range(U)]
    return mesh(vs, fs+[(a, (i+1)%U, i) for i in range(U)]+[(a+1, (W-2)*U+i, (W-2)*U+(i+1)%U) for i in range(U)])
def tube(pts, rad, flat=1.0, res=20, side=None):
    """Smooth tube. flat squeezes it along one direction, for sleeves, ribbons and lapels."""
    P = [V(p) for p in pts]; rad = rad if isinstance(rad, (list, tuple)) else [rad]*len(P); N = len(P); path = []; rs = []
    for i in range(N-1):
        a, b, c, d = P[max(0, i-1)], P[i], P[i+1], P[min(N-1, i+2)]
        for k in range(10): t = k/10; path.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3)); rs.append(rad[i]+(rad[i+1]-rad[i])*t*t*(3-2*t))
    path.append(P[-1]); rs.append(rad[-1]); K = 6; d0 = (path[1]-path[0]).normalized(); d1 = (path[-1]-path[-2]).normalized(); q = [math.pi/2*(k+.3)/K for k in range(K)]
    ring = [(path[0]-d0*rs[0]*math.cos(a), rs[0]*math.sin(a)) for a in q]+list(zip(path, rs))+[(path[-1]+d1*rs[-1]*math.cos(a), rs[-1]*math.sin(a)) for a in reversed(q)]; vs = []; pn = V(side) if side else None; L = len(ring)
    for i, (c, r) in enumerate(ring):
        d = (ring[min(i+1, L-1)][0]-ring[max(i-1, 0)][0]).normalized(); u = pn or (V((0, 0, 1)) if abs(d.z) < .9 else V((0, 1, 0))); n = (u-d*u.dot(d)).normalized(); pn = n; b = d.cross(n)
        vs += [c+(n*math.cos(2*math.pi*k/res)*flat+b*math.sin(2*math.pi*k/res))*r for k in range(res)]
    return mesh(vs, [(i*res+k, i*res+(k+1)%res, (i+1)*res+(k+1)%res, (i+1)*res+k) for i in range(L-1) for k in range(res)]+[tuple(reversed(range(res))), tuple((L-1)*res+k for k in range(res))])
def fuse(objs, m, vox=.008, smooth=6, fac=.5, parent=None, keep=None):
    """Melts shapes into one, like clay under a thumb."""
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    o = objs[0]; bpy.context.view_layer.objects.active = o; bpy.ops.object.join(); o.data.remesh_voxel_size = vox; bpy.ops.object.voxel_remesh()
    for p in o.data.polygons: p.use_smooth = True
    if smooth: d = o.modifiers.new("s", "SMOOTH"); d.iterations = smooth; d.factor = fac
    bpy.ops.object.modifier_apply(modifier="s") if smooth else None
    if keep:
        b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.delete(b, geom=[v for v in b.verts if not keep(v.co)], context="VERTS"); b.to_mesh(o.data); b.free()
    o.data.materials.clear(); o.data.materials.append(m)
    if parent: o.parent = parent
    return o
def put(o, m, parent=None): o.data.materials.append(m); o.parent = parent; return o
def sgn(v,e): return math.copysign(abs(v)**e, v)
def ss(a,b,x): x=max(0,min(1,(x-a)/(b-a))); return x*x*(3-2*x)
def at_z(P,z):
    """Smooth values between the heights of a list, from the bottom up."""
    P=sorted(P); 
    if z<=P[0][0]: return P[0][1:]
    for i in range(len(P)-1):
        if z<=P[i+1][0]: k=(z-P[i][0])/(P[i+1][0]-P[i][0]); k=k*k*(3-2*k)*.5+k*.5; return tuple(u+(v-u)*k for u,v in zip(P[i][1:],P[i+1][1:]))
    return P[-1][1:]
def skull(c,x,z,push=0):
    """The front of the head at x, z."""
    rx,ry,rz=c["h"]; k=max(-1,min(1,z/rz)); w=c["jaw"](k); f=math.sqrt(max(0,1-abs(k)**2.25)); return V((x,c["lean"](k)-ry*f*math.sqrt(max(.0,1-min(1,abs(x)/(rx*w*f+1e-6))**2.2))-push,z))
def egg(c,m,E):
    rx,ry,rz=c["h"]; U,W=72,56; vs=[]
    for j in range(1,W):
        k=-math.cos(math.pi*j/W); f=math.sqrt(max(0,1-abs(k)**2.25)); w=c["jaw"](k)
        for i in range(U): t=2*math.pi*i/U; vs.append((rx*w*f*sgn(math.sin(t),.94),c["lean"](k)-ry*f*(1 if math.cos(t)>0 else 1.02)*sgn(math.cos(t),.94),rz*k))
    vs+=[(0,c["lean"](-1),-rz),(0,c["lean"](1),rz)]; a=len(vs)-2
    return mesh(vs,[(j*U+i,j*U+(i+1)%U,(j+1)*U+(i+1)%U,(j+1)*U+i) for j in range(W-2) for i in range(U)]+[(a,(i+1)%U,i) for i in range(U)]+[(a+1,(W-2)*U+i,(W-2)*U+(i+1)%U) for i in range(U)])
def line(c,pts,rad,m,E,push=0,flat=1): return put(tube([skull(c,x,z,push) for x,z in pts],rad,flat=flat,side=(0,-1,0)),m,E)
def cheeky(c,K,sk):
    """Skin with a little colour in the cheeks and on the nose."""
    m=sk.copy(); m.name="face"+c["skin"]; N,L=m.node_tree.nodes,m.node_tree.links; p=next(x for x in N if x.type=="BSDF_PRINCIPLED"); p.inputs["Coat Weight"].default_value=.12; p.inputs["Coat Roughness"].default_value=.45; tc=N.new("ShaderNodeTexCoord"); base=lin(c["skin"]); last=None
    for (x,z,rad,k) in((-.40,-.20,.26,.55),(.40,-.20,.26,.55),(0,-.15,.13,.35)):
        d=N.new("ShaderNodeVectorMath"); d.operation="DISTANCE"; L.new(tc.outputs["Object"],d.inputs[0]); d.inputs[1].default_value=skull(c,x,z); g=N.new("ShaderNodeMapRange"); g.interpolation_type="SMOOTHSTEP"; L.new(d.outputs["Value"],g.inputs[0]); g.inputs[1].default_value=0; g.inputs[2].default_value=rad; g.inputs[3].default_value=k; g.inputs[4].default_value=0
        mx=N.new("ShaderNodeMix"); mx.data_type="RGBA"; L.new(g.outputs[0],mx.inputs[0]); mx.inputs[6].default_value=base; mx.inputs[7].default_value=lin("#DE6A52"); last and L.new(last,mx.inputs[6]); last=mx.outputs[2]
    L.new(last,p.inputs["Base Color"]); return m
def cuffs(a,b,r0,r1,m,t=.006):
    """An open end of a sleeve or a cup, with a clean edge."""
    a,b=V(a),V(b); d=(b-a).normalized(); u=(V((0,0,1)) if abs(d.z)<.9 else V((0,1,0))); u=(u-d*u.dot(d)).normalized(); w=d.cross(u); return grid([[a.lerp(b,j/4)+(u*math.cos(2*math.pi*i/36)+w*math.sin(2*math.pi*i/36))*(r0+(r1-r0)*j/4) for i in range(36)] for j in range(5)],m,None,t,True)
def wv(n,c,k=1): return mat(n+c,c,.86,sheen=.28,bump=.22*k,scale=420)
def grid(rows,m,parent=None,thick=0,closed=False,bev=1):
    n=len(rows[0]); vs=[v for r in rows for v in r]; w=n if closed else n-1; o=mesh(vs,[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(len(rows)-1) for i in range(w)])
    if thick: d=o.modifiers.new("t","SOLIDIFY"); d.thickness=thick; d.offset=1; d=o.modifiers.new("b","BEVEL"); d.width=thick*.45*bev; d.segments=3; d.limit_method="ANGLE"
    return put(o,m,parent)
def sur(P,t,z,out=0): rx,ry,cy,cx=at_z(P,z); return V((cx+(rx+out)*math.sin(t),cy-(ry+out)*math.cos(t),z))
def sx(P,x,z,out=0):
    rx,ry,cy,cx=at_z(P,z); k=max(-.999,min(.999,(x-cx)/(rx+out))); return V((x,cy-(ry+out)*math.sqrt(1-k*k),z))
def solid(P,z0,z1,out=0,n=56,rows=44,rip=None):
    L=[]
    for j in range(rows+1): z=z0+(z1-z0)*j/rows; L.append([sur(P,2*math.pi*i/n,z,out+(rip(2*math.pi*i/n,z) if rip else 0)) for i in range(n)])
    vs=[v for r in L for v in r]; return mesh(vs,[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(rows) for i in range(n)]+[tuple(reversed(range(n))),tuple(rows*n+i for i in range(n))])
def shellx(P,z0,z1,xe,m,out,thick=.010,n=80,rows=60):
    """An open coat whose front edges are straight lines: xe(z) is how far each stands from the middle."""
    L=[]
    for j in range(rows+1):
        z=z0+(z1-z0)*j/rows; rx,ry,cy,cx=at_z(P,z); a=math.asin(max(-.98,min(.98,xe(z)/(rx+out)))); L.append([sur(P,a+(2*math.pi-2*a)*i/n,z,out) for i in range(n+1)])
    return grid(L,m,None,thick)
def piece(P,inn,outr,z0,z1,q,m,out,thick=.007,rows=60,n=10):
    """A flat cut piece between two edges laid on the body, for lapels, pockets and collars. Edges are lists of (z, x)."""
    f=lambda L,z:next((a[1]+(b[1]-a[1])*(z-a[0])/(b[0]-a[0]) for a,b in zip(L,L[1:]) if a[0]<=z<=b[0]),L[-1][1] if z>L[-1][0] else L[0][1])
    return grid([[sx(P,at_z(P,z)[3]*0+q*(f(inn,z)+(f(outr,z)-f(inn,z))*i/n),z,out) for i in (range(n+1) if q>0 else range(n,-1,-1))] for z in [z0+(z1-z0)*j/rows for j in range(rows+1)]],m,None,thick)
def band(P,pts,m,out=.012,thick=.008,folds=3,deep=.006,n=18,steps=70,over=None):
    """Cloth that runs over the body: pts are angle, height and half width."""
    Q=[V((a,b,c)) for a,b,c in pts]; L=[]
    for j in range(steps+1):
        u=j/steps*(len(Q)-1); i=min(len(Q)-2,int(u)); t=u-i; a,b,c,d=Q[max(0,i-1)],Q[i],Q[i+1],Q[min(len(Q)-1,i+2)]; g=lambda t:.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3); p=g(t); e=(g(min(1.0,t+.02))-g(max(0,t-.02))); rx=at_z(P,p.y)[0]+.02; dx,dz=e.x*rx,e.y; k=math.hypot(dx,dz) or 1; nx,nz=-dz/k,dx/k; row=[]
        for s in range(n+1): w=(s/n*2-1)*p.z; row.append(sur(P,p.x+nx*w/rx,p.y+nz*w,out+deep*math.cos(s/n*math.pi*2*folds)))
        L.append(row)
    return grid(L,m,None,thick)
def elbow(a,b,l1,l2,pole):
    a,b=V(a),V(b); d=b-a; D=min(d.length,(l1+l2)*.997); u=d.normalized(); k=(l1*l1-l2*l2+D*D)/(2*D); h=math.sqrt(max(0,l1*l1-k*k)); n=V(pole); n=(n-u*n.dot(u)).normalized(); return a+u*k+n*h,a+u*D
def hand2(at,d,back,th,sk,s=1.0,curl=.35,point=False):
    """A soft hand. back is where its back looks, th where the thumb goes."""
    d=V(d).normalized(); up=V(back); up=(up-d*up.dot(d)).normalized(); sd=d.cross(up).normalized(); sd=-sd if sd.dot(V(th))>0 else sd; p=lambda a,b,c:V(at)+(d*a+sd*b+up*c)*s; o=[tube([p(-.03,0,0),p(.02,0,.002),p(.058,0,0)],[.022*s,.033*s,.031*s],flat=.60,side=up)]
    for i in range(4):
        b=-.026+.0175*i; L=(.066,.075,.070,.056)[i]; k=curl*(1+.12*i) if not(point and i==0) else 0; P=[p(.052,b,.001)]; a=0; q=[.052,.001]
        for g in(.42,.32,.26): a+=k*1.05; q=[q[0]+L*g*math.cos(a),q[1]-L*g*math.sin(a)]; P.append(p(q[0],b*1.04,q[1]))
        o.append(tube(P,[.0118*s,.0112*s,.0104*s,.0092*s]))
    o.append(tube([p(.002,-.022,-.004),p(.032,-.046,-.012-.012*curl),p(.062,-.050+.012*curl,-.018-.030*curl)],[.0150*s,.0128*s,.0102*s])); return fuse(o,sk,.0042,5)
def hp(c,az,k,push=0):
    """A place on the head: angle round it (0 is the face) and height from -1 to 1."""
    rx,ry,rz=c["h"]; k=max(-1,min(1,k)); f=math.sqrt(max(0,1-abs(k)**2.25)); w=c["jaw"](k); a=rad(az); v=V((rx*w*f*math.sin(a),c["lean"](k)-ry*f*math.cos(a),rz*k)); n=V((v.x/rx**2,(v.y-c["lean"](k))/ry**2,v.z/rz**2)); return v+(n.normalized() if n.length else V((0,0,1)))*push
def cap(c,m,E,edge,grow=.03,U=120,rows=40):
    """Close hair from the crown down to an edge, as height for every angle."""
    L=[]
    for j in range(rows+1): L.append([hp(c,a,1-(1-edge(a))*(j/rows)**1.25*.9999-.0001,(grow(a,j/rows) if callable(grow) else grow)*(1-.85*ss(.90,1,j/rows))) for a in[360*i/U-180 for i in range(U)]])
    return grid(L,m,E,.03,closed=True)
def lock(P,r,flat=.55,end=.12,start=.5): n=len(P); return tube(P,[r*(start+(1-start)*ss(0,.35,i/(n-1)))*(1-(1-end)*ss(.55,1,i/(n-1))) for i in range(n)],flat=flat,res=12)
def melt(L,m,E,vox=.020,sm=3): return fuse(L,m,vox,sm,.5,E)
def blush(c,sp,sk):
    K=dict(c,skin=sp["skin"]); m=cheeky(K,{},sk); 
    for x in m.node_tree.nodes:
        if x.type=="MAP_RANGE": x.inputs[3].default_value*=.52
        if x.type=="MIX": x.inputs[7].default_value=lin(mixh(sp["skin"],"#E0503F",.62))
    return m
def collar(P,SZ,ux,m):
    N=[(SZ-.03,.088,.078,.010,ux),(SZ+.050,.070,.064,.014,ux)]; grid([[sur(N,.06+(2*math.pi-.12)*i/50,z,.004) for i in range(51)] for z in[SZ-.026+.066*j/8 for j in range(9)]],m,None,.005)
    for q in(-1,1):
        L=[]
        for i in range(31):
            a=.07+1.9*i/30; drop=.046+.034*math.exp(-((a-.42)/.22)**2)-.012*ss(.35,0,a); L.append([sur(N,q*a,SZ+.044-drop*j/8,.010+.010*math.sin(j/8*1.6)+.006*(j/8)*math.exp(-((a-.42)/.3)**2)) for j in range(9)])
        grid(L if q<0 else L[::-1],m,None,.005)
smooth_jaw=lambda lo:(lambda k:1 if k>.05 else 1-(1-lo)*ss(.05,-1,k))
# ---------- who somebody is, from the plain choices of the app ----------
def person(look):
    """The same choices every world gets, read as one real person: age, build, face and clothes."""
    w=bool(look.get("woman")); skin=look.get("skin","#B87444"); hc=look.get("hairColor","#1B1512"); wide,tall,sq=look.get("head",[1,1,0]); L=look.get("extra",[]); R=random.Random(zlib.crc32(("%s%s%s%s%s%s"%(skin,look.get("hair"),look.get("beard"),wide,tall,w)).encode())); r=lambda a,b:a+(b-a)*R.random()
    old=lum(hc)>.42; dark=lum(skin)<.42; wear=look.get("wear","tee"); top,top2,low=look.get("top","#003DFB"),look.get("top2","#F7F8FC"),look.get("low","#33415F")
    sp=dict(w=w,skin=skin,hc=hc,bcol=mixh(hc,"#6B6360",.45) if old else mixh(hc,"#17110F",.35),old=old,lip=mixh(mixh(skin,"#C04848",.55 if w else .34),"#3A1210",.10 if dark else .0),
        head=((.735 if w else .765)*(1+(wide-1)*.75),.75,(.80 if w else .835)*(1+(tall-1)*.75)),jaw=(.74 if w else .80)+.09*sq+(wide-1)*.35,b=(1 if w else 1.0)+(wide-1)*1.5+(.05 if old else 0),belly=max(0,(wide-1)*.40)+(.018 if old and w else .010 if old else 0),tall=1+(tall-1)*.55-(.05 if old else 0),
        nose=(r(.82,.98) if w else r(1.0,1.25)),nw=(r(.88,.98) if w else r(1.05,1.22)),gap=r(.275,.29),es=(1.03 if w else .97)*(.94 if old else 1),brow=(1 if w else r(1.05,1.25)),beard={"moustache":"tache","beard":"short","both":"full"}.get(look.get("beard","none")),glasses=None if look.get("glasses","none")=="none" else look["glasses"],frame=look.get("frame",R.choice(["#14161C","#7A2E3A","#B5772A","#2B3A5E"] if w else ["#14161C","#8A5A2A","#2B303B"])))
    if w and "bindi" in L: sp["bindi"]="#B3122B"
    if "earrings" in L or w: sp["ears"]="drop" if "earrings" in L else "stud"
    sp["hair"]={"crop":"crop","side":"side","slick":"slick","spark":"quiff","curly":"afro" if w else "curly","bald":"thin","cap":"cap","turban":"turban","bun":"bun","plait":"plait","long":"wavy","wrap":"scarf"}[look.get("hair","crop")]; sp["cloth"]=look.get("hatColor",top2); sp["accent"]=look.get("accent","#FF9E2C")
    k={"tee":"tee","shirt":"shirt","hoodie":"hoodie","apron":"apron","jacket":"blazer","coat":"coat","kurta":"kurtaset" if w else "kurta","drape":"sari"}[wear]; sp["wear"]=k; sp["sleeve"]={"tee":"short","shirt":"roll" if not w else "long","apron":"roll","sari":"short"}.get(k,"long"); sp["cols"]=(top,top2,low); sp["leg"]=1.25 if w and k in("blazer","shirt","coat") else 1.05
    if k=="blazer": sp["cols"]=(top,"#F7F5F0",low); sp["tie"]=None if w else top2; sp["shirt2"]=top2 if w else None
    if k=="hoodie" and lum(top2)<.5: sp["cols"]=(top,"#F4F1EA",low)
    sp["shoe"]="#F7F5F0" if k in("tee","hoodie") else "#7A4A2B" if k in("sari","kurta","kurtaset") else mixh(low,"#1B120D",.75); sp["sole"]="#F7F5F0" if k in("tee","hoodie") else "#241812"
    s=1 if R.random()<.5 else -1; sp["lean"]=s; sp["feet"]=[(-.140,-.045),(.080,.018)] if s<0 else [(-.080,.018),(.140,-.045)]
    if k in("sari",): sp["feet"]=[(-.07,-.05),(.07,-.05)]
    sp["px"]=.016*s; sp["ux"]=0; sp["L"]=L; return sp
# ---------- hair ----------
def do_hair(c,E,sp):
    k=sp["hair"]; m=mat("hair"+sp["hc"],sp["hc"],.46,sheen=.05,coat=.05); X,Y,Z=c["h"]; L=[]; j=lambda s=1:(R_.random()-.5)*s
    ht=lambda y,o=.15:Z*math.sqrt(max(.05,1-(y/(Y+o))**2))
    if k in("crop","cap"):
        cap(c,m,E,lambda a:.62-.50*ss(56,78,abs(a))-.42*ss(95,165,abs(a)),lambda a,t:.040+.030*(1-t))
        if k=="crop":
            for i in range(40): a=(i*137.5)%360-180; z=.62+.36*((i*.618)%1); f=hp(c,a,z,.045); L.append(lock([f,f+V((j(.05)+.04,-.10,.045)),f+V((j(.06)+.09,-.19,.030-.05*(z<.75)))],.085,.6,.2,.6))
            for i in range(11): a=-54+10.8*i; L.append(lock([hp(c,a*.8,.93,.05),hp(c,a*.95,.80,.085),hp(c,a,.60+j(.05),.045)],.085,.6,.15,.7))
            melt(L,m,E,.020,3)
        else:
            t=mat("hat"+sp["cloth"],sp["cloth"],.80,sheen=.3,bump=.16,scale=380)
            if sp["wear"]=="apron" and lum(sp["cloth"])>.8: # a tall soft kitchen hat
                put(solid([(Z*.50,X*.955,Y*.97,.06,0),(Z*1.04,X*.985,Y*1.0,.08,0)],Z*.50,Z*1.04,.02,64,8),t,E); melt([ball((.44*math.sin(a),.08-.44*math.cos(a),Z*1.31+.05*math.sin(a*3)),(.42,.42,.30)) for a in[i*math.pi/3.5 for i in range(7)]]+[ball((0,.08,Z*1.42),(.62,.62,.34))],t,E,.028,5); return
            cap(c,t,E,lambda a:.56-.32*ss(60,150,abs(a)),lambda a,u:.085+.055*math.sin(math.pi*min(1,u*1.15))); rows=[]
            for i in range(13):
                u=i/12; rows.append([hp(c,a,.56,.075)+V((math.sin(rad(a))*.10*u,-(.50*u)*math.cos(rad(a*.92))**.7,-.13*u-.06*(abs(a)/62)**2*u)) for a in range(-62,63,4)])
            grid(rows,wv("brim",mixh(sp["cloth"],"#000000",.12)),E,.030); put(ball((0,.03,Z*1.0+.115),(.055,.055,.030)),t,E); [put(tube([hp(c,a,.60+.38*v/6,.085+.055*math.sin(math.pi*min(1,1.15*max(0,1-(.60+.38*v/6))**.8/(.44 if abs(a)<60 else .62)**.8))+.030) for v in range(7)],.008),wv("band",mixh(sp["cloth"],"#000000",.16)),E) for a in(-35,35,110,-110)]
    if k=="quiff":
        cap(c,m,E,lambda a:.56-.44*ss(58,78,abs(a))-.42*ss(95,165,abs(a)),lambda a,t:.035)
        for i in range(17): a=-66+132*i/16; e=1-abs(a)/90; L.append(lock([hp(c,a,.54+.05*e,.01),hp(c,a*.96-4,.72,.12+.09*e),V((X*.80*math.sin(rad(a))-.05,-.30,Z+.13+.13*e*(1+j(.4)))),V((X*.80*math.sin(rad(a))-.05,.16,Z+.10+.03*e)),hp(c,180-a*.9,.62,.06),hp(c,180-a*.9,.25,.03)],.105))
        melt(L,m,E)
    if k=="slick":
        cap(c,m,E,lambda a:.60-.12*ss(12,30,abs(a))*ss(62,40,abs(a))-.46*ss(58,80,abs(a))-.42*ss(95,165,abs(a)),.035)
        for i in range(21): a=-72+144*i/20; e=1-abs(a)/95; L.append(lock([hp(c,a,.60-.16*ss(30,72,abs(a)),.012),hp(c,a*.95,.80-.10*ss(30,72,abs(a)),.075+.03*e),V((X*.92*math.sin(rad(a))*.95,-.12,ht(-.12)*(1-.30*ss(30,75,abs(a)))+.085)),V((X*.80*math.sin(rad(a)),.30,ht(.30)*(1-.25*ss(30,75,abs(a)))+.06)),hp(c,180-a*.8,.42,.055),hp(c,180-a*.8,.05,.03)],.080,.55,.3))
        melt(L,m,E,.018,2)
    if k=="side":
        cap(c,m,E,lambda a:.70-.60*ss(56,80,abs(a))-.40*ss(95,165,abs(a)),.035)
        for i in range(15): t=i/14; y=-.70+1.25*t; x0=.30; zt=ht(y); L.append(lock([V((x0,y,zt*.93)),V((x0-.16,y-.02,zt+.10)),V((-.18,y-.02,zt+.10)),V((-.50,y+.02,zt*.80+.06)),hp(c,-62-t*70,.42-.1*t,.05)],.11))
        for i in range(7): t=i/6; y=-.60+1.1*t; zt=ht(y); L.append(lock([V((.29,y,zt*.93)),V((.45,y+.02,zt*.84)),hp(c,60+t*75,.40,.04)],.09))
        melt(L,m,E)
    if k in("curly","afro"):
        cap(c,m,E,lambda a:.66-.56*ss(54,78,abs(a))-.42*ss(95,165,abs(a)),.05); n=105 if k=="curly" else 150
        for i in range(n):
            z=1-(i+.5)/n*(.98 if k=="curly" else 1.35); a=(i*137.5)%360-180
            if abs(a)<62 and z<.56 or abs(a)<82 and z<.20: continue
            r=.120+.045*R_.random(); L.append(ball(hp(c,a,z,.06+(.11 if k=="curly" else .17)*max(.15,z)+j(.07)),r,U=14,W=8))
        melt(L,m,E,.026,6)
    if k=="wavy":
        low=-1.72; cap(c,m,E,lambda a:.80-.68*ss(38,80,abs(a))-.75*ss(85,150,abs(a)),.05); p=.16
        for q in(-1,1):
            for i in range(19):
                t=i/18; az=(48+132*t); y=-.60+1.05*min(1,t*1.5); zt=ht(y,.18); top=V((p,y,zt+.02)); s=math.sin(rad(az)); co=-math.cos(rad(az)); wide=X+.10; w=lambda u:.055*math.sin(u*9+i*.45)
                mid=V((p+(q*wide*.62-p)*.85,y*.9+.02,zt*.84+.12)); out=V((q*wide*max(.45,s),(Y+.05)*co*.95+.04,.12)); P=[top,V((p+q*.13,y,zt+.09)),mid,out]
                for u in(.25,.5,.75,1): z=.12+(low-.12)*u; P.append(V((q*(wide+.05*math.sin(u*2.6)+w(u))*max(.45,s)*(1-.10*u*u),(Y+.04)*co*.95*(1-.12*u)+.05+w(u+.3),z+.10*t*(u==1)+j(.06))))
                L.append(lock(P,.135,.6,.15))
        melt(L,m,E,.024,3)
    if k in("bun","plait"): # parted in the middle, soft waves over the ears, gathered low
        B=V((0,.50,.66)) if k=="bun" else V((.46,.44,-.42)); cap(c,m,E,lambda a:.74-.62*ss(30,86,abs(a))-.62*ss(92,150,abs(a)),.045)
        for q in(-1,1):
            for i in range(15):
                t=i/14; y=-.66+1.02*t; zt=ht(y,.13); side=62+88*t; lowz=.10-.26*t; wave=lambda u:.030*math.sin(u*7+i*.5)
                L.append(lock([V((.02*q,y,zt*.975)),V((q*.20,y+.01,zt+.075)),V((q*(.44+wave(.4)),y+.04,zt*.86+.075)),hp(c,q*side,.44-.12*t,.095+wave(.9)),hp(c,q*(side+18),lowz,.105+wave(1.5)),hp(c,q*min(168,side+52),lowz-.22,.085),B+V((-q*.02,-.05,j(.10)))],.108,.62,.35,.45))
        melt(L,m,E,.021,4)
        if k=="bun":
            L=[ball(B+V((0,.10,.10)),(.30,.26,.28))]
            for i in range(3): L.append(tube([B+V((math.cos(u+i*2.1)*(.27-.055*i),.0+.085*i+.05*math.sin(u*2+i),.12+math.sin(u+i*2.1)*(.27-.055*i))) for u in[i_*math.pi/7 for i_ in range(13)]],[.055]+[.105]*11+[.05],.85))
            melt(L,m,E,.020,3); put(tube([B+V((.20*math.cos(a),-.015+.02*math.sin(a*2),.02+.20*math.sin(a))) for a in[i*math.pi/8 for i in range(17)]],.030),mat("own-tie",sp["accent"],.6),E)
        else:
            P_=[B+V((.02,-.10,-.12)),V((.60,.02,-.86)),V((.56,-.36,-1.22)),V((.50,-.56,-1.72)),V((.47,-.62,-2.18)),V((.46,-.60,-2.52))]; path=[]
            for i in range(5):
                a,b,d,e=P_[max(0,i-1)],P_[i],P_[i+1],P_[min(5,i+2)]; path+=[.5*((2*b)+(-a+d)*t+(2*a-5*b+4*d-e)*t*t+(-a+3*b-3*d+e)*t**3) for t in[q/8 for q in range(8)]]
            L=[]
            for h in range(3): L.append(tube([path[i]+V((.088*math.sin(i*.62+h*2.094)*(1-.35*i/40),-.050*math.sin(2*(i*.62+h*2.094)),0)) for i in range(38)],[.05]+[.108*(1-.35*i/38) for i in range(36)]+[.05],.8,14))
            L.append(tube([B,B+V((.02,-.05,-.08)),path[3]],[.14,.13,.11])); melt(L,m,E,.019,2); T=path[37]; put(tube([T+V((.075*math.cos(a),.075*math.sin(a),0)) for a in[i*math.pi/8 for i in range(17)]],.034),mat("own-tie",sp["accent"],.6),E); melt([lock([T,T+V((.03*x,-.02,-.14)),T+V((.05*x,.0,-.30))],.075,.8,.2,.8) for x in(-1,0,1)],m,E,.019,3)
    if k=="thin":
        G=[]
        for j_ in range(19): t=j_/18; G.append([hp(c,a,(.44-.16*ss(75,64,a if a<180 else 360-a))-(.72+.02*math.sin(a*.6))*t,.015+.075*math.sin(math.pi*min(1,.12+t*.86))**.7*ss(60,76,a if a<180 else 360-a)+.007*math.sin(a*.45+t*5)) for a in[62+236*i/120 for i in range(121)]])
        grid(G,m,E,.03)
    if k=="turban": # cloth layers that climb from above the ears to a peak over the forehead
        t=mat("turban"+sp["cloth"],sp["cloth"],.88,sheen=.35,bump=.2,scale=420); t2=wv("under",mixh(sp["cloth"],"#FF9E2C" if lum(sp["cloth"])<.62 else "#8A2B2B",.72))
        grid([[hp(c,a,.40+.30*ss(38,0,abs(a))+(dz),.040) for a in range(-40,41,4)] for dz in(-.05,.06,.18,.30)],t2,E,.02)
        put(solid([(Z*.55,X*.90,Y*.80,.12,0),(Z*.95,X+.09,Y+.08,.09,0),(Z*1.25,X*.92,Y*.96,.05,0),(Z*1.50,X*.56,Y*.64,.02,0),(Z*1.60,X*.10,Y*.12,.0,0)],Z*.60,Z*1.595,0,64,44),t,E)
        def fold(q,i,n=8):
            u=i/(n-1); rows=[]; G=X+.165-.06*u*u; D=Y+.215-.07*u*u; za=Z*(.13+.125*i); zf=Z*(.80+.115*i); hgt=Z*.25
            for a in range(-16,176,6):
                f=max(0,1-abs(a)/112)**1.25; mid=za+(zf-za)*f-Z*.16*ss(105,176,a); shrink=lambda z:math.sqrt(max(.05,1-max(0,(z/Z-.80)/.95)**2.2)); row=[]
                for s in range(9): v=s/8; z=mid+hgt*(v-.5); b=.052*math.sin(math.pi*v)**.6-.020*v; row.append(V((q*(G*shrink(z)+b)*math.sin(rad(a)),.07-(D*shrink(z)+b+(.012 if q>0 else 0))*math.cos(rad(a)),z)))
                rows.append(row)
            return grid(rows if q<0 else [r[::-1] for r in rows],t,E,.022)
        for i in range(8): fold(-1,i); fold(1,i)
    if k=="scarf":
        t=wv("scarf",sp["cloth"]); L=[]
        for j_ in range(61):
            z=j_/60; row=[]
            for i in range(121):
                a=-180+3*i; e=.66-.10*ss(0,35,abs(a))-1.80*ss(34,60,abs(a)); h=1-(1-e)*z; f=hp(c,a,max(h,-.15),.07+.03*math.sin(z*7+a*.05)*z); f.z=Z*h; f.x*=1-.16*ss(-.4,-1.2,h); row.append(f)
            L.append(row)
        grid(L,t,E,.05); put(tube([(0,.02,-Z*1.25),(0,.0,-Z*.98),(0,.02,-Z*.70)],[X*.86,X*.74,X*.66]),t,E); [put(tube([V((X*(1.02-.02*i)*math.sin(rad(a)),-(Y*1.0+.05*i)*math.cos(rad(a))+.06,-Z*(.98+.10*i)-.13*math.cos(rad(a+i*40)))) for a in range(-180,181,20)],.13-.01*i,.7),t,E) for i in range(3)]
def do_beard(c,E,sp):
    k=sp.get("beard"); m=mat("beard"+sp.get("bc",sp["hc"]),sp.get("bc",sp["hc"]),.62,sheen=.3)
    if k in("full","short"):
        up=lambda a:-.70+.24*ss(12,34,abs(a))+.56*ss(40,86,abs(a)); g=.10 if k=="full" else .045; L=[]
        for j in range(25): t=j/24; L.append([hp(c,a,up(a)+(-.985-up(a))*t,(.012+g*ss(0,.35,t)*(1-.5*ss(60,92,abs(a))))+.010*math.sin(a*.55+t*3)) +V((0,-.02,-g*1.0*t*(1-abs(a)/110))) for a in[-92+184*i/60 for i in range(61)]])
        grid(L,m,E,.03)
    if k in("full","short","tache"):
        b=1.25 if k=="tache" else 1; [put(tube([skull(c,q*.012,-.262,.03),skull(c,q*.09,-.272,.05),skull(c,q*.175,-.300,.040),skull(c,q*.250,-.330 if k!="tache" else -.245,.02)],[.030*b,.044*b,.034*b,.010]),m,E) for q in(-1,1)]
# ---------- the head that stays ----------
def do_head(c,E,sp):
    w=sp["w"]; sk=mat("skin"+sp["skin"],sp["skin"],.55,sss=.20); n,nw=sp["nose"],sp["nw"]; X,Y,Z=c["h"]; gap=sp["gap"]
    fuse([egg(c,sk,E),tube([skull(c,0,.03,-.05),skull(c,0,-.075,.012*n),skull(c,0,-.155,.052*n)],[.045,.055*nw,.068*nw])]+[ball((q*X*.985,.07,-.07),(.070,.145,.185),rot=(0,0,q*20)) for q in(-1,1)],blush(c,sp,sk),.022,7,.5,E)
    if sp["old"]:
        for q in(-1,1): line(c,[(q*(gap-.09),-.115),(q*gap,-.140),(q*(gap+.09),-.115)],[.004,.013,.004],sk,E,.002); line(c,[(q*.215,-.215),(q*.275,-.305),(q*.280,-.385)],[.004,.013,.004],sk,E,.004)
    if "bindi" in sp: put(ball(skull(c,0,.255,.004),(.026,.012,.026)),mat("own-bindi",sp["bindi"],.4),E)
    if "ears" in sp and sp["hair"]!="scarf":
        g=mat("own-gold","#E3B65C",.22,metal=1)
        for q in(-1,1): put(ball((q*(X+.035),-.01,-.27),.040),g,E); sp["ears"]=="drop" and put(tube([(q*(X+.035),-.01,-.31),(q*(X+.035),-.01,-.40)],[.028,.060]),g,E)
    if sp["glasses"]:
        fr=mat("frame"+sp["frame"],sp["frame"],.28,coat=.8); e={"round":1,"square":.55}[sp["glasses"]]
        for q in(-1,1): put(tube([skull(c,q*gap+.190*sgn(math.cos(a),e),.025+.175*sgn(math.sin(a),e),.085) for a in[i*math.pi/16 for i in range(33)]],.018,res=12),fr,E); put(tube([skull(c,q*(gap+.190),.08,.08),V((q*(X+.03),-.25,.07)),V((q*(X+.045),.12,.04))],.016,res=12),fr,E)
        put(tube([skull(c,-gap+.185,.07,.085),skull(c,0,.09,.095),skull(c,gap-.185,.07,.085)],.016,res=12),fr,E)
    if "pencil" in sp["L"]: put(tube([(X*.86,-.42,.16),(X*1.06,.12,.22)],.030),mat("own-pencil","#FF6B3D",.4),E)
# ---------- the face of this moment ----------
FACE={ # brow inside, middle, outside | mouth curve, width, open | eye size | how far the lid is down
 "calm":(.285,.312,.262,.55,.155,0,1.0,0),"happy":(.305,.345,.278,1.0,.190,.62,1.0,0),"proud":(.292,.330,.285,.95,.180,0,1.0,.20),"worried":(.352,.318,.232,-.42,.110,0,1.02,0),"sad":(.348,.300,.205,-.80,.125,0,.95,.16),"angry":(.188,.262,.300,-.62,.130,0,.98,.10),"shocked":(.385,.420,.338,.0,.080,.85,1.14,0),"tired":(.300,.292,.215,-.22,.120,0,.97,.44)}
def do_face(c,E,sp,F,say=0,blink=0,see=(0,0)):
    w=sp["w"]; bi,bm,bo,cu,W,op,es,lid=F; gap=sp["gap"]; es=es*sp["es"]*1.05; dk=mat("ink","#17110F",.12,coat=1); wt=mat("own-glint","#FFFFFF",.1); br=mat("brow"+sp["bcol"],sp["bcol"],.8); lx,lz=see; shut=max(blink,0); open_=(1-shut)*(1-lid)
    for q in(-1,1):
        if open_<.34:
            d=-.012 if lid<.5 else -.02; line(c,[(q*gap-.082,.018+d),(q*gap-.030,-.012+d),(q*gap+.030,-.012+d),(q*gap+.082,.018+d)],[.008,.020,.020,.008],dk,E,.006)
        else:
            p=skull(c,q*gap+lx,.03+lz-.030*lid); put(ball(p+V((0,.020,0)),(.070*es,.040,.098*es*open_)),dk,E); put(ball(p+V((-.020,-.019,.042*open_)),.021*es*min(1,open_*1.2)),wt,E); top=.030+lz-.030*lid+.094*es*open_
            if w: line(c,[(q*gap+lx-q*.030,top),(q*gap+lx+q*.040,top-.002),(q*gap+lx+q*.108,top-.022)],[.007,.018,.006],dk,E,.014)
            elif lid>.12: line(c,[(q*gap+lx-q*.085,top-.012),(q*gap+lx,top+.006),(q*gap+lx+q*.090,top-.018)],[.006,.017,.006],dk,E,.012)
        t=sp["brow"]; dz=-.018*shut; line(c,[(q*(gap-.118),bi+dz),(q*(gap+.012),bm+dz),(q*(gap+.150),bo+dz)],[(.024 if not w else .015)*t,(.030 if not w else .021)*t,.008],br,E,.012,.6)
    z=-.385 if sp["beard"] not in("tache","full","short") else -.410; lip=mat("lip"+sp["lip"],sp["lip"],.42); o=max(op,say); oh=W<.095 and op>.3
    if o<.10:
        a=cu; n=9; xs=[-W+2*W*i/(n-1) for i in range(n)]; f=lambda x:z-.030+.082*a*(abs(x)/W)**1.8-.022*a*(1-(x/W)**2); line(c,[(x,f(x)) for x in xs],[.007]+[.0145]*(n-2)+[.007],mat("own-line"+sp["skin"],mixh(sp["skin"],"#4A1512",.68),.6),E,.004)
        if w: line(c,[(x*.62,f(x*.62)-.026) for x in xs[1:-1]],[.004,.016,.021,.023,.021,.016,.004],lip,E,.009)
        return
    W2=W*(1.02-.16*say) if not oh else .066+.012*o; dp=(.030+.115*o) if not oh else .10+.07*o; n=28; xs=[-W2+2*W2*i/n for i in range(n+1)]; k=max(-.5,min(1,cu)); top=(lambda x:z+.012+.055*k*(abs(x)/W2)**2+.010*o) if not oh else (lambda x:z-.02+dp*.5*math.sqrt(max(0,1-(x/W2)**2))); bot=(lambda x:top(x)-dp*max(0,1-abs(x/W2)**2.6)**.75) if not oh else (lambda x:z-.02-dp*.5*math.sqrt(max(0,1-(x/W2)**2)))
    moon=lambda a,b,push,m:grid([[skull(c,x,a(x)+(b(x)-a(x))*j/7,push) for x in xs] for j in range(8)],m,E)
    moon(top,bot,.007,mat("own-mouth","#5E1B22",.6))
    if not oh and (cu>-.1 or o>.4): moon(top,lambda x:max(bot(x),top(x)-.050*min(1,o*2)),.012,mat("own-teeth","#FFFDF8",.25,coat=.5))
    if o>.45: moon(lambda x:max(bot(x)+.001,min(top(x)-.055,bot(x)+.045*max(0,1-(x/(W2*.6))**2))),bot,.013,mat("own-tongue","#E2706B",.5))
    t=.012 if not w else .018; put(tube([skull(c,x,top(x)+.004,.008) for x in xs[::2]],[.005]+[t]*13+[.005]),lip,E); put(tube([skull(c,x,bot(x)-.004,.008) for x in xs[::2]],[.005]+[t*1.1]*13+[.005]),lip,E)
# ---------- the body ----------
HZ=1.0
def dress(c,sp):
    """Everything of the body that keeps its shape. What hangs on the trunk leans with it, the legs stand."""
    w,k,b,g,px,ux=sp["w"],sp["wear"],sp["b"],sp["belly"],sp["px"],sp["ux"]; sh=(.170 if w else .200)*(1 if w else b**.5); hip=(.156 if w else .150)*b; wa=(.112 if w else .138)*b+g*.55; SZ=1.475 if w else 1.50; skin=mat("skin"+sp["skin"],sp["skin"],.55,sss=.20); A,B,C=sp["cols"]; a_=wv("a",A); b_=wv("b",B); low=wv("low",C); s=(.90 if w else 1.0)*b**.35; before=set(bpy.data.objects)
    P=[(HZ-.16,hip*.98,.112*b+g*.15,-g*.1,px),(HZ-.02,hip,.114*b+g*.35,-g*.3,px),(HZ+.16,wa,(.090 if w else .102)*b+g*.75,-g*.55,px*.7+ux*.2),(HZ+.32,(.136 if w else .164)*b+g*.18,(.108 if w else .114)*b+g*.25,-.008-g*.2,ux*.7),(SZ-.10,sh*.93,.094*b,.002,ux),(SZ-.052,sh*.74,.083,.008,ux),(SZ-.018,sh*.47,.070,.012,ux),(SZ+.020,.064 if w else .072,.058 if w else .066,.014,ux),(SZ+.09,.050 if w else .062,.050 if w else .060,.010,ux)]; shoe=mat("shoe"+sp["shoe"],sp["shoe"],.45,coat=.15); wide=sp["leg"]
    if k!="sari":
        L=[solid(P,HZ-.085,HZ+.05,-.012,40,12)]
        for q,(fx,fy) in zip((-1,1),sp["feet"]): kn=V(((q*.080*b+px+fx)/2+q*.004,fy*.45-.022,.545)); L.append(tube([(q*.076*b+px,.004,HZ-.05),(q*.084*b+px*.9,-.004,.80),kn,(fx,fy+.012,.28),(fx,fy+.018,.06)],[.084*b,.077*b,.058*b*wide,.050*b*wide,.049*wide]))
        fuse(L,low,.009,7,.5,keep=lambda v:v.z>.098)
    for q,(fx,fy) in zip((-1,1),sp["feet"]):
        t=.18*q; dr=lambda a,z:V((fx+a*math.sin(t),fy-a*math.cos(t),z)); fuse([tube([dr(-.055,.052),dr(.02,.052),dr(.105,.038),dr(.155,.034)],[.040*s,.046*s,.044*s,.034*s]),ball(dr(-.03,.075),(.040*s,.044*s,.050))],shoe,.006,5,keep=lambda v:v.z>.012); put(tube([dr(-.066,.014),dr(.03,.014),dr(.172,.014)],[.040*s,.0455*s,.033*s],flat=.34,side=(0,0,1)),mat("own-sole"+sp["sole"],sp["sole"],.6)); put(tube([(fx,fy+.018,.06),(fx,fy+.018,.15)],.036),skin)
    if k=="sari": legs=set(bpy.data.objects)-before
    else: legs=set(bpy.data.objects)-before
    long_=a_ if k!="sari" else wv("b",B)
    # round shoulders that stay, the sleeves come out of them
    S=[]
    for q in(-1,1): S0=V((ux+q*sh*.80,.004,SZ-.088)); S1=V((ux+q*sh*.985,.004,SZ-.125)); S.append((S0,S1))
    caps=lambda:[tube([V((ux+q*sh*.45,.004,SZ-.080)),S0,S1],[x*s for x in(.050,.054,.0545)]) for q,(S0,S1) in zip((-1,1),S)]
    gold=mat("own-gold","#E3B65C",.22,metal=1); btn=mat("own-btn"+A,mixh(A,"#000000",.45),.35,coat=.5); cuff=a_
    if k in("blazer","coat"):
        in_=wv("b",sp.get("shirt2") or B); put(solid(P,HZ-.08,SZ+(.012 if w else .055),-.004),in_); lo=HZ-{"blazer":.115,"coat":.42}[k]; bt=HZ+{"blazer":.115,"coat":.10}[k]; top=SZ-.022; Q=[(lo-.01,hip*(1.05 if k!="coat" else 1.18),.120*b+g*.2,-g*.1,px)]+[p for p in P if p[0]>lo+.05]; op=.012 if k=="coat" else 0; lap=mixh(A,"#FFFFFF",.09) if lum(A)<.85 else mixh(A,"#8794B5",.10)
        xe=lambda z:(op+.006+(.070-op*.3)*((z-bt)/(top-bt)) if z>bt else op+.006+.055*((bt-z)/(bt-lo))**1.7); shellx(Q,lo,top,xe,a_,.014); [put(x,a_) for x in caps()]
        for q in(-1,1):
            n1=top-.075; piece(Q,[(bt,op+.004),(top,.074)],[(bt,op+.010),(n1-.03,.128),(n1-.001,.136),(n1,.100),(n1+.012,.104),(top,.098)],bt,top,q,wv("lap",lap),.028); zp=HZ; piece(Q,[(zp,.070),(zp+.02,.070)],[(zp,.128*b),(zp+.02,.128*b)],zp,zp+.022,q,wv("lap",mixh(A,"#000000",.10)),.026,rows=6)
        N=[(SZ-.06,.112,.090,.010,ux),(SZ-.015,.088,.076,.014,ux),(SZ+.030,.076 if w else .084,.068 if w else .078,.022,ux)]; grid([[sur(N,.95+(2*math.pi-1.9)*i/50,z,.014) for i in range(51)] for z in[SZ-.052+.085*j/16 for j in range(17)]],wv("lap",lap),None,.008)
        if op<.02 and not sp.get("tie"): [put(ball(sx(Q,.002,z,.030),(.010,.006,.010)),btn) for z in((bt-.004,) if k=="blazer" else (bt,bt-.11))]
        if k=="blazer" and sp.get("tie"): t=wv("tie",sp["tie"]); [piece(P,[(HZ+.12,0),(SZ,0)],[(HZ+.12,.030),(SZ-.04,.018),(SZ-.02,.026),(SZ,.022)],HZ+.12,SZ,q,t,.010) for q in(-1,1)]
        if not w: collar(P,SZ,ux,in_)
        cuff=in_
    elif k in("shirt","tee","hoodie","apron"):
        lo=HZ-{"shirt":.085,"tee":.07,"hoodie":.06,"apron":.075}[k]; blouse=(lambda t,z:.010+.012*ss(HZ+.12,HZ,z)*(1+.35*math.sin(t*7))) if k!="hoodie" else (lambda t,z:.020+.022*math.exp(-((z-HZ-.03)/.07)**2)); fuse([solid(P,lo,SZ-.004,0,rip=blouse)]+caps(),a_,.0075,6,.5)
        if k in("shirt","apron"):
            collar(P,SZ,ux,a_); piece(P,[(lo,-.014),(SZ,-.014)],[(lo,.014),(SZ,.014)],lo+.01,SZ-.03,1,a_,.023,.004); [put(ball(sx(P,0,z,.030),(.0075,.005,.0075)),mat("own-pearl"+B,B if k=="shirt" else "#FFFFFF",.3,coat=.6)) for z in[SZ-.075-.085*i for i in range(6 if k=="shirt" else 2)]]
        if k=="shirt": piece(P,[(SZ-.20,.055),(SZ-.12,.055)],[(SZ-.20,.118),(SZ-.12,.118)],SZ-.20,SZ-.12,1,a_,.017,.005)
        if k=="tee": put(tube([sur([(SZ-.05,.10,.080,.010,ux),(SZ+.02,.076,.068,.012,ux)],a,SZ-.012-.016*math.cos(a),.006) for a in[i*math.pi/16 for i in range(33)]],.0085),b_); cuff=b_
        if k=="hoodie":
            fuse([tube([V((ux+(.088+.006*abs(math.sin(a)))*math.sin(a),.022-(.080+.020*(math.cos(a)<0))*math.cos(a),SZ+.010-.028*math.cos(a)+.020*(math.cos(a)<0)*-math.cos(a))) for a in[i*math.pi/14 for i in range(29)]],.026),ball((ux,.105,SZ-.020),(.092,.040,.080))],a_,.0065,6); put(solid(P,lo-.035,lo+.008,.017),wv("rib",mixh(A,"#000000",.10)))
            pts=[(HZ+.015,.105),(HZ+.06,.105),(HZ+.13,.060)]; [piece(P,[(HZ+.015,0),(HZ+.13,0)],pts,HZ+.015,HZ+.13,q,wv("pk",mixh(A,"#000000",.05)),.034,.006) for q in(-1,1)]
            for q in(-1,1): put(tube([sx(P,ux+q*.030,SZ-.040,.030),sx(P,ux+q*.036,SZ-.10,.030),sx(P,ux+q*.034,SZ-.165-.02*q,.028)],.0045,res=10),b_)
        if k=="apron": # one cut piece: a bib that widens to the waist and falls over the legs
            Q=[(.55,hip*1.10,.135*b+g*.3,-g*.3,px),(HZ-.18,hip*1.06,.125*b+g*.35,-g*.3,px)]+P[1:]; ang=lambda z:.62+.78*ss(HZ+.26,HZ+.10,z); grid([[sur(Q,-ang(z)+2*ang(z)*i/40,z,.030) for i in range(41)] for z in[.62+(SZ-.17-.62)*j/60 for j in range(61)]],b_,None,.007)
            for q in(-1,1): put(tube([sur(Q,q*.55,SZ-.175,.038),sur(P,q*.72,SZ-.075,.032),sur([(SZ-.05,.10,.080,.010,ux),(SZ+.02,.078,.070,.012,ux)],q*1.35,SZ-.005,.018)],.0095,.5),b_)
            put(tube([sur(Q,a,HZ+.10,.034) for a in[-1.42+2.84*i/20 for i in range(21)]],.0085,.6),wv("hem",mixh(B,"#000000",.14))); piece(Q,[(HZ-.06,0),(HZ+.05,0)],[(HZ-.06,.085),(HZ+.05,.085)],HZ-.06,HZ+.05,1,wv("hem",mixh(B,"#000000",.09)),.040,.004); piece(Q,[(HZ-.06,0),(HZ+.05,0)],[(HZ-.06,.085),(HZ+.05,.085)],HZ-.06,HZ+.05,-1,wv("hem",mixh(B,"#000000",.09)),.040,.004)
    elif k in("kurta","kurtaset"):
        lo=.60 if k=="kurta" else .50; Q=[(lo-.02,hip*(1.20 if k=="kurtaset" else 1.10),.132*b+g*.2,-.004,px),(HZ-.16,hip*1.05,.122*b+g*.3,-g*.2,px)]+P[1:]; fuse([solid(Q,lo,SZ-.004,0,rip=lambda t,z:.010+.010*ss(HZ,lo,z)*(1+math.sin(t*6+1)))]+caps(),a_,.0085,6,.5); put(solid([(SZ-.03,.082,.072,.012,ux),(SZ+.035,.066,.060,.014,ux)],SZ-.02,SZ+.024,.004),a_); t_=wv("trim",B); put(solid(Q,lo,lo+.030,.022),t_); cuff=t_
        piece(P,[(SZ-.21,-.017),(SZ,-.017)],[(SZ-.21,.017),(SZ,.017)],SZ-.21,SZ-.012,1,t_,.018,.005); [put(ball(sx(P,0,SZ-.05-.045*i,.026),.0065),gold) for i in range(4)]
        if k=="kurtaset": band(Q,[(.95,HZ+.05,.075),(.80,HZ+.28,.070),(.80,SZ-.085,.062),(1.5,SZ-.058,.055),(2.6,SZ-.075,.060),(3.3,HZ+.30,.075),(3.5,HZ-.10,.085)],wv("dup",mixh(B,"#FFFFFF",.12)),.026)
    elif k=="sari":
        Q=[(.02,.205,.170,0,0),(.45,.178,.145,0,px*.5),(HZ-.16,hip*1.04,.120*b+g*.3,-g*.2,px)]+P[1:]; bl=long_; fuse([solid(P,HZ+.095,SZ-.030,.006)]+caps(),bl,.0075,6,.5); put(solid(P,HZ+.05,HZ+.22,.001),skin); cuff=bl
        pl=lambda t,z:.012+.011*math.sin(t*30)*math.exp(-(t/.55)**2 if t<math.pi else -((t-2*math.pi)/.55)**2)*ss(HZ,HZ-.2,z)+.007*math.sin(t*8+z*3)*ss(HZ,.3,z); put(solid(Q,.025,HZ+.075,0,240,70,pl),a_); tr=wv("trim",mixh(B,"#FFD27A",.25)); grid([[sur(Q,2*math.pi*i/240,z,pl(2*math.pi*i/240,z)+.004) for i in range(240)] for z in[.028+.075*j/8 for j in range(9)]],tr,None,.003,closed=True)
        path=[(-1.75,HZ+.07,.10),(-.80,HZ+.12,.105),(0,HZ+.245,.100),(.62,SZ-.115,.075),(1.25,SZ-.045,.058),(2.35,SZ-.085,.075),(2.65,HZ+.22,.10),(2.70,HZ-.22,.115)]; band(Q,path,a_,.020,.007,4,.005,30,90)
    X_=sp["L"]
    if "lanyard" in X_: put(tube([sur(P,-.75,SZ-.03,.030),sx(P,ux-.03,SZ-.20,.034),sx(P,ux,SZ-.27,.036),sx(P,ux+.03,SZ-.20,.034),sur(P,.75,SZ-.03,.030)],.0045,res=8),mat("own-lan"+B,B if lum(B)<.8 else "#FF7A59",.6)); at=sx(P,ux,SZ-.315,.044); plate(at,(.030,.003,.042),mat("own-card","#FFFFFF",.4,coat=.4)); plate(at+V((0,-.004,.022)),(.022,.002,.009),mat("own-lan"+B,B if lum(B)<.8 else "#FF7A59",.6))
    if "steth" in X_: m=mat("own-st","#2B3550",.4,coat=.5); put(tube([sur(P,-.95,SZ-.035,.045),sx(P,-.075,SZ-.16,.045),sx(P,-.02,SZ-.255,.045),sx(P,.055,SZ-.17,.045),sur(P,.95,SZ-.035,.045)],.0065,res=10),m); put(tube([sx(P,-.02,SZ-.255,.046),sx(P,-.03,SZ-.32,.046)],.006),m); put(ball(sx(P,-.03,SZ-.345,.046),(.019,.008,.019)),mat("own-steel","#C9CEDA",.25,metal=1))
    if "headphones" in X_: m=mat("own-hp"+sp["accent"],sp["accent"],.4,coat=.5); put(tube([(.085*math.sin(a),-.076*math.cos(a),SZ+.028+.012*math.cos(a)) for a in[rad(35+290*i/20) for i in range(21)]],.011),m); [put(ball((q*.062,-.088,SZ-.002),(.026,.016,.034),rot=(24,0,q*28)),m) for q in(-1,1)]
    if "scarf" in X_ and k not in("kurtaset","sari"): m=wv("scf",B); N=[(SZ-.06,.115,.095,.012,ux),(SZ+.05,.085,.078,.016,ux)]; [put(tube([sur(N,a+i,SZ-.012+.022*i-.022*math.cos(a+i*.8),.014-.004*i) for a in[j*math.pi/12 for j in range(25)]],.026,.7),m) for i in range(2)]; band(P,[(.30,SZ-.05,.030),(.34,SZ-.17,.036),(.36,HZ+.18,.040)],m,.034,.007,2,.005)
    if "camera" in X_:
        have=set(bpy.data.objects); d=mat("own-cam","#1E2129",.45,coat=.3); at=sx(P,0,1.17,.060); st=mat("own-strap",sp["accent"],.7)
        for q in(-1,1): put(tube([sur(P,q*.95,SZ-.03,.020),sx(P,q*.085,SZ-.18,.026),at+V((q*.062,.01,.03))],.007,res=8),st)
        plate(at,(.062,.024,.042),d); plate(at+V((0,0,.046)),(.022,.018,.012),d); put(tube([at+V((0,-.02,-.002)),at+V((0,-.068,-.002))],[.034,.034]),mat("own-cam2","#3A3F4D",.35,coat=.4)); put(ball(at+V((0,-.098,-.002)),(.026,.006,.026)),mat("own-lens","#12326B",.08,coat=1)); c.hung=[o for o in bpy.data.objects if o not in have]
    put(tube([(ux,.016,SZ-.04),(ux,.012,SZ+.04),(ux,.004,SZ+(.050 if not w else .056)+.05)],[.066 if w else .076,.046 if w else .060*b**.3,.046 if w else .060*b**.3]),skin); up=set(bpy.data.objects)-before-legs
    for o in legs: o.parent=c.root
    for o in up:
        if not o.parent: o.parent=c.trunk; o.location=o.location-c.trunk.location
    c.S=S; c.s=s; c.SZ=SZ; c.sleeve=sp["sleeve"]; c.a_=a_ if k!="sari" else long_; c.cuff=cuff; c.skin=skin
def plate(at,r,m): return put(ball(at,r,e=.22),m)
# ---------- hands ----------
SHAPE={"rest":(.32,False),"open":(.10,False),"hold":(.42,False),"point":(1.0,True),"fist":(1.05,False)}
def hands(c):
    """Every hand once, fingers along x, back up. In a picture only one of each side is shown and put in its place."""
    c.hands={}
    for q in(-1,1):
        for n,(curl,pt) in SHAPE.items(): o=hand2((0,0,0),(1,0,0),(0,0,1),(0,-1 if q>0 else 1,0),c.skin,c.s*1.02,curl,pt); o.parent=c.trunk; o.hide_render=True; c.hands[q,n]=o
# wrist, where the elbow points, where the fingers point, where the back of the hand looks, shape. For the side q; -1 is the left of the picture.
REST=lambda q:((q*.265,-.03,.965),(q*.35,1,0),(q*.06,-.18,-1),(q,-.15,0),"rest")
HIP=lambda q:((q*.195,-.020,1.060),(q*1,.45,0),(-q*.45,-.70,-.42),(q*.35,-.35,.8),"rest")
OPEN=lambda q:((q*.310,-.215,1.300),(q*.35,.6,-1),(q*.62,-.30,.70),(q*.10,.85,-.40),"open")
ARMS={"calm":lambda q:REST(q) if q<0 else ((.150,-.190,1.135),(1,.5,-.5),(-.80,-.30,.05),(.25,-.70,.65),"rest"),"happy":OPEN,"proud":HIP,
 "worried":lambda q:((.055,-.215,1.160),(-1,.1,-.7),(.95,-.05,.12),(-.1,-.95,.25),"rest") if q<0 else ((.135,-.200,1.420),(.8,.2,-1),(-.42,.02,.90),(.60,-.70,.30),"rest"),
 "sad":lambda q:((q*.215,-.085,.955),(q*.35,1,0),(-q*.05,-.25,-1),(q,-.25,0),"rest"),"angry":lambda q:HIP(q) if q<0 else ((.290,-.270,1.330),(.8,.3,-1),(-.05,-.35,1),(.15,.95,.30),"point"),
 "shocked":lambda q:((q*.205,-.190,1.440),(q*.8,.1,-1),(-q*.18,-.02,1),(q*.80,-.45,.05),"open"),"tired":lambda q:REST(q) if q<0 else ((.165,-.225,1.600),(1,.1,-.6),(-.62,.02,.78),(.25,-.80,.50),"rest")}
SHOW=((.185,-.265,1.235),(.9,.4,-.8),(-.10,-.14,1),(.12,1,.10),"open"); CALL=((.180,-.085,1.545),(1,-.1,-.5),(-.16,.02,1),(.95,-.20,.12),"hold"); BOTH=lambda q:((q*.165,-.245,1.140),(q*1,.5,-.4),(-q*.40,-.80,.10),(q*.10,.10,-1),"open"); TALK=lambda g:((-.300,-.225,1.215+.055*g),(-.35,.6,-1),(-.55,-.45,.58+.20*g),(-.12,.82,-.42),"open")
HEAD={"calm":(0,2,0),"happy":(-3,-5,2),"proud":(-7,4,-3),"worried":(7,-6,4),"sad":(17,-5,0),"angry":(5,4,0),"shocked":(-4,0,0),"tired":(13,8,3)}
LEAN={"calm":(0,0),"happy":(-1.5,0),"proud":(-3.5,0),"worried":(3,1),"sad":(6,0),"angry":(5,0),"shocked":(-4,0),"tired":(5,2)}
TWO=("laptop","house","shop","kitchen","gift","pan")
def limb(c,q,G):
    """One arm for this picture: the sleeve is drawn, the hand is put on it."""
    W,pole,d,back_,shape=G; W=V(W); W.y-=(c.sp["belly"]*1.1+max(0,c.sp["b"]-1)*.10)*ss(.26,.14,abs(W.x))*ss(1.38,1.25,W.z); W.x+=q*max(0,c.sp["b"]-1)*.12*ss(.14,.2,abs(W.x)); S0,S1=c.S[(q+1)//2]; s=c.s; k=1 if not c.sp["w"] else .95; el,wr=elbow(S1,W-V((0,0,1.5-c.SZ)),.265*k,.245*k,V(pole)); f=(wr-el).normalized(); u=(el-S1).normalized(); r=lambda *v:[x*s for x in v]; T=c.trunk; off=V((0,0,HZ)); P=lambda L:[p-off for p in L]; up=[S0,S1,S1.lerp(el,.5),el]; res=16
    if c.sleeve=="long": put(tube(P(up+[el.lerp(wr,.5),wr-f*.004]),r(.0535,.0555,.049,.0425,.040,.0385),res=res),c.a_,T); o=cuffs(*P([wr-f*.01,wr+f*.026]),.0300*s,.0300*s,c.cuff,.005); o.parent=T; put(tube(P([wr,wr+f*.03]),r(.026,.026),res=12),c.skin,T)
    else:
        if c.sleeve=="roll": e2=el.lerp(wr,.28); put(tube(P(up+[e2]),r(.0535,.0555,.049,.0425,.0425),res=res),c.a_,T); o=cuffs(*P([e2-f*.030,e2+f*.010]),.0455*s,.0465*s,c.a_,.007)
        else: e2=S1.lerp(el,.62); put(tube(P([S0,S1,e2]),r(.0555,.0585,.0565),res=res),c.a_,T); o=cuffs(*P([e2-u*.004,e2+u*.018]),.0585*s,.0595*s,c.cuff,.006)
        o.parent=T; put(tube(P([S1.lerp(el,.35),el,el.lerp(wr,.35),wr+f*.02]),r(.043,.037,.037,.0255),res=res),c.skin,T)
    d=V(d).normalized(); b=V(back_); b=(b-d*b.dot(d)).normalized(); y=b.cross(d); at=wr+f*.030*s-off
    for (qq,n),o in c.hands.items():
        if qq==q: o.hide_render=n!=shape
    c.hands[q,shape].matrix_basis=Matrix((( d.x,y.x,b.x,at.x),(d.y,y.y,b.y,at.y),(d.z,y.z,b.z,at.z),(0,0,0,1))); return wr+f*.03*s+d*.055*s,d
def mixg(a,b,k):
    if k>=1: return b
    return tuple(tuple(x+(y-x)*k for x,y in zip(p,r)) for p,r in zip(a[:4],b[:4]))+((b if k>.45 else a)[4],)
def empty(n,parent=None): e=bpy.data.objects.new(n,None); bpy.context.collection.objects.link(e); e.parent=parent; return e
def make(name,look,loc=(0,0,0),turn=0,scale=1):
    if look.get("body"): c=TOY.make(name,look,loc,turn,scale*.92); return c
    global R_; R_=random.Random(4); sp=person(look); c=Ch(name,loc,turn,1); c.look=look; c.sp=sp; c.thing=False; c.hung=[]; c.size=scale*SC*sp["tall"]; c.trunk=empty(name+"T",c.root); c.trunk.location=(0,0,HZ); dress(c,sp); hands(c)
    h=dict(h=sp["head"],jaw=smooth_jaw(min(.95,sp["jaw"])),lean=lambda k:.03+.05*k); hs=.188 if not sp["w"] else .184; nk=.050 if not sp["w"] else .056; c.h=h; c.hs=hs; c.neck=V((sp["ux"],.004,c.SZ+nk-.012-HZ)); c.up=hs*h["h"][2]*.93+.012; c.head.parent=c.trunk; c.head.scale=(hs,)*3; c.head.location=c.neck+V((0,-.012,c.up)); do_head(h,c.head,sp); do_hair(h,c.head,sp); do_beard(h,c.head,sp)
    c.eyez=c.SZ+nk+hs*h["h"][2]*.93; c.crop=.46; c.over=.30; c.low=.70; return c
# ---------- movement: small, weighted, like people ----------
PACE=[(1.0,1.0),(.72,.80),(1.18,.95)] # how quick and how large, for each of the three studios
def act(o,t,st,shot):
    if o["c"].thing: return TOY.act(o,t,st,shot)
    A=shot["accent"]; c=o["c"]; sp=c.sp; quick,big=PACE[KIND]; now,was,dt,i=beat(o,t); first=i==0; q=1 if first else ease(dt*quick/.42); kf=1 if first else ease(dt/.24); m,m0=now["face"],was["face"]; sd=o["seed"]; talk=o["talk"]; f=int(round(t*FPS)); say=talk[min(f,len(talk)-1)] if talk else 0; soon=any(talk[max(0,f-4):f+5]) if talk else False; held=now.get("prop",""); had=was.get("prop","") if not first else held; call=now.get("call"); called=was.get("call") if not first else call
    def pose(m,pr,cl,s):
        if pr in TWO and not cl: return BOTH(s)
        if s>0 and cl: return CALL
        if s>0 and pr: return SHOW[:0]+((SHOW[0][0],SHOW[0][1],SHOW[0][2]+(.05 if m in("happy","proud") else -.03 if m in("sad","tired") else 0)),)+SHOW[1:]
        return ARMS[m](s)
    L,R=mixg(pose(m0,had,called,-1),pose(m,held,call,-1),q),mixg(pose(m0,had,called,1),pose(m,held,call,1),q); two=held in TWO and not call
    if soon and not two and m not in("angry",): g=math.sin(t*4.4*quick+sd)*big; L=mixg(L,TALK(g),.92); L=L[:4]+("open",)
    br=math.sin(t*1.9+sd); drift=lambda G,s:((G[0][0]+.004*s*math.sin(t*1.1+sd),G[0][1],G[0][2]+.004*br),)+G[1:]; L,R=drift(L,-1),drift(R,1)
    h=lerp(HEAD[m0],HEAD[m],q); lean=lerp(LEAN[m0],LEAN[m],q); hx,hy,hz=h; down=held and not call and not soon and .2<dt<1.15 and not first; hx+=-3*say+.8*math.sin(t*1.3+sd); hy+=1.1*math.sin(t*.9+sd); hz+=1.4*math.sin(t*.7+sd*2)+(2.2*math.sin(t*2.6+sd) if soon else 0); w_=ss(.2,.4,dt)*ss(1.15,.9,dt) if down else 0; hx+=9*w_; hz+=8*w_
    if m=="shocked" and not first and dt<.5: hx-=6*math.exp(-dt*8)*math.sin(dt*20)
    if m=="angry" and not first and dt<.9: hz+=4*math.exp(-dt*3)*math.sin(dt*17)
    lx,ly=lean; long_=.5 if sp["wear"] in("sari","kurta","kurtaset","coat","apron") else 1; c.trunk.rotation_euler=(rad(lx*long_*big),rad((ly+.5*math.sin(t*.8+sd))*long_),rad(.8*math.sin(t*.6+sd))); c.trunk.scale=(1,1+.010*br,1+.0022*br); R_h=Matrix.Rotation(rad(hz+o.get("face",0)),3,"Z")@Matrix.Rotation(rad(hy),3,"Y")@Matrix.Rotation(rad(hx-lx*long_*.5),3,"X"); c.head.rotation_euler=R_h.to_euler(); c.head.location=c.neck+R_h@V((0,-.012,c.up))
    x,y,z=o["at"]; c.root.location=(x,y,z); c.root.scale=(c.size,)*3; c.root.rotation_euler=(0,rad(.35*math.sin(t*.75+sd)),rad(o["turn"]+5*sp["lean"]*(o["n"]==1)))
    bl=max([0]+[max(0,1-abs(t-b)/.085) for b in o["blinks"]]); see=(.010*math.sin(t*.9+sd),0) if not down else (.030*w_,-.030*w_); F=lerp(FACE[m0],FACE[m],kf); mood=F[5]
    do_face(c.h,c.head,sp,F[:5]+((mood*.55 if soon else mood),)+F[6:],say if soon else 0,bl,see); at_l,_=limb(c,-1,L); at_r,d=limb(c,1,R)
    for x_ in c.hung: x_.hide_render=held=="camera" and not call
    if held and (first or held==had or dt>.08):
        bpy.context.view_layer.update(); M=c.root.matrix_basis@Matrix.LocRotScale(c.trunk.location,c.trunk.rotation_euler,c.trunk.scale)@Matrix.Translation((0,0,-HZ)); pop=1 if first or held==had else max(.05,ease((dt-.08)/.25)); kind=held
        if call: e_=q if not called else 1; at=at_r+V((-.030*e_,.030*e_-.030*(1-e_),.045)); rot=(0,14*e_,72*e_); s_=.40; kind="phone"
        elif two: at=(at_l+at_r)/2+V((0,-.02,.10)); s_,rot=.62*HOLD.get(held,(1,))[0],HOLD.get(held,(1,(0,0,-10)))[1]
        else: at=at_r+V((-.012,-.038,.045)); s_,rot={"phone":.46,"chat":.50,"ring":.50,"lockphone":.50,"camera":.42,"cup":.42,"key":.52}.get(held,.56),(-6,5,-8)
        prop(st,kind,M@at,(rot[0],rot[1],rot[2]+o["turn"]),s_*pop*c.size/SC*SC*.72,A,dt if not first and held!=had else dt+.6)
# ---------- rooms ----------
def slab_(c,at,r,m,rot=None): return c.blob(at,r,m,(.06,.06),rot=rot,seg=(32,18))
def rich(c,s,v):
    """The same colour, fuller: s for more colour, v for a little less light."""
    import colorsys; h,a,b=colorsys.rgb_to_hsv(*(int(c[i:i+2],16)/255 for i in(1,3,5))); return "#%02X%02X%02X"%tuple(round(255*x) for x in colorsys.hsv_to_rgb(h,min(1,a*s),b*v))
def tone(shot):
    """Wall, floor and light of the three studios: a bright one in colour, a warm one by the window, an evening one with lamps."""
    w=shot.get("wall") or "#8FB0FF"; m=shot["pal"][0] if shot.get("pal") else shot["accent"]
    v=rich(w,1.12,1); return [(v,mixh(v,m,.28),"#FFFFFF"),(rich(mixh(w,"#FFE7C2",.22),1.2,1.04 if max(int(w[i:i+2],16) for i in(1,3,5))<245 else 1),rich(w,1.5,.88),"#FFF6E6"),(mixh(mixh(w,"#1B2140",.70),m,.12),mixh(mixh(w,"#1B2140",.55),m,.35),"#FFD9A0")][KIND]
def place(shot):
    """Calm rooms with clear shapes: a wall with one shape in a second colour, a few real pieces and the things of the trade."""
    s=Ch("set"); k=shot["place"]; A=shot["accent"]; W1,W2=shot["wood"]; wall,shape_,_l=tone(shot); f1=cloth("w1",W1); f2=cloth("w2",W2); wh=hard("rw","#F7F5F0"); dk=hard("rd","#23262F"); sh=mat("shape",shape_,.9); lit=glow("glowlamp","#FFE2B0",5 if KIND==2 else 1.6)
    if k=="street": return furnish(k,A,W1,W2,shot["goods"])
    # the shape on the wall
    if KIND==0: slab_(s,(-.55,3.02,2.0),(1.05,.02,1.9),sh)
    if KIND==1: s.blob((.45,3.02,2.55),(1.25,.02,1.25),sh,(1,1))
    if KIND==2: [slab_(s,(-2.4+.30*i,3.0,2.4),(.045,.05,2.6),sh) for i in range(17)]
    def lamp(x,y,z,floor_=False):
        if floor_: s.tube([(x,y,0),(x,y,z)],.018,dk); s.blob((x,y,z+.10),(.24,.24,.17),lit,(.45,1))
        else: s.tube([(x,y,5),(x,y,z)],.010,dk); s.blob((x,y,z),(.20,.20,.15),lit,(.7,1))
    def frame(x,z,w,h,i): slab_(s,(x,2.95,z),(w,.03,h),wh); slab_(s,(x,2.915,z),(w-.05,.01,h-.05),mat("art%d"%i,mixh(A,("#FFFFFF","#FFC83D","#FF8A66")[i%3],(.35,.8,.75)[i%3]),.8)); s.blob((x-.08,2.90,z-.05),(w*.45,.008,w*.45),mat("artb%d"%i,(A,"#FFFFFF","#2B303B")[i%3],.8),(1,1))
    if k in("shop","workshop"):
        slab_(s,(0,-.95,.90),(2.4,.40,.05),f1); slab_(s,(0,-.95,.42),(2.25,.34,.44),f2)
    if k=="shop":
        for z in(1.72,2.52,3.32): slab_(s,(-1.18,2.55,z),(.80,.24,.03),f1); slab_(s,(1.18,2.55,z),(.80,.24,.03),f1); goods(s,shot["goods"],[(x,2.45,z+.03) for x in((-1.75,-1.35,-.95,-.58,.60,.98,1.38,1.75) if z!=2.52 else (-1.6,-1.1,-.68,.72,1.15,1.62))],A)
        lamp(-.35,1.2,3.75); lamp(.55,1.5,3.95)
    if k=="workshop":
        slab_(s,(-.75,2.95,2.75),(1.05,.03,.85),mat("peg",mixh(W1,"#F3E7D3",.55),.8)); st=metal("#AEB6C4",.35)
        for i,(x,kind) in enumerate(((-1.55,"spanner"),(-1.12,"scissors"),(-.68,"spanner"),(-.24,"spanner"))): prop(s,kind,(x,2.86,2.95),(0,0,0),.85,A,9)
        slab_(s,(1.10,2.55,2.35),(.72,.24,.03),f1); slab_(s,(1.10,2.55,3.15),(.72,.24,.03),f1); goods(s,shot["goods"],[(x,2.45,2.38) for x in(.62,1.05,1.48)],A); goods(s,"boxes",[(x,2.45,3.18) for x in(.70,1.12,1.52)],A); lamp(.1,1.2,3.9)
    if k=="office":
        slab_(s,(0,1.75,1.18),(1.9,.42,.035),wh if KIND!=1 else f1); [s.tube([(x,1.75,0),(x,1.75,1.16)],.03,dk) for x in(-1.7,1.7)]; goods(s,"screens",[(-1.0,1.8,1.21)],A); goods(s,"laptops",[(.95,1.7,1.21)],A); slab_(s,(1.15,2.6,2.62),(.75,.22,.03),f1); goods(s,"books",[(.75,2.55,2.65),(1.18,2.55,2.65)],A); plant(s,1.62,2.5,2.82,A); frame(-.95,3.05,.34,.44,0); frame(-.18,3.18,.26,.31,1); lamp(-1.25,1.5,3.85) if KIND else lamp(1.35,1.2,4.0)
    if k=="studio": # where pictures are taken: a paper roll, a soft box, prints on the wall
        pa=mat("roll",mixh(A,"#FFFFFF",.30),.9); slab_(s,(.10,2.85,2.1),(.92,.012,1.75),pa); s.tube([(-.95,2.8,3.86),(1.15,2.8,3.86)],.06,dk); s.tube([(-.72,1.7,0),(-.80,1.7,3.0)],.018,dk); slab_(s,(-.86,1.5,3.12),(.36,.10,.40),dk,(12,0,24)); slab_(s,(-.83,1.40,3.10),(.32,.03,.36),lit,(12,0,24)); s.tube([(.92,1.9,0),(.92,1.9,2.45)],.016,dk); s.blob((.92,1.75,2.55),(.16,.20,.16),dk,(.5,1)); s.blob((.90,1.56,2.54),(.13,.03,.13),lit,(1,1)); slab_(s,(-1.5,2.2,.55),(.35,.3,.5),f1)
    if k=="home":
        so=cloth("sofa",A if KIND!=1 else rich(mixh(A,"#FFFFFF",.08),1.05,1)); s.blob((0,1.9,1.05),(1.75,.26,.62),so,(.4,.4)); s.blob((0,1.45,.62),(1.75,.55,.30),so,(.35,.35)); [s.blob((x,1.55,1.18),(.30,.13,.27),mat("cush%d"%i,("#FFC83D","#F7F5F0")[i],.9),(.45,.55),rot=(-14,0,(12,-10)[i])) for i,x in enumerate((-1.15,1.1))]; window(s,.80,3.0,.62,.80); frame(-.95,3.05,.30,.38,2); lamp(-1.68,2.3,2.75,True); plant(s,1.72,2.3,1.5,"#E9E2D2")
    return s
def glow(n,col,power):
    m=mat(n,col,.6); p=next(x for x in m.node_tree.nodes if x.type=="BSDF_PRINCIPLED"); p.inputs["Emission Color"].default_value=lin(col); p.inputs["Emission Strength"].default_value=power; return m
def curve(v):
    """Darker shadows and clear highlights, so the colours stay full."""
    v.use_curve_mapping=True; m=v.curve_mapping; c=m.curves[3]; c.points.new(.05,.036); c.points.new(.25,.245); c.points.new(.6,.635); m.update()
def light(shot,w,h):
    sc=bpy.context.scene; R=sc.render; R.engine="BLENDER_EEVEE"; e=sc.eevee; e.taa_render_samples=48 if "still" in shot else 16; e.use_raytracing=True; R.resolution_x=w; R.resolution_y=h; R.fps=FPS; R.use_persistent_data=True; sc.view_settings.view_transform="Standard"; sc.view_settings.look="None"; curve(sc.view_settings); R.image_settings.file_format="PNG"; R.image_settings.compression=5
    wall,_s,warm=tone(shot); wd=bpy.data.worlds.new("w"); sc.world=wd; wd.use_nodes=True; bg=next(x for x in wd.node_tree.nodes if x.type=="BACKGROUND").inputs; cut=not shot.get("wall"); bg[0].default_value=lin(mixh(wall,"#FFFFFF",(.6,.6,.25)[KIND])); bg[1].default_value=.42
    if cut: R.film_transparent=True; R.image_settings.color_mode="RGBA"
    else:
        far=2.4 if shot.get("place")=="street" else 0; U=[(-9,0),(1.9+far,0)]+[(1.9+far+1.15*math.sin(a),1.15-1.15*math.cos(a)) for a in[i*math.pi/24 for i in range(13)]]+[(3.05+far,9)]; vs=[(x,y,z) for x in(-12,12) for y,z in U]; n=len(U); put(mesh(vs,[(i,n+i,n+i+1,i+1) for i in range(n-1)]),mat("own-wall",wall,.95))
    key,fill,rim,rim2=((204,42,124,52),(212,36,120,44),(150,34,210,120))[KIND]; area((-3.0,-4.6,4.4),3.1,key,(1,.965,.92) if KIND!=1 else (1,.93,.82),(0,0,1.8)); area((4.2,-2.6,2.4),3.6,fill,(.80,.88,1),(0,0,1.8),shadow=False); area((2.4,1.7,3.9),1.3,rim,(1,.96,.90) if KIND!=2 else (.74,.84,1),(0,0,2.1)); area((-2.3,1.6,3.2),1.1,rim2,(1,.95,.92) if KIND!=2 else (1,.78,.52),(0,0,2.0),shadow=False)
    if not cut:
        area((0,-.6,4.8),4.5,(66,72,38)[KIND],(1,.98,.95),(0,3,2.4),shadow=False)
        if KIND==1 and shot.get("place") not in("street",): # the sun through a window falls on the wall
            for i in range(2):
                for j in range(3): d=(-.95+i*.62,2.8+j*.52); o=mesh([(d[0]+x+.32*z,3.035,d[1]+z) for x,z in((0,0),(.54,0),(.54,.44),(0,.44))],[(0,1,2,3)]); put(o,mat("own-sun",mixh(wall,"#FFF9EC",.62),.95))
        if KIND==2: area((-1.4,2.2,4.6),.6,46,(1,.74,.44),(-1.0,3,1.6),shadow=False); area((1.6,2.2,4.6),.6,46,(1,.74,.44),(1.3,3,1.6),shadow=False)
    c=bpy.data.cameras.new("c"); q=bpy.data.objects.new("c",c); bpy.context.collection.objects.link(q); sc.camera=q; return q
def view(cam,shot,people_,c,t):
    """Framed like a filmed talk: from the hips, from the chest, or both people. The camera breathes a little."""
    who=people_[c["who"]] if c["who"]>=0 and len(people_)>c["who"] else None; lens=lambda h:36*9/h; dt=t-c["t"]; push=.985**min(dt,4)
    if who is None: ez=max(o["c"].eyez*o["c"].size for o in people_); aim(cam,(.35*math.sin(shot["seed"]*2.4),-9,ez-.05),(0,0,ez-.64),lens(3.45*push)); return
    x=who["at"][0]; ez=who["c"].eyez*who["c"].size; near=c["near"]; b=beat(who,t)[0]; holds=b.get("prop") and not b.get("call"); side=(1 if c["who"]==0 else -1)*.55 if len(people_)>1 else 1.1*math.sin(shot["seed"]*2.4+c["t"])
    if who["c"].thing: return TOY.view(cam,shot,people_,c,t)
    h=(1.95 if holds else 1.86) if near else 2.75; aim(cam,(x+side,-9,ez+.04),(x,0,ez-(.30 if near else .62)*(h/(1.86 if near else 2.75))),lens(h*push))
