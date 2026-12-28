import {memo} from "react";
import {AnimalFace,furs} from "./animal-face";
import {fabrics,Headpiece,Spectacles,Tailoring} from "./collection";
import {decode} from "./outfit";

const ink="#26233c";
const cream="#fff4d9";
const palette=["#ffb45d","#fff5ef","#ffe088","#ff8066","#ff9db7","#85c6f0",...furs];
function Face({id}:{id:number}){
  const color=palette[id];
  return <>
    {id===0&&<g fill={color}>
      <path d="M27 68Q17 15 34 19Q52 23 66 37H103Q135 7 137 33L133 71Z"/>
      <path fill="#ed7376" strokeWidth="2.5" d="M35 52L33 32L48 42M111 42L126 32L124 54"/>
    </g>}
    {id===1&&<g fill={color}>
      <path d="M41 48C17 -7 57 -11 68 44M93 43C101 -9 141 -5 118 52"/>
      <path stroke="#f790a6" strokeWidth="7" d="M47 19L54 40M113 19L106 38"/>
    </g>}
    {id===2&&<path fill={color} d="M62 42C34 0 68 23 74 28C66 1 105 2 91 36Z"/>}
    {id===3&&<path fill="#ffb255" d="M38 93Q-2 118 9 80Q-1 41 40 65M120 93Q161 118 151 80Q161 41 120 65M57 43L72 15L84 25L96 18L105 43"/>}
    {id===4&&<path fill={color} d="M80 112C43 145 12 114 33 92Q-6 84 10 57Q15 44 43 45C29 11 65 5 80 20C102 3 129 21 117 44Q156 40 153 71Q152 87 127 94C148 127 101 141 80 112Z"/>}
    {id===5?<g>
      <path fill={color} d="M52 38Q57 27 67 27H94Q103 27 109 39L139 86Q150 115 80 115Q10 115 21 86Z"/>
      <path fill="#fff" strokeWidth="3" d="M40 57L52 38Q57 27 67 27H94Q103 27 109 39L121 57L104 52L96 61L83 51L69 62L57 51Z"/>
    </g>:<g>
      <path fill={id===4?"#ffedb2":color} d={id===4?
        "M80 36C136 36 145 114 80 114S24 36 80 36Z":
        "M80 31C117 31 137 50 137 78Q137 116 80 116Q23 116 23 78C23 50 43 31 80 31Z"}/>
      {id===0&&<><path fill={cream} stroke="none" d="M35 94Q30 82 53 77Q68 76 73 58Q80 45 87 58Q92 76 107 77Q130 82 125 94Q115 113 80 113Q45 113 35 94"/>
        <path stroke="#c36a30" strokeWidth="5" d="M32 75L43 78M33 87L42 86M128 75L117 78M127 87L118 86"/></>}
      {id===3&&<path fill={cream} stroke="none" d="M34 93Q80 67 126 93Q115 113 80 113Q45 113 34 93"/>}
    </g>}
    <g stroke="none" fill="#f3758b"><ellipse cx="47" cy="88" rx="8" ry="4.5"/><ellipse cx="113" cy="88" rx="8" ry="4.5"/></g>
    <g fill={ink} stroke="none">{[58,102].map(x=><g key={x}>
      <ellipse cx={x} cy="75" rx="5.7" ry="8.7"/><circle cx={x+1} cy="71" r="2.2" fill="white"/>
    </g>)}</g>
    {id===2?<path fill="#ff944b" strokeWidth="3" d="M68 87Q80 75 92 87Q80 101 68 87Z"/>:
      id===3?<ellipse cx="80" cy="88" rx="6" ry="5" fill="#fa7775" strokeWidth="3"/>:
      <g strokeWidth="3.4" fill="none"><path d="M68 87Q73 95 80 87Q87 95 92 87"/>{id<2&&<path d="M77 84L80 87L83 84Z" fill={ink}/>}</g>}
  </>;
}

function Jacket({id,fur}:{id:number;fur:string}){
  const [jacket,lapel]=fabrics[id];
  return <>
    <path d="M49 143Q33 167 58 170Q68 170 69 153M110 143Q127 167 102 170Q92 170 91 153" fill={fur}/>
    <path fill={ink} d="M45 151L112 151L103 161H56Z"/>
    <path fill={jacket} d="M48 105Q15 124 25 140Q30 147 46 140L43 152Q80 163 117 152L114 140Q130 147 135 140Q145 124 112 105Z"/>
    <path fill={fur} d="M43 133Q28 121 24 138Q32 152 43 140ZM117 133Q132 121 136 138Q128 152 117 140Z"/>
    <path fill="none" strokeWidth="3" d="M48 123L46 141M112 123L114 141"/>
    {id===0&&<g fill={lapel} strokeWidth="3"><path d="M52 109L82 142L94 139L67 108M107 109L78 143L66 139L93 108"/><path d="M46 138H114V149H46Z"/><path fill="#fef1cf" d="M80 143L69 137V152L80 146L91 152V137Z"/></g>}
    {id===1&&<g fill={lapel} strokeWidth="3"><path d="M48 107L45 132L23 127Q29 113 48 107M112 107L115 132L137 127Q131 113 112 107"/><path d="M80 116V156M45 146Q80 153 115 146" stroke={lapel}/><path d="M93 124V137M102 124V137M94 130H101" stroke="white"/></g>}
    {id===2&&<g strokeWidth="3"><path fill={lapel} d="M59 119Q80 136 101 119Q135 111 114 98H46Q25 111 59 119Z"/><path d="M71 122V134M89 122V134M60 144L67 138H93L100 144" fill="none"/></g>}
    {id===3&&<g strokeWidth="3"><path fill={lapel} d="M49 106L80 134L111 106Z"/><path fill="#fa5b65" d="M77 131L63 124V141L80 135L97 141V124Z"/></g>}
    {id>=5&&<Tailoring id={id}/>}
    {id===4&&<g strokeWidth="3"><path fill={lapel} d="M47 106L61 126L80 115L98 126L114 106Z"/><path fill="none" d="M80 117V155M53 132H69V142L61 145L53 142ZM91 132H107V142L99 145L91 142Z"/></g>}
  </>;
}

function Hat({id}:{id:number}){
  if(id>=5)return <Headpiece id={id}/>;
  switch(id){
    case 1:return <g transform="rotate(-9 80 42)">
      <path fill="#d93b53" d="M36 46Q39 10 80 10Q119 10 123 46Z"/>
      <path d="M70 12Q51 20 54 46" strokeWidth="3" fill="none"/>
      <path fill="#fa626f" d="M35 46Q93 35 126 43Q153 49 123 53L48 52Z"/>
      <path d="M77 23V35M89 23V35M78 29H88" stroke="white"/>
    </g>;
    case 2:return <g>
      <circle cx="81" cy="12" r="9" fill="#ffb848"/>
      <path fill="#644594" d="M37 43Q40 14 79 14Q119 14 123 43Z"/>
      <path stroke="#ad8be8" strokeWidth="3" d="M61 21L56 36M74 20L72 35M87 20L89 35M101 21L106 36"/>
      <rect x="33" y="34" width="94" height="19" rx="8" fill="#aa8be8"/>
      <path fill="#ffe8be" strokeWidth="3" d="M76 35H94V51H76Z"/>
    </g>;
    case 3:return <g transform="rotate(8 80 34)">
      <path fill="#ffc447" d="M52 41L43 12L67 25L80 6L93 25L117 12L108 41Z"/>
      <circle cx="80" cy="28" r="5" fill="#f8576b" strokeWidth="2.7"/>
    </g>;
    case 4:return <g fill="#ff5478" transform="rotate(16 109 39)">
      <path d="M107 35Q70 3 81 49L109 41Q150 60 135 13Q126 9 107 35Z"/>
      <circle cx="108" cy="37" r="9" fill="#ffd45a"/>
    </g>;
    default:return null;
  }
}
function Glasses({id}:{id:number}){
  if(!id)return null;
  if(id>=4)return <Spectacles id={id}/>;
  return <g strokeWidth="4">
    <path d="M74 72Q80 68 86 72M41 70L32 67M119 70L128 67" fill="none"/>
    {[58,102].map(x=><g key={x} transform={"translate("+x+" 74)"}>
      {id===1?<circle r="16" fill="#adf4ff" fillOpacity=".18"/>:
        id===2?<path d="M-17 -9H17Q16 13 0 13Q-16 13 -17 -9Z" fill="#373550"/>:
        <path d="M0 -8C-19 -30 -31 0 0 15C31 0 19 -30 0 -8Z" fill="#f15372"/>}
      <path stroke="white" strokeWidth="3" d="M-9 1L-4 -5"/>
    </g>)}
  </g>;
}
export const Avatar=memo(function Avatar({value=0}:{value?:number}){
  const {character,hat,glasses,style}=decode(value);
  return <span className="live-avatar festival-avatar" data-avatar={character} data-look={value} aria-hidden="true">
    <svg viewBox="0 0 160 178" fill="none" stroke={ink} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" focusable="false">
      <Jacket id={style} fur={palette[character]}/>
      {character<6?<Face id={character}/>:<AnimalFace id={character}/>}
      <Hat id={hat}/>
      <Glasses id={glasses}/>
    </svg>
  </span>;
});
