// When a material repeats its texture, split the triangles at each UV seam.
// Every new vertex stays on the original plane. This allows repeating strips
// to share an atlas with the rest of the survey without sampling a neighbour.
function clip(poly,component,value,keepAbove){
 const out=[]
 for(let i=0;i<poly.length;i++){
   const a=poly[(i+poly.length-1)%poly.length],b=poly[i]
   const x=a[component]-value,y=b[component]-value
   if(x*y<0){
      const k=x/(x-y)
      const p=a.map((n,j)=>n+(b[j]-n)*k)
      p[component]=value
      out.push(p)
   }
   if(keepAbove?y>=0:y<=0)out.push(b)
 }
 return out
}
export function tileTriangle(points,emit){
 const us=points.map(p=>p[3]),vs=points.map(p=>p[4])
 const startU=Math.floor(Math.min(...us)),startV=Math.floor(Math.min(...vs))
 const endU=Math.max(startU,Math.ceil(Math.max(...us))-1),endV=Math.max(startV,Math.ceil(Math.max(...vs))-1)
 for(let i=startU;i<=endU;i++){
   const col=clip(clip(points,3,i,true),3,i+1,false)
   if(col.length<3)continue
   const first=Math.max(startV,Math.floor(Math.min(...col.map(q=>q[4]))))
   const last=Math.min(endV,Math.max(first,Math.ceil(Math.max(...col.map(q=>q[4])))-1))
   for(let j=first;j<=last;j++){
     const nested=clip(clip(col,4,j,true),4,j+1,false)
     for(let k=2;k<nested.length;k++){
       for(const p of [nested[0],nested[k-1],nested[k]])emit(p[0],p[1],p[2],p[3]-i,p[4]-j)
     }
   }
 }
}

// Full-resolution source textures often have only one used corner. Keep
// their true proportions and a padded rim, then fit into one WebP per building.
export function cropToUse(width,height,bounds){
  const [u0,v0,u1,v1]=bounds
  const tiled=u0<-.001||v0<-.001||u1>1.001||v1>1.001
  const left=tiled?0:Math.max(0,Math.floor(u0*width)-9)
  const top=tiled?0:Math.max(0,Math.floor(v0*height)-9)
  const right=tiled?width:Math.min(width,Math.ceil(u1*width)+9)
  const bottom=tiled?height:Math.min(height,Math.ceil(v1*height)+9)
  return {left,top,width:right-left,height:bottom-top}
}
export function layout(items,pixels){
 const rawArea=items.reduce((sum,t)=>sum+t.crop.width*t.crop.height,0)
 const scale=Math.min(1,Math.sqrt(pixels/rawArea))
 const sized=items.map(({crop},index)=>({index,w:Math.max(12,Math.round(crop.width*scale)),h:Math.max(12,Math.round(crop.height*scale))}))
 sized.sort((a,b)=>b.h-a.h||b.w-a.w)
 const pad=3
 const min=Math.max(...sized.map(q=>q.w+2*pad))
 const total=Math.min(4096,sized.reduce((n,q)=>n+q.w+2*pad,0))
 let best=null
 for(let j=0;j<=36;j++){
    const limit=min+(total-min)*j/36
    let x=0,y=0,w=0,row=0
    const result=[]
    for(const item of sized){
       if(x+item.w+2*pad>limit){y+=row;row=x=0}
       result[item.index]={x:x+pad,y:y+pad,w:item.w,h:item.h}
       x+=item.w+2*pad
       row=Math.max(row,item.h+2*pad)
       w=Math.max(w,x)
    }
    const h=y+row
    const rank=w*h*(1+.049*(Math.max(w/h,h/w)-1))*(Math.max(h,w)>4096?25:1)
    if(!best||rank<best.rank)best={rank,W:w,H:h,result,pad}
 }
 if(Math.max(best.W,best.H)>4096)throw new Error('Texture budget exceeded')
 return best
}
