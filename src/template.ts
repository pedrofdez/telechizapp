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

function renderTemplate(template: string, ctx: Record<string, unknown>): string {
  let result = template;

  // {{each items as item}} ... {{/each}}
  result = result.replace(
    /\{\{each\s+(\w+(?:\.\w+)*)\s+as\s+(\w+)\}\}([\s\S]*?)\{\{\/each\}\}/g,
    (_, expr, varName, body) => {
      const arr = resolveExpr(expr, ctx);
      if (!Array.isArray(arr)) return '';
      return arr.map((item: unknown, index: number) => {
        const itemCtx = { ...ctx, [varName]: item, [`${varName}_index`]: index, loop_index: index };
        return renderTemplate(body, itemCtx);
      }).join('');
    }
  );

  // {{if expr}} ... {{else}} ... {{/if}}
  result = result.replace(
    /\{\{if\s+(.*?)\}\}([\s\S]*?)(?:\{\{else\}\}([\s\S]*?))?\{\{\/if\}\}/g,
    (_, expr, truePart, falsePart = '') => {
      const val = evalCondition(expr.trim(), ctx);
      return val ? renderTemplate(truePart, ctx) : renderTemplate(falsePart, ctx);
    }
  );

  // {{!raw}} — no escaping
  result = result.replace(/\{\{!\s*(.*?)\s*\}\}/g, (_, expr) => {
    const val = resolveExpr(expr, ctx);
    return val === null || val === undefined ? '' : String(val);
  });

  // {{expr}} — escaped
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

function evalCondition(expr: string, ctx: Record<string, unknown>): boolean {
  // Handle negation
  if (expr.startsWith('!')) {
    return !evalCondition(expr.slice(1).trim(), ctx);
  }
  // Handle comparisons: ==, !=, >, <, >=, <=
  const cmpMatch = expr.match(/^(.+?)\s*(===|!==|==|!=|>=|<=|>|<)\s*(.+)$/);
  if (cmpMatch) {
    const [, left, op, right] = cmpMatch;
    const leftVal  = resolveExpr(left.trim(), ctx);
    const rightRaw = right.trim().replace(/^["']|["']$/g, '');
    const rightVal = /^-?\d+(\.\d+)?$/.test(rightRaw) ? Number(rightRaw) : rightRaw;
    const l = typeof leftVal === 'number' ? leftVal : String(leftVal);
    const r = typeof rightVal === 'number' ? rightVal : String(rightVal);
    switch (op) {
      case '==': case '===': return l == r;
      case '!=': case '!==': return l != r;
      case '>':  return (l as number) > (r as number);
      case '<':  return (l as number) < (r as number);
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
