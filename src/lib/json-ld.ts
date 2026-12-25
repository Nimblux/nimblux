/** Keep JSON-LD data inside its script element, even for untrusted listing text. */
export function serializeJsonLd(data: unknown): string {
  return (JSON.stringify(data) ?? "null").replace(/</g, "\\u003c").replace(/>/g,"\\u003e").replace(/&/g,"\\u0026");
}
