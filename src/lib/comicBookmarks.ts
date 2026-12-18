export type BookmarkBook = { id: string; revision: string; pageCount: number };
export type BookmarkMigration = {
  fromRevision: string;
  toRevision: string;
  pages: Record<string, number | undefined>;
  legacy?: { fromRevision: string; pages: Record<string, number | undefined> }[];
};
export type BookmarkStorage = Pick<Storage, 'getItem'>;

export function validPage(value: string | null, total: number) {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= total ? n : 0;
}

// Read only the current revision or an explicit editorial migration. Never carry
// an old page number straight into a different edition or revision.
export function readComicBookmark(book: BookmarkBook, migrations: Record<string, BookmarkMigration>, storage: BookmarkStorage) {
  try {
    const saved = validPage(storage.getItem(`techops-hero:${book.id}:${book.revision}:page`), book.pageCount);
    if (saved) return saved;
    const migration = migrations[book.id];
    if (!migration || migration.toRevision !== book.revision) return 0;
    for (const source of [migration, ...(migration.legacy ?? [])]) {
      const old = storage.getItem(`techops-hero:${book.id}:${source.fromRevision}:page`);
      const mapped = old && Object.prototype.hasOwnProperty.call(source.pages, old) ? source.pages[old] : 0;
      if (mapped && validPage(String(mapped), book.pageCount)) return mapped;
    }
  } catch { /* Storage is optional. */ }
  return 0;
}

export function comicResumeTarget(book: BookmarkBook, migrations: Record<string, BookmarkMigration>, storage: BookmarkStorage) {
  const page = readComicBookmark(book, migrations, storage);
  return page ? { page, href: `/comic?${new URLSearchParams({ edition: book.id, page: String(page) })}` } : null;
}
