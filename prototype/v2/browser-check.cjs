const { chromium } = require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});
 const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
 await p.goto('file://'+path.resolve(__dirname,'SquadAI-v2.html'));await p.locator('#example').click();assert.equal(await p.locator('#request').evaluate(e=>getComputedStyle(e).color),'rgb(255, 255, 255)');await p.locator('#send').click();
 // inspect a future stage while actual execution continues
 await p.locator('.step[data-stage="5"]').click();await p.locator('#approval button').waitFor();assert.equal(await p.locator('#stage-title').innerText(),'Mise en service');assert.match(await p.locator('#stage-content').innerText(),/Aucun résultat/);assert.match(await p.locator('#approval').innerText(),/Cadrage/);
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
 await p.locator('.tabs [data-tab="discussion"]').click();await p.locator('[data-question="conclusion"]').click();assert.match(await p.locator('#stage-content').innerText(),/Réception du scénario/);await p.locator('#question').fill('Quel est le test à réaliser ?');await p.locator('[data-action="question"]').click();assert.match(await p.locator('#stage-content').innerText(),/Aucune réponse IA/);
 await p.locator('.tabs [data-tab="rapport"]').click();await p.locator('#read-check').check();await p.locator('[data-approve]').click();assert.match(await p.locator('#status').innerText(),/finalisé/);
 await p.locator('.nav [data-page="dossier"]').click();assert.match(await p.locator('#dossier-content').innerText(),/7\/7/);
 let dl=p.waitForEvent('download');await p.locator('#export').click();const downloaded=await dl;assert.match(downloaded.suggestedFilename(),/-dossier.md$/);
 await p.locator('.nav [data-page="mandat"]').click();await p.locator('.step[data-stage="1"]').click();await p.locator('.tabs [data-tab="versions"]').click();assert.equal(await p.locator('[data-version]').count(),3);await p.locator('[data-action="compare"]').click();assert.match(await p.locator('#dialog-title').innerText(),/Comparer/);await p.keyboard.press('Escape');
 await p.reload();await p.locator('.nav [data-page="dossier"]').click();assert.match(await p.locator('#dossier-content').innerText(),/7\/7/);
 await p.setViewportSize({width:390,height:844});await p.locator('.nav [data-page="mandat"]').click();await p.locator('.step[data-stage="6"]').click();assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await p.screenshot({path:path.resolve(__dirname,'mobile-bilan.png'),fullPage:true});
 // la saisie d'une question garde le champ et le curseur pendant que la simulation avance
 await p.setViewportSize({width:1440,height:1000});
 const fresh=async()=>{await p.evaluate(()=>localStorage.clear());await p.reload();await p.locator('#example').click();await p.locator('#send').click()};
 await fresh();await p.locator('.tabs [data-tab="discussion"]').click();await p.locator('#question').pressSequentially('Une question écrite pendant que le rapport se prépare.',{delay:70});
 assert.equal(await p.locator('#question').inputValue(),'Une question écrite pendant que le rapport se prépare.');assert.equal(await p.evaluate(()=>document.activeElement.id),'question');await p.locator('#approval button').waitFor();
 // deux onglets : un seul écrit, l'autre suit, puis reprend la main
 const q=await ctx.newPage();q.on('pageerror',e=>errors.push(e.message));q.setDefaultTimeout(12000);await q.goto(p.url());await q.locator('#approval button').click();await q.locator('#read-check').check();await q.locator('[data-approve]').click();
 await p.locator('#tab-lock').waitFor();await p.waitForFunction(()=>document.querySelector('#approval').textContent.includes('Diagnostic'));assert.equal(await q.locator('#tab-lock').isVisible(),false);
 const before=await p.evaluate(()=>localStorage.getItem(KEY));await p.locator('#pause').click();assert.match(await p.locator('#toast').innerText(),/autre onglet/);assert.equal(await p.evaluate(()=>localStorage.getItem(KEY)),before);
 await p.locator('[data-action="take-over"]').click();assert.equal(await p.locator('#tab-lock').isVisible(),false);await q.locator('#tab-lock').waitFor();await p.locator('#pause').click();assert.equal(await p.locator('#pause').innerText(),'Reprendre');await q.waitForFunction(()=>document.querySelector('#pause').textContent==='Reprendre');await q.close();
 // rapport manuel : le remplissage est refusé et le formulaire reste ouvert
 await p.evaluate(()=>localStorage.clear());await p.reload();await p.locator('#request').fill('Un autre mandat');await p.locator('#send').click();await p.locator('[data-action="write"]').click();
 for(let i=0;i<5;i++)await p.locator('#section-'+i).fill('à compléter à compléter à compléter');await p.locator('#edit-form button[type="submit"]').click();assert.match(await p.locator('#toast').innerText(),/À terminer : Besoin/);assert.equal(await p.locator('#edit-form').isVisible(),true);
 // un état enregistré abîmé ne bloque plus l'ouverture
 await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem(KEY));delete s.stageMessages;localStorage.setItem(KEY,JSON.stringify(s))});await p.reload();assert.match(await p.locator('#toast').innerText(),/illisible/);assert.equal(await p.locator('#mission-title').innerText(),'Un nouveau mandat');
 assert.deepEqual(errors,[]);console.log('UI: 7 étapes, validation globale, suivi, marge bloquante, versions, discussion, export, persistance, contraste, mobile, saisie, deux onglets, remplissage, état abîmé : OK');
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
