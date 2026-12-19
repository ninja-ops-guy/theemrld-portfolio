export type Rect = [number, number, number, number];
export type ComicReaderMotion = { title:string; file:string; rect:Rect; sourceSize:[number,number]; pageSize:[number,number]; protectedRects:Rect[]; evidence:string };
export const motionCandidates: Readonly<Record<number,{title:string;file:string;hold:string}>>;
export function validPlacement(p: unknown): boolean;
export function getComicReaderMotion(edition:string,contentRevision:string|undefined,page:number):ComicReaderMotion|undefined;
