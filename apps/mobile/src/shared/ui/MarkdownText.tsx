import { Fragment, type ReactNode } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import { spacing, typography, useTheme } from "@/shared/theme";

export interface MarkdownTextProps {
  readonly content: string;
}

const INLINE_PATTERN =
  /(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)\s]+\)|\*[^*]+\*|_[^_]+_)/g;

function renderInline(
  text: string,
  colors: ReturnType<typeof useTheme>["colors"],
  keyPrefix: string,
): ReactNode[] {
  const parts = text.split(INLINE_PATTERN);
  return parts.map((part, index) => {
    const key = `${keyPrefix}-${index}`;
    if (!part) {
      return null;
    }

    if (
      (part.startsWith("**") && part.endsWith("**")) ||
      (part.startsWith("__") && part.endsWith("__"))
    ) {
      return (
        <Text key={key} style={[styles.bold, { color: colors.ink }]}>
          {part.slice(2, -2)}
        </Text>
      );
    }

    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <Text
          key={key}
          style={[
            styles.inlineCode,
            {
              color: colors.ink,
              backgroundColor: colors.canvas,
            },
          ]}
        >
          {part.slice(1, -1)}
        </Text>
      );
    }

    if (part.startsWith("[")) {
      const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(part);
      if (linkMatch) {
        const [, label, url] = linkMatch;
        return (
          <Text
            key={key}
            accessibilityRole="link"
            onPress={() => {
              void Linking.openURL(url);
            }}
            style={[styles.link, { color: colors.brand }]}
          >
            {label}
          </Text>
        );
      }
    }

    if (
      (part.startsWith("*") && part.endsWith("*")) ||
      (part.startsWith("_") && part.endsWith("_"))
    ) {
      return (
        <Text key={key} style={styles.italic}>
          {part.slice(1, -1)}
        </Text>
      );
    }

    return <Fragment key={key}>{part}</Fragment>;
  });
}

export function MarkdownText({ content }: MarkdownTextProps) {
  const { colors } = useTheme();
  const lines = content.replace(/\r\n/g, "\n").split("\n");

  const blocks: ReactNode[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed.length === 0) {
      continue;
    }

    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const headingStyle =
        level === 1 ? styles.h1 : level === 2 ? styles.h2 : styles.h3;
      blocks.push(
        <Text key={`b-${i}`} style={[headingStyle, { color: colors.ink }]}>
          {renderInline(text, colors, `h-${i}`)}
        </Text>,
      );
      continue;
    }

    const quoteMatch = /^>\s+(.+)$/.exec(trimmed);
    if (quoteMatch) {
      blocks.push(
        <View
          key={`b-${i}`}
          style={[
            styles.blockquote,
            { borderLeftColor: colors.line, backgroundColor: colors.canvas },
          ]}
        >
          <Text style={[styles.body, { color: colors.muted }]}>
            {renderInline(quoteMatch[1], colors, `q-${i}`)}
          </Text>
        </View>,
      );
      continue;
    }

    const bulletMatch = /^[-*]\s+(.+)$/.exec(trimmed);
    if (bulletMatch) {
      blocks.push(
        <View key={`b-${i}`} style={styles.listRow}>
          <Text style={[styles.bullet, { color: colors.muted }]}>•</Text>
          <Text style={[styles.listText, { color: colors.muted }]}>
            {renderInline(bulletMatch[1], colors, `ul-${i}`)}
          </Text>
        </View>,
      );
      continue;
    }

    const orderedMatch = /^(\d+)\.\s+(.+)$/.exec(trimmed);
    if (orderedMatch) {
      blocks.push(
        <View key={`b-${i}`} style={styles.listRow}>
          <Text style={[styles.bullet, { color: colors.muted }]}>
            {orderedMatch[1]}.
          </Text>
          <Text style={[styles.listText, { color: colors.muted }]}>
            {renderInline(orderedMatch[2], colors, `ol-${i}`)}
          </Text>
        </View>,
      );
      continue;
    }

    blocks.push(
      <Text key={`b-${i}`} style={[styles.body, { color: colors.muted }]}>
        {renderInline(trimmed, colors, `p-${i}`)}
      </Text>,
    );
  }

  return <View style={styles.container}>{blocks}</View>;
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  h1: {
    ...typography.title,
    marginTop: spacing.xs,
  },
  h2: {
    ...typography.sectionTitle,
    marginTop: spacing.xs,
  },
  h3: {
    ...typography.bodyStrong,
    marginTop: spacing.xs,
  },
  body: {
    ...typography.body,
  },
  bold: {
    fontWeight: "700",
  },
  italic: {
    fontStyle: "italic",
  },
  inlineCode: {
    fontFamily: "monospace",
    fontSize: 14,
  },
  link: {
    textDecorationLine: "underline",
  },
  blockquote: {
    borderLeftWidth: 3,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: 6,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.xs,
    paddingLeft: spacing.xs,
  },
  bullet: {
    ...typography.body,
    minWidth: 16,
  },
  listText: {
    ...typography.body,
    flex: 1,
  },
});
