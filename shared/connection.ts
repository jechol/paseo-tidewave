import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

export const findTidewaveConnection = defineRpc({
  name: "find-tidewave-connection",
  input: z.object({ workspaceId: z.string() }),
  output: z.object({ url: z.string().optional() }),
});
