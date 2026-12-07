import { Metadata } from 'next';

import BookTexture from './BookTexture';

export const metadata: Metadata = {
  title: 'Book texture — playground',
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function BookTexturePage({ searchParams }: Props) {
  const { hide, material, label, theme } = await searchParams;

  return (
    <BookTexture hide={one(hide)} material={one(material)} label={one(label)} theme={one(theme)} />
  );
}
