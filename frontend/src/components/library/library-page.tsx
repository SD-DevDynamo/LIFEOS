"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookMarked, BookOpen, Trash2 } from "lucide-react";
import Link from "next/link";

import { ErrorState, ListSkeleton, PageHeader } from "@/components/common/states";
import { BOOKS, bookFromApi, loadBibleIndex, loadRamayanaIndex, positionLabel, type BookKey } from "@/components/library/books";
import { Button } from "@/components/ui/button";
import { api, errorMessage, unwrap } from "@/lib/api/client";
import { toast } from "sonner";

export const READING_KEY = ["reading"] as const;

const COVERS: Record<BookKey, string> = {
  ramayana: "from-library/35 via-money/15 to-transparent",
  kjv: "from-diary/35 via-library/10 to-transparent",
  web: "from-habits/30 via-diary/10 to-transparent",
};

export function LibraryPage() {
  const qc = useQueryClient();
  const reading = useQuery({ queryKey: READING_KEY, queryFn: () => unwrap(api.GET("/api/reading")) });
  const ram = useQuery({ queryKey: ["books", "ramayana-index"], queryFn: loadRamayanaIndex, staleTime: Infinity });
  const kjv = useQuery({ queryKey: ["books", "kjv-index"], queryFn: () => loadBibleIndex("kjv"), staleTime: Infinity });
  const removeBm = useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE("/api/reading/bookmarks/{bookmark_id}", { params: { path: { bookmark_id: id } } })),
    onSuccess: () => void qc.invalidateQueries({ queryKey: READING_KEY }),
    onError: (err) => toast.error(errorMessage(err)),
  });

  const progressFor = (key: BookKey) => reading.data?.progress.find((p) => p.book === BOOKS[key].api);
  const label = (key: BookKey, pos: string) => positionLabel(key, pos, kjv.data, ram.data);

  return (
    <>
      <PageHeader title="Library" description="A few quiet minutes with timeless words." />
      {reading.isError && <ErrorState error={reading.error} onRetry={() => reading.refetch()} />}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(Object.keys(BOOKS) as BookKey[]).map((key, i) => {
          const b = BOOKS[key];
          const p = progressFor(key);
          return (
            <Link
              key={key}
              href={`/library/${key}?at=${encodeURIComponent(p?.position ?? b.first)}`}
              className="animate-rise group relative flex min-h-48 flex-col overflow-hidden rounded-2xl border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
              style={{ animationDelay: `${i * 70}ms` }}
            >
              <div aria-hidden className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${COVERS[key]}`} />
              <div className="relative flex flex-1 flex-col">
                <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{b.tradition}</p>
                <h2 className="mt-1 font-serif text-xl font-semibold">{b.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{b.subtitle}</p>
                <p className="mt-auto flex items-center gap-2 pt-4 text-sm font-medium text-primary">
                  <BookOpen className="size-4" aria-hidden />
                  {p ? `Continue · ${label(key, p.position)}` : "Start reading"}
                </p>
              </div>
            </Link>
          );
        })}
      </div>

      <section aria-labelledby="bookmarks" className="mt-8">
        <h2 id="bookmarks" className="mb-3 flex items-center gap-2 font-medium">
          <BookMarked className="size-4 text-library" aria-hidden /> Bookmarks
        </h2>
        {reading.isPending ? (
          <ListSkeleton rows={2} />
        ) : !reading.data || reading.data.bookmarks.length === 0 ? (
          <p className="text-sm text-muted-foreground">Tap the bookmark on any verse to keep it here.</p>
        ) : (
          <ul className="divide-y rounded-2xl border bg-card">
            {reading.data.bookmarks.map((bm) => {
              const key = bookFromApi(bm.book);
              if (!key) return null;
              return (
                <li key={bm.id} className="flex items-center gap-2 px-4 py-2">
                  <Link
                    href={`/library/${key}?at=${encodeURIComponent(bm.position)}#v${bm.verse}`}
                    className="min-w-0 flex-1 py-1"
                  >
                    <p className="text-sm font-medium">
                      {label(key, bm.position)}:{bm.verse}
                      <span className="font-normal text-muted-foreground"> · {BOOKS[key].title}</span>
                    </p>
                    {bm.excerpt && <p className="truncate font-serif text-sm text-muted-foreground">{bm.excerpt}</p>}
                  </Link>
                  <Button variant="ghost" size="icon" aria-label="Remove bookmark" onClick={() => removeBm.mutate(bm.id)}>
                    <Trash2 />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <p className="mt-8 text-xs text-muted-foreground">
        Ramayana text: Valmiki Ramayana dataset (from the IIT Kanpur Valmiki Ramayana project). Bible: KJV and World
        English Bible, both public domain.
      </p>
    </>
  );
}
