// SVG layers share the mascot's 160 × 178 coordinate system.
const ink="#26233c", gold="#ffce58", ivory="#fff6db", coral="#ff6576";
export const fabrics=[
  ["#d83751","#faac46"],["#285aa0","#ffeed5"],["#f9bc49","#ff8d52"],["#fef9ee","#3d57a1"],["#558ac7","#afdef7"],
  ["#294886","#67dcd2"],["#6244a5",gold],["#ad2841",gold],["#393550",ivory],["#ffca3e","#ff832b"],
  ["#f5e0bc","#42986e"],["#e8f4ff","#4974b7"],["#177b89","#ffc85d"],["#46327c","#c49cff"],
] as const;

function Star({x,y,size=1}:{x:number;y:number;size?:number}){
  return <path transform={"translate("+x+" "+y+") scale("+size+")"} fill={gold} stroke="none" d="M0 -10L3 -3L10 -3L5 2L6 9L0 5L-6 9L-5 2L-10 -3L-3 -3Z"/>;
}
export function Tailoring({id}:{id:number}){
  const trim=fabrics[id][1];
  switch(id){
    case 12:return <g strokeWidth="3">
      <path fill="#0b445a" d="M53 109L71 114L64 156L49 153ZM107 109L89 114L96 156L111 153Z"/>
      <path stroke={gold} d="M61 122L57 144M99 122L103 144M48 148Q80 155 112 148"/>
      <path fill="#ff7459" d="M76 142Q64 129 83 119Q94 127 83 141L89 148L79 145L71 149Z"/>
      <path stroke={ivory} d="M75 131L85 134M29 125L42 118M118 118L131 125"/>
    </g>;
    case 13:return <g strokeWidth="3">
      <path fill="#292557" d="M39 100L121 100L106 121L80 136L54 121Z"/>
      <path fill="#9e70f0" d="M52 114L38 144L74 128L80 121L86 128L122 144L108 114Q80 126 52 114Z"/>
      <path stroke="#97ecff" d="M50 151Q80 138 99 147L111 151"/>
      <Star x={80} y={127}/><Star x={60} y={143} size={.57}/><Star x={101} y={139} size={.42}/>
    </g>;
    case 5:return <g strokeWidth="3">
      <path stroke={trim} d="M27 126Q34 114 43 126M31 129Q34 122 39 129M117 126Q126 114 133 126M121 129Q126 122 129 129M47 134Q56 118 65 134M95 134Q104 118 113 134" fill="none"/>
      <path fill={ivory} d="M50 107L78 141L89 137L65 107M110 107L81 140L68 138L95 107"/>
      <path fill={coral} d="M45 136Q80 141 115 136L116 150Q80 156 44 150Z"/>
      <path stroke={gold} d="M47 143Q80 148 113 143"/><circle cx="80" cy="145" r="6" fill={gold}/>
    </g>;
    case 6:return <g strokeWidth="3">
      <path fill="#342564" d="M49 115L34 102L126 102L111 115L80 133Z"/>
      <path stroke={trim} d="M77 123L65 153M83 123L95 153M44 147L58 143M116 147L102 143"/>
      <Star x={53} y={133} size={.7}/><Star x={107} y={133} size={.7}/>
      <path fill="#6bf0de" d="M80 116L89 125L80 136L71 125Z"/>
    </g>;
    case 7:return <g strokeWidth="3">
      <path fill={ink} d="M52 111L80 121L108 111L112 155H48Z"/>
      <path fill="#e84844" d="M25 129L29 116L49 108L53 134ZM135 129L131 116L111 108L107 134Z"/>
      <path stroke={trim} d="M31 122L46 119M129 122L114 119M56 130H104M56 140H104M56 150H104"/>
      <path fill={trim} d="M68 124H92V136L80 144L68 136Z"/><circle cx="80" cy="133" r="4" fill="#a42b40"/>
    </g>;
    case 8:return <g strokeWidth="3">
      <path fill={trim} d="M54 108L80 152L106 108Z"/><path fill="#66628d" d="M60 111L80 153L49 128L57 125L47 117ZM100 111L80 153L111 128L103 125L113 117Z"/>
      <path fill={coral} d="M80 122L66 116V132L80 126L94 132V116Z"/>
      <circle cx="80" cy="124" r="4" fill={gold}/><circle cx="80" cy="138" r="2.4" fill={ink}/>
      <path stroke={ivory} d="M100 140L109 138"/>
    </g>;
    case 9:return <g strokeWidth="3">
      <path fill={trim} d="M48 98Q23 128 66 127L80 118L94 127Q137 128 112 98Z"/>
      <path d="M70 126V155M38 119L32 126" stroke={ivory}/>
      <circle cx="56" cy="135" r="3" fill={trim}/><circle cx="56" cy="146" r="3" fill={trim}/>
      <path fill={ivory} d="M84 138Q80 127 91 127Q99 127 99 138L110 136Q110 151 94 151Q79 151 84 138Z"/>
      <path stroke={trim} d="M84 135H79"/><circle cx="90" cy="133" r="2" fill={ink} stroke="none"/>
    </g>;
    case 10:return <g strokeWidth="3">
      <path fill={trim} d="M57 111H66V124H94V111H103V124L114 152Q80 163 46 152L57 124Z"/>
      <path fill="#baefac" d="M80 149Q62 148 64 133Q77 132 80 149Q79 132 97 131Q96 148 80 149Z"/>
      <path d="M36 122L47 128M124 122L113 128" stroke={trim}/>
    </g>;
    case 11:return <g strokeWidth="3">
      <path fill={trim} d="M48 111Q80 125 112 111L104 125Q80 131 56 125Z"/>
      <rect x="59" y="129" width="42" height="21" rx="5" fill="#475279"/>
      <path d="M66 136H94" stroke="#8bf8ea"/><path d="M68 143H71" stroke={coral}/><path d="M78 143H88" stroke={gold}/>
      <path d="M33 119L44 126M127 119L116 126" stroke={coral} strokeWidth="6"/>
    </g>;
  }
  return null;
}

export function Headpiece({id}:{id:number}){
  switch(id){
    case 11:return <g>
      <path d="M80 40Q80 15 59 12M80 29L102 12"/>
      <path fill="#9ed64f" d="M79 28Q51 34 45 9Q70 2 79 28Z"/>
      <path fill="#46cdb0" d="M81 26Q84 1 116 6Q110 32 81 26Z"/>
      <path stroke="#418e65" strokeWidth="2.5" d="M61 18L72 23M88 21L102 14"/>
    </g>;
    case 12:return <g transform="rotate(15 108 35)" strokeWidth="3.5">
      <path fill={ivory} d="M79 33L82 6L99 19L118 19L132 6L137 34Q136 52 108 57Q79 52 79 33Z"/>
      <path stroke={coral} d="M87 32L98 37M129 32L118 37M108 24V30M85 40L92 43M131 40L124 43"/>
      <path d="M90 36L99 40M126 36L117 40M105 45L108 47L111 45"/>
      <circle cx="137" cy="44" r="5" fill={gold}/>
    </g>;
    case 5:return <g transform="translate(117 39)" strokeWidth="3">
      <path d="M3 4L16 18M10 -8L24 -20" stroke={gold} strokeWidth="6"/>
      {[0,72,144,216,288].map(angle=><path key={angle} transform={"rotate("+angle+")"} fill="#ff91b6" d="M0 3Q-20 -15 -5 -22L0 -18L5 -22Q20 -15 0 3Z"/>)}
      <circle r="7" fill={gold}/><circle cx="19" cy="21" r="4" fill={coral}/>
    </g>;
    case 6:return <g>
      <path fill="#46316e" d="M42 42L70 7Q74 2 86 6L119 17L95 20L115 44Z"/>
      <path fill="#b98dfc" d="M52 30L106 33L113 44H43Z"/>
      <path fill="#7650ad" d="M20 45Q83 30 141 46Q148 59 81 52Q12 58 20 45Z"/>
      <Star x={76} y={31}/>
    </g>;
    case 7:return <g>
      <path fill={ink} d="M36 44Q43 12 80 12Q117 12 124 44L145 58L116 54L105 46H55L44 54L15 58Z"/>
      <path fill="#db3c47" d="M42 46Q80 31 118 46L113 53Q80 42 47 53Z"/>
      <path fill={gold} d="M34 6L80 30L126 6L105 34L80 44L55 34Z"/>
      <circle cx="80" cy="34" r="8" fill="#f45443"/>
    </g>;
    case 8:return <g transform="rotate(-10 80 35)">
      <path strokeWidth="6" d="M76 17L82 8"/>
      <path fill="#e54662" d="M37 45Q10 16 76 15Q137 9 124 45Z"/>
      <rect x="37" y="39" width="87" height="12" rx="6" fill="#ac284c"/>
      <path stroke="#ffb79b" d="M45 31L56 26"/><Star x={105} y={31} size={.78}/>
    </g>;
    case 9:return <g>
      <path d="M19 72C12 -10 148 -10 141 72" stroke={ink} strokeWidth="15"/>
      <path d="M19 72C12 -10 148 -10 141 72" stroke="#53dbc9" strokeWidth="7"/>
      {[10,128].map(x=><g key={x}><rect x={x} y="54" width="22" height="40" rx="10" fill="#6860b5"/>
        <path d={"M"+(x+11)+" 68v12"} stroke="#8ef9e9"/></g>)}
    </g>;
    case 10:return <g fill={ivory}>
      <path d="M45 42Q18 13 56 14Q80 -8 104 14Q142 13 115 42Z"/>
      <path d="M62 28L66 43M98 28L94 43" strokeWidth="3"/>
      <rect x="44" y="36" width="72" height="16" rx="5" fill="#fff"/>
      <path stroke="#52a689" d="M54 44H106"/>
    </g>;
  }
  return null;
}

export function Spectacles({id}:{id:number}){
  if(id===8)return <g strokeWidth="3">
    <path d="M33 67L41 73H118L128 67"/>
    {[58,102].map(x=><g key={x} transform={"translate("+x+" 74)"}>
      <path fill="#ff709e" d="M-9 -9Q-7 -25 6 -15Q20 -19 17 -5Q26 6 13 10Q6 24 -3 14Q-18 19 -16 6Q-27 -7 -9 -9Z"/>
      <circle r="11" fill="#ffdd87"/><path stroke={ivory} d="M-5 2L0 -4"/>
    </g>)}
  </g>;
  if(id===9)return <g>
    <path fill="#593c8c" d="M31 61Q80 54 129 61L122 81Q120 94 94 86L80 78L66 86Q40 94 38 81Z"/>
    <path fill="#62ddd4" stroke="none" d="M37 65L77 61L54 84L43 82ZM104 63L121 65L106 84L90 78Z"/>
    <path stroke="#fff" strokeWidth="3" d="M48 74L55 66M56 78L61 73M105 74L112 67"/>
  </g>;
  if(id===7)return <g strokeWidth="3.5"><circle cx="102" cy="74" r="17" fill="#ccfaff" fillOpacity=".36"/>
    <circle cx="102" cy="74" r="14" stroke={gold} strokeWidth="3"/>
    <path d="M116 84Q137 91 116 110" stroke={ink} strokeWidth="5"/>
    <path d="M116 84Q137 91 116 110" stroke={gold} strokeWidth="3" strokeDasharray="2 4"/>
    <path d="M94 72L98 68" stroke="white"/></g>;
  return <g strokeWidth="4">
    <path d="M72 72H88M41 70L32 67M119 70L128 67"/>
    {id===5&&<path d="M58 59H102" strokeWidth="3"/>}
    {[58,102].map(x=><g key={x} transform={"translate("+x+" 74)"}>
      {id===4?<path fill={gold} d="M0 -20L7 -8L20 -5L11 5L12 18L0 12L-12 18L-11 5L-20 -5L-7 -8Z"/>:
        id===5?<path fill="#506299" d="M-17 -7Q-17 -14 0 -13Q20 -15 16 1Q13 19 -1 14Q-20 10 -17 -7Z"/>:
        <><rect x="-18" y="-12" width="36" height="25" rx="10" fill="#63e5f3"/><rect x="-12" y="-7" width="24" height="15" rx="6" fill="#358bbb" strokeWidth="2.5"/></>}
      <path d="M-7 2L-2 -4M0 5L4 0" stroke={ivory} strokeWidth="3"/>
    </g>)}
  </g>;
}
