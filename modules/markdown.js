(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    root.StudyFlowMarkdown = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getKatex(opts) {
    if (opts && opts.katex) return opts.katex;
    if (typeof globalThis !== 'undefined' && globalThis.katex) return globalThis.katex;
    return null;
  }

  function renderMath(expr, displayMode, katex) {
    const clean = String(expr || '').trim();
    if (!clean) return displayMode ? '' : '';
    if (!katex || typeof katex.renderToString !== 'function') {
      return displayMode
        ? `<div class="md-math-block md-math-fallback">$$${escapeHtml(clean)}$$</div>`
        : `<span class="md-math-inline md-math-fallback">$${escapeHtml(clean)}$</span>`;
    }
    try {
      const rendered = katex.renderToString(clean, {
        displayMode: Boolean(displayMode),
        throwOnError: false,
        strict: false,
        trust: false,
      });
      return displayMode ? `<div class="md-math-block">${rendered}</div>` : rendered;
    } catch (_) {
      return displayMode
        ? `<div class="md-math-block md-math-fallback">$$${escapeHtml(clean)}$$</div>`
        : `<span class="md-math-inline md-math-fallback">$${escapeHtml(clean)}$</span>`;
    }
  }

  // Inline tokenizer with strict safety order:
  // 1. Inline code (`...`) extracted FIRST so $ inside code is never parsed as LaTeX.
  // 2. Conservative inline math ($...$):
  //    - opening $ not preceded by \ and not followed by whitespace or $
  //    - closing $ not preceded by whitespace or \ and not immediately followed by a digit [0-9]
  //    - avoids matching currency like "$5 to $10" or "$5 and $10"
  // 3. Remaining plain text is HTML-escaped BEFORE bold/italic replacements (zero XSS).
  function renderInlineToHtml(text, katex) {
    const raw = String(text || '');
    const tokens = [];
    const pushToken = (html) => {
      const key = `\u0000SFTOK${tokens.length}\u0000`;
      tokens.push(html);
      return key;
    };

    // Step 1: Protect inline code spans
    let work = raw.replace(/`([^`\r\n]+)`/g, (_, code) =>
      pushToken(`<code class="md-code">${escapeHtml(code)}</code>`)
    );

    // Step 2: Conservative inline math ($...$) scan (character-by-character so edge cases are exact)
    let out = '';
    let i = 0;
    while (i < work.length) {
      const ch = work[i];
      if (ch === '$') {
        const prev = i > 0 ? work[i - 1] : '';
        const next = i + 1 < work.length ? work[i + 1] : '';
        const isEscaped = prev === '\\';
        const isDouble = next === '$';
        const openValid = !isEscaped && !isDouble && next !== '' && !/\s/.test(next);
        if (openValid) {
          let closeIdx = -1;
          for (let j = i + 1; j < work.length; j++) {
            if (work[j] === '$') {
              const cPrev = work[j - 1];
              const cNext = j + 1 < work.length ? work[j + 1] : '';
              if (cPrev !== '\\' && cPrev !== '$' && !/\s/.test(cPrev)) {
                // Reject if immediately followed by a digit (currency like "$5 to $10")
                if (!/[0-9]/.test(cNext)) {
                  closeIdx = j;
                  break;
                }
              }
            }
          }
          if (closeIdx > i + 1) {
            const inner = work.slice(i + 1, closeIdx);
            // Extra currency safety: if content contains standalone "$", skip
            if (!inner.includes('\u0000SFTOK')) {
              out += pushToken(renderMath(inner, false, katex));
              i = closeIdx + 1;
              continue;
            }
          }
        }
      }
      out += ch;
      i++;
    }

    // Step 3: Escape ALL remaining plain text before formatting **bold** / *italic*
    let escaped = escapeHtml(out);
    escaped = escaped.replace(/\\\$/g, '$');
    escaped = escaped.replace(/\*\*([^*\r\n]+)\*\*/g, '<strong>$1</strong>');
    escaped = escaped.replace(/\*([^*\r\n]+)\*/g, '<em>$1</em>');

    // Step 4: Restore inline code and KaTeX placeholders
    escaped = escaped.replace(/\u0000SFTOK(\d+)\u0000/g, (_, idx) => tokens[Number(idx)] || '');
    return escaped;
  }

  function renderMarkdownToHtml(text, opts = {}) {
    const katex = getKatex(opts);
    const lines = String(text || '').split(/\r?\n/);
    const chunks = [];
    let inCode = false;
    let codeBuf = [];
    let inMath = false;
    let mathBuf = [];

    const flushCode = () => {
      if (!codeBuf.length) return;
      chunks.push(`<pre class="md-pre"><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`);
      codeBuf = [];
    };

    const flushMath = () => {
      const expr = mathBuf.join('\n').trim();
      mathBuf = [];
      if (expr) chunks.push(renderMath(expr, true, katex));
    };

    for (let idx = 0; idx < lines.length; idx++) {
      const raw = lines[idx];
      const trimmed = raw.trim();

      // 1. Fenced code blocks ALWAYS take highest precedence
      if (trimmed.startsWith('```')) {
        if (inCode) {
          flushCode();
          inCode = false;
        } else {
          if (inMath) {
            // Unclosed $$ before code fence: render literal text safely
            chunks.push(`<p class="md-p">${escapeHtml('$$' + mathBuf.join('\n'))}</p>`);
            mathBuf = [];
            inMath = false;
          }
          inCode = true;
        }
        continue;
      }
      if (inCode) {
        codeBuf.push(raw);
        continue;
      }

      // 2. Display math blocks ($$ ... $$) — multi-line & single-line
      if (inMath) {
        const endPos = raw.indexOf('$$');
        if (endPos !== -1) {
          const before = raw.slice(0, endPos);
          if (before.trim()) mathBuf.push(before);
          flushMath();
          inMath = false;
          const after = raw.slice(endPos + 2).trim();
          if (after) chunks.push(`<p class="md-p">${renderInlineToHtml(after, katex)}</p>`);
        } else {
          mathBuf.push(raw);
        }
        continue;
      }

      // Single-line display math: $$ ... $$
      const singleDisplay = trimmed.match(/^\$\$([\s\S]+?)\$\$$/);
      if (singleDisplay && singleDisplay[1].trim()) {
        chunks.push(renderMath(singleDisplay[1], true, katex));
        continue;
      }

      // Opening line of multi-line display math: $$ or $$ expr
      if (trimmed.startsWith('$$')) {
        const rest = trimmed.slice(2);
        if (rest.includes('$$')) {
          // Multiple $$ on same line handled conservatively inline
          chunks.push(`<p class="md-p">${renderInlineToHtml(raw, katex)}</p>`);
        } else {
          inMath = true;
          if (rest.trim()) mathBuf.push(rest);
        }
        continue;
      }

      // 3. Interactive Markdown checklists
      const chk = raw.match(/^\s*[-*]\s+\[([ xX])\]\s+(.*)$/);
      if (chk) {
        const checked = chk[1].toLowerCase() === 'x';
        const doneCls = checked ? ' class="md-done"' : '';
        chunks.push(
          `<label class="md-check"><input type="checkbox" data-line-idx="${idx}"${checked ? ' checked' : ''} /><span${doneCls}>${renderInlineToHtml(chk[2], katex)}</span></label>`
        );
        continue;
      }

      // 4. Headings (#, ##, ###)
      const h = raw.match(/^(#{1,3})\s+(.*)$/);
      if (h) {
        const lvl = h[1].length;
        chunks.push(`<h${lvl + 2} class="md-h${lvl}">${renderInlineToHtml(h[2], katex)}</h${lvl + 2}>`);
        continue;
      }

      // 5. Bullet list item
      const li = raw.match(/^\s*[-*]\s+(.*)$/);
      if (li) {
        chunks.push(`<div class="md-li">• ${renderInlineToHtml(li[1], katex)}</div>`);
        continue;
      }

      // 6. Blank spacer or paragraph
      if (!trimmed) {
        chunks.push('<div class="md-gap"></div>');
        continue;
      }

      chunks.push(`<p class="md-p">${renderInlineToHtml(raw, katex)}</p>`);
    }

    if (inCode) flushCode();
    if (inMath) {
      chunks.push(`<p class="md-p">${escapeHtml('$$' + (mathBuf.length ? '\n' + mathBuf.join('\n') : ''))}</p>`);
    }

    return chunks.join('\n');
  }

  function renderMarkdownToDOM(text, containerEl, opts = {}) {
    if (!containerEl) return;
    containerEl.innerHTML = renderMarkdownToHtml(text, opts);
    if (typeof opts.onToggleCheckbox === 'function') {
      const boxes = containerEl.querySelectorAll('input[type="checkbox"][data-line-idx]');
      boxes.forEach((cb) => {
        cb.addEventListener('change', () => {
          const lineIdx = Number(cb.getAttribute('data-line-idx'));
          if (Number.isInteger(lineIdx) && lineIdx >= 0) {
            opts.onToggleCheckbox(lineIdx, Boolean(cb.checked));
          }
        });
      });
    }
  }

  return {
    escapeHtml,
    renderInlineToHtml,
    renderMarkdownToHtml,
    renderMarkdownToDOM,
  };
});
