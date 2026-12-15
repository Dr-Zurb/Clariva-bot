import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePatientsListQuery } from "@/hooks/queries/usePatientsListQuery";
import { PATIENTS_LIST_TIMEOUT_MS } from "@/lib/api/patients";
import type { PatientListFilters, PatientSummary } from "@/types/patient";

const TOTAL = 6500;

function patient(n: number): PatientSummary {
  return {
    id: `p${n}`,
    name: `Test Patient ${n}`,
    phone: "",
    created_at: "2026-01-01T00:00:00.000Z",
  } as PatientSummary;
}

const fetchMock = vi.fn();

/** Made-up clinic of 6,500: answers any page of the list. */
function answerList(url: string) {
  const params = new URL(url, "http://localhost").searchParams;
  const page = Number(params.get("page"));
  const pageSize = Number(params.get("pageSize"));
  const start = (page - 1) * pageSize;
  return new Response(
    JSON.stringify({
      success: true,
      data: {
        patients: Array.from({ length: pageSize }, (_, i) => patient(start + i)),
        total: TOTAL,
        page,
        pageSize,
      },
    }),
    { status: 200 },
  );
}

function render(filters: PatientListFilters) {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(
    ({ filters: f }: { filters: PatientListFilters }) => usePatientsListQuery("tok", f),
    { wrapper, initialProps: { filters } },
  );
}

const requested = () => fetchMock.mock.calls.map(([url]) => new URL(url, "http://localhost").search);

describe("usePatientsListQuery with more patients than the roster holds", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockImplementation(async (url: string) => answerList(url));
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("shows the first pages from one request", async () => {
    const { result, rerender } = render({ page: 1, pageSize: 50 });
    await waitFor(() => expect(result.current.data?.patients).toHaveLength(50));
    expect(result.current.data?.total).toBe(TOTAL);

    rerender({ filters: { page: 4, pageSize: 50 } });
    expect(result.current.data?.patients[0].id).toBe("p150");
    expect(requested()).toEqual(["?page=1&pageSize=200"]);
  });

  it("asks the server for later pages and searches, keeping rows on screen", async () => {
    const { result, rerender } = render({ page: 1, pageSize: 50 });
    await waitFor(() => expect(result.current.data?.patients).toHaveLength(50));

    rerender({ filters: { page: 5, pageSize: 50 } });
    expect(result.current.data?.patients).toHaveLength(50);
    expect(result.current.isPlaceholderData).toBe(true);
    await waitFor(() => expect(result.current.data?.patients[0].id).toBe("p200"));

    rerender({ filters: { q: "test", page: 1, pageSize: 50 } });
    await waitFor(() => expect(requested()).toContain("?q=test&page=1&pageSize=50"));
  });

  it("reports a failed list after one retry, and Retry brings it back", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    fetchMock.mockImplementation(async () => new Response("Internal Server Error", { status: 500 }));
    const { result } = render({ page: 1, pageSize: 50 });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000);
    });
    expect(result.current.error).toBeTruthy();
    expect(result.current.isLoading).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    fetchMock.mockImplementation(async (url: string) => answerList(url));
    await act(async () => {
      void result.current.refetch();
      await vi.advanceTimersByTimeAsync(100);
    });
    expect(result.current.error).toBeNull();
    expect(result.current.data?.patients).toHaveLength(50);
  });

  it("gives up on a list that never answers, without starting over", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    fetchMock.mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError")),
          );
        }),
    );
    const { result } = render({ page: 1, pageSize: 50 });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(PATIENTS_LIST_TIMEOUT_MS + 100);
    });
    expect((result.current.error as Error).message).toMatch(/taking too long/i);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
