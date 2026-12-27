// A Retina screen can have 4x as many pixels as the CSS area. Keep the
// supersampling budget separate from the 120 Hz flight and audio updates.
export function maxScale(w,h,dpr){
  return Math.min(Math.max(1,dpr),1.65,Math.sqrt(2_950_000/Math.max(1,w*h)))
}

export function display(renderer,camera,fixed){
  let limit=1,scale=1,started=0,frames=0,slow=0,healthy=0
  function apply(next){
    scale=next
    const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight)
    renderer.setDrawingBufferSize(w,h,scale)
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    frames=slow=started=healthy=0
  }
  function resize(){
    limit=fixed?1:maxScale(innerWidth,innerHeight,devicePixelRatio)
    apply(limit)
  }
  resize()
  window.addEventListener('resize',resize)
  function sample(t,elapsed){
    if(fixed||!elapsed||elapsed>160)return
    if(!started){started=t;return}
    frames++
    if(elapsed>24)slow++
    if(t-started<2800)return
    const fps=frames*1000/(t-started),stalls=slow/frames
    const lower=limit*.64
    if((fps<47||stalls>.24)&&scale>lower+.01)apply(Math.max(lower,scale*.84))
    else if(fps>58&&stalls<.035&&scale<limit-.01){
       if(++healthy>=4)apply(Math.min(limit,scale*1.1))
    }else healthy=0
    frames=slow=0;started=t
  }
  return {sample,scale:()=>scale}
}
