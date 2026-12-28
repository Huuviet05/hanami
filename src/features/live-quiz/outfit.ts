// Each group of six gets its own block of 600 codes. Never reorder a released block.
export const collections=["Hanami","Bạn trong rừng","Thảo nguyên","Bên bờ biển","Vườn nhỏ"] as const;
export const characters=[
  "Mèo","Thỏ","Chim","Cá","Hoa anh đào","Núi Phú Sĩ",
  "Cáo","Gấu trúc","Hươu sao","Gấu nâu","Gấu mèo","Sóc",
  "Sư tử","Hổ","Voi","Hươu cao cổ","Ngựa vằn","Hà mã",
  "Chim cánh cụt","Hải cẩu","Rái cá","Cá mập","Kỳ giông Mexico","Rùa biển",
  "Cún Shiba","Chuột hamster","Ếch","Heo con","Cừu","Gấu koala",
] as const;
export const groupSize=6;
const block=600;
export const hats=["Không đội mũ","Mũ lưỡi trai","Mũ len","Vương miện","Nơ lụa"] as const;
export const eyewear=["Không đeo kính","Kính tròn","Kính râm","Kính trái tim"] as const;
export const styles=["Áo lễ hội","Áo bóng chày","Áo hoodie","Áo thủy thủ","Áo denim"] as const;
export type Outfit={character:number;hat:number;glasses:number;style:number};
export const variants=characters.length*hats.length*eyewear.length*styles.length;

export function encode({character,hat,glasses,style}:Outfit){
  return Math.floor(character/groupSize)*block+character%groupSize+groupSize*(hat+hats.length*(glasses+eyewear.length*style));
}
export function decode(value=0):Outfit{
  let code=Number.isInteger(value)&&value>=0&&value<variants?value:0;
  const group=Math.floor(code/block);
  code%=block;
  function digit(radix:number){
    const n=code%radix;
    code=Math.floor(code/radix);
    return n;
  }
  return {character:group*groupSize+digit(groupSize),hat:digit(hats.length),glasses:digit(eyewear.length),style:digit(styles.length)};
}
