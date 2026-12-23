#!/usr/bin/env python3
"""Produce local looping audio from the existing original WebAudio scores.
No network or external recordings. Same pitches, envelope, instruments, pans,
tempo, variation and texture; circular tails avoid cutting notes at the loop.
"""
from pathlib import Path
import argparse, json, subprocess, re, wave, tempfile, shutil
import numpy as np

def render(repo, output, stems_out=None):
    js=(Path(repo)/"release-166/js/immersion-global-fullscreen-238.js").read_text()
    code="\n".join(re.search(r"const "+key+r"=\{.*?\n\};",js,re.S)[0] for key in ("themes","scores","instruments"))
    data=json.loads(subprocess.check_output(["node","-e",code+"\nconsole.log(JSON.stringify({themes,scores,instruments}))"]))
    encoder=shutil.which("ffmpeg")
    if not encoder:
        import imageio_ffmpeg
        encoder=imageio_ffmpeg.get_ffmpeg_exe()
    sr=44100; output=Path(output); output.mkdir(parents=True,exist_ok=True)
    if stems_out is not None:
        stems_out=Path(stems_out); stems_out.mkdir(parents=True,exist_ok=True)
    for i,(key,score) in enumerate(data["scores"].items()):
        beat=60/score["bpm"]; barlen=beat*4; loop=round(barlen*8*sr)
        pcm=np.zeros((loop,2),dtype=np.float64)
        stems={name:np.zeros((loop,2),dtype=np.float64) for name in ("pad","pluck","lead","texture")} if stems_out is not None else None
        layer="pad"
        def note(pitch,start,duration,amp,voice,pan):
            inst=data["instruments"][voice]; length=max(.1,duration); attack=min(inst["attack"],length*.5); end=length+inst["release"]
            n=round(end*sr); t=np.arange(n)/sr
            env=np.exp(np.interp(t,[0,attack,length,end],np.log([.0001,amp,amp*.43,.0001])))
            signal=np.zeros(n)
            for ratio,typ,weight in inst["parts"]:
                phase=t*440*2**((pitch-69)/12)*ratio
                osc=np.sin(2*np.pi*phase) if typ=="sine" else 2/np.pi*np.arcsin(np.sin(2*np.pi*phase))
                signal+=weight*osc
            signal*=env; a=(pan+1)*np.pi/4
            idx=(round(start*sr)+np.arange(n))%loop
            left=signal*np.cos(a);right=signal*np.sin(a)
            np.add.at(pcm[:,0],idx,left);np.add.at(pcm[:,1],idx,right)
            if stems is not None:
                np.add.at(stems[layer][:,0],idx,left);np.add.at(stems[layer][:,1],idx,right)
        for bar in range(8):
            chord=score["chords"][bar%4]; start=bar*barlen; variation=bar//4
            layer="pad"
            for j,pitch in enumerate(chord):note(pitch,start+j*beat*.035,barlen*.91,.043 if j==0 else .031,score["pad"],(j-1.5)*.22)
            layer="pluck"
            if score.get("pluck"):
                for j in range(4):note(chord[j%3],start+beat*(j+.12),beat*.72,.035,"felt",-.28)
            layer="lead"
            for offset,index,octave,duration in score["motif"]:
                degree=(index+1)%len(chord) if variation and offset>=2 else index
                note(chord[degree]+octave,start+offset*beat,duration*beat,.071,score["voice"],(index-1.5)*.18)
        if score["texture"]:
            rng=np.random.default_rng(20261219+i); size=sr*4; white=rng.uniform(-1,1,size); brown=0.; buf=np.zeros(size)
            for j,w in enumerate(white):
                brown=(brown+.025*w)/1.025;buf[j]=(brown*3+w*.05)*min(1,j/1000,(size-1-j)/1000)
            # Approximate WebAudio lowpass using the same cutoff, Q=1.
            omega=2*np.pi*data["themes"][key]["filter"]/sr; alpha=np.sin(omega)/2; c=np.cos(omega)
            b=np.array([(1-c)/2,1-c,(1-c)/2])/(1+alpha); a1=-2*c/(1+alpha); a2=(1-alpha)/(1+alpha)
            y=np.zeros(size)
            for j in range(2,size):y[j]=b[0]*buf[j]+b[1]*buf[j-1]+b[2]*buf[j-2]-a1*y[j-1]-a2*y[j-2]
            # Crossfade only the nearly inaudible texture at the musical seam.
            tex=np.resize(y,loop); fade=min(sr//20,loop//2); tex[-fade:]*=np.linspace(1,0,fade);tex[:fade]*=np.linspace(0,1,fade)
            pcm+=tex[:,None]*score["texture"]
            if stems is not None: stems["texture"][:]=tex[:,None]*score["texture"]
        if stems is not None:
            assert np.allclose(sum(stems.values()),pcm,rtol=0,atol=1e-12)
            np.savez(stems_out/(key+".npz"),**{name:stem.astype(np.float32) for name,stem in stems.items()})
        assert np.max(np.abs(pcm))<1 and np.sqrt(np.mean(pcm**2))>.002
        with tempfile.TemporaryDirectory() as tmp:
            wav=Path(tmp)/"loop.wav"
            with wave.open(str(wav),"wb") as out:
                out.setparams((2,2,sr,loop,"NONE","not compressed"));out.writeframes((pcm*32767).astype("<i2").tobytes())
            dest=output/(key+".ogg")
            subprocess.run([encoder,"-v","error","-y","-i",str(wav),"-c:a","libvorbis","-q:a","5",str(dest)],check=True)
        print(key,round(loop/sr,2),dest.stat().st_size,flush=True)
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--repo",required=True);p.add_argument("--output",required=True);a=p.parse_args();render(a.repo,a.output)

