export function elevation(s,x,z){
 const q=s.surface
 if(!q)return 3.1
 const n=q.size,k=q.step
 const a=x/k+(n-1)/2,b=z/k+(n-1)/2
 const i=Math.floor(a),j=Math.floor(b)
 if(i<0||i>=n-1||j<0||j>=n-1)return 3.1
 const h=q.values,p=j*n+i,u=a-i,v=b-j
 // Use the same diagonal as the two triangles in renderSurface().
 if(u+v<1)return (h[p]*(1-u-v)+h[p+1]*u+h[p+n]*v)*.01
 return (h[p+n+1]*(u+v-1)+h[p+1]*(1-v)+h[p+n]*(1-u))*.01
}
export function renderSurface(s,pos,idx){
 if(!s.surface)return
 const {size:n,step,values}=s.surface,c=(n-1)/2
 const offsets=new Int32Array(values.length).fill(-1)
 function add(j){
   if(offsets[j]<0){
     offsets[j]=pos.length/3
     pos.push((j%n-c)*step,values[j]*.01,(Math.floor(j/n)-c)*step)
   }
   return offsets[j]
 }
 for(let z=0;z<n-1;z++)for(let x=0;x<n-1;x++){
   const p=z*n+x
   if(Math.max(values[p],values[p+n],values[p+1],values[p+n+1])<=310)continue
   idx.push(add(p),add(p+n),add(p+1),add(p+1),add(p+n),add(p+n+1))
 }
}
