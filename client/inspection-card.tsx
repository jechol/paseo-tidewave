import type { PluginTimelineItemProps } from "@getpaseo/plugin/client";
import { Icon, copyText, useToast } from "@getpaseo/plugin/client/ui";
import { useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { type Inspection, promptParts } from "../shared/inspection";

type Colors = PluginTimelineItemProps["theme"]["colors"];

function DetailsText({ colors, label, text }: { colors: Colors; label: string; text: string }) {
  if (!text) return null;

  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: colors.foregroundMuted }]}>{label}</Text>
      <Text selectable style={[styles.code, { color: colors.foreground }]}>{text}</Text>
    </View>
  );
}

export function InspectionCard({ item: { data }, theme: { colors } }: PluginTimelineItemProps<Inspection>) {
  const [expanded, setExpanded] = useState(false);
  const parts = promptParts(data);

  return (
    <View style={[styles.card, { backgroundColor: colors.surface1, borderColor: colors.border, borderLeftColor: colors.accent }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tidewave 요소 정보"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded(!expanded)}
        style={({ pressed }) => [styles.header, pressed && styles.pressed]}
      >
        <Icon name="MousePointer2" color={colors.accent} size={14} />
        <Text style={[styles.title, { color: colors.foregroundMuted }]}>Tidewave Inspector</Text>
        <Icon name={expanded ? "ChevronUp" : "ChevronDown"} color={colors.foregroundMuted} size={15} />
      </Pressable>
      {data.before && <Text selectable style={[styles.context, { color: colors.foregroundMuted }]}>{data.before}</Text>}
      <Text selectable style={[styles.prompt, { color: colors.foreground }]}>
        {parts.map(({ text, selected }, index) =>
          selected
            ? <Text key={index} style={[styles.element, { color: colors.accent, backgroundColor: colors.surface2 }]}>{` ${text} `}</Text>
            : text,
        )}
      </Text>
      {!parts.some(({ selected }) => selected) && (
        <View style={styles.elementList}>
          {data.elements.map(({ id, label }) => (
            <Text key={id} style={[styles.element, styles.elementTag, { color: colors.accent, backgroundColor: colors.surface2 }]}>{label}</Text>
          ))}
        </View>
      )}
      {data.after && <Text selectable style={[styles.context, { color: colors.foregroundMuted }]}>{data.after}</Text>}
      {expanded && (
        <View style={[styles.details, { borderColor: colors.border }]} testID="tidewave-inspection-details">
          <InspectionDetails data={data} colors={colors} original={data.original} />
        </View>
      )}
    </View>
  );
}

export function InspectionDetails({ data, colors, original }: { data: Inspection; colors: Colors; original?: string }) {
  const toast = useToast();

  async function copyOriginal() {
    if (!original) return;
    try {
      await copyText(original);
      toast.show("Tidewave 원문을 복사했어요.");
    } catch {
      toast.error("Tidewave 원문을 복사하지 못했어요.");
    }
  }

  return (
    <View style={styles.detailFields}>
      <DetailsText colors={colors} label="페이지" text={data.url} />
      {data.elements.map(({ id, label, selector, preview, trace }) => (
        <View key={id} style={styles.trace}>
          <Text style={[styles.detailTitle, { color: colors.foreground }]}>{label}</Text>
          {preview !== label && <DetailsText colors={colors} label="텍스트 미리보기" text={preview} />}
          <DetailsText colors={colors} label="CSS selector" text={selector} />
          <DetailsText colors={colors} label="렌더링 경로" text={trace} />
        </View>
      ))}
      {original && (
        <Pressable
          accessibilityRole="button"
          onPress={() => void copyOriginal()}
          style={({ pressed }) => [styles.copy, pressed && styles.pressed]}
        >
          <Icon name="Copy" color={colors.accent} size={13} />
          <Text style={[styles.fieldLabel, { color: colors.accent }]}>원문 복사</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderLeftWidth: 3, borderRadius: 12, marginVertical: 4, overflow: "hidden" },
  header: { flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 12, paddingTop: 9, paddingBottom: 6 },
  title: { flex: 1, fontSize: 12, lineHeight: 16, fontWeight: "600" },
  prompt: { paddingHorizontal: 12, marginBottom: 11, fontSize: 14, lineHeight: 22 },
  context: { paddingHorizontal: 12, marginBottom: 8, fontSize: 13, lineHeight: 19 },
  element: { fontWeight: "700" },
  elementList: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginHorizontal: 12, marginBottom: 10 },
  elementTag: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5, fontSize: 12 },
  details: { borderTopWidth: 1, padding: 12 },
  detailFields: { gap: 12 },
  field: { gap: 4 },
  fieldLabel: { fontSize: 12, fontWeight: "600", lineHeight: 16 },
  code: { fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", fontSize: 12, lineHeight: 18 },
  trace: { gap: 8 },
  detailTitle: { fontSize: 13, fontWeight: "700" },
  copy: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 5, paddingVertical: 4 },
  pressed: { opacity: 0.65 },
});
