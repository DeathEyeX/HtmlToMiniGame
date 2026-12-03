declare module '*.html' {
  const markup: string;
  export default markup;
}

declare module 'linkedom/worker' {
  export function parseHTML(markup: string): { document: Document; window: typeof globalThis };
}
