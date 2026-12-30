/** The Library's books. Text files are bundled under /public/books (see SOURCES.md). */

export type BookKey = "ramayana" | "kjv" | "web";
export type ApiBook = "ramayana" | "bible_kjv" | "bible_web";

export const BOOKS: Record<
  BookKey,
  { api: ApiBook; title: string; subtitle: string; tradition: string; first: string }
> = {
  ramayana: {
    api: "ramayana",
    title: "Valmiki Ramayana",
    subtitle: "Sanskrit shlokas with transliteration, word meanings and explanation",
    tradition: "Hindu scripture",
    first: "1/1",
  },
  kjv: {
    api: "bible_kjv",
    title: "Holy Bible (KJV)",
    subtitle: "King James Version",
    tradition: "Christian scripture",
    first: "genesis/1",
  },
  web: {
    api: "bible_web",
    title: "Holy Bible (WEB)",
    subtitle: "World English Bible, modern English",
    tradition: "Christian scripture",
    first: "genesis/1",
  },
};

export function bookFromApi(api: string): BookKey | null {
  return (Object.keys(BOOKS) as BookKey[]).find((k) => BOOKS[k].api === api) ?? null;
}

export type RamayanaIndex = { kanda: number; name: string; sargas: { n: number; verses: number; summary: string }[] }[];
export type Shloka = { n: number; text: string; roman: string; words: string; meaning: string; note?: string };
export type BibleIndex = { id: string; name: string; chapters: number }[];

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error("This part of the book couldn't be loaded.");
  return (await res.json()) as T;
}

export const loadRamayanaIndex = () => getJson<RamayanaIndex>("/books/ramayana/index.json");
export const loadSarga = (k: number, s: number) => getJson<Shloka[]>(`/books/ramayana/${k}/${s}.json`);
export const loadBibleIndex = (v: "kjv" | "web") => getJson<BibleIndex>(`/books/bible/${v}/index.json`);
export const loadBibleBook = (v: "kjv" | "web", id: string) => getJson<string[][]>(`/books/bible/${v}/${id}.json`);

/** "Bala Kanda · Sarga 3" or "John 3". */
export function positionLabel(book: BookKey, position: string, bibleIndex?: BibleIndex, ramIndex?: RamayanaIndex) {
  const [a, b] = position.split("/");
  if (book === "ramayana") {
    const name = ramIndex?.find((k) => k.kanda === Number(a))?.name ?? `Kanda ${a}`;
    return `${name} · Sarga ${b}`;
  }
  const name = bibleIndex?.find((x) => x.id === a)?.name ?? a;
  return `${name} ${b}`;
}
