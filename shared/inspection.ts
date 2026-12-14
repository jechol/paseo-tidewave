import { z } from "zod";

const elementSchema = z.object({
  id: z.string(),
  label: z.string(),
  selector: z.string(),
  preview: z.string(),
  trace: z.string(),
});

export const inspectionSchema = z.object({
  before: z.string(),
  prompt: z.string(),
  after: z.string(),
  url: z.string(),
  elements: z.array(elementSchema).min(1),
  original: z.string(),
});

export type Inspection = z.infer<typeof inspectionSchema>;

const contextBody = String.raw`(?:(?!</context>)[\s\S])*`;
const contextTag = String.raw`<context\b[^>]*>${contextBody}</context>`;
const contextBlock = new RegExp(String.raw`<context\b([^>]*)>(${contextBody})</context>(?:[ \t]*\r?\n)*`, "g");
const inspectionBlock = new RegExp(
  String.raw`(?:<user_prompt>([\s\S]*?)</user_prompt>((?:\s*${contextTag})*)\s*|((?:${contextTag}\s*)+))<references>([\s\S]*?)</references>`,
);
const referenceBlock = /<reference\b([^>]*)>([\s\S]*?)<\/reference>/g;

function field(body: string, tag: string): string {
  return new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`).exec(body)?.[1].trim() ?? "";
}

function attribute(attributes: string, name: string): string | undefined {
  return new RegExp(`(?:^|\\s)${name}\\s*=\\s*(["'])(.*?)\\1`).exec(attributes)?.[2];
}

function takeBrowserContext(text: string, contexts: string[]) {
  return text.replace(contextBlock, (markup, attributes: string) => {
    if (attribute(attributes, "name") !== "tidewave-browser-eval") return markup;
    contexts.push(markup.trimEnd());
    return "";
  });
}

function elementLabel(preview: string): string {
  const text = preview.replace(/\s*\[\d+ more characters\]$/i, "").trim();
  const lines = [...new Set(text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean))];
  const first = lines[0];
  if (!first) return "";

  const characters = [...first];
  if (characters.length > 32) return characters.slice(0, 31).join("").trimEnd() + "…";
  if (lines.length > 1 && !first.endsWith("…")) return first + "…";
  return first;
}

function readInspection(original: string) {
  const block = inspectionBlock.exec(original);
  if (!block) return;

  const [markup, wrappedPrompt, wrappedContext, unwrappedContext, references] = block;
  const context = wrappedContext ?? unwrappedContext;
  const currentPage = [...context.matchAll(contextBlock)].find(([, attributes]) =>
    attribute(attributes, "name") === "current-page",
  )?.[2];
  if (wrappedPrompt === undefined && currentPage === undefined) return;

  const elements = new Map<string, Inspection["elements"][number]>();

  for (const [, attributes, body] of references.matchAll(referenceBlock)) {
    const id = attribute(attributes, "id");
    if (!id || attribute(attributes, "type") !== "selected_element") continue;

    const selector = field(body, "selector");
    const trace = field(body, "framework-details");
    const preview = field(body, "text-content");
    const text = elementLabel(preview);
    const description = field(body, "description");
    const tag = /selected (?:a|an) ([\w-]+) element\b/i.exec(description)?.[1];
    if (!text && !selector && !trace && !tag) continue;

    elements.set(id, {
      id,
      label: text || (tag ? `<${tag}>` : "선택한 요소"),
      selector,
      preview,
      trace,
    });
  }

  if (elements.size === 0) return;

  const leadingContexts: string[] = [];
  const trailingContexts: string[] = [];
  const leadingText = takeBrowserContext(original.slice(0, block.index), leadingContexts);
  const before = wrappedPrompt === undefined ? "" : leadingText;
  const prompt = wrappedPrompt === undefined ? leadingText : takeBrowserContext(wrappedPrompt, leadingContexts);
  const after = takeBrowserContext(original.slice(block.index + markup.length), trailingContexts);
  const inspection: Inspection = {
    before: before.trim(),
    prompt: prompt.trim(),
    after: after.trim(),
    url: field(currentPage ?? context, "url"),
    elements: [...elements.values()],
    original,
  };

  return {
    inspection,
    before,
    after,
    contextMarkup: [...leadingContexts, context.trim(), `<references>${references}</references>`, ...trailingContexts]
      .filter(Boolean)
      .join("\n\n"),
  };
}

export function parseInspection(original: string): Inspection | undefined {
  return readInspection(original)?.inspection;
}

export function draftInspection(original: string) {
  const parsed = readInspection(original);
  if (!parsed) return;

  const { inspection, before, after, contextMarkup } = parsed;
  if (!/^https?:\/\//i.test(inspection.url)) return;

  const prompt = promptParts(inspection)
    .map(({ text, selected }) => selected ? `[${text}]` : text)
    .join("");
  return {
    prompt: before + prompt + after,
    contextMarkup,
    url: inspection.url,
    labels: inspection.elements.map(({ label }) => label),
  };
}

export function promptParts({ elements, prompt }: Inspection) {
  const labels = new Map(elements.map(({ id, label }) => [id, label]));
  const elementNames = new Set(labels.values());
  const parts: Array<{ text: string; selected?: true }> = [];
  let offset = 0;

  for (const match of prompt.matchAll(/\[([^\]\r\n]+)\](?:\(reference#([\w-]+)\)|(?!\())/g)) {
    const [, text, referenceId] = match;
    const label = referenceId ? labels.get(referenceId) : elementNames.has(text) ? text : undefined;
    if (!label) continue;

    parts.push({ text: prompt.slice(offset, match.index) }, { text: label, selected: true });
    offset = match.index + match[0].length;
  }

  parts.push({ text: prompt.slice(offset) });
  return parts;
}
