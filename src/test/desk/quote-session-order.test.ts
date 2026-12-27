import { afterEach, expect, it, vi } from "vitest";
import { fetchWithQuoteSession, QUOTE_SESSION_HEADER, setQuoteSessionToken } from "@/lib/desk/quote-session-transport";
afterEach(()=>{vi.unstubAllGlobals();setQuoteSessionToken("");});
it("starts a background document RPC only after the quote save returns its verified ownership",async()=>{
  setQuoteSessionToken("old-test-session");
  let finish!: (response:Response)=>void;
  const fetcher=vi.fn().mockImplementationOnce(()=>new Promise<Response>(resolve=>{finish=resolve;}))
    .mockResolvedValue(new Response("prepared"));
  vi.stubGlobal("fetch",fetcher);
  const save=fetchWithQuoteSession("/rpc/save");
  await vi.waitFor(()=>expect(fetcher).toHaveBeenCalledOnce());
  const prepare=fetchWithQuoteSession("/rpc/prepare");
  expect(fetcher).toHaveBeenCalledOnce();
  finish(new Response("saved",{headers:{[QUOTE_SESSION_HEADER]:"new-owned-test-session"}}));
  await Promise.all([save,prepare]);
  expect(new Headers(fetcher.mock.calls[1]?.[1].headers).get(QUOTE_SESSION_HEADER)).toBe("new-owned-test-session");
});