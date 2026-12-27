"""Extended mixes from the original LinguaDesk stems only. No new score,
notes, chords, synth oscillators or borrowed recordings are introduced."""
from pathlib import Path
import argparse, json, subprocess, tempfile
from render_music import render
import numpy as np
from scipy.signal import butter, sosfiltfilt
from scipy.interpolate import PchipInterpolator
SR=44100
# Each piece's original score and timing are unchanged. The differences between
# extended sections come from editing, balancing and processing existing stems.
TRACKS=[
 ("frutiger","01 绿洲晨露",9, 76, .18,.10,.12,1),
 ("fluent","02 极光浮梦",7,57,.12,.16,.19,1),
 ("aero","03 晴空海岸",11,88,.15,.08,.10,1),
 ("ancient-forest","04 森林秘境",8,66,.11,.11,.10,1),
 ("volcanic-lava","05 余烬之歌",6,51,.08,.20,.11,-1),
 ("golden-autumn","06 秋日暖阳",9,72,.10,.11,.11,1),
 ("lunar-surface","07 月面静默",5,45,.07,.17,.14,-1),
 ("christmas-eve","08 雪夜星愿",10,80,.13,.09,.12,1),
 ("starry-universe","09 星海巡游",7,60,.18,.14,.15,1),
]
def filt(x,cut,kind):
    return sosfiltfilt(butter(2,cut,fs=SR,btype=kind,output="sos"),x,axis=0).astype("float32")
def shift_octave(pad,direction):
    # Audio effect on the existing rendered pad, not a newly written score.
    n=len(pad)
    src=np.tile(pad,(3,1)).astype("<f4",copy=False)
    cmd=["ffmpeg","-v","error","-f","f32le","-ar",str(SR),"-ac","2","-i","pipe:0",
         "-af",f"rubberband=pitch={2.0 if direction>0 else 0.5}:transients=smooth:detector=soft:phase=laminar:window=long",
         "-f","f32le","pipe:1"]
    raw=subprocess.run(cmd,input=src.tobytes(),capture_output=True,check=True).stdout
    arr=np.frombuffer(raw,dtype="<f4").reshape(-1,2)
    if len(arr)<2*n: raise ValueError("short shifted audio")
    return arr[n:2*n].copy()
def smooth(x,points):
    return PchipInterpolator([a for a,b in points],[b for a,b in points])(x).astype("float32")
def db(v):return 20*np.log10(max(float(v),1e-12))
def rms(v):return np.sqrt(np.mean(v*v,dtype=np.float64))
def mixed_delay(signal,beat):
    # Same melodic notes, panned echoes from the original performance.
    a=np.roll(signal,round(.75*beat*SR),axis=0)[:,::-1]*.57
    b=np.roll(signal,round(1.5*beat*SR),axis=0)*.28
    c=np.roll(signal,round(2.25*beat*SR),axis=0)[:,::-1]*.15
    return filt(a+b+c,3600,"lowpass")
def encode_mp3(out,path,title):
    subprocess.run(["ffmpeg","-v","error","-y","-f","f32le","-ar",str(SR),"-ac","2","-i","pipe:0",
        "-c:a","libmp3lame","-b:a","192k","-metadata","artist=LinguaDesk","-metadata","album=LinguaDesk OST · 九境","-metadata",f"title={title}",
        str(path)],input=out.astype("<f4",copy=False).tobytes(),check=True)
def arrange(stems_dir, output_dir):
    output_dir.mkdir(parents=True,exist_ok=True)
    results=[]
    for key,name,cycles,bpm,delay,octave,air,direction in TRACKS:
        src=np.load(stems_dir/(key+".npz"))
        pad,pluck,lead,texture=[src[n] for n in ("pad","pluck","lead","texture")]
        src.close()
        n=len(pad); N=n*cycles; duration=N/SR; beat=60/bpm
        assert 180<=duration<=300
        low=filt(pad,420 if direction<0 else 720,"lowpass")
        # Octave doubling adds depth or luminous upper texture without replacing
        # the original harmony. Band-limited to avoid overwhelming learning.
        octs=shift_octave(pad,direction)
        octs=filt(octs,90,"highpass")
        octs=filt(octs,1100 if direction<0 else 3700,"lowpass")
        octs*=float(rms(pad)/max(rms(octs),1e-8))
        echo=mixed_delay(lead,beat)
        mellow=filt(lead,1600 if key in ("volcanic-lava","lunar-surface") else 2600,"lowpass")
        # Split sections using smooth automation; each cycle is the actual existing
        # eight-bar score. Motif variation already present in the original.
        out=np.empty((N,2),dtype=np.float32)
        # Different musical textures introduced and removed gradually. Reprise
        # restores original melody, pad and pluck relationship.
        knots={
          "pad":[(0,.78),(.10,.98),(.28,1.0),(.42,.88),(.56,1.07),(.69,.92),(.82,1),(.93,.92),(1,.66)],
          "lead":[(0,.28),(.09,.78),(.20,1),(.33,.95),(.45,.43),(.54,.64),(.66,.82),(.80,1),(.90,.69),(1,.1)],
          "pluck":[(0,.12),(.14,.85),(.32,1),(.45,.35),(.55,.65),(.70,.82),(.83,1),(1,.12)],
          "oct":[(0,.03),(.18,.15),(.35,.55),(.46,1),(.60,.80),(.72,.48),(.83,.18),(1,.02)],
          "echo":[(0,.2),(.16,.25),(.35,.5),(.48,1),(.64,.8),(.82,.25),(1,.12)],
          "soft":[(0,.2),(.17,0),(.35,.1),(.49,.88),(.58,.55),(.7,.26),(.84,0),(1,.65)],
          "air":[(0,.5),(.23,.15),(.43,.7),(.58,1),(.72,.55),(.88,.1),(1,.5)]}
        # For the star track stay clearly arpeggiated even in the quieter middle.
        if key=="starry-universe":
            knots["lead"]=[(0,.55),(.09,.90),(.22,1),(.40,.85),(.53,.70),(.67,.87),(.82,1),(.92,.75),(1,.18)]
        if key=="volcanic-lava":
            knots["pad"]=[(0,.9),(.16,1),(.34,1),(.48,.95),(.60,1.08),(.78,1),(.94,.92),(1,.7)]
        for cycle in range(cycles):
            time=(cycle*n+np.arange(n,dtype=np.float64))/(N-1)
            g={k:smooth(time,v)[:,None] for k,v in knots.items()}
            # A distinct register layer plus filtered lead echoes; original note timing always stays intact.
            section=pad*g["pad"]+pluck*g["pluck"]+(lead*(1-g["soft"])+mellow*g["soft"])*g["lead"]+texture*(.92+.08*g["air"])
            section+=octs*(octave*g["oct"])+echo*(delay*g["echo"])+low*(air*g["air"])
            out[cycle*n:(cycle+1)*n]=section
        # Long, quiet opening and ending for independent album listening.
        fade=round(7*SR); outro=round(12*SR)
        out[:fade]*=(.5-.5*np.cos(np.linspace(0,np.pi,fade,dtype=np.float32)))[:,None]
        out[-outro:]*=(.5+.5*np.cos(np.linspace(0,np.pi,outro,dtype=np.float32)))[:,None]
        # Conservative loudness normalization for a consistent, gentle album.
        scale=min(10**(-23/20)/rms(out),10**(-2/20)/np.max(np.abs(out)))
        out*=scale
        path=output_dir/(key+".mp3")
        assert np.isfinite(out).all()
        encode_mp3(out,path,name[3:])
        actual=float(subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","default=noprint_wrappers=1:nokey=1",str(path)]))
        results.append(dict(key=key,name=name,duration=actual,cycles=cycles,bpm=bpm,peak_dbfs=round(db(np.max(np.abs(out))),2),rms_dbfs=round(db(rms(out)),2),size=path.stat().st_size))
        print(name,f"{actual:.1f}s",f"peak {results[-1]['peak_dbfs']} dBFS",flush=True)
        del out,pad,pluck,lead,texture,octs,echo,mellow,low,section
    return results

def add_original_temple(repo,output):
    # The tenth theme is an original instrumental recording, not a reused score.
    # Byte-exact masters are chunked only for transport; verify before bundling.
    import hashlib
    src=Path(repo)/"android/music-original/holy-light-temple"
    meta=json.loads((src/"manifest.json").read_text(encoding="utf-8"))
    assert meta["key"]=="holy-light-temple"
    assert meta["parts"]==[f"extended.mp3.{i:03d}" for i in range(len(meta["parts"]))]
    full=b"".join((src/part).read_bytes() for part in meta["parts"])
    classic=(src/"classic.ogg").read_bytes()
    assert hashlib.sha256(full).hexdigest()==meta["sha256"] and len(full)==meta["size"]
    assert hashlib.sha256(classic).hexdigest()==meta["classic_sha256"]
    dest=output/"extended"/"holy-light-temple.mp3"
    dest.write_bytes(full)
    (output/"holy-light-temple.ogg").write_bytes(classic)
    actual=float(subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","default=noprint_wrappers=1:nokey=1",str(dest)]))
    assert abs(actual-meta["duration"])<.1
    print(meta["name"],f"{actual:.1f}s",flush=True)
    return {k:v for k,v in meta.items() if k!="parts"}

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--repo",required=True)
    parser.add_argument("--output",required=True)
    args=parser.parse_args()
    output=Path(args.output)
    with tempfile.TemporaryDirectory(prefix="ld-music-stems-") as tmp:
        stems=Path(tmp)
        render(args.repo,output,stems_out=stems)
        metrics=arrange(stems,output/"extended")
    metrics.append(add_original_temple(args.repo,output))
    assert len(metrics)==10 and all(180 <= m["duration"] <= 300 and m["peak_dbfs"] <= -1 for m in metrics)
    (output/"extended"/"manifest.json").write_text(json.dumps(metrics,ensure_ascii=False,indent=2),encoding="utf-8")
