import * as fs from 'node:fs';
import * as path from 'node:path';

const VIEWS_DIR = path.join(__dirname, 'views');

function escape(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Find the matching {{/<tag>}} for the {{<tag> ...}} opener starting at headerEnd,
// honouring nesting. Returns the index where {{/tag}} begins, or -1 if unbalanced.
function findMatchingClose(template: string, headerEnd: number, openRe: RegExp, closeTag: string): number {
  let depth = 1;
  let i = headerEnd;
  openRe.lastIndex = i;
  while (i < template.length) {
    const closeIdx = template.indexOf(closeTag, i);
    if (closeIdx < 0) return -1;
    openRe.lastIndex = i;
    const openMatch = openRe.exec(template);
    if (openMatch && openMatch.index < closeIdx) {
      depth++;
      i = openMatch.index + openMatch[0].length;
      continue;
    }
    depth--;
    if (depth === 0) return closeIdx;
    i = closeIdx + closeTag.length;
  }
  return -1;
}

function processEach(template: string, ctx: Record<string, unknown>): string {
  const openRe = /\{\{each\s+(\w+(?:\.\w+)*)\s+as\s+(\w+)\}\}/g;
  let out = '';
  let cursor = 0;
  while (true) {
    openRe.lastIndex = cursor;
    const m = openRe.exec(template);
    if (!m) { out += template.slice(cursor); return out; }
    const [full, expr, varName] = m;
    const headerEnd = m.index + full.length;
    const closeIdx = findMatchingClose(template, headerEnd, /\{\{each\s+\w+(?:\.\w+)*\s+as\s+\w+\}\}/g, '{{/each}}');
    if (closeIdx < 0) { out += template.slice(cursor); return out; }
    const body = template.slice(headerEnd, closeIdx);
    out += template.slice(cursor, m.index);

    const arr = resolveExpr(expr, ctx);
    if (Array.isArray(arr)) {
      for (let idx = 0; idx < arr.length; idx++) {
        const itemCtx = { ...ctx, [varName]: arr[idx], [`${varName}_index`]: idx, loop_index: idx };
        out += renderTemplate(body, itemCtx);
      }
    }
    cursor = closeIdx + '{{/each}}'.length;
  }
}

function processIf(template: string, ctx: Record<string, unknown>): string {
  const openRe = /\{\{if\s+([^}]+)\}\}/g;
  let out = '';
  let cursor = 0;
  while (true) {
    openRe.lastIndex = cursor;
    const m = openRe.exec(template);
    if (!m) { out += template.slice(cursor); return out; }
    const [full, expr] = m;
    const headerEnd = m.index + full.length;
    const closeIdx = findMatchingClose(template, headerEnd, /\{\{if\s+[^}]+\}\}/g, '{{/if}}');
    if (closeIdx < 0) { out += template.slice(cursor); return out; }
    const block = template.slice(headerEnd, closeIdx);

    // Split on top-level {{else}} (not inside nested if blocks).
    let truePart = block;
    let falsePart = '';
    const elseIdx = findTopLevelElse(block);
    if (elseIdx >= 0) {
      truePart = block.slice(0, elseIdx);
      falsePart = block.slice(elseIdx + '{{else}}'.length);
    }

    out += template.slice(cursor, m.index);
    const val = evalCondition(expr.trim(), ctx);
    out += renderTemplate(val ? truePart : falsePart, ctx);
    cursor = closeIdx + '{{/if}}'.length;
  }
}

function findTopLevelElse(block: string): number {
  const openRe = /\{\{if\s+[^}]+\}\}/g;
  let depth = 0;
  let i = 0;
  while (i < block.length) {
    const nextOpen  = block.indexOf('{{if ',   i);
    const nextClose = block.indexOf('{{/if}}', i);
    const nextElse  = block.indexOf('{{else}}', i);
    // Pick the earliest of the three (that's >= 0).
    const candidates = [nextOpen, nextClose, nextElse].filter(x => x >= 0);
    if (candidates.length === 0) return -1;
    const minIdx = Math.min(...candidates);
    if (minIdx === nextOpen) {
      openRe.lastIndex = nextOpen;
      const m = openRe.exec(block);
      if (!m) return -1;
      depth++;
      i = m.index + m[0].length;
    } else if (minIdx === nextClose) {
      depth--;
      i = nextClose + '{{/if}}'.length;
    } else { // nextElse
      if (depth === 0) return nextElse;
      i = nextElse + '{{else}}'.length;
    }
  }
  return -1;
}

function renderTemplate(template: string, ctx: Record<string, unknown>): string {
  let result = processEach(template, ctx);
  result = processIf(result, ctx);

  result = result.replace(/\{\{!\s*(.*?)\s*\}\}/g, (_, expr) => {
    const val = resolveExpr(expr, ctx);
    return val === null || val === undefined ? '' : String(val);
  });

  result = result.replace(/\{\{\s*(.*?)\s*\}\}/g, (_, expr) => {
    const val = resolveExpr(expr, ctx);
    return escape(val);
  });

  return result;
}

function resolveExpr(expr: string, ctx: Record<string, unknown>): unknown {
  const parts = expr.split('.');
  let val: unknown = ctx;
  for (const part of parts) {
    if (val === null || val === undefined) return undefined;
    val = (val as Record<string, unknown>)[part];
  }
  return val;
}

function evalSide(raw: string, ctx: Record<string, unknown>): unknown {
  const s = raw.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  if (s === 'true')  return true;
  if (s === 'false') return false;
  if (s === 'null')  return null;
  return resolveExpr(s, ctx);
}

function evalCondition(expr: string, ctx: Record<string, unknown>): boolean {
  if (expr.startsWith('!')) {
    return !evalCondition(expr.slice(1).trim(), ctx);
  }
  const cmpMatch = expr.match(/^(.+?)\s*(===|!==|==|!=|>=|<=|>|<)\s*(.+)$/);
  if (cmpMatch) {
    const [, left, op, right] = cmpMatch;
    const l = evalSide(left, ctx);
    const r = evalSide(right, ctx);
    switch (op) {
      case '==': case '===': return l == r;
      case '!=': case '!==': return l != r;
      case '>':  return (l as number) >  (r as number);
      case '<':  return (l as number) <  (r as number);
      case '>=': return (l as number) >= (r as number);
      case '<=': return (l as number) <= (r as number);
    }
  }
  const val = resolveExpr(expr, ctx);
  if (Array.isArray(val)) return val.length > 0;
  return Boolean(val);
}

export function render(viewName: string, ctx: Record<string, unknown> = {}): string {
  const viewPath = path.join(VIEWS_DIR, viewName);
  const viewContent = fs.readFileSync(viewPath, 'utf-8');

  const layoutPath = path.join(VIEWS_DIR, 'layout.html');
  const layout = fs.readFileSync(layoutPath, 'utf-8');

  // Render the view first
  const body = renderTemplate(viewContent, ctx);

  // Then insert into layout
  const title = (ctx.title as string) ?? 'Telechizapp';
  const fullCtx = { ...ctx, title, body };
  return renderTemplate(layout, fullCtx);
}
