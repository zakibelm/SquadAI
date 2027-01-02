const { chromium } = require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});
 const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
 await p.goto('file://'+path.resolve(__dirname,'SquadAI-v2.html'));await p.locator('#example').click();assert.equal(await p.locator('#request').evaluate(e=>getComputedStyle(e).color),'rgb(255, 255, 255)');await p.locator('#send').click();
 // inspect a future stage while actual execution continues
 await p.locator('[data-stage="5"]').click();await p.locator('#approval button').waitFor();assert.equal(await p.locator('#stage-title').innerText(),'Mise en service');assert.match(await p.locator('#stage-content').innerText(),/Aucun résultat/);assert.match(await p.locator('#approval').innerText(),/Cadrage/);
 await p.locator('.nav [data-page="equipe"]').click();assert.equal(await p.locator('.team-card').count(),11);assert.match(await p.locator('#approval').innerText(),/Cadrage/);
 await p.locator('#approval button').click();assert.equal(await p.locator('#stage-title').innerText(),'Cadrage');assert.equal(await p.locator('[data-approve]').isDisabled(),true);await p.locator('#read-check').check();await p.locator('[data-approve]').click();
 // Auto-follow reaches Diagnostic, then Fiche; no manual menu switch.
 await p.waitForFunction(()=>document.querySelector('#approval').textContent.includes('Diagnostic'));assert.equal(await p.locator('#stage-title').innerText(),'Diagnostic');assert.match(await p.locator('#stage-content').innerText(),/12 min par demande/);
 await p.locator('#read-check').check();await p.locator('[data-approve]').click();
 await p.waitForFunction(()=>document.querySelector('#approval').textContent.includes('Fiche de mandat'));assert.equal(await p.locator('#stage-title').innerText(),'Fiche de mandat');assert.match(await p.locator('#stage-content').innerText(),/640/);
 await p.screenshot({path:path.resolve(__dirname,'desktop-fiche.png'),fullPage:true});
 // change the price to force failed margin; repeat diagnostic approval
 await p.locator('[data-action="assumptions"]').click();await p.locator('#a-price').fill('700');await p.locator('#assumption-form button[type="submit"]').click();
 await p.waitForFunction(()=>document.querySelector('#approval').textContent.includes('Diagnostic'));await p.locator('#read-check').check();await p.locator('[data-approve]').click();
 await p.waitForFunction(()=>document.querySelector('#approval').textContent.includes('Fiche de mandat'));assert.match(await p.locator('#approval').innerText(),/bloquée/);await p.locator('#read-check').check();assert.equal(await p.locator('[data-approve]').isDisabled(),true);
 await p.locator('[data-action="assumptions"]').click();await p.locator('#a-price').fill('1000');await p.locator('#assumption-form button[type="submit"]').click();
 await p.waitForFunction(()=>document.querySelector('#approval').textContent.includes('Diagnostic'));await p.locator('#read-check').check();await p.locator('[data-approve]').click();
 await p.waitForFunction(()=>document.querySelector('#approval').textContent.includes('Fiche de mandat'));await p.locator('#read-check').check();await p.locator('[data-approve]').click();
 await p.waitForFunction(()=>document.querySelector('#approval').textContent.includes('Mise en service'),{},{timeout:30000});assert.equal(await p.locator('#stage-title').innerText(),'Mise en service');await p.locator('#read-check').check();await p.locator('[data-approve]').click();
 await p.waitForFunction(()=>document.querySelector('#approval').textContent.includes('Bilan'));assert.equal(await p.locator('#stage-title').innerText(),'Bilan');
 await p.locator('[data-tab="discussion"]').click();await p.locator('[data-question="conclusion"]').click();assert.match(await p.locator('#stage-content').innerText(),/Réception du scénario/);await p.locator('#question').fill('Quel est le test à réaliser ?');await p.locator('[data-action="question"]').click();assert.match(await p.locator('#stage-content').innerText(),/Aucune réponse IA/);
 await p.locator('[data-tab="rapport"]').click();await p.locator('#read-check').check();await p.locator('[data-approve]').click();assert.match(await p.locator('#status').innerText(),/finalisé/);
 await p.locator('.nav [data-page="dossier"]').click();assert.match(await p.locator('#dossier-content').innerText(),/7\/7/);
 let dl=p.waitForEvent('download');await p.locator('#export').click();const downloaded=await dl;assert.match(downloaded.suggestedFilename(),/-dossier.md$/);
 await p.locator('.nav [data-page="mandat"]').click();await p.locator('[data-stage="1"]').click();await p.locator('[data-tab="versions"]').click();assert.equal(await p.locator('[data-version]').count(),3);await p.locator('[data-action="compare"]').click();assert.match(await p.locator('#dialog-title').innerText(),/Comparer/);await p.keyboard.press('Escape');
 await p.reload();await p.locator('.nav [data-page="dossier"]').click();assert.match(await p.locator('#dossier-content').innerText(),/7\/7/);
 await p.setViewportSize({width:390,height:844});await p.locator('.nav [data-page="mandat"]').click();await p.locator('[data-stage="6"]').click();assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await p.screenshot({path:path.resolve(__dirname,'mobile-bilan.png'),fullPage:true});
 assert.deepEqual(errors,[]);console.log('UI: 7 étapes, validation globale, suivi, marge bloquante, versions, discussion, export, persistance, contraste, mobile : OK');
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
