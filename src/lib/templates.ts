export const DEFAULT_TEMPLATE = {
  subject: 'Documents for {{name}}',
  body: 'Dear {{name}},\n\nPlease find your document ({{document}}) attached.\n\nKind regards,\n{{sender}}\n\nIf you do not wish to receive further emails, reply "unsubscribe".',
};
export function render(tpl: string, vars: Record<string, string>): string {
  return tpl.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => {
    if (!(k in vars)) throw new Error(`Unknown placeholder: ${k}`);
    return vars[k].replace(/[\r\n]+/g, ' ').trim();
  });
}
