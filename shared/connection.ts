import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

export const findTidewaveConnection = defineRpc({
  name: "find-tidewave-connection",
  input: z.object({ workspaceId: z.string(), browserTab: z.boolean().optional() }),
  output: z.object({ url: z.string().optional() }),
});

export const checkTidewaveConnect = defineRpc({
  name: "check-tidewave-connect",
  input: z.object({ connectUrl: z.string() }),
  output: z.object({ url: z.string().optional() }),
});
