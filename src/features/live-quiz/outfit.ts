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
  "Trâm hoa anh đào","Mũ phù thủy","Mũ samurai","Mũ nồi","Tai nghe","Mũ đầu bếp"] as const;
export const eyewear=["Không đeo kính","Kính tròn","Kính râm","Kính trái tim",
  "Kính ngôi sao","Kính phi công","Kính bơi","Kính một mắt"] as const;
export const styles=["Áo lễ hội","Áo bóng chày","Áo hoodie","Áo thủy thủ","Áo denim",
  "Yukata sóng biển","Áo choàng phép thuật","Giáp samurai","Lễ phục","Áo mưa vịt con","Tạp dề matcha","Đồ phi hành gia"] as const;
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
// New looks follow in three disjoint ranges, with 30 characters per combination.
const ranges=[
  {start:3000,style:0,hat:5,glasses:0,hats:6,lenses:4},
  {start:6600,style:0,hat:0,glasses:4,hats:11,lenses:4},
  {start:13200,style:5,hat:0,glasses:0,hats:11,lenses:8},
] as const;

export function encode({character,hat,glasses,style}:Outfit){
  const r=style>=5?ranges[2]:glasses>=4?ranges[1]:hat>=5?ranges[0]:null;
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
