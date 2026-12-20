// Original showroom artwork. Inline vector definitions need unique IDs inside each app.
let seq = 0;
const grad = (id, stops, extra = 'x2="0" y2="1"') =>
  '<linearGradient id="'+id+'" '+extra+'>'+stops.map((color,i)=>'<stop offset="'+i/(stops.length-1)+'" stop-color="'+color+'"/>').join('')+'</linearGradient>';
function wheel(x,y,r) {
  return `<g transform="translate(${x} ${y}) scale(${r/24})">
    <circle r="24" fill="#121622"/><circle r="22.5" stroke="#333443" stroke-width="1.5" fill="#13131c"/>
    <circle r="17" fill="#292e3c" stroke="#a9b5c5" stroke-width="2"/><circle r="11" fill="#4a505b"/>
    <path d="M-8 -7L-12 -4V6L-7 9Z" fill="#e85739"/>
    ${Array.from({length:7},(_,i)=>`<path d="M-2 0L-1 -16L3 -15L2 -3L6 -14L8 -13L2 2Z" fill="#c6ccdb" transform="rotate(${i*360/7})"/>`).join('')}
    <circle r="5" fill="#3c4656" stroke="#a8afbb" stroke-width="1.5"/><circle r="2" fill="#ced2de"/></g>`;
}

function car(item,id) {
  const {color} = item;
  const budget=item.id==='zip', hatch=item.id==='metro', suv=item.id==='trail', racer=item.id==='wave', gt=item.id==='corsa'||racer;
  const roof = gt ? 77 : suv ? 42 : hatch ? 50 : 56;
  const radius = budget ? 20 : suv||gt ? 26 : 23;
  const back = hatch||budget||suv ? 55 : gt ? 106 : 92;
  const shade='url(#'+id+'coat)';
  const belt = gt ? 104 : 94;
  return `<defs>
    ${grad(id+'coat',['#f0f9fc',color,color,'#233342',color,'#273349'])}
    ${grad(id+'glass',['#aabfc9','#354453','#081826'],'x2=".6" y2="1"')}
    ${grad(id+'room',['#192233','#395065','#778b9c','#202c3a'])}
  </defs>
  <rect width="360" height="180" fill="url(#${id}room)"/>
  <path d="M-10 115L76 -5H85L-2 115M42 115L132 -5H165L77 115M230 115L315 -5H350L265 115" fill="#d5ecff" opacity=".12"/>
  <path d="M0 114H360M0 117H360" stroke="#fff" stroke-opacity=".4"/>
  <ellipse cx="187" cy="148" rx="157" ry="12" fill="#101426" opacity=".6"/>
  <g transform="${budget?'translate(38 18) scale(.8 .88)':hatch?'translate(19 7) scale(.9 .96)':''}">
  <path d="M25 ${belt+5} L${back} ${roof+8} Q${back+7} ${roof-2} ${back+34} ${roof-2}L177 ${roof-2}
    Q196 ${roof-1} 245 ${belt-2} L304 ${belt+6}L333 ${belt+15}L338 133L324 142L38 142L21 130Z" fill="${shade}" stroke="#111923" stroke-width="2"/>
  <path d="M${back-10} ${belt-4}L${back+7} ${roof+6}L136 ${roof+4}L141 ${belt-4}Z M143 ${roof+4}H177Q193 ${roof+6} 232 ${belt-4}H151Z" fill="url(#${id}glass)" stroke="#0f1822" stroke-width="3"/>
  <path d="M${back+10} ${roof+6}L132 ${roof+6}L99 ${belt-8}H${back}Z M153 ${roof+6}L180 ${roof+6}L165 ${belt-8}H149Z" fill="white" opacity=".17"/>
  <path d="M24 ${belt+5}L242 ${belt-1}L316 ${belt+10}L235 ${belt+5}L88 ${belt+12}Z" fill="#fff" opacity=".52"/>
  <path d="M102 129L235 112L207 134L112 134Z" fill="#111f2e" opacity=".55"/>
  <path d="M106 138L230 134L232 139H106Z" fill="${color}"/>
  <path d="M24 134L52 136H303L336 132V141H28Z" fill="#1e2431"/>
  <path d="M298 ${belt+7}L332 ${belt+14}L335 ${belt+22}L306 ${belt+19}Z" fill="#e9faff" stroke="#32424a" stroke-width="1.8"/>
  <path d="M308 127L337 122V132L306 134Z" fill="#172533"/>
  <path d="M24 ${belt+6}L59 ${belt+6}L49 ${belt+14}L24 ${belt+16}Z" fill="#fc453d" stroke="#622530" stroke-width="1.5"/>
  ${!gt?`<path d="M143 ${belt-1}V134M223 ${belt}L218 131M88 ${belt-1}L96 115M107 ${belt+7}H121M161 ${belt+7}H176" stroke="#0b1c28" stroke-width="1.6" opacity=".65"/>`:
    '<path d="M180 110L257 103L224 130H207L223 112Z" fill="#141d24"/>'}
  <path d="M222 ${belt}L213 ${belt-10}H227L236 ${belt}Z" fill="${shade}" stroke="#0a1125" stroke-width="1.5"/>
  ${racer?'<path d="M30 98L38 88H18V84H77V88H50L49 99Z" fill="#131d24"/>':''}
  ${suv?'<path d="M64 40L68 34H165L172 40" fill="none" stroke="#24262f" stroke-width="5"/>':''}
  ${[78,272].map(x=>`<circle cx="${x}" cy="${155-radius}" r="${radius+3}" fill="#151721"/>${wheel(x,155-radius,radius)}`).join('')}
  </g>`;
}

function home(item,id) {
  const modern=['penthouse','villa','near-base'].includes(item.id);
  const city = !['country','estate','villa'].includes(item.id);
  const wide = item.id==='estate'||item.id==='villa';
  const levels = ({room:4,lease:2,temporary:3,penthouse:5,'own-home':3,'near-base':2})[item.id] || 2;
  const windows = wide ? 7 : modern ? 3 : item.id==='room'?5:4;
  const w = wide?226:modern?156:item.id==='room'?132:168;
  const h = Math.min(128,levels*35);
  const unit = h/levels;
  const ww = (w-14)/windows;
  const panel = modern?'#e7e7e0':item.id==='country'?'#c37845':item.id==='lease'?'#ecac81':'#d9b793';
  const sky = city?['#357eb0','#a0d4de','#ffdaa8']:['#415292','#f5a589','#ffdd98'];
  const tree = (x,y,k) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 0V-31" stroke="#4e413d" stroke-width="4"/><ellipse fill="#1e5352" cy="-40" rx="15" ry="31"/><ellipse fill="#40786a" cy="-45" cx="-5" rx="11" ry="26"/></g>`;
  return `<defs>${grad(id+'sky',sky)}${grad(id+'grass',['#75977a','#245561'])}</defs>
    <rect width="360" height="180" fill="url(#${id}sky)"/>
    <circle cx="293" cy="43" r="26" fill="#ffefc3" opacity=".86"/>
    ${city? Array.from({length:15},(_,i)=>`<rect x="${i*26-14}" y="${71+i*19%45}" width="27" height="80" fill="${i%2?'#577e98':'#5f8aa2'}" opacity=".65"/>`).join('')
    :'<path d="M0 80L40 100L80 57L146 77L224 99L257 79L305 95L360 57V156H0Z" fill="#8a7487"/>'}
    <rect y="136" width="360" height="44" fill="url(#${id}grass)"/>
    ${tree(29,150,.9)}${tree(338,145,1.3)}
    <g transform="translate(${155-w/2} ${147-h})">
      <path d="M0 0L50 -8H${w+50}L${w} 0Z" fill="#4f5363"/>
      <path d="M${w} 0L${w+50} -8V${h-9}L${w} ${h}Z" fill="#755f55"/>
      <rect width="${w}" height="${h}" fill="${panel}"/>
      ${!city&&!modern?`<path d="M-8 1L${w/2} -45L${w+8} 1Z" fill="#643e39"/><path d="M${w/2} -45L${w/2+51} -53L${w+58} -8L${w+8} 1Z" fill="#383c4b"/>`:''}
      ${Array.from({length:levels},(_,j)=>`<g transform="translate(0 ${unit*j})">
        <path d="M-4 0H${w+6}" stroke="#f6eee1" stroke-width="5"/>
        <path d="M${w} 0L${w+54} -8" stroke="#4a4543" stroke-width="5"/>
        ${Array.from({length:windows},(_,i)=>`<g transform="translate(${9+ww*i} 7)">
          <rect width="${ww-5}" height="${unit-11}" fill="${(i+j)%3===1?'#fff4c4':'#254a69'}"/>
          <path d="M0 0H${ww-6}L1 ${unit-13}Z" opacity=".25" fill="#ffffff"/>
          <path d="M${ww/2-3} 0V${unit-11}" stroke="#947d69" stroke-width="2"/></g>`).join('')}
        <path d="M${w+8} 5l30 -4v${unit-12}l-30 4Z" fill="#293d4d"/>
        ${modern? `<rect x="-7" y="${unit-11}" width="${w+14}" height="12" fill="#20354b" opacity=".7"/>`:''}</g>`).join('')}
      <rect x="${w/2-12}" y="${h-27}" width="24" height="27" fill="#38313a"/>
      <path d="M${w/2-14} ${h}l-37 33H${w/2+28}l-14 -33Z" fill="#e0c3a7"/>
    </g>
    ${tree(61,158,.68)}${tree(319,159,.78)}
    ${wide ? '<path d="M210 155H313L342 177H217Z" fill="#55cfc6" stroke="#fff" stroke-width="3"/>' : ''}`;
}

const designs = {
  cross:'M20 95L80 95V51H20 M50 50Q137 -4 162 44 M152 41L163 46 165 32',
  'weak-foot':'M21 77L55 103L137 32 M61 96L162 96 M152 85L162 96L152 107',
  distribution:'M23 95L89 85 155 28 M136 29L156 28L152 47 M92 67L77 46 M131 81L107 58',
  finishing:'M26 98V27H155V97 M44 54H140 M37 104L132 46 M111 45H134V65',
  charity:'M92 110C74 94 32 67 32 43A31 30 0 0 1 92 37A31 30 0 0 1 152 43C152 67 110 99 92 110Z',
  therapy:'M74 22H108V49H137V81H108V109H74V81H45V49H74Z',
  diet:'M93 41Q27 6 54 88Q68 124 93 111Q117 125 132 88Q155 14 93 41ZM93 37Q100 12 123 15',
  deal:'M47 48H135V97H47ZM72 48V32H110V48M47 64H135M83 64V73H98V64',
  loan:'M35 44H145L124 28M145 44L124 60M145 86H35L56 70M35 86L56 102',
  scout:'M115 73L145 103 M119 54A34 34 0 1 1 51 54A34 34 0 1 1 119 54',
};

function accessory(type,item,id) {
  const shade=({red:'#fe655a',lime:'#d4ff57',white:'#ffffff'})[item.id]||({lesson:'#249989',agent:'#6176ae',service:'#c2796c'})[type];
  const boots = `<path d="M80 56L103 62Q125 76 147 50Q181 82 227 91Q257 94 264 114L257 123L80 122Q66 104 80 56Z"
    fill="url(#${id}leather)" stroke="#131d2b" stroke-width="3"/>
    <path d="M97 70L155 99L218 99L155 108L95 96Z M87 125V140H104L109 125M134 125L137 139H152L155 125M201 125L206 137H220L225 125M233 125L238 139H250L253 125" fill="#1c2a3d"/>
    <path d="M78 120L220 124Q271 124 266 111" stroke="#c1ccdc" stroke-width="7" fill="none"/>
    <path d="M144 65L165 63M153 73L177 70M166 78L189 75M179 83L202 80" fill="none" stroke="#213145" stroke-width="4" stroke-linecap="round"/>`;
  return `<defs>${grad(id+'bg',[shade,'#112334'],'x2=".8" y2="1"')}${grad(id+'leather',['#fff',shade,shade,'#303552'])}</defs>
  <rect width="360" height="180" fill="url(#${id}bg)"/>
  <path d="M-30 175L105 -10H180L40 175M242 186L380 -10" stroke="white" fill="none" stroke-width="32" opacity=".08"/>
  ${type==='boots' ? '<ellipse cx="170" cy="141" rx="101" ry="9" fill="#101b29" opacity=".5"/>'+boots:
    `<g transform="translate(88 25)" stroke="#fff" fill="none" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="${designs[item.id]}"/></g>`}`;
}

export function productArt(type,item) {
  const id='display-'+(++seq);
  const artwork = type==='car' ? car(item,id) : type==='housing'?home(item,id) : accessory(type,item,id);
  return `<svg role="img" aria-label="${item.title}" class="store-art" width="360" height="180" viewBox="0 0 360 180">${artwork}</svg>`;
}
