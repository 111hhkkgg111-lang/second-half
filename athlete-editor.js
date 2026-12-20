// Original layered portrait. The same kit, face and body editor feed the club,
// match programme, social profile and character preview. No network requests.
const validColour = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
const tint = (hex, light) => '#' + hex.slice(1).match(/../g).map(pair => {
  const component = parseInt(pair,16);
  return Math.round(component + (light > 0 ? 255 - component : component) * light).toString(16).padStart(2,'0');
}).join('');
const haircuts = [
  'M106 47L103 27 109 15 106 11 124 12 121 8 147 11 159 17 166 32 164 49 159 47 153 53 150 34 145 29 118 26 111 33 109 47Z',
  'M105 48L103 38Q95 37 98 29Q90 21 101 17Q99 7 110 9Q116 1 124 7Q134 0 142 6Q152 3 154 10Q164 6 165 17Q174 20 169 29Q173 35 165 39L163 47 156 44 153 53 149 34Q140 36 137 31Q129 38 122 31Q110 36 110 32L108 48Z',
  'M105 50L99 27 90 23 105 19 96 10Q121 11 142 3L136 9Q169 6 167 36L161 52 156 45 153 52 149 28Q137 39 115 42L125 34Q113 37 109 34L108 48Z',
  'M105 49Q93 10 135 12Q172 13 164 48L159 44 153 50 151 33 144 26 115 24 108 31 108 48Z',
  'M107 48Q94 11 133 11L155 17Q165 2 176 17Q184 30 167 33L161 54 156 43 154 51 149 36Q135 34 118 22L110 31 109 47Z'
];
let serial = 0;
export function athlete(player = {}, team = {}, view = 'full') {
  const id = 'a'+(++serial);
  const skin = validColour(player.skin, ['#c97e56','#78432c','#dc9160'][Number(player.appearance)] || '#cb825b');
  const hair = validColour(player.hairColor, '#24212a');
  const cloth = validColour(team.color, '#2963cf');
  const trim = validColour(team.secondary, '#d0ff64');
  const ink = parseInt(cloth.slice(1,3),16)*.3+parseInt(cloth.slice(3,5),16)*.59+parseInt(cloth.slice(5),16)*.11>172?'#172136':'#ffffff';
  const boots = validColour(({white:'#f7faff',lime:'#d4ff52',red:'#ff4e3e'})[player.bootStyle] || player.bootColor,'#192b49');
  const shade=tint(skin,-.28), glow=tint(skin,.32), dark=tint(cloth,-.51), shine=tint(cloth,.31);
  const size=({slim:.925,strong:1.074})[player.build]||1;
  const scale=Math.max(.84,Math.min(1,(Number(player.height)||181)/202));
  const girth=size*Math.max(.96,Math.min(1.06,1+((Number(player.weight)||74)-74)*.002));
  const num=Math.min(99,Math.max(1,Number(player.number)||17));
  const crop={full:'0 -3 270 553',bust:'15 -3 240 255',head:'64 0 132 132',kit:'10 72 250 270'}[view] || '0 0 270 550';
  const haircut=Number(player.hair)||0;
  const bootPair=[0,1].map(side=>`<g transform="${side?'translate(270 -1) scale(-1 1)':''}">
    <path d="M75 310L129 316 115 367 107 390 103 395 74 395 77 376Z" fill="url(#${id}s)"/>
    <path d="M77 317L127 321 111 373 100 380 94 369 82 356 88 365 78 365Z" fill="${shade}"/>
    <path d="M82 372L97 379 89 390 76 386Z" fill="${glow}" opacity=".72"/>
    <path d="M74 391L108 394 104 439 95 467 94 495 60 495 68 454 65 425Z" fill="url(#${id}c)" stroke="${dark}"/>
    <path d="M72 395L108 398M71 401L107 404" stroke="${trim}" stroke-width="2.7"/>
    <path d="M67 427L78 417 71 450 72 472 63 478Z" fill="${shine}" opacity=".7"/>
    <path d="M105 405L94 432 80 436 91 436 81 466 80 487 95 485Z" fill="${dark}"/>
    <path d="M63 481L79 489 90 487 97 515 91 523 29 531Q21 522 35 514L54 502Z" fill="${boots}" stroke="#111a2b" stroke-width="2"/>
    <path d="M29 528L62 520 80 520 96 512 93 522 83 524 82 529 77 530 75 525 50 528 48 533 43 533 42 530 32 532Z" fill="#121a28"/>
    <path d="M49 508L59 492 76 487 63 502ZM56 515L83 496 74 508Z" fill="${tint(boots,.53)}"/>
    <path d="M47 511L61 512M50 507L64 508M54 503L68 504" stroke="#edf9ff" stroke-width="2"/>
    <path d="M26 522Q32 515 42 513" fill="none" stroke="#d3fbff" stroke-width="3"/>
  </g>`).join('');
  const arms=[0,1].map(side=>`<g transform="${side?'translate(270 0) scale(-1 1)':''}">
    <path d="M50 145L87 152 66 214 39 279 17 272 33 212Z" fill="${player.accessory==='sleeve'?dark:'url(#'+id+'s)'}"/>
    <path d="M49 161L76 174 60 209 39 215 54 202 45 200Z" fill="#240e1e" opacity=".38"/>
    <path d="M76 171L69 206 57 214 37 275 30 272 41 240 46 215 59 203Z" fill="#200f21" opacity=".32"/>
    <path d="M50 159L36 210 37 217 21 269" stroke="#acf4ff" fill="none" stroke-width="${side?3:1.5}"/>
    <path d="M21 266L38 272 42 290 39 304 35 301 32 291 29 296 30 314 20 313 11 301 10 282Z" fill="${player.accessory==='gloves'?'#19202e':shade}"/>
    <path d="M21 270L33 277 30 289 23 296 22 310 15 299 14 287Z" fill="${player.accessory==='gloves'?dark:skin}"/>
    ${player.accessory==='tape'?'<path d="M19 261L42 267 37 281 15 275Z" fill="#eff3ef"/><path d="M17 267L40 273" stroke="#a2bcce" stroke-width="2"/>':''}
  </g>`).join('');
  return `<svg class="athlete-art athlete-${view}" viewBox="${crop}" role="img" aria-label="Форма и внешность футболиста">
  <defs>
    <linearGradient id="${id}s"><stop stop-color="${glow}"/><stop offset=".37" stop-color="${skin}"/><stop offset="1" stop-color="${shade}"/></linearGradient>
    <linearGradient id="${id}c" x2="95%" y2="35%"><stop stop-color="${shine}"/><stop offset=".45" stop-color="${cloth}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
    <linearGradient id="${id}n" x2="80%" y2="65%"><stop stop-color="#324865"/><stop offset="1" stop-color="#0b1629"/></linearGradient>
    <pattern id="${id}r" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-16)"><rect width="3" height="7" fill="#fff" opacity=".055"/></pattern>
  </defs>
  <g transform="translate(135 530) scale(${Math.min(1.08,girth)} ${view==='full'?scale:1}) translate(-135 -530)">
    <ellipse cx="135" cy="525" rx="119" ry="12" fill="#050914" opacity=".55"/>
    ${bootPair}
    <path d="M84 238L184 238 202 330 149 342 133 305 120 343 68 332Z" fill="url(#${id}n)" stroke="#0f2030" stroke-width="2"/>
    <path d="M92 264L105 268 78 318 84 295 75 301ZM166 268L188 288 168 283 184 310Z" fill="#4a6486" opacity=".52"/>
    <path d="M83 250L188 247 174 270 122 267 97 278Z M125 288L158 275 137 292 130 317Z" fill="#050d1e" opacity=".61"/>
    <path d="M86 254L71 328M184 251L200 327" stroke="${trim}" stroke-width="4"/>
    <path d="M68 328L119 339M149 338L201 326" stroke="${cloth}" stroke-width="5"/>
    <text x="169" y="323" text-anchor="middle" fill="#f3f6ff" font-family="system-ui" font-size="21" font-weight="900">${num}</text>
    ${arms}
    <path d="M109 82L73 93Q54 98 49 116L37 156 74 168 81 157 83 208 74 246 83 259Q139 271 193 253L195 234 189 218 191 152 198 165 236 153 223 107Q218 98 197 94L160 81Z" fill="url(#${id}c)" stroke="${dark}" stroke-width="2"/>
    <path d="M85 105L105 90 173 91 197 116 188 209 193 251 78 249 85 211Z" fill="url(#${id}r)"/>
    <path d="M38 151L76 161M197 159L235 147" stroke="${trim}" stroke-width="6"/>
    <path d="M49 119L63 102 112 83M163 84L212 102 224 118" fill="none" stroke="${trim}" stroke-width="5"/>
    <path d="M58 120L70 108 108 91M177 98L209 110 221 123" fill="none" stroke="${trim}" stroke-width="2"/>
    <path d="M69 105L92 102 70 123 61 149 62 130 51 144ZM88 130L111 112 137 120 126 116 98 125 86 165Z" fill="#fff" opacity=".15"/>
    <path d="M73 160L82 140 86 170 107 184 88 181 100 214 79 242 83 194Z M185 124L192 149 185 147 192 155 189 218 195 237 175 225 154 232 173 216 163 197 179 170 172 174Z M82 253L122 233 100 251 132 247 159 240 152 251 190 243 191 255 150 262 93 258Z" fill="${dark}" opacity=".84"/>
    <path d="M86 215L123 221 106 224 124 228 97 223ZM141 163L178 144 160 161Z" fill="${shine}" opacity=".51"/>
    <path d="M110 76L109 60 159 56 160 84 151 101 132 110 115 97Z" fill="${shade}"/>
    <path d="M105 85Q111 106 133 111Q161 99 164 83" fill="none" stroke="${trim}" stroke-width="7"/>
    <path d="M110 86L127 100 150 82 130 82Z" fill="#331b25" opacity=".61"/>
    <path d="M98 134L112 128 111 135 97 141ZM99 142L113 137 110 141 98 146Z" fill="${ink}"/>
    <path d="M153 129L163 126 173 129 171 142 163 148 155 142Z" fill="${trim}" stroke="${ink}" stroke-width="1.5"/>
    <path d="M157 135H169M159 139H167" stroke="${dark}" stroke-width="2"/>
    <text x="133" y="192" text-anchor="middle" font-family="system-ui" font-size="39" font-weight="920" fill="${ink}">${num}</text>
    <path d="M216 103L222 114 233 147M191 161L191 215 194 230M198 317L191 280" stroke="#abe8ff" stroke-width="3" fill="none"/>
    <g transform="rotate(-4 133 56)">
      <path d="M108 41Q99 38 102 51L108 60 112 59 117 74 126 82 140 81 157 66 160 58Q166 56 168 44L162 39 162 25 134 14 109 23Z" fill="url(#${id}s)"/>
      <path d="M109 46L114 31 142 31 147 41 139 51 147 58 133 63 113 55Z" fill="${tint(skin,.09)}"/>
      <path d="M125 46L123 59 129 61 131 58 127 56Z M136 50L147 43 152 58 142 68 146 59Z" fill="${shade}"/>
      <path d="M108 47L119 49 118 53 114 51ZM131 49L145 45 140 51 134 52Z" fill="#fff3df"/>
      <path d="M111 44L120 46M131 46L142 42 146 43" fill="none" stroke="#332028" stroke-width="3" stroke-linecap="round"/>
      <g fill="#22192b"><circle cx="115" cy="50" r="2.3"/><circle cx="136" cy="49" r="2.6"/></g>
      <path d="M118 66Q127 64 137 65L127 68Z" fill="#67372f"/>
      <path d="M124 70L131 69" stroke="${glow}" stroke-linecap="round" stroke-width="2"/>
      ${player.beard>0?`<path d="M110 50L118 65Q130 60 137 63L151 53 154 45 157 65 142 82 124 84 113 74ZM118 67L124 74 132 74 138 67 128 65Z" fill-rule="evenodd" fill="${hair}" opacity="${player.beard>1?.94:.38}"/>`:''}
      <path d="${haircuts[haircut]||haircuts[0]}" fill="${hair}" opacity="${haircut===3?.61:1}"/>
      ${haircut===3?'':`<path d="M104 24L117 15 141 12 127 18 141 18 112 24Z" fill="${tint(hair,.24)}"/>`}
      <path d="M147 13L161 21 165 36M164 47L162 54" fill="none" stroke="#bce8ff" stroke-width="2" opacity=".84"/>
    </g>
  </g>
  </svg>`;
}
