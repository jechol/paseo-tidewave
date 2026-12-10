import { PluginAttachmentItemSchema, PluginAttachmentSearchPayloadSchema, defineAttachmentSource, defineRpc } from "@getpaseo/plugin";
import { z } from "zod";
import { draftInspection } from "./inspection";

const searchInspection = defineRpc({
  name: "search-inspection",
  input: z.object({ query: z.string() }),
  output: PluginAttachmentSearchPayloadSchema,
});

export const inspectionSource = defineAttachmentSource({
  id: "tidewave-element",
  title: "Tidewave",
  pickerTitle: "Tidewave 요소 첨부",
  searchPlaceholder: "Tidewave Inspector 내용을 붙여넣으세요",
  icon: "MousePointer2",
  search: searchInspection,
});

export function prepareInspectionAttachment(text: string) {
  const draft = draftInspection(text);
  if (!draft) return;

  // The same page and rendering context must produce the same draft attachment.
  let hash = 2166136261;
  for (let index = 0; index < draft.contextMarkup.length; index++) {
    hash = Math.imul(hash ^ draft.contextMarkup.charCodeAt(index), 16777619);
  }

  const [first, ...remaining] = draft.labels;
  const title = remaining.length ? `${first} 외 ${remaining.length}개` : first;
  const item = PluginAttachmentItemSchema.safeParse({
    id: `${draft.contextMarkup.length}-${(hash >>> 0).toString(36)}`,
    identifier: "Inspector",
    title,
    url: draft.url,
    text: draft.contextMarkup,
    resourceType: "selected-element",
  });
  if (item.success) return { prompt: draft.prompt, item: item.data };
}
