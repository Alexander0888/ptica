import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {stat} from 'node:fs/promises'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(pathToFileURL('previews/journal.html').href)
 const result=await page.evaluate(async()=>{
    const images=Array.from(document.images)
    await Promise.all(images.map(im=>im.decode()))
    return [images.length,images.every(x=>x.naturalWidth>320),Array.from(document.links,a=>a.href)]
 })
 assert.equal(result[0],22)
 assert.ok(result[1])
 for(const link of result[2])assert.ok((await stat(fileURLToPath(link))).size)
 const current=()=>page.locator('#strip [aria-current=true]').getAttribute('data-index')
 assert.equal(await current(),'20')
 const snap=id=>page.screenshot({path:'previews/journal-'+id+'.jpg',type:'jpeg',quality:94,fullPage:true})
 await snap('wide')
 await page.keyboard.press('ArrowRight')
 assert.equal(await current(),'0')
 await page.keyboard.press('End')
 assert.equal(await current(),'20')
 await page.locator('#prev').click()
 assert.equal(await current(),'19')
 for(const width of [1024,390]){
   await page.setViewportSize({width,height:820})
   await page.locator('[data-index="8"]').click()
   assert.equal(await current(),'8')
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 }
 await snap('mobile')
 assert.equal(errors.length,0)
 console.log('Offline journal, all 21 frames, local links, button and arrow navigation, mobile viewport passed.')
}finally{await browser.close()}
