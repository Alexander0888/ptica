// Sample the centre of an axle pair on a metre-spaced lane polyline.
// Neighbouring samples give the tangent, including the grade of flyovers.
export function poseOnRoad(t,at){
 const {coords:c,count:n,closed}=t
 if(closed)at=(at%n+n)%n
 const k=Math.max(0,Math.min(Math.floor(at),n-1)),frac=at-k
 const index=i=>3*(closed?(i+n)%n:Math.max(0,Math.min(n,i)))
 const a=3*k,b=a+3
 const px=(i,j)=>c[i+j]*(1-frac)+c[i+3+j]*frac
 const x=px(a,0)*.01,z=px(a,2)*.01,height=px(a,1)*.01
 const lo=index(k-2),hi=Math.min(3*(n-1),index(k+2))
 const u=px(hi,0)-px(lo,0),v=px(hi,2)-px(lo,2),d=Math.hypot(u,v)||1
 return {x,z,dx:u/d,dz:v/d,height,tilt:-Math.atan2(px(hi,1)-px(lo,1),d)}
}
export function assignTimetable(schedule,lists){
 const {period,tracks}=schedule
 for(const track of tracks){
   for(const [type,delay] of track.runs){
     for(let start=0;start<track.count;start+=period){
        lists[type].push({route:track,start,period,delay,speed:track.speed})
     }
   }
 }
}
export function scheduledPose(a,t){
 const at=(10*t+a.delay)%a.period+a.start
 if(at>=a.route.count)return null
 return poseOnRoad(a.route,at)
}
