import { isAlexandreBrand } from '@/imported/lib/brand';
import { staticPixBrCode } from '@/imported/lib/pix-static';

export function configuredSalonPix(brand) {
  if (!isAlexandreBrand(brand)) return null;
  const key = process.env['ALEXANDRE_PUBLIC_PIX_KEY']?.trim();
  if (!key || key.length > 77 || !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(key)) return null;
  const code = staticPixBrCode({ key, merchantName: 'Alexandre Cabeleireiro', merchantCity: 'Araraquara' });
  return { key, code };
}
