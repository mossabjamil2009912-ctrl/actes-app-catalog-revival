import { z } from "zod";
export type Msg = { role: "user" | "assistant"; content: string };
const messagesSchema = z.object({ messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(20000) })).max(100).optional() });
export function cleanMsgs(input: unknown) {
  const d = messagesSchema.parse(input);
  return {
    messages: (d?.messages ?? []).slice(-10).map((m) => ({
      role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
      content: String(m.content).slice(0, 2000),
    })),
  };
}

