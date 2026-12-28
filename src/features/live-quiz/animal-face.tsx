// Face layers share eye anchors with the glasses and a common forehead for the hats.
import type {ReactNode} from "react";
const ink="#26233c", ivory="#fff4df", rose="#f5848e";
export const furs=[
  "#ff9246","#fffaf2","#eaa363","#bc7650","#a39996","#d98146",
  "#ffc453","#ff9836","#9cc5e6","#ffcc68","#fffaf0","#b59ccd",
  "#384465","#e0eff1","#ae7448","#65afcf","#ffc2cd","#95cf76",
  "#eba054","#eebd82","#95d657","#ffa4ae","#fff3da","#9eafcc"
];

function Pair({children}:{children:ReactNode}){
  return <>{children}<g transform="translate(160 0) scale(-1 1)">{children}</g></>;
}
function Ears({n,color}:{n:number;color:string}){
  const pointed=[6,10,11,16,24].includes(n);
  if(pointed)return <Pair>
    <path fill={n===10?ink:color} d={n===6?"M23 69Q8 10 21 12Q54 22 66 46Z":"M27 65Q15 7 34 19L66 43Z"}/>
    <path stroke="none" fill={n===10?ivory:"#ffbaa1"} d={n===6?"M29 55L23 24Q40 30 48 45Z":"M34 51L32 29L53 44Z"}/>
    {n===6&&<path fill={ink} d="M17 33Q9 4 28 16L40 22Z"/>}
  </Pair>;
  if(n===8||n===15)return <Pair>
    <path stroke={n===8?"#814933":"#ad6629"} strokeWidth="8" d={n===8?"M59 39Q38 23 46 9M45 25L30 17":"M59 41L53 17"}/>
    {n===15&&<circle cx="53" cy="15" r="8" fill="#964d2b"/>}
    <path fill={color} d="M48 64Q10 62 9 29Q36 26 57 48Z"/><path fill="#f68875" stroke="none" d="M44 54Q23 52 18 38Q30 39 44 54Z"/>
  </Pair>;
  if(n===14)return <Pair>
    <path fill={color} d="M51 52C1 -7 -15 113 32 99L52 86Z"/>
    <path fill="#ef9faf" stroke="none" d="M39 56C11 28 4 100 37 84Z"/>
  </Pair>;
  if(n===16)return null;
  if(n===22)return <Pair><g stroke="#d45276" strokeWidth="8">
    <path d="M39 66L17 41M35 74L8 68M33 84L15 101"/>
    <path strokeWidth="5" d="M22 48L23 37M21 68L14 59M23 93L12 92"/>
  </g></Pair>;
  if(n===21)return <path fill={color} d="M51 41Q70 9 96 11L90 41Z"/>;
  if(n===27||n===28)return <Pair>
    <path fill={n===27?rose:"#c58b67"} d="M51 47Q17 7 14 45Q10 68 41 61Z"/>
    {n===27&&<path fill="#ffb6bf" d="M18 54L35 38Q37 23 48 39L56 54Z"/>}
  </Pair>;
  if(n===26)return <Pair><circle cx="45" cy="47" r="23" fill={color}/></Pair>;
  if([18,19,23].includes(n))return null;
  return <Pair>
    <circle cx={n===29?27:39} cy={n===29?56:43} r={n===29?24:n===7?22:16} fill={n===7?ink:color}/>
    <circle cx={n===29?27:39} cy={n===29?56:43} r={n===29?14:9} fill={n===7?"#584766":n===13?ivory:"#ef9a92"} stroke="none"/>
  </Pair>;
}

function Markings({n}:{n:number}){
  switch(n){
    case 6:case 24:return <g stroke="none" fill={ivory}>
      <path d="M26 72Q39 68 65 85Q80 74 95 85Q121 68 134 72Q132 111 80 114Q28 111 26 72Z"/>
      <Pair><ellipse cx="55" cy="59" rx="8" ry="4" transform="rotate(10 55 59)"/></Pair>
    </g>;
    case 7:return <Pair><ellipse cx="56" cy="74" rx="16" ry="20" fill="#494259" stroke="none" transform="rotate(25 56 74)"/></Pair>;
    case 8:return <Pair><path fill={ivory} stroke="none" d="M38 62Q60 40 73 36L68 58Z"/>
      <circle cx="36" cy="74" r="4" fill={ivory} stroke="none"/></Pair>;
    case 10:return <Pair><path fill="#50475a" stroke={ivory} strokeWidth="4" d="M28 66Q57 43 74 71Q75 94 39 91L29 83Z"/></Pair>;
    case 11:return <g stroke="none"><Pair>
      <circle cx="48" cy="91" r="18" fill={ivory}/><path fill="#945136" d="M45 41L65 35L60 58Z"/>
    </Pair><path d="M74 34H86L84 82H76Z" fill="#ffd4a3"/></g>;
    case 13:case 16:return <g fill={ink} stroke="none">
      <path d="M71 34H89L80 57Z"/>
      <Pair><path d="M47 40L58 36L63 55ZM27 65L44 70L26 76ZM29 87L47 86L36 96Z"/></Pair>
    </g>;
    case 15:return <Pair><path fill="#b96b37" stroke="none" d="M33 62L47 46L53 51L48 60ZM29 81L42 76L44 85L34 92ZM56 38L70 34L72 47L62 52Z"/></Pair>;
    case 18:return <path fill="#fffcf4" stroke="none" d="M80 60C54 22 14 85 47 101Q80 124 113 101C146 85 106 22 80 60Z"/>;
    case 20:case 25:return <g stroke="none" fill="#ffebcc">
      <path d="M28 80Q39 51 64 58Q80 65 96 58Q121 51 132 80L118 102Q80 122 42 102Z"/>
      {n===25&&<path d="M70 35H90L85 62H75Z"/>}
    </g>;
    case 21:return <g><path d="M26 79Q80 71 134 79Q120 117 80 114Q40 117 26 79Z" fill={ivory} stroke="none"/>
      <Pair><path d="M33 66L31 74M40 68L38 74" strokeWidth="2.7"/></Pair></g>;
    case 23:return <g fill="#579761" stroke="none"><path d="M65 40L80 35L95 40L89 54H71Z"/>
      <Pair><circle cx="52" cy="52" r="5"/><circle cx="39" cy="61" r="3"/></Pair></g>;
    case 26:return <Pair><circle cx="58" cy="74" r="13" stroke="none" fill="white"/></Pair>;
    case 28:return <ellipse cx="80" cy="80" rx="39" ry="31" fill="#c89371" stroke="none"/>;
    default:return null;
  }
}
function Snout({n}:{n:number}){
  if(n===14)return <path d="M71 82Q69 107 85 104Q102 104 95 92L88 96L87 82M73 89H80" fill="#87afd1" strokeWidth="3.5"/>;
  if(n===17||n===27)return <g>
    <ellipse cx="80" cy="93" rx={n===17?35:18} ry="14" fill={n===17?"#dfc6ec":"#f97b8a"} strokeWidth="3.3"/>
    <Pair><ellipse cx={n===17?61:74} cy="92" rx="3" ry="5" stroke="none" fill={ink}/></Pair>
  </g>;
  if(n===18)return <path fill="#ffac30" d="M66 83Q80 73 94 83L80 94Z" strokeWidth="3.4"/>;
  if(n===21)return <g><path d="M59 83Q80 106 101 83Q81 89 59 83Z" fill={ivory} strokeWidth="3"/>
    <path d="M65 85L68 92L73 87M87 87L92 92L95 85" strokeWidth="2" fill="white"/></g>;
  if(n===22||n===23||n===26)return <g strokeWidth="3.5">
    <path d="M66 86Q80 98 94 86"/>
    {n===26&&<path d="M76 80V81M84 80V81"/>}
  </g>;
  if(n===29)return <ellipse cx="80" cy="83" rx="10" ry="13" stroke="none" fill={ink}/>;
  return <>
    {![6,10,11,24,25,28].includes(n)&&<ellipse cx="80" cy="92" rx="22" ry="14" stroke="none" fill={ivory}/>}
    {(n===11||n===25)&&<path d="M73 92V101H87V92M80 95V101" strokeWidth="2" fill="white"/>}
    <path d="M73 83Q80 79 87 83Q80 94 73 83Z" fill={n===25?rose:ink} strokeWidth="2"/>
    <path d="M68 89Q74 97 80 88Q86 97 92 89" strokeWidth="3"/>
    {(n===13||n===19||n===20)&&<Pair><path d="M56 89L39 86M57 94L42 99" strokeWidth="2.5"/></Pair>}
  </>;
}
export function AnimalFace({id:n}:{id:number}){
  const color=furs[n-6];
  const eyes=[58,102];
  return <>
    {n===12&&<path fill="#c85b32" d="M39 110Q5 112 17 84Q-8 66 16 48Q8 16 42 24Q57 1 80 18Q108 3 119 24Q154 18 144 48Q168 64 144 84Q154 112 120 110Q100 135 80 114Q59 136 39 110Z"/>}
    <Ears n={n} color={color}/>
    <path fill={color} d={n===6||n===10?"M80 31Q124 31 137 75L143 88Q99 116 80 116Q61 116 17 88L23 75Q36 31 80 31Z":
      n===26?"M80 36Q132 30 136 75Q144 116 80 116Q16 116 24 75Q28 30 80 36Z":
      "M80 31C117 31 137 50 137 78Q137 116 80 116Q23 116 23 78C23 50 43 31 80 31Z"}/>
    <Markings n={n}/>
    {n===28&&<path fill={ivory} strokeWidth="3" d="M32 62Q13 49 36 40Q32 21 57 28Q71 9 88 26Q117 15 121 38Q146 43 128 62Q111 51 97 60Q79 45 65 60Q45 51 32 62Z"/>}
    <g stroke="none">{eyes.map(x=><g key={x}>
      <ellipse cx={x} cy="74" rx="5.6" ry="8" fill={ink}/><circle cx={x+1} cy="71" r="2.1" fill="white"/>
      <ellipse cx={x+(x<80?-10:10)} cy="86" rx="7" ry="4" fill={rose} opacity=".86"/>
    </g>)}</g>
    <Snout n={n}/>
  </>;
}
