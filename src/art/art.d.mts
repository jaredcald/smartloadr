export type Plate = { color: 'red'|'blue'|'yellow'|'green'|'white'|'steel'|'black'; width: number; height: number; label?: number|string };
export type Collar = 'none'|'spring'|'clamp'|'lever'|'competition';
export function loader(plates?: Plate[], collar?: Collar): string;
export function bar(): string;
export function plate(p: Plate): string;
export function svg(w:number,h:number,body:string,defs?:string):string;
