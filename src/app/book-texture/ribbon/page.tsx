import { Metadata } from 'next';

import RibbonTexture from './RibbonTexture';

export const metadata: Metadata = {
  title: 'Ribbon — playground',
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function RibbonTexturePage({ searchParams }: Props) {
  const { close } = await searchParams;

  return <RibbonTexture close={Number(one(close)) || undefined} />;
}
