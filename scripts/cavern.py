# Cavern reverb + slap echoes for the finale voice line.
# usage: python3 cavern.py dry.wav wet.wav
import sys, numpy as np
from scipy.io import wavfile
from scipy.signal import fftconvolve, butter, lfilter
DRY, WET, ECHO = 1.0, 0.6, 0.6
sr,x=wavfile.read(sys.argv[1]); x=x.astype(np.float32)/32768
rng=np.random.default_rng(3)
x=np.concatenate([x,np.zeros(int(sr*6),np.float32)])
T=3.8; n=int(sr*T); t=np.arange(n)/sr
def ir():
    h=rng.standard_normal(n).astype(np.float32)*np.exp(-t*6.9/T)
    b,a=butter(2,2800/(sr/2)); h=lfilter(b,a,h)
    for d,g in [(0.023,0.6),(0.041,0.45),(0.067,0.4),(0.11,0.3)]:
        h[int(d*sr)]+=g*(1 if rng.random()<.5 else -1)
    return h/np.sqrt((h**2).sum())
def echoes(sig,delays,gains):
    out=np.zeros_like(sig); b,a=butter(1,2200/(sr/2)); cur=sig.copy()
    for d,g in zip(delays,gains):
        cur=lfilter(b,a,cur); k=int(d*sr); out[k:]+=g*cur[:len(sig)-k]
    return out
eL=echoes(x,[0.38,0.76,1.14,1.52],[0.55,0.0,0.3,0.0])
eR=echoes(x,[0.38,0.76,1.14,1.52,1.9],[0.0,0.42,0.0,0.22,0.12])
L=DRY*x+WET*fftconvolve(x,ir())[:len(x)]+ECHO*(eL+0.35*fftconvolve(eL,ir())[:len(x)])
R=DRY*x+WET*fftconvolve(x,ir())[:len(x)]+ECHO*(eR+0.35*fftconvolve(eR,ir())[:len(x)])
y=np.stack([L,R],1); y/=np.abs(y).max()/0.8   # headroom so the mp3 never clips
last=np.where(np.abs(y).max(1)>0.001)[0][-1]; y=y[:last+int(0.1*sr)]
f=int(0.3*sr); y[-f:]*=np.linspace(1,0,f)[:,None]
wavfile.write(sys.argv[2],sr,(y*32767).astype(np.int16)); print(round(len(y)/sr,2),'s')
