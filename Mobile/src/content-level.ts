import type { createMobileSession } from "./session.ts";
import { createApi } from "./api.ts";

export type ContentLevel = "off" | "suggestive" | "erotica" | "all";
export type ContentRating = "safe" | "suggestive" | "erotica" | "pornographic";

export type ContentSettings = {
  level: ContentLevel;
  ageConfirmedAt: string | null;
  tosAcceptedAt: string | null;
};

export const CONTENT_LEVEL_OPTIONS: ReadonlyArray<{
  value: ContentLevel;
  label: string;
  description: string;
  needsAge?: boolean;
  needsTos?: boolean;
}> = [
  {
    value: "off",
    label: "ปลอดภัยเท่านั้น",
    description: "แสดงเฉพาะเนื้อหาทั่วไป (Safe)",
  },
  {
    value: "suggestive",
    label: "ชวนคิด",
    description: "รวมเนื้อหาแฟนเซอร์วิส (ไม่ถึง 18+)",
  },
  {
    value: "erotica",
    label: "18+ (Erotica)",
    description: "รวมเนื้อหาผู้ใหญ่ ต้องยืนยันอายุ 18 ปีขึ้นไป",
    needsAge: true,
  },
  {
    value: "all",
    label: "18+ ทั้งหมด",
    description: "รวมทุกเรตติ้ง ต้องยืนยันอายุและยอมรับเงื่อนไข",
    needsAge: true,
    needsTos: true,
  },
];

export function contentRatingBadge(
  rating?: string | null,
): { label: "18+" | "ชวนคิด"; tone: "danger" | "amber" } | null {
  if (rating === "erotica" || rating === "pornographic") {
    return { label: "18+", tone: "danger" };
  }
  if (rating === "suggestive") {
    return { label: "ชวนคิด", tone: "amber" };
  }
  return null;
}

const DEFAULT_SETTINGS: ContentSettings = {
  level: "off",
  ageConfirmedAt: null,
  tosAcceptedAt: null,
};

export function createContentLevel(options: {
  apiOrigin: string;
  deviceId: string;
  fetch: typeof globalThis.fetch;
  session: ReturnType<typeof createMobileSession>;
}) {
  let state = {
    settings: DEFAULT_SETTINGS as ContentSettings,
    loading: false,
    error: null as string | null,
  };
  const listeners = new Set<() => void>();
  const api = createApi(options);
  const requests = new Set<AbortController>();
  let identity = 0;
  let generation = 0;
  let owner = options.session.snapshot().account?.uid ?? null;

  function publish(next: typeof state) {
    state = next;
    listeners.forEach((listener) => listener());
  }

  function identityChanged() {
    const next = options.session.snapshot().account?.uid ?? null;
    if (owner !== next) {
      owner = next;
      identity++;
      generation++;
      requests.forEach((controller) => controller.abort());
      publish({ settings: DEFAULT_SETTINGS, loading: false, error: null });
    }
  }

  let unsubscribe: (() => void) | undefined =
    options.session.subscribe(identityChanged);

  async function request(path: string, init: RequestInit, current: number) {
    const token = await options.session.accessToken();
    if (current !== identity || !unsubscribe) return null;
    const controller = new AbortController();
    requests.add(controller);
    try {
      const response = await api.request(path, {
        ...init,
        headers: {
          ...init.headers,
          Authorization: `Bearer ${token}`,
        },
        signal: controller.signal,
      });
      return current === identity && !controller.signal.aborted
        ? response
        : null;
    } finally {
      requests.delete(controller);
    }
  }

  return {
    snapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    async load() {
      if (!owner) {
        publish({ settings: DEFAULT_SETTINGS, loading: false, error: null });
        return;
      }
      const current = identity;
      const runId = ++generation;
      publish({ ...state, loading: true, error: null });
      try {
        const response = await request("users/me/content-settings", {}, current);
        if (!response) return;
        const settings = (await response.json()) as ContentSettings;
        if (current !== identity || runId !== generation) return;
        publish({ settings, loading: false, error: null });
      } catch (failure) {
        if (current === identity && runId === generation) {
          publish({
            ...state,
            loading: false,
            error:
              failure instanceof Error
                ? failure.message
                : "โหลดการตั้งค่าระดับเนื้อหาไม่สำเร็จ",
          });
        }
      }
    },
    async save(body: {
      level: ContentLevel;
      confirmAge?: boolean;
      acceptTos?: boolean;
    }) {
      const current = identity;
      const response = await request(
        "users/me/content-settings",
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
        current,
      );
      if (!response) return false;
      const settings = (await response.json()) as ContentSettings;
      if (current !== identity) return false;
      publish({ settings, loading: false, error: null });
      return true;
    },
    activate() {
      if (!unsubscribe) {
        unsubscribe = options.session.subscribe(identityChanged);
        identityChanged();
      }
    },
    dispose() {
      identity++;
      generation++;
      requests.forEach((controller) => controller.abort());
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}
