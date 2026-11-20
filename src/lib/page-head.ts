import brand from '@/imported/config/brand.json';
export const brandName: string = brand.name;
export function salonHead(title:string,description:string){const full=title.includes(brand.name)?title:`${title} | ${brand.name}`;return {meta:[{title:full},{name:'description',content:description},{property:'og:title',content:full},{property:'og:description',content:description},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]};}
