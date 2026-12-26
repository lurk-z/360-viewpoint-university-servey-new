const source = 'https://emjdgsxsvyzokqqkdyxe.supabase.co/storage/v1/object/public/tour-panoramas/bootstrap-v1/';
const revision = '?v=20260805-redacted';
const variants = new Map([
  ['temp1', 'temp1.d521e474a1afec10.webp'],
  ['temp1-2', 'temp1-2.73a042bc5255ff3a.webp'],
  ['temp1-3', 'temp1-3.da62caa8223ca5b0.webp'],
  ['temp1-3-1', 'temp1-3-1.fd14e44a6bf88c49.webp']
].map(([name, filename]) => [`${source}${name}.jpg${revision}`, `/mainimages/optimized/${filename}`]));

export function createPanoramaVariantLoader(mobile: boolean) {
  const unavailable = new Set<string>();
  const urlFor = (original: string): string => (mobile && !unavailable.has(original) ? variants.get(original) : undefined) ?? original;
  return {
    urlFor,
    async load<T>(original: string, loader: (assetUrl: string) => Promise<T>): Promise<T> {
      const selected = urlFor(original);
      try {
        return await loader(selected);
      } catch (error) {
        if (selected === original || (error instanceof Error && error.name === 'AbortError')) throw error;
        unavailable.add(original);
        return loader(original);
      }
    }
  };
}
