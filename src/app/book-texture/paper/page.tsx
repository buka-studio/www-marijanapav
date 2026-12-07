import { Metadata } from 'next';

import PaperTexture from './PaperTexture';

export const metadata: Metadata = {
  title: 'Paper texture — playground',
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function PaperTexturePage({ searchParams }: Props) {
  const { stock, only } = await searchParams;

  return <PaperTexture stock={one(stock)} only={one(only)} />;
}
