import { dataMetaSchema, type DataMeta } from './schema';

/** URL van een databestand, rekening houdend met het basispad op GitHub Pages. */
export const dataUrl = (file: string): string => `${import.meta.env.BASE_URL}data/${file}`;

export async function loadDataMeta(signal?: AbortSignal): Promise<DataMeta> {
  const response = await fetch(dataUrl('meta.json'), { signal });
  if (!response.ok) {
    throw new Error(`meta.json kon niet worden geladen (HTTP ${response.status})`);
  }
  return dataMetaSchema.parse(await response.json());
}
