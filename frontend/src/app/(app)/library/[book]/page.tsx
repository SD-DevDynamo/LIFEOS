import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ListSkeleton } from "@/components/common/states";
import { BOOKS, type BookKey } from "@/components/library/books";
import { Reader } from "@/components/library/reader";

export const metadata: Metadata = { title: "Reading" };

export function generateStaticParams() {
  return Object.keys(BOOKS).map((book) => ({ book }));
}

export default function Page({ params }: PageProps<"/library/[book]">) {
  return (
    <Suspense fallback={<ListSkeleton rows={5} />}>
      <ReaderFor params={params} />
    </Suspense>
  );
}

async function ReaderFor({ params }: { params: PageProps<"/library/[book]">["params"] }) {
  const { book } = await params;
  if (!(book in BOOKS)) notFound();
  return <Reader book={book as BookKey} />;
}
