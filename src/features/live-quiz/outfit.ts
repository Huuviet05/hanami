// Keep the order of published characters and accessories stable.
export const collections=["Hanami","Bạn trong rừng","Thảo nguyên","Bên bờ biển","Vườn nhỏ"] as const;
export const characters=[
  "Mèo","Thỏ","Chim","Cá","Hoa anh đào","Núi Phú Sĩ",
  "Cáo","Gấu trúc","Hươu sao","Gấu nâu","Gấu mèo","Sóc",
  "Sư tử","Hổ","Voi","Hươu cao cổ","Ngựa vằn","Hà mã",
  "Chim cánh cụt","Hải cẩu","Rái cá","Cá mập","Kỳ giông Mexico","Rùa biển",
  "Cún Shiba","Chuột hamster","Ếch","Heo con","Cừu","Gấu koala",
] as const;
export const groupSize=6;
export const hats=["Không đội mũ","Mũ lưỡi trai","Mũ len","Vương miện","Nơ lụa",
  "Trâm hoa anh đào","Mũ phù thủy","Mũ samurai","Mũ nồi","Tai nghe","Mũ đầu bếp","Chồi non","Mũ hồ ly"] as const;
export const eyewear=["Không đeo kính","Kính tròn","Kính râm","Kính trái tim",
  "Kính ngôi sao","Kính phi công","Kính bơi","Kính một mắt","Kính hoa mai","Kính cực quang"] as const;
export const styles=["Áo lễ hội","Áo bóng chày","Áo hoodie","Áo thủy thủ","Áo denim",
  "Yukata sóng biển","Áo choàng phép thuật","Giáp samurai","Lễ phục","Áo mưa vịt con","Tạp dề matcha","Đồ phi hành gia","Happi cá chép","Áo choàng thiên hà"] as const;
export type Outfit={character:number;hat:number;glasses:number;style:number};
export const variants=characters.length*hats.length*eyewear.length*styles.length;
export const ensembles=[
  {title:"Đêm pháo hoa",style:5,hat:5,glasses:0},
  {title:"Phù thủy trăng non",style:6,hat:6,glasses:1},
  {title:"Võ sĩ thành Edo",style:7,hat:7,glasses:0},
  {title:"Thám tử Kyoto",style:8,hat:8,glasses:7},
  {title:"Tiệm trà nhỏ",style:10,hat:10,glasses:0},
  {title:"Du hành vũ trụ",style:11,hat:9,glasses:4},
] as const;

// 13.7 used five groups of six characters. Keep those radices frozen.
// New looks follow in disjoint ranges, with 30 characters per combination.
const ranges=[
  {start:3000,style:0,hat:5,glasses:0,hats:6,lenses:4},
  {start:6600,style:0,hat:0,glasses:4,hats:11,lenses:4},
  {start:13200,style:5,hat:0,glasses:0,hats:11,lenses:8},
  {start:31680,style:0,hat:11,glasses:0,hats:2,lenses:8},
  {start:37440,style:0,hat:0,glasses:8,hats:13,lenses:2},
  {start:46800,style:12,hat:0,glasses:0,hats:13,lenses:10},
] as const;

export function encode({character,hat,glasses,style}:Outfit){
  const r=style>=12?ranges[5]:glasses>=8?ranges[4]:hat>=11?ranges[3]:
    style>=5?ranges[2]:glasses>=4?ranges[1]:hat>=5?ranges[0]:null;
  if(!r)return Math.floor(character/6)*600+character%6+6*(hat+5*(glasses+4*style));
  return r.start+character+30*(hat-r.hat+r.hats*(glasses-r.glasses+r.lenses*(style-r.style)));
}
export function decode(value=0):Outfit{
  const code=Number.isInteger(value)&&value>=0&&value<variants?value:0;
  const r=ranges.findLast(range=>range.start<=code);
  if(!r)return {character:Math.floor(code/600)*6+code%6,hat:Math.floor(code/6)%5,
    glasses:Math.floor(code/30)%4,style:Math.floor(code/120)%5};
  const n=Math.floor((code-r.start)/30);
  return {character:code%30,hat:r.hat+n%r.hats,glasses:r.glasses+Math.floor(n/r.hats)%r.lenses,
    style:r.style+Math.floor(n/(r.hats*r.lenses))};
}

export const freeLooks=31680;
export const prizes=[
  {xp:15,key:"hat",index:11,name:hats[11]},
  {xp:40,key:"glasses",index:8,name:eyewear[8]},
  {xp:90,key:"style",index:12,name:styles[12]},
  {xp:160,key:"hat",index:12,name:hats[12]},
  {xp:250,key:"glasses",index:9,name:eyewear[9]},
  {xp:380,key:"style",index:13,name:styles[13]},
] as const;

export function level(xp:number){
  return 1+prizes.filter(item=>item.xp<=xp).length;
}
export function requiredXP(look:Outfit){
  return prizes.findLast(item=>look[item.key]===item.index)?.xp??0;
}
export function wearableRandom(current:number,xp:number){
  const look=decode(current);
  const roll=(key:"style"|"hat"|"glasses",count:number)=>{
    const open=Array.from({length:count},(_,i)=>i).filter(i=>
      !prizes.some(item=>item.key===key&&item.index===i&&item.xp>xp));
    return open[Math.floor(Math.random()*open.length)];
  };
  const next={character:Math.floor(Math.random()*characters.length),style:roll("style",styles.length),
    glasses:roll("glasses",eyewear.length),hat:roll("hat",hats.length)};
  if(encode(next)===current)next.character=(look.character+1)%characters.length;
  return encode(next);
}
