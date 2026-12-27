// Display both original files in a shared normalized viewport. No edits are
// made to the reference photo or to the captured game frames.
import fs from 'node:fs/promises'
const image=async p=>'data:image/jpeg;base64,'+(await fs.readFile(p)).toString('base64')
const original=await image('data/outline.jpg'),night=await image('previews/outline.jpg'),clean=await image('previews/reference.jpg')
const html=`<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Цим Ша Цуй · Сравнение карты</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#0c1220;color:#fbf7f1;font:16px/1.45 -apple-system,BlinkMacSystemFont,sans-serif}
main{width:min(1280px,94vw,132vh);margin:3vh auto}
header,footer{display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-wrap:wrap}
h1{font-size:clamp(21px,3vw,32px);letter-spacing:-.04em;font-weight:580;margin:0}
section{position:relative;overflow:hidden;aspect-ratio:1280/722;margin:18px 0 12px;background:#111a28;box-shadow:0 15px 55px #010612}
img,#old{position:absolute;width:100%;bottom:0;left:0;display:block;pointer-events:none}
#old{height:100%;clip-path:inset(0 calc(100% - var(--x)) 0 0)}
input[type=range]{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:ew-resize;margin:0}
section:focus-within{outline:2px solid #ffdbab}
#line{position:absolute;left:var(--x);height:100%;border-left:2px solid white;pointer-events:none}
#line span{position:absolute;top:50%;left:-1px;transform:translate(-50%,-50%);background:white;border-radius:50%;width:44px;height:44px;box-shadow:0 1px 5px #0006;color:#0c1220;text-align:center;font:23px/42px system-ui}
p{margin:.8em 0;color:#a9b5ca;font-size:14px}label{color:#d6e0ee;font-size:14px}input{accent-color:#ed554a}
</style></head>
<body><main>
<header><h1>Цим Ша Цуй</h1><label><input type="checkbox" id="lineOn" checked> Обвести игровую зону</label></header>
<section style="--x:50%" id="frame">
<img id="city" alt="Игровая сцена" src="${night}">
<img id="cityClean" alt="Игровая сцена без границы" src="${clean}" style="display:none">
<div id="old"><img alt="Исходный снимок Google Earth" src="${original}"></div>
<div id="line"><span>↔</span></div>
<input type="range" min="0" max="1000" value="500" aria-label="Сравнить снимок с картой игры">
</section>
<footer><div>Твой снимок Google Earth</div><div>Карта игры</div></footer>
<p>Перетащи разделитель или используй стрелки. Для сравнения камера поднята выше игрового потолка. При обычном полёте граница невидима. Положение красной линии на поверхности восстановлено приблизительно по ракурсу снимка.</p>
<p>© HKSAR Government · Lands Department · CSDI Portal · © OpenStreetMap contributors · Mapzen Terrain</p>
</main>
<script>
const range=document.querySelector('[type=range]')
range.oninput=()=>document.getElementById('frame').style.setProperty('--x',range.value/10+'%')
document.querySelector('#lineOn').onchange=e=>document.querySelector('#cityClean').style.display=e.target.checked?'none':'block'
</script></body></html>`
await fs.writeFile('previews/compare.html',html)
