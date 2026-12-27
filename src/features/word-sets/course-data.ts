import "server-only";
import records from "../../../seed/bo-tu-vung-full-N5-N1/Tu-vung-N5-N4-N3.json";
import index from "../../../seed/bo-tu-vung-full-N5-N1/mucluc.json";
import { createCourse, type Unit, type Term } from "./course";

export const course = createCourse(index as Unit[], records as Term[]);
