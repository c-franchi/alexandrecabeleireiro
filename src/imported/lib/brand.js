import defaults from '../config/brand.json';
export const defaultBrand=defaults;
export const whatsappUrl=brand=>brand.whatsapp?'https://wa.me/'+brand.whatsapp:'';
