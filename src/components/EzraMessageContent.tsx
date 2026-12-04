import React from 'react';
import { ScrollView, Text as NativeText, View } from 'react-native';
import { EzraFontText as Text } from './EzraFont';

type Props = { content: string; selectable?: boolean };

function InlineText({ value, selectable = true }: { value: string; selectable?: boolean }) {
  const parts = value.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g).filter(Boolean);
  return (
    <Text selectable={selectable} style={[styles.paragraphText, /[\u0590-\u08FF]/.test(value) ? styles.rtlText : styles.ltrText]}>
      {parts.map((part, index) => {
        if (part.startsWith('**') && part.endsWith('**')) return <Text key={index} style={styles.bold}>{part.slice(2, -2)}</Text>;
        if (part.startsWith('*') && part.endsWith('*')) return <Text key={index} style={styles.italic}>{part.slice(1, -1)}</Text>;
        if (part.startsWith('`') && part.endsWith('`')) return <Text key={index} style={styles.inlineCode}>{part.slice(1, -1)}</Text>;
        return <Text key={index}>{part}</Text>;
      })}
    </Text>
  );
}

const isTableRow = (line: string) => line.trim().startsWith('|') && line.trim().endsWith('|');
const parseCells = (line: string) => line.trim().replace(/^\||\|$/g, '').split('|').map(cell => cell.trim());

export default function EzraMessageContent({ content, selectable = true }: Props) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let paragraph: string[] = [];
  let listItems: { text: string; ordered: boolean; number?: string }[] = [];
  let codeLines: string[] = [];
  let inCode = false;

  const flushParagraph = (key: string) => {
    if (!paragraph.length) return;
    blocks.push(<View key={key} style={styles.paragraph}><InlineText value={paragraph.join('\n')} selectable={selectable} /></View>);
    paragraph = [];
  };
  const flushList = (key: string) => {
    if (!listItems.length) return;
    blocks.push(<View key={key} style={styles.list}>
      {listItems.map((item, index) => <View key={index} style={styles.listRow}>
        <Text style={styles.listMarker}>{item.ordered ? (item.number || String(index + 1)) + '.' : '•'}</Text>
        <View style={styles.listBody}><InlineText value={item.text} selectable={selectable} /></View>
      </View>)}
    </View>);
    listItems = [];
  };

  for (let index = 0; index < lines.length; index++) {
    const rawLine = lines[index];
    const trimmed = rawLine.trim();

    if (trimmed.startsWith('```')) {
      flushParagraph('p' + index); flushList('l' + index);
      if (inCode) {
        blocks.push(<ScrollView key={'code' + index} horizontal showsHorizontalScrollIndicator={false} style={styles.codeBlock}>
          <NativeText selectable={selectable} style={styles.codeText}>{codeLines.join('\n')}</NativeText>
        </ScrollView>);
        codeLines = [];
      }
      inCode = !inCode;
      continue;
    }
    if (inCode) { codeLines.push(rawLine); continue; }
    if (!trimmed) { flushParagraph('p' + index); flushList('l' + index); continue; }

    if (isTableRow(trimmed)) {
      flushParagraph('p' + index); flushList('l' + index);
      const tableLines = [trimmed];
      let cursor = index + 1;
      while (cursor < lines.length && isTableRow(lines[cursor].trim())) { tableLines.push(lines[cursor].trim()); cursor++; }
      const rows = tableLines.map(parseCells).filter(row => !row.every(cell => /^:?-{3,}:?$/.test(cell)));
      if (rows.length) {
        const headers = rows[0];
        blocks.push(<ScrollView key={'table' + index} horizontal showsHorizontalScrollIndicator={false} style={styles.tableScroll}>
          <View style={styles.table}>
            <View style={styles.tableRow}>{headers.map((cell, cellIndex) =>
              <View key={cellIndex} style={[styles.tableCell, styles.tableHeaderCell]}><InlineText value={cell} selectable={selectable} /></View>
            )}</View>
            {rows.slice(1).map((row, rowIndex) => <View key={rowIndex} style={styles.tableRow}>
              {headers.map((_, cellIndex) => <View key={cellIndex} style={styles.tableCell}><InlineText value={row[cellIndex] || ''} selectable={selectable} /></View>)}
            </View>)}
          </View>
        </ScrollView>);
      }
      index = cursor - 1;
      continue;
    }

    const heading = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      flushParagraph('p' + index); flushList('l' + index);
      blocks.push(<Text key={'h' + index} selectable={selectable} style={[heading[1].length === 1 ? styles.heading1 : heading[1].length === 2 ? styles.heading2 : styles.heading3, /[\u0590-\u08FF]/.test(heading[2]) ? styles.rtlText : styles.ltrText]}>{heading[2]}</Text>);
      continue;
    }
    const bullet = trimmed.match(/^[-*•]\s+(.+)$/);
    const ordered = trimmed.match(/^(\d{1,2})[.)]\s+(.+)$/);
    if (bullet || ordered) {
      flushParagraph('p' + index);
      listItems.push(bullet ? { text: bullet[1], ordered: false } : { text: ordered![2], ordered: true, number: ordered![1] });
      continue;
    }
    flushList('l' + index);
    if (/^>\s?/.test(trimmed)) {
      flushParagraph('p' + index);
      blocks.push(<View key={'quote' + index} style={styles.quote}><InlineText value={trimmed.replace(/^>\s?/, '')} selectable={selectable} /></View>);
      continue;
    }
    if (/^([-*_])\1\1+$/.test(trimmed)) {
      flushParagraph('p' + index);
      blocks.push(<View key={'hr' + index} style={styles.rule} />);
      continue;
    }
    paragraph.push(rawLine);
  }

  flushParagraph('pend'); flushList('lend');
  if (inCode && codeLines.length) blocks.push(<ScrollView key="code-tail" horizontal showsHorizontalScrollIndicator={false} style={styles.codeBlock}>
    <NativeText selectable={selectable} style={styles.codeText}>{codeLines.join('\n')}</NativeText>
  </ScrollView>);
  return <View style={styles.root}>{blocks}</View>;
}

const styles = {
  root: { gap: 9 } as const,
  paragraph: { width: '100%' as const },
  paragraphText: { color: '#F1F3F8', fontSize: 15, lineHeight: 27 },
  rtlText: { textAlign: 'right' as const, writingDirection: 'rtl' as const },
  ltrText: { textAlign: 'left' as const, writingDirection: 'ltr' as const },
  bold: { fontWeight: '800' as const, color: '#FFFFFF' },
  italic: { fontStyle: 'italic' as const, color: '#E1E6F4' },
  inlineCode: { color: '#A9C4FF', backgroundColor: '#20283A', fontSize: 13 },
  heading1: { color: '#FFFFFF', fontSize: 19, lineHeight: 28, fontWeight: '800' as const },
  heading2: { color: '#F1F4FF', fontSize: 17, lineHeight: 26, fontWeight: '800' as const },
  heading3: { color: '#DDE5FA', fontSize: 15, lineHeight: 24, fontWeight: '700' as const },
  list: { gap: 7, paddingHorizontal: 2 },
  listRow: { flexDirection: 'row-reverse' as const, alignItems: 'flex-start' as const, gap: 8 },
  listMarker: { color: '#8EACFF', fontSize: 15, lineHeight: 27, minWidth: 16, textAlign: 'center' as const },
  listBody: { flex: 1, minWidth: 0 },
  quote: { borderRightWidth: 3, borderRightColor: '#6487E8', paddingRight: 11, paddingVertical: 5, backgroundColor: '#141B2A', borderRadius: 7 },
  rule: { height: 1, backgroundColor: '#303747', marginVertical: 5 },
  codeBlock: { backgroundColor: '#0D111B', borderRadius: 12, borderWidth: 1, borderColor: '#30394D', padding: 12, maxWidth: '100%' as const },
  codeText: { color: '#C6D4F5', fontSize: 12, lineHeight: 20, fontFamily: 'monospace', textAlign: 'left' as const },
  tableScroll: { maxWidth: '100%' as const, borderRadius: 10 },
  table: { borderWidth: 1, borderColor: '#30394D', borderRadius: 10, overflow: 'hidden' as const, minWidth: 220 },
  tableRow: { flexDirection: 'row-reverse' as const, borderBottomWidth: 1, borderBottomColor: '#30394D' },
  tableCell: { minWidth: 96, maxWidth: 180, paddingHorizontal: 10, paddingVertical: 9, borderLeftWidth: 1, borderLeftColor: '#30394D', justifyContent: 'center' as const },
  tableHeaderCell: { backgroundColor: '#1A2338' },
};
