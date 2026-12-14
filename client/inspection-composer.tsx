import {
  useComposer,
  useComposers,
  type PluginComposer,
  type PluginComposerItemProps,
  type PluginComposerPillItemProps,
} from "@getpaseo/plugin/client";
import { Icon, Modal } from "@getpaseo/plugin/client/ui";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { inspectionSource, prepareInspectionAttachment } from "../shared/attachment";
import { parseInspection } from "../shared/inspection";
import { InspectionDetails } from "./inspection-card";

function useInspectionAttachment(composer: PluginComposer | undefined) {
  const handledDraft = useRef<string | null>(null);

  useEffect(() => {
    if (!composer || handledDraft.current === composer.prompt) return;

    const prepared = prepareInspectionAttachment(composer.prompt);
    if (!prepared) {
      handledDraft.current = null;
      return;
    }

    handledDraft.current = composer.prompt;
    composer.addAttachment({ sourceId: inspectionSource.id, item: prepared.item });
    composer.setPrompt(prepared.prompt);
  }, [composer]);
}

export function InspectionAgentDraft({ agentId }: PluginComposerPillItemProps) {
  const [composer] = useComposers({ agentId });
  useInspectionAttachment(composer);
  return null;
}

export function InspectionComposer({ theme: { colors } }: PluginComposerItemProps) {
  const composer = useComposer();
  useInspectionAttachment(composer);
  const [previewOpen, setPreviewOpen] = useState(false);
  const attachments = composer.attachments.filter(({ sourceId }) => sourceId === inspectionSource.id);

  if (!attachments.length) return null;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tidewave 첨부 미리보기"
        onPress={() => setPreviewOpen(true)}
        style={({ pressed }) => [styles.button, { opacity: pressed ? 0.6 : 1 }]}
      >
        <Icon name="ScanEye" color={colors.accent} size={16} />
      </Pressable>
      <Modal title="Tidewave 첨부 미리보기" open={previewOpen} onOpenChange={setPreviewOpen}>
        <Modal.Content>
          {attachments.map(({ item }) => {
            const data = parseInspection("<user_prompt></user_prompt>\n" + item.text);
            if (!data) return null;

            return (
              <View key={item.id} style={[styles.details, { backgroundColor: colors.surface1, borderColor: colors.border }]}>
                <InspectionDetails data={data} colors={colors} />
              </View>
            );
          })}
        </Modal.Content>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 30, minWidth: 30, alignItems: "center", justifyContent: "center" },
  details: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 12 },
});
