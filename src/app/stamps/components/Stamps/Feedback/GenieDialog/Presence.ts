import type { Genie } from './Genie';
import type { WarpSide } from './Warp';

export interface PresenceState {
  present: boolean;
  revealed: boolean;
}

export interface PresenceOptions {
  side: WarpSide;
  duration: number;
  still: boolean;
  onSettle?: (open: boolean) => void;
}

const PATIENCE = 2500;

const GONE: PresenceState = { present: false, revealed: false };
const HIDDEN: PresenceState = { present: true, revealed: false };
const SHOWN: PresenceState = { present: true, revealed: true };

function patiently(work: Promise<unknown>) {
  let timer: ReturnType<typeof setTimeout>;
  const patience = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, PATIENCE);
  });

  return Promise.race([work, patience])
    .catch(() => undefined)
    .finally(() => clearTimeout(timer));
}

export class Presence {
  static readonly initial = GONE;

  busy = false;

  private options: PresenceOptions = { side: 'bottom', duration: 625, still: false };
  private state = GONE;
  private wanted = false;
  private subject: HTMLElement | null = null;
  private onContent: (() => void) | undefined;

  constructor(
    private readonly genie: Genie,
    private readonly onChange: (state: PresenceState) => void,
  ) {}

  tune(options: PresenceOptions) {
    this.options = options;
  }

  want(open: boolean) {
    this.wanted = open;
    void this.follow();
  }

  readonly content = (element: HTMLElement | null) => {
    if (element) {
      this.onContent?.();
    }
  };

  picture(subject: HTMLElement) {
    this.subject = subject;

    if (this.state.revealed) {
      this.genie.prepare(subject);
    }

    return () => {
      if (this.subject === subject) {
        this.subject = null;
      }
    };
  }

  private async follow() {
    if (this.busy) {
      return;
    }

    this.busy = true;

    while (this.wanted !== this.state.present) {
      await (this.wanted ? this.enter() : this.exit());
      this.options.onSettle?.(this.state.present);
    }

    this.busy = false;
  }

  private async enter() {
    const mounted = new Promise<void>((resolve) => {
      this.onContent = resolve;
    });

    this.show(HIDDEN);
    await patiently(mounted);
    this.onContent = undefined;

    if (this.subject && !this.options.still) {
      await patiently(this.genie.enter({ ...this.flight(), autoHide: true }));
    }

    this.show(SHOWN);

    if (!this.options.still) {
      this.genie.prepare(this.subject);
    }
  }

  private async exit() {
    if (this.subject && !this.options.still) {
      await patiently(this.genie.exit({ ...this.flight(), onStart: () => this.show(HIDDEN) }));
    }

    this.show(GONE);
  }

  private flight() {
    const { side, duration } = this.options;

    return { target: this.subject, side, duration };
  }

  private show(state: PresenceState) {
    this.state = state;
    this.onChange(state);
  }
}
