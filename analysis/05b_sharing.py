"""Electricity per person when 1 to 30 people share a cooled room, against a cooled room of one's own."""
import importlib.util, json, numpy as np
from pathlib import Path
s=importlib.util.spec_from_file_location("th",str(Path(__file__).with_name("05_thermal.py"))); T=importlib.util.module_from_spec(s); s.loader.exec_module(T)
import pandas as pd
d=T.weather(); To=d.temperature_2m.values; hr=d.index.hour.values; I=T.solar_vertical(d,270); dm=pd.Series(To,d.index).resample('D').max(); hot=set(dm[dm>=27].index); on=np.array([(t.normalize() in hot) and 10<=t.hour<22 for t in d.index]); occ=np.ones(len(d),bool)
T.RNG=np.random.default_rng(5); N=[1,2,3,4,6,8,10,12,15,20,25,30]; out={}
for sh in ("open","shade"):
    F=[];Lg=[]
    for k in range(60):
        cop=T.RNG.uniform(2.8,4.2); pf,pl=T.draw("flat"),T.draw("lounge"); F.append(T.simulate(To,I,occ,pf,sh,on,hr=hr)[1].sum()/1000/cop); row=[]
        for n in N: q=dict(pl,people=n); row.append(T.simulate(To,I,on,q,sh,on,hr=hr)[1].sum()/1000/cop/n)
        Lg.append(row)
    F=np.array(F);Lg=np.array(Lg); be=[np.interp(-f,-r,N) for f,r in zip(F,Lg)]
    out[sh]=dict(n=N,flat=np.percentile(F,[10,50,90]).tolist(),lounge={q:np.percentile(Lg,v,axis=0).tolist() for q,v in (("lo",10),("mid",50),("hi",90))},breakeven=np.percentile(be,[10,50,90]).round(1).tolist()); print(sh,out[sh]["flat"],out[sh]["breakeven"],[round(v,1) for v in out[sh]["lounge"]["mid"]])
json.dump(out,open("sharing.json","w"))
