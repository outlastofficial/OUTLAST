const fs=require('fs'),assert=require('assert'),path=require('path');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const systems=fs.readFileSync(path.join(root,'outlast-v3370-game-systems.js'),'utf8');
const library=fs.readFileSync(path.join(root,'outlast-v33015-upgrade-library.js'),'utf8');
assert(html.includes("'Better Saul Goodman':{cost:10000000,hp:165,speed:370,damage:32,range:980"),'Better Saul Goodman must be a playable 10,000,000 coin character');
assert(html.includes("style:'saul'"),'Saul must have a unique character visual style');
assert(html.includes("style==='saul'"),'game and preview renderers must include Saul-specific art');
assert(html.includes("Number(v.cost).toLocaleString()"),'character prices should display with readable comma separators');
assert(html.includes("if(save.coins>=v.cost){save.coins-=v.cost;save.unlockedChars[n]=true}"),'purchasing a character must charge the exact configured cost and unlock it');
assert(html.includes('<meta name="outlast-build" content="4.10.14">'),'release marker must match the active build');
assert(html.includes("v3.37.2 — Better Saul Goodman"),'the in-game update log must announce the character');
assert(html.includes('How do I unlock Better Saul Goodman?'),'the How-To area must document the purchase');
assert(html.includes('v4.10.14'),'the current release must be visible');
assert(systems.includes("const VERSION='3.37.17';"),'the runtime systems script must report its current component version');
assert(systems.includes('Divine:4,Celestial:4.8,Transcendent:5.6,Eternal:6.8,Omega:8'),'the current shared high-rarity scale must be preserved');
assert(library.includes("const V='3.37.16';"),'the upgrade library version must be current');
console.log('OUTLAST v3.37.4 + Better Saul Goodman regression tests passed');

