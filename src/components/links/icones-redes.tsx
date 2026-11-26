import type { Icon } from "@phosphor-icons/react";
import {
  Envelope,
  FacebookLogo,
  Globe,
  InstagramLogo,
  LinkedinLogo,
  Phone,
  PinterestLogo,
  SpotifyLogo,
  TelegramLogo,
  ThreadsLogo,
  TiktokLogo,
  WhatsappLogo,
  XLogo,
  YoutubeLogo,
} from "@phosphor-icons/react";

import type { Rede } from "@/lib/links";

/** Os mesmos ícones (Phosphor, peso fill) que a página pública desenha. */
export const ICONE_REDE: Record<Rede, Icon> = {
  instagram: InstagramLogo,
  whatsapp: WhatsappLogo,
  tiktok: TiktokLogo,
  youtube: YoutubeLogo,
  facebook: FacebookLogo,
  linkedin: LinkedinLogo,
  x: XLogo,
  threads: ThreadsLogo,
  pinterest: PinterestLogo,
  spotify: SpotifyLogo,
  telegram: TelegramLogo,
  email: Envelope,
  telefone: Phone,
  site: Globe,
};

export function IconeRede({ rede, tamanho = 18 }: { rede: Rede; tamanho?: number }) {
  const Icone = ICONE_REDE[rede] ?? Globe;
  return <Icone size={tamanho} weight="fill" aria-hidden />;
}
