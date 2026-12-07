export type Stock = {
  sheet: string;
  ink: string;
  inkCovers: boolean;
  fibres: number;
  stray: number;
  pale: number;
  specks: number;
  flecks: number;
  formation: number;
  tooth: number;
  contrast: number;
};

export const stocks = {
  natural: {
    sheet: '#f3f1e8',
    ink: '#24211d',
    inkCovers: false,
    fibres: 1,
    stray: 0.5,
    pale: 0.8,
    specks: 0,
    flecks: 0,
    formation: 1,
    tooth: 1,
    contrast: 1,
  },
  white: {
    sheet: '#fbfbf8',
    ink: '#1d1d1f',
    inkCovers: false,
    fibres: 0.85,
    stray: 0.25,
    pale: 0.6,
    specks: 0,
    flecks: 0,
    formation: 0.8,
    tooth: 0.85,
    contrast: 1,
  },
  cotton: {
    sheet: '#efe6d1',
    ink: '#2a231b',
    inkCovers: false,
    fibres: 1.3,
    stray: 1.6,
    pale: 0.7,
    specks: 0,
    flecks: 0,
    formation: 1.25,
    tooth: 1.2,
    contrast: 1.1,
  },
  recycled: {
    sheet: '#cbcac4',
    ink: '#222224',
    inkCovers: false,
    fibres: 1.05,
    stray: 0.8,
    pale: 0.55,
    specks: 3,
    flecks: 1,
    formation: 1.3,
    tooth: 1.05,
    contrast: 1,
  },
  black: {
    sheet: '#1f1f22',
    ink: '#d6d2c6',
    inkCovers: true,
    fibres: 1,
    stray: 0.6,
    pale: 1,
    specks: 0,
    flecks: 0,
    formation: 1,
    tooth: 1,
    contrast: 2.2,
  },
} satisfies Record<string, Stock>;

export type StockName = keyof typeof stocks;

export type PaperDials = {
  fibres: number;
  fibreLength: number;
  lay: number;
  stray: number;
  scale: number;
  formation: number;
  tooth: number;
  specks: number;
  relief: number;
};

export type PaperLook = PaperDials & { stock: Stock };

const paperAtRest: PaperDials = {
  fibres: 1,
  fibreLength: 1,
  lay: 0.7,
  stray: 1,
  scale: 1,
  formation: 1,
  tooth: 1,
  specks: 1,
  relief: 1,
};

export function lookOf(stock: StockName): PaperLook {
  return { ...paperAtRest, stock: stocks[stock] };
}

export const pageAtRest = { inkBite: 1 };
export const tileAtRest = { sheen: 1 };

type Light = { x: number; y: number };

export const SWATCH = 256;
const LAMP: Light = { x: -0.9, y: -0.45 };
const RELIEF = 0.1;
const HEADROOM = 0.04;

export function srgb(hex: string) {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

export function pulpOf({ stock, ...dials }: PaperLook) {
  return {
    uSheet: srgb(stock.sheet),
    uScale: dials.scale,
    uFibres: dials.fibres * stock.fibres,
    uLength: dials.fibreLength,
    uLay: dials.lay,
    uStray: dials.stray * stock.stray,
    uPale: stock.pale,
    uFormation: dials.formation * stock.formation,
    uTooth: dials.tooth * stock.tooth,
    uSpecks: dials.specks * stock.specks,
    uFlecks: stock.flecks,
  };
}

export function lightOf(look: PaperLook, towards: Light = LAMP) {
  const reach = (RELIEF * look.relief * look.stock.contrast) / Math.hypot(towards.x, towards.y);
  return [reach * towards.x, reach * towards.y] as const;
}

export function groundOf(stock: Stock) {
  const sheet = srgb(stock.sheet);
  const lift = Math.min(HEADROOM, 1 - Math.max(...sheet));
  return sheet.map((channel) => Math.round((255 * channel) / (1 - lift)) / 255);
}
