import assert from "node:assert/strict";
import test from "node:test";
import { draftInspection, parseInspection, promptParts } from "./inspection.ts";

const singleInspection = `<user_prompt>
[selected_element](reference#0) 이건 폰트 키워줘.
</user_prompt>
<context name="current-page">
<url>
http://localhost:3250/example
</url>
<framework-details>
entrypoint: BardWeb.MainLive.render
</framework-details>
</context>
<references>
<reference id="0" type="selected_element">
<description>The user has selected a a element.</description>
<selector>div:nth-of-type(3) > span > a</selector>
<framework-details>
Component rendering tree:
lib/bard_web/components/sidebar.ex:554: Fluxon.Components.Navlist.navlink
</framework-details>
<text-content>
품목
</text-content>
</reference>
</references>`;

const browserContext = `<context name="tidewave-browser-eval">
You can directly access this page by using Tidewave browser_eval tool with sid: demo-page#1
</context>`;

test("shows the element name and the request while retaining the original and trace", () => {
  const original = `이 화면에서 바꿔줘.\n\n${singleInspection}\n\n확인도 해줘.`;
  const inspection = parseInspection(original);
  assert.equal(inspection.original, original);
  assert.equal(inspection.before, "이 화면에서 바꿔줘.");
  assert.equal(inspection.after, "확인도 해줘.");
  assert.equal(inspection.url, "http://localhost:3250/example");
  const [element] = inspection.elements;
  assert.equal(element.selector, "div:nth-of-type(3) > span > a");
  assert.match(element.trace, /sidebar\.ex:554/);
  assert.deepEqual(promptParts(inspection), [
    { text: "" },
    { text: "품목", selected: true },
    { text: " 이건 폰트 키워줘." },
  ]);
});

test("names multiple references and uses the tag for an icon without text", () => {
  const original = singleInspection
    .replace("이건 폰트 키워줘.", "옆에 [selected_element](reference#1) 아이콘을 둬.")
    .replace("</references>", `<reference type='selected_element' id='1'>
<description>The user has selected an svg element.</description>
<selector>button > svg</selector>
</reference>
</references>`)
    .replaceAll("\n", "\r\n");
  const inspection = parseInspection(original);

  assert.deepEqual(
    promptParts(inspection).filter(({ selected }) => selected).map(({ text }) => text),
    ["품목", "<svg>"],
  );
});

test("leaves ordinary, incomplete, and unrelated messages in Paseo's native renderer", () => {
  assert.equal(parseInspection("품목 글자 크기를 키워줘."), undefined);
  assert.equal(parseInspection(singleInspection.replace("</references>", "")), undefined);
  assert.equal(parseInspection(singleInspection.replace('type="selected_element"', 'type="file"')), undefined);
});

test("keeps a page-sized element compact and preserves Tidewave's preview", () => {
  const preview = "청구서 상세\n발송 예약\n수정하기\n묶어서 다운로드... [1770 more characters]";
  const inspection = parseInspection(singleInspection.replace("품목", preview));
  assert.equal(inspection.elements[0].label, "청구서 상세…");
  assert.equal(inspection.elements[0].preview, preview);

  const longLine = "청구서 상세 ".repeat(20);
  const longInspection = parseInspection(singleInspection.replace("품목", longLine));
  assert.ok([...longInspection.elements[0].label].length <= 32);
});

test("keeps the request editable and separates the exact inspection context", () => {
  const draft = draftInspection(`앞의 요청\n\n${singleInspection}\n\n마지막 요청`);
  assert.equal(draft.prompt, "앞의 요청\n\n[품목] 이건 폰트 키워줘.\n\n마지막 요청");
  assert.deepEqual(draft.labels, ["품목"]);
  assert.equal(draft.url, "http://localhost:3250/example");
  assert.ok(draft.contextMarkup.startsWith('<context name="current-page">'));
  assert.match(draft.contextMarkup, /sidebar\.ex:554/);
  assert.doesNotMatch(draft.contextMarkup, /이건 폰트 키워줘|<user_prompt>|앞의 요청|마지막 요청/);
  assert.deepEqual(
    parseInspection("<user_prompt></user_prompt>\n" + draft.contextMarkup).elements,
    parseInspection(singleInspection).elements,
  );
});

test("leaves incomplete and URL-less inspections in the input", () => {
  assert.equal(draftInspection(singleInspection.replace("</references>", "")), undefined);
  assert.equal(draftInspection(singleInspection.replace("http://localhost:3250/example", "file:///private/example")), undefined);
});

test("keeps unwrapped requests editable and attaches the browser context", () => {
  const pageContext = singleInspection.slice(singleInspection.indexOf('<context name="current-page">'))
    .replace("품목", "연체 테스트 청구서 복사");
  const request = "[연체 테스트 청구서 복사] 이건 실제 기능의 어떤걸 재현하는 시나리오야?";
  const followUp = "이렇게 뒤에 태그가 더 오는 느낌.";
  const original = `${request}\n${browserContext}\n\n\n\n${followUp}${pageContext}`;

  const draft = draftInspection(original);
  assert.equal(draft?.prompt, `${request}\n${followUp}`);
  assert.equal(draft.url, "http://localhost:3250/example");
  assert.equal(draft.contextMarkup, `${browserContext}\n\n${pageContext.replace("</context>\n<references>", "</context>\n\n<references>")}`);
  assert.deepEqual(draft.labels, ["연체 테스트 청구서 복사"]);
  assert.deepEqual(
    promptParts(parseInspection(original)).filter(({ selected }) => selected),
    [{ text: "연체 테스트 청구서 복사", selected: true }],
  );
  assert.deepEqual(
    parseInspection(`<user_prompt></user_prompt>\n${draft.contextMarkup}`).elements,
    parseInspection(original).elements,
  );
});

test("attaches browser context after the references in wrapped and unwrapped requests", () => {
  for (const original of [singleInspection, singleInspection.replace(/<\/?user_prompt>/g, "")]) {
    const draft = draftInspection(`${original}\n\n${browserContext}\n\n확인도 해줘.`);
    assert.equal(draft?.prompt, "[품목] 이건 폰트 키워줘.\n\n확인도 해줘.");
    assert.ok(draft.contextMarkup.endsWith(`</references>\n\n${browserContext}`));
  }
  assert.equal(draftInspection(`브라우저를 확인해줘.\n${browserContext}`), undefined);
});
