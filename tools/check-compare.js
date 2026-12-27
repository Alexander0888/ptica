import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1330,height:880}})
 await page.goto(pathToFileURL('previews/compare.html').href)
 await page.evaluate(()=>Promise.all(Array.from(document.images,i=>i.decode())))
 await page.screenshot({path:'previews/map-slider.jpg',quality:93})
 const slider=page.getByRole('slider')
 await slider.press('End')
 assert.equal(await page.locator('#frame').evaluate(el=>el.style.getPropertyValue('--x')),'100%')
 await slider.press('Home')
 assert.equal(await page.locator('#frame').evaluate(el=>el.style.getPropertyValue('--x')),'0%')
 await page.getByRole('checkbox').uncheck()
 assert.ok(await page.locator('#cityClean').isVisible())
 console.log('Both ends, image decoding and border switch passed.')
}finally{await browser.close()}
