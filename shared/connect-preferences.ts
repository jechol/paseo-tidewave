import { defineSettings } from "@getpaseo/plugin";
import { z } from "zod";

export const connectPreferences = defineSettings({
  id: "connect",
  scope: "device",
  version: 2,
  schema: z.object({
    autoOpen: z.boolean().default(true),
    showButton: z.boolean().default(true),
  }),
  migrate(values) {
    const { autoOpen } = z.object({ autoOpen: z.enum(["agent", "workspace", "off"]).optional() }).parse(values);
    return { autoOpen: autoOpen !== "off" };
  },
});
