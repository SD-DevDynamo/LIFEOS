"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, BookmarkCheck, ChevronLeft, ChevronRight, Library } from "lucide-react";
import { Noto_Serif_Devanagari } from "next/font/google";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { toast } from "sonner";

import { ErrorState, ListSkeleton } from "@/components/common/states";
import {
  BOOKS,
  loadBibleBook,
  loadBibleIndex,
  loadRamayanaIndex,
  loadSarga,
  positionLabel,
  type BookKey,
} from "@/components/library/books";
import { READING_KEY } from "@/components/library/library-page";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { api, errorMessage, unwrap } from "@/lib/api/client";
import { cn } from "@/lib/utils";

const devanagari = Noto_Serif_Devanagari({ subsets: ["devanagari"], weight: ["400", "600"] });

const selectClass =
  "h-11 min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-9";

const PREF_EVENT = "lifeos:pref";

function readPref(key: string, fallback: boolean) {
  try {
    const v = window.localStorage.getItem(key);
    return v === null ? fallback : v === "1";
  } catch {
    return fallback;
  }
}

/** A remembered on/off setting (per browser). Falls back quietly when storage is unavailable. */
function usePref(key: string, fallback: boolean): [boolean, (v: boolean) => void] {
  const value = useSyncExternalStore(
    (onChange) => {
      window.addEventListener(PREF_EVENT, onChange);
      window.addEventListener("storage", onChange);
      return () => {
        window.removeEventListener(PREF_EVENT, onChange);
        window.removeEventListener("storage", onChange);
      };
    },
    () => readPref(key, fallback),
    () => fallback,
  );
  const set = (v: boolean) => {
    try {
      window.localStorage.setItem(key, v ? "1" : "0");
    } catch {
      // Not available (private mode); the setting just won't be remembered.
    }
    window.dispatchEvent(new Event(PREF_EVENT));
  };
  return [value, set];
}

type Nav = { position: string; prev: string | null; next: string | null };

function useBookmarks(book: BookKey) {
  const qc = useQueryClient();
  const reading = useQuery({ queryKey: READING_KEY, queryFn: () => unwrap(api.GET("/api/reading")) });
  const marks = reading.data?.bookmarks.filter((b) => b.book === BOOKS[book].api) ?? [];
  const toggle = useMutation({
    mutationFn: async (v: { position: string; verse: number; excerpt: string }) => {
      const existing = marks.find((m) => m.position === v.position && m.verse === v.verse);
      if (existing) {
        await unwrap(api.DELETE("/api/reading/bookmarks/{bookmark_id}", { params: { path: { bookmark_id: existing.id } } }));
        return false;
      }
      await unwrap(
        api.POST("/api/reading/{book}/bookmarks", {
          params: { path: { book: BOOKS[book].api } },
          body: { position: v.position, verse: v.verse, excerpt: v.excerpt.slice(0, 300) },
        }),
      );
      return true;
    },
    onSuccess: (added) => {
      void qc.invalidateQueries({ queryKey: READING_KEY });
      toast.success(added ? "Bookmarked" : "Bookmark removed");
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const isMarked = (position: string, verse: number) => marks.some((m) => m.position === position && m.verse === verse);
  return { toggle, isMarked };
}

function BookmarkButton({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-pressed={on}
      aria-label={on ? `Remove bookmark on ${label}` : `Bookmark ${label}`}
      onClick={onClick}
      className={cn("shrink-0", on && "text-library")}
    >
      {on ? <BookmarkCheck /> : <Bookmark />}
    </Button>
  );
}

function RamayanaReader({ position, go }: { position: string; go: (p: string) => void }) {
  const [k, s] = position.split("/").map(Number);
  const idx = useQuery({ queryKey: ["books", "ramayana-index"], queryFn: loadRamayanaIndex, staleTime: Infinity });
  const sarga = useQuery({ queryKey: ["books", "ramayana", k, s], queryFn: () => loadSarga(k, s), staleTime: Infinity });
  const [roman, setRoman] = usePref("lifeos.reader.roman", true);
  const [words, setWords] = usePref("lifeos.reader.words", false);
  const marks = useBookmarks("ramayana");

  if (idx.isPending) return <ListSkeleton rows={4} />;
  if (idx.isError) return <ErrorState error={idx.error} onRetry={() => idx.refetch()} />;
  const kanda = idx.data.find((x) => x.kanda === k) ?? idx.data[0];
  const nav = ramayanaNav(idx.data, k, s);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Kanda"
          className={cn(selectClass, "flex-1 sm:flex-none")}
          value={kanda.kanda}
          onChange={(e) => go(`${e.target.value}/1`)}
        >
          {idx.data.map((x) => (
            <option key={x.kanda} value={x.kanda}>
              {x.kanda}. {x.name}
            </option>
          ))}
        </select>
        <select aria-label="Sarga" className={selectClass} value={s} onChange={(e) => go(`${k}/${e.target.value}`)}>
          {kanda.sargas.map((x) => (
            <option key={x.n} value={x.n}>
              Sarga {x.n}
            </option>
          ))}
        </select>
        <div className="flex w-full flex-wrap gap-x-5 gap-y-1 sm:ml-auto sm:w-auto">
          <label className="flex min-h-11 items-center gap-2 text-sm sm:min-h-0">
            <Switch checked={roman} onCheckedChange={setRoman} />
            Transliteration
          </label>
          <label className="flex min-h-11 items-center gap-2 text-sm sm:min-h-0">
            <Switch checked={words} onCheckedChange={setWords} />
            Word meanings
          </label>
        </div>
      </div>

      {sarga.isPending ? (
        <ListSkeleton rows={4} />
      ) : sarga.isError ? (
        <ErrorState error={sarga.error} onRetry={() => sarga.refetch()} />
      ) : (
        <>
          {sarga.data[0]?.note && (
            <p className="rounded-2xl bg-library/10 p-4 text-sm leading-relaxed">
              <span className="font-medium">In this sarga: </span>
              {sarga.data[0].note}
            </p>
          )}
          <ol className="space-y-4">
            {sarga.data.map((v) => (
              <li key={v.n} id={`v${v.n}`} className="scroll-mt-24 rounded-2xl border bg-card p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <span className="mt-1 grid size-7 shrink-0 place-items-center rounded-full bg-library/15 text-xs font-semibold text-library tabular-nums">
                    {v.n}
                  </span>
                  <div className="min-w-0 flex-1 space-y-2">
                    <p lang="sa" className={cn(devanagari.className, "text-lg leading-loose")}>
                      {v.text}
                    </p>
                    {roman && <p className="text-sm text-muted-foreground italic">{v.roman}</p>}
                    {words && <p className="text-xs leading-relaxed text-muted-foreground">{v.words}</p>}
                    <p className="font-serif text-base leading-relaxed">{v.meaning}</p>
                  </div>
                  <BookmarkButton
                    on={marks.isMarked(position, v.n)}
                    label={`shloka ${v.n}`}
                    onClick={() => marks.toggle.mutate({ position, verse: v.n, excerpt: v.meaning })}
                  />
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
      <Pager nav={{ position, ...nav }} go={go} label={(p) => positionLabel("ramayana", p, undefined, idx.data)} />
    </div>
  );
}

function ramayanaNav(idx: Awaited<ReturnType<typeof loadRamayanaIndex>>, k: number, s: number) {
  const flat = idx.flatMap((x) => x.sargas.map((y) => `${x.kanda}/${y.n}`));
  const i = flat.indexOf(`${k}/${s}`);
  return { prev: i > 0 ? flat[i - 1] : null, next: i >= 0 && i < flat.length - 1 ? flat[i + 1] : null };
}

function BibleReader({ version, position, go }: { version: "kjv" | "web"; position: string; go: (p: string) => void }) {
  const [id, chStr] = position.split("/");
  const ch = Number(chStr);
  const idx = useQuery({ queryKey: ["books", `${version}-index`], queryFn: () => loadBibleIndex(version), staleTime: Infinity });
  const book = useQuery({ queryKey: ["books", version, id], queryFn: () => loadBibleBook(version, id), staleTime: Infinity });
  const marks = useBookmarks(version);

  if (idx.isPending) return <ListSkeleton rows={4} />;
  if (idx.isError) return <ErrorState error={idx.error} onRetry={() => idx.refetch()} />;
  const meta = idx.data.find((b) => b.id === id) ?? idx.data[0];
  const flat = idx.data.flatMap((b) => Array.from({ length: b.chapters }, (_, i) => `${b.id}/${i + 1}`));
  const i = flat.indexOf(`${meta.id}/${ch}`);
  const verses = book.data?.[ch - 1];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <select aria-label="Book" className={cn(selectClass, "flex-1 sm:flex-none")} value={meta.id} onChange={(e) => go(`${e.target.value}/1`)}>
          {idx.data.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <select aria-label="Chapter" className={selectClass} value={ch} onChange={(e) => go(`${meta.id}/${e.target.value}`)}>
          {Array.from({ length: meta.chapters }, (_, n) => (
            <option key={n + 1} value={n + 1}>
              Chapter {n + 1}
            </option>
          ))}
        </select>
      </div>
      {book.isPending ? (
        <ListSkeleton rows={6} />
      ) : book.isError || !verses ? (
        <ErrorState error={book.error} onRetry={() => book.refetch()} />
      ) : (
        <article className="rounded-2xl border bg-card p-5 sm:p-8">
          <h2 className="mb-5 text-center font-serif text-2xl font-semibold">
            {meta.name} {ch}
          </h2>
          <ol className="space-y-1">
            {verses.map((text, n) => (
              <li key={n} id={`v${n + 1}`} className="group flex scroll-mt-24 items-start gap-1">
                <p className="flex-1 py-1.5 font-serif text-[1.05rem] leading-relaxed">
                  <sup className="mr-1.5 text-xs font-sans font-semibold text-library">{n + 1}</sup>
                  {text}
                </p>
                <BookmarkButton
                  on={marks.isMarked(position, n + 1)}
                  label={`verse ${n + 1}`}
                  onClick={() => marks.toggle.mutate({ position, verse: n + 1, excerpt: text })}
                />
              </li>
            ))}
          </ol>
        </article>
      )}
      <Pager
        nav={{ position, prev: i > 0 ? flat[i - 1] : null, next: i >= 0 && i < flat.length - 1 ? flat[i + 1] : null }}
        go={go}
        label={(p) => positionLabel(version, p, idx.data)}
      />
    </div>
  );
}

function Pager({ nav, go, label }: { nav: Nav; go: (p: string) => void; label: (p: string) => string }) {
  return (
    <nav aria-label="Chapters" className="flex items-center justify-between gap-2">
      <Button variant="outline" disabled={!nav.prev} onClick={() => nav.prev && go(nav.prev)}>
        <ChevronLeft /> <span className="max-w-32 truncate sm:max-w-none">{nav.prev ? label(nav.prev) : "Start"}</span>
      </Button>
      <Button variant="outline" disabled={!nav.next} onClick={() => nav.next && go(nav.next)}>
        <span className="max-w-32 truncate sm:max-w-none">{nav.next ? label(nav.next) : "The end"}</span> <ChevronRight />
      </Button>
    </nav>
  );
}

export function Reader({ book }: { book: BookKey }) {
  const params = useSearchParams();
  const router = useRouter();
  const meta = BOOKS[book];
  const raw = params.get("at") ?? meta.first;
  const position = /^[a-z0-9-]{1,24}\/\d{1,3}$/.test(raw) ? raw : meta.first;

  // Remember where the reader is, so "Continue" works on any device.
  useEffect(() => {
    const t = window.setTimeout(() => {
      void api.PUT("/api/reading/{book}/progress", { params: { path: { book: meta.api } }, body: { position } });
    }, 800);
    return () => window.clearTimeout(t);
  }, [meta.api, position]);

  const go = (p: string) => {
    router.push(`/library/${book}?at=${encodeURIComponent(p)}`, { scroll: true });
  };

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-5 flex items-center gap-3">
        <Button asChild variant="ghost" size="icon" aria-label="Back to the Library">
          <Link href="/library">
            <Library />
          </Link>
        </Button>
        <div>
          <h1 className="font-serif text-2xl font-semibold tracking-tight">{meta.title}</h1>
          <p className="text-sm text-muted-foreground">{meta.subtitle}</p>
        </div>
      </div>
      {book === "ramayana" ? (
        <RamayanaReader position={position} go={go} />
      ) : (
        <BibleReader version={book} position={position} go={go} />
      )}
    </div>
  );
}
