import {
  SiFacebook,
  SiInstagram,
  SiTelegram,
  SiTiktok,
  SiWhatsapp,
  SiX,
  SiYoutube,
} from "@icons-pack/react-simple-icons";
import linkedin from "@/assets/social/linkedin.svg.asset.json";
import type { PlatformId } from "@/lib/social/platforms";
const icons = {
  facebook: SiFacebook,
  instagram: SiInstagram,
  telegram: SiTelegram,
  tiktok: SiTiktok,
  whatsapp: SiWhatsapp,
  x: SiX,
  youtube: SiYoutube,
};
export function PlatformIcon({ id, size = 20 }: { id: PlatformId; size?: number }) {
  if (id === "linkedin")
    return (
      <img src={linkedin.url} width={size} height={size} alt="LinkedIn" className="linkedin-icon" />
    );
  const Icon = icons[id];
  return (
    <span className={`platform-icon platform-${id}`}>
      <Icon size={size} color="currentColor" title={id} />
    </span>
  );
}
