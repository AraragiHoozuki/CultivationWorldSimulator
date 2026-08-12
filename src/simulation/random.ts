function hashName(value: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export class DeterministicRandom {
  private state: number;
  private draws: number;

  constructor(seed: number, draws = 0) {
    this.state = seed >>> 0 || 0x9e3779b9;
    this.draws = Math.max(0, Math.floor(draws));
  }

  nextUint32(): number {
    let value = this.state;
    value ^= value << 13;
    value ^= value >>> 17;
    value ^= value << 5;
    this.state = value >>> 0;
    this.draws += 1;
    return this.state;
  }

  nextFloat(): number {
    return this.nextUint32() / 0x1_0000_0000;
  }

  int(minInclusive: number, maxExclusive: number): number {
    if (maxExclusive <= minInclusive) {
      return minInclusive;
    }
    return minInclusive + Math.floor(this.nextFloat() * (maxExclusive - minInclusive));
  }

  chance(probability: number): boolean {
    return this.nextFloat() < Math.max(0, Math.min(1, probability));
  }

  pick<T>(values: readonly T[]): T {
    if (values.length === 0) {
      throw new Error('Cannot pick from an empty collection.');
    }
    return values[this.int(0, values.length)] as T;
  }

  exportState(): number {
    return this.state;
  }

  exportSnapshot(): { state: number; draws: number } {
    return { state: this.state, draws: this.draws };
  }
}

export class RandomStreams {
  private readonly streams = new Map<string, DeterministicRandom>();

  constructor(
    private readonly masterSeed: number,
    initialStates: Record<string, number | { state: number; draws: number }> = {},
  ) {
    Object.entries(initialStates).forEach(([name, snapshot]) => {
      const state = typeof snapshot === 'number' ? snapshot : snapshot.state;
      const draws = typeof snapshot === 'number' ? 0 : snapshot.draws;
      this.streams.set(name, new DeterministicRandom(state, draws));
    });
  }

  get(name: string): DeterministicRandom {
    let stream = this.streams.get(name);
    if (!stream) {
      stream = new DeterministicRandom((this.masterSeed ^ hashName(name)) >>> 0);
      this.streams.set(name, stream);
    }
    return stream;
  }

  exportStates(): Record<string, number> {
    return Object.fromEntries(
      [...this.streams.entries()]
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([name, stream]) => [name, stream.exportState()]),
    );
  }

  exportSnapshots(): Record<string, { state: number; draws: number }> {
    return Object.fromEntries(
      [...this.streams.entries()]
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([name, stream]) => [name, stream.exportSnapshot()]),
    );
  }
}
