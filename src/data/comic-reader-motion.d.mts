export type ComicReaderMotion = { title: string; detail: string; file: string };
export function getComicReaderMotion(edition: string, contentRevision: string | undefined, page: number): ComicReaderMotion | undefined;
