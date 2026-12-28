import {z} from "zod";

const count=z.int().nonnegative();
export const credit=z.object({
  gain:count,prior:count,first:z.boolean(),accuracy:z.boolean(),weekly:z.boolean(),
});
export const progressSchema=z.object({
  xp:count,day:z.iso.date(),weekEnd:z.iso.date(),zone:z.string(),
  plays:count,right:count,days:count,base:count,event:credit.nullable(),
});
export type Progress=z.infer<typeof progressSchema>;
export const resultQuery=z.strictObject({kind:z.enum(["classic","solo","live"]),event:z.uuid()});
export type ResultQuery=z.infer<typeof resultQuery>;
