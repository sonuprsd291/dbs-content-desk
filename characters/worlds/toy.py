"""World: soft toy people. Big heads, small bodies, one curved wall, a bright studio."""
from stage import *
from people import *
import kit
def start(shot): STYLE.update(shot["style"])
def place(shot): return furnish(shot["place"],shot["accent"],shot["wood"][0],shot["wood"][1],shot["goods"])
def light(shot,w,h): return studio(shot.get("wall",""),w,h)
def studio(bg,w,h):
    """Light, camera and, unless the picture is cut out, one curved wall."""
    sc=bpy.context.scene; R=sc.render; R.engine="BLENDER_EEVEE"; sc.eevee.taa_render_samples=12; sc.eevee.use_raytracing=True; R.resolution_x=w; R.resolution_y=h; R.fps=FPS; R.use_persistent_data=True; sc.view_settings.view_transform="Standard"; sc.view_settings.look="None"; R.image_settings.file_format="PNG"; R.image_settings.compression=5
    wd=bpy.data.worlds.new("w"); sc.world=wd; wd.use_nodes=True; b=next(x for x in wd.node_tree.nodes if x.type=="BACKGROUND"); b.inputs[0].default_value=(.75,.83,1,1); b.inputs[1].default_value=.42
    if bg:
        N=20; pr=[(-20,0)]+[(5+3*math.sin(math.pi/2*k/N),3-3*math.cos(math.pi/2*k/N)) for k in range(N+1)]+[(8,30)]; vs=[(x,y,z) for x in(-30,30) for y,z in pr]; n=len(pr); me=bpy.data.meshes.new("bg"); me.from_pydata(vs,[],[(i,i+1,n+i+1,n+i) for i in range(n-1)]); o=bpy.data.objects.new("bg",me); bpy.context.collection.objects.link(o); me.materials.append(mat("bg",bg,.85)); [setattr(p,"use_smooth",True) for p in me.polygons]
    else: R.film_transparent=True; R.image_settings.color_mode="RGBA"
    area((-4.5,-5.5,6.2),3.6,620,(1,.95,.88)); area((5.5,-4,3.2),5,170,(.8,.88,1),shadow=False); area((3.6,4,5.4),2.4,520,(.85,.93,1)); area((-4.5,3.6,4),2.2,240,(1,.9,.8),shadow=False)
    c=bpy.data.cameras.new("c"); q=bpy.data.objects.new("c",c); bpy.context.collection.objects.link(q); sc.camera=q; return q
def act(o,t,st,shot):
    A=shot["accent"]; c,look=o["c"],o["look"]; kit.HR,kit.HE=c.shape; now,was,dt,i=beat(o,t); first=i==0; k=1 if first else ease(dt/.28); strong=now["face"] in("shocked","angry") and not first; talk=o["talk"]; f=int(round(t*FPS)); say=talk[min(f,len(talk)-1)] if talk else 0; soon=any(talk[max(0,f-4):f+5]) if talk else False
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
    for h in getattr(c,"hung",[]): h.hide_render=held=="camera" and not call
    if held and (first or held==had or dt>.05):
        s,rot=HOLD.get(held,(1.18,(-8,6,-8))); pop=1 if first or held==had else max(.05,back((dt-.05)/.3)); at=hand+V((-.05,-.30,.26)) if not two else V((.18,-1.2,1.47)) if not c.thing else V((.34,-1.0,.62))
        if call: at=hand+V((.02,-.04,.24)); rot=(0,12,70); s=1
        M=c.root.matrix_basis; prop(st,held if not call else "phone",M@at,(rot[0],rot[1],rot[2]+o["turn"]),s*pop*c.size,A,dt if not first and held!=had else dt+.6)
def view(cam,shot,people_,c,t):
    who=people_[c["who"]] if c["who"]>=0 and len(people_)>c["who"] else None
    if who is None: aim(cam,(.5*math.sin(shot["seed"]*2.4),-9.6,2.30),(0,0,1.88),64)
    else:
        x=who["at"][0]; ez=who["c"].eyez*who["c"].size; near=c["near"]; b=beat(who,t)[0]; holds=b.get("prop") and not b.get("call"); # room under the hand for the captions
        side=(1 if c["who"]==0 else -1)*(.55 if len(people_)>1 else 1.5*math.sin(shot["seed"]*2.4+c["t"])); low=.02 if who["c"].thing else 0
        aim(cam,(x+side,-9,ez+.10),(x+(.09 if near else .04),0,ez-(.16 if near else .36)+low),(100 if holds else 113) if near else 81)
