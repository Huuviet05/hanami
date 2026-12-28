// Keep the first six integer codes compatible with previous rooms.
export const characters=["Mèo","Thỏ","Chim","Cá","Hoa anh đào","Núi Phú Sĩ"] as const;
export const hats=["Không đội mũ","Mũ lưỡi trai","Mũ len","Vương miện","Nơ lụa"] as const;
export const eyewear=["Không đeo kính","Kính tròn","Kính râm","Kính trái tim"] as const;
export const styles=["Áo lễ hội","Áo bóng chày","Áo hoodie","Áo thủy thủ","Áo denim"] as const;
export type Outfit={character:number;hat:number;glasses:number;style:number};
export const variants=characters.length*hats.length*eyewear.length*styles.length;

export function encode({character,hat,glasses,style}:Outfit){
  return character+characters.length*(hat+hats.length*(glasses+eyewear.length*style));
}
export function decode(value=0):Outfit{
  let code=Number.isInteger(value)&&value>=0&&value<variants?value:0;
  function digit(radix:number){
    const n=code%radix;
    code=Math.floor(code/radix);
    return n;
  }
  return {character:digit(characters.length),hat:digit(hats.length),glasses:digit(eyewear.length),style:digit(styles.length)};
}
