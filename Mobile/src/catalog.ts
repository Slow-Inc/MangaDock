import { createApi } from "./api.ts";
import type { ContentRating } from "./content-level.ts";
import type { createMobileSession } from "./session.ts";

export type Book = {
  id: string;
  title: string;
  thumbnail: string;
  thumbnailLocal?: string;
  thumbnailCached?: boolean;
  description?: string;
  authors?: string[];
  categories?: string[];
  contentRating?: ContentRating;
};
export type Chapter = {
  id: string;
  chapterNumber: string | null;
  title: string | null;
  translatedLanguage: string;
  priceCoins?: number;
  pageCount?: number;
  source?: "mangadex" | "studio";
  translatorName?: string | null;
};
type Version = {
  versionId: string;
  chapterNumber: string;
  chapterTitle: string;
  language: string;
  priceCoins: number;
  status: string;
  translatorName?: string | null;
  backendAvailable?: boolean;
  pages?: string[];
};
export type BookDetail = {
  id: string;
  title?: string;
  authors: string[];
  genres: string[];
  description?: string;
  contentRating?: ContentRating;
  covers: Array<{ url: string }>;
};
export type SearchFilters = {
  adultOnly?: boolean;
  status?: "ongoing" | "completed" | "hiatus";
};
export type CatalogState = {
  query: string;
  filters: SearchFilters;
  results: Book[];
  total: number;
  book: BookDetail | null;
  chapters: Chapter[];
};

export function createCatalog(options: {
  apiOrigin: string;
  deviceId: string;
  fetch: typeof globalThis.fetch;
  session?: ReturnType<typeof createMobileSession>;
}) {
  let state: CatalogState = {
    query: "",
    filters: {},
    results: [],
    total: 0,
    book: null,
    chapters: [],
  };
  const api = createApi(options);
  async function authHeaders(): Promise<Record<string, string>> {
    if (!options.session || options.session.snapshot().status !== "signedIn")
      return {};
    try {
      const token = await options.session.accessToken();
      return token ? { Authorization: `Bearer ${token}` } : {};
    } catch {
      return {};
    }
  }
  function searchUrl(query: string, offsetValue: number, filters: SearchFilters) {
    const params = new URLSearchParams({
      q: query,
      limit: "30",
      offset: String(offsetValue),
    });
    if (filters.status) params.set("status", filters.status);
    if (filters.adultOnly) params.set("adult", "only");
    return `books/search?${params.toString()}`;
  }
  let generation = 0;
  let offset = 0;
  let loadingMore: Promise<void> | null = null;
  const bookHistory: Array<Pick<CatalogState, "book" | "chapters">> = [];
  const listeners = new Set<() => void>();
  const publish = (next: CatalogState) => {
    state = next;
    listeners.forEach((listener) => listener());
  };
  return {
    snapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    closeBook() {
      generation++;
      bookHistory.length = 0;
      publish({ ...state, book: null, chapters: [] });
    },
    backBook() {
      generation++;
      publish({
        ...state,
        ...(bookHistory.pop() ?? { book: null, chapters: [] }),
      });
    },
    loadMore(): Promise<void> {
      if (loadingMore) return loadingMore;
      if (offset >= state.total) return Promise.resolve();
      const current = generation;
      loadingMore = (async () => {
        const headers = await authHeaders();
        const response = await api.json<{ items: Book[]; total: number }>(
          searchUrl(state.query, offset, state.filters),
          { headers },
        );
        if (current !== generation) return;
        offset += response.items.length;
        const known = new Set(state.results.map((book) => book.id));
        publish({
          ...state,
          results: [
            ...state.results,
            ...response.items.filter((book) => !known.has(book.id)),
          ],
          total: response.items.length ? response.total : offset,
        });
      })().finally(() => {
        loadingMore = null;
      });
      return loadingMore;
    },
    async openBook(id: string) {
      const current = ++generation;
      const headers = await authHeaders();
      const [book, original, versions] = await Promise.all([
        api.json<BookDetail>(`books/manga/${encodeURIComponent(id)}`, { headers }),
        api.json<Chapter[]>(`books/manga/${encodeURIComponent(id)}/chapters`, { headers }),
        api.json<Version[]>(`versions/title/${encodeURIComponent(id)}`, { headers }),
      ]);
      const uploaded: Chapter[] = versions
        .filter(
          (item) =>
            item.status === "published" && item.backendAvailable !== false,
        )
        .map((item) => ({
          id: `ver:${item.versionId}`,
          chapterNumber: item.chapterNumber || null,
          title: item.chapterTitle || null,
          translatedLanguage: item.language || "th",
          priceCoins: item.priceCoins,
          source: "studio",
          translatorName: item.translatorName,
          ...(item.pages ? { pageCount: item.pages.length } : {}),
        }));
      const chapters = [
        ...original.map((chapter) => ({
          ...chapter,
          source: "mangadex" as const,
        })),
        ...uploaded,
      ].sort(
        (a, b) =>
          (parseFloat(a.chapterNumber ?? "0") || 0) -
          (parseFloat(b.chapterNumber ?? "0") || 0),
      );
      if (current === generation) {
        if (state.book && state.book.id !== book.id)
          bookHistory.push({ book: state.book, chapters: state.chapters });
        publish({ ...state, book, chapters });
      }
    },
    async search(query: string, filters: SearchFilters = {}) {
      const current = ++generation;
      const headers = await authHeaders();
      const response = await api.json<{ items: Book[]; total: number }>(
        searchUrl(query, 0, filters),
        { headers },
      );
      if (current === generation) {
        offset = response.items.length;
        publish({
          ...state,
          query,
          filters,
          results: response.items,
          total: response.total,
        });
      }
    },
  };
}
