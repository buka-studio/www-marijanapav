import { BioLinks, BioText } from './BioContent';
import BioPhoto from './BioPhoto';
import Card from './Card';

import './cards.css';

export default function BioCard() {
  return (
    <Card className="bg-panel-background flex flex-1 flex-col">
      <div className="relative flex flex-1 flex-col overflow-hidden">
        {/* empty space at the top grows with the card, so the text always sits at the bottom;
            the photo fills it and fades down behind the first lines of text */}
        <div className="relative min-h-[190px] flex-1 md:min-h-[300px]">
          <BioPhoto />
        </div>

        <div className="relative flex flex-col gap-10 px-2 pb-2">
          <div className="text-text-primary text-sm leading-6">
            <BioText className="inline text-[length:inherit] leading-[inherit]" />
          </div>
          <BioLinks />
        </div>
      </div>
    </Card>
  );
}
