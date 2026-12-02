import test from "node:test";
import assert from "node:assert/strict";
import { contentRatingBadge, createContentLevel } from "../src/content-level.ts";
import { createCatalog } from "../src/catalog.ts";
import { createDiscovery } from "../src/discovery.ts";

function fakeSession(uid: string | null, token = "tok-1") {
  let account = uid ? { uid } : null;
  const listeners = new Set<() => void>();
  return {
    snapshot: () => ({
      status: account ? ("signedIn" as const) : ("signedOut" as const),
      account,
    }),
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async accessToken() {
      if (!account) throw new Error("signed out");
      return token;
    },
    signOutLocal() {
      account = null;
      listeners.forEach((l) => l());
    },
  };
}

test("contentRatingBadge maps adult and suggestive ratings to Strata badges", () => {
  assert.deepEqual(contentRatingBadge("erotica"), { label: "18+", tone: "danger" });
  assert.deepEqual(contentRatingBadge("pornographic"), { label: "18+", tone: "danger" });
  assert.deepEqual(contentRatingBadge("suggestive"), { label: "ชวนคิด", tone: "amber" });
  assert.equal(contentRatingBadge("safe"), null);
  assert.equal(contentRatingBadge(undefined), null);
});

test("createContentLevel loads, saves with age/ToS flags, and resets to off on sign out", async () => {
  const session = fakeSession("u1");
  const calls: Array<{ url: string; method: string; body?: string }> = [];
  const store = createContentLevel({
    apiOrigin: "http://api.test",
    deviceId: "dev-1",
    session: session as never,
    fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, method: init?.method ?? "GET", body: init?.body ? String(init.body) : undefined });
      if (init?.method === "PUT") {
        return new Response(
          JSON.stringify({
            level: "erotica",
            ageConfirmedAt: "2026-12-02T00:00:00Z",
            tosAcceptedAt: null,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({ level: "suggestive", ageConfirmedAt: null, tosAcceptedAt: null }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as typeof globalThis.fetch,
  });

  await store.load();
  assert.equal(store.snapshot().settings.level, "suggestive");

  const saved = await store.save({ level: "erotica", confirmAge: true });
  assert.equal(saved, true);
  assert.equal(store.snapshot().settings.level, "erotica");
  assert.equal(calls[1].method, "PUT");
  assert.match(calls[1].body ?? "", /"confirmAge":true/);

  session.signOutLocal();
  assert.equal(store.snapshot().settings.level, "off");
  store.dispose();
});

test("catalog search passes status, adult=only, and Bearer token when signed in", async () => {
  const session = fakeSession("u1", "jwt-secret");
  const requests: Array<{ url: string; auth: string | null }> = [];
  const catalog = createCatalog({
    apiOrigin: "http://api.test",
    deviceId: "dev-1",
    session: session as never,
    fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      requests.push({ url: String(input), auth: headers.get("Authorization") });
      return new Response(JSON.stringify({ items: [], total: 0 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof globalThis.fetch,
  });

  await catalog.search("naruto", { status: "completed", adultOnly: true });
  assert.equal(requests.length, 1);
  assert.match(requests[0].url, /status=completed/);
  assert.match(requests[0].url, /adult=only/);
  assert.equal(requests[0].auth, "Bearer jwt-secret");
});

test("discovery attaches Bearer token on home, browse, and related when signed in", async () => {
  const session = fakeSession("u1", "jwt-disc");
  const authHeaders: Array<string | null> = [];
  const discovery = createDiscovery({
    apiOrigin: "http://api.test",
    deviceId: "dev-1",
    session: session as never,
    fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
      authHeaders.push(new Headers(init?.headers).get("Authorization"));
      const url = String(input);
      if (url.includes("books/landing")) {
        return Response.json({ hero: null, rows: [], updatedAt: "" });
      }
      if (url.includes("books/genre/")) {
        return Response.json({ items: [], total: 0 });
      }
      return Response.json([]);
    }) as typeof globalThis.fetch,
  });

  await discovery.home();
  await discovery.browse({ kind: "genre", slug: "action", page: 1 });
  await discovery.related("m1");
  assert.deepEqual(authHeaders, [
    "Bearer jwt-disc",
    "Bearer jwt-disc",
    "Bearer jwt-disc",
  ]);
});
