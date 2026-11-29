import assets from '@/imported/config/assets.json';
import coloringAsset from '@/assets/services/hair-coloring.webp.asset.json';
import beard from '@/assets/services/beard.webp.asset.json';
import waves from '@/assets/services/waves.webp.asset.json';
import care from '@/assets/services/care.webp.asset.json';
import sparkles from '@/assets/services/sparkles.webp.asset.json';
import { ServiceIcon, serviceIconFor } from '@/imported/lib/service-icons';
const extraIllustrations = { beard: beard.url, waves: waves.url, care: care.url, sparkles: sparkles.url };
export default function ServiceThumbnail({ icon, name, image }) {
    const kind = serviceIconFor(icon, name);
    const illustrated = ['scissors', 'brush', 'womens_cut', 'eyebrow', 'henna', 'progressiva', 'highlights', 'straightening', 'botox', 'micropigmentation'].includes(kind);
    const serviceImage = image || extraIllustrations[kind] || (kind === 'color' ? coloringAsset.url : null);
    if (serviceImage) return <span className="service-thumbnail" aria-hidden="true"><img src={serviceImage} alt="" width="80" height="80" loading="lazy"/></span>;
    return <span className="service-thumbnail" aria-hidden="true">{illustrated ? <img src={assets[`/images/services/${kind}.webp`]} alt="" width="80" height="80" loading="lazy"/> : <ServiceIcon icon={icon} name={name}/>}</span>;
}
