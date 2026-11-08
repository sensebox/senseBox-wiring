import { ArrowUpRight, Trash2 } from 'lucide-react'
import { cableWireColors, powerWireColors, wireColors } from './wiring'

export function CableEditor({wires,power,onChange}:{wires?:string[];power:boolean;onChange:(wires:string[]|undefined)=>void}) {
 const colors=cableWireColors(wires,power),manual=wires!==undefined
 return <section className="cable-wire-editor"><h4>Cable wires</h4><label className="annotation-option"><input type="checkbox" checked={manual} onChange={e=>onChange(e.target.checked?[...colors]:undefined)}/> Customize wires</label>
 {!manual?<p className="hint">{power?'Power: black and red.':'Default: black, red, green and yellow.'}</p>:<>
 <label className="field-label">Preset<select aria-label="Cable wire preset" value="custom" onChange={e=>{if(e.target.value==='power')onChange([...powerWireColors]);else if(e.target.value==='qwiic')onChange([...wireColors])}}><option value="custom">Custom configuration</option><option value="power">Power · black / red</option><option value="qwiic">Qwiic · black / red / green / yellow</option></select></label>
 <label className="field-label">Number of wires<select aria-label="Number of wires" value={colors.length} onChange={e=>onChange(Array.from({length:Number(e.target.value)},(_,i)=>colors[i]??wireColors[i%wireColors.length]))}>{[1,2,3,4,5,6,7,8].map(n=><option key={n}>{n}</option>)}</select></label>
 <div className="wire-color-list">{colors.map((color,i)=><div key={i}><span>Wire {i+1}</span><input type="color" aria-label={`Wire ${i+1} color`} value={color} onChange={e=>onChange(colors.map((c,j)=>i===j?e.target.value:c))}/><button className="icon-button" title="Move wire earlier" aria-label={`Move wire ${i+1} earlier`} disabled={i===0} onClick={()=>{const next=[...colors];[next[i-1],next[i]]=[next[i],next[i-1]];onChange(next)}}><ArrowUpRight size={15}/></button><button className="icon-button" aria-label={`Remove wire ${i+1}`} disabled={colors.length===1} onClick={()=>onChange(colors.filter((_,j)=>i!==j))}><Trash2 size={15}/></button></div>)}</div>
 <p className="hint">Wire order controls their order across the cable. Turn off customization to restore the default.</p>
 </>}
 </section>
}
