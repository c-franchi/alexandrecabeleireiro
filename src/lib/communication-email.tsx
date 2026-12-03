import React from 'react';
import {Body, Button, Container, Head, Heading, Hr, Html, Img, Link, Preview, Section, Text} from '@react-email/components';
import {render} from '@react-email/render';
import {alexandreIdentity, defaultBrand, isAlexandreBrand} from '@/imported/lib/brand';

interface Brand {name: string; siteUrl?: string; logo?: string; address?: string; whatsapp?: string}
interface Notice {heading: string; description: string; detail: string; name?: string; url: string}
// Email accents are shared semantic tokens; the outer body stays white for mail-client compatibility.
const basePalette = {background: '#ffffff', foreground: '#202020', muted: '#626262', brand: '#101010', accent: '#d4af37', border: '#e7e7e7'};
export function CommunicationEmail({brand, notice}: {brand: Brand; notice: Notice}) {
  const origin = new URL(notice.url).origin;
  const useAlexandreIdentity = isAlexandreBrand(brand);
  const palette = useAlexandreIdentity ? {...basePalette, brand: alexandreIdentity.color, accent: '#bdd4f5'} : basePalette;
  const logoPath = useAlexandreIdentity && brand.logo === defaultBrand.logo ? alexandreIdentity.emailLogo : brand.logo;
  const logo = logoPath ? new URL(logoPath, origin).href : null;
  return <Html lang="pt-BR"><Head/><Preview>{notice.heading} — {brand.name}</Preview>
    <Body style={{backgroundColor: palette.background, color: palette.foreground, fontFamily: 'Arial, sans-serif'}}>
      <Container style={{maxWidth: 560, margin: '24px auto', padding: '0 24px'}}>
        <Section style={{backgroundColor: palette.brand, padding: '20px 24px', borderBottom: `3px solid ${palette.accent}`}}>
          {logo ? <Img src={logo} width="360" alt={brand.name} style={{display: 'block', width: '100%', maxWidth: 360, height: 'auto', margin: '0 auto'}}/> : <Text style={{color: palette.accent, fontSize: 22}}>{brand.name}</Text>}
        </Section>
        <Heading style={{fontSize: 24, lineHeight: '32px', marginTop: 28}}>{notice.heading}</Heading>
        {notice.name && <Text>Olá, {notice.name}.</Text>}
        <Text style={{lineHeight: '24px'}}>{notice.description}</Text>
        <Section style={{borderLeft: `3px solid ${palette.accent}`, paddingLeft: 16, margin: '24px 0'}}><Text style={{lineHeight: '24px'}}>{notice.detail}</Text></Section>
        <Button href={notice.url} style={{backgroundColor: palette.brand, color: palette.accent, padding: '14px 22px', borderRadius: 4}}>Acompanhar na minha conta</Button>
        <Hr style={{borderColor: palette.border, marginTop: 32}}/>
        <Text style={{fontSize: 13, color: palette.muted}}>{brand.name}<br/>{brand.address}</Text>
        {brand.whatsapp && <Link href={`https://wa.me/${brand.whatsapp.replace(/\D/g,'')}`} style={{color: palette.foreground}}>Falar pelo WhatsApp</Link>}
        <Text style={{fontSize: 12, color: palette.muted}}>Mensagem automática referente ao seu atendimento. Para falar com o profissional, use sua conta ou o WhatsApp.</Text>
      </Container>
    </Body>
  </Html>;
}
export async function renderCommunication(brand: Brand, notice: Notice) {
  const element = <CommunicationEmail brand={brand} notice={notice}/>;
  return {html: await render(element), text: await render(element, {plainText: true})};
}