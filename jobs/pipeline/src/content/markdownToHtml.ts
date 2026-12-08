function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function renderInlineMarkdown(text: string): string {
  let out = escapeHtml(text);
  // [라벨](https://...) 링크
  out = out.replace(
    /\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>',
  );
  // **강조**
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  // `코드`
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  return out;
}

/**
 * 생성된 마크다운 초안을 블로그 붙여넣기 및 미리보기용 안전 HTML로 변환합니다.
 */
export function markdownToSafeHtml(markdown: string): string {
  const lines = markdown.split(/\r?\n/);
  const htmlBlocks: string[] = [];
  let inList = false;
  let inTable = false;
  let tableHeaderParsed = false;

  const closeList = () => {
    if (inList) {
      htmlBlocks.push('</ul>');
      inList = false;
    }
  };

  const closeTable = () => {
    if (inTable) {
      htmlBlocks.push('</tbody></table>');
      inTable = false;
      tableHeaderParsed = false;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      closeList();
      closeTable();
      continue;
    }

    // 마크다운 표 처리
    if (line.startsWith('|') && line.endsWith('|')) {
      closeList();
      const cells = line
        .slice(1, -1)
        .split('|')
        .map((c) => c.trim());

      if (cells.every((c) => /^:?-+:?$/.test(c))) {
        tableHeaderParsed = true;
        continue;
      }

      if (!inTable) {
        inTable = true;
        tableHeaderParsed = false;
        htmlBlocks.push('<table><thead><tr>');
        for (const cell of cells) {
          htmlBlocks.push(`<th>${renderInlineMarkdown(cell)}</th>`);
        }
        htmlBlocks.push('</tr></thead><tbody>');
      } else {
        if (!tableHeaderParsed) tableHeaderParsed = true;
        htmlBlocks.push('<tr>');
        for (const cell of cells) {
          htmlBlocks.push(`<td>${renderInlineMarkdown(cell)}</td>`);
        }
        htmlBlocks.push('</tr>');
      }
      continue;
    }

    closeTable();

    if (line.startsWith('### ')) {
      closeList();
      htmlBlocks.push(`<h3>${renderInlineMarkdown(line.slice(4))}</h3>`);
      continue;
    }
    if (line.startsWith('## ')) {
      closeList();
      htmlBlocks.push(`<h2>${renderInlineMarkdown(line.slice(3))}</h2>`);
      continue;
    }
    if (line.startsWith('# ')) {
      closeList();
      htmlBlocks.push(`<h1>${renderInlineMarkdown(line.slice(2))}</h1>`);
      continue;
    }
    if (line.startsWith('> ')) {
      closeList();
      htmlBlocks.push(`<blockquote><p>${renderInlineMarkdown(line.slice(2))}</p></blockquote>`);
      continue;
    }
    if (line.startsWith('- ')) {
      if (!inList) {
        htmlBlocks.push('<ul>');
        inList = true;
      }
      htmlBlocks.push(`<li>${renderInlineMarkdown(line.slice(2))}</li>`);
      continue;
    }

    closeList();
    htmlBlocks.push(`<p>${renderInlineMarkdown(line)}</p>`);
  }

  closeList();
  closeTable();

  return htmlBlocks.join('\n');
}
