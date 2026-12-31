"""Films scenes and portraits from a list. Run by Blender: film.py list.json [part/parts]"""
import sys,os,json,importlib; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[HERE,os.path.join(HERE,"worlds")]; import stage
OWN={("toy",1):"vinyl",("toy",2):"clay"} # looks that have people of their own inside a world
def world(j): n=j.get("world","toy"); return importlib.import_module(OWN.get((n,j.get("kind",0)),n))
if __name__=="__main__":
    a=sys.argv[sys.argv.index("--")+1:]; L=json.load(open(a[0])); k,n=[int(v) for v in (a[1] if len(a)>1 else "0/1").split("/")]
    for i,j in enumerate(L["jobs"]):
        if j.get("part",i%n)!=k: continue
        W=world(j)
        if j.get("art"): import art; W=art.Over(W,j["art"])
        (stage.still(W,j,j["out"]) if "still" in j else stage.film(W,j,j["out"],L.get("w",720),L.get("h",1280))); print("DONE",i,flush=True)
