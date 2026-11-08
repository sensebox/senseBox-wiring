import { modelSource } from './catalog-loader.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'
const compile = source => 'data:text/javascript;base64,' + Buffer.from(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText).toString('base64')
const modelUrl = compile(modelSource)
const { builtins, connectorPosition, compatible } = await import(modelUrl)
const mountingUrl = compile((await readFile(new URL('../src/mounting.ts', import.meta.url), 'utf8')).replace("from './model'", `from '${modelUrl}'`))
const { mountedComponents, xbeeMount } = await import(mountingUrl)
const defs = new Map(builtins.map(d => [d.id, d]))
const cable = { id:'mount', from:{componentId:'host',connectorId:'xbee'}, to:{componentId:'module',connectorId:'xbee'} }
const diagram = {version:1,title:'Mount',components:[{id:'module',defId:'ble-bee',x:700,y:500,rotation:0},{id:'host',defId:'sensebox-mcu-s2',x:300,y:300,rotation:0}],cables:[cable]}
test('XBee mount stays at its slot and follows every MCU quarter-turn', () => {
 for (const rotation of [0,90,180,270]) {
  const d=structuredClone(diagram);d.components[1].rotation=rotation;d.components[1].x+=90;
  const rendered=mountedComponents(d,defs), module=rendered.find(p=>p.id==='module');
  const def=defs.get('sensebox-mcu-s2'), expected=connectorPosition(d.components[1],def,def.connectors.find(c=>c.id==='xbee'));
  assert.equal(module.x,expected.x);assert.equal(module.y,expected.y);assert.equal(module.rotation,rotation);
  assert.equal(rendered.at(-1).id,'module');
  assert.equal(d.components[0].x,700);
 }
})
test('mount survives JSON serialization, either endpoint order, and detaches when removed', () => {
 const restored=JSON.parse(JSON.stringify(diagram));
 assert.deepEqual(mountedComponents(restored,defs),mountedComponents(diagram,defs));
 assert.deepEqual(xbeeMount({...cable,from:cable.to,to:cable.from},diagram),{hostId:'host',moduleId:'module'});
 assert.equal(mountedComponents({...diagram,cables:[]},defs).find(p=>p.id==='module').x,700);
})
test('module fits header spacing; XBee cannot connect to UART or generic cables', () => {
 const module=defs.get('ble-bee'), host=defs.get('sensebox-mcu-s2');
 assert.ok(module.width < host.width*.4);
 assert.ok(Math.abs(module.width/module.height-959/1000)<.001);
 assert.equal(compatible(module.connectors[0],host.connectors.find(c=>c.id==='xbee')),true);
 assert.equal(compatible(module.connectors[0],{kind:'uart'}),false);
 assert.equal(compatible(module.connectors[0],{kind:'generic'}),false);
})
