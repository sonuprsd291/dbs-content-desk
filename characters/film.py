"""Films scenes and portraits from a list. Run by Blender: film.py list.json [part/parts]"""
import sys,os,json; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from people import *; import kit,people
FPS=12 # like stop-motion: the characters step, the slow camera move is added smoothly in the video
def area(loc,size,power,col=(1,1,1),to=(0,0,1.6)):
    L=bpy.data.lights.new("a","AREA"); L.size=size; L.energy=power; L.color=col; q=bpy.data.objects.new("a",L); bpy.context.collection.objects.link(q); q.location=loc; q.rotation_euler=(V(to)-V(loc)).to_track_quat("-Z","Y").to_euler()
def studio(bg,w,h):
    """Light, camera and, unless the picture is cut out, one curved wall."""
    sc=bpy.context.scene; R=sc.render; R.engine="BLENDER_EEVEE"; sc.eevee.taa_render_samples=16; sc.eevee.use_raytracing=True; R.resolution_x=w; R.resolution_y=h; R.fps=FPS; R.use_persistent_data=True; sc.view_settings.view_transform="Standard"; sc.view_settings.look="None"; R.image_settings.file_format="PNG"; R.image_settings.compression=5
    wd=bpy.data.worlds.new("w"); sc.world=wd; wd.use_nodes=True; b=next(x for x in wd.node_tree.nodes if x.type=="BACKGROUND"); b.inputs[0].default_value=(.75,.83,1,1); b.inputs[1].default_value=.42
    if bg:
        N=20; pr=[(-20,0)]+[(5+3*math.sin(math.pi/2*k/N),3-3*math.cos(math.pi/2*k/N)) for k in range(N+1)]+[(8,30)]; vs=[(x,y,z) for x in(-30,30) for y,z in pr]; n=len(pr); me=bpy.data.meshes.new("bg"); me.from_pydata(vs,[],[(i,i+1,n+i+1,n+i) for i in range(n-1)]); o=bpy.data.objects.new("bg",me); bpy.context.collection.objects.link(o); me.materials.append(mat("bg",bg,.85)); [setattr(p,"use_smooth",True) for p in me.polygons]
    else: R.film_transparent=True; R.image_settings.color_mode="RGBA"
    area((-4.5,-5.5,6.2),3.6,620,(1,.95,.88)); area((5.5,-4,3.2),5,170,(.8,.88,1)); area((3.6,4,5.4),2.4,520,(.85,.93,1)); area((-4.5,3.6,4),2.2,300,(1,.9,.8))
    c=bpy.data.cameras.new("c"); q=bpy.data.objects.new("c",c); bpy.context.collection.objects.link(q); sc.camera=q; return q
def aim(cam,at,to,lens): cam.location=at; cam.rotation_euler=(V(to)-V(at)).to_track_quat("-Z","Y").to_euler(); cam.data.lens=lens
# ---------- places ----------
def box(c,at,r,m,e=.18,rot=None): return c.blob(at,r,m,(e,e),rot=rot)
def goods(c,kind,spots,A):
    """The things of the trade on a shelf. spots: x, y and the height they stand on."""
    pal=["#FF7A5C","#F6F4EE","#FFC83D",A,"#7CC6A4"]
    for i,(x,y,z) in enumerate(spots):
        q=pal[i%5]; m=hard("g%d"%(i%5),q); w=hard("gw","#F6F4EE")
        if kind=="bottles": b=glass("#5CC4EE",.3,.06); c.blob((x,y,z+.19),(.09,.09,.19),b,(.4,1)); c.blob((x,y,z+.42),(.05,.05,.05),hard("gc",A),(.3,1)); c.blob((x,y,z+.18),(.094,.094,.06),w,(.3,1))
        elif kind=="soap": box(c,(x,y,z+.09),(.15,.10,.09),m,.4); box(c,(x,y,z+.25),(.13,.09,.07),hard("g%d"%((i+2)%5),pal[(i+2)%5]),.4) if i%2 else None
        elif kind=="laptops": box(c,(x,y,z+.02),(.17,.14,.02),hard("gl","#C9CEDA"),.2); box(c,(x,y+.13,z+.17),(.17,.015,.13),hard("gd","#23262F"),.15,rot=(-12,0,0)); box(c,(x,y+.108,z+.17),(.15,.012,.11),mat("gs",A,.3),.1,rot=(-12,0,0))
        elif kind=="perfume": box(c,(x,y,z+.14),(.10,.07,.14),glass(["#F09A4A","#E98BA6","#B7A3F2"][i%3],.3,.06),.3); c.blob((x,y,z+.33),(.05,.05,.05),metal("#E7B24A"),(.3,1))
        elif kind=="food": c.blob((x,y,z+.14),(.14,.14,.14),m,(.6,1)); c.blob((x,y,z+.28),(.12,.12,.03),hard("gw","#F6F4EE"),(.4,1))
        elif kind=="books": [box(c,(x-.10+.075*j,y,z+.19+.02*((i+j)%3)),(.033,.13,.19+.02*((i+j)%3)),hard("g%d"%((i+j)%5),pal[(i+j)%5]),.15) for j in range(4)]
        elif kind=="plants": c.blob((x,y,z+.10),(.11,.11,.10),m,(.4,1)); [c.blob((x+math.sin(a)*.14,y,z+.28+math.cos(a)*.10),(.05,.03,.14),mat("gg","#4FA957",.5,coat=.3),rot=(0,math.degrees(a),0)) for a in(-.7,0,.7)]
        elif kind=="screens": box(c,(x,y,z+.22),(.19,.03,.13),hard("gd","#23262F"),.2); box(c,(x,y-.03,z+.22),(.17,.01,.11),mat("gs%d"%(i%5),q,.3),.15); box(c,(x,y,z+.05),(.03,.03,.06),hard("gl","#C9CEDA"))
        elif kind=="tools": box(c,(x,y,z+.12),(.17,.11,.12),m,.25); c.tube([(x-.08,y,z+.24),(x-.06,y,z+.33),(x+.06,y,z+.33),(x+.08,y,z+.24)],.02,hard("gd","#23262F"))
        else: box(c,(x,y,z+.13),(.16,.13,.13),m,.2); box(c,(x,y-.125,z+.13),(.035,.012,.13),w,.2)
def window(c,x,z,w=.62,h=.72):
    f=hard("fr","#F7F1E6"); box(c,(x,3.0,z),(w,.05,h),f,.12); box(c,(x,2.94,z),(w-.09,.03,h-.09),mat("sky","#BFE6FF",.4),.1); box(c,(x,2.9,z),(.025,.03,h-.09),f); box(c,(x,2.9,z),(w-.09,.03,.025),f)
def plant(c,x,y,z,A):
    c.blob((x,y,z),(.20,.20,.20),hard("pt",A),(.4,1))
    for t,s in((-48,.8),(-22,1.05),(4,1.2),(30,1),(55,.75)): r=math.radians(t); c.blob((x+math.sin(r)*.42*s,y,z+.18+math.cos(r)*.42*s),(.10*s,.04,.34*s),mat("leaf","#3E9B4F",.5,coat=.3),rot=(0,t,0))
def place(kind,A,W1,W2,things):
    """Shop, office, home, street or workshop, with the things of this trade in it."""
    s=Ch("set"); w1=cloth("w1",W1); w2=cloth("w2",W2); f=lambda x,y,z:(x,y,z)
    if kind in("workshop","shop"): box(s,(0,-.95,.90),(2.4,.42,.07),w1); box(s,(0,-.95,.42),(2.2,.34,.44),w2)
    if kind=="workshop":
        for x in(-1.2,1.2): box(s,(x,1.5,3.35),(.55,.22,.04),w1)
        goods(s,things,[(x,1.42,3.39) for x in(-1.55,-1.2,-.85)],A)
        for i,(x,h) in enumerate(((.86,.36),(1.0,.44),(1.14,.32),(1.32,.40))): box(s,(x,1.45,3.39+h),(.05,.16,h),cloth("pl%d"%i,("#E0AE72","#B97A45","#F0CB94","#C98B4E")[i]),.2)
        for x in(-1.25,1.28): s.tube([(x,1.75,2.75),(x,1.72,2.35)],.035,w2); box(s,(x,1.70,2.78),(.17,.06,.065) if x<0 else (.06,.05,.16),metal("#B9C0CE",.3),.4)
    if kind=="shop":
        for z in(3.30,2.42): box(s,(-1.25,1.5,z),(.62,.22,.04),w1); box(s,(1.25,1.5,z),(.62,.22,.04),w1); goods(s,things,[(x,1.42,z+.04) for x in((-1.65,-1.25,-.9,.9,1.25,1.65) if z>3 else (-1.6,-1.2,1.2,1.6))],A)
        for i in range(9): c_=hard("aw",A) if i%2 else hard("aw2","#FFFFFF"); box(s,(-2.0+.5*i,1.2,4.25),(.25,.5,.10),c_,.3,rot=(24,0,0)); s.blob((-2.0+.5*i,.76,4.03),(.25,.06,.13),c_,(.5,1))
    if kind=="office":
        box(s,(0,-.95,.90),(2.4,.42,.06),hard("desk","#F4F1EA")); box(s,(0,-.95,.42),(2.25,.34,.44),hard("panel","#DDE3F0")); window(s,1.05,3.3); plant(s,-1.5,1.6,2.0,A); box(s,(-1.5,1.6,1.65),(.32,.3,.18),w1)
        box(s,(-1.0,2.9,3.55),(.55,.04,.38),hard("bd","#FFFFFF"),.12); [box(s,(-1.35+.23*i,2.84,3.32+.05*i),(.07,.02,.08+.05*i),hard("ch",A if i%2 else "#FFC83D"),.2) for i in range(4)]
        goods(s,"laptops",[(-1.25,-1.0,.96)],A)
    if kind=="home":
        sofa=cloth("sofa",A); box(s,(0,1.0,.9),(2.3,.3,.95),sofa,.35); box(s,(0,.5,.55),(2.3,.55,.35),sofa,.35); window(s,.95,3.35); plant(s,-1.18,1.6,2.02,"#FF8A5C"); s.tube([(1.75,1.7,1.4),(1.75,1.7,2.9)],.03,w2); s.blob((1.75,1.7,3.05),(.30,.30,.22),mat("lamp","#FFF1CC",.8),(.5,1))
    if kind=="street":
        for i,(x,w,h) in enumerate(((-1.9,.7,2.3),(-.75,.5,1.75),(.55,.55,2.0),(1.75,.65,2.6))):
            box(s,(x,4+.2*(i%2),h),(w,.4,h),cloth("b%d"%i,(W1,"#F2C9A0",W2,"#E9E2D2")[i]),.08); [box(s,(x+dx,3.55+.2*(i%2),h*2-.5-.62*j),(.13,.05,.17),mat("wn","#FFE9A8" if (i+j)%2 else "#CDE8FA",.4),.12) for dx in(-.24,.24) for j in range(4) if h*2-.5-.62*j>.4]
        s.blob((1.2,4.6,5.2),(.35,.1,.35),mat("sun","#FFD75E",.6)); s.tube([(-1.45,1.2,0),(-1.45,1.2,3.6),(-1.2,1.1,3.9),(-.95,1.0,3.9)],.05,hard("post","#3A4152")); s.blob((-.9,1.0,3.84),(.16,.12,.07),mat("lp","#FFF1CC",.5))
    return s
# ---------- things in the hand ----------
def turned(at,rot,s): R=Matrix.Rotation(math.radians(rot[2]),3,'Z')@Matrix.Rotation(math.radians(rot[1]),3,'Y')@Matrix.Rotation(math.radians(rot[0]),3,'X'); return lambda x,y,z:V(at)+R@(V((x,y,z))*s)
def prop(c,kind,at,rot,s,A,t):
    p=turned(at,rot,s); B=lambda q,r,m,e=.25:c.blob(p(*q),tuple(v*s for v in r),m,(e,e),rot=rot); T=lambda pts,r,m:c.tube([p(*q) for q in pts],[v*s for v in r] if isinstance(r,list) else r*s,m); row=mat("row","#B9C6DE",.5); wh=mat("paper","#FFFFFF",.6); red=mat("lock","#E5322D",.35,coat=.6); green=mat("head","#16A05D",.5); acc=mat("acc",A,.4,coat=.3); gold=metal("#F3BE4B")
    grow=lambda i:max(.02,back((t-.25-.09*i)/.3))
    if kind in("phone","ring","chat","lockphone"):
        B((0,0,0),(.135,.024,.245),mat("phone","#17181F",.25,coat=1)); B((0,-.022,0),(.122,.006,.228),mat("scr","#FFFFFF",.4),.2)
        if kind=="ring": B((0,-.03,.02),(.055,.006,.055),green,1); [T([((.17+.05*i)*math.cos(a),0,.02+(.17+.05*i)*1.5*math.sin(a)) for a in(-.5,0,.5)],.014,mat("rg","#FFFFFF",.3)) or T([(-(.17+.05*i)*math.cos(a),0,.02+(.17+.05*i)*1.5*math.sin(a)) for a in(-.5,0,.5)],.014,mat("rg","#FFFFFF",.3)) for i in range(2) if math.sin(t*14-i)>0]
        else:
            B((0,-.03,.18),(.108,.004,.028),green if kind!="phone" else acc)
            for i in range(4): k=grow(i); B((-.03+.05*(i%2),-.03,.10-.075*i),(.07*k,.004,.022),row if i%2 else acc,.5)
        if kind=="lockphone": k=max(.02,back((t-.3)/.3)); lockit(c,p,k*1.05*s,red,rot,(0,-.10,-.03),s)
    elif kind=="laptop":
        B((0,.02,-.16),(.30,.20,.018),metal("#C9CEDA",.35)); B((0,.20,.05),(.30,.018,.20),mat("ld","#23262F",.4)); B((0,.178,.05),(.275,.008,.175),mat("scr","#FFFFFF",.4),.15); B((0,.168,.17),(.275,.006,.035),acc,.2)
        for i in range(3): k=grow(i); B((-.16+.16*i,.166,-.06+.03*i),(.05,.006,(.05+.03*i)*k),acc if i==2 else row,.2)
    elif kind in("paper","form","report"):
        B((0,0,0),(.20,.012,.27),wh,.15); B((0,-.014,.19),(.15,.006,.035),green if kind=="report" else acc,.3); [B((-.03*(i%2),-.014,.10-.075*i),((.15-.03*(i%2))*grow(i),.005,.014),row,.4) for i in range(4)]
    elif kind=="mail": B((0,0,0),(.27,.02,.18),wh,.2); T([(-.25,-.02,.15),(0,-.035,-.02),(.25,-.02,.15)],.013,row); B((0,-.03,-.01),(.045,.02,.045),red,1)
    elif kind=="book": B((0,0,0),(.21,.05,.26),mat("cover",A,.7,bump=.4,scale=20),.15); B((.015,0,0),(.205,.036,.245),wh,.1); B((0,-.052,.09),(.13,.004,.045),wh,.3); T([(-.17,-.055,.24),(-.17,-.055,-.24)],.012,gold)
    elif kind=="key": T([(.11*math.cos(a*math.pi/7),0,.20+.11*math.sin(a*math.pi/7)) for a in range(15)],.034,gold); T([(0,0,.09),(0,0,-.28)],.033,gold); T([(0,0,-.24),(.10,0,-.24)],.03,gold); T([(0,0,-.15),(.075,0,-.15)],.03,gold)
    elif kind=="lock": lockit(c,p,s*2.0,red,rot,(0,0,-.05),s)
    elif kind=="money": [B((.02*i,.02*i,-.03*i),(.24,.012,.13),green if i%2 else mat("n2","#47C287",.5),.15) for i in range(3)]; B((0,-.016,0),(.055,.006,.055),wh,1)
    elif kind in("house","shop"):
        B((0,0,-.05),(.24,.17,.17),wh,.15); B((-.09,-.17,-.10),(.055,.01,.12),mat("door","#8A5530",.6),.2); B((.09,-.17,-.02),(.06,.01,.055),mat("wn2","#8FD2F5",.3),.15)
        if kind=="house": [c.blob(p(q*.13,0,.20),(.19*s,.21*s,.03*s),red,(.3,.3),rot=(rot[0],rot[1]+q*38,rot[2])) for q in(-1,1)]
        else: [B((-.20+.10*i,-.10,.16),(.05,.15,.05),acc if i%2 else wh,.4) for i in range(5)]
    elif kind=="kitchen":
        X=lambda q,r,m,e=.15:B(q,r,m,e); w=mat("kw","#FFF8EC",.5); X((0,0,-.16),(.30,.12,.13),acc); X((0,-.01,-.02),(.32,.135,.02),w); X((0,.07,.27),(.30,.055,.10),acc); X((0,.11,.10),(.30,.013,.14),w); [X((x+.05,-.125,-.12),(.009,.009,.03),gold) for x in(-.2,0,.2)]; T([(.10,.05,0),(.10,.05,.11),(.10,-.02,.12),(.10,-.04,.08)],.013,gold)
    elif kind=="bottle": b=glass("#5CC4EE",.3,.06); B((0,0,0),(.10,.10,.23),b,.45); B((0,-.0,-.02),(.105,.105,.07),wh,.4); B((0,0,.27),(.055,.055,.05),acc,.3)
    elif kind=="gift": B((0,0,0),(.21,.17,.17),wh,.15); B((0,-.01,0),(.04,.175,.175),acc,.15); B((0,-.01,.0),(.215,.175,.035),acc,.15); T([(0,0,.17),(-.10,0,.28),(-.02,0,.19),(.10,0,.28),(0,0,.17)],.022,acc)
    elif kind=="mega": T([(-.20,0,0),(-.05,0,0)],.07,wh); [B((-.04+.06*i,0,0),(.045,.07+.045*i,.07+.045*i),acc,.9) for i in range(5)]; T([(-.10,0,-.05),(-.08,0,-.20)],.03,acc)
    elif kind=="cup": B((0,0,0),(.12,.12,.14),acc,.4); T([(.11,0,.06),(.19,0,.03),(.18,0,-.06),(.10,0,-.07)],.022,acc); B((0,0,.135),(.105,.105,.012),mat("tea","#8A4B24",.2),.6)
    elif kind=="clock": B((0,0,0),(.21,.05,.21),acc,1); B((0,-.035,0),(.17,.03,.17),wh,1); T([(0,-.07,.11),(0,-.07,0),(.08,-.07,-.02)],.014,mat("ink","#1A1A1A",.5))
    elif kind=="star": B((0,0,0),(.07,.05,.07),gold,1); [T([(0,0,0),(.21*math.sin(a),0,.21*math.cos(a))],[.13,.035],gold) for a in[2*math.pi*i/5 for i in range(5)]]
    elif kind=="chart": B((0,.02,0),(.25,.015,.20),wh,.15); [B((-.15+.10*i,-.01,-.13+(.05+.035*i)*grow(i)),(.033,.02,(.05+.035*i)*grow(i)),acc if i==3 else green,.2) for i in range(4)]
def lockit(c,p,k,red,rot,o,s):
    x,y,z=o; k_=k/s; c.blob(p(x,y,z),(.085*k,.035*k,.068*k),red,(.35,.35),rot=rot); c.tube([p(x+a*k_,y,z+b*k_) for a,b in((-.05,.05),(-.048,.10),(0,.142),(.048,.10),(.05,.05))],.015*k,metal("#D9DEE8")); c.blob(p(x,y-.036*k_,z),(.014*k,.008*k,.022*k),mat("hole","#5A0F0D",.5),rot=rot)
HOLD={"laptop":(1.0,(-6,0,-8)),"house":(1.15,(0,0,-14)),"shop":(1.15,(0,0,-14)),"kitchen":(1.15,(0,0,-10)),"gift":(1,(0,0,-14))}
# ---------- a moment of a character ----------
def beat(o,t):
    """Which moment it is, the one before and how far the change is."""
    K=o["keys"]; i=max([0]+[j for j,k in enumerate(K) if k["t"]<=t+1e-6]); return K[i],K[max(0,i-1)],t-K[i]["t"],i
def act(o,t,st,A):
    c,look=o["c"],o["look"]; kit.HR,kit.HE=c.shape; now,was,dt,i=beat(o,t); first=i==0; k=1 if first else ease(dt/.28); strong=now["face"] in("shocked","angry") and not first; talk=o["talk"]; f=int(round(t*FPS)); say=talk[min(f,len(talk)-1)] if talk else 0; soon=any(talk[max(0,f-4):f+5]) if talk else False
    P=lerp(MOOD[was["face"]],MOOD[now["face"]],k); L0,R0,h0,s0=POSE[was["face"]]; L1,R1,h1,s1=POSE[now["face"]]; q=1 if first else back(dt/.38); held=now.get("prop",""); had=was.get("prop","") if not first else held; call=now.get("call"); called=was.get("call") if not first else call
    def right(m,pr,cl,R):
        if cl: return (.86,-.26,1.86)
        if not pr: return R
        b=(.44,-.60,1.20) if pr in HOLD else (.52,-.60,1.27); return V(b)+V((0,0,.10 if m=="happy" or m=="proud" else -.05 if m in("sad","tired") else 0))
    wl=lerp(L0,L1,q); wr=lerp(right(was["face"],had,called,R0),right(now["face"],held,call,R1),q); two=held in HOLD
    if two: wl=lerp(wl,(-.02,-.62,1.18),1 if had in HOLD else q)
    if soon and not two: g=.5+.5*math.sin(t*5.2+o["seed"]); wl=lerp(wl,(-.72,-.46,1.28+.22*g),.85)
    sway=math.sin(t*1.7+o["seed"]); hx,hy,hz=lerp(h0,h1,q); hx-=5*say; hy+=1.6*sway+(2.5*math.sin(t*3.1+o["seed"]) if soon else 0); down=held and not call and not soon and dt>.15 and dt<1.0; face_=o.get("face",0)
    if down: hx+=6*k; hz+=7*k
    if strong and dt<.5: j=math.exp(-dt*7)*math.sin(dt*26); hx-=9*j; hy+=2*j if now["face"]=="shocked" else 6*j
    hop=.10*math.sin(math.pi*min(1,dt/.24)) if now["face"] in("shocked","happy") and not first and dt<.24 else 0
    c.head.rotation_euler=[math.radians(v) for v in(hx,hy,hz+face_)]; br=math.sin(t*2.6+o["seed"])*.011; sq=s0+(s1-s0)*q; c.root.scale=(c.size*(1-sq*.5),c.size,c.size*(1+br+sq)); x,y,z=o["at"]; c.root.location=(x,y,z+hop)
    bl=max([0]+[max(0,1-abs(t-b)/.085) for b in o["blinks"]]); see=(.045,-.035) if down else (.018*face_/10,0) if face_ else (0,0); see=(see[0]+.012*math.sin(t*.9+o["seed"]),see[1])
    op=say if soon else {"happy":.42,"shocked":.6}.get(now["face"],0)*k; face(c,P,look,op,bl if now["face"]!="shocked" or dt>.6 else 0,see,mz=-.245 if look.get("beard","none") in("moustache","both") else None)
    sx,sy,sz=c.sh; put=lambda v:V((v[0]*(sx/.45 if c.thing else 1)+(math.copysign(max(0,sx-.45),v[0]) if c.thing else 0),v[1],v[2]-(.42 if c.thing else 0))); arm(c,(-sx,sy,sz),put(wl),-1,c.M,c.r); hand=arm(c,(sx,sy,sz),put(wr),1,c.M,c.r)
    if held and (first or held==had or dt>.05):
        s,rot=HOLD.get(held,(1.18,(-8,6,-8))); pop=1 if first or held==had else max(.05,back((dt-.05)/.3)); at=hand+V((-.05,-.30,.26)) if not two else V((.18,-1.2,1.47)) if not c.thing else V((.34,-1.0,.62))
        if call: at=hand+V((.02,-.04,.24)); rot=(0,12,70); s=1
        M=c.root.matrix_basis; prop(st,held if not call else "phone",M@at,(rot[0],rot[1],rot[2]+o["turn"]),s*pop*c.size,A,dt if not first and held!=had else dt+.6)
def film(shot,out,w,h):
    """One shot in one unbroken take: the camera may cut, the place stays."""
    clear(); random_=lambda n:(math.sin(n*127.1+shot["seed"]*311.7)*43758.5453)%1; STYLE.update(shot["style"]); st=place(shot["place"],shot["accent"],shot["wood"][0],shot["wood"][1],shot["goods"]); people_=[]
    for i,o in enumerate(shot["people"]):
        o=dict(o); n=len(shot["people"]); x=0 if n==1 else (-.70,.70)[i]; o["at"]=(x,-.05*i,0); o["turn"]=0 if n==1 else (9,-9)[i]; o["face"]=0 if n==1 else (13,-13)[i]; o["seed"]=random_(i+1)*6; o["c"]=make("p%d"%i,o["look"],o["at"],o["turn"],o["look"].get("size",1)*(.97 if n>1 else 1)); o["shape"]=o["c"].shape; b=.7+random_(i+9)*1.6; o["blinks"]=[]
        while b<shot["n"]/FPS: o["blinks"].append(b); b+=1.7+random_(b)*1.9
        people_.append(o)
    cam=studio(shot["wall"],w,h); sc=bpy.context.scene; live=[]; keep=set(bpy.data.objects); cuts=shot["cuts"]
    def pre(s,*a):
        t=s.frame_current/FPS
        for o in [o for o in bpy.data.objects if o not in keep]: m=o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(m)
        for o in people_: act(o,t,st,shot["accent"])
        c=[c for c in cuts if c["t"]<=t+1e-6][-1]; who=people_[c["who"]] if c["who"]>=0 and len(people_)>c["who"] else None
        if who is None: aim(cam,(.5*math.sin(shot["seed"]*2.4),-9.6,2.30),(0,0,1.88),64)
        else:
            x=who["at"][0]; ez=who["c"].eyez*who["c"].size; near=c["near"]; b=beat(who,t)[0]; holds=b.get("prop") and not b.get("call"); # room under the hand for the captions
            side=(1 if c["who"]==0 else -1)*(.55 if len(people_)>1 else 1.5*math.sin(shot["seed"]*2.4+c["t"])); low=.02 if who["c"].thing else 0
            aim(cam,(x+side,-9,ez+.10),(x+(.09 if near else .04),0,ez-(.16 if near else .36)+low),(100 if holds else 113) if near else 81)
    bpy.app.handlers.frame_change_pre.append(pre); sc.frame_start=0; sc.frame_end=shot["n"]-1; sc.frame_step=shot.get("step",1); sc.render.filepath=out+"/"; os.makedirs(out,exist_ok=True); bpy.ops.render.render(animation=True)
def still(s,out):
    """One picture of one character, or of a group side by side."""
    clear(); STYLE.update(s["style"]); n=len(s["people"]); st=Ch("set")
    for i,o in enumerate(s["people"]):
        x=(i-(n-1)/2)*1.72; o=dict(o); o.update(at=(x,0,0),turn=0,seed=i*2.1,blinks=[],talk=o.get("talk",[]),keys=[{"t":0,"face":o.get("face_","happy"),"prop":o.get("prop","")}]); o.pop("face",None); o["c"]=make("p%d"%i,o["look"],o["at"],0,o["look"].get("size",1)); act(o,0,st,s["accent"])
    cam=studio(s.get("wall",""),s["w"],s["h"]); z=s.get("z",1.62); aim(cam,(0,-12,z+.35),(0,0,z),s.get("lens",70)); bpy.context.scene.render.filepath=out; bpy.ops.render.render(write_still=True)
if __name__=="__main__":
    a=sys.argv[sys.argv.index("--")+1:]; L=json.load(open(a[0])); k,n=[int(v) for v in (a[1] if len(a)>1 else "0/1").split("/")]
    for i,j in enumerate(L["jobs"]):
        if j.get("part",i%n)!=k: continue
        (still(j,j["out"]) if "still" in j else film(j,j["out"],L.get("w",720),L.get("h",1280))); print("DONE",i,flush=True)
