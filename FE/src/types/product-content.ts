export type SpecGroup = { name: string; items: { label: string; value: string }[] };
export type DescriptionSection = { heading: string; text: string; imageUrl?: string | null; imageCaption?: string | null };
export type ProductContent = { specificationGroups: SpecGroup[]; highlights: string[]; sections: DescriptionSection[] };
