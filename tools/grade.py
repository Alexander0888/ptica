"""Smooth crossfall on local surface roads and level the real outlines of ponds."""
import numpy as np, shapely as shp
def underpass(floor,X,Z):
    # The DTM at the Haiphong Road crossing includes the flyover itself.
    # Interpolate the road from both open approaches under the bridge mesh.
    axis=Z-94.7+.0607*(X+197.1)
    field=np.clip((13-np.abs(axis))/6,0,1)*np.clip((26-np.abs(X+211))/10,0,1)
    field=field**2*(3-2*field)
    target=4.70+.017*(X+230)
    return floor*(1-field)+target*field
def grade_roads(floor,streets,X,Z):
    heights=np.zeros_like(floor)
    weights=np.zeros_like(floor)
    for p,w,layer,kind,name,one in streets['roads']:
        if layer>0 or w<3.5 or abs(p[0])>930 or abs(p[1])>930 or kind=='pedestrian':continue
        for ((ax,az),(bx,bz)) in zip(np.array(p).reshape(-1,2),np.array(p).reshape(-1,2)[1:]):
            dx,dz=bx-ax,bz-az
            ll=dx*dx+dz*dz
            if ll<.01:continue
            d=w*.5+8.
            i0=max(0,int((min(ax,bx)-d)/5)+199)
            j0=max(0,int((min(az,bz)-d)/5)+199)
            i1=min(401,int((max(ax,bx)+d)/5)+202)
            j1=min(401,int((max(az,bz)+d)/5)+202)
            if i1<=i0 or j1<=j0:continue
            sel=np.s_[j0:j1,i0:i1]
            x,z=X[sel],Z[sel]
            t=np.clip(((x-ax)*dx+(z-az)*dz)/ll,0,1)
            u=ax+t*dx;v=az+t*dz
            k=np.clip((d-np.hypot(x-u,z-v))/6,0,1)
            # Sample the street centre between survey nodes.
            r=np.clip(u/5+200,0,399.99);s=np.clip(v/5+200,0,399.99)
            i=r.astype(int);j=s.astype(int);du=r-i;dv=s-j
            target=(floor[j,i]*(1-du)+floor[j,i+1]*du)*(1-dv)+(floor[j+1,i]*(1-du)+floor[j+1,i+1]*du)*dv
            heights[sel]+=target*k
            weights[sel]+=k
    mix=np.minimum(1,weights)
    return floor*(1-mix)+heights*mix/np.maximum(1.e-6,weights)
def garden_lakes(floor,streets,X,Z):
    lakes={}
    for i,paths in enumerate(streets['ponds']):
       p=paths[0]
       if not (-290<p[0]<0 and -300<p[1]<75):continue
       poly=shp.Polygon(np.array(p).reshape(-1,2)).buffer(0)
       mask=shp.contains_xy(poly,X,Z)
       if not mask.any():continue
       h=round(float(np.median(floor[mask])),2)
       lakes[i]=h
       for extra,mix in [(13,.25),(10,.56),(7.5,1)]:
          active=shp.contains_xy(poly.buffer(extra),X,Z)
          floor[active]+=mix*(h-floor[active])
    return lakes
