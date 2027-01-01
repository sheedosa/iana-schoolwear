// The one scene picture on Home (uniforms on the shop counter, no people). It shows only when the shop's own
// photograph exists: vite.config.ts looks for public/img/scene/counter.webp at build time and reads its size.
// With no file there is no slot, no placeholder and no blank box on the page.
declare const __SCENE__: { src: string; width: number; height: number } | null;
export const SCENE = __SCENE__ ? { ...__SCENE__, alt: "School uniform folded on the counter of the I&A shop in Tooting" } : null;
