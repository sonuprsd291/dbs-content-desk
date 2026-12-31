"""The look of a 3D video. The people of a brand stay the same; this changes what they are drawn like, the light, the place around them and the camera. It works on top of every world."""
from stage import *
import kit
def mixc(a,b,k): return "#%02X%02X%02X"%tuple(int(round(int(a[i:i+2],16)*(1-k)+int(b[i:i+2],16)*k)) for i in(1,3,5))
def lumc(h): return sum(w*int(h[i:i+2],16)/255 for w,i in((.3,1),(.59,3),(.11,5)))
def sat(h,floor=.25,top=.72):
    """The brand colour, never so dark or so pale that shapes are lost in it."""
    l=lumc(h); return mixc(h,"#FFFFFF",min(.6,(floor-l)*1.2)) if l<floor else mixc(h,"#000000",min(.5,(l-top)*1.2)) if l>top else h
def bsdf(m): return next((n for n in m.node_tree.nodes if n.type=="BSDF_PRINCIPLED"),None) if m and m.use_nodes else None
def plain(n,col,rough=.9,glow=0):
    m=bpy.data.materials.new(n); m.use_nodes=True; p=bsdf(m).inputs; p["Base Color"].default_value=rgb(col); p["Roughness"].default_value=rough; m["art"]=1
    if glow: p["Emission Color"].default_value=rgb(col); p["Emission Strength"].default_value=glow
    return m
def slab(at,r,m,e=.06,rot=None): s=Ch("artset"); return s.blob(at,r,m,(e,e) if not isinstance(e,tuple) else e,rot=rot,seg=(64,32))
class Over:
    def __init__(s,W,a): s.W=W; s.a=a
    def __getattr__(s,n): return getattr(s.W,n)
    def start(s,shot):
        if s.W.__name__=="worlds.fold" and s.a["set"]=="mini": s.a=dict(s.a,set="room",camera="orbit") # the paper world is a small stage already
        s.W.start(shot); s.shot=shot; s.ink=None; s.pen=.012; s.cut=not shot.get("wall"); pal=shot["pal"]; s.main=sat(pal[0]); s.second=pal[1] if len(pal)>1 and lumc(pal[1])<.93 else mixc(s.main,"#FFFFFF",.55); s.dark=mixc(s.main,"#05060C",.80)
    # ---------- the place ----------
    def place(s,shot):
        a=s.a["set"]
        if a in("room",) or shot["place"]=="street" and a!="poster": return s.W.place(shot)
        if a=="mini": return s.W.place(shot)
        st=Ch("set"); s.goods_=None
        return st
    def back(s,col): 
        o=slab((0,3.4,3),(14,.02,9),plain("own-back",col,.95),.02); return o
    def light(s,shot,w,h):
        c=s.W.light(shot,w,h); sc=bpy.context.scene; L=[o for o in bpy.data.objects if o.type=="LIGHT"]; bg=next(x for x in sc.world.node_tree.nodes if x.type=="BACKGROUND").inputs; walls=[o for o in bpy.data.objects if o.type=="MESH" and o.data.materials and o.data.materials[0] and o.data.materials[0].name.startswith(("own-","shape"))]
        lt,se=s.a["light"],s.a["set"]
        def dim(k,col=None):
            for o in L: o.data.energy*=k; o.data.color=col or o.data.color
        def shade(col,shape=None):
            for o in walls:
                p=bsdf(o.data.materials[0])
                if p: p.inputs["Base Color"].default_value=rgb(shape or col if o.data.materials[0].name.startswith("shape") else col)
        if se in("poster","mini") and not s.cut:
            for o in walls: o.hide_render=True
            walls=[]
        if se=="poster" and not s.cut:
            own=s.a["surface"] in("own","satin"); b=mixc(s.main,"#05060C",.80) if lt=="stage" else mixc(s.main,"#FFFFFF",.84) if lt=="hard" and own else mixc(s.main,"#FFFFFF",.10); s.back(b); slab((0,0,-.02),(14,9,.02),plain("own-floor",b,.95),.02); slab((0,3.1,1.95),(1.72,1.72,.07),plain("own-disc",mixc(s.main,"#05060C",.35) if lt=="stage" else mixc(s.main,"#FFFFFF",.45) if lt=="hard" and own else mixc(s.second,"#FFFFFF",.15) if lumc(s.second)-lumc(b)>.15 or lumc(b)-lumc(s.second)>.2 else mixc(b,"#FFFFFF",.75),.9),(.06,1),(90,0,0))
        if se=="mini" and not s.cut:
            bpy.context.view_layer.update()
            for o in [o for o in bpy.data.objects if o.type=="MESH"]: # lamps that hang from a ceiling have nothing to hang from here
                z=[(o.matrix_world@V(q)).z for q in o.bound_box]
                if max(z)>4.4 or (max(z)>3.75 and o.data.materials and o.data.materials[0] and "lamp" in o.data.materials[0].name): o.hide_render=True; continue
                x=[(o.matrix_world@V(q)).x for q in o.bound_box]; y=[(o.matrix_world@V(q)).y for q in o.bound_box]
                if min(z)>1.2 and 1.1<min(y) and max(y)<2.2 and -2.2<min(x) and max(x)<-.6 and max(z)<3.2: o.hide_render=True # seen from above, a plant on a shelf would grow out of a head
            g=mixc(s.main,"#FFFFFF",.80); wl=shot["wall"]; slab((0,0,-1.2),(130,130,.02),plain("own-ground",g,.95,.62),.02); far=1.5 if shot["place"]=="street" else 0; slab((0,.75+far,-.14),(2.62+far*.2,2.55+far,.14),plain("own-base",mixc(s.main,"#FFFFFF",.42),.8),.10); slab((0,.75+far,.012),(2.5+far*.2,2.43+far,.012),plain("own-rug",mixc(wl,"#FFFFFF",.55),.95),.05); slab((0,3.16,1.80),(2.62,.10,1.94),plain("own-wall2",wl,.95),.05) if shot["place"]!="street" else None
        if lt=="stage":
            dim(.16); bg[0].default_value=rgb(s.dark); bg[1].default_value=.25; shade(mixc(s.main,"#05060C",.62),mixc(s.main,"#05060C",.40))
            area((-1.9,-5.0,4.6),.9,430,(1,.95,.86),(0,0,1.75)); area((2.6,-4.6,2.2),2.6,34,(.86,.90,1),(0,0,1.8),shadow=False); area((2.6,2.2,3.4),.9,190,rgb(mixc(s.main,"#FFFFFF",.35))[:3],(0,0,2.0)); area((-2.6,2.2,3.0),.9,150,rgb(mixc(s.main,"#FFFFFF",.35))[:3],(0,0,1.9),shadow=False)
            if not s.cut: area((0,1.2,4.9),1.0,70,rgb(mixc(s.main,"#FFFFFF",.25))[:3],(0,3.05,2.3),shadow=False)
        if lt=="duo":
            two="#FF9A4F"; dim(.13); bg[0].default_value=rgb(mixc(s.main,"#0A0B14",.6)); bg[1].default_value=.45; shade(mixc(mixc(s.main,"#9A93A8",.55),"#0A0B14",.42),mixc(mixc(s.main,"#9A93A8",.45),"#0A0B14",.25))
            area((-3.4,-2.8,3.0),2.2,170,rgb(mixc(s.main,"#FFFFFF",.45))[:3],(0,0,1.9)); area((3.3,-1.5,2.9),1.8,300,rgb(two)[:3],(0,0,1.9)); area((-.8,-5.4,3.0),1.6,190,(1,.95,.90),(0,0,1.9),shadow=False)
            if not s.cut: area((-2.2,1.6,3.6),1.2,60,rgb(mixc(s.main,"#FFFFFF",.2))[:3],(-1.2,3.05,2.4),shadow=False); area((2.0,1.4,3.4),1.2,190,rgb(two)[:3],(1.2,3.05,2.4),shadow=False)
        if lt=="sunset":
            dim(.34); bg[0].default_value=rgb("#6C7FC8"); bg[1].default_value=.40
            area((-4.6,-2.2,3.0),.8,430,(1,.62,.28),(0,.6,1.75)); area((3.6,-3.2,2.6),3.0,46,(.55,.66,1),(0,0,1.8),shadow=False); area((2.2,2.0,3.4),1.0,120,(1,.70,.40),(0,0,2.0),shadow=False)
        if lt=="hard":
            dim(.42); area((-3.2,-5.2,6.4),.35,560,(1,.97,.92),(0,0,1.6)); bg[1].default_value=.75
        if s.a["surface"]=="ink": bg[1].default_value=.42
        return c
    # ---------- how it is drawn ----------
    def act(s,o,t,st,shot): s.W.act(o,t,st,shot); s.paint()
    def paint(s):
        k=s.a["surface"]
        if k=="own": return
        for m in list(bpy.data.materials):
            if not m.use_nodes or m.get("art_done")==m.name: continue
            if m.get("art_done") and any(n.label=="art" for n in m.node_tree.nodes) and bsdf(m) and bsdf(m).inputs["Base Color"].is_linked and bsdf(m).inputs["Base Color"].links[0].from_node.label=="art": continue
            p=bsdf(m)
            if not p: continue
            m["art_done"]=m.name; {"tone":s.tone,"ink":s.inked,"satin":s.satin}[k](m,p)
        if k=="ink": s.lines()
    def tone(s,m,p):
        """Everything in shades of the brand colour, from deep to nearly white."""
        N,L=m.node_tree.nodes,m.node_tree.links; b=p.inputs["Base Color"]; ramp=N.new("ShaderNodeValToRGB"); ramp.label="art"; E=ramp.color_ramp.elements; stops=[(0,mixc(s.main,"#05060C",.62)),(.10,mixc(s.main,"#05060C",.25)),(.30,mixc(s.main,"#FFFFFF",.18)),(.62,mixc(s.main,"#FFFFFF",.62)),(1,"#FFFFFF")]
        E[0].position=stops[0][0]; E[0].color=rgb(stops[0][1]); E[1].position=1; E[1].color=rgb(stops[-1][1])
        for at,c in stops[1:-1]: e=E.new(at); e.color=rgb(c)
        g=N.new("ShaderNodeRGBToBW")
        if b.is_linked: L.new(b.links[0].from_socket,g.inputs[0])
        else: g.inputs[0].default_value=b.default_value
        if m.name.lower().startswith(("skin","face")): u=N.new("ShaderNodeMath"); u.operation="MULTIPLY_ADD"; u.inputs[1].default_value=.55; u.inputs[2].default_value=.42; L.new(g.outputs[0],u.inputs[0]); L.new(u.outputs[0],ramp.inputs[0]) # faces stay light, so an expression is read at once
        else: L.new(g.outputs[0],ramp.inputs[0])
        L.new(ramp.outputs[0],b); p.inputs["Roughness"].default_value=max(.5,p.inputs["Roughness"].default_value)
        if "Subsurface Weight" in p.inputs: p.inputs["Subsurface Weight"].default_value=0
        if p.inputs["Emission Strength"].default_value: L.new(ramp.outputs[0],p.inputs["Emission Color"])
    def satin(s,m,p):
        p.inputs["Roughness"].default_value=min(.34,p.inputs["Roughness"].default_value); p.inputs["Coat Weight"].default_value=.7; p.inputs["Coat Roughness"].default_value=.10; p.inputs["Sheen Weight"].default_value=0
        for l in list(p.inputs["Normal"].links): m.node_tree.links.remove(l)
    def inked(s,m,p):
        """Flat colour in three clear steps of light, like a printed comic."""
        N,L=m.node_tree.nodes,m.node_tree.links; out=next(n for n in N if n.type=="OUTPUT_MATERIAL"); b=p.inputs["Base Color"]; d=N.new("ShaderNodeBsdfDiffuse"); d.inputs[0].default_value=(.8,.8,.8,1); r=N.new("ShaderNodeShaderToRGB"); L.new(d.outputs[0],r.inputs[0]); q=N.new("ShaderNodeValToRGB"); q.color_ramp.interpolation="CONSTANT"; E=q.color_ramp.elements
        E[0].position=0; E[0].color=rgb(mixc(s.main,"#3A3550",.55)); E[1].position=.30; E[1].color=rgb("#D9D6E6"); e=E.new(.56); e.color=(1,1,1,1); 
        # the shade ends in printed dots that stay still on the screen
        w=N.new("ShaderNodeTexCoord"); y=N.new("ShaderNodeSeparateXYZ"); L.new(w.outputs["Window"],y.inputs[0])
        def M(op,a,b=None,c=None):
            n=N.new("ShaderNodeMath"); n.operation=op
            for i,v in enumerate((a,b,c)):
                if v is None: continue
                if isinstance(v,(int,float)): n.inputs[i].default_value=v
                else: L.new(v,n.inputs[i])
            return n.outputs[0]
        W_,H_=bpy.context.scene.render.resolution_x,bpy.context.scene.render.resolution_y; fx=M("MULTIPLY",y.outputs[0],W_/H_*230); fy=M("MULTIPLY",y.outputs[1],230); dots=M("MULTIPLY",M("SINE",fx),M("SINE",fy)); bw=N.new("ShaderNodeRGBToBW"); L.new(r.outputs[0],bw.inputs[0]); L.new(M("MULTIPLY_ADD",dots,.075,bw.outputs[0]) if m.name.startswith(("own-","shape")) else bw.outputs[0],q.inputs[0])
        x=N.new("ShaderNodeMix"); x.data_type="RGBA"; x.blend_type="MULTIPLY"; x.inputs[0].default_value=1; A=[i for i in x.inputs if i.type=="RGBA"]; L.new(q.outputs[0],A[1])
        if b.is_linked: L.new(b.links[0].from_socket,A[0])
        else: A[0].default_value=b.default_value
        em=N.new("ShaderNodeEmission"); L.new([o for o in x.outputs if o.type=="RGBA"][0],em.inputs[0]); em.inputs[1].default_value=1.0; L.new(em.outputs[0],out.inputs[0])
    def lines(s):
        if not s.ink:
            m=bpy.data.materials.new("own-ink"); m["art_done"]=m.name; m.use_nodes=True; N,L=m.node_tree.nodes,m.node_tree.links; out=next(n for n in N if n.type=="OUTPUT_MATERIAL"); em=N.new("ShaderNodeEmission"); em.inputs[0].default_value=rgb(s.dark); L.new(em.outputs[0],out.inputs[0]); m.use_backface_culling=True; m.use_backface_culling_shadow=True; s.ink=m
        for o in bpy.data.objects:
            if o.get("inked"): o.modifiers["ink"].thickness=-s.pen; continue
            if o.type!="MESH" or o.get("inked") or not o.data.materials or not o.data.materials[0]: continue
            if o.data.materials[0].name.startswith(("own-","shape")): continue
            if max(o.dimensions)>4.2: continue # a wall or floor: its outline would close the room
            o["inked"]=1
            o.data.materials.append(s.ink); d=o.modifiers.new("ink","SOLIDIFY"); d.thickness=-s.pen; d.offset=-1; d.use_flip_normals=True; d.material_offset=len(o.data.materials)-1; d.use_rim=False
    # ---------- the camera ----------
    def view(s,cam,shot,people_,c,t):
        """Starts from the framing of the world, so big heads and slim people both fit, and then looks from somewhere else."""
        k=s.a["camera"]; cam.data.type="PERSP"; s.W.view(cam,shot,people_,c,t); l=cam.location.copy(); d=cam.rotation_euler.to_matrix()@V((0,0,-1)); q=l+d*(-l.y/d.y); h=36*abs(l.y)/cam.data.lens; s.pen=min(.0125,h*.0034)
        if s.a["surface"]=="ink": s.lines()
        if k=="talk": return
        dt=min(t-c["t"],4); all_=c["who"]<0 or len(people_)<=c["who"]; near=c["near"] and not all_; side=-1 if math.sin(shot["seed"]*2.4+c["t"])<0 else 1
        if k=="above":
            cam.data.type="ORTHO"; a=math.radians(24*side+2.2*dt*side); e=math.radians(27); h*=1.18 if near else 1.35 if not all_ else 1.62; D=30; q=V((q.x,q.y+(.7 if all_ else 0),q.z+(h*.10 if all_ else 0))); aim(cam,q+V((math.sin(a)*math.cos(e)*D,-math.cos(a)*math.cos(e)*D,math.sin(e)*D)),q,50); cam.data.ortho_scale=h; cam.data.clip_end=400; return
        if k=="hero": h*=1.10; D=1.25*h; q=q+V((0,0,h*.03)); aim(cam,(q.x+.10*h*side,-D,max(.35,q.z-.22*h)),q,36*D/h); return
        if k=="orbit": h*=1.02; D=6.5 if h<4.5 else 8.5; a=math.radians((-13+6.5*dt)*side); aim(cam,q+V((math.sin(a)*D,-math.cos(a)*D,.18)),q,36*D/h); return
