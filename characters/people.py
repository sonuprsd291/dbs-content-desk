"""One character from a plain list of choices. What stays is made once, what moves is made again for every picture."""
from kit import *
import kit
def hairm(c): f=FIN[STYLE["finish"]]; return mat("hair",c,{"toy":.15,"clay":.8,"felt":.95,"wood":.45}.get(STYLE["finish"],.45),coat=.2+f["coat"]*.5,bump=f["bump"]*.6,scale=f["scale"])
def skinm(c): f=FIN[STYLE["finish"]]; return mat("skin"+c,c,{"toy":.25,"clay":.8,"felt":.92,"wood":.5}.get(STYLE["finish"],.48),sss=.12 if STYLE["finish"]!="wood" else 0,vcol=True,bump={"clay":.6,"felt":.4,"wood":.3}.get(STYLE["finish"],0),scale=f["scale"],coat=f["coat"]*.7,sheen=f["sheen"]*.5)
MOOD={ # brow inner, outer, arch | mouth curve, width | eye size | lid
 "calm":(.25,.215,.025,.028,.10,1.0,0),"happy":(.275,.232,.03,.06,.16,1.0,0),"proud":(.262,.25,.03,.045,.13,1.0,.22),"worried":(.30,.20,.012,-.012,.085,1.0,0),"sad":(.275,.165,.008,-.045,.095,.94,.12),"angry":(.165,.262,.0,-.03,.095,1.0,.1),"shocked":(.375,.275,.03,-.004,.06,1.16,0),"tired":(.225,.185,.01,-.012,.08,.96,.42)}
# left wrist, right wrist, head tilt, how much the body sinks or stretches
POSE={"calm":((-.62,-.34,1.04),(.62,-.34,1.04),(0,2,0),0),"happy":((-.86,-.34,1.62),(.86,-.34,1.70),(-3,-6,0),.012),"proud":((-.55,-.20,1.03),(.55,-.20,1.03),(-7,4,0),.015),"worried":((-.34,-.56,1.12),(.33,-.66,1.50),(7,-6,-5),-.01),"sad":((-.60,-.12,.86),(.60,-.12,.86),(15,-5,0),-.035),"angry":((-.62,-.52,1.28),(.68,-.52,1.46),(4,5,0),.01),"shocked":((-.60,-.52,1.66),(.60,-.52,1.66),(-3,0,0),-.012),"tired":((-.60,-.14,.88),(.60,-.18,.90),(12,9,0),-.03)}
def rim(c,X,top,low,M,on):
    """A light lip around the mouth of a dark mascot."""
    if on: c.tube([front(x,top(x),push=.012) for x in X]+[front(x,low(x),push=.012) for x in X[::-1]]+[front(X[0],top(X[0]),push=.012)],[.013]*(2*len(X)+1),M,True)
def face(c,P,look,opened=0,blink=0,at=(0,0),mz=None):
    """Eyes, brows, nose and mouth for this very moment."""
    bi,bo,ba,cu,w,es,lid=P; S=look.get("eyes") or STYLE["eyes"]; lip=look.get("lip"); skin,sm=c.skin; dark=look.get("eye","#17120F"); bw=.05 if not look.get("woman") else .034; lash=bool(look.get("woman")); k=kit.HR[0]/.66; kz=kit.HR[2]/.64
    E=mat("eye",dark,.06,coat=1); H=mat("glint","#FFFFFF",.2); W=mat("tooth","#FFFDF8",.3); D=mat("mouth","#5A1420",.5); T=mat("tongue","#EF6B6B",.4); BR=mat("brow",look.get("brow","#17120F"),.7); LI=mat("lipline",lip or "#6B2A22",.6); ex,ez=.235*k,.045*kz; op=(1-blink)*(1-lid)
    for q in(-1,1):
        x,z=q*ex+at[0],ez+at[1]
        if op<.42: c.tube([front(x-.085,z+.005,push=.004),front(x,z-.028,push=.006),front(x+.085,z+.005,push=.004)],.017,E,True)
        elif S=="white":
            p=front(q*ex,ez,push=-.02); c.blob(p,(.125*es,.06,.135*es*op),H,head=True,rot=(0,0,q*14)); d=V((at[0]*1.1-q*.012,-.052,at[1]*1.1)); c.blob(p+d,(.056*es,.02,.064*es*min(1,op*1.15)),E,head=True,rot=(0,0,q*10)); c.blob(p+d+V((.018,-.018,.022)),(.016,.008,.018),H,head=True,seg=(16,10))
        elif S=="dots": p=front(x,z,push=-.006); c.blob(p,(.052*es,.034,.058*es*op),E,head=True); c.blob(p+V((.014,-.03,.018*op)),(.012,.008,.013),H,head=True,seg=(16,10))
        elif S=="button":
            p=front(x,z,push=.002); c.blob(p,(.088*es,.028,.088*es*op),E,(.5,1),head=True,rot=(0,0,q*16)); 
            for a,b in((-.026,.026),(.026,.026),(-.026,-.026),(.026,-.026)): c.blob(p+V((a,-.028,b*op)),(.011,.006,.011),H,head=True,seg=(12,8))
        else:
            p=front(x,z,push=-.012); c.blob(p,(.083*es,.05,.118*es*op),E,head=True,rot=(0,0,q*16)); c.blob(p+V((.026,-.046,.045*es*op)),(.027*es,.014,.034*es*op),H,head=True,seg=(20,12)); c.blob(p+V((-.03,-.044,-.05*es*op)),(.013,.01,.015*op),H,head=True,seg=(16,10))
        if lash and op>=.42: r=1.25 if S=="white" else .6 if S=="dots" else 1; c.tube([front(q*(ex+.02*r)+at[0]*.6,z+(.10*op+.028)*r,push=.02),front(q*(ex+.08*r)+at[0]*.6,z+(.075*op+.025)*r,push=.026),front(q*(ex+.13*r)+at[0]*.6,z+(.057*op+.025)*r,push=.036)],[.016,.018,.007],E,True)
        up=.035 if S=="white" else -.03 if S=="dots" else 0; d=-.02*blink+up; x1,x2=q*(ex-.105),q*(ex+.115); c.tube([front(x1,bi*kz+d,push=.012),front((x1+x2)/2,(bi+bo)/2*kz+ba+d,push=.016),front(x2,bo*kz+d,push=.012)],[bw*.95,bw*1.05,bw*.55],BR,True)
    N=STYLE["nose"]
    if N=="long" and not c.thing: c.tube([front(0,.05,push=-.02),front(0,-.05,push=.06),front(0,-.10,push=.05)],[.035,.06,.05],c.plain,True)
    elif N!="none" and not c.thing: r=1 if N=="ball" else .62; c.blob(front(0,-.075,push=.012),(.07*r,.062*r,.056*r),skin,head=True,col=sm)
    z=(-.225 if mz is None else mz)*kz; z=min(z,-.2)
    if opened<.12: n=9; c.tube([front(-w+2*w*i/(n-1),z-.03+cu*((2*i/(n-1)-1)**2),push=.003) for i in range(n)],[.012]+[.0155]*(n-2)+[.012],LI,True); return
    if cu<0:
        n=25; oh=w<.075; w=(.062+.022*opened) if oh else w*(1.0-.12*opened); hi=(.05+.16*opened) if oh else .035+.15*opened; X=[-w*math.cos(math.pi*i/(n-1)) for i in range(n)]; r=lambda x:max(0,1-abs(x/w)**2)**.5
        top=(lambda x:z+.01+hi*.5*r(x)-hi*.32) if oh else (lambda x:z-.062+hi*r(x)); low=(lambda x:z+.01-hi*.5*r(x)-hi*.32) if oh else (lambda x:z-.062+hi*.24*r(x))
        patch(c,([(x,top(x)) for x in X],[(x,low(x)) for x in X]),D,.006); rim(c,X,top,low,LI,lip)
        if opened>.3: Y=[x*.62 for x in X]; patch(c,([(x,low(x)+hi*.30*max(0,1-abs(x/(w*.62))**2)**.5) for x in Y],[(x,low(x)+.004) for x in Y]),T,.0095)
        return
    dp=.035+.15*opened; w=w*(1.05-.25*opened)+.02; n=25; X=[-w+2*w*i/(n-1) for i in range(n)]; u=lambda x:z+.012*opened+cu*(x/w)**2; l=lambda x:u(x)-dp*max(0,1-abs(x/w)**2.4)**.6
    patch(c,([(x,u(x)+.012*max(0,1-abs(x/w)**2)**.5) for x in X],[(x,l(x)) for x in X]),D,.006); rim(c,X,u,l,LI,lip)
    if cu>0 or opened>.45: patch(c,([(x,u(x)+.008*max(0,1-abs(x/w)**2)**.5) for x in X],[(x,max(l(x),u(x)-.034*max(0,1-abs(x/w)**4)**.5)) for x in X]),W,.0095)
    if opened>.35: Y=[x*.6 for x in X]; patch(c,([(x,l(x)+.05*opened*max(0,1-abs(x/(w*.6))**2)**.5) for x in Y],[(x,l(x)+.004) for x in Y]),T,.0095)
def arm(c,sh,w,q,M,r,bend=(.8,.2,-.6)):
    """Shoulder to wrist, the elbow finds its own place; returns where the hand is."""
    a,b=V(sh),V(w); L=.45; d=b-a; Dd=min(d.length,2*L*.995); b=a+d.normalized()*Dd; n=V((q*bend[0],bend[1],bend[2])); u=d.normalized(); n=(n-u*n.dot(u)).normalized(); e=(a+b)/2+n*math.sqrt(max(0,L*L-(Dd/2)**2)); sleeve,skin,sm,cuff,short=M; f=(b-e).normalized()
    if short: m_=e+(a-e)*.12; c.tube([a,m_],[r*1.15,r*1.08],sleeve); c.tube([m_,e,b],[r*.68,r*.7,r*.66],skin)
    else: c.tube([a,e,b],[r*1.12,r,r*.94],sleeve); c.tube([b-f*.02,b+f*.05],r*1.08,cuff)
    h=b+f*.2; c.tube([b+f*.02,b+f*.12],r*.62,skin); c.blob(h,(.135,.12,.15),skin,col=sm); c.tube([h-V((q*.05,.05,0)),h+V((-q*.12,-.1,.07))],[.055,.048],skin); return h
def spark(c,m,at,s=1):
    """Three short lines, as hair."""
    for a,l,r in((-26,.34,.098),(12,.42,.108),(52,.33,.094)): t=math.radians(a); d=V((math.sin(t),-.10,math.cos(t))); p=V(at)+V((math.sin(t)*.19,0,-.03)); c.tube([p,p+d*l*.55*s,p+d*l*s+V((math.sin(t)*.03,-.03,-.02))],[r*.9*s,r*1.02*s,r*.9*s],m,True)
def ball(c,at,r,m): c.blob(at,(r,r,r),m,head=True,seg=(28,18))
def hair(c,look):
    k=look.get("hair","crop"); X,Y,Z=kit.HR; kx=X/.66; m=hairm(look.get("hairColor","#1B1512")); acc=cloth("hat",look.get("hatColor",look.get("top2","#003DFB")))
    crop=lambda a:.30+.06*math.cos(math.radians(a*2)) if abs(a)<62 else (.02 if abs(a)<98 else -.22) if abs(a)>78 else .30-.28*(abs(a)-62)/16
    soft=lambda a:.47-.30*(min(1,abs(a)/70))**1.5 if abs(a)<70 else .17-.55*((abs(a)-70)/28) if abs(a)<98 else -.42
    fit=lambda f:lambda a:f(a)*Z/.64
    if k=="bald": shell(c,m,fit(lambda a:.60 if abs(a)<72 else .60-.58*(abs(a)-72)/14 if abs(a)<86 else .02 if abs(a)<100 else -.2),.03,puff=lambda a,j:-.05 if j<.45 else 0) if False else [c.tube([(q*(X+.0),-.02,.10*Z/.64),(q*(X*.86),.34,.08),(q*.18,Y*.98,.02)],[.06,.10,.10],m,True) for q in(-1,1)]
    elif k=="crop": shell(c,m,fit(crop),.05)
    elif k=="spark": shell(c,m,fit(crop),.05); spark(c,m,(.04,-.12,Z+.02),1.1)
    elif k=="side": shell(c,m,fit(lambda a:.36+.0014*a if abs(a)<60 else (.36+.0014*a)*(1-(abs(a)-60)/26)+.03*((abs(a)-60)/26) if abs(a)<86 else .03 if abs(a)<100 else -.2),.05,puff=lambda a,j:.06*math.exp(-((a+30)/50)**2)*(1-j)*min(1,j*3))
    elif k=="slick": shell(c,m,fit(lambda a:.40-.17*math.exp(-(a/16)**2) if abs(a)<64 else .40-.36*(abs(a)-64)/20 if abs(a)<84 else -.02 if abs(a)<100 else -.28),.055,puff=lambda a,j:.10*max(0,math.cos(math.radians(a)))*(1-j)*j*3)
    elif k=="curly":
        shell(c,m,fit(crop),.05); rnd=[(i*2.399,1-(i+.5)/26) for i in range(26)]
        for i,(a,z) in enumerate(rnd):
            z=.18+.82*z; r=math.sqrt(1-z*z); p=(math.sin(a)*r*(X+.06),-math.cos(a)*r*(Y+.05),z*(Z+.05)); 
            if p[1]<-.2 and p[2]<.36: continue
            ball(c,p,.155+.03*((i*7)%3),m)
    elif k in("plait","long","bun"):
        shell(c,m,fit(soft),.07,rows=30)
        if k=="bun": ball(c,(0,.12,Z+.17),.24,m); c.tube([(math.cos(i*.7)*.17,.12+math.sin(i*.7)*.17,Z+.04) for i in range(10)],.035,acc,True)
        if k=="long":
            for q in(-1,1): c.tube([(q*(X-.02),.02,.10),(q*(X+.06),.0,-.30),(q*(X+.02),-.04,-.66),(q*(X-.10),-.08,-.86)],[.12,.17,.16,.07],m,True)
            c.blob((0,.36,-.42),(X*.9,.22,.5),m,head=True)
        if k=="plait":
            P=[(-.46*kx,.10,-.36),(-.60*kx,-.10,-.56),(-.55*kx,-.30,-.76),(-.50*kx,-.36,-.95),(-.49*kx,-.36,-1.12)]
            for i in range(4):
                for j in(0,.5): c.blob(V(P[i]).lerp(V(P[i+1]),j),(.135-.012*i,.11,.12),m,head=True,rot=(0,25 if (2*i+int(j*2))%2 else -25,0))
            c.tube([(-.49*kx,-.36,-1.15),(-.49*kx,-.36,-1.19)],.07,acc,True); c.tube([(-.49*kx,-.36,-1.2),(-.50*kx,-.38,-1.36)],[.07,.02],m,True)
    elif k=="cap":
        shell(c,m,fit(lambda a:.18 if abs(a)<70 else .0 if abs(a)<100 else -.2),.04); shell(c,acc,fit(lambda a:.27),.10); c.blob((0,-Y-.12,.30*Z/.64),(.44*kx,.34,.045),acc,(.6,.9),True,rot=(-10,0,0)); ball(c,(0,0,Z+.12),.05,acc)
    elif k=="turban":
        shell(c,acc,fit(lambda a:.24+.06*math.cos(math.radians(a))),.17,puff=lambda a,j:.07*math.sin(j*math.pi))
        for i in range(5):
            u=.30+.105*i; r=math.sqrt(max(.05,1-(u/1.02)**2)); c.tube([(math.sin(g)*(X+.17)*r,-math.cos(g)*(Y+.17)*r+.02,(u+.10*math.sin(g)*(1 if i%2 else -1)+.05*math.cos(g))*Z/.64+.05) for g in[j*math.pi/12 for j in range(25)]],.062,acc,True)
    elif k=="wrap":
        shell(c,acc,fit(lambda a:.40-.75*(min(1,abs(a)/88))**2.2 if abs(a)<88 else -.60),.09,rows=30); c.tube([(-.42,-.30,-.52),(0,-.44,-.68),(.42,-.30,-.52),(.5,.2,-.5),(0,.42,-.5),(-.5,.2,-.5),(-.42,-.30,-.52)],.13,acc,True)
def extras(c,look):
    X,Y,Z=kit.HR; kx=X/.66; ky=Y/.60; h=hairm(look.get("beardColor",look.get("hairColor","#1B1512"))); L=look.get("extra",[]); b=look.get("beard","none"); g=metal("#F3BE4B")
    if b in("moustache","both"):
        for q in(-1,1): c.tube([front(q*.015,-.165,push=.045),front(q*.10,-.175,push=.05),front(q*.19,-.215,push=.03),front(q*.245,-.175,push=.015)],[.045,.062,.042,.014],h,True)
    if b in("beard","both"):
        n=15
        for i in range(n): a=-1+2*i/(n-1); x=a*X*.90; z=-.16-.36*(1-a*a)**.55*Z/.64; ball(c,front(x*.96,max(z,-Z*.86),push=-.02),.115+.035*(1-a*a),h)
        for i in range(7): a=-1+2*i/6; ball(c,front(a*.30*kx,-.43*Z/.64,push=-.01),.12,h)
    if look.get("glasses","none")!="none":
        fr=mat("frame",look.get("frame","#14151C"),.25,coat=1); e=1 if look["glasses"]=="round" else .4; R0=.165
        for q in(-1,1): R=[front(q*.235*kx+R0*sg(math.cos(2*math.pi*j/20),e),.045+R0*.95*sg(math.sin(2*math.pi*j/20),e),push=.085) for j in range(21)]; c.tube(R,.019,fr,True,res=10); c.tube([front(q*(.235*kx+R0),.07,push=.08),(q*X*.98,-.16,.06),(q*X*1.05,.04,.03)],.016,fr,True)
        c.tube([front(-.07*kx,.06,push=.088),front(0,.085,push=.092),front(.07*kx,.06,push=.088)],.018,fr,True)
    if "bindi" in L: c.blob(front(0,.25*Z/.64,push=.004),(.03,.014,.03),mat("bindi","#C4122F",.4),head=True)
    if "earrings" in L:
        for q in(-1,1): c.blob((q*.72*kx,-.02,-.20),(.045,.045,.045),g,head=True); c.tube([(q*.72*kx,-.02,-.25),(q*.72*kx,-.02,-.31)],[.05,.075],g,True)
    if "pencil" in L: c.tube([(-.60*kx,-.37,.15),(-.715*kx,.05,.21)],.026,mat("pencil","#FF6B3D",.4),True); c.tube([(-.592*kx,-.40,.146),(-.575*kx,-.45,.14)],[.02,.006],mat("wood","#F0CFA0",.6),True)
    if "headphones" in L:
        m=hard("phones",look.get("top2","#FFFFFF")); c.tube([(-(X+.06),.02,.05),(-(X*.8),.02,Z*.85),(0,.02,Z+.15),(X*.8,.02,Z*.85),(X+.06,.02,.05)],.05,m,True)
        for q in(-1,1): c.blob((q*(X+.09),0,-.02),(.10,.17,.19),m,(.6,1),True)
def torso(c,m,w=.46,d=.36,tp=.1,e=(.72,.95),z=1.22,h=.56): c.blob((0,0,z),(w,d,h),m,e,bend=lambda p:V((p.x*(1-tp*(p.z/h)),p.y,p.z)))
def clothes(c,look):
    """Top and legs. Returns what the sleeves are made of."""
    k=look.get("wear","tee"); A=cloth("top",look.get("top","#003DFB")); B_=cloth("top2",look.get("top2","#F7F8FC")); g=metal("#F3BE4B"); skin,sm=c.skin; dk=cloth("low",look.get("low","#33415F")); L=look.get("extra",[]); short=False; cuff=A; r=.15
    neck=[(-.24,-.2,1.70),(0,-.31,1.62),(.24,-.2,1.70)]
    if k=="tee": torso(c,A); c.tube(neck,.045,B_); short=True
    elif k=="shirt":
        torso(c,A,.48,.36,.06); cuff=B_
        for q in(-1,1): c.tube([(q*.24,-.18,1.71),(q*.10,-.32,1.64),(q*.13,-.36,1.55)],[.05,.06,.03],B_)
        for z in(1.45,1.28,1.11,.94): c.blob((0,-.365,z),(.02,.012,.02),B_)
    elif k=="hoodie":
        torso(c,A,.47); c.tube([(-.3,-.1,1.70),(0,-.27,1.63),(.3,-.1,1.70),(.33,.16,1.76),(0,.34,1.80),(-.33,.16,1.76),(-.3,-.1,1.70)],[.10,.10,.10,.13,.16,.13,.10],A)
        for q in(-1,1): c.tube([(q*.1,-.31,1.6),(q*.115,-.40,1.45),(q*.11,-.395,1.27)],.019,B_); c.blob((q*.11,-.395,1.25),(.026,.026,.045),B_)
    elif k=="apron":
        torso(c,A,.50,.37,.06); c.tube(neck,.055,A); r=.155; c.blob((0,-.055,1.09),(.40,.355,.46),B_,(.5,.75))
        for q in(-1,1): c.tube([(q*.27,-.30,1.45),(q*.25,-.17,1.72)],.028,B_)
        c.tube([(-.19,-.405,1.10),(-.17,-.42,.94),(.17,-.42,.94),(.19,-.405,1.10)],.014,A)
    elif k in("jacket","coat"):
        w=cloth("under","#F6F4FF") if k=="jacket" else B_; torso(c,A,.45,.34,-.04); c.blob((0,-.10,1.42),(.17,.265,.28),w,(.6,.7),bend=lambda p:V((p.x*(.55+.45*(p.z/.28)),p.y,p.z))); cuff=w; r=.14
        if k=="jacket": c.tube([(0,-.355,1.56),(0,-.385,1.40),(0,-.375,1.24)],[.04,.055,.035],B_)
        for q in(-1,1): c.tube([(q*.20,-.17,1.72),(q*.20,-.35,1.50),(q*.05,-.375,1.18)],[.06,.075,.03],A)
        c.blob((0,-.352,1.05),(.032,.02,.032),g)
    else: # kurta, and the same with a drape over one shoulder
        r=.135; c.blob((0,0,1.12),(.45,.36,.66),A,(.62,.95),bend=lambda p:V((p.x*(1-.24*(p.z/.66)),p.y*(1-.12*(p.z/.66)),p.z)))
        for z in(1.42,1.31,1.20): c.blob((0,-.375,z),(.02,.014,.02),g)
        if k=="drape":
            c.tube([(.34,.02,1.66),(.24,-.26,1.56),(0,-.40,1.30),(-.26,-.40,.98),(-.36,-.30,.74)],[.10,.12,.14,.15,.15],B_); c.tube([(.34,.02,1.66),(.38,.24,1.40),(.36,.30,1.0)],[.10,.13,.14],B_)
    if "scarf" in L: c.tube([(-.36,-.05,1.60),(-.12,-.34,1.50),(.2,-.30,1.56),(.36,.02,1.68),(0,.34,1.74),(-.36,-.05,1.66)],.095,B_); c.tube([(.20,-.33,1.50),(.25,-.42,1.20),(.24,-.44,.92)],[.09,.10,.12],B_)
    if "lanyard" in L: c.tube([(-.2,-.24,1.68),(-.04,-.40,1.24),(.04,-.40,1.24),(.2,-.24,1.68)],.016,B_); c.blob((0,-.42,1.12),(.10,.015,.13),hard("badge","#FFFFFF"),(.3,.3))
    if "steth" in L: c.tube([(-.25,-.12,1.70),(-.20,-.36,1.42),(0,-.42,1.26),(.20,-.36,1.42),(.25,-.12,1.70)],.024,mat("steth","#23262F",.4,coat=.5)); c.tube([(0,-.42,1.26),(.03,-.44,1.12)],.02,mat("steth","#23262F",.4,coat=.5)); c.blob((.03,-.45,1.06),(.06,.025,.06),metal("#C9CEDA"),(1,1))
    if "camera" in L: # hangs on a strap, until it is in the hand
        have=set(bpy.data.objects); sb=mat("cambody","#23262F",.45,coat=.4); c.tube([(-.34,-.10,1.69),(-.30,-.36,1.46),(-.19,-.46,1.20)],.022,cloth("strap",look.get("strap","#D8503A"))); c.tube([(.34,-.10,1.69),(.30,-.36,1.46),(.19,-.46,1.20)],.022,cloth("strap",look.get("strap","#D8503A")))
        c.blob((0,-.52,1.12),(.21,.085,.135),sb,(.3,.3)); c.blob((0,-.52,1.265),(.075,.07,.035),sb,(.3,.3)); c.blob((0,-.62,1.11),(.098,.075,.098),metal("#C9CEDA"),(.35,1),rot=(90,0,0)); c.blob((0,-.695,1.11),(.072,.018,.072),mat("lens","#16305E",.12,coat=1),(1,1)); c.blob((.14,-.60,1.20),(.028,.012,.02),mat("flash","#FFF1CC",.3),(.4,.4)); c.hung=[o for o in bpy.data.objects if o not in have]
    for q in(-1,1):
        c.tube([(q*.19,0,.8),(q*.23,0,.5),(q*.23,-.01,.24)],[.2,.185,.18],dk); c.blob((q*.245,-.1,.145),(.185,.30,.13),hard("shoe",look.get("shoe","#4E2D18")),e=(.75,.9)); c.blob((q*.245,-.1,.05),(.2,.32,.055),mat("sole","#EADFCB",.6),e=(.45,.9))
    return (A,skin,sm,cuff,short),r
THING={"drop":((.66,.56,.62),(1,1)),"keycap":((.66,.46,.56),(.34,.32)),"pot":((.72,.62,.50),(.80,1)),"bottle":((.56,.42,.60),(.30,.30)),"bar":((.70,.46,.52),(.55,.55)),"box":((.62,.52,.56),(.18,.18)),"bulb":((.62,.60,.62),(1,1)),"leaf":((.60,.30,.66),(1,1)),"cup":((.56,.54,.56),(.42,1))}
def thing(c,look):
    """A thing of the trade that came alive: arms and legs straight on it."""
    b=look["body"]; r,e=THING[b]; col=look.get("skin","#35B8EE"); a=look.get("top2","#0B7FC2"); m=glass(col,.2,.05) if b in("drop","bottle") and STYLE["finish"] in("soft","toy") else cloth("body",col); d=hard("limb",a); X,Y,Z=r; c.plain=m; c.skin=(m,None); c.head.location=(0,0,1.28)
    bend=None
    if b=="drop": bend=lambda p:p if p.z<.12 else V((p.x*(1-.28*((p.z-.12)/.5)),p.y*(1-.28*((p.z-.12)/.5)),p.z+.42*((p.z-.12)/.5)**3))
    if b=="leaf": bend=lambda p:V((p.x*(1-.35*max(0,p.z/Z)**2),p.y,p.z*(1+.25*max(0,p.z/Z))))
    if b=="cup": bend=lambda p:V((p.x*(1+.12*p.z/Z),p.y*(1+.12*p.z/Z),p.z))
    c.blob((0,0,0),kit.HR,m,kit.HE,True,seg=(96,64),bend=bend); w=mat("white","#FFFFFF",.35,coat=.4); dd=cloth("deep",a)
    if b=="keycap": c.blob((0,.12,-.03),(.74,.46,.64),dd,(.3,.3),True); c.tube([(.30,0,.56),(.34,0,.78),(.46,-.02,.90)],.03,d,True); ball(c,(.49,-.02,.95),.075,d)
    if b=="pot":
        c.tube([(.56*math.cos(2*math.pi*i/20),.49*math.sin(2*math.pi*i/20),.45) for i in range(21)],.075,dd,True); c.blob((0,0,.47),(.52,.45,.06),mat("food","#F5A623",.3,coat=1),head=True)
        for x,t,s in((-.26,-32,.9),(-.06,-8,1.15),(.14,14,1.1),(.32,38,.85)): q=math.radians(t); D_=V((math.sin(q),0,math.cos(q))); p=V((x,-.05,.48)); G=mat("leafg","#4FA957",.5,coat=.3); c.tube([p,p+D_*.16*s],.02,G,True); c.blob(p+D_*.32*s,(.095*s,.03,.19*s),G,head=True,rot=(0,t,0))
    if b=="bottle": c.blob((0,0,.64),(.20,.18,.07),metal("#E7B24A"),(.3,1),True); c.blob((0,0,.86),(.27,.24,.18),dd,(.3,.3),True)
    if b=="bar":
        for x,y,z,s in((-.44,0,.50,.19),(-.18,-.12,.60,.25),(.14,-.08,.66,.29),(.44,0,.52,.20),(0,.12,.82,.22),(.30,.02,.86,.13)): ball(c,(x,y,z),s,w)
    if b=="box": c.blob((0,-.01,.30),(.66,.56,.09),dd,(.2,.2),True); c.blob((0,-.53,.42),(.10,.03,.16),dd,(.2,.2),True)
    if b=="bulb": c.blob((0,0,-.62),(.30,.30,.14),metal("#C9CEDA"),(.5,1),True); [c.tube([p,V(p)*1.14],.04,d,True) for p in((-.62,0,.55),(0,0,.80),(.62,0,.55))]
    if b=="leaf": c.tube([(0,0,.76),(.06,0,.98)],.035,dd,True)
    if b=="cup": c.tube([(.60,0,.22),(.86,0,.18),(.84,0,-.20),(.54,0,-.26)],.07,m,True); c.blob((0,0,.52),(.54,.52,.05),dd,head=True); [c.tube([(x,0,.68),(x+.05,0,.80),(x-.03,0,.94)],[.02,.035,.012],w,True) for x in(-.16,.10)]
    for q in(-1,1): c.tube([(q*.22,0,.75),(q*.23,0,.45),(q*.24,-.01,.2)],.085,d); c.blob((q*.25,-.09,.12),(.16,.25,.115),hard("shoe",look.get("shoe","#FFFFFF")),(.75,.9))
    c.sh=(X-.06,0,1.22); return (d,d,None,d,False),.075
def make(name,look,loc=(0,0,0),turn=0,scale=1):
    """Everything of a character that does not change."""
    c=Ch(name,loc,turn,scale); c.look=look; c.thing=bool(look.get("body")); c.size=scale
    if c.thing: kit.shape(*THING[look["body"]]); c.shape=(kit.HR,kit.HE); c.M,c.r=thing(c,look); c.eyez=1.28; return c
    w,h,s=look.get("head",[1,1,0]); kit.shape((.66*w,.60*(1+(w-1)*.5),.64*h),(max(.32,.86-s*.5),max(.32,.88-s*.5))); c.shape=(kit.HR,kit.HE); X,Y,Z=kit.HR
    base=look.get("skin","#B87444"); blush=look.get("blush","#D9604A"); sk=skinm(base); sm=skinmap(base,blush,.35 if look.get("beard","none") in("beard","both") else 1); c.skin=(sk,sm); c.plain=sk; z=1.64+Z; c.head.location=(0,0,z); c.eyez=z
    c.blob((0,0,0),kit.HR,sk,kit.HE,True,seg=(96,56),col=sm)
    for q in(-1,1): c.blob((q*(X+.005),.03,-.03),(.085,.075,.13),sk,head=True,col=sm); c.blob((q*(X+.04),-.03,-.03),(.045,.04,.075),mat("earin",blush,.6),head=True)
    c.tube([(0,.02,1.53),(0,.02,1.78)],.2,sk); hair(c,look); extras(c,look); c.M,c.r=clothes(c,look); c.sh=(.45 if look.get("wear") not in("kurta","drape") else .36,0,1.52); return c
