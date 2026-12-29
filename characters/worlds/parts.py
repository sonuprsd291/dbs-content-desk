"""World: little machines built from parts, at home inside a computer that is a city. The face is a screen of lit pixels.

The shapes, the writer of materials and the film's memory S come from the world glass; everything seen here is made in this file."""
from glass import *
import glass as gl_
GAP=.70; TURN=10; SIDE=1.74
D2=math.radians
# ---------- what the machines are made of ----------
@once("shell")
def p_shell(s,c,rough=.34,k=.10):
    """Painted housing with a clear coat: colour stays readable at night."""
    q=rgb(c); return s.done(s.bsdf(q,rough,q,s.f("ADD",k,s.f("MULTIPLY",s.edge(3.),.30)),coat=.55))
@once("alu")
def p_alu(s,c,rough=.30,k=.13):
    """Anodised metal: the colour of the skin lies in the metal itself."""
    q=rgb(c); return s.done(s.bsdf(tone(q,1.12),rough,q,s.f("ADD",k,s.f("MULTIPLY",s.edge(2.6),.34)),metal=.72,coat=.25))
@once("satin")
def p_satin(s,c):
    """Painted metal for a whole head: shows the colour of the skin as it was given."""
    q=rgb(c); return s.done(s.bsdf(tone(q,1.10),.46,mixc(q,(1,.86,.70),.10),s.f("ADD",.24,s.f("MULTIPLY",s.edge(2.6),.22)),metal=.22,coat=.30,spec=.4))
@once("dark")
def p_dark(s,c="#161B24",rough=.48,k=.10): q=rgb(c); return s.done(s.bsdf(q,rough,mixc(q,rgb(S["pal"][0]),.18),s.f("ADD",k,s.f("MULTIPLY",s.edge(2.5),.55)),spec=.45))
@once("steel")
def p_steel(s,c="#C6D0DA",rough=.24): q=rgb(c); return s.done(s.bsdf(q,rough,q,.07,metal=1.))
@once("contact")
def p_gold(s): return s.done(s.bsdf((1.,.68,.28,1),.24,(1.,.55,.18,1),.16,metal=1.))
@once("wire")
def p_wire(s,c): q=rgb(c); return s.done(s.bsdf(q,.30,q,s.f("ADD",.12,s.f("MULTIPLY",s.edge(2.4),.40)),coat=.4))
@once("led")
def p_led(s,c,k=1.5): q=rgb(c); m=max(q[:3]); return s.done(s.node("Emission",{"Color":tone(q,1/max(.3,m)),"Strength":k}).outputs[0])
@once("signal")
def p_signal(s,k=1.):
    """A light whose colour and strength the object sets for each picture."""
    i=s.node("ObjectInfo"); return s.done(s.node("Emission",{"Color":i.outputs["Color"],"Strength":s.f("MULTIPLY",i.outputs["Alpha"],k)}).outputs[0])
@once("screen")
def p_screen(s):
    """Dark glass over the pixels; a faint light of the mood behind it."""
    i=s.node("ObjectInfo"); return s.done(s.bsdf((.003,.004,.007,1),.34,i.outputs["Color"],s.f("ADD",.004,s.f("MULTIPLY",i.outputs["Alpha"],.022)),spec=.12))
@once("board")
def p_board(s,c,rough=.30,k=.10): q=rgb(c); return s.done(s.bsdf(q,rough,q,k,coat=.5))
@once("wallpaint")
def p_wall(s,c,rough=.7,k=.10): q=rgb(c); return s.done(s.bsdf(q,.72,q,k,spec=.10)) # large faces behind the people: no mirror of the lamps
@once("copperwire")
def p_copper(s): return s.done(s.bsdf((.95,.42,.20,1),.24,(1.,.32,.10,1),.14,metal=1.))
@once("pulse")
def p_pulse(s,c,hot):
    """Traces on the board: a light runs along each of them. In the points: how far along, where it starts, how bright."""
    a=s.node("SeparateColor",{"Color":s.node("VertexColor",layer_name="Col").outputs["Color"]}).outputs; t=s.node("SeparateColor",{"Color":s.node("ObjectInfo").outputs["Color"]}).outputs[0]
    u=s.f("FRACT",s.f("SUBTRACT",s.f("ADD",s.f("MULTIPLY",t,20.),a[1]),s.f("MULTIPLY",a[0],.32))); g=s.f("MULTIPLY",s.ramp(u,.80,1.0),s.ramp(u,1.0,.985)); q,h=rgb(c),rgb(hot); return s.done(s.bsdf(tone(q,.5),.35,s.mix(q,h,g),s.f("MULTIPLY",a[2],s.f("ADD",.55,s.f("MULTIPLY",g,3.2)))))
@once("label")
def p_ink(s,c="#0B0F15"): return s.done(s.bsdf(rgb(c),.6,rgb(c),.2,spec=.2))
# ---------- small parts everything is built with ----------
Y90=T(rx=90); X90=T(ry=90) # turned forms that look to the front, or to the side
def screw(q,M,r=.022,m=None): q.add(lathe([(.0001,.012),(r*.8,.012),(r,.006),(r,0)][::-1],14),m or p_steel(),M@Y90); q.add(rbox((r*.72,.0022,r*.17),.001,1),p_ink(),M@T(0,-.0125,0,0,35,0))
def helix(p0,p1,r,turns,n=13,up=None,squash=1.):
    """The line of a coil between two points; the axis may bend with a third point."""
    p0,p1=np.asarray(p0,float),np.asarray(p1,float); k=int(turns*n)+1; f=np.linspace(0,1,k); c=p0+(p1-p0)*f[:,None]; d=unit((p1-p0)[None])[0]; u=A_(1,0,0)-d*d[0]; u/=np.linalg.norm(u); v=np.cross(d,u); w=f*turns*TAU; g=np.minimum(1,np.minimum(f,1-f)*turns*2.2)
    g=np.clip(np.interp(f,(0,.5/turns,1-.5/turns,1),(.55,1,1,.55)),0,1); return c+(u*np.cos(w)[:,None]+v*np.sin(w)[:,None]*squash)*(r*g if np.isscalar(r) else np.interp(f,np.linspace(0,1,len(r)),r)*g)[:,None]
def coil(q,p0,p1,r,turns,w,m,n=13,res=7): q.add(tube(helix(p0,p1,r,turns,n),w,res),m)
def bolt(q,M,r,h,m,seg=6): q.add(lathe([(.0001,h),(r*.9,h),(r,h*.8),(r,0),(.0001,0)][::-1],seg,1,20),m,M)
def cyl(q,M,r,h,m,seg=28,b=.12): e=min(r,h)*b; q.add(lathe([(.0001,0),(r-e,0),(r,e),(r,h-e),(r-e,h),(.0001,h)],seg),m,M)
def torus(q,M,r,w,m,seg=36,res=8,flat=1.): q.add(tube([(r*math.cos(a),r*math.sin(a),0) for a in np.arange(seg)*TAU/seg],w,res,(0,0,1),flat,loop=True),m,M)
def disc(q,M,w,h,m,e=2.,bulge=0.,rings=5,seg=40): a=np.arange(seg)*TAU/seg; f=lambda v:np.sign(v)*np.abs(v)**(2/e); r=np.linspace(1,0,rings+1)[:,None]; q.add(sheet(np.stack([w*r*f(np.cos(a)),-bulge*(1-r**2)+0*a,h*r*f(np.sin(a))],-1),True),m,M)
def slab(q,M,w,h,d,m,r=.03,b=.006): q.add(plate(rrect(w,h,min(r,w*.98,h*.98),4),d,b),m,M)
def chip(q,M,w,d,h,m=None,legs=4,sides=2,mark=None):
    """A black chip on its silver legs, seen from above and the front."""
    m=m or p_dark("#12161D"); q.add(rbox((w,d,h/2),min(.02,h*.22),1),m,M@T(0,0,h/2+.02)); ST=p_steel()
    for i in range(legs):
        x=(-1+2*(i+.5)/legs)*w*.9
        for s_ in(-1,1): q.add(rbox((w*.45/legs,.030,.008),.003,1),ST,M@T(x,s_*(d+.022),.012)); q.add(rbox((w*.45/legs,.010,h*.22),.003,1),ST,M@T(x,s_*(d+.004),h*.25+.012))
    if sides>2: [q.add(rbox((.030,d*.45/legs,.008),.003,1),ST,M@T(s_*(w+.022),(-1+2*(i+.5)/legs)*d*.9,.012)) for i in range(legs) for s_ in(-1,1)]
    if mark: q.add(rbox((w*.5,d*.06,.002),.001,1),mark,M@T(-w*.2,-d*.25,h+.021)); q.add(rbox((w*.35,d*.06,.002),.001,1),mark,M@T(-w*.35,-d*.55,h+.021)); cyl(q,M@T(w*.72,-d*.62,h+.019),min(w,d)*.10,.003,mark,12)
def can(q,M,r,h,m,mark=None):
    """An electrolytic can: coloured sleeve, bare metal top with a cross."""
    q.add(lathe([(.0001,0),(r*.90,0),(r*.92,h*.05),(r*.88,h*.08),(r,h*.12),(r,h*.955),(r*.93,h*.99)],32),m,M); q.add(lathe([(r*.94,h*.985),(r*.90,h),(.0001,h)],32),p_steel(),M); [q.add(rbox((r*.30,r*.035,.003),.001,1),p_dark(),M@T(0,0,h+.001,0,0,a)@T(r*.32)) for a in(20,140,260)]
    if mark: a=np.radians(np.linspace(-118,-62,9)); q.add(sheet(np.stack([np.broadcast_to((r+.003)*np.cos(a),(2,9)),np.broadcast_to((r+.003)*np.sin(a),(2,9)),np.array([[h*.14],[h*.94]])*np.ones(9)],-1)),mark,M)
def gear(r,n=12,d=.16): a=np.arange(n*4)*TAU/(n*4); R=np.where((np.arange(n*4)//2)%2==0,r,r*(1-d)); return np.stack([R*np.cos(a),R*np.sin(a)],1)
def fins(q,M,w,d,h,n,m,shape=None):
    """A cooler: thin plates side by side on a base."""
    q.add(rbox((w,d,.016),.006,1),m,M@T(0,0,.016))
    for i in range(n): x=(-1+2*i/(n-1))*(w-.012); k=1. if shape is None else shape(x/w); q.add(rbox((min(.012,w/n*.42),d,h*k/2),.004,1),m,M@T(x,0,.024+h*k/2))
def vox(q,M,rows,mats,p=.034,d=.03,gap=.05,y=None):
    """A picture of small cubes: one letter for each cube, a dot is empty. y: how far single letters stand out."""
    h=len(rows); w=max(map(len,rows)); b=rbox((p*(.5-gap/2),d,p*(.5-gap/2)),p*.13,1)
    for j,r in enumerate(rows):
        for i,ch in enumerate(r):
            if ch in mats: q.add(b,mats[ch],M@T((i-(w-1)/2)*p,-(y or {}).get(ch,0.),((h-1)/2-j)*p))
def servo(q,a=10.,w=11.): q=np.maximum(0.,q); return 1-np.exp(-a*q)*(np.cos(w*q)+a/w*np.sin(w*q)) # fast start, exact stop, one tiny settle
def step(o,t,f,a=10.,w=11.):
    """The value f(key) at time t, driven by servos."""
    K=o["keys"]; v=np.asarray(f(K[0]),float)
    for x,y in zip(K,K[1:]):
        if t>y["t"]: v=v+(np.asarray(f(y),float)-np.asarray(f(x),float))*float(servo(t-y["t"],a,w))
    return v
def rock(o,t,f,hz=2.6,fade=3.4,late=.10):
    """What still swings after each stop: springs and antennas."""
    K=o["keys"]; v=np.asarray(f(K[0]),float)*0
    for x,y in zip(K,K[1:]):
        q=t-y["t"]-late
        if q>0: v=v+(np.asarray(f(y),float)-np.asarray(f(x),float))*math.exp(-fade*q)*math.sin(TAU*hz*q)
    return v
def look_about(t,s,every=1.9,to=lambda v:v):
    """At rest it looks about: a small turn, a pause, the next turn. Two numbers from -1 to 1."""
    k=math.floor(t/every+s); q=(t/every+s-k)*every; at=lambda i:to(A_(2*rnd(i,s*7,1)-1,2*rnd(i,s*7,2)-1)); return at(k-1)+(at(k)-at(k-1))*float(servo(q-.12,8.,9.))
# ---------- the face: 16 by 12 pixels ----------
# W eye, P pupil, B brow, M mouth, T teeth, R tongue, C cheek, G shadow under the eye; the signs have letters of their own
PIX={
 "calm":"................/..BBBB....BBBB../................/..WWWW....WWWW../.WWPPWW..WWPPWW./.WWPPWW..WWPPWW./..WWWW....WWWW../................/................/...MM......MM.../...MMMMMMMMMM.../....MMMMMMMM....",
 "happy":"..BBBB....BBBB../.BB..........BB./................/..WWWW....WWWW../.WWWWWW..WWWWWW./.WW..WW..WW..WW./CC............CC/................/..MMMMMMMMMMMM../..MTTTTTTTTTTM../...MRRRRRRRRM.../....MMMMMMMM....",
 "proud":"..........BBBBB./..BBBB....B...../................/................/.WWWWWW..WWWWWW./.WWPPWW..WWPPWW./..WPPW....WPPW../................/............MM../............MMM./...MMMMMMMMMM.../....MMMMMMM.....",
 "worried":"....BB....BB..../...BBB....BBB.../..BB........BB../..WWWW....WWWW../.WWWWWW..WWWWWW./.WWPPWW..WWPPWW./..WPPW....WPPW../................/................/...MM..MM..MM.../..MMMMMMMMMMMM../..M..MM..MM..M..",
 "sad":".....B....B...../...BBB....BBB.../..BB........BB../....WWW..WWW..../..WWWWW..WWWWW../.WWPPWW..WWPPWW./..WPPW....WPPW../................/................/....MMMMMMMM..../...MMMMMMMMMM.../...MM......MM...",
 "angry":".BB..........BB./.BBBB......BBBB./...BBBB..BBBB.../.W..BBB..BBB..W./.WWWW......WWWW./.WWPPWW..WWPPWW./..WWWW....WWWW../................/................/..MMMMMMMMMMMM../..MTMTMTMTMTMM../..MMMMMMMMMMMM..",
 "shocked":".BBBB......BBBB./................/..WWWW....WWWW../.WWWWWW..WWWWWW./.WWPPWW..WWPPWW./.WWPPWW..WWPPWW./.WWWWWW..WWWWWW./..WWWW....WWWW../.....MMMMMM...../....MM....MM..../....MM....MM..../.....MMMMMM.....",
 "tired":"................/................/.BBBBB....BBBBB./................/.GGGGGG..GGGGGG./.WWPPWW..WWPPWW./..GGGG....GGGG../................/................/......MMMMMMM.../...MMMMMMM....../................"}
SIGN={
 "shocked":"......EEEE....../......EEEE....../......EEEE....../......EEEE....../......EEEE....../.......EE......./.......EE......./................/......EEEE....../......EEEE....../......EEEE....../................",
 "happy":"................/....HHH..HHH..../...HHHHHHHHHH.../..HHHHHHHHHHHH../..HHHHHHHHHHHH../..HHHHHHHHHHHH../...HHHHHHHHHH.../....HHHHHHHH..../.....HHHHHH...../......HHHH....../.......HH......./................",
 "angry":".........ZZZ..../........ZZZ...../.......ZZZ....../......ZZZ......./.....ZZZZZZZ..../....ZZZZZZZ...../........ZZZ...../.......ZZZ....../......ZZZ......./.....ZZZ......../....ZZ........../................",
 "worried":"................/.....QQQQQQ...../....QQQQQQQQ..../....QQ....QQ..../..........QQ..../........QQQ...../.......QQQ....../.......QQ......./................/.......QQ......./.......QQ......./................",
 "tired":"................/................/..YYYYYYYYYYY.../..Y.........Y.../..Y.Z.......YYY./..Y.Z.......Y.Y./..Y.Z.......Y.Y./..Y.Z.......YYY./..Y.........Y.../..YYYYYYYYYYY.../................/................"}
_cells=lambda s:np.array([list(r) for r in s.split("/")])
PIX={k:_cells(v) for k,v in PIX.items()}; SIGN={k:_cells(v) for k,v in SIGN.items()}
# feeling: how bright, colour towards red, towards blue, charge 0..1, speed of the fan | head: nod, tilt, turn, how far the neck stretches | body: side, front, forward, turn
MOOD={"calm":(1.,0,0,.70,1.0, 0,3,0,0, 0,0,0,0),"happy":(1.12,0,0,1.,1.7, -7,-8,0,.05, 1.5,-3,.03,5),"proud":(1.05,0,0,.92,1.3, -12,4,-7,.04, -1.5,-5,0,-7),"worried":(.92,0,.15,.48,1.5, 6,-9,9,-.02, -2.5,3,-.04,-5),
 "sad":(.86,0,.75,.22,.25, 19,-9,0,-.07, -2,7,-.04,-4),"angry":(1.15,1,0,.96,5.0, 7,4,0,-.03, 1.5,12,.14,3),"shocked":(1.25,0,0,.80,3.0, -5,0,0,.30, 0,-8,-.14,0),"tired":(.82,0,.25,.08,.15, 14,15,5,-.06, 5,4,-.02,6)}
MOOD={k:np.array(v,float) for k,v in MOOD.items()}
class Lights:
    """Many small flat lights in one mesh; every picture gives each of them its colour."""
    def __init__(s,name,parent,P):
        P=np.asarray(P,float); n,k=P.shape[:2]; me=bpy.data.meshes.new(name); me.vertices.add(n*k); me.vertices.foreach_set("co",P.astype("f4").ravel()); me.loops.add(n*k); me.loops.foreach_set("vertex_index",np.arange(n*k,dtype="i4")); me.polygons.add(n); me.polygons.foreach_set("loop_start",(np.arange(n)*k).astype("i4")); me.materials.append(m_paint(1.)); me.update(calc_edges=True)
        s.a=me.color_attributes.new("Col","FLOAT_COLOR","POINT"); s.n,s.k,s.me=n,k,me; s.o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(s.o); s.o.parent=parent; s.show(np.zeros((n,3)))
    def show(s,C): s.a.data.foreach_set("color",np.repeat(np.concatenate([C,np.ones((s.n,1))],1),s.k,0).astype("f4").ravel()); s.me.update()
OCT=np.array([(-1,-.52),(-.52,-1),(.52,-1),(1,-.52),(1,.52),(.52,1),(-.52,1),(-1,.52)])
def pixels(c,parent,surf,p,push=.004,k=.455):
    """The grid on a surface. surf: x, z, how far in front -> a place."""
    x=(np.arange(16)-7.5)*p; z=(5.5-np.arange(12))*p; X,Z=np.meshgrid(x,z); X=X.reshape(-1,1)+OCT[None,:,0]*p*k; Z=Z.reshape(-1,1)+OCT[None,:,1]*p*k; return Lights("pix",parent,surf(X,Z,push))
def colours(look):
    """What each letter shines in for this one."""
    A,B=rgb(S["pal"][0]),rgb(S["pal"][1]); up=lambda q,m:tone(q,m/max(.02,max(q[:3])))[:3]; wo=look.get("woman"); br=rgb(look.get("brow") or look.get("hairColor") or "#C9D2DC"); br=np.array(up(mixc(br,(1,.60,.26),.55) if lum(br)<.12 else br,1.08)); lip=np.array(up(rgb(look.get("lip") or ("#FF5C78" if wo else "#FFB49A")),1.15))
    d=dict(P=np.array(lit(mixc(A,(.02,.05,.20),.22),.075)[:3]),W=A_(1.,1.02,1.0)*1.22,B=br,M=lip,T=A_(1,1,1)*1.15,R=A_(1.,.16,.20)*.9,C=A_(1.,.22,.24)*.75,G=A_(.34,.36,.62)*.55,E=A_(1.,.80,.10)*1.4,H=A_(1.,.10,.22)*1.4,Z=A_(1.,.22,.06)*1.5,Q=A_(1.,.72,.12)*1.3,Y=A_(.8,.86,.95)); return d
def layers(cells,col,look):
    """One picture split into brows, white of the eyes, pupils, mouth and the rest."""
    I=lambda ks:sum((cells==k)[...,None]*col[k] for k in ks); brow,eye,mouth,rest=I("B"),(np.isin(cells,("W","P")))[...,None]*col["W"],I("MTR"),I("CGEHZQY"); pup=(cells=="P").astype(float)
    if look.get("woman") and (cells=="W").any(): # lashes at the outer corners
        r=np.where(np.isin(cells,("W","P")).any(1))[0][0]; r=max(0,r-1 if r>2 else r); a=np.zeros((12,16,1)); a[r,0]=a[r,15]=1; eye=eye+a*col["W"]*.85*(1-(eye.sum(-1,keepdims=True)>0))
    if look.get("woman") or look.get("body"): rest=rest+(cells==".")[...,None]*np.array([[1. if (y==8 and x in(1,2,13,14)) else 0. for x in range(16)] for y in range(12)])[...,None]*col["C"]*.8
    return [brow,eye,pup[...,None],mouth,rest]
def screen_face(c,o,t,say,env,blink,m,gaze):
    """The picture on the screen at time t."""
    K=o["keys"]; col=c.col; L=lambda k:c.lay.setdefault(k,layers(PIX[k],col,c.look)); cur=[x.copy() for x in L(K[0]["face"])]; sg=np.zeros((12,16,3)); cover=0.; rows=np.arange(12)[:,None,None]
    for a,b in zip(K,K[1:]):
        q=t-b["t"]
        if q<=0 or a["face"]==b["face"]: continue
        strong=b["face"] in SIGN; w=smooth((q-(.16 if strong else 0)-.011*rows)/.11); cur=[x*(1-w)+y*w for x,y in zip(cur,L(b["face"]))]
        if strong and q<.60: k=float(smooth(q/.07)*(1-smooth((q-.36)/.12))); s_=c.lay.setdefault("sign"+b["face"],sum((SIGN[b["face"]]==x)[...,None]*col[x] for x in "EHZQY")); sg=sg*(1-k)+s_*k; cover=max(cover,k)
    brow,eye,pup,mouth,rest=cur; g=float(np.clip(gaze,-1,1)); f=abs(g); d=1 if g>0 else -1; pup=pup*(1-f)+np.roll(pup,d,1)*f; eye=eye*(1-pup)+col["P"]*np.minimum(1,pup)*(eye.sum(-1,keepdims=True)>.05)
    if blink>0: # the rows of the eyes go out from above and below; one line stays
        e=(eye.sum(-1)>.2); y=np.where(e.any(1))[0]; mid=(y[0]+y[-1])/2 if len(y) else 4.5; r_=np.abs(rows-mid); eye=eye*(1-smooth((blink-.17*np.clip(2.5-r_,0,3))/.42)); ln=np.zeros((12,16,1)); ln[int(mid+.5),[2,3,4,5,10,11,12,13]]=1; eye=eye+ln*col["W"]*float(smooth((blink-.5)/.4))
    if env>0: # the mouth is an equaliser
        x=np.arange(16); a=np.where((x>2)&(x<13),(.55+.45*np.sin(t*7.7+x*1.9+c.seed))*(1.15-.085*np.abs(x-7.5)),0)*say*2.6+.42*((x>3)&(x<12)); y=np.abs(np.arange(12)[:,None]-9.5); bar=np.clip(a[None]-y+.55,0,1)[...,None]*(np.arange(12)[:,None,None]>7)*col["M"]*1.1; mouth=mouth*(1-env)+bar*env
    eye=eye*(1+m[1]*A_(.04,2.9,3.6)); img=brow+eye+mouth+rest
    if c.tear>0: v=(t/1.5)%1; y=6.2+5.5*v; k=np.clip(1-np.abs(np.arange(12)-y),0,1)*c.tear*math.sin(math.pi*min(1,v*1.05))**.5; img[:,14]=img[:,14]*(1-k[:,None])+k[:,None]*A_(.25,.70,1.)*1.2
    br,red,blue=m[:3]; tint=A_(1,1,1)*(1-red)*(1-.62*blue)+A_(1.25,.20,.09)*red+A_(.42,.62,1.05)*.62*blue*(1-red); base=(c.off*(1-red)+A_(.050,.004,.003)*red)*(.55+.45*br); img=img*tint*br
    c.cover=cover; return img*(1-cover)+sg+base
rgb_=lambda h:np.array(rgb(h)[:3])
# ---------- grippers and ribbed arms ----------
def claw(q,curl,spread):
    """Three fingers round a wrist joint, along +Z, palm to -Y. Gives shapes with a number for what they are made of: 0 skin, 1 dark, 2 steel."""
    out=[(at_(ball((.050,.044,.046),(14,9)),A_(0,0,.030)),1),(tube([(0,0,-.030),(0,0,.012)],.047,14),0),(at_(ball((.056,.050,.022),(14,8)),A_(0,0,.066)),0)]; o1=(.70+.9*spread)-.42*curl; o2=.10-1.45*curl
    for i,a in enumerate((90 if q>0 else 90,205,335)):
        u=A_(math.cos(D2(a)),math.sin(D2(a)),0); z=A_(0,0,1); p0=u*.040+z*.070; p1=p0+(u*math.sin(o1)+z*math.cos(o1))*.090; d2=u*math.sin(o2)+z*math.cos(o2); p2=p1+d2*.078; s_=unit(np.cross(u,z)[None])[0]
        out+=[(tube([p0,p1],[.0235,.0215],9),0),(at_(ball(.0255,(10,7)),p1),2),(tube([p1,p1+d2*.045],[.0215,.0205],9),0),(tube([p1+d2*.040,p2],[.0215,.0165],9),1)]
    return out
at_=lambda g,p:(g[0]+p,g[1],g[2],g[3])
def drive_arm(c,q,h,key):
    """A ribbed cable from the shoulder to the gripper; the sleeve is a piece of housing."""
    w,d,p,curl,spread,e=pose_hand(h,q); a=np.array(c.sh(q) if c.sh else c.arm0*A_(q,1,1)); n=78; P=bez(a,a+(e-a)*.90,w+(e-w)*.80,w-d*.02,n); F_=frame(d,p); k=c.hs; at=lambda g:((g[0]*k)@F_.T+w,g[1],g[2],None); rib=np.arange(n)%3; R=np.where(rib==0,.049,np.where(rib==1,.049,.034))*c.ar; M=c.mats; parts=[(tube(P,R,11),M["cable"])]
    for s0,s1,r0,r1,m in c.sleeves: i=np.linspace(s0*(n-1),s1*(n-1),7); Q=np.stack([np.interp(i,np.arange(n),P[:,j]) for j in range(3)],1); e_=unit((Q[-1]-Q[-2])[None])[0]; parts+=[(tube(Q,np.linspace(r0,r1,7),16,ends=False),m),(tube(np.array([Q[-1]-e_*.030,Q[-1]-e_*.004]),r1-.004,16),M["steel"]),(tube(np.array([Q[-1]-e_*.016,Q[-1]+e_*.010]),r1+.007,16,ends=False),M["ring"]),(tube(np.array([Q[-1]+e_*.010,Q[-1]+e_*.0105]),np.array([r1+.007,r1-.012]),16,ends=False),M["ring"])]
    parts.append((at(tube([(0,0,-.055),(0,0,-.022)],.058,14)),M["steel"])); live(c,"arm"+key,parts,c.body); mt=(M["skin"],M["dark"],M["steel"]); live(c,"hand"+key,[(at(g),mt[i]) for g,i in claw(q,curl,spread)],c.body)
# hands of the feelings: wrist, where it points, palm, elbow; for shoulders at x .36, z 1.50
PO={"calm":(H((.56,-.30,1.04),(-.10,-.62,-.62),(-.70,-.55,.3),(.76,.05,1.18),.45,.05),)*2,
 "happy":(H((.80,-.24,2.02),(.30,-.16,.94),(-.25,-.95,.1),(.90,-.02,1.38),.0,.25),H((.84,-.24,2.16),(.34,-.16,.92),(-.25,-.95,.1),(.94,-.02,1.44),.0,.25)),
 "proud":(H((.45,-.22,1.02),(-.78,-.32,-.42),(-.2,-.5,.8),(.94,.10,1.26),.75,.0),)*2,
 "worried":(H((.12,-.50,1.40),(-.35,-.10,.93),(.3,.9,-.1),(.66,-.18,.98),.80,.0),H((.15,-.56,1.47),(-.62,-.05,.78),(.1,.95,-.1),(.72,-.20,1.04),.70,.0)),
 "sad":(H((.45,-.10,.76),(-.05,-.10,-.99),(-.9,-.2,0),(.55,.02,1.12),.65,.0),)*2,
 "angry":(H((.62,-.38,1.10),(-.10,-.88,-.30),(-.3,.3,.9),(.92,.05,1.14),1.,.0),H((.70,-.50,1.92),(-.10,-.40,.90),(-.35,.85,.3),(.96,-.12,1.30),1.,.0)),
 "shocked":(H((.72,-.36,2.10),(.10,-.06,1.),(-.75,-.6,0),(.98,-.04,1.50),.0,.38),)*2,
 "tired":(H((.45,-.10,.76),(-.05,-.10,-.99),(-.9,-.2,0),(.55,.02,1.12),.55,.0),H((.74,-.12,2.20),(-.66,-.20,.70),(-.1,-.9,-.4),(1.06,.0,1.60),.25,.05))}
PO={k:[np.array(h,float) for h in v] for k,v in PO.items()}
# ---------- housings ----------
_sg=lambda v,e:np.sign(v)*np.abs(v)**(2/e)
class Body:
    """The outside of a housing: half width, half depth, how square (e), and a factor for the width at each height."""
    def __init__(s,w,d,e,Z=(0,9),K=(1,1)): s.w,s.d,s.e,s.Z,s.K=w,d,e,np.asarray(Z,float),np.asarray(K,float)
    def k(s,z): # soft between the heights that are given
        z=np.asarray(z,float); i=np.clip(np.searchsorted(s.Z,z)-1,0,len(s.Z)-2); u=np.clip((z-s.Z[i])/(s.Z[i+1]-s.Z[i]),0,1); return s.K[i]+(s.K[i+1]-s.K[i])*u*u*(3-2*u)
    def on(s,x,z): x,z=np.broadcast_arrays(np.asarray(x,float),np.asarray(z,float)); k=s.k(z); u=np.clip(np.abs(x)/(s.w*k),0,.9995); return np.stack([x,-s.d*k*(1-u**s.e)**(1/s.e),z],-1)
    def nor(s,x,z): h=.004; x,z=np.broadcast_arrays(np.asarray(x,float),np.asarray(z,float)); return unit(np.cross(s.on(x+h,z)-s.on(x-h,z),s.on(x,z+h)-s.on(x,z-h)))
    def at(s,x,z,push=0.): P=s.on(x,z); return P+s.nor(x,z)*(np.asarray(push,float)[...,None] if np.ndim(push) else push)
    def M(s,x,z,push=0.,ry=0.,k=1.):
        """A place on the front to put something on: its front looks away from the housing."""
        p=s.at(x,z,push); n=s.nor(x,z); X=unit(A_(1,0,0)-n*n[0]); Z=np.cross(X,-n); m=np.eye(4); m[:3,0],m[:3,1],m[:3,2],m[:3,3]=X,-n,Z,p; return Matrix(m.tolist())@Matrix.Rotation(math.radians(ry),4,"Y")@Matrix.Scale(k,4)
    def ring(s,z,push=0.,seg=64): a=np.arange(seg)*TAU/seg; k=float(s.k(z)); return np.stack([(s.w*k+push)*_sg(np.cos(a),s.e),(s.d*k+push)*_sg(np.sin(a),s.e),np.full(seg,float(z))],1)
    def mesh(s,z0,z1,r=.05,seg=64,rows=5,grow=0.):
        a=np.linspace(0,math.pi/2,5); m=np.linspace(z0+r,z1-r,rows+2)[1:-1]; b=a[::-1]; Z=np.concatenate([[z0,z0],z0+r*(1-np.cos(a)),m,z1-r*(1-np.cos(b)),[z1,z1]]); I=np.concatenate([[9,r*1.06+.003],r*(1-np.sin(a)),0*m,r*(1-np.sin(b)),[r*1.06+.003,9]])-grow; w=np.arange(seg)*TAU/seg; k=s.k(Z)
        return sheet(np.stack([np.maximum(1e-4,s.w*k-I)[:,None]*_sg(np.cos(w),s.e),np.maximum(1e-4,s.d*k-I)[:,None]*_sg(np.sin(w),s.e),np.broadcast_to(Z[:,None],(len(Z),seg))],-1),True)
def pad(q,B,z0,z1,xl,xr,m,push=0.,th=.022,nx=7,nz=6,r=.009):
    """A plate that follows the housing. xl, xr: its left and right edge, numbers or functions of 0..1 from below to above."""
    f=lambda g,v:np.broadcast_to(np.asarray(g(v) if callable(g) else g,float),np.shape(v)); L=abs(z1-z0); v=np.concatenate([[0,0],np.linspace(r/L,1-r/L,nz),[1,1]]); hv=np.concatenate([[0,th-r],np.full(nz,th),[th-r,0]]); a,b=f(xl,v),f(xr,v); W=np.maximum(1e-3,b-a)[:,None]; u=np.concatenate([[0,0],np.linspace(0,1,nx),[1,1]])[None]; e=np.concatenate([[0,0],np.linspace(1,-1,nx)*r,[0,0]])[None]; hu=np.concatenate([[0,th-r],np.full(nx,th),[th-r,0]])[None]
    X=a[:,None]+W*u+e*np.minimum(1,W/(3*r)); Z=np.broadcast_to((z0+(z1-z0)*v)[:,None],X.shape); q.add(sheet(B.at(X,Z,push+np.minimum(hv[:,None],hu))),m)
def on_line(B,x,z,push,rad,res=7): P=B.at(x,z,push); return tube(P,rad,res,B.nor(x,z))
@once("strand")
def p_hair(s,c):
    """Insulated wire as hair: dark colours keep a light edge at night."""
    q=rgb(c); dk=lum(q)<.06; base=mixc(q,(.13,.085,.085),.42) if dk else q; rim=mixc(q,(.50,.48,.62),.70) if dk else mixc(q,(1,1,1),.2); return s.done(s.bsdf(base,.40,rim,s.f("ADD",.018 if dk else .12,s.f("MULTIPLY",s.edge(3.),.34)),spec=.30,coat=.12))
@once("rubber")
def p_rubber(s,c,k=.09): q=rgb(c); return s.done(s.bsdf(q,.55,q,s.f("ADD",k,s.f("MULTIPLY",s.edge(2.2),.32)),spec=.35))
def spring(p0,d0,p1,d1,r,turns,w,n=13,res=7):
    """A coil between two places that also bends with them."""
    L=float(np.linalg.norm(p1-p0)); k=int(turns*n)+1; f=np.linspace(0,1,k); c=bez(p0,p0+d0*L*.36,p1-d1*L*.36,p1,k); d=unit(np.gradient(c,axis=0)); u=unit(A_(1,0,0)-d*d[:,:1]); v=np.cross(d,u); a=f*turns*TAU; g=np.interp(f,(0,.4/turns,1-.4/turns,1),(.75,1,1,.75)); return tube(c+(u*np.cos(a)[:,None]+v*np.sin(a)[:,None])*(r*g)[:,None],w,res)
def plug(q,M,w=.055,L=.11,m=None,pins=True):
    """A connector at the end of a cable, hanging down from M."""
    q.add(rbox((w,w*.52,L/2),.012,1),m or p_dark(),M@T(0,0,-L/2)); q.add(rbox((w*.80,w*.36,L*.20),.004,1),p_gold() if pins else p_steel(),M@T(0,0,-L*1.12)); q.add(rbox((w*1.10,w*.60,L*.07),.006,1),p_steel(),M@T(0,0,-L*.10))
# ---------- hair: cables, pins, coils and fins ----------
def arch(c,l,r_,round_=None,grow=.022,cut=.050):
    """The outline of hair on a square head: over the top and down at both sides. l, r_: how far down."""
    a=np.linspace(0,math.pi/2,8); R=c.r+grow; w,h=c.w+grow,c.h+grow; w2,h2=c.w-cut,c.h-cut; R2=max(.03,c.r-cut) if round_ is None else round_; co,si=np.cos(a),np.sin(a)
    out=[(w,c.h-r_)]+[(w-R+R*x,h-R+R*y) for x,y in zip(co,si)]+[(-(w-R)-R*y,h-R+R*x) for x,y in zip(co,si)]+[(-w,c.h-l)]; inn=[(-w2,c.h-l)]+[(-(w2-R2)-R2*x,h2-R2+R2*y) for x,y in zip(co,si)]+[(w2-R2+R2*y,h2-R2+R2*x) for x,y in zip(co,si)]+[(w2,c.h-r_)]; return np.array(out+inn)
def swoop(q,c,s_,n,m,acc=None,end=-.10,out=.0,ys=(-.70,-.15,.40),r=.026,x0=0.):
    """Cables combed from the parting over the corner of the head and down its side."""
    w,h,d=c.w,c.h,c.d
    for j,y in enumerate(ys):
        for i in range(n): g=.043*i; P=curve([(x0+s_*(.012+.018*i),y*d,h+.035-g*.10),(x0+s_*(w*.34),y*d-.01,h+.095-g),(s_*(w*.80),y*d-.01,h+.060-g*1.05),(s_*(w+.055+out-g),y*d,h-.20-g*.4),(s_*(w+.060+out-g),y*d,end+.03*i)],6); q.add(tube(P,r,8),acc if acc and i==1 and j==0 else m)
def hair(c,look):
    n=look.get("hair","crop"); hc=look.get("hairColor") or "#241C1A"; hat=look.get("hatColor") or S["pal"][1]; w,h,d=c.w,c.h,c.d; q=Part(); HM=p_hair(hc); ST,DK,AU=p_steel(),p_dark(),p_gold(); AC=p_wire(S["pal"][1]); box=c.kind<2; HC=p_shell(hat); crown=c.crown
    if box and n in("crop","side","slick","spark","curly"): q.add(plate(arch(c,.24,.24 if n!="side" else .34),d+.014,.014),HM)
    if not box and n in("crop","side","slick","spark","curly"): dome_cap(q,c,HM)
    if n=="crop": # pins in rows
        for j in range(5):
            for i in range(13):
                x=(-1+2*i/12)*(w-.075); y=(-.80+.40*j)*d; z=crown(x,y)
                if not box and (x/w)**2+(y/d)**2>.80: continue
                q.add(rbox((.0165,.0165,.062+.016*math.cos(x/w*1.5)),.005,1),HM,T(x,y,z+.060)); 
                if (i+j)%3==0: q.add(rbox((.010,.010,.010),.002,1),AU,T(x,y,z+.135))
    if n=="side": # a quiff of cables
        for j,y in enumerate((-.86,-.42,.05,.5)):
            for i in range(5): g=.040*i; f_=crown; P=curve([(-.50*w+.03*i,y*d*.8,f_(-.5*w,y*d*.8)-.01),(-.30*w+.02*i,y*d*.8-.02,f_(-.3*w,y*d*.8)+.155-g),(.26*w,y*d*.8-.03,f_(.26*w,y*d*.8)+.205-g*1.05),(w*.72-g*.4,y*d*.8-.01,f_(w*.70,y*d*.8)+.155-g),(w*.99-g*.7,y*d*.8,h*.30-g*.4),(w+.085-g*.5,y*d*.8,h*.10-g*.2)],6) if not box else curve([(-.52*w+.030*i,y*d,h+.0),(-.34*w+.02*i,y*d-.02,h+.155-g),(.30*w,y*d-.03,h+.225-g*1.05),(w*.92-g*.5,y*d-.01,h+.085-g),(w+.060-g*.9,y*d,h-.10-g*.5),(w+.115-g*.5,y*d,h-.215-g*.2)],6); q.add(tube(P,np.interp(np.linspace(0,1,len(P)),(0,.15,.8,1),(.020,.027,.027,.017)),8),AC if i==2 and j==0 else HM)
    if n=="slick": # the fins of a cooler, combed back
        m_=15
        for i in range(m_):
            x=(-1+2*i/(m_-1))*(w-.045 if box else w*.80); z=crown(x,0); H_=.085+.105*math.cos((x/w-.12)*1.45)**1.5
            if not box: ys=np.linspace(-.74,.84,12)*d*math.sqrt(1-(x/w)**2); zt=np.array([crown(x,y) for y in ys]); q.add(plate(np.concatenate([np.stack([ys,zt+H_*np.interp(np.linspace(0,1,12),(0,.08,.35,.8,1),(.35,.95,1.,.7,.1))],1),np.stack([ys,zt-.03],1)[::-1]]),.0125,.004),HM if i!=4 else AC,T(x,0,0,0,0,90)); continue
            L=np.array([(-d*1.02,-.02),(-d*1.10,H_*.55),(-d*.72,H_),(d*.35,H_*.86),(d*.95,H_*.30),(d*.95,-.02)]); q.add(plate(curve(np.concatenate([L[:,:1],0*L[:,:1],L[:,1:]],1),3,True)[:,[0,2]],.0125,.004),HM if i!=4 else AC,T(x,0,z,0,0,90))
        q.add(rbox((w-.03,d*.86,.016),.006,1),ST,T(0,0,h+.020)) if box else None
    if n=="spark": c.ant=[(x,-.06+.05*(i%2),a,L) for i,(x,a,L) in enumerate(((-.62*w,-40,.36),(-.33*w,-19,.46),(.0,2,.54),(.33*w,22,.45),(.62*w,43,.35)))]; c.antm=(HM,p_led(hat,1.35)); [q.add(lathe([(.062,0),(.055,.030),(.036,.050),(.0001,.052)],20),ST,T(x,y,crown(x,y)-.004)) for x,y,a,L in c.ant]
    if n=="curly":
        for i,(u,y,k) in enumerate([(a,yy,k) for yy,k,A in((-.66,1.,np.linspace(-122,122,14)),(-.10,1.14,np.linspace(-104,104,11)),(.50,1.08,np.linspace(-90,90,9))) for a in A]):
            a=math.radians(u); X=math.sin(a); Z=math.cos(a); p=A_(X*(w-.02),y*d,max(-.05,Z)*(h-.02)) if box else c.skull.pt(u,0)*0+A_(X*w*.93,y*d,Z*h*.93); p[2]=max(p[2],h*.12); dr=unit(A_(X*1.0,-.18+.1*(i%3-1),max(.25,Z))[None])[0]; q.add(tube(helix(p,p+dr*.17*k,.074*k,2.7,11),.0235,6),AC if i in(4,18) else HM)
    if n=="bald": q.add(ball((w-.09,d*.86,.150),(36,14)),c.mats["skin"],T(0,0,h-.020)) if box else None; [q.add(lathe([(.017,0),(.014,.010),(.0001,.013)],10),ST,T(x,-d*.60,crown(x,-d*.6)+(.075*math.sqrt(max(0,1-(x/(w-.09))**2)) if box else 0))) for x in()]
    if n=="cap": # a keycap worn as a hat
        u=1. if box else .80; hb=h-.035 if box else h*.60; K_=Body(w*.90*u,d*1.12*(u if box else .74),6. if box else 4.,(hb+.015,hb+.085,hb+.335),(1.,1.,.76)); q.add(K_.mesh(hb,hb+.325,.035,64,3),HC); q.add(rbox((w*.60*u,d*.74*(u if box else .70),.010),.010,2),p_shell(mix_hex(hat,"#FFFFFF",.22)),T(0,0,hb+.326)); a=np.linspace(math.pi,TAU,17); q.add(plate(np.concatenate([np.stack([w*.93*u*np.cos(a),.250*np.sin(a)-d*1.02],1),[(w*.93*u,-d*.6),(-w*.93*u,-d*.6)]]),.018,.007),p_shell(mix_hex(hat,"#000000",.16)),T(0,0,hb+.075,-90+20)); G=p_label("#FFFFFF" if lum(rgb(hat))<.45 else S["pal"][2]); vox(q,K_.M(0,hb+.170,.006),("..X...X..",".X.....X.","X.......X",".X.....X.","..X...X.."),{"X":G},.043,.010)
    if n=="turban": # a wound coil
        TM=p_wire(hat); m2=p_wire(mix_hex(hat,"#000000",.22)); base=(w+.045,d+.055) if box else (w*.93,d*.95); zb=h-.030 if box else h*.36
        for i in range(10): k=i/9; rx,ry=base[0]*(1-.70*k**2.3),base[1]*(1-.62*k**2.3); a=np.arange(48)*TAU/48; tl=(1 if i%2 else -1)*min(.080-.05*k,.030+.05*i); e=3.4-1.4*k if box else 2.; X=rx*_sg(np.cos(a),e); q.add(tube(np.stack([X,ry*_sg(np.sin(a),e),zb+(.050 if box else .062)*i-.06*k*k*i*.12+tl*X],1),.0455,8,loop=True),AU if i==4 and False else (TM if i%2 else m2))
        zt=zb+.30; q.add(ball((base[0]*.50,base[1]*.56,.13),(28,12)),TM,T(0,0,zb+.43 if box else zb+.52)); q.add(lathe([(.062,0),(.062,.020),(.045,.034),(.0001,.036)],24),AU,T(0,-base[1]*.98,zt,90-12)); q.add(ball((.036,.036,.030),(16,9)),p_led(S["pal"][0],1.2),T(0,-base[1]*.98-.030,zt+.006)); [q.add(tube(curve([(0,-base[1]*.98,zt+.03),(x*.45,-base[1]*1.0,zt+.20),(x,-base[1]*.90,zt+.42-abs(x)*.5)],5),np.linspace(.013,.008,11),7),AU) for x in(-.095,0,.095)]; [q.add(ball(.026,(12,8)),p_led(S["pal"][0],1.2),T(x,-base[1]*.90,zt+.435-abs(x)*.5)) for x in(-.095,0,.095)]
    if n in("bun","plait","long"):
        if box: q.add(plate(arch(c,.30,.30,.24),d+.012,.014),HM)
        [swoop(q,c,s_,4 if box else 5,HM,AC if s_>0 else None,h-.46 if n=="bun" else -.06) for s_ in(-1,1)] if box else dome_hair(q,c,HM,AC,n)
        q.add(rbox((.016,d*.96,.012),.004,1),AU,T(0,-.01,h+.062)) if box else None
    if n=="bun": # a toroid, wound with wire
        R,r=.165,.082; z=h+.070+R; q.add(tube([(R*math.cos(a),.02,R*math.sin(a)) for a in np.arange(36)*TAU/36],r*.80,10,(0,1,0),loop=True),AC,T(0,0,z,-14)); f=np.linspace(0,TAU*.965,17*11); a=f*17; q.add(tube(np.stack([(R+r*np.cos(a))*np.cos(f+1.62),r*np.sin(a)+.02,(R+r*np.cos(a))*np.sin(f+1.62)],1),.0205,7),HM,T(0,0,z,-14)); q.add(lathe([(.10,0),(.085,.05),(.05,.07)],24),HM,T(0,0,h+.03))
    if n=="plait": c.plait=(HM,AC); q.add(ball((.060,.085,.085),(14,10)),HM,T(-(w+.045),-.02,-.10)); q.add(tube([(-(w+.045)+.0*a,-.02+.088*math.cos(a),-.17+.03*math.sin(a)) for a in np.arange(18)*TAU/18],.017,7,loop=True),AU)
    if n=="long":
        for s_ in(-1,1):
            g=Part(); L=np.linspace(0,1,14)
            for i in range(6): x=s_*(.075-.036*i); g.add(tube(np.stack([x+s_*(.030*np.sin(L*2.6)+.018*L),-.05-.035*np.sin(L*3.1)+0*L,.06-L*(.86+.035*(i%2))],1),.0185,7),AC if i==1 else HM); 
            for i in range(3): x=s_*(.055-.072*i); g.add(tube(np.stack([x+s_*(.030*np.sin(L*2.6)+.018*L),.055-.020*np.sin(L*3.1),.06-L*.84],1),.034,7),HM)
            plug(g,T(s_*(-.012+.030*math.sin(2.6)+.018),-.052,-.78,0,0,0),.120,.095,p_dark("#1C222D")); o=g.obj("hang",c.head); o.location=(s_*(w+.075),-.02,.06); c.hang.append((o,s_))
    if n=="wrap": # a hood of ribbed shielding
        HW=p_wire(hat); a=np.arange(72)*TAU/72; rows=[]; N=34
        for i in range(N+1):
            k=i/N; y=-d-.045+(2*d+.10)*k; g=(.030+.070*math.sin(min(1,k*1.5)*math.pi/2)-.30*max(0,k-.72)**1.5)+.0115*math.cos(k*TAU*8); e=5.-1.6*k
            if box: rows.append(np.stack([(w+g)*_sg(np.cos(a),e),np.full(72,y),(h+g)*_sg(np.sin(a),e)+.02*k],1))
        if box: q.add(sheet(np.array(rows),True,True),HW); o_=rrect(w-.028,h-.028,c.r*.9,7); q.add(tube(np.stack([o_[:,0],np.full(len(o_),-d-.030),o_[:,1]],1),.034,9,(0,-1,0),loop=True),HW); q.add(tube(np.stack([o_[:,0],np.full(len(o_),-d-.056),o_[:,1]],1),.0095,7,(0,-1,0),loop=True),AU)
        else: dome_hair(q,c,HW,AU,n)
        zz=np.linspace(0,1,40)[:,None]; r0=np.interp(zz,(0,.25,.6,1),(.62,.58,.62,.80))*w; ry=np.interp(zz,(0,.25,.6,1),(.80,.86,1.10,1.36))*d; rp=1+.030*np.cos(zz*TAU*7); q.add(sheet(np.stack(np.broadcast_arrays(r0*rp*np.cos(a),ry*rp*np.sin(a)-.01,(-h+.03 if box else -h*.82)-.30*zz),-1),True,True),HW)
    c.hairobj=q.obj("hair",c.head)
@once("label2")
def p_label(s,c): q=rgb(c); return s.done(s.bsdf(q,.45,q,.45,spec=.2))
# ---------- beard, glasses and what else they wear on the head ----------
def extras(c,look):
    q=Part(); E=look.get("extra") or []; w,h,d=c.w,c.h,c.d; p=c.p; ST,DK,AU=p_steel(),p_dark(),p_gold(); f=c.front; bd=look.get("beard","none"); hc=look.get("hairColor") or "#241C1A"; HM=p_hair(hc if bd!="none" else (look.get("brow") or hc)); wo=bool(look.get("woman")); box=c.kind<2; T2=p_shell(look.get("top2") or S["pal"][1])
    if bd in("moustache","both"): # two horns on a wing nut
        q0=q; q=Part(); zm=c.zm; k=c.mk*(1.14 if not box else 1.0); fl=.72 if not box else .74
        for s_ in(-1,1): P=curve([(s_*.010,0,.004),(s_*.075,0,.024),(s_*.155,0,-.012),(s_*.225,0,.014),(s_*.248,0,.066)],7)*k; P=P+np.stack([0*P[:,0],np.array([f(x,zm+z,.034)[1] for x,_,z in P]),0*P[:,0]+zm],1); q.add(tube(P,np.interp(np.linspace(0,1,len(P)),(0,.22,.62,1),(.030,.044,.028,.010))*k,9,(0,-1,0)),HM) if not box else q.add((lambda g:(g[0]*A_(1,1,fl)+A_(0,0,zm*(1-fl)),g[1],g[2],g[3]))(tube(P,np.interp(np.linspace(0,1,len(P)),(0,.22,.62,1),(.034,.050,.034,.012))*k,9,(0,-1,0))),HM)
        bolt(q,T(0,f(0,zm,.030)[1],zm)@Y90,(.034 if not box else .024)*k,.034,ST); c.mou=q.obj("moustache",c.head); c.mou.location=(0,0,0); q=q0
    if bd in("beard","both"): # a brush under the chin
        n=17 if box else 15; W_=w*.82 if box else w*.62; H2=p_hair(mix_hex(hc,"#8FA0B8",.30))
        for j,y in enumerate((-.90,-.58,-.26)):
            for i in range(n-j):
                x=(-1+2*(i+.5*j)/(n-1))*W_; k=1-(abs(x)/W_)**2.2; L=(.075+.215*k)*(1-.06*j); zt=(-h+.055 if box else -c.skull.h*math.sqrt(max(0,1-(x/w)**2))*.80); q.add(tube([(x,y*d,zt),(x*1.02,y*d,zt-L*.6),(x*.97,y*d+.02,zt-L)],[.0300,.0300,.0215],8),H2 if (i+j)%3==0 else HM)
        if box: q.add(rbox((W_+.035,.020,.022),.010,2),ST,T(0,-d+.004,-h+.012))
    g=look.get("glasses","none")
    if g!="none":
        R=c.eyer; yy=c.gy; FR=AU if g=="round" else p_shell("#20242E",.3,.12)
        for s_ in(-1,1):
            x,z=s_*c.ex,c.ez; o=ngon(R,40) if g=="round" else rrect(R*1.10,R*.92,.045,5); P=np.stack([o[:,0]+x,np.full(len(o),f(x,z,yy)[1]),o[:,1]+z],1); q.add(tube(P,.0185,9,(0,-1,0),loop=True),FR); q.add(tube(P+A_(0,-.014,0),.0065,6,(0,-1,0),loop=True),ST if g!="round" else p_steel("#FFF0D0")); q.add(tube([(s_*(c.ex+R),P[0][1],z+.02),(s_*(w+.015),-d*.6,z+.02),(s_*(w+.03),0,z+.01)],.0125,7),FR)
        a=c.ex-R; q.add(tube(curve([(-a,f(0,c.ez,yy)[1],c.ez+.02),(0,f(0,c.ez,yy)[1]-.01,c.ez+.045),(a,f(0,c.ez,yy)[1],c.ez+.02)],4),.0150,8),FR)
    if "bindi" in E: z=c.ez+3.0*p if box else c.ez+.20; y=f(0,z,.004)[1]; q.add(lathe([(.034,0),(.034,.008),(.026,.012)],20),AU,T(0,y,z,90)); q.add(ball((.024,.016,.024),(16,10)),p_led("#FF1F3D",1.5),T(0,y-.012,z))
    if "pencil" in E: M=T(w+.050,-d*.62,.10,0,24,0) if box else T(w*.93,-d*.42,.20,0,30,0); q.add(lathe([(.0001,.05),(.030,.05),(.036,.075),(.031,.13),(.036,.19),(.026,.225),(.0001,.232)],10),p_shell(S["pal"][1]),M); q.add(tube([(0,0,.05),(0,0,-.17)],[.0125,.0105],8),ST,M); q.add(rbox((.0165,.005,.028),.003,1),ST,M@T(0,0,-.185))
    if "earrings" in E:
        for s_ in(-1,1): # a resistor on its wire
            n=Part(); n.add(tube([(0,0,0),(0,0,-.060)],.0065,6),AU); n.add(lathe(curve([(.0001,-.055),(.030,-.066),(.024,-.105),(.030,-.146),(.0001,-.157)],5)[::-1],18),p_shell("#E9C79A" if lum(rgb(S["pal"][1]))>.6 else mix_hex(S["pal"][1],"#FFFFFF",.3))); [n.add(lathe([(.0285,z),(.0285,z+.012)],18),p_wire(k)) for z,k in((-.086,"#FF3D55"),(-.110,S["pal"][0]),(-.134,"#FFB020"))]; n.add(ball(.014,(8,6)),AU,T(0,0,-.168)); o=n.obj("ear",c.head); o.location=(s_*(w+.075 if box else w*.96),-.05 if box else -.10,-.075 if box else -.10); c.dangle.append(o)
    if "headphones" in E:
        for s_ in(-1,1): X=s_*(w+.035 if box else w*.95); q.add(lathe([(.0001,0),(.150,0),(.175,.025),(.175,.085),(.150,.110),(.0001,.112)],32),T2,T(X,0,.0,0,s_*90)); q.add(lathe([(.120,.108),(.120,.120),(.095,.128),(.0001,.128)],28),DK,T(X,0,0,0,s_*90)); torus(q,T(X+s_*.122,0,0,0,90),.106,.010,p_led(S["pal"][0],1.2),28,6)
        P=curve([(-(w+.115),0,.12),(-(w+.105),0,h*.72),(-w*.72,0,h+.235),(0,0,h+.300),(w*.72,0,h+.235),(w+.105,0,h*.72),(w+.115,0,.12)],7); q.add(tube(P,.036,9,(0,1,0),.55),T2); q.add(tube(P[7:-7]+A_(0,0,-.022),.030,8,(0,1,0),1.6),DK); P=curve([(-(w+.13),-.02,-.12),(-(w+.10),-d-.02,-.27),(-w*.78,-d-.13,-.31)],7) if box else curve([(-(w+.10),-.02,-.10),(-w*.95,-d*.55,-.27),(-.345,float(f(-.345,-.36)[1])-.055,-.375)],7); q.add(tube(P,.0125,7),ST); q.add(ball((.048,.036,.034),(14,9)),DK,T(*P[-1])); q.add(ball(.014,(8,6)),p_led(S["pal"][1],1.5),T(*(P[-1]+A_(.0,-.036,0))))
    q.obj("extras",c.head); n=Part(); B=c.B; z1=c.z1
    if "scarf" in E: # a flat cable round the neck, one end hangs down in front
        col=[p_wire(S["pal"][1]),p_wire(mix_hex(S["pal"][1],"#FFFFFF",.35))]; R=c.nr
        for i in range(4): q_=[(R[0]*(1.0+.05*math.sin(i))*math.cos(a),R[1]*math.sin(a),z1+(.030 if c.kind!=1 else -.115)+.046*i+.030*math.sin(a+.6)) for a in np.arange(40)*TAU/40]; q_=np.array(q_); q_[:,0]=R[0]*(1.0+.05*math.sin(i))*_sg(np.cos(np.arange(40)*TAU/40),c.ne); q_[:,1]=R[1]*_sg(np.sin(np.arange(40)*TAU/40),c.ne); n.add(tube(q_,.0275,8,loop=True),col[i%2])
        zz=np.linspace(0,1,15); x0=c.sx; ze=c.z0+(z1-c.z0)*(.18 if c.kind==0 else .30)
        for i in range(5): x=x0+(i-2)*.036; X=x+.045*zz+.012*np.sin(zz*5); Z=z1+.06-(z1+.06-ze)*zz; P=B.at(X,np.minimum(Z,z1-.02),.042); P=np.concatenate([[(X[0],-R[1]*.80,z1+.150),(X[0],-R[1]-.045,z1+.125),(X[0],P[0,1]*.55-R[1]*.45-.03,z1+.085),(X[0],P[0,1]-.004,z1+.030)],P[1:]]) if c.kind!=1 else np.concatenate([[(X[0],P[0,1]+.07,z1-.055),(X[0],P[0,1]+.02,z1-.125)],P[Z<z1-.15]]); n.add(tube(P,.0195,7),col[i%2])
        plug(n,B.M(x0+.045+.012*math.sin(5),ze+.01,.040),.098,.085,p_shell(S["pal"][0]))
    if "lanyard" in E:
        zc=c.z0+(z1-c.z0)*(.46 if c.kind==0 else .52); [n.add(tube(np.concatenate([[(s_*c.nr[0]*.92,-c.nr[1]*.5,z1+.02)],B.at(np.linspace(s_*c.nr[0]*.80,s_*.012,8),np.linspace(z1-.055,zc+.10,8),.046)]),.0125,7),p_wire(S["pal"][0])) for s_ in(-1,1)]; M=B.M(0,zc,.050); n.add(plate([(-.075,-.10),(.075,-.10),(.075,.055),(.035,.10),(-.075,.10)],.010,.004),p_label("#F4F7FB"),M); n.add(plate(rrect(.034,.030,.008,3,-.022,.030),.004,.002),AU,M@T(0,-.012,0)); [n.add(rbox((.046,.002,.007),.002,1),p_wire(S["pal"][0]),M@T(-.008,-.012,z)) for z in(-.030,-.058)]; n.add(rbox((.020,.012,.012),.004,1),ST,M@T(0,0,.105))
    n.obj("worn",c.body)
# ---------- clothes: housings, plates and cables ----------
def light_at(c,M,r,kind,ph=0.): c.led.append((np.stack([OCT[:,0]*r,0*OCT[:,0]-.002,OCT[:,1]*r],1)@np.array(M)[:3,:3].T+np.array(M)[:3,3],kind,ph)) # one small light: run (chases), gauge (charge), dot (colour of the mood)
def lights(q,c,M,n,step_,r,kind="run",m=None,up=True):
    """A row of lights in a dark slot."""
    a=(n-1)/2*step_; q.add(plate(rrect(r*1.7,a+r*1.8,r*1.2,4) if up else rrect(a+r*1.8,r*1.7,r*1.2,4),.007,.003),m or p_dark(),M)
    for i in range(n): light_at(c,M@T(0 if up else (i-(n-1)/2)*step_,-.0095,(i-(n-1)/2)*step_ if up else 0),r,kind,i/n)
def gauge(q,c,M,k=1.):
    """A battery that shows how much strength is left."""
    q.add(plate(rrect(.110*k,.052*k,.016*k,3),.010,.004),p_dark(),M); q.add(plate(rrect(.010*k,.024*k,.005*k,2,.121*k),.008,.003),p_steel(),M); q.add(tube(np.stack([(o:=rrect(.110*k,.052*k,.016*k,3))[:,0],np.full(len(o),-.010),o[:,1]],1),.0055*k,6,(0,-1,0),loop=True),p_steel(),M)
    for i in range(4):
        a=[(-.018*k,-.030*k),(.018*k,-.030*k),(.018*k,.030*k),(-.018*k,.030*k)]; P=np.array([(x+(-.072+.048*i)*k,-.0125,z) for x,z in a for _ in (0,1)])@np.array(M)[:3,:3].T+np.array(M)[:3,3]; c.led.append((P,"gauge",i/4))
def fan(c,M,r,par=None):
    """A round fan with a ring of light: it turns faster when the mood heats up."""
    q=Part(); q.add(lathe([(r*1.22,-.012),(r*1.24,.010),(r*1.10,.022),(r*1.02,.020),(r*1.0,-.004),(.0001,-.006)][::-1],40),p_dark("#10141B"),M@Y90); o=q.obj("fanbox",par or c.body); g=Part(); torus(g,Y90@T(0,0,.020),r*1.10,.0105,p_signal(1.),36,7); s=g.obj("fanlight",par or c.body,at=M); c.sig.append(s); b=Part(); u=np.linspace(0,1,5)[:,None]; v=np.linspace(-1,1,3)[None]
    for i in range(7): a=i*TAU/7+.55*u; R=r*(.22+.70*u); wd=.20+.14*u; an=a+v*wd; Y=np.broadcast_to(-.012-.016*v,an.shape); b.add(sheet(np.stack([R*np.cos(an),Y,R*np.sin(an)],-1)),p_steel("#AEBBC8",.35)); b.add(sheet(np.stack([R*np.cos(an),Y+.002,R*np.sin(an)],-1),flip=True),p_steel("#AEBBC8",.35))
    b.add(lathe([(r*.27,0),(r*.27,.022),(r*.20,.034),(.0001,.036)],20),p_shell(S["pal"][1]),Y90); f=b.obj("blades",par or c.body,at=M); c.fans.append((f,M))
def fold_plate(q,B,line,push,th,m): # a flat plate with its own outline, for the flat fronts
    M=B.M(0,float(np.mean([z for x,z in line])),push); z0=float(np.mean([z for x,z in line])); q.add(plate([(x,z-z0) for x,z in line],th/2,min(.008,th*.4)),m,M@T(0,-th/2,0))
def clothes(c,look):
    """Every cut is another housing: cells, plates, bumpers, fins and flat cables."""
    n=look.get("wear","tee"); B=c.B; z0,z1=c.z0,c.z1; L=z1-z0; V_=lambda v:z0+L*v; wo=bool(look.get("woman")); t1=look.get("top") or S["pal"][0]; t2=look.get("top2") or S["pal"][1]; q=Part(); ST,DK,AU=p_steel(),p_dark(),p_gold(); C1=(p_rubber if n=="hoodie" else p_shell)(t1); C2=p_shell(t2); C3=p_shell(mix_hex(t1,"#000000",.26)); W=lambda z:B.w*float(B.k(z)); k0=c.kind==0; ln=lambda z,push,r,m,ends=None:q.add(tube(B.ring(z,push),r,7,loop=True),m); hot=S["pal"][1] if n!="kurta" else t2
    c.neckm=C2; box=B.e>3; cover=W(z1)
    if n=="tee":
        if k0: # three cells of a battery, held by a band
            R=B.w/3*1.08; X=B.w-R
            for x in(-X,0,X): q.add(lathe([(.0001,z0),(R-.02,z0),(R,z0+.02),(R,z1-.075),(R-.012,z1-.055),(R-.030,z1-.050)],32),C1,T(x,0,0)); q.add(lathe([(R-.032,z1-.054),(R-.036,z1-.030),(R*.44,z1-.026),(R*.42,z1-.0),(.0001,z1+.002)],28),ST,T(x,0,0)); q.add(tube([(x+(R+.001)*math.cos(a),(R+.001)*math.sin(a),z1-.115) for a in np.arange(32)*TAU/32],.0075,6,loop=True),AU)
            BB=Body(B.w+.016,R+.018,4.); q.add(BB.mesh(V_(.17),V_(.66),.018,72,2),C2 if lum(rgb(t2))>.02 else p_shell(mix_hex(t1,"#FFFFFF",.55))); gauge(q,c,BB.M(0,V_(.415),.004),1.35); q.add(rbox((X+.04,.05,.020),.012,2),DK,T(0,0,z1+.004)); c.B=BB
        else: q.add(B.mesh(z0,z1,.05),C1); ln(V_(.86),.003,.012,C2); ln(V_(.80),.003,.006,AU); gauge(q,c,B.M(0,V_(.50),.006),1.7); [q.add(on_line(B,np.full(12,s_*W(V_(.5))*.62),np.linspace(V_(.08),V_(.72),12),.003,.007),C3) for s_ in(-1,1)]
    elif n=="shirt":
        q.add(B.mesh(z0,z1,.050),C1); [q.add(on_line(B,np.full(10,s_*.050),np.linspace(V_(.03),V_(.92),10),.002,.0055,6),C3) for s_ in(-1,1)]; lights(q,c,B.M(0,V_(.43),.008),5,L*.150,.021); u=1. if k0 else 1.25
        for s_ in(-1,1): fold_plate(q,B,[(s_*.018,z1-.020),(s_*cover*.66,z1+.020),(s_*cover*.60,z1-.105*u),(s_*.120*u,z1-.185*u)],.012,.026,C2 if lum(rgb(t2))>.10 else p_label("#EAF1F7"))
        x=.56*W(V_(.66)); M=B.M(x,V_(.62),.006); q.add(plate([(-.075,-.075),(-.055,-.095),(.055,-.095),(.075,-.075),(.075,.070),(-.075,.070)],.012,.005),C3,M); [q.add(tube([(x,.004,.05),(x,.004,.112+.020*(x>.04))],.0115,8),m,M) for x,m in((.022,C2 if lum(rgb(t2))>.1 else ST),(.050,p_shell(S["pal"][0] if t1!=S["pal"][0] else "#F2303F")))]; light_at(c,M@T(-.040,-.014,.035),.0115,"dot"); [screw(q,B.M(s_*W(V_(.08))*.80,V_(.09),.0),.020) for s_ in(-1,1)]
    elif n=="hoodie":
        q.add(B.mesh(z0,z1,.085),C1); [ln(V_(v),.004,.021,C3) for v in(.045,.105,.165)]; R=c.nr; a=np.arange(44)*TAU/44; g=1.36 if c.kind==0 else 1.12 if c.kind==2 else 1.; X_,Y_=R[0]*g*_sg(np.cos(a),c.ne),R[1]*g*_sg(np.sin(a),c.ne); tk=.082 if c.kind!=1 else .058; q.add(tube(np.stack([X_,Y_+.015,z1+.010+.055*np.sin(a)],1),tk,12,loop=True),C1); q.add(tube(np.stack([X_,Y_-.030*tk/.082,z1+.060*tk/.082+.055*np.sin(a)],1),.020,8,loop=True),C2)
        u=1. if k0 else 1.3; pad(q,B,V_(.215),V_(.50),lambda v:-(.255-.085*v**2)*u,lambda v:(.255-.085*v**2)*u,C3,.0,.030); [q.add(plate(rrect(.050*u,.016*u,.006,2),.006,.002),DK,B.M(s_*.105*u,V_(.37),.034,s_*-12)) for s_ in(-1,1)]
        for s_ in(-1,1): X=np.linspace(s_*.105,s_*.120,9); Z=np.linspace(z1-.03,V_(.56),9); P=B.at(X,Z,np.interp(np.arange(9),(0,2,8),(.075,.055,.030))); q.add(tube(P,.0125,7),C2); M=Matrix.Translation(V(P[-1])); q.add(tube([(0,0,.01),(0,0,-.055)],.0205,9),DK,M); q.add(tube([(0,0,-.055),(0,0,-.105)],[.0125,.0085],8),AU,M)
        fan(c,B.M(.52*W(V_(.74)),V_(.715),.004),.072*u)
    elif n=="apron":
        q.add(B.mesh(z0,z1,.050),C1); A2=p_shell(t2 if lum(rgb(t2))>.012 else mix_hex(t2,"#5A6B86",.22),.42,.12); ed=p_wire(S["pal"][0]); lo=.62 if k0 else .58; zt=V_(.80); zb=z0+(.02 if k0 else .06)
        xr=lambda v:np.where(v>lo,.265+(.0 if k0 else .07)-.03*(v-lo),(.335 if k0 else .47)*np.ones_like(v)); pad(q,B,zb,zt,lambda v:-xr(np.asarray(v)),xr,A2,.004,.030,9,24); e=np.array([(-1,1.),(-1,lo+.012),(-1,lo-.012),(-1,0),(1,0),(1,lo-.012),(1,lo+.012),(1,1.)]); Xe=np.array([s_*float(xr(np.asarray(v)))*.94 for s_,v in e]); Ze=zb+.025+(zt-zb-.05)*e[:,1]; u=np.linspace(0,1,9); i=np.arange(8); Pl=lambda a,b:(Xe[a]+(Xe[b]-Xe[a])*u,Ze[a]+(Ze[b]-Ze[a])*u); [q.add(on_line(B,*Pl(a,(a+1)%8),.035,.0075,6),ed) for a in i]
        for s_ in(-1,1): X=np.linspace(s_*.215*(1 if k0 else 1.3),s_*min(cover*.80,c.nr[0]*1.25),10); Z=np.linspace(zt-.05,z1-.012,10); P=B.at(X,Z,.034); P=np.concatenate([P,[P[-1]+A_(0,.10,.030),P[-1]+A_(0,.24,.010)]]); q.add(tube(P,.0215,8),A2); q.add(lathe([(.034,0),(.034,.012),(.020,.020),(.0001,.021)],18),AU,B.M(s_*.215*(1 if k0 else 1.3),zt-.05,.034)@Y90)
        M=B.M(.0,V_(.32 if k0 else .30),.038); w_=.165 if k0 else .24; q.add(plate(rrect(w_,.095,.022,3),.014,.006),p_shell(mix_hex(t2,"#7A8CA8",.30)),M); [q.add(rbox((.0035,.006,.085),.002,1),ed,M@T(x,-.014,0)) for x in(-w_*.33,w_*.33)]; q.add(tube([(-w_*.66,.0,.05),(-w_*.66,.0,.205)],.0190,9),p_shell("#E8453C"),M); q.add(tube([(-w_*.66,.0,.205),(-w_*.66,.0,.215)],.024,9),ST,M); [q.add(tube(curve([(x*.3,.0,.06),(x,.0,.15),(x*1.5,.0,.205)],4),.012,7),ST,M@T(w_*.02,0,0)) for x in(-.030,.030)]; q.add(rbox((.030,.008,.075),.004,1),AU,M@T(w_*.66,0,.115)); lights(q,c,B.M(0,V_(.655),.036),6,.046,.0145,"run",None,False)
    elif n=="jacket":
        q.add(B.mesh(z0,z1,.045),C1); IV=p_label("#EDF3F8"); vb=V_(.36); u=1. if k0 else 1.28; top_=z1-.006; pad(q,B,vb,top_,lambda v:-(.012+.170*u*v),lambda v:.012+.170*u*v,IV,.0,.010,7,10); D_=p_shell(mix_hex(t1,"#FFFFFF",.17) if lum(rgb(t1))<.10 else mix_hex(t1,"#000000",.24))
        for s_ in(-1,1): fold_plate(q,B,[(s_*.020,vb-.010),(s_*.165*u,top_+.004),(s_*min(cover*.84,.33*u),top_-.030),(s_*min(cover*.82,.335*u),top_-.165),(s_*.235*u,top_-.180),(s_*.245*u,top_-.235),(s_*.10*u,vb+.02)],.010,.030,D_)
        for i,(v,w_) in enumerate(((.90,.040),(.79,.052),(.665,.062),(.545,.056))): z=V_(v); q.add(plate([(-w_*.62*u,L*.052),(w_*.62*u,L*.052),(w_*u,-L*.050),(0,-L*.076),(-w_*u,-L*.050)] if i else [(-w_*u,.040),(w_*u,.040),(w_*.55*u,-.036),(-w_*.55*u,-.036)],.012,.005),C2,B.M(0,z,.018+.002*(i%2)))
        [light_at(c,B.M(0,V_(v),.014),.021,"run",i/2) or q.add(lathe([(.032,0),(.032,.010),(.024,.013)],18),AU,B.M(0,V_(v),.0)@Y90) for i,v in enumerate((.24,.10))]; x=.62*W(V_(.62)); q.add(rbox((.070,.010,.013),.005,1),D_,B.M(-x,V_(.60),.006,-6)); q.add(plate([(-.040,0),(.045,0),(.020,.055),(-.015,.045)],.006,.002),IV,B.M(-x,V_(.60)+.012,.004,-6))
        if box: [fins(q,T(s_*(cover-.070),0,z1-.012),.060,B.d*.62,.055,5,D_) for s_ in(-1,1)]
    elif n=="coat":
        q.add(B.mesh(z0,z1,.045,64,9),C1); IV=p_shell(t2) if lum(rgb(t2))>.10 else p_label("#EDF3F8"); u=1. if k0 else 1.25; pad(q,B,z0+.03,z1-.010,lambda v:-(.095+.055*v)*u,lambda v:(.095+.055*v)*u,IV,.0,.012,7,12)
        for s_ in(-1,1):
            a,b=(lambda v:s_*(.098+.056*v)*u),(lambda v:s_*np.interp(z0+.01+(z1-.012-z0-.01)*np.asarray(v),B.Z,B.K)*B.w*.80); pad(q,B,z0+.01,z1-.012,a if s_>0 else b,b if s_>0 else a,C1,.004,.034,7,14); fold_plate(q,B,[(s_*.120*u,V_(.62)),(s_*.165*u,z1+.002),(s_*min(cover*.86,.35*u),z1-.020),(s_*min(cover*.82,.33*u),z1-.150)],.036,.024,C3)
            q.add(plate(rrect(.080*u,.055*u,.014,3),.012,.005),C3,B.M(s_*W(V_(.30))*.56,V_(.30),.040,s_*4)); [light_at(c,B.M(s_*.150*u,V_(v),.044),.018,"run",(i+.5*(s_>0))/3) or q.add(lathe([(.028,0),(.028,.008),(.021,.011)],16),AU,B.M(s_*.150*u,V_(v),.034)@Y90) for i,v in enumerate((.50,.38,.26))]
        zb=V_(.56); [q.add(tube(B.ring(zb+d_,.036),.012,7,loop=True),p_wire(mix_hex(t1,"#000000",.45))) for d_ in(-.020,.0,.020)]; q.add(rbox((.050,.012,.042),.010,2),AU,B.M(0,zb,.050)); q.add(rbox((.028,.016,.022),.004,1),DK,B.M(0,zb,.052))
        if box: [[q.add(rbox((.028,B.d*.70,.0085),.003,1),ST,T(s_*(W(z)+.004),0,z)) for z in V_(np.linspace(.12,.46,7))] for s_ in(-1,1)]
    elif n=="kurta":
        q.add(B.mesh(z0,z1,.045,64,9),C1); u=1. if k0 else 1.2; pad(q,B,V_(.40),z1-.008,-.058*u,.058*u,C2,.0,.014,5,8); [light_at(c,B.M(0,V_(v),.016),.0205*u,"run",i/5) for i,v in enumerate((.90,.80,.70,.60,.50))]; ln(z0+.085*u,.004,.012,C2); ln(z0+.170*u,.003,.007,AU); ln(z0+.205*u,.003,.005,C2)
        N=15 # the hem is the edge of a card with gold contacts
        for i in range(N): x=(-1+2*(i+.5)/N)*W(z0+.05)*.90; q.add(rbox((W(z0)*.90/N*.62,.006,.040*u),.003,1),AU,B.M(x,z0+.046*u,.004))
        a=np.arange(40)*TAU/40; R=c.nr; [q.add(tube(np.stack([(R[0]*1.05)*_sg(np.cos(a),c.ne),(R[1]*1.08)*_sg(np.sin(a),c.ne),np.full(40,z1+.020+.032*i)],1),.021,8,loop=True),C2) for i in(0,1)]
        for s_ in(-1,1): # vines of traces beside the row of buttons
            for v in(.86,.74,.62,.50): z=V_(v); q.add(on_line(B,s_*A_(.060,.095,.120,.120)*u,A_(z,z,z+.028,z+.060),.003,.0052,5),AU); q.add(lathe([(.015,0),(.015,.005),(.0001,.006)],10),AU,B.M(s_*.120*u,z+.070,.0)@Y90)
    else: # drape: a can with a flat cable laid across it
        q.add(B.mesh(z0,z1,.040,64,9),C1); ln(V_(.93),.002,.016,C3); ln(V_(.885),.003,.007,AU); ln(z0+.05,.004,.020,C2); ln(z0+.095,.003,.007,AU); ln(z0+.125,.003,.005,AU); cc=[p_wire(t2),p_wire(mix_hex(t2,"#FFFFFF",.35)),p_wire(mix_hex(t2,S["pal"][0],.45))]
        N=11
        for i in range(N): # from the hip on the left over the shoulder on the right
            k=i/(N-1); v=np.linspace(0,1,22); X=-W(V_(.40))*.985+(W(V_(.40))*.985+cover*(.52+.42*k))*v; Z=V_(.38-.26*k)+(z1-.012-V_(.38-.26*k))*v**(1.35-.25*k); X=np.clip(X,-W(V_(.4))*.99,None); P=B.at(X,Z,.022); P=np.concatenate([P,[P[-1]+A_(.005,.09,.045),P[-1]+A_(.02,B.d*1.2,.0),P[-1]+A_(.03,B.d*1.9,-.25)]]); q.add(tube(P,.0205,7),AU if i in(0,N-1) else cc[(i//2)%3])
        for i in range(6): x=(-.55+.16*i)*W(z0+.2); z=np.linspace(z0+.15,V_(.30+.02*i),9); q.add(on_line(B,x*np.linspace(1.12,.70,9),z,.004,np.linspace(.024,.012,9)),cc[i%3])
    ring_=c.nr; q.add(lathe([(ring_[0]*.62,z1-.02),(ring_[0]*.62,z1+.018),(ring_[0]*.50,z1+.034),(.0001,z1+.036)],28),DK) if c.kind==0 else None; c.torso=q.obj("clothes",c.body)
# ---------- what they roll and stand on ----------
def tyre(r=.235,w=.078,m=None):
    """A wheel round its own middle, so it can turn."""
    q=Part(); RB=p_rubber("#4A5668",.16); q.add(lathe([(.0001,-w*.80),(r*.55,-w*.80),(r*.60,-w*.55),(r*.72,-w),(r*.93,-w*.92),(r,-w*.55),(r,w*.55),(r*.93,w*.92),(r*.72,w),(r*.60,w*.55),(r*.55,w*.80),(.0001,w*.80)],36),RB,X90); [q.add(rbox((w*.98,.017,.014),.004,1),RB,T(rx=k*360/16)@T(0,0,r+.004)) for k in range(16)]
    for s_ in(-1,1): q.add(lathe([(.0001,0),(r*.50,0),(r*.47,.016),(r*.20,.022),(r*.17,.040),(.0001,.042)],24),m or p_shell(S["pal"][1]),T(s_*w*.80,0,0,0,s_*90)); [q.add(lathe([(.016,0),(.016,.010),(.0001,.011)],6),p_steel(),T(s_*(w*.80+.016),r*.34*math.cos(a),r*.34*math.sin(a),0,s_*90)) for a in np.arange(5)*TAU/5]
    return q
def legs(c,look,kind,zb,X=.21):
    """What touches the ground hangs on the root. Springs are stretched when the body goes up."""
    q=Part(); LO=p_shell(look.get("low") or "#33415F"); SH=p_shell(look.get("shoe") or mix_hex(S["pal"][1],"#FFFFFF",.15)); ST,DK=p_steel(),p_dark()
    for s_ in(-1,1):
        if kind=="wheels":
            r=.235; o=tyre(r).obj("wheel",c.root); o.location=(s_*X,0,r); c.wheels.append((o,r)); H_=Body(.112,.205,4.,*(((.28,.40,.56,zb+.1),(1.02,1.,.72,.80)) if zb>.5 else ((.28,zb+.1),(1.02,1.)))); q.add(H_.mesh(.285,zb+.09,.030,40,6),LO,T(s_*X,0,0)); q.add(tube(H_.ring(.305,.004,40)+A_(s_*X,0,0),.013,7,loop=True),SH); (q.add(lathe([(.050,0),(.050,.016),(.036,.024),(.0001,.025)],20),ST,T(s_*X,-.150,.545)@Y90) if zb>.5 else None)
        if kind=="springs":
            g=Part(); g.add(tube(helix((0,0,0),(0,0,1.),.088,5.2,14),.0225,7),ST); g.add(tube([(0,0,0),(0,0,1.)],.040,12),LO); L=zb+.03-.155; o=g.obj("spring",c.root); o.location=(s_*X,0,.155); o.scale=(1,1,L); c.susp.append((o,L)); q.add(rbox((.125,.205,.070),.055,4),SH,T(s_*X,-.055,.088)); q.add(rbox((.134,.218,.024),.022,3),p_label("#F2F6FA"),T(s_*X,-.055,.026)); q.add(lathe([(.105,.135),(.115,.150),(.100,.175),(.050,.180)],24),DK,T(s_*X,0,0)); [q.add(rbox((.060,.010,.009),.003,1),p_label("#FFFFFF"),T(s_*X,-.205+.055*i,.150+.010*i,-28)) for i in range(2)]
        if kind=="tracks":
            a=np.concatenate([np.linspace(-90,90,7),np.linspace(90,270,7)]); R=.185; cy=np.where(np.arange(14)<7,.135,-.135); path=np.stack([0*a,cy+R*np.cos(np.radians(a)),.195+R*np.sin(np.radians(a))],1); w=.108; q.add(sheet(np.stack([np.concatenate([path*A_(1,.0,.0)+A_(x,k*0,0)*1. if False else np.stack([np.full(len(path),x),path[:,1]*k,.195+(path[:,2]-.195)*k],1)[None]]) for x,k in((-w*.80,.0),(-w*.80,.90),(-w,.96),(-w,1.),(w,1.),(w,.96),(w*.80,.90),(w*.80,.0))])[:,0],True,True),p_rubber("#3C4656",.15),T(s_*X,0,0))
            P=curve(path,4,True); n=22; I=(np.arange(n)*len(P)/n).astype(int); tg=np.roll(P,-1,0)-np.roll(P,1,0)
            for i in I: q.add(rbox((w*.98,.017,.013),.004,1),p_rubber("#66748A",.18),T(s_*X+P[i,0],P[i,1],P[i,2],math.degrees(math.atan2(tg[i,2],tg[i,1]))))
            for y in(-.135,.0,.135): q.add(lathe([(.0001,0),(.075,0),(.070,.014),(.030,.020),(.0001,.021)],20),p_shell(S["pal"][1]),T(s_*(X+w*.82),y,.195,0,s_*90))
            q.add(Body(.100,.150,4.,(.34,zb+.1),(1.,.9)).mesh(.345,zb+.09,.030,36,3),LO,T(s_*X,0,0)); q.add(rbox((.110,.17,.022),.012,2),SH,T(s_*X,0,.400))
    if kind=="rollers":
        w=c.B.w*float(c.B.k(zb))*.80; q.add(Body(w,c.B.d*float(c.B.k(zb))*.80,c.B.e).mesh(.120,zb+.09,.030,48,2),LO)
        for x,y in((-w*.66,-.12),(0,-.17),(w*.66,-.12),(-w*.5,.14),(w*.5,.14)): q.add(lathe([(.074,.085),(.078,.130),(.0001,.133)],20),ST,T(x,y,0)); q.add(ball(.068,(18,12)),p_rubber("#1B2029",.14),T(x,y,.068))
    q.obj("legs",c.root)
# ---------- build 0: a screen on a spring ----------
CUT={ # half width, half depth, how square | from, to | heights and how wide there | legs | sleeve: how long, how wide
 "tee":((.405,.150,4.),(.86,1.60),((0,9),(1,1)),"wheels",(.24,.088)),"shirt":((.390,.235,5.),(.82,1.64),((.82,1.2,1.64),(.94,.97,1.)),"wheels",(.60,.080)),"hoodie":((.435,.300,3.2),(.80,1.64),((.80,1.12,1.64),(.92,1.05,.90)),"springs",(.62,.098)),"apron":((.405,.250,5.),(.80,1.64),((.80,1.64),(1.,.98)),"tracks",(.26,.090)),
 "jacket":((.470,.265,5.),(.78,1.66),((.78,1.15,1.60),(.78,.84,1.)),"wheels",(.64,.086)),"coat":((.425,.275,4.5),(.36,1.66),((.36,.80,1.15,1.50,1.66),(1.24,1.08,.94,1.,.98)),"tracks",(.62,.096)),"kurta":((.375,.245,4.),(.44,1.64),((.44,1.0,1.22,1.50,1.64),(1.40,1.08,.94,1.,.94)),"wheels",(.52,.080)),"drape":((.345,.300,2.),(.20,1.62),((.20,.80,1.16,1.42,1.62),(1.36,1.12,.84,1.,.86)),"rollers",(.24,.082))}
def pane(c,sw,sh,e=6.,rings=6,seg=56): a=np.arange(seg)*TAU/seg; r=np.linspace(1,0,rings+1)[:,None]; return sheet(c.front(r*sw*_sg(np.cos(a),e),r*sh*_sg(np.sin(a),e),0.),True)
def make_box(c,look):
    w_,h_,sq=look.get("head",[1,1,0]); wo=bool(look.get("woman")); wear=look.get("wear","tee"); k=.95 if wo else 1.; w,h,d,r=c.w,c.h,c.d,c.r=.600*(1+(w_-1)*.9)*k,.485*(1+(h_-1)*.9)*(.97 if wo else 1.),.225,.170-.10*sq; sw,sh=w-.078,h-.078; c.p=p=min(2*sw/16.7,2*sh/12.5); c.front=lambda x,z,push=0.:(lambda X,Z,G:np.stack([X,-(d+.016+.034*np.clip(1-(X/sw)**2,0,1)*np.clip(1-(Z/sh)**2,0,1))-G,Z],-1))(*np.broadcast_arrays(np.asarray(x,float),np.asarray(z,float),np.asarray(push,float)))
    c.crown=lambda x,y=0:h-r+math.sqrt(max(0,r**2-max(0,abs(x)-(w-r))**2)); (bw,bd,e),(z0,z1),(Z,K),leg,(sl,sr)=CUT[wear]; bw*=.93 if wo and wear not in("kurta","drape") else 1; c.B=Body(bw,bd,e,Z,K); c.z0,c.z1=z0,z1; c.hz=z1+.300+h; c.eyez=c.hz+.9*p; c.zm=-1.98*p; c.mk=1.; c.ex,c.ez,c.eyer,c.gy=4*p,.9*p,2.95*p,.050; c.nr=(.150,.135); c.sx=.115; c.arm0=(bw*float(c.B.k(z1-.17))+.055,0.,z1-.17); c.hold=(V((.38,-.60,1.60)),V((0,-.64,1.42))); c.fit=lambda q:q
    q=Part(); SK=c.mats["skin"]; ST,DK=p_steel(),p_dark(); TR=p_shell(S["pal"][0]); q.add(plate(rrect(w,h,r,9),d,.048),SK); q.add(plate(rrect(w-.052,h-.052,r*.78,8),.016,.007),DK,T(0,-d-.001,0)); q.add(pane(c,sw+.010,sh+.010),p_dark("#07090D",.30,.02),T(0,.004,0)); q.add(rbox((w*.74,.13,h*.74),.05,3),DK,T(0,d+.09,0)); [q.add(rbox((w*.50,.010,.010),.004,1),ST,T(0,d+.222,z)) for z in(-.12,-.06,0,.06,.12)]
    for s_ in(-1,1): q.add(lathe([(.0001,-.02),(.112,-.02),(.122,.008),(.122,.038),(.104,.052),(.0001,.054)],30),TR,T(s_*w,0,0,0,s_*90)); q.add(lathe([(.052,.050),(.052,.068),(.044,.076),(.0001,.077)],6),ST,T(s_*w,0,0,0,s_*90))
    q.add(lathe([(.0001,-.060),(.105,-.060),(.128,-.045),(.150,.0),(.150,.02)],30),DK,T(0,0,-h)); [q.add(rbox((.017,.004,.0045),.002,1),DK,T(-w*.62+.045*i,-d-.0005,-h+.026)) for i in range(4)]; q.add(ball((.011,.006,.011),(10,6)),p_led(S["pal"][1],1.6),T(w*.62,-d-.002,-h+.026)); q.obj("head",c.head)
    g=Part(); o=rrect(w-.050,h-.050,r*.80,8); g.add(tube(np.stack([o[:,0],np.full(len(o),-d-.006),o[:,1]],1),.0085,6,(0,-1,0),loop=True),p_signal(1.)); c.sig.append(g.obj("line",c.head)); g=Part(); g.add(pane(c,sw,sh),p_screen()); c.scr=g.obj("screen",c.head); c.pix=pixels(c,c.head,c.front,p); c.neck=lambda H:spring(A_(0,0,c.z1+.030),A_(0,0,1),np.array(H@V((0,0,-h-.055))),np.array((H.to_3x3()@V((0,0,1))).normalized()),.092,3.7,.0205)
    legs(c,look,leg,z0,{"tee":.235,"hoodie":.215,"apron":.225,"jacket":.215,"coat":.24,"kurta":.175}.get(wear,.215)); c.sleeves=[(.0,sl,sr*1.12,sr,p_shell(look.get("top") or S["pal"][0]))]+([(sl-.03,sl+.03,sr+.016,sr+.016,p_shell(look.get("top2") or S["pal"][1]))] if sl>.4 else [])
    n=Part(); [n.add(lathe([(.0001,-.055),(.098,-.055),(.106,-.030),(.106,.012),(.088,.028),(.0001,.030)],28),c.sleeves[0][4],T(s_*(c.arm0[0]-.02),0,c.arm0[2],0,s_*90)) or n.add(lathe([(.045,.026),(.045,.040),(.0001,.041)],6),ST,T(s_*(c.arm0[0]-.02),0,c.arm0[2],0,s_*90)) for s_ in(-1,1)]; n.obj("joint",c.body)
# ---------- moving parts ----------
def draw_ant(c,droop,sw):
    """Antennas: up when all is well, hanging when it is sad."""
    A,B=c.antm; parts=[]; s_=np.linspace(0,1,11)
    for i,a in enumerate(c.ant):
        x,y,z,a0,L=a if len(a)==5 else (a[0],a[1],c.crown(a[0],a[1])+.02,*a[2:]); d=1 if a0>=0 else -1; dr=droop*(1-.28*(i%2)); an=np.radians(a0+d*dr*(150-abs(a0))*s_**.8+sw*(16+7*i%3)*s_); st=L/10; P=np.concatenate([[(0,0)],np.cumsum(np.stack([np.sin(an),np.cos(an)],1)[1:]*st,0)]); Q=np.stack([x+P[:,0],y-.10*s_*droop-.03*s_,z+P[:,1]],1); parts+=[(tube(Q,np.linspace(.0175,.0095,11)*c.antk,7),A),(at_(ball(.040*c.antk,(14,9)),Q[-1]),B)]
    live(c,"ant",parts,c.head)
def draw_plait(c,sw):
    """Three fat cables, plaited, with a connector at the end."""
    HM,AC=c.plait; h=np.array(c.head.matrix_basis); top=h[:3,:3]@A_(-(c.w+.045),-.02,-.17)+h[:3,3]; B=c.B; ze=c.z0+(c.z1-c.z0)*(.42 if c.kind==0 else .34); xe=-.62*B.w*float(B.k(ze)); e=B.at(xe,ze,.085)+A_(sw*.10,0,0); m=B.at(-.86*B.w*float(B.k(c.z1-.20)),c.z1-.20,.12); P=bez(top,top+A_(-.015,-.05,-.22),m+A_(-.03+sw*.06,-.06,.16),e,46); s_=np.linspace(0,1,46); w=np.interp(s_,(0,.12,.8,1),(.030,.044,.040,.030)); d=unit(np.gradient(P,axis=0)); n=unit(A_(-.25,-1,.1)-d*(d@A_(-.25,-1,.1))[:,None]); b=np.cross(d,n); ph=s_*TAU*2.9; parts=[]
    for i in range(3): f=ph+i*TAU/3; parts.append((tube(P+b*(np.sin(f)*w)[:,None]+n*(np.sin(2*f)*w*.55)[:,None],w*.86,8,n),AC if i==2 else HM))
    F_=np.stack([b[-1],-n[-1],-d[-1]],1); at=lambda g:(g[0]@F_.T+P[-1],g[1],g[2],None); parts+=[(tube(P[-3:],.050,14),p_steel()),(at(rbox((.052,.032,.052),.014,2)),p_shell(S["pal"][0])),(at(at_(rbox((.038,.020,.026),.004,1),A_(0,0,-.072))),p_gold())]; live(c,"plait",parts,c.body)
def glow_of(red,blue,br):
    """The colour of the lights: that of the brand, red in anger, pale blue when sad."""
    a=rgb(S["pal"][0]); m=max(a[:3]); a=np.array(tone(a,1/max(.35,m))[:3]); return (a*(1-blue)+A_(.30,.52,1.)*blue)*(1-red)+A_(1.,.10,.05)*red
def since(o,t,f,k=6.):
    """How far something has turned when its speed follows the feelings: the sum over all changes."""
    K=o["keys"]; v=f(K[0])*t
    for a,b in zip(K,K[1:]):
        q=t-b["t"]
        if q>0: v+=(f(b)-f(a))*(q-(1-math.exp(-k*q))/k)
    return v
HOLD1=H((.40,-.53,1.12),(-.05,-.26,.96),(-.05,-.96,-.20),(.92,-.02,1.02),.12,.10); WIDE1=H((.36,-.46,1.16),(-.45,-.82,.15),(-.10,.25,1.),(.88,.0,1.04),.25,.14); CALL1=H((.70,-.20,2.10),(-.10,-.05,1.),(-1.,-.25,.1),(1.02,-.04,1.52),.55,.02)
def act(o,t,st,shot):
    c=o["c"]; s=o["seed"]; D=math.radians; F_=lambda k:MOOD[k["face"]]; m=step(o,t,F_); say,env=voice(o,t); br=m[0]; red,blue,charge=[min(1.,max(0.,float(v))) for v in m[1:4]]; nod,til,tw=m[5:8]; side,front,fwd,turn=m[9:13]; stretch=float(step(o,t,lambda k:F_(k)[8],5.,13.)); r_=rock(o,t,lambda k:F_(k)[5:13]); one=lambda f,a=8.5,w=9.5:float(np.clip(step(o,t,lambda k:1. if f(k) else 0.,a,w),-.08,1.08)); lk=look_about(t,s)*(1-.75*env); joy=max(0.,one(lambda k:k["face"]=="happy"))
    bl=max([0]+[math.cos(min(1,abs(t-b)/.13)*math.pi/2)**2 for b in o["blinks"]]); has=one(lambda k:bool(k.get("prop")) and not k.get("call")); wide=one(lambda k:k.get("prop") in WIDE and not k.get("call")); call=one(lambda k:bool(k.get("call"))); two=o["n"]>1; sd=-1 if two and o["i"]==1 else 1
    # rolling, leaning and the give of the springs below
    x,y,z=o["at"]; c.root.location=(x,y-float(fwd)*c.size,z); hop=joy*(.5-.5*math.cos(TAU*1.55*t+s)); dz=.055*hop+.0055*math.sin(1.9*t+s)+.012*say*env-.030*max(0,1-charge*3.2)+(.06*stretch if c.kind==1 else 0.); # the head
    nd=nod+1.05*r_[0]+3.2*lk[1]-3.2*say*env+(4 if c.kind==0 else 2)*max(0,has)*(1-env)*.6; tl=til+1.05*r_[1]+2.5*env*math.sin(2.1*t+s); tn=tw+.9*r_[2]+o.get("face",0)+(7.5 if c.kind==0 else 4.)*lk[0]*(1-.5*max(0,has))+4*sd*max(0,has-wide)*(1-env); tl=tl*(1-.6*call)+5*call; nd*=1-.4*call; k=c.one; side,front,turn=float(side)*c.bend+tl*k,float(front)*c.bend+nd*k,float(turn)+tn*k*1.2; R=Matrix.Rotation(D(turn+.6*r_[7]+1.6*lk[0]),4,"Z")@Matrix.Rotation(D(side+.7*r_[4]*c.bend+.5*math.sin(.9*t+s)),4,"Y")@Matrix.Rotation(D(front+.7*r_[5]*c.bend),4,"X"); v=V((0,0,c.pivot)); c.body.matrix_basis=Matrix.Translation(v+V((0,0,dz)))@R@Matrix.Translation(-v)
    for q,L in c.susp: q.scale=(1,1,L+dz)
    for q,r in c.wheels: q.rotation_euler=(float(fwd)/r,0,0)
    tn*=1-k; g=c.sway; c.head.matrix_basis=Matrix.Translation((g[0]*math.sin(D(tl)),-g[1]*math.sin(D(nd)),c.hz+c.give*stretch+.012*say*env))@Matrix.Rotation(D(tn),4,"Z")@Matrix.Rotation(D(tl*c.lean),4,"Y")@Matrix.Rotation(D(nd*c.lean),4,"X"); H_=c.head.matrix_basis
    if c.neck: live(c,"neck",[(c.neck(H_),p_steel())],c.body)
    # the hands
    L_,R_=[step(o,t,lambda k:PO[k["face"]][i],8.,8.8) for i in(0,1)]; talk=env*(1-max(0,has))*(1-call); q=A_(.07*math.sin(2.*t+s),-.12,.15+.08*math.sin(2.5*t+s+1)); L_[:3]+=q*A_(-1,1,1)*talk*.8; R_[:3]+=q*talk
    for k_,q in((-1,L_),(1,R_)): q[:3]+=A_(.010*math.sin(1.3*t+s+k_),0,.014*math.sin(1.9*t+s+k_)); q[2]+=dz
    if c.thing: x0,y0,z0=c.arm0; c.sh=lambda q:H_@V((q*x0,y0,z0-c.hz))
    L_,R_=c.fit(L_),c.fit(R_); h,w=c.hold; HO,WI=np.array(HOLD1),np.array(WIDE1); HO[0],HO[1],HO[2]=h.x+.02,h.y+.055,h.z-.585; WI[0]=c.wx; WI[2]=w.z-.300; HO[11]=c.arm0[0]+.46; WI[11]=c.arm0[0]+.44; HO[13]=WI[13]=c.arm0[2]-.46; lift=.04*joy
    HO[2]+=lift; WI[2]+=lift
    if sd>0: R_=R_+(HO-R_)*max(0,has)*(1-wide)
    else: L_=L_+(HO-L_)*max(0,has)*(1-wide); h=V((-h.x,h.y,h.z))
    R_=R_+(WI-R_)*wide; L_=L_+(WI-L_)*wide; ear=np.array(H_@V(c.earp)); CR=np.array(CALL1); CR[:3]=ear+A_(.045,-.050,-.27); CR[11]=c.arm0[0]+.55; CR[13]=(c.arm0[2]+ear[2])/2-.12; R_=R_+(CR-R_)*call
    if two:
        for q in(L_,R_): q[0],q[11]=[v if v<c.near else c.near+(v-c.near)*.25 for v in(q[0],q[11])]
    elif c.kind==1 and not c.thing:
        for q in(L_,R_): q[0],q[11]=[v if v<.82 else .82+(v-.82)*.45 for v in(q[0],q[11])]
    drive_arm(c,-1,L_,"L"); drive_arm(c,1,R_,"R"); sw=.05*math.sin(1.6*t+s)+.016*float(r_[1]+r_[2]); up=one(lambda k:k["face"] in("sad","tired"),4.,5.)
    if c.ant: draw_ant(c,max(0.,up)+.30*max(0,one(lambda k:k["face"]=="worried")),sw+.012*float(r_[0]))
    if c.plait: draw_plait(c,sw)
    # light
    c.tear=float(np.clip((blue-.35)/.3,0,1)); gz=(float(look_about(t,s,to=lambda v:np.round(v*1.25))[0])*(1-min(1,max(0,has)))+1.*sd*min(1,max(0,has-wide)))*min(1,max(0,one(lambda k:k["face"] in("calm","proud","shocked","tired","sad")))); img=c.show(c,o,t,say,env,bl,(br,red,blue),gz); col=glow_of(red,blue,br); sp=since(o,t,lambda k:.55+1.1*(k["face"]=="happy")+1.6*(k["face"]=="angry")-.35*(k["face"] in("sad","tired"))); C=np.zeros((len(c.led),3)); B1=np.array(p_bright(S["pal"][1])); green=A_(.25,1.,.35)
    for i,(P,kind,ph) in enumerate(c.led):
        if kind=="gauge": on=float(smooth((charge-ph)*4+.35)); C[i]=(B1*(1-red)+A_(1.,.12,.05)*red if charge>.30 else A_(1.,.16,.06)*(.75+.25*math.sin(3.*t)))*(on*1.05+.05)
        else: w_=max(0.,math.cos(TAU*(sp-ph)))**3; C[i]=((B1*(1-blue)+A_(.4,.6,1.)*blue)*(1-red)+A_(1.,.14,.06)*red)*(.24+.92*w_)*min(1.1,br)
    if c.leds: c.leds.show(C)
    pulse=.92+.08*math.sin(2.2*t+s)+.5*say*env
    for q in c.sig: q.color=(*col,1.25*br*pulse)
    if c.mou: k=max(.001,1-c.cover); c.mou.scale=(k,k,k); c.mou.location=(0,(1-k)*float(c.front(0,c.zm,0.)[1]),(1-k)*c.zm) # it makes room for the signs
    if c.scr: c.scr.color=(*col,.45*br)
    an=since(o,t,lambda k:4.2*F_(k)[4]); 
    for i,(q,M) in enumerate(c.fans): q.matrix_basis=M@Matrix.Rotation(an*(1 if i%2 else -1),4,"Y")
    e=V((D(nd*c.lean+front+.7*r_[5]),D(tl*c.lean+side+.7*r_[4]),0))
    for i,q in enumerate(c.dangle): q.rotation_euler=(-.85*e.x+.05*math.sin(2.2*t+i),-.85*e.y+sw*.9+.04*math.sin(1.8*t+i),0)
    for q,i,p_ in c.wisps: u=(t*.40+i*.37)%1; k=max(.01,math.sin(math.pi*u)**.7); q.location=p_+V((.012*math.sin(t*1.7+i),0,.07*u)); q.scale=(k,k,.55+.45*k)
    for q,s_ in c.hang: q.rotation_euler=(-.90*e.x-.03,-.90*e.y+sw*.7+s_*.02,0)
    if c.props:
        Bm=c.root.matrix_basis@c.body.matrix_basis; at=Bm@(h.lerp(w,min(1,max(0,wide)))+V((0,0,lift+dz))); at=at.lerp(Bm@V(ear+A_(.045,-.045,-.045)),min(1,max(0,call))); hand_over(o,t,Matrix.Translation(at)@Matrix.Rotation(D(-5*(1-call)),4,"X")@Matrix.Rotation(D(14*call),4,"Y")@Matrix.Rotation(D(-6*sd*(1-wide)*(1-call)+60*call),4,"Z")@Matrix.Scale(c.pk*((1-.04*wide)*(1-call)+.88*call),4))
def p_bright(h): c=rgb(h); m=max(c[:3]); return tone(c,1/max(.35,m))[:3]
def make(name,look,at,turn=0,scale=1):
    c=Ch(name,at,turn,scale); c.look=look; c.kind=S["kind"]%3; c.thing=bool(look.get("body")); c.size=scale; c.seed=sum(map(ord,name))%7; c.live={}; c.lay={}; c.tear=0.; c.grow=1.; c.hs=1.32; c.off=np.array(lit(rgb(S["pal"][0]),.0125)[:3]); c.ar=1.; c.give=1.; c.lean=1.; c.sway=(.30,.24); c.pivot=.80; c.wx=.40; c.near=.52; c.one=0.; c.bend=1.; c.sh=None; c.ne=2.; c.pk=1.16; c.antk=1.; c.gaze=None; c.mou=None; c.cover=0.; c.plait=c.neck=c.leds=c.scr=c.pix=None; c.show=show_screen
    for k in("sleeves","dangle","fans","wheels","susp","led","hang","ant","sig","wisps","irises","eyes"): setattr(c,k,[])
    def empty(n,par): o=bpy.data.objects.new(name+n,None); bpy.context.collection.objects.link(o); o.parent=par; return o
    c.empty=empty; c.body=empty("B",c.root); c.head.parent=c.body; c.col=colours(look); SK=look.get("skin") or "#B87444"; c.mats=dict(skin=p_alu(SK),cable=p_rubber("#232A36",.10),steel=p_steel(),dark=p_rubber("#1A202A",.10),ring=p_steel("#8E9BAA",.30)); c.antm=(p_steel(),p_led(S["pal"][1],1.4))
    if c.thing: make_thing(c,look)
    else: (make_box,make_block,make_round)[c.kind](c,look); clothes(c,look); hair(c,look); extras(c,look); c.earp=c.earp if hasattr(c,"earp") else (c.w+.05,-.05,-.02)
    if not c.ant and not c.thing and c.kind<2 and look.get("hair") not in("wrap",) and "headphones" not in (look.get("extra") or []): c.ant=[(c.w+.035,.03,.10,15,.40)]
    if c.led: c.leds=Lights("leds",c.led_on if hasattr(c,"led_on") else c.body,np.array([p for p,k,h in c.led]))
    me=(S["shot"].get("people") or [{}]*9)[int(name[1:]) if name[1:].isdigit() else 0]; kinds={("phone" if k.get("call") else k.get("prop","")) for k in me.get("keys",[])}|{me.get("prop","")}; c.props={k:Gadget(k,S["shot"].get("accent") or S["pal"][0]) for k in sorted(kinds) if k}
    act(dict(c=c,keys=[dict(t=0,face="calm")],talk=[],at=at,turn=turn,face=0,seed=0.,blinks=[],n=1,i=0),0,None,S["shot"]); return c
def show_screen(c,o,t,say,env,bl,m,gz): c.pix.show(screen_face(c,o,t,say,env,bl,m,gz).reshape(-1,3))
# ---------- night, neon and the board under their wheels ----------
def night_sky():
    """Long soft lights that only the metal and the clear coat see: cool in front, the brand at both sides."""
    w=bpy.data.worlds.new("w"); bpy.context.scene.world=w; w.use_nodes=True; w.probe_resolution="512"; w.sun_threshold=0; w.use_sun_shadow=False; s=Sh.__new__(Sh); s.t=w.node_tree; s.t.nodes.clear(); o=s.t.nodes.new("ShaderNodeOutputWorld"); X,Y,Z=s.node("SeparateXYZ",{"Vector":s.node("TexCoord").outputs["Generated"]}).outputs; az=s.f("ARCTAN2",X,s.f("MULTIPLY",Y,-1.)); D=math.radians
    def strip(a,b,z0,z1,p): return s.f("MULTIPLY",s.f("MULTIPLY",s.ramp(s.f("ABSOLUTE",s.f("SUBTRACT",az,D(a))),D(b),D(b*.5)),s.ramp(Z,z0,z0+.2)),s.f("MULTIPLY",s.ramp(Z,z1,z1-.2),p))
    e=lambda c,k:s.node("Emission",{"Color":c,"Strength":k}).outputs[0]; A,B=[(*p_bright(h),1) for h in S["pal"][:2]]; cool=s.f("ADD",strip(-46,13,-.1,.80,4.2),strip(28,6,.30,.9,1.8)); x=s.add(e((.80,.90,1.,1),cool),s.add(e(mixc(A,(1,1,1),.12),s.f("ADD",strip(104,9,-.5,.9,1.9),strip(150,9,.34,.95,2.6))),e(mixc(B,(1,1,1),.12),s.f("ADD",strip(-108,9,-.5,.9,1.9),strip(-152,9,.34,.95,2.6))))); amb=lit(mixc(rgb(S["pal"][0]),rgb("#5A78C8"),.55),.16); s.t.links.new(s.add(x,e(amb,s.ramp(Z,-.4,1.,.22,.85))),o.inputs[0])
def start(shot):
    global GAP; S.clear(); GAP=(.80,.88,.86)[shot.get("kind",0)%3]; pal=list(shot.get("pal") or ["#00B3A4","#C9FF45","#0D1A2B"]); S.update(shot=shot,m={},pal=pal,kind=shot.get("kind",0),pulse=[]); A,B,D=[rgb(x) for x in pal[:3]]; w=rgb(shot.get("wall") or pal[2]); k={"problem":0,"answer":2}.get(shot.get("mood"),1); base=mixc(mixc(D,w,.3),A,.25)
    S["c"]=dict(deep=lit(mixc(D,rgb("#0A1430"),.35),(.0040,.0055,.0075)[k]),hot=lit(mixc(base,A,(.15,.35,.50)[k]),(.030,.050,.080)[k]),board=lit(mixc(mixc(D,A,.35),rgb("#0B2A3A"),.25),(.0085,.011,.014)[k]),line=lit(mixc(A,(1,1,1),.06),.20),dim=lit(mixc(D,A,.45),.020),far=lit(mixc(mixc(D,A,.40),rgb("#1B3566"),.35),(.012,.017,.024)[k]),k=k)
def trace(q,pts,w=.024,ph=0.,br=1.,z=.006,m=None):
    """A lit line on the board with corners of 45 degrees. Its points know how far along they are, so a light can run on it."""
    P=np.asarray(pts,float); d=np.diff(P,axis=0); L=np.concatenate([[0],np.cumsum(np.hypot(*d.T))]); u=d/np.maximum(1e-9,np.hypot(*d.T))[:,None]; n=np.stack([-u[:,1],u[:,0]],1); a=np.concatenate([n[:1],n]); b=np.concatenate([n,n[-1:]]); mi=unit(a+b); mi=mi/np.maximum(.5,(mi*a).sum(1))[:,None]; k=len(P); X=np.stack([P-mi*w/2,P+mi*w/2],1); f=np.array([br(*p) if callable(br) else br for p in P]); C=np.stack([np.repeat(L,2),np.full(2*k,ph),np.repeat(f,2),np.ones(2*k)],1); q.add((np.concatenate([X,np.full((k,2,1),z)],-1).reshape(-1,3),np.tile([0,0,1.],(2*k,1)),quads(k,2)[:,::-1],None),m,col=C)
def light(shot,w,h):
    sc=bpy.context.scene; R=sc.render; R.engine="BLENDER_EEVEE"; sc.eevee.taa_render_samples=12; sc.eevee.use_raytracing=True; sc.eevee.ray_tracing_options.trace_max_roughness=.16; sc.eevee.use_fast_gi=False; R.resolution_x=w; R.resolution_y=h; R.fps=FPS; R.use_persistent_data=True; sc.view_settings.view_transform="Khronos PBR Neutral"; R.image_settings.file_format="PNG"; R.image_settings.compression=5; night_sky(); C=S["c"]; A,B=S["pal"][:2]
    if shot.get("wall",""):
        q=Part(); x=np.linspace(-20,20,61)[None]; z=np.linspace(-1,19,61)[:,None]; g=np.exp(-((x/3.8)**2+((z-2.2)/2.7)**2)); f=np.clip(g+.35*np.exp(-((x/9)**2+((z-.3)/1.7)**2)),0,1)[...,None]; q.add(sheet(np.stack(np.broadcast_arrays(x,11.,z),-1)),m_paint(),col=np.concatenate([np.array(C["deep"][:3])*(1-f)+np.array(C["hot"][:3])*f,np.ones_like(f)],-1).reshape(-1,4)); fl=Sh("floor"); q.add((A_((-30,-16,0),(30,-16,0),(30,11,0),(-30,11,0)),np.tile([0,0,1],(4,1)),np.array([[0,1,2,3]]),None),fl.done(fl.bsdf(C["board"],.14,C["board"],.45,spec=.85))); S["floor"]=q.obj("room"); board_lines(shot)
    else: R.film_transparent=True; R.image_settings.color_mode="RGBA"
    area((-2.7,-5.4,4.6),1.3,560,(1.,.97,.93),(0,0,1.7)); area((3.4,-4.6,2.6),2.2,150,(.82,.90,1.),(0,0,1.6),shadow=False); rims=[area((3.0,2.8,3.0),1.0,115,p_bright(A),(0,0,1.9),shadow=False),area((-3.0,2.6,2.6),1.0,95,p_bright(B),(0,0,1.7),shadow=False)]; no_blobs(); c=bpy.data.cameras.new("c"); q=bpy.data.objects.new("c",c); bpy.context.collection.objects.link(q); sc.camera=q; c.clip_end=80; return q
def no_blobs():
    """The rim lights leave the floor out."""
    fl=S.get("floor"); L=[o for o in bpy.data.objects if o.type=="LIGHT" and not o.data.use_shadow and not o.name.startswith("warm")]
    st=S.get("set")
    if st: # the set gets a softer light of its own, so the people stand out
        for o in [o for o in bpy.data.objects if o.type=="LIGHT" and o.data.use_shadow]: k=bpy.data.collections.new("no set"); k.objects.link(st); o.light_linking.receiver_collection=k; [setattr(x.light_linking,"link_state","EXCLUDE") for x in k.collection_objects]
        area((-2.4,-4.6,5.4),2.6,270,(.90,.95,1.),(0,2.4,1.9),shadow=False); k=bpy.data.collections.new("only set"); k.objects.link(st); bpy.context.collection.objects[-1].light_linking.receiver_collection=k
    if not fl or not L: return
    k=bpy.data.collections.new("floor only"); k.objects.link(fl); (k.objects.link(S["set"]) if S.get("set") else None)
    for x in k.collection_objects: x.light_linking.link_state="EXCLUDE"
    for o in L: o.light_linking.receiver_collection=k
def board_lines(shot):
    """Bundles of lines that run away into the dark, with rings where they end."""
    q=Part(); M=p_pulse(hexof(S["c"]["line"]),S["pal"][1]); fade=lambda x,y:math.exp(-((x/4.5)**2+((y-.5)/5.2)**2)); G=p_board(mix_hex(S["pal"][1],"#FFFFFF",.1),.4,.35)
    for i,(x0,n,y0,j1,dx,y1) in enumerate(((-3.6,3,-4,1.5,.5,9),(-2.45,4,-4,-.9,.45,9),(-1.35,3,-5,.55,-.35,9),(-.62,2,-5,2.2,.4,9),(.35,3,-5,1.25,-.3,9),(1.15,4,-4,-.2,.4,9),(2.35,3,-4,2.4,-.5,9),(3.3,3,-4,.3,.5,9))):
        for k in range(n): x=x0+.085*k; trace(q,[(x,y0),(x,j1+.085*k*(1 if dx<0 else -1)),(x+dx,j1+.085*k*(1 if dx<0 else -1)+abs(dx)),(x+dx,3.4),(x+dx,y1)],.022,rnd(i,k,3),lambda a,b:.85*fade(a,b),.004,M)
    for i in range(26): x,y=-3.4+6.8*rnd(i,1,8),-1.8+7.*rnd(i,2,8); a=np.arange(16)*TAU/16; q.add(tube(np.stack([x+.046*np.cos(a),y+.046*np.sin(a),np.full(16,.004)],1),.012,5,(0,0,1),.35,loop=True),G)
    o=q.obj("lines"); o.color=(0,0,0,0); S["pulse"].append(o)
# ---------- what they hold: devices with bumpers, screws and pixel signs ----------
GLYPH={"call":(".GG......","GGGG.....","GGGG.....",".GGG.....","..GGG....","...GGGGG.","....GGGGG",".....GGGG","......GG."),"lock":("..SSSS..",".SS..SS.",".SS..SS.","RRRRRRRR","RRRRRRRR","RRRKKRRR","RRRKKRRR","RRRRRRRR","RRRRRRRR"),"rupee":("XXXXXXX","....XX.","XXXXXXX","....XX.","XXXXX..",".XX....","..XX...","...XX.."),
 "heart":(".XX.XX.","XXXXXXX","XXXXXXX",".XXXXX.","..XXX..","...X..."),"star":(".....e.....",".....e.....","....eXe....","....eXe....","eeeeXXXeeee",".eXXXXXXXe.","..eXXXXXe..","..eXXXXXe..",".eXXeeeXXe.",".eee...eee.",".e.......e."),"one":(".X.","XX.",".X.",".X.","XXX"),"drop":("...X...","...X...","..XXX..",".XXXXX.","XXXXXXX","XXXXXXX",".XXXXX."),"tick":("......X",".....XX","X...XX.","XX.XX..",".XXX...","..X...."),"bag":("..XXX..",".X...X.","XXXXXXX","XXXXXXX","XXXXXXX","XXXXXXX"),"bolt":("...XX","..XX.",".XXXX","...XX","..XX.",".X...")}
def sign(q,M,name,mats,p,d=.010,y=None): vox(q,M,GLYPH[name],mats if isinstance(mats,dict) else {k:mats for k in "XeGSRK"},p,d,.10,y) # brackets, hearts, ticks: nothing here may be read as a sign of a faith
class Gadget(Prop):
    """One thing, made once. Its small parts arrive one after the other."""
    def __init__(s,kind,accent):
        s.kind=kind; s.root=bpy.data.objects.new("prop_"+kind,None); bpy.context.collection.objects.link(s.root); s.moves=[]; s.root.rotation_mode="XYZ"; q=Part(); A,B,D=accent,S["pal"][1],S["pal"][2]; ST,DK,AU=p_steel(),p_dark(),p_gold(); W=p_shell("#EAF1F7",.36,.22); GY=p_label("#8FA2B8"); INK=p_label("#2C3A4D"); AC,BC=p_shell(A,.34,.16),p_shell(B,.34,.16); LA,LB,LW=p_led(A,1.15),p_led(B,1.05),p_led("#FFFFFF",1.0); GR,RD=p_led("#1FD873",1.0),p_led("#FF3346",1.15); BK=p_dark("#070A10",.32,.05)
        def pl(line,m,y=0.,d=.006,r=.003,M=None,to=None): (to or q).add(plate(line,d,r),m,T(0,y,0) if M is None else M)
        def tb(pts,r,m,loop=False,to=None,n=8,up=None): (to or q).add(tube(pts,r,n,up,loop=loop),m)
        def rim(line,r,y,m,to=None): tb(np.stack([line[:,0],np.full(len(line),y),line[:,1]],1),r,m,True,to,7,(0,-1,0))
        def move(how,i,build,at=(0,0,0)): n=Part(); build(n); o=n.obj("part",s.root); o.location=at; s.moves.append((o,how,i,V(at)))
        def dash(x,z,n,m,y,i=0,p=.030,hi=.38): move("wide",i,lambda k:[k.add(rbox((p*.43,.0035,p*hi),.003,1),m,T(p*(j+.5),0,0)) for j in range(n)],(x,y,z)) # a line of writing
        def bumpers(w,h,m,d=.036,k=.040): [q.add(rbox((k,d,k),.016),m,T(sx*(w-k*.62),0,sz*(h-k*.62))) for sx in(-1,1) for sz in(-1,1)]
        def phone(): o=rrect(.156,.276,.046,6); pl(o,W,0,.026,.010); bumpers(.156,.276,AC,.032,.036); pl(rrect(.126,.244,.026,5),BK,-.0245,.004,.002); q.add(rbox((.034,.003,.005),.002,1),DK,T(0,-.027,.258)); q.add(rbox((.006,.012,.034),.004,1),ST,T(.158,0,.08))
        def waves(x0,z0,s_,r0,n,a0=.62,flat=1.18): # rings of small blocks
            for i in range(n): r=r0+.062*i; move("ring",i,lambda k:[k.add(rbox((.0125,.010,.0165),.004,1),LB if i%2 else LA,T(x0+s_*r*math.cos(a),0,z0+r*flat*math.sin(a),0,-s_*math.degrees(a),0)) for a in np.linspace(-a0,a0,5+i)],(0,-.010,0))
        def page(): # paper of a printer: holes at both sides, tinted lines
            f=lambda x,z:.018*np.cos(z*9+.4)+.018*(x/.2)**2; x=np.linspace(-.205,.205,9)[None]; z=np.linspace(-.268,.268,14)[:,None]; P=np.stack(np.broadcast_arrays(x,f(x,z),z),-1); PM=p_label("#F3F7FB"); q.add(sheet(P),PM); q.add(sheet(P+A_(0,.007,0),flip=True),PM); TM=p_label(mix_hex(A,"#FFFFFF",.80))
            for i in range(4): zz=np.linspace(-.234+.134*i,-.234+.134*i+.066,4)[:,None]; xx=np.linspace(-.158,.158,7)[None]; q.add(sheet(np.stack(np.broadcast_arrays(xx,f(xx,zz)-.0022,zz),-1)),TM)
            for s_ in(-1,1):
                for i in range(9): zz=-.236+.059*i; q.add(plate(ngon(.0095,10),.0015,.0005),INK,T(s_*.183,f(.183,zz)-.0025,zz))
            return lambda x_,z_:float(f(x_,z_))-.009
        def contacts(w,z,n=9,y=-.0): [q.add(rbox((w/n*.62,.012,.026),.003,1),AU,T((-1+2*(i+.5)/n)*w*.92,y,z)) for i in range(n)]
        if kind in("phone","ring","chat","lockphone"):
            phone()
            if kind=="ring": move("beat",0,lambda n:(n.add(plate(rrect(.082,.082,.030,4),.008,.004),GR),sign(n,T(0,-.013,0),"call",LW,.0150,.004)),(0,-.031,-.075)); dash(-.075,.158,5,LW,-.031,0); dash(-.045,.112,3,GY,-.031,1); [waves(0,0,s_,.225,2) for s_ in(-1,1)]
            else:
                pl(rrect(.120,.026,.010,3,0,.206),GR if kind=="chat" else LA,-.029,.003,.001); q.add(rbox((.0135,.004,.0135),.004,1),LW,T(-.088,-.033,.206)); dash(-.058,.206,3,LW,-.033,0,.026,.30)
                if kind=="lockphone": [dash(-.100,.140-.062*i,(6,4,6,5,6)[i],LA if i%2 else GY,-.030,i) for i in range(5)]; move("pop",0,lambda n:sign(n,T(),"lock",dict(R=p_shell("#F2303F",.32,.42),S=ST,K=p_ink()),.0415,.030),(0,-.105,-.045))
                elif kind=="chat":
                    for i in range(4):
                        L=i%2==0; w=(.078,.062,.070,.050)[i]; z=.138-.088*i; m=W if L else GR
                        move("pop",i,lambda n:(n.add(plate(rrect(w,.034,.014,3),.007,.003),m),n.add(rbox((.011,.007,.011),.002,1),m,T((-1 if L else 1)*(w-.008),0,-.036)),[n.add(rbox((.0085,.003,.0085),.002,1),INK if L else LW,T((j-1)*.027-(0 if L else .002),-.0085,0)) for j in range(3 if w>.055 else 2)]),(-.112+w if L else .112-w,-.034,z))
                else: [move("pop",i,lambda n:n.add(rbox((.028,.006,.028),.008,1),(LA,LB,GR,W,RD,LA,LB,W,GR)[i]),(-.072+.072*(i%3),-.031,.118-.080*(i//3))) for i in range(9)]; dash(-.060,-.178,4,GY,-.031,4)
        elif kind=="laptop":
            q.add(rbox((.340,.205,.024),.018),W,T(0,-.02,-.190)); q.add(rbox((.300,.108,.004),.003,1),DK,T(0,.018,-.165)); [q.add(rbox((.0195,.0165,.007),.004,1),AC if (i,j) in((0,0),(9,2)) else GY,T(-.262+.0582*i,.082-.058*j,-.160)) for i in range(10) for j in range(3)]; q.add(rbox((.070,.032,.003),.003,1),GY,T(0,-.150,-.165)); [q.add(rbox((.038,.038,.034),.014),AC,T(s_*.318,y,-.190)) for s_ in(-1,1) for y in(-.202,.162)]
            M=T(0,.190,.040,-10); q.add(plate(rrect(.340,.215,.030,4),.018,.008),W,M); q.add(plate(rrect(.312,.187,.014,4),.004,.002),BK,M@T(0,-.017,0)); [q.add(rbox((.036,.026,.036),.014),AC,M@T(s_*.318,0,.193)) for s_ in(-1,1)]; [cyl(q,T(s_*.22-.05,.186,-.168,0,90),.018,.10,ST,14) for s_ in(-1,1)]; q.add(plate(rrect(.300,.022,.006,3,0,.156),.003,.001),LA,M@T(0,-.022,0)); [q.add(rbox((.008,.003,.008),.002,1),LW,M@T(-.270+.030*j,-.026,.156)) for j in range(3)]; [q.add(rbox((.300,.0015,.0022),.001,1),p_label("#26364A"),M@T(0,-.0215,z)) for z in(-.02,.06)]
            for i,k in enumerate((2,3,4,6)): n=Part(); [n.add(rbox((.034,.005,.0135),.004,1),(GY,LB,LB,LA)[i],T(0,0,.018+.036*j)) for j in range(k)]; o=n.obj("bar",s.root,at=M@T(-.165+.110*i,-.024,-.140)); s.moves.append((o,"tall",i,None))
        elif kind in("paper","form","report"):
            y=page(); head=GR if kind=="report" else LA; q.add(rbox((.085,.005,.018),.004,1),head,T(-.060,y(0,.205),.205)); q.add(rbox((.016,.005,.016),.004,1),head,T(.125,y(.12,.205),.205))
            if kind=="paper": [dash(-.145,.125-.064*i,(9,8,9,7,5)[i],INK,y(0,.125-.064*i),i) for i in range(5)]; move("pop",3,lambda n:sign(n,T(),"tick",p_led("#FF3346",1.),.0145,.004),(.095,y(0,-.205)-.004,-.205))
            if kind=="form":
                for i in range(4): z=.118-.088*i; o=rrect(.024,.024,.005,2); tb(np.stack([o[:,0]-.120,np.full(len(o),y(0,z)),o[:,1]+z],1),.0050,INK,True,None,6,(0,-1,0)); dash(-.070,z,(7,6,7,5)[i],INK,y(0,z),i); (move("pop",i+1,lambda n:sign(n,T(),"tick",p_led("#12B85C",.9),.0125,.005),(-.114,y(0,z)-.006,z+.008)) if i<3 else None)
            if kind=="report":
                for i,k in enumerate((2,4,3,6)): n=Part(); [n.add(rbox((.027,.005,.0125),.004,1),(GY,p_led(A,.95),GY,p_led("#12B85C",.95))[i],T(0,0,.016+.033*j)) for j in range(k)]; o=n.obj("bar",s.root,at=T(-.118+.079*i,y(0,-.03),-.080)); s.moves.append((o,"tall",i,None))
                [dash(-.145,-.130-.052*i,(9,6)[i],INK,y(0,-.13-.052*i),i+2) for i in range(2)]
        elif kind=="mail":
            pl(rrect(.285,.190,.030,4),W,0,.026,.010); bumpers(.285,.190,AC,.032,.044); G1=p_label("#7C8FA6"); [tb([(s_*.262,-.026,.158),(0,-.030,-.028)],.0085,G1,False,None,7,(0,-1,0)) for s_ in(-1,1)]; [tb([(s_*.250,-.026,-.150),(s_*.088,-.028,.028)],.0055,G1,False,None,6,(0,-1,0)) for s_ in(-1,1)]; move("pop",0,lambda n:(n.add(plate(rrect(.074,.074,.026,4),.014,.006),p_shell("#F2303F",.3,.5)),sign(n,T(0,-.018,0),"one",LW,.0200,.005)),(.215,-.050,.145)); q.add(rbox((.030,.006,.030),.008,1),LA,T(0,-.034,-.030))
        elif kind=="book":
            q.add(rbox((.205,.052,.268),.016),AC); q.add(rbox((.198,.040,.252),.004),W,T(.014,0,0)); q.add(rbox((.205,.010,.268),.008),AC,T(0,-.046,0)); [q.add(tube([(-.196+.030*math.cos(a),.066*math.sin(a),z) for a in np.arange(16)*TAU/16],.0085,6,loop=True),ST) for z in np.linspace(-.215,.215,8)]
            q.add(plate(gear(.092,9,.26)[:,::1],.010,.003),W,T(.022,-.060,.060)); q.add(plate(ngon(.052,24),.008,.002),AC,T(.022,-.068,.060)); q.add(plate(rrect(.026,.026,.006,3),.008,.002),LB,T(.022,-.076,.060)); [q.add(rbox((.0135,.005,.009),.003,1),W,T(-.062+.030*j,-.058,-.112)) for j in range(6)]; [q.add(rbox((.0135,.005,.009),.003,1),W,T(-.062+.030*j,-.058,-.152)) for j in range(4)]
            for i in range(3): tb(curve([(.095+.022*i,-.01,-.25),(.100+.022*i,-.03,-.31),(.092+.022*i,-.03,-.365)],4),.0110,(BC,W,BC)[i])
        elif kind=="key":
            pl(rrect(.128,.112,.040,5,0,.160),AC,0,.034,.012); pl(rrect(.090,.074,.020,4,0,.160),DK,-.032,.006,.002); chip(q,T(0,-.034,.160,90),.046,.040,.022,p_dark("#1B2430"),4,2,LW); [q.add(rbox((.0085,.004,.0085),.003,1),(LB,GR)[i],T(-.066+.132*i,-.040,.212)) for i in(0,1)]; tb([(-.030+.030*math.cos(a),0,.300+.030*math.sin(a)) for a in np.arange(20)*TAU/20],.0100,ST,True)
            cyl(q,T(0,0,.055),.044,.030,ST,24); q.add(tube([(0,0,.07),(0,0,-.290)],.0290,14),AU); [q.add(tube([(.0300*math.cos(a),.0300*math.sin(a),z) for a in np.arange(18)*TAU/18],.007,6,loop=True),ST) for z in(.020,-.010)]; [q.add(rbox((.033,.020,.022),.004,1),AU,T(.050+.062*i,0,z)) for z,m in((-.262,2),(-.208,1),(-.154,2)) for i in range(m)]
        elif kind=="lock":
            R_=p_shell("#E22B3B",.32,.26); P=curve([(-.118,0,.04),(-.118,0,.165),(-.082,0,.255),(0,0,.292),(.082,0,.255),(.118,0,.165),(.118,0,.04)],6); tb(P,.036,ST,n=14); q.add(rbox((.205,.088,.170),.044,4),R_,T(0,0,-.105)); pl(rrect(.158,.122,.026,4,0,-.105),p_steel("#D7DEE6",.30),-.088,.008,.004); [screw(q,T(sx*.128,-.097,-.105+sz*.092),.0145) for sx in(-1,1) for sz in(-1,1)]; pl(ngon(.030,20,0,0,-.080),p_ink(),-.098,.004,.001); pl([(-.013,-.085),(-.020,-.160),(.020,-.160),(.013,-.085)],p_ink(),-.098,.004,.001); [cyl(q,T(s_*.118,0,.050),.048,.022,DK,20) for s_ in(-1,1)]
        elif kind=="money":
            G1,G2=p_shell("#1FA463",.4,.22),p_shell("#5BCB8D",.4,.26)
            for i,(a,x,z) in enumerate(((17,-.03,.065),(3,.01,.02),(-11,.04,-.035))): M=T(x,.030-.024*i,z,0,a); q.add(plate(rrect(.265,.134,.014,3),.007,.003),G2 if i%2 else G1,M); o=rrect(.240,.110,.008,3); q.add(tube(np.stack([o[:,0],np.full(len(o),-.008),o[:,1]],1),.0045,6,(0,-1,0),loop=True),p_label("#DDF5E7"),M); sign(q,M@T(0,-.011,0),"rupee",p_label("#EFFBF3"),.0185,.004); [q.add(rbox((.014,.003,.014),.003,1),p_label("#DDF5E7"),M@T(s_*.195,-.008,s2*.070)) for s_ in(-1,1) for s2 in(-1,1)]
            move("pop",0,lambda n:(n.add(plate(ngon(.118,12,15),.030,.010),AU),n.add(tube([(.094*math.cos(a),-.031,.094*math.sin(a)) for a in np.arange(28)*TAU/28],.0065,6,loop=True),AU),sign(n,T(0,-.034,0),"rupee",p_label("#5A2E06"),.0165,.005)),(.165,-.085,-.130))
        elif kind in("house","shop"):
            q.add(rbox((.228,.150,.148),.012),W,T(0,0,-.075)); q.add(rbox((.262,.182,.018),.008),DK,T(0,0,-.236)); contacts(.250,-.276,8); LT=p_led("#FFD27A",1.15); [q.add(rbox((.0022,.152,.120),.001,1),GY,T(x,0,-.075)) for x in(-.229,.229)]
            pane_=lambda x,z,k=.034:[q.add(rbox((k*.42,.004,k*.92),.005,1),LT,T(x+(i-.5)*k,-.152,z)) for i in(0,1)]
            if kind=="house":
                q.add(plate([(-.228,.068),(.228,.068),(0,.232)],.146,.006),W)
                for s_ in(-1,1): # solar panels as a roof
                    M=T(s_*.133,0,.166,0,s_*36.5); q.add(rbox((.176,.188,.016),.008),ST,M); [q.add(rbox((.037,.037,.004),.003,1),p_dark("#123A7A",.18,.25),M@T(-.120+.080*i,-.135+.090*j,.016)) for i in range(4) for j in range(4)]
                tb([(0,-.190,.272),(0,.190,.272)],.016,AC); pl(rrect(.050,.080,.014,3,0,-.146),AC,-.153,.007,.003); q.add(ball(.0095,(8,6)),LB,T(.030,-.163,-.146)); [pane_(x,-.070,.056) for x in(-.140,.140)]; q.add(plate(ngon(.030,16,0,0,.128),.005,.002),LT,T(0,-.150,0)); cyl(q,T(.135,.03,.20),.026,.110,ST,16); q.add(ball(.017,(10,7)),RD,T(.135,.03,.325))
            else:
                pl(rrect(.118,.074,.012,3,-.080,-.092),LT,-.151,.004,.002); rim(rrect(.118,.074,.012,3,-.080,-.092),.0085,-.155,ST); pl(rrect(.046,.108,.012,3,.146,-.120),AC,-.152,.007,.003); q.add(ball(.0095,(8,6)),LB,T(.118,-.164,-.12)); [q.add(rbox((.022,.012,.024+.006*(i%2)),.005,1),(AC,BC,p_shell("#F2303F",.3,.3))[i],T(-.150+.070*i,-.166,-.138)) for i in range(3)]
                for i in range(6): x=-.222+.0888*i; q.add(rbox((.0444,.098,.012),.006,1),AC if i%2 else W,T(x,-.226,.062,30)); q.add(rbox((.0444,.012,.026),.008,1),AC if i%2 else W,T(x,-.312,-.002))
                q.add(rbox((.240,.034,.064),.012),DK,T(0,-.110,.150)); sign(q,T(0,-.147,.152),"bag",LB,.0155,.005); [q.add(rbox((.0105,.005,.0105),.003,1),(LA,LB)[j%2],T(s_*(.090+.034*j),-.147,.150)) for s_ in(-1,1) for j in range(4)]
        elif kind=="kitchen":
            q.add(rbox((.318,.125,.112),.010),AC,T(0,0,-.180)); q.add(rbox((.332,.142,.015),.007),W,T(0,-.006,-.056)); q.add(rbox((.318,.010,.150),.004),W,T(0,.108,.100)); [q.add(rbox((.044,.003,.028),.003,1),p_label(mix_hex(A,"#FFFFFF",.70)),T(-.256+.1024*i,.096,-.002+.066*j)) for i in range(6) for j in range(3) if (i+j)%2]; q.add(rbox((.318,.062,.074),.010),AC,T(0,.050,.224)); [q.add(rbox((.0022,.127,.10),.001,1),DK,T(x,0,-.180)) for x in(-.106,.106)]; [q.add(rbox((.0022,.063,.066),.001,1),DK,T(x,.050,.224)) for x in(-.106,.106)]; [q.add(rbox((.036,.008,.0075),.004,1),ST,T(x,-.130,-.110)) for x in(-.212,0,.212)]; [q.add(rbox((.030,.008,.0065),.003,1),ST,T(x,-.016,.176)) for x in(-.212,0,.212)]
            [q.add(rbox((.0085,.004,.0085),.003,1),LB if i else RD,T(-.040+.026*i,-.127,-.150)) for i in range(4)]; torus(q,T(-.165,-.025,-.038),.075,.009,p_led("#FF5A2A",1.3),28,6); q.add(lathe([(.062,0),(.070,.010),(.070,.082),(.064,.088),(.0001,.090)],26),ST,T(-.165,-.025,-.034)); q.add(ball((.012,.012,.010),(8,6)),DK,T(-.165,-.025,.064)); [q.add(rbox((.020,.010,.007),.004,1),DK,T(-.165+s_*.082,-.025,.028)) for s_ in(-1,1)]; [move("steam",i,lambda n:n.add(tube(curve([(0,0,0),(.016,0,.035),(-.012,0,.07),(.008,0,.105)],5),np.interp(np.linspace(0,1,16),(0,.4,1),(.004,.0105,.003)),7),LW),(-.185+.040*i,-.030,.075)) for i in(0,1)]
            q.add(rbox((.085,.070,.004),.010,1),DK,T(.170,-.020,-.040)); tb(curve([(.170,.070,-.045),(.170,.070,.045),(.170,.035,.085),(.170,-.020,.062)],5),.0115,ST)
        elif kind=="bottle":
            q.add(lathe([(.0001,-.262),(.100,-.262),(.118,-.246),(.118,.060),(.104,.118),(.054,.150),(.054,.172)],36),W); [q.add(tube([(.119*math.cos(a),.119*math.sin(a),z) for a in np.arange(32)*TAU/32],.007,6,loop=True),AC) for z in(-.215,.045)]; q.add(lathe([(.068,.160),(.074,.168),(.074,.236),(.066,.246),(.0001,.248)],28),AC); [q.add(rbox((.0065,.0050,.030),.002,1),AC,T(.0755*math.cos(a),.0755*math.sin(a),.202,0,0,math.degrees(a))) for a in np.arange(18)*TAU/18]
            sign(q,T(0,-.121,-.045),"drop",p_led("#2FA8FF",1.05),.0225,.006); [q.add(rbox((.014,.006,.009),.003,1),LB,T(.078,-.092,-.160+.030*i,0,0,40)) for i in range(5)]; [q.add(rbox((.0115,.005,.0075),.002,1),INK,T(-.045+.026*i,-.118,-.165)) for i in range(4)]
        elif kind=="gift":
            q.add(rbox((.208,.168,.140),.016),AC,T(0,0,-.070)); q.add(rbox((.226,.186,.040),.014),AC,T(0,0,.098)); C2=p_wire(B); C3=p_wire(mix_hex(B,"#FFFFFF",.45))
            for j in(-1,0,1): m=C3 if j==0 else C2; tb([(j*.027,-.172,-.205),(j*.027,-.176,.052),(j*.027,-.193,.060),(j*.027,-.193,.132),(j*.027,-.178,.142),(j*.027,.17,.142)],.0140,m,n=7); tb([(-.232,-.05+j*.027,.142),(.232,-.05+j*.027,.142)],.0140,m,n=7)
            for s_ in(-1,1):
                for j in range(3): k=1-.20*j; tb(curve([(s_*.015,-.03,.158),(s_*.085*k,-.05,.155+.105*k),(s_*.185*k,-.045,.150+.095*k),(s_*.150*k,-.03,.165),(s_*.015,-.03,.160)],7),.0145,C3 if j==1 else C2,n=7)
                tb(curve([(s_*.01,-.05,.162),(s_*.09,-.12,.176),(s_*.155,-.190,.120)],5),.0150,C2,n=7); plug(q,T(s_*.155,-.194,.120,-8),.044,.055,DK)
            q.add(rbox((.036,.034,.026),.010),ST,T(0,-.036,.166)); q.add(rbox((.014,.006,.010),.003,1),LA,T(0,-.070,.166))
        elif kind=="mega":
            M=T(-.04,0,.02)@Matrix.Rotation(math.radians(-34),4,"Z")@Matrix.Rotation(math.radians(-10),4,"Y"); H_=Matrix.Rotation(math.radians(90),4,"Y"); q.add(lathe([(.070,-.200),(.078,-.190),(.080,-.060),(.092,-.040),(.205,.170),(.214,.176),(.214,.206),(.204,.212)],40),AC,M@H_); q.add(lathe([(.202,.212),(.092,-.02),(.060,-.05),(.0001,-.05)],40),BC,M@H_); q.add(lathe([(.0001,.0),(.052,.0),(.060,.012),(.060,.050),(.042,.070),(.0001,.075)],24),DK,M@H_@T(0,0,-.02)); q.add(tube([(.212,.209*math.cos(a),.209*math.sin(a)) for a in np.arange(40)*TAU/40],.0145,8,loop=True),W,M); q.add(lathe([(.0001,-.262),(.062,-.262),(.076,-.250),(.082,-.225),(.082,-.196),(.070,-.190)],28),W,M@H_)
            [q.add(tube([(-.10+.040*i,.082*math.cos(a),.082*math.sin(a)) for a in np.arange(28)*TAU/28],.007,6,loop=True),W,M) for i in(0,1)]; tb(curve([(-.105,0,-.070),(-.108,0,-.150),(-.140,0,-.225)],5),.030,DK,n=12); q.add(rbox((.012,.010,.024),.005,1),p_shell("#F2303F",.3,.4),T(-.098,-.030,-.130)); waves(.185,.070,1,.085,3,.66,1.0)
        elif kind=="cup":
            X=-.025; q.add(lathe([(.0001,-.165),(.115,-.165),(.130,-.152),(.140,-.120),(.150,.100),(.146,.108),(.138,.100),(.134,.070),(.0001,.070)],40),W,T(X)); q.add(lathe([(.0001,.072),(.135,.072)],36),p_shell("#8A4A1E",.2,.28),T(X)); q.add(lathe([(.1445,-.030),(.152,-.024),(.1545,.030),(.151,.036)],40),AC,T(X,0,-.105)); q.add(lathe([(.150,.098),(.158,.104),(.150,.114)],40),ST,T(X))
            P=curve([(.118,0,.060),(.205,0,.075),(.240,0,.0),(.205,0,-.080),(.112,0,-.085)],8); q.add(tube(P,np.where(np.arange(len(P))%3==0,.026,.021),9),DK); sign(q,T(X,-.150,.018),"heart",p_led("#FF3E55",1.05),.0205,.006); [move("steam",i,lambda n:n.add(tube(curve([(0,0,0),(.026,0,.055),(-.020,0,.115),(.012,0,.18)],6),np.interp(np.linspace(0,1,19),(0,.4,1),(.005,.0150,.004)),8),LW),(x,0,.125)) for i,x in enumerate((-.085,-.005))]
        elif kind=="clock":
            q.add(lathe([(.0001,-.040),(.205,-.040),(.232,-.024),(.238,.012),(.222,.036),(.0001,.040)],48),W,T(0,0,0,90)); pl(ngon(.196,48),BK,-.040,.004,.002); q.add(tube([(.206*math.cos(a),-.041,.206*math.sin(a)) for a in np.arange(48)*TAU/48],.012,8,loop=True),AC); [q.add(rbox((.013,.004,.013) if i%3 else (.017,.004,.030),.004,1),LW if i%3 else LA,Matrix.Rotation(math.radians(30*i),4,"Y")@T(0,-.046,.158 if i%3 else .148)) for i in range(12)]; [q.add(lathe([(.0001,-.02),(.052,-.02),(.056,.010),(.036,.040),(.0001,.048)],22),AC,T(s_*.128,0,.225,0,s_*33)) for s_ in(-1,1)]; tb(curve([(-.040,0,.245),(-.03,0,.292),(.03,0,.292),(.040,0,.245)],5),.0110,ST); [q.add(rbox((.014,.018,.040),.007,1),DK,T(s_*.130,0,-.232,0,-s_*24)) for s_ in(-1,1)]
            move("hour",0,lambda n:n.add(rbox((.0135,.006,.050),.006,1),LW,T(0,0,.040)),(0,-.052,0)); move("minute",0,lambda n:n.add(rbox((.0095,.005,.074),.005,1),LB,T(0,0,.064)),(0,-.060,0)); q.add(lathe([(.022,0),(.022,.010),(.0001,.012)],18),ST,T(0,-.062,0,90))
        elif kind=="star":
            sign(q,T(),"star",dict(X=p_shell("#FFC21F",.28,.62),e=p_shell("#F09A12",.30,.42)),.0480,.045,dict(X=.030))
            for i in range(4): a=.7+i*1.6; move("twinkle",i,lambda n:n.add(plate(ngon(.034,4),.006,.003),LW),(.262*math.cos(a),-.085,.245*math.sin(a)))
        else: # chart
            pl(rrect(.295,.222,.030,4),W,.012,.022,.008); bumpers(.295,.222,AC,.030,.040); pl(rrect(.262,.190,.012,4),BK,-.012,.004,.002); [q.add(rbox((.236,.0015,.0024),.001,1),p_label("#26364A"),T(0,-.017,z)) for z in(-.06,.02,.10)]
            for i,k in enumerate((2,3,5,7)): n=Part(); [n.add(rbox((.034,.007,.0140),.005,1),(GY,LB,LB,LA)[i],T(0,0,.018+.037*j)) for j in range(k)]; o=n.obj("bar",s.root,at=T(-.172+.108*i,-.022,-.165)); s.moves.append((o,"tall",i,None))
            move("pop",4,lambda n:(n.add(tube([(-.180,0,-.060),(-.070,0,.020),(.030,0,.000),(.150,0,.118)],.0125,8,(0,-1,0)),GR),n.add(plate([(.128,.150),(.206,.176),(.176,.092)],.012,.004),GR)),(0,-.050,.012))
        q.obj("thing",s.root); s.hide(); s.low=dict(cup=.165,mail=.190,money=.215,clock=.255,star=.250,chart=.222,mega=.262,bottle=.262,laptop=.214,gift=.210,house=.300,shop=.300,kitchen=.292).get(kind,.276)
    def show(s,M,t,dt): super().show(M@T(0,0,s.low-(.298 if s.kind in WIDE else .276)),t,dt) # everything stands on the same height above the hand
hand_over=show_props
# ---------- hair for round heads ----------
def dome_cap(q,c,m,front=50,side=20,back=-26,g=.016):
    """Lies on the dome like a cap; its edge is higher over the face."""
    a=np.arange(72)*5.-180; e=np.interp(np.abs(a),(0,34,62,95,180),(front,front-2,side+14,side,back)); k=np.linspace(0,1,12)[:,None]; q.add(sheet(c.skull.pt(np.broadcast_to(a,(12,72)),e*(1-k)+89.4*k,g),True),m); q.add(tube(c.skull.pt(a,e,g*.6),.017,7,loop=True),m)
def dome_hair(q,c,HM,AC,n):
    """Cables combed from the parting down both sides of a round head, or a ribbed hood round it."""
    sk=c.skull; w,h,d=c.w,c.h,c.d
    if n!="wrap":
        dome_cap(q,c,HM,48,12,-30)
        for s_ in(-1,1):
            for i,a in enumerate((26,40,56,74,94,116,140,164)): lo=(30,14,-2,-12,-16,-20,-24,-28)[i]-(0 if n=="bun" else 6); lt=np.linspace(86,lo,12); q.add(tube(sk.pt(s_*(a*np.interp(np.linspace(0,1,12),(0,.3,1),(.75,1.,1.)) if i else a+np.linspace(-14,22,12)),lt,.040),np.interp(np.linspace(0,1,12),(0,.2,1),(.022,.036,.030)),8),AC if (i==2 and s_>0) else HM)
        q.add(tube(sk.pt(np.zeros(8),np.linspace(50,89,8),.058),.011,7),p_gold()); return
    a=np.arange(72)*TAU/72; rows=[]; N=36
    for i in range(N+1): k=i/N; y=d*(-.80+1.92*k); r=np.interp(k,(0,.10,.30,.55,.80,.93,1.),(.80,.94,1.075,1.10,.90,.58,.03))+.014*math.cos(k*TAU*9); rows.append(np.stack([w*r*np.cos(a),np.full(72,y)+.05*np.maximum(0,-np.sin(a)),h*r*np.sin(a)+.02*k],1))
    q.add(sheet(np.array(rows),True,True),HM); [q.add(tube(np.stack([w*.80*g*np.cos(a),np.full(72,-d*.80-p)+.05*np.maximum(0,-np.sin(a)),h*.80*g*np.sin(a)],1),r,9,(0,-1,0),loop=True),m) for r,m,p,g in((.040,HM,.0,1.),(.0105,AC,.040,1.))]
# ---------- the face of the round ones: two lenses with shutters and a grille of light ----------
# upper shutter: how high, how slanted (inner end up +) | lower one: how high, how arched | pupil, how far the barrel comes out | brow: how high, how slanted
LENS={"calm":(.52,0,-.80,0,1.,0,.00,0),"happy":(.98,0,-.16,.60,1.1,.015,.16,4),"proud":(.16,-6,-.52,.10,.92,0,-.14,-3),"worried":(.42,17,-.62,0,.86,0,.10,17),"sad":(.10,24,-.72,0,1.05,-.015,.02,22),"angry":(.26,-30,-.42,.0,.78,.03,-.13,-24),"shocked":(1.12,0,-1.12,0,.62,.085,.24,3),"tired":(-.22,8,-.62,0,1.,-.02,-.05,7)}
# the bars of the mouth: how bent, how tall, how wide, lopsided, wave, teeth, round
BARS={"calm":(.92,.022,.86,0,0,0,0),"happy":(.80,.052,1.,0,0,0,0),"proud":(.62,.022,.86,.62,0,0,0),"worried":(-.20,.021,.86,0,1.55,0,0),"sad":(-1.05,.021,.80,0,0,0,0),"angry":(-.16,.058,1.,0,0,1.,0),"shocked":(0,.080,.46,0,0,0,1.),"tired":(-.40,.018,.66,-.42,0,0,0)}
def lens_face(c,q,ex,ez,R,yb,mz,mw,mh,M_=None):
    """The fixed parts go to q; the shutters, pupils and bars are moved for each picture."""
    ST,DK=p_steel(),p_dark(); SK=c.mats["skin"]; c.lens=(ex,ez,R,mz,mw,mh); c.eyes=[]; IV=p_signal(1.); BR=p_shell(c.look.get("brow") or c.look.get("hairColor") or "#2B2420",.4,.16) if lum(rgb(c.look.get("brow") or c.look.get("hairColor") or "#2B2420"))>.03 else p_shell("#3A2C2A",.4,.12)
    for s_ in(-1,1):
        e=c.empty("eye",c.head); e.location=(s_*ex,yb,ez); c.scale=1.; n=Part(); n.add(lathe([(R*.99,.012),(R*1.02,.030),(R*1.13,.030),(R*1.20,.018),(R*1.22,-.02),(R*1.16,-.045),(R*1.16,-.075),(R*1.24,-.085),(R*1.24,-.120),(R*1.16,-.130),(R*1.16,-.30)][::-1],48),M_ or p_steel("#AEBAC8",.26),Y90); n.add(tube([(R*1.075*math.cos(a),-.032,R*1.075*math.sin(a)) for a in np.arange(44)*TAU/44],.0095,7,loop=True),p_shell(S["pal"][0],.3,.3)); n.obj("barrel",e); g=Part(); g.add(plate(ngon(R*1.0,44),.004,.001),IV); g.add(sheet(np.stack([np.linspace(R*.99,R*.80,3)[:,None]*np.cos(np.arange(44)*TAU/44),np.full((3,44),-.0052),np.linspace(R*.99,R*.80,3)[:,None]*np.sin(np.arange(44)*TAU/44)],-1),True),p_dark("#0D1420",.3,.05)); o=g.obj("iris",e); c.irises.append(o); g=Part(); g.add(plate(ngon(R*.50,32),.003,.001),p_shell(S["pal"][0],.2,.35)); g.add(plate(ngon(R*.395,28),.003,.001),p_ink("#05070B"),T(0,-.003,0)); g.add(plate(ngon(R*.115,14),.002,.001),p_led("#FFFFFF",1.2),T(-R*.15,-.007,R*.17)); g.add(plate(ngon(R*.060,10),.002,.001),p_led("#FFFFFF",.9),T(R*.16,-.007,-R*.15)); u=g.obj("pupil",e); b=None
        if c.kind==2: g=Part(); g.add(plate(rrect(R*.86,.030,.028,4),.020,.009),BR); [screw(g,T(x*R*.64,-.020,0),.0115) for x in(-1,1)]; b=g.obj("brow",e)
        c.eyes.append((e,o,u,b,s_,yb))
    fr=c.front; a=np.arange(56)*TAU/56; r=np.linspace(1,0,5)[:,None]; col_=c.look.get("skin") or "#B87444"; DP=p_dark(mix_hex(col_,"#10141E",.62),.6,.10); wb=mw*.93/15*.66; [q.add(sheet(fr(x+np.linspace(1,0,3)[:,None]*wb*1.25*_sg(np.cos(np.arange(16)*TAU/16),3.),mz+np.linspace(1,0,3)[:,None]*(mh+.012)*_sg(np.sin(np.arange(16)*TAU/16),3.),.0035),True),DP) for x in np.linspace(-1,1,15)*mw*.93]; q.add(tube(fr((mw+.050)*_sg(np.cos(a),4.5),mz+(mh+.040)*_sg(np.sin(a),4.5),.0),.0055,6,(0,-1,0),loop=True),p_shell(mix_hex(col_,"#10141E",.34),.4,.10)); c.bars=Lights("bars",c.head,np.zeros((15,8,3))); c.look_=c.look
def shutter(R,line,up,y=-.010):
    """A metal lid: everything between a line and the rim of the lens."""
    a=np.linspace(-1,1,13); u=np.sin(a*math.pi/2); v=np.sqrt(np.maximum(0,1-u*u)); l=np.clip(line(u),-v,v); e=v if up else -v; r=np.linspace(0,1,4)[:,None]; P=np.stack([np.broadcast_to(u*R*1.012,(4,13)),np.full((4,13),y)-.018*(1-r)*(np.abs(l-e)>.02),(l+(e-l)*r)*R*1.012],-1); return sheet(P,False,not up),tube(P[0]+A_(0,-.002,0),.0085,6,(0,-1,0))
def show_lens(c,o,t,say,env,bl,m,gz):
    ex,ez,R,mz,mw,mh=c.lens; E=step(o,t,lambda k:LENS[k["face"]],12.,11.); B=step(o,t,lambda k:BARS[k["face"]],12.,11.); br,red,blue=m[:3]; up,sl,lo,arc,pu,out,bh,bs=E; SK=c.mats["skin"]; DS=c.mats["ring"]; shut=float(bl); tint_=np.array(p_bright(S["pal"][0]))*.34+.66; warm=np.array((tint_*(1-red)+A_(1.,.20,.07)*red)*(1-.55*blue)+A_(.46,.68,1.)*.55*blue*(1-red))
    for e,ir,pp,bw,s_,yb in c.eyes:
        e.location=(s_*ex,yb-float(out),ez); low=lambda u:lo+arc*(1-u*u); top=lambda u:up+math.tan(D2(float(sl)))*(-s_*u); mid=lambda u:np.maximum(low(u),np.minimum(top(u),0*u-.10)); hi=lambda u:np.maximum(low(u),top(u))*(1-shut)+mid(u)*shut; k="L" if s_<0 else "R"; a_,b_=shutter(R,hi,True); d_,f_=shutter(R,lambda u:np.minimum(low(u),hi(u)),False); live(c,"lid"+k,[(a_,SK),(b_,DS),(d_,SK),(f_,DS)],e)
        ir.color=(*warm,float(.30+.72*br)); g=float(np.clip(gz,-1.2,1.2)); pp.location=(g*R*.34,-.004,-R*.06*float(red)-R*.10*float(blue)); pp.scale=(float(pu),1,float(pu))
        if bw: bw.location=(0,-.050,R*(1.34+float(bh))); bw.rotation_euler=(0,D2(float(bs)*s_),0)
    x=np.linspace(-1,1,15); bend,tall,wide,lop,wave,teeth,rnd_=B; X=x*mw*.93*wide; z=mz-bend*mh*.55+bend*mh*1.15*x*x+lop*mh*.55*x+wave*mh*.26*np.sin(x*5.2+.4); hb=np.maximum(.012,tall*(1+teeth*.45*np.where(np.arange(15)%2==0,1,-1)))*np.where(rnd_>.02,(1-rnd_)+rnd_*np.sqrt(np.maximum(.03,1-x*x)),1.); eq=mh*(.16+.92*say*(.55+.45*np.sin(t*7.7+np.arange(15)*1.9+c.seed))*(1.12-.62*np.abs(x))); hb=hb*(1-env)+np.maximum(.014,eq)*env; z=z*(1-env)+(mz+bend*mh*.22*x*x)*env; hb=np.minimum(hb,mh*1.02); z=np.clip(z,mz-mh*1.02+hb,mz+mh*1.02-hb); wb=mw*.93/15*.66*(wide*.75+.25)
    P=c.front(X[:,None]+OCT[None,:,0]*wb,z[:,None]+np.sign(OCT[None,:,1])*(hb[:,None]-(1-np.abs(OCT[None,:,1]))*wb*.9),.014); c.bars.me.vertices.foreach_set("co",P.astype("f4").ravel()); L=np.array(p_bright(S["pal"][1])); L=L*.86+.14*L.max(); L=(L*(1-red)+A_(1.,.13,.05)*red)*(1-.45*blue)+A_(.45,.65,1.)*.45*blue; c.bars.show(np.outer((.80+.35*env)*np.ones(15),L)*min(1.2,.40+.75*br))
# ---------- build 1: one block, half of it a screen ----------
def fitter(ax,az,k,fwd,x0=.42,mid_=.6,drop=0.):
    """Poses are made for narrow shoulders; this moves them to other ones."""
    def f(h): h=np.array(h,float); mid=max(0.,1-abs(h[0])/.30); h[0]+=np.sign(h[0] or 1)*0+(ax-x0)*(1-mid_*mid); h[1]-=fwd*(.45+.75*mid); h[2]=az+(h[2]-1.50)*k-drop*mid; h[11]+=ax-x0; h[13]=az+(h[13]-1.50)*k; k_=min(1.,1.6*mid)*(drop>0); h[3:6]=h[3:6]*(1-k_)+A_(-.90,-.36,.10)*k_; h[0]+=.10*k_; return h
    return f
BLOCK={"tee":((0,9),(1,1),"wheels"),"shirt":((.36,1.42),(.97,1.),"wheels"),"hoodie":((.36,.80,1.42),(.96,1.04,1.),"springs"),"apron":((0,9),(1,1),"tracks"),"jacket":((.36,1.0,1.42),(.90,.95,1.),"wheels"),"coat":((.30,.80,1.42),(1.10,1.02,1.),"tracks"),"kurta":((.30,.62,1.42),(1.16,1.05,1.),"rollers"),"drape":((.22,.62,1.42),(1.14,1.05,1.),"rollers")}
def make_block(c,look):
    w_,h_,sq=look.get("head",[1,1,0]); wo=bool(look.get("woman")); wear=look.get("wear","tee"); w=c.w=.625*(1+(w_-1)*.9)*(.95 if wo else 1.); d=c.d=.330; r=c.r=.215-.12*sq; top=2.62+(h_-1)*1.1-.06*wo; c.hz=2.0+(h_-1)*.5-.03*wo; h=c.h=top-c.hz; sw,sh=w-.072,h-.088; c.p=p=min(2*sw/16.7,2*sh/12.6); c.front=lambda x,z,push=0.:(lambda X,Z,G:np.stack([X,-(d+.014+.040*np.clip(1-(X/sw)**2,0,1)*np.clip(1-(Z/sh)**2,0,1))-G,Z],-1))(*np.broadcast_arrays(np.asarray(x,float),np.asarray(z,float),np.asarray(push,float))); c.crown=lambda x,y=0:h-r+math.sqrt(max(0,r**2-max(0,abs(x)-(w-r))**2))
    Z,K,leg=BLOCK[wear]; c.B=Body(w+.020,d+.022,6.5,Z,K); c.z0,c.z1=(.36 if leg!="rollers" else .28 if wear=="kurta" else .20),1.42; c.eyez=c.hz+.9*p; c.zm=-1.98*p; c.mk=1.16; c.ex,c.ez,c.eyer,c.gy=4*p,.9*p,2.95*p,.050; c.nr=(w+.030,d+.034); c.ne=6.5; c.sx=.330; c.arm0=(w*float(c.B.k(1.20))+.075,0.,1.20); c.hold=(V((.60,-.74,1.36)),V((0,-.80,1.10))); c.fit=fitter(c.arm0[0],1.24,.94,.20); c.wx=.42; c.near=.62; c.hs=1.42; c.ar=1.16; c.one=.50; c.bend=.62; c.lean=.24; c.sway=(.04,.02); c.give=.62; c.pivot=.30; c.earp=(w+.06,-.16,.02); c.antk=1.15; c.pk=1.16
    q=Part(); SK=c.mats["skin"]; ST,DK=p_steel(),p_dark(); TR=p_shell(S["pal"][0]); lo=1.33-c.hz; a=np.linspace(0,math.pi/2,9); out=np.array([(w,lo)]+[(w-r+r*x,h-r+r*y) for x,y in zip(np.cos(a),np.sin(a))]+[(-(w-r)-r*y,h-r+r*x) for x,y in zip(np.cos(a),np.sin(a))]+[(-w,lo)]); q.add(plate(out,d,.050),SK); q.add(plate(rrect(w-.050,h-.066,r*.80,8),.016,.007),DK,T(0,-d-.001,0)); q.add(pane(c,sw+.008,sh+.008),p_dark("#07090D",.30,.02),T(0,.004,0)); [q.add(rbox((w*.55,.012,.012),.005,1),ST,T(0,d+.002,z)) for z in(-.24,-.16,-.08,0,.08,.16)]; [screw(q,T(s_*(w-.040),-d-.002,z),.0165) for s_ in(-1,1) for z in(-h+.040,)]
    for s_ in(-1,1): q.add(lathe([(.0001,-.02),(.150,-.02),(.162,.010),(.162,.046),(.138,.064),(.0001,.066)],32),TR,T(s_*w,0,.02,0,s_*90)); [q.add(tube([(s_*(w+.066),(.036+.036*i)*math.cos(b),.02+(.036+.036*i)*math.sin(b)) for b in np.arange(22)*TAU/22],.0060,6,loop=True),DK) for i in range(3)]
    q.obj("head",c.head); g=Part(); o=rrect(w-.050,h-.064,r*.82,8); g.add(tube(np.stack([o[:,0],np.full(len(o),-d-.006),o[:,1]],1),.0105,6,(0,-1,0),loop=True),p_signal(1.)); c.sig.append(g.obj("line",c.head)); g=Part(); g.add(pane(c,sw,sh),p_screen()); c.scr=g.obj("screen",c.head); c.pix=pixels(c,c.head,c.front,p)
    n=Part(); n.add(plate(rrect(w-.075,.34,.05,4),d-.070,.02),DK,T(0,0,1.36)); [n.add(tube([(s_*(w-.17),y,1.2),(s_*(w-.17),y,1.66)],.034,12),ST) for s_ in(-1,1) for y in(-.16,.16)]; n.add(tube(helix((0,-.10,1.18),(0,-.10,1.68),.115,4.,13),.022,7),ST); c.ln=c.B.ring(c.z1-.004,.004); n.add(tube(c.ln,.020,8,loop=True),ST); n.obj("inner",c.body); legs(c,look,leg,c.z0,.335)
    top_=p_shell(look.get("top") or S["pal"][0]); long={"tee":.24,"shirt":.60,"hoodie":.62,"apron":.26,"jacket":.64,"coat":.62,"kurta":.52,"drape":.24}[wear]; c.sleeves=[(.0,long,.118,.104,top_)]+([(long-.03,long+.03,.120,.120,p_shell(look.get("top2") or S["pal"][1]))] if long>.4 else []); n=Part(); [n.add(lathe([(.0001,-.06),(.128,-.06),(.138,-.030),(.138,.014),(.114,.034),(.0001,.036)],30),top_,T(s_*(c.arm0[0]-.025),0,c.arm0[2],0,s_*90)) or n.add(lathe([(.056,.032),(.056,.048),(.0001,.050)],6),ST,T(s_*(c.arm0[0]-.025),0,c.arm0[2],0,s_*90)) for s_ in(-1,1)]; n.obj("joint",c.body)
# ---------- build 2: round and old-fashioned, on one ball ----------
ROUND={"tee":((.62,1.0,1.46),(.80,1.05,.72)),"shirt":((.62,1.0,1.48),(.84,1.03,.74)),"hoodie":((.62,.95,1.48),(.90,1.10,.80)),"apron":((.62,1.0,1.48),(.86,1.05,.74)),"jacket":((.62,1.0,1.36,1.50),(.76,.92,1.05,.86)),"coat":((.40,.80,1.22,1.50),(1.16,1.0,.92,.78)),"kurta":((.44,.80,1.22,1.50),(1.20,1.02,.86,.70)),"drape":((.38,.80,1.20,1.48),(1.18,1.02,.82,.68))}
def ball_foot(c,r,zs,w,m,trim):
    """One big ball in a socket: it rolls, everything above balances."""
    g=Part(); RB=p_rubber("#3C485A",.16); g.add(ball(r,(40,24)),RB); [g.add(tube([(math.sqrt(1-v*v)*r*1.002*math.cos(a),math.sqrt(1-v*v)*r*1.002*math.sin(a),v*r) for a in np.arange(48)*TAU/48],w_,6,loop=True),p_wire(S["pal"][i]),T(rx=-24,ry=26)) for v,w_,i in((0.,.0150,1),(.42,.0085,0),(-.42,.0085,0))]; o=g.obj("ball",c.root); o.location=(0,0,r); c.wheels.append((o,r))
    q=Part(); q.add(lathe([(r*.88,r*1.42),(r*1.10,r*1.38),(r*1.14,r*1.46),(max(r*1.10,w),zs),(max(r*1.0,w-.04),zs+.05)],48),trim); q.add(tube([(r*1.12*math.cos(a),r*1.12*math.sin(a),r*1.40) for a in np.arange(48)*TAU/48],.016,7,loop=True),p_steel()); q.obj("socket",c.root)
def make_round(c,look):
    w_,h_,sq=look.get("head",[1,1,0]); wo=bool(look.get("woman")); wear=look.get("wear","tee"); w,h,d=c.w,c.h,c.d=.640*(1+(w_-1)*.8)*(.96 if wo else 1.),.560*(1+(h_-1)*.8),.560; sk=c.skull=Skull(w,d,h,e=(2.25+.9*sq,2.15+.7*sq),form=lambda v:1+0*v); c.front=lambda x,z,push=0.:sk.front(x,z,push); c.crown=lambda x,y=0:h*math.sqrt(max(0,1-(x/w)**2-(y/d)**2)); c.r=.2; c.p=.05; Z,K=ROUND[wear]; c.B=Body(.480*(.93 if wo else 1.),.430,2.,Z,K); c.z0,c.z1=Z[0],Z[-1]; c.hz=c.z1+h*.93; ez=.075; R=.178; c.eyez=c.hz+ez; c.zm=-.160; c.mk=1.02; c.ex,c.ez=.232,ez; c.eyer=R*1.38; yb=float(sk.front(c.ex,ez)[1])-.105; c.gy=float(sk.front(c.ex,ez)[1])-yb+.010; c.nr=(.300,.285); c.sx=.150
    c.arm0=(c.B.w*float(c.B.k(c.z1-.16))+.060,0.,c.z1-.16); c.hold=(V((.46,-.76,1.24)),V((0,-.84,1.10))); c.fit=fitter(c.arm0[0],1.34,.96,.16); c.hs=1.36; c.ar=1.08; c.sway=(.10,.07); c.give=.55; c.lean=.85; c.pivot=.30; c.earp=(w*1.02,-.12,-.03); c.irises=[]; c.show=show_lens; c.near=.52; q=Part(); SK=c.mats["skin"]; ST,DK=p_steel(),p_dark(); TR=p_shell(S["pal"][0]); SK=c.mats["skin"]=p_satin(look.get("skin") or "#B87444"); q.add(sk.mesh(72,40),SK); c.antk=1.1
    q.add(tube(sk.pt(np.arange(80)*4.5-180,np.full(80,-30.),.001),.0085,6,loop=True),DK); [screw(q,Matrix.Translation(V(sk.pt(a,-38.,.001)))@T(0,0,0,0,0,a*.9),.0165) for a in(-78,78)]
    for s_ in(-1,1): q.add(lathe([(.0001,-.05),(.128,-.05),(.140,-.010),(.140,.026),(.112,.050),(.050,.056),(.044,.090),(.0001,.094)],32),TR,T(s_*w*.985,0,.0,0,s_*90))
    lens_face(c,q,c.ex,ez,R,yb,-.300,.225,.082); q.obj("head",c.head); n=Part(); n.add(lathe([(.205,c.z1-.05),(.215,c.z1+.02)]+[(.200+.022*(i%2),c.z1+.03+.030*i) for i in range(7)]+[(.19,c.z1+.24)],36),p_rubber("#222A36",.10)); n.obj("gasket",c.body); c.neck=None; ball_foot(c,.255,c.z0+.055,c.B.w*float(c.B.k(c.z0))-.012,p_steel(),p_shell(look.get("low") or "#33415F"))
    top_=p_shell(look.get("top") or S["pal"][0]); long={"tee":.24,"shirt":.60,"hoodie":.62,"apron":.26,"jacket":.64,"coat":.62,"kurta":.52,"drape":.24}[wear]; c.sleeves=[(.0,long,.108,.094,top_)]+([(long-.03,long+.03,.110,.110,p_shell(look.get("top2") or S["pal"][1]))] if long>.4 else []); n=Part(); [n.add(ball((.118,.118,.118),(24,15)),top_,T(s_*(c.arm0[0]-.030),0,c.arm0[2])) for s_ in(-1,1)]; n.obj("joint",c.body)
# ---------- the things of the trade, alive ----------
_up=lambda v:np.clip(v,0,1); _lo=lambda v:np.clip(-v,0,1)
FORM={"drop":lambda v:1-.42*_up(v)**1.5,"keycap":lambda v:1-.155*v,"pot":lambda v:1+.10*v,"bottle":lambda v:1-.03*v,"bar":lambda v:1+0*v,"box":lambda v:1+0*v,"bulb":lambda v:1-.30*_lo(v)**1.3,"leaf":lambda v:1-.42*_up(v)**1.4-.10*_lo(v)**2,"cup":lambda v:1+.17*v}
def make_thing(c,look):
    """A housing in the form of the thing: with a framed screen on a spring, all of its front a screen, or with lenses and a grille."""
    b=look["body"]; w,d,h=THINGS[b][0]; e=dict(THINGS[b][1:2] and {b:THINGS[b][1]})[b]; dz=THINGS[b][4]; k=c.kind; col=look.get("skin","#35B8EE"); trim=look.get("top2","#0B7FC2"); trim=trim if lum(rgb(trim))>.02 else mix_hex(trim,"#6C7F9C",.20); EN=p_shell(col,.32,.14); TR=p_shell(trim,.34,.12); ST,DK,AU=p_steel(),p_dark(),p_gold(); LB=p_led(S["pal"][1],1.3); form=FORM[b]; e=(6.,6.) if b=="box" else e; sk=c.skull=Skull(w,d,h,e=e,form=form); sf=Skull(w,d,h,e=e,form=form); sf.dz=dz; c.front=lambda x,z,push=0.:sf.front(x,z,push); q=Part(); two=len(S["shot"].get("people") or [])>1 and not S["shot"].get("still"); c.grow=min(.92,.50/(w*(1.35 if b=="cup" else 1.))) if two else 1.20
    stem=(.60,.36,.47)[k]; c.w,c.h,c.d,c.r=w,h,d,.1; c.hz=stem+h; c.pivot=.15; c.one=0.; c.bend=.8; c.lean=(.72,.55,.62)[k]; c.sway=((.16,.12),(.05,.04),(.08,.06))[k]; c.give=(.8,.35,.35)[k]; c.arm0=(w*float(form(A_(-.12)))*.985,-.03,c.hz-.10*h); c.fit=fitter(c.arm0[0],c.arm0[2]+.02,.88,.26,.42,.5,.86 if b=="box" else .74); c.hold=(V((.60,-.78,c.hz-.40)),V((0,-.86,c.hz-.60))); c.hs=1.18; c.ar=.92; c.sleeves=[(.0,.10,.074,.066,TR),(.86,.94,.060,.060,TR)]; c.earp=(w*.98,-.14,.02); c.near=.40; c.pk=1.06; c.root.scale=(c.size*c.grow,)*3; c.col=dict(c.col,M=A_(1.,.62,.52)*1.1)
    p=.02
    lim=((.84,.80,.93),(.93,.90,.99),(.93,.90,.99))[k]
    while p<.075:
        n_=p+.0005; X=8.75*n_+.050; Z=6.75*n_+.050
        if X/w>lim[0] or Z/h>lim[1] or any((.87*X/(w*float(form(A_((z_*.87*Z+dz)/h)))))**e[1]+(abs(z_*.87*Z+dz)/h)**e[0]>lim[2] for z_ in(-1,1)): break
        p=n_
    if b=="box": dz=sf.dz=-.055; p=(.0505,.0555,.0555)[k]; c.front=lambda x,z,push=0.:(lambda X,Z,G:np.stack([X,-(d+.002)-G,Z+dz],-1))(*np.broadcast_arrays(np.asarray(x,float),np.asarray(z,float),np.asarray(push,float)))
    c.p=p; sw,sh=(8.75*p,6.75*p) if k==0 else (9.0*p,7.0*p); c.eyez=(c.hz+dz+.5*p)*c.grow; a=np.arange(72)*TAU/72; r=np.linspace(1,0,9)[:,None]; ce,se=_sg(np.cos(a),5.),_sg(np.sin(a),5.)
    q.add(rbox((w,d,h),.060,4),EN) if b=="box" else q.add(sheet(sk.pt(np.arange(76)[None]*360/76,np.linspace(-89.5,float(sk.lat(.90*h)),40)[:,None]),True),EN) if b in("cup","pot") else q.add(sk.mesh(76,44),EN); rad=lambda v:float(sk.pt(90.,sk.lat(v*h))[0])
    if k<2:
        q.add(sheet(c.front(r*(sw+.006)*ce,r*(sh+.006)*se,.003),True),p_dark("#07090D",.3,.02)); g=Part(); g.add(sheet(c.front(r*sw*ce,r*sh*se,.0060),True),p_screen()); c.scr=g.obj("screen",c.head); c.pix=pixels(c,c.head,c.front,p,.011); c.gy=.05; g=Part(); P=c.front((sw+.004)*ce,(sh+.004)*se,.010)
        if k==0: q.add(tube(c.front((sw+.022)*ce,(sh+.022)*se,.006),.026,10,(0,-1,0),loop=True),TR); [screw(q,Matrix.Translation(V(c.front(sx*(sw+.018)*.915,sz*(sh+.018)*.89,.030))),.0135) for sx in(-1,1) for sz in(-1,1)]; g.add(tube(P,.0085,6,(0,-1,0),loop=True),p_signal(1.))
        else: g.add(tube(P,.0105,6,(0,-1,0),loop=True),p_signal(1.))
        c.sig.append(g.obj("line",c.head))
    else: R=min(.158,4.*p*.78); c.show=show_lens; c.irises=[]; c.ex,c.ez=R*1.36,R*.30; sf.dz=dz=dz+(.07 if b=="cup" else 0.); y0=float(c.front(c.ex,c.ez)[1]); lens_face(c,q,c.ex,c.ez,R,y0-.085,-R*1.62,R*1.25,R*.42)
    ln=lambda v,g=.004,r_=.011,m=DK,n=72:q.add(tube(sk.pt(np.arange(n)*360./n-180,sk.lat(v*h),g),r_,7,loop=True),m); th=a; t48=np.arange(48)*TAU/48; f_=lambda v,x:np.sign(v)*np.abs(v)**(2/x); side_=lambda g,y,r_,m:q.add(tube(np.stack([(w+g)*np.asarray(form(f_(np.sin(th),e[0])))*f_(np.cos(th),e[0]),np.full(72,y),(h+g)*f_(np.sin(th),e[0])],1),r_,8,(0,-1,0),loop=True),m)
    dot=lambda x,z,kind,ph,r_=.018:light_at(c,Matrix.Translation(V(c.front(x,z,.012))),r_,kind,ph); c.led_on=c.head
    if b=="drop": # the tip is a nozzle of rings, with a small drop of light
        P=curve([(0,0,h*.90),(.012,0,h*1.10),(.060,0,h*1.27),(.135,0,h*1.36)],6); q.add(tube(P,np.interp(np.linspace(0,1,len(P)),(0,.4,1),(.165,.095,.040)),20),EN); [q.add(tube(P[i:i+2],np.interp(i/18,(0,.4,1),(.165,.095,.040))+.016,18,ends=False),ST) for i in(6,9,12)]; q.add(ball(.052,(14,9)),p_led(S["pal"][1],1.25),T(.170,0,h*1.385)); ln(-.80); ln(-.72,.004,.007,ST); [dot(.10*(i-1),-h*.72-dz,"run",i/3,.017) for i in range(3)]
    if b=="keycap": # the key sits on its switch
        q.add(rbox((w*1.12,d*1.10,.070),.030,3),TR,T(0,.02,-h*1.0)); q.add(rbox((w*.86,d*.90,.055),.020,2),DK,T(0,.02,-h*1.0-.10)); [q.add(tube([(x,.02,-h-.13),(x,.02,-h-.20)],.018,8),AU) for x in(-.20,-.07,.07,.20)]; side_(-.02,.10,.020,p_shell(mix_hex(col,"#000000",.14))); q.add(tube(curve([(w*.30,0,h*.98),(w*.32,0,h+.10),(w*.40,0,h+.19)],5),.0135,8),ST); q.add(ball(.040,(14,9)),LB,T(w*.40,0,h+.205)); [dot(-.075+.05*i,-h*.80-dz,"gauge",i/4,.016) for i in range(4)] if k==0 else None
    if b=="pot": # leaves of circuit board
        ln(.88,.012,.036,TR); ln(.68,.004,.009,ST); q.add(lathe([(.0001,h*.80),(rad(.80)*.985,h*.80)],40,d/w),p_dark("#2A1A12",.8,.05)); G,G2=p_board("#1FA05A",.34,.22),p_board("#57C76B",.34,.24); lf=lambda s_:np.stack([np.sin(np.linspace(0,TAU,22)[:-1])*.105*(1-.18*np.cos(np.linspace(0,TAU,22)[:-1])),-np.cos(np.linspace(0,TAU,22)[:-1])*.190],1)*s_
        for i,(a_,l,s_,y) in enumerate(((-52,.30,.82,.02),(-27,.46,1.,-.05),(3,.60,1.14,.0),(29,.47,1.,-.06),(54,.32,.84,.02))):
            D=A_(math.sin(D2(a_)),0,math.cos(D2(a_))); b0=A_(a_*.0032,y,h*.80); tip=b0+D*l; q.add(tube(curve([b0,b0+D*l*.5,tip],5),.0125,7),DK); M=T(tip[0]+D[0]*.14*s_,y,tip[2]+D[2]*.14*s_,0,a_); q.add(plate(lf(s_),.014,.005),G2 if i%2 else G,M); q.add(tube([(0,-.017,-.17*s_),(0,-.017,.13*s_)],.0065,6,(0,-1,0)),AU,M); [q.add(tube(curve([(0,-.017,z*s_),(x*.030*s_,-.017,(z+.022)*s_),(x*.066*s_,-.017,(z+.068)*s_)],4),.0048,5,(0,-1,0)),AU,M) or q.add(plate(ngon(.0105*s_,10),.003,.001),AU,M@T(x*.066*s_,-.017,(z+.068)*s_)) for x,z in((-1,-.125),(1,-.085),(-1,-.040),(1,.0),(-1,.040))]; light_at(c,M@T(0,-.018,.142*s_),.0150,"run",i/5)
        q.add(tube(curve([(.17,-.10,h*.78),(.19,-.10,h*.78+.20),(.24,-.11,h*.78+.33)],5),.011,7),ST); [q.add(ball((.036,.020,.036),(12,8)),p_shell(S["pal"][0],.3,.3),T(.24+.050*math.sin(a_),-.12,h*.78+.37+.050*math.cos(a_))) for a_ in np.arange(5)*TAU/5]; q.add(ball(.032,(12,8)),LB,T(.24,-.142,h*.78+.37))
    if b=="bottle":
        q.add(lathe([(.17,h*.95),(.175,h*1.02),(.150,h*1.08),(.150,h*1.12)],36,.86),EN); q.add(lathe([(.0001,h*1.10),(.195,h*1.10),(.205,h*1.12),(.205,h*1.36),(.190,h*1.39),(.0001,h*1.40)],36,.90),TR); [q.add(rbox((.012,.010,h*.115),.004,1),TR,T(.207*math.cos(a_),.186*math.sin(a_),h*1.24,0,0,math.degrees(a_))) for a_ in np.arange(20)*TAU/20]; ln(-.84); ln(.86,.004,.010,ST); [dot((-.125+.05*i)*w*2,-h*.70-dz,"gauge",i/6,.0170) for i in range(6)] if k!=1 else None
    if b=="bar": # soap: a rounded bar, a line pressed into it, bubbles on top
        side_(-.002,.10,.0150,p_shell(mix_hex(col,"#000000",.18))); BB=p_shell("#EAF7FF",.12,.30); [q.add(ball(r_,(22,14)),BB,T(x,y,z)) or q.add(ball(r_*.16,(8,6)),p_led("#FFFFFF",1.1),T(x-r_*.42,y-r_*.76,z+r_*.46)) for x,y,z,r_ in((-.40,-.02,.44,.115),(-.20,-.10,.53,.150),(.06,-.04,.58,.180),(.32,-.08,.50,.130),(.50,.0,.36,.086),(-.05,.06,.78,.092),(.21,.0,.80,.066))]
    if b=="box": # a parcel, tied with a flat cable
        C2,C3=p_wire(S["pal"][1]),p_wire(mix_hex(S["pal"][1],"#FFFFFF",.45)); q.add(rbox((w*1.05,d*1.06,.075),.030,3),EN,T(0,0,h*.90)); q.add(rbox((w*1.056,d*1.066,.010),.004,1),DK,T(0,0,h*.90-.080)); [q.add(tube([(j*.040,-d*1.09,h*.80),(j*.040,-d*1.09,h*.97),(j*.040,-d*1.04,h*1.055),(j*.040,d*1.0,h*1.055)],.0205,8),C3 if j==0 else C2) for j in(-1,0,1)]; [q.add(rbox((.055,.055,.055),.022,2),TR,T(sx*(w-.022),-d+.022,-h+.025)) for sx in(-1,1)]
        for s_ in(-1,1):
            for j in range(3): m_=1-.20*j; q.add(tube(curve([(s_*.02,-.05,h*1.08),(s_*.13*m_,-.08,h*1.08+.17*m_),(s_*.31*m_,-.07,h*1.08+.15*m_),(s_*.25*m_,-.05,h*1.08+.02),(s_*.02,-.05,h*1.08)],7),.0210,8),C3 if j==1 else C2)
        q.add(rbox((.055,.050,.042),.016),ST,T(0,-.06,h*1.10)); [q.add(rbox((.0055+.004*(i%3==0),.004,.034),.001,1),p_ink("#1A222D"),T(w*.52+.022*i,-d-.004,-h*.80)) for i in range(7)] if k!=1 else None; [dot(-w*.72+.045*i,-h*.80-dz,"run",i/4,.0145) for i in range(4)] if k!=1 else None
    if b=="bulb": # below the glass are the fins of its cooler and the thread
        q.add(lathe([(w*.60,-h*.90),(w*.62,-h*.84),(w*.56,-h*.80)],48),ST); [q.add(rbox((.014,.060,h*.15),.005,1),TR,T(w*.55*math.cos(a_),w*.55*math.sin(a_),-h*.96,0,0,math.degrees(a_)+90)) for a_ in np.arange(22)*TAU/22]; q.add(lathe([(.0001,-h*1.20),(.21,-h*1.20),(.235,-h*1.12),(w*.52,-h*1.08),(w*.52,-h*.86)],40),TR); LW=p_led("#FFE7A8",1.35); [q.add(rbox((.018,.018,.062),.012,2),LW,T(math.sin(a_)*(w+.17)*.96,0,math.cos(a_)*(h+.17),0,math.degrees(a_))) for a_ in np.radians((-66,-33,0,33,66))]
    if b=="leaf": # a leaf cut from circuit board
        AU2=AU; z=np.linspace(h*.52,h*.95,8); q.add(tube(sf.front(0*z,z-dz,.004),.0125,7,(0,-1,0)),AU2); q.add(tube(sf.front(0*z,np.linspace(-h*.95,-h*.62,8)-dz,.004),.0125,7,(0,-1,0)),AU2)
        for s_,z0 in(((-1,-.90),(1,-.76),(-1,.42),(1,.54),(-1,.66),(1,.78)) if k!=1 else ((1,-.92),(-1,.56),(1,.68),(-1,.80))):
            u=np.linspace(0,1,8); z1_=min(.93,z0+.085); wz=w*float(form(A_(z1_)))*math.sqrt(max(0,1-z1_*z1_)); x=s_*u*.74*wz; zz=(z0+(z1_-z0)*u**1.4)*h; q.add(tube(sf.front(x,zz-dz,.004),np.linspace(.0100,.0065,8),6,(0,-1,0)),AU2); q.add(ball(.0175,(10,7)),AU2,Matrix.Translation(V(sf.front(x[-1],zz[-1]-dz,.004))))
        side_(-.002,.0,.0200,p_shell(mix_hex(col,"#FFFFFF",.35))); q.add(tube(curve([(0,0,h*.97),(.02,0,h+.12),(.10,0,h+.23)],6),np.linspace(.034,.020,13),10),DK); q.add(ball(.040,(12,8)),LB,T(.115,0,h+.25))
    if b=="cup":
        ln(.90,.006,.028,p_label("#F4F7FA")); q.add(lathe([(.0001,h*.80),(rad(.80)*.985,h*.80)],44,d/w),p_shell("#8A4A1E",.2,.30)); ln(-.80,.004,.010,TR); P=curve([(w*1.08,.04,h*.52),(w*1.50,.04,h*.56),(w*1.62,.04,h*.02),(w*1.36,.04,-h*.44),(w*.92,.04,-h*.50)],9); q.add(tube(P,np.where(np.arange(len(P))%3==0,.062,.050),11),DK); q.add(lathe([(.0001,-h*1.09),(.36,-h*1.09),(.50,-h*1.02),(.515,-h*.98),(.485,-h*.985),(.30,-h*1.03),(.0001,-h*1.03)],52),p_shell(mix_hex(col,"#FFFFFF",.55),.3,.16)); q.add(tube([(.510*math.cos(a_),.510*math.sin(a_),-h*.98) for a_ in t48],.010,7,loop=True),ST); LW=p_led("#FFFFFF",.9)
        for i,x in enumerate((-.17,.02,.21)): n=Part(); n.add(tube(curve([(0,0,0),(.035,0,.08),(-.026,0,.17),(.016,0,.27)],6),np.interp(np.linspace(0,1,19),(0,.4,1),(.007,.020,.005)),8),LW); o=n.obj("steam",c.head); o.location=(x,0,h*.90); c.wisps.append((o,i,V((x,0,h*.92))))
    q.obj("housing",c.head); low=-h*(1.20 if b=="bulb" else 1.09 if b=="cup" else 1.0)-(.20 if b=="keycap" else 0.)
    if k==0: # a small stand with a spring
        n=Part(); n.add(lathe([(.0001,.075),(.31,.075),(.345,.092),(.345,.135),(.310,.155),(.165,.165),(.135,.205),(.0001,.206)],52),TR); n.add(tube([(.345*math.cos(a_),.345*math.sin(a_),.113) for a_ in t48],.022,8,loop=True),p_rubber("#1B2029",.12)); [n.add(ball(.052,(14,9)),p_rubber("#1B2029",.14),T(.23*math.cos(a_),.23*math.sin(a_),.052)) for a_ in np.arange(5)*TAU/5-.3]; n.obj("stand",c.body); g=Part(); g.add(tube([(.275*math.cos(a_),.275*math.sin(a_),.160) for a_ in t48],.0095,7,loop=True),p_signal(1.)); c.sig.append(g.obj("ringlight",c.body)); c.neck=lambda H:spring(A_(0,0,.195),A_(0,0,1),np.array(H@V((0,0,low+.03))),np.array((H.to_3x3()@V((0,0,1))).normalized()),.105,3.3,.0235)
    if k==1: legs(c,dict(low=trim,shoe=look.get("shoe") or "#FFFFFF"),"springs",c.hz+low,min(.24,w*.44))
    if k==2: ball_foot(c,.200,c.hz+low-.02,.22,p_steel(),TR)
# ---------- the city inside the computer: five places ----------
_qd=lambda x,y,z,w,h:sheet([[(x-w,y,z-h),(x+w,y,z-h)],[(x-w,y,z+h),(x+w,y,z+h)]]) # a flat lit window
def tint(k,c=None,L=.03): return hexof(lit(mixc(c or rgb(S["pal"][0]),rgb("#27457E"),k),L*(.75,1.,1.3)[S["c"]["k"]]))
def stick(q,x,y,w,h,col,led,z0=.0,n=5):
    """A memory stick as a wall: board, chips in two rows, gold contacts below, a strip of light on top."""
    M=T(x,y,z0); G=p_wall(col,.42,.55); CH=p_dark(mix_hex(col,"#05070C",.55),.40,.25); q.add(plate(rrect(w,h/2,.06,3,0,h/2+.12),.03,.012),G,M); q.add(rbox((w*1.02,.05,.055),.02),p_dark(mix_hex(col,"#0B0F18",.3)),M@T(0,0,h+.12)); q.add(rbox((w*.94,.035,.022),.01,1),led,M@T(0,-.035,h+.19)); m=max(8,int(w*16)); [q.add(rbox((w*.62/m,.008,.075),.003,1),p_gold(),M@T((-1+2*(i+.5)/m)*w*.93,-.032,.22)) for i in range(m)]
    for j in range(n):
        for i in(-1,1): z=.62+(h-1.0)*(j+.5)/n; q.add(rbox((w*.36,.035,(h-1.0)/n*.36),.015,1),CH,M@T(i*w*.46,-.05,z)); q.add(_qd(i*w*.46-w*.16,-.0875,z+(h-1.)/n*.18,w*.13,.010),p_label(mix_hex(col,"#FFFFFF",.35)),M)
def wares(q,kind,x,y,z,i,s=1.):
    """One thing of the trade, built the way everything is built here. About .42 high."""
    A,B=S["pal"][:2]; c=(A,"#F2F5F9","#FF7A5C",B,"#5AA9FF")[i%5]; M=T(x,y,z,0,0,(-9,7,3,-4,10)[i%5],s); m=p_shell(c,.34,.20); W=p_shell("#EEF3F8",.36,.24); DK,ST,AU=p_dark("#222B3A",.45,.16),p_steel(),p_gold(); o=p_shell((B,A,"#F2F5F9","#FF7A5C",A)[i%5],.34,.20); L=p_led((B,A)[i%2],.95)
    if kind=="bottles": q.add(lathe([(.0001,0),(.100,0),(.112,.02),(.112,.23),(.05,.30),(.05,.325)],20),m,M); q.add(lathe([(.062,.315),(.066,.33),(.062,.405),(.0001,.41)],16),o,M); q.add(lathe([(.1135,.07),(.116,.075),(.116,.17),(.1135,.175)],20),W,M); [q.add(rbox((.011,.004,.011),.002,1),DK,M@T(-.03+.03*j,-.117,.12)) for j in range(3)]
    elif kind=="soap": q.add(rbox((.17,.115,.075),.05,3),m,M@T(0,0,.075)); q.add(rbox((.14,.095,.060),.045,3),o,M@T(.01,0,.210,0,0,14)); [q.add(ball(r,(12,8)),p_shell("#EAF7FF",.12,.30),M@T(a,-.02,b)) for a,b,r in((-.08,.30,.035),(-.01,.325,.050),(.07,.295,.030))]
    elif kind=="laptops": q.add(rbox((.215,.15,.013),.010,1),ST,M@T(0,-.03,.014)); q.add(rbox((.18,.08,.003),.002,1),DK,M@T(0,-.01,.028)); q.add(plate(rrect(.215,.150,.02,3),.010,.004),p_steel("#9AA7B6"),M@T(0,.125,.175,-13)); q.add(plate(rrect(.197,.132,.012,3),.003,.001),p_led(c if i%2==0 else A,.62),M@T(0,.112,.175,-13)); [q.add(rbox((.018,.003,.016+.014*j),.003,1),p_led("#FFFFFF",.9),M@T(0,.112,.175,-13)@T(-.10+.055*j,-.006,-.085+.014*j)) for j in range(4)]
    elif kind=="perfume": q.add(rbox((.105,.070,.135),.025,2),p_shell(("#F0A050","#EE8FAE","#B7A3F2","#7FD8E8")[i%4],.10,.34),M@T(0,0,.135)); q.add(lathe([(.030,.265),(.030,.295)],14),AU,M); q.add(rbox((.050,.050,.045),.012,2),AU if i%2 else DK,M@T(0,0,.340)); q.add(rbox((.055,.003,.030),.003,1),W,M@T(0,-.071,.13))
    elif kind=="food": q.add(lathe([(.0001,0),(.10,0),(.17,.10),(.175,.135),(.165,.14),(.0001,.115)],24),m,M); [q.add(ball((.055,.055,.050),(12,8)),p_shell(k,.4,.22),M@T(a,b,.165+.035*(j==3))) for j,(a,b,k) in enumerate(((-.075,-.02,"#FFB02E"),(.075,-.02,"#FF6A3D"),(0,.07,"#8CC63F"),(0,-.05,"#FFD25A")))]; [q.add(tube(curve([(a,-.02,.28),(a+.02,-.02,.33),(a-.01,-.02,.39)],4),.008,5),p_led("#FFFFFF",.7),M) for a in(-.04,.05)]
    elif kind=="books": [q.add(rbox((.031,.12,.17+.025*((i+j)%3)),.008,1),p_shell((A,"#F2F5F9",B,"#FF7A5C","#5AA9FF")[(i+j)%5],.4,.22),M@T(-.115+.072*j,0,.17+.025*((i+j)%3),0,(9 if j==3 else 0))) for j in range(4)]; [q.add(rbox((.020,.004,.010),.002,1),DK,M@T(-.115+.072*j,-.121,.27)) for j in range(3)]
    elif kind=="plants":
        q.add(lathe([(.0001,0),(.085,0),(.115,.14),(.120,.16),(.0001,.15)],20),m,M); G=(p_board("#25B368",.4,.45),p_board("#6BD37E",.4,.45))
        for j,(a,l) in enumerate(((-46,.19),(-16,.27),(14,.30),(44,.20))): D=A_(math.sin(D2(a)),0,math.cos(D2(a))); e=A_(0,0,.13)+D*l; q.add(tube([(0,0,.13),e],.007,5),DK,M); u=np.linspace(0,TAU,14)[:-1]; q.add(plate(np.stack([.050*np.sin(u),-.085*np.cos(u)],1),.008,.003),G[j%2],M@T(*e,0,a))
    elif kind=="screens": q.add(plate(rrect(.225,.145,.018,3),.018,.006),DK,M@T(0,0,.265)); q.add(plate(rrect(.205,.125,.010,3),.003,.001),p_led((A,"#2F7BFF",B)[i%3],.55),M@T(0,-.019,.265)); q.add(rbox((.020,.02,.06),.006,1),ST,M@T(0,.02,.075)); q.add(rbox((.09,.06,.010),.008,1),ST,M@T(0,0,.010)); [q.add(rbox((.012,.003,.012),.002,1),p_led("#FFFFFF",.95),M@T(a*.05,-.024,.265+b*.04)) for a,b in((-2,-1),(-1,0),(0,-.4),(1,.6),(2,1.2))]
    elif kind=="tools": q.add(rbox((.19,.12,.100),.022,2),m,M@T(0,0,.100)); q.add(rbox((.195,.125,.022),.012,1),o,M@T(0,0,.215)); q.add(tube(curve([(-.09,0,.23),(-.08,0,.31),(.08,0,.31),(.09,0,.23)],4),.016,7),DK,M); q.add(rbox((.035,.012,.025),.005,1),ST,M@T(0,-.125,.195)); [q.add(rbox((.014,.004,.010),.003,1),L,M@T(-.12+.04*j,-.122,.085)) for j in range(3)]
    else: q.add(rbox((.175,.14,.135),.014,1),p_shell(("#D9A468","#C98F55",A,"#E4B980",B)[i%5],.55,.20),M@T(0,0,.135)); q.add(rbox((.177,.032,.137),.008,1),W,M@T(0,0,.136)); [q.add(rbox((.004+.003*(j%3==0),.003,.020),.001,1),DK,M@T(.06+.014*j,-.142,.06)) for j in range(6)]; q.add(rbox((.030,.003,.018),.003,1),L,M@T(-.09,-.142,.07))
def shelf(q,x,y,w,Z,goods,led,z0=.0,top=None,n=3,seed=0,s=1.):
    """A rack of aluminium profiles; a strip of light under each board."""
    AL=p_steel("#8997A8",.34); BD=p_dark(tint(.4,None,.05),.4,.35); zt=top or Z[-1]+.62
    for sx in(-1,1): q.add(rbox((.030,.030,(zt-z0)/2),.008,1),AL,T(x+sx*w,y-.20,(zt+z0)/2)); q.add(rbox((.026,.026,(zt-z0)/2),.008,1),AL,T(x+sx*w,y+.22,(zt+z0)/2))
    for j,z in enumerate(Z): q.add(rbox((w+.03,.25,.026),.010,1),BD,T(x,y,z)); q.add(rbox((w*.96,.010,.012),.004,1),led,T(x,y-.255,z)); [wares(q,goods,x+(-1+2*(i+.5)/n)*w*.92,y-.05,z+.026,i+j*2+seed,s) for i in range(n)]
def tower(q,x,y,w,h,kind,col,wm,seed=0,z0=0.):
    """A house of this city: a capacitor, a chip on its legs, a cooler."""
    if kind=="can": can(q,T(x,y,z0),w,h,p_wall(col,.36,.50),p_label(mix_hex(col,"#FFFFFF",.22)))
    elif kind=="chip": q.add(rbox((w,w*.6,h/2),.05,1),p_wall(col,.45,.45),T(x,y,z0+h/2)); [q.add(rbox((.05,w*.10,.030),.008,1),p_steel("#8E9BAA",.3),T(x+s_*(w+.045),y-w*.55,z0+.25+k)) for s_ in(-1,1) for k in np.arange(0,h-.4,.34)]
    else: fins(q,T(x,y,z0+h-.7),w,w*.55,.65,9,p_wall(mix_hex(col,"#9FB2C8",.35),.35,.4)); q.add(rbox((w*1.05,w*.6,(h-.7)/2),.03,1),p_wall(col,.45,.45),T(x,y,z0+(h-.7)/2))
    f=y-(w if kind=="can" else w*.6)-.012; nx=2 if w<.42 else 3
    for j in range(int((h-(.9 if kind!="fins" else 1.5))/.36)):
        for i in range(nx):
            if rnd(seed+i,j,x)>.36: q.add(_qd(x+(i-(nx-1)/2)*(.24 if kind!="can" else .20),f,z0+.55+.36*j,.062,.085),wm[int(rnd(j,seed,i)*len(wm))])
def lamp_arm(q,x,y,h,s_,m,hot="#FFE2A6"):
    """A light on one bent arm."""
    q.add(rbox((.13,.13,.05),.02),p_dark("#2A3444",.4,.2),T(x,y,.05)); q.add(tube(curve([(x,y,.05),(x,y,h*.6),(x,y,h-.25),(x+s_*.12,y-.02,h),(x+s_*.48,y-.05,h+.03)],6),.035,9),m); q.add(lathe([(.0001,.05),(.10,.045),(.19,-.02),(.18,-.03)],24),m,T(x+s_*.52,y-.05,h)); q.add(ball((.13,.13,.06),(16,9)),p_led(hot,1.5),T(x+s_*.52,y-.05,h-.035)); g=Part(); g.add((A_((-1,0,-1),(1,0,-1),(1,0,1),(-1,0,1)),np.tile([0,-1.,0],(4,1)),np.array([[0,1,2,3]]),None),m_halo(hot,.55)); o=g.obj("shine"); o.location=(x+s_*.52,y-.12,h-.05); o.scale=(.62,1,.62)
def blinkers(P,k): S.setdefault("blink",[]).append((Lights("blink",None,np.array(P)),k)) # small lamps that breathe on and off
def flow(pts,y,w=.03,ph=0.,br=1.):
    """A lit line that climbs a wall."""
    q=Part(); trace(q,pts,w,ph,br,0.,p_pulse(hexof(S["c"]["line"]),S["pal"][1])); o=q.obj("flow"); o.color=(0,0,0,0); o.rotation_euler=(math.pi/2,0,0); o.location=(0,y,0); S["pulse"].append(o)
def city(q,y=6.,n=9,k=1.,seed=0):
    """The skyline behind everything."""
    wm=[p_led("#FFD98C",.50*k),p_led(S["pal"][0],.42*k),p_led(S["pal"][1],.42*k)]
    for i in range(n): x=(i-(n-1)/2)*.98; r=rnd(i,seed,5); tower(q,x,y+1.2*rnd(i,3,seed),.30+.14*rnd(i,seed,9),2.1+2.5*r+.35*abs(x)**.6,("can","chip","fins","chip")[i%4],tint(.25+.5*rnd(i,7,seed),None,.022*k),wm,i)
def place(shot):
    kind,g=shot.get("place","shop"),shot.get("goods","boxes"); A,B=S["pal"][:2]; two=len(shot.get("people") or [])>1; e=1.30 if two else 1.; b=.5 if two else 0.; s=Ch("set"); q=Part(); LA,LB,LW=p_led(A,1.),p_led(B,1.),p_led("#FFE2A6",1.1); ST,DK,AU=p_steel("#8997A8",.34),p_dark("#222C3C",.42,.18),p_gold(); w1,w2=(shot.get("wood") or ["#C98B4E","#A8683A"])[:2]; S["blink"]=[]
    if kind=="shop":
        for i,x in enumerate((-2.5,-1.25,0,1.25,2.5)): stick(q,x,3.5+b,.58,5.4,tint(.15+.2*(i%2),None,.030),LB if i%2 else LA)
        for s_ in(-1,1): shelf(q,s_*1.20*e,2.0+b,.52,(.55,1.42,2.29,3.16),g,LB if s_>0 else LA,.0,3.95,3 if g not in("laptops","screens","books","boxes","tools") else 2,2 if s_>0 else 0,1.12)
        for i in range(11): m=p_shell(A,.4,.22) if i%2 else p_shell("#EEF3F8",.4,.20); x=(i-5)*.30*e; q.add(rbox((.15*e,.34,.02),.012,1),m,T(x,1.72+b,4.30,28)); q.add(rbox((.15*e,.02,.055),.018,1),m,T(x,1.42+b,4.10))
        q.add(rbox((.62,.06,.27),.05),DK,T(0,2.35+b,3.98)); sign(q,T(-.0,2.28+b,3.98),"bag",LB,.052,.010); [q.add(rbox((.022,.01,.022),.006,1),(LA,LB)[j%2],T(s2*(.27+.085*j),2.28+b,3.98)) for s2 in(-1,1) for j in range(4)]
        q.add(rbox((.40,.26,.46),.05),p_shell(mix_hex(w1,"#1B2330",.35),.4,.14),T(1.42*e,.85+b,.50)); q.add(rbox((.44,.30,.035),.02),p_shell(w1,.4,.16),T(1.42*e,.85+b,.985)); q.add(rbox((.36,.01,.014),.004,1),LB,T(1.42*e,.585+b,.80)); [wares(q,g,(1.27+.32*j)*e,.80+b,1.02,j+1,1.05) for j in(0,1)]
    elif kind=="office":
        P,K=[],[]
        for i,x in enumerate((-2.45,-1.47,-.49,.49,1.47,2.45)):
            y=3.3+b+.12*(i%2); q.add(rbox((.46,.35,2.45),.03,1),p_wall(tint(.55,None,.020),.45,.5),T(x,y,2.5)); q.add(rbox((.40,.012,.018),.006,1),(LA,LB)[i%2],T(x,y-.36,4.86))
            for j in range(13):
                z=.42+.34*j; q.add(rbox((.405,.02,.145),.012,1),p_dark(tint(.6,None,.010),.35,.35),T(x,y-.355,z)); q.add(_qd(x-.17,y-.378,z,.17,.010),p_label(tint(.5,None,.07))); q.add(_qd(x-.17,y-.378,z-.055,.17,.010),p_label(tint(.5,None,.07)))
                for k in range(4): P.append([(x+.13+.066*k+a*.020,y-.380,z+c*.026) for a,c in OCT]); K.append((rnd(i,j,k),k,j))
        blinkers(P,K); [q.add(tube(curve([(x0,3.1+b,5.6),(x0+.05,2.6+b,4.75),(x1,2.55+b,4.55),(x1+.1,3.0+b,3.9)],6),.040,7),p_wire(m)) for x0,x1,m in((-1.3,-.9,A),(-1.2,-.78,"#2C3648"),(-1.1,-.68,B),(1.0,1.45,"#2C3648"),(1.1,1.57,A))]
        x=1.32*e; q.add(rbox((.62,.34,.045),.03),p_shell("#E8EEF4",.4,.12),T(x,1.25+b,1.16)); q.add(rbox((.56,.010,.014),.004,1),LA,T(x,.905+b,1.16)); [q.add(rbox((.05,.28,.55),.015,1),ST,T(x+s_*.50,1.25+b,.56)) for s_ in(-1,1)]; q.add(rbox((.20,.24,.30),.03),p_shell(A,.4,.12),T(x+.18,1.25+b,.80)); [wares(q,g,x-.28+.52*j,1.17+b,1.205,j,1.25) for j in(0,1)]
        x=-1.34*e; shelf(q,x,1.75+b,.42,(.50,1.30,2.10),g,LB,.0,2.85,2,3,1.05); q.add(plate(rrect(.52,.40,.05,4),.03,.012),DK,T(-1.12*e,2.55+b,3.55)); q.add(plate(rrect(.47,.35,.03,4),.004,.002),p_dark("#060A10",.4,.02),T(-1.12*e,2.515+b,3.55)); [q.add(rbox((.050,.006,.022),.006,1),(LA,LB)[i%2],T(-1.12*e-.30+.15*i,2.50+b,3.30+.062*j)) for i in range(5) for j in range((2,3,5,4,7)[i])]
    elif kind=="home":
        wall=p_wall(mix_hex(w1,"#3A1F3A",.62),.6,.42); q.add(rbox((6.,.06,3.2),.01,1),wall,T(0,3.3+b,3.0)); WL=p_wall(mix_hex(w1,"#3A1F3A",.50),.6,.45); [q.add(rbox((.05,.05,3.2),.02,1),WL,T(-3.3+.6*i,3.23+b,3.0)) for i in range(12)]; q.add(rbox((6.,.08,.12),.02,1),p_shell(w2,.4,.14),T(0,3.2+b,.12)); q.add(rbox((6.,.012,.012),.004,1),LW,T(0,3.12+b,.27))
        SF=p_shell(mix_hex(A,"#FFFFFF",.08),.42,.12); SD=p_shell(mix_hex(A,"#000000",.25),.42,.12); K_=Body(.36,.34,5.,(0,.42),(1.,.84)); BK_=Body(.36,.16,5.,(0,.85),(1.,.90)); n=5 if two else 4
        for i in range(n): x=(i-(n-1)/2)*.76; q.add(K_.mesh(0,.34,.05,40,3),SF,T(x,1.45+b,.46)); q.add(BK_.mesh(0,.85,.05,40,3),SF,T(x,1.86+b,.74)); q.add(_qd(x,1.69+b,1.35,.05,.008),p_label(mix_hex(A,"#FFFFFF",.45)))
        q.add(rbox((n*.38+.04,.40,.14),.05),SD,T(0,1.55+b,.34)); [q.add(rbox((.12,.42,.36),.06),SD,T(s_*(n*.38+.10),1.52+b,.62)) for s_ in(-1,1)]; [q.add(lathe([(.05,0),(.07,.20)],14),AU,T(s_*n*.33,1.35+b,.0)) for s_ in(-1,1)]
        a=rrect(1.55*e,.95,.25,6); q.add(tube(np.stack([a[:,0],a[:,1]+.15,np.full(len(a),.012)],1),.020,6,(0,0,1),.5,loop=True),p_wire(B))
        x=.98*e; z=3.42; q.add(plate(rrect(.50,.58,.10,5),.05,.02),p_shell("#E9EEF4",.4,.14),T(x,3.12+b,z)); g_=Part(); X=np.array([[-.44,.44]]*2); g_.add(sheet(np.stack([X,np.full((2,2),3.055+b),np.array([[z-.52]*2,[z+.52]*2])],-1)),m_paint(),col=np.array([(.03,.06,.16,1),(.03,.06,.16,1),(.008,.015,.06,1),(.008,.015,.06,1)])); g_.obj("sky"); a=np.arange(26)*TAU/26; q.add(plate(ngon(.17,26),.006,.002),p_led("#FFF0C4",1.0),T(x+.10,3.045+b,z+.16)); [q.add(_qd(x+dx,3.04+b,z+dz,.009,.009),p_led("#DDE8FF",.8)) for dx,dz in((-.30,.34),(-.18,.10),(-.34,-.02),(.32,-.12),(-.05,.40))]; [q.add(rbox((.07,.004,h),.004,1),p_dark("#10182A",.6,.2),T(x+dx,3.042+b,z-.52+h)) for i,(dx,h) in enumerate(((-.34,.12),(-.18,.20),(-.02,.10),(.14,.17),(.31,.13)))]
        q.add(plate(rrect(.33,.33,.05,4),.03,.012),AU,T(-.62*e,3.16+b,3.75)); q.add(plate(rrect(.29,.29,.03,4),.006,.002),p_dark("#0A0F1A",.4,.03),T(-.62*e,3.125+b,3.75)); sign(q,T(-.62*e,3.11+b,3.75),"heart",p_led("#FF5A72",.85),.062,.012)
        lamp_arm(q,-1.62*e,1.15+b,2.75,1,AU,"#FFD08A"); area((-1.15*e,.95+b,2.6),.4,46,(1.,.66,.32),(-.6,1.6,.9),shadow=False); bpy.context.collection.objects[-1].name="warm"
        x=1.52*e; q.add(lathe([(.0001,.80),(.34,.80),(.36,.82),(.34,.86),(.0001,.86)],36),p_shell(w1,.4,.18),T(x,.95+b)); q.add(tube([(x,.95+b,.03),(x,.95+b,.80)],.035,10),ST); q.add(lathe([(.0001,.0),(.24,.0),(.22,.04),(.0001,.05)],30),ST,T(x,.95+b)); wares(q,g,x-.10,.90+b,.86,0,1.15); wares(q,g,x+.17,1.05+b,.86,1,.95)
        shelf(q,-1.42*e,2.85+b,.40,(1.70,2.42),g,LW,1.62,3.0,2,1,1.0)
    elif kind=="street":
        city(q,5.6+b,11,1.55,2); wm=[p_led("#FFD98C",.95),p_led(A,.8),p_led(B,.75)]
        for i,(x,y,w,h,k) in enumerate(((-2.35,3.3,.50,4.3,"can"),(-1.25,3.9,.42,3.1,"chip"),(-.35,4.5,.36,4.2,"fins"),(.62,4.2,.44,3.4,"can"),(2.75,3.6,.55,4.5,"chip"))): tower(q,x*(1.12 if two else 1.),y+b,w,h,k,tint((.1,.6,.3,.5,.2)[i],None,.050),wm,i+3)
        g_=Part(); g_.add((A_((-1,0,-1),(1,0,-1),(1,0,1),(-1,0,1)),np.tile([0,-1.,0],(4,1)),np.array([[0,1,2,3]]),None),m_halo("#CFE0FF",.32)); o=g_.obj("shine"); o.location=(1.0,8.6,6.0); o.scale=(1.7,1,1.7); q.add(plate(ngon(.42,40),.02,.01),p_led("#F2F0DC",.95),T(1.0,8.5,6.0))
        lamp_arm(q,-1.62*e,1.7+b,3.55,1,p_steel("#5D6A7C",.4)); lamp_arm(q,-1.05*e,4.4+b,3.2,-1,p_steel("#5D6A7C",.4))
        x=1.30*e; y=1.95+b; q.add(rbox((.62,.35,.48),.04),p_shell(mix_hex(A,"#0A1020",.15),.4,.14),T(x,y,.50)); q.add(rbox((.68,.42,.035),.02),p_shell(w1,.4,.18),T(x,y,1.0)); q.add(rbox((.58,.010,.014),.004,1),LB,T(x,y-.36,.82)); [q.add(rbox((.028,.028,.95),.008,1),ST,T(x+s_*.60,y-.30,1.95)) for s_ in(-1,1)]; q.add(rbox((.60,.03,.62),.02,1),p_dark(tint(.4,None,.03),.4,.3),T(x,y+.30,2.0)); [wares(q,g,x+(-1+j)*.38,y-.08,1.035,j,1.1) for j in range(3)]; q.add(rbox((.58,.16,.02),.008,1),ST,T(x,y+.14,2.00)); [wares(q,g,x+(-1+j)*.36,y+.08,2.02,j+2,.95) for j in range(3)]
        for i in range(5): m=p_shell(A,.4,.22) if i%2 else p_shell("#EEF3F8",.4,.20); xx=x+(i-2)*.28; q.add(rbox((.14,.42,.02),.012,1),m,T(xx,y-.16,2.92,24)); q.add(rbox((.14,.02,.055),.018,1),m,T(xx,y-.55,2.72))
        q.add(rbox((.30,.05,.16),.03),DK,T(x,y-.40,3.20)); sign(q,T(x,y-.46,3.20),"bag",LB,.036,.010)
        [q.add(rbox((.20,.10,.07),.03),p_dark("#2A3444",.4,.2),T(s_*1.9,.2,.07)) for s_ in(-1,1)]
    else:
        q.add(rbox((6.,.06,3.2),.01,1),p_wall(tint(.55,None,.024),.5,.55),T(0,3.3+b,3.0)); [flow([(x0,z0),(x0,z1),(x0+d,z1+abs(d)),(x0+d,5.8)],3.22+b,.030,i*.23,.75) for i,(x0,z0,z1,d) in enumerate(((-1.95,1.5,2.0,.45),(-1.83,1.5,1.93,.45),(.35,1.5,3.9,-.4),(.47,1.5,3.98,-.4)))]
        for i in range(6): # drawers with small parts
            for j in range(6):
                x=.72*e+.30*i-(.0 if not two else .1); z=1.72+.255*j; m=(p_shell("#DDE5EE",.4,.13),p_shell(A,.4,.13),p_shell("#DDE5EE",.4,.13),p_shell(B,.4,.12),p_shell("#8EA0B5",.4,.12))[int(rnd(i,j,4)*5)]; q.add(rbox((.135,.08,.112),.018,1),m,T(x,3.05+b,z)); q.add(rbox((.040,.02,.012),.006,1),ST,T(x,2.965+b,z-.03)); q.add(_qd(x,2.968+b,z+.045,.050,.017),p_label("#2A3547"))
        q.add(rbox((3.2,.48,.06),.03),p_shell(w1,.45,.16),T(0,1.95+b,1.20)); q.add(rbox((3.2,.012,.016),.004,1),LB,T(0,1.465+b,1.20)); q.add(rbox((3.0,.36,.55),.03),p_shell(mix_hex(w2,"#141A26",.45),.5,.12),T(0,2.0+b,.58)); [q.add(rbox((.30,.015,.20),.02,1),p_shell(mix_hex(w2,"#141A26",.25),.5,.13),T(-2.1+.7*i,1.635+b,.72)) or q.add(rbox((.09,.02,.014),.006,1),ST,T(-2.1+.7*i,1.61+b,.80)) for i in range(7)]
        [wares(q,g,x*e,1.75+b,1.26,i,1.2) for i,x in enumerate((-1.58,-1.10,.95,1.45))]
        # a giant screwdriver and tweezers lean on the wall, a magnifier with a ring of light on its arm
        SDM=T(1.62*e,1.20+b,.0,-6,11); [q.add(g_,m,SDM) for g_,m in((tube([(0,0,.16),(0,0,1.55)],.050,14),p_steel()),(at_(rbox((.095,.022,.11),.012,1),A_(0,0,.12)),p_steel()),(lathe([(.0001,1.50),(.085,1.50),(.12,1.58),(.13,1.75),(.19,1.86),(.205,2.05),(.205,2.70),(.17,2.86),(.0001,2.90)],24),p_shell(A,.3,.18)),(lathe([(.206,2.25),(.216,2.27),(.216,2.42),(.206,2.44)],24),p_shell(B,.3,.2)))]; [q.add(rbox((.016,.016,.36),.010,1),p_shell(mix_hex(A,"#000000",.3),.4,.1),SDM@T(.205*math.cos(a),.205*math.sin(a),2.40)) for a in np.arange(9)*TAU/9]
        TW=T(-1.74*e,1.25+b,.0,-5,-8); [q.add(tube(curve([(s_*.012,0,.05),(s_*.09,0,.75),(s_*.13,0,1.5),(s_*.05,0,2.35)],7),np.interp(np.linspace(0,1,22),(0,.3,1),(.014,.045,.050)),8,(0,-1,0),.45),p_steel("#D5DEE8"),TW) for s_ in(-1,1)]; q.add(rbox((.085,.035,.13),.02),p_shell(B,.35,.18),TW@T(0,0,2.38))
        mx,mz=-.98*e,3.42; q.add(tube(curve([(-1.95*e,2.2+b,1.25),(-1.95*e,2.1+b,2.6),(-1.80*e,2.0+b,3.75),(-1.45*e,1.9+b,3.70),(mx-.36,1.8+b,mz+.04)],6),.036,9),p_steel("#6B788A",.4)); torus(q,T(mx,1.75+b,mz)@Y90,.42,.075,p_shell("#E8EEF4",.4,.16),44,10); torus(q,T(mx,1.68+b,mz)@Y90,.42,.030,p_led("#E8F6FF",1.35),44,8); q.add(plate(ngon(.36,40),.008,.003),p_wall(tint(.3,None,.07),.12,.5),T(mx,1.77+b,mz)); gear_=gear(.17,10); q.add(plate(gear_,.02,.006),AU,T(mx-.02,1.75+b,mz)); q.add(plate(ngon(.062,20),.022,.006),DK,T(mx-.02,1.745+b,mz)); g_=Part(); g_.add((A_((-1,0,-1),(1,0,-1),(1,0,1),(-1,0,1)),np.tile([0,-1.,0],(4,1)),np.array([[0,1,2,3]]),None),m_halo("#CFEAFF",.28)); o=g_.obj("shine"); o.location=(mx,1.6+b,mz); o.scale=(.95,1,.95)
    S["set"]=q.obj("place"); return s
# ---------- the camera: low, wide, quick slides that stop softly ----------
def moods(shot,t):
    for o in S["pulse"]: o.color=(t/20,0,0,1)
    for L,K in S.get("blink") or []:
        A,B=[np.array(p_bright(h)) for h in S["pal"][:2]]; L.show(np.array([(B if k==3 or r>.86 else A)*(.12+.85*(.5+.5*math.sin(t*(1.3+2.2*r)+r*40+j*.5))**2) for r,k,j in K]))
def view(cam,shot,people_,c,t):
    moods(shot,t); n=len(people_); i=c["who"] if 0<=c["who"]<n else -1; q=t-c["t"]; side=1 if rnd(shot.get("seed",1),c["t"]+2.7)>.5 else -1; kd=S["kind"]%3; two=n>1; near=bool(c.get("near"))
    if i<0 and two: x,z,h,lo=.05,1.80,(5.75,6.0,5.9)[kd],.80
    else:
        o=people_[max(0,i)]; f=o["c"]; K=o["keys"]; e=f.eyez*f.size; sd=-1 if two and i==1 else 1; x=o["at"][0]; g=lambda k:np.array([bool(k.get("prop") and not k.get("call")),k.get("prop") in WIDE and not k.get("call"),bool(k.get("call"))],float); first=[k for k in K if k["t"]<=c["t"]+.05][-1:] or K[:1]; v=g(first[0]); last=v.copy()
        for k in K:
            if k["t"]>c["t"]+.05: w=g(k); v=v+(w-last)*smooth((t-k["t"])/.55); last=w
        hold,wide,call=v; u=f.size*f.grow
        if near:
            pb=lambda j:f.hold[j].z*u-.36*u; top=e+(.70 if f.thing else (.80,.86,.80)[kd])*u; a=(top-(e-(.62,.74,.66)[kd]*u))/.75; b=(top+.05-pb(0))/.75; w_=(top+.05-pb(1))/.75; h=a+(b-a)*(hold-wide)+(w_-a)*wide; h=max(h,(2.72,2.92,2.92)[kd] if not f.thing else 3.0)+((.18,.36,.30)[kd] if not f.thing else .35)*(hold-wide); z=top+.05*hold-h/2; x+=.02+sd*((.15,.36,.26)[kd] if not f.thing else .34)*(hold-wide)+.10*call-sd*.10*two*(1-hold); lo=.32
        elif f.thing: z,h,lo=1.72+.05*hold,4.35+.15*hold,.62; x+=sd*.16*(hold-wide)
        else: x+=.0; z,h,lo=(1.84,1.76,1.72)[kd],(4.45,4.70,4.35)[kd],.66
    d=h*1.25; sl=side*(.24*math.exp(-6.5*q)+.07-.035*min(q,9)*(1-.03*min(q,9))); h*=1-.010*min(q,8); lens=45.; d=h*lens/36; X=x+sl*h*.42; aim(cam,(X,-d-.12,max(.35,z-lo)),(x+sl*h*.10,-.12,z),lens)
    if shot.get("mood")=="problem": cam.rotation_mode="XYZ"; cam.rotation_euler=(cam.rotation_euler.to_matrix()@Matrix.Rotation(math.radians(2.6*side),3,"Z")).to_euler()
