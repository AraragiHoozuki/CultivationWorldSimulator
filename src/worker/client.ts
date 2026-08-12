import type {
  SerializedWorld,
  ImportableWorld,
  SimulationSpeed,
  WorkerRequest,
  WorkerResponse,
  WorldSnapshot,
  CommandDraft,
  CalculationProgress,
} from '../simulation/model';
import type { WorldConfigSource } from '../config/types';
import type { DataPack } from '../content/types';

type SnapshotListener = (snapshot: WorldSnapshot) => void;
type ErrorListener = (message: string) => void;
type CalculationListener = (calculating: boolean, months?: number, progress?: CalculationProgress) => void;

class SimulationWorkerClient {
  private readonly worker = new Worker(new URL('./world.worker.ts', import.meta.url), { type: 'module' });
  private readonly snapshotListeners = new Set<SnapshotListener>();
  private readonly errorListeners = new Set<ErrorListener>();
  private readonly calculationListeners = new Set<CalculationListener>();
  private readonly exportRequests = new Map<string, (world: SerializedWorld) => void>();
  private readonly contentPackRequests = new Map<string, { resolve: () => void; reject: (error: Error) => void }>();
  private initialized = false;

  constructor() {
    this.worker.addEventListener('message', (event: MessageEvent<WorkerResponse>) => {
      const response = event.data;
      if (response.type === 'snapshot') {
        this.snapshotListeners.forEach((listener) => listener(response.snapshot));
      } else if (response.type === 'export-result') {
        this.exportRequests.get(response.requestId)?.(response.world);
        this.exportRequests.delete(response.requestId);
      } else if (response.type === 'content-pack-result') {
        const pending = this.contentPackRequests.get(response.requestId);
        if (response.error) pending?.reject(new Error(response.error));
        else pending?.resolve();
        this.contentPackRequests.delete(response.requestId);
      } else if (response.type === 'error') {
        this.errorListeners.forEach((listener) => listener(response.message));
      } else if (response.type === 'calculation-state') {
        this.calculationListeners.forEach((listener) => listener(response.calculating, response.months, response.progress));
      }
    });
  }

  initialize(contentPacks: DataPack[] = []): void {
    if (this.initialized) return;
    this.initialized = true;
    this.post({ type: 'initialize', contentPacks });
  }

  setSpeed(speed: SimulationSpeed): void {
    this.post({ type: 'set-speed', speed });
  }

  step(): void {
    this.post({ type: 'step' });
  }

  advanceMonths(months: 1 | 12 | 120 | 1200): void {
    this.post({ type: 'advance-months', months });
  }

  createWorld(config: WorldConfigSource): void {
    this.post({ type: 'create-world', config });
  }

  toggleFocus(cultivatorId: number): void {
    this.post({ type: 'toggle-focus', cultivatorId });
  }

  submitCommand(command: CommandDraft): void {
    this.post({ type: 'submit-command', command });
  }

  importWorld(world: ImportableWorld): void {
    this.post({ type: 'import-world', world });
  }

  updateContentPack(pack: DataPack): Promise<void> {
    const requestId = crypto.randomUUID();
    return new Promise((resolve, reject) => {
      this.contentPackRequests.set(requestId, { resolve, reject });
      this.post({ type: 'update-content-pack', requestId, pack });
    });
  }

  removeContentPack(packId: string): Promise<void> {
    const requestId = crypto.randomUUID();
    return new Promise((resolve, reject) => {
      this.contentPackRequests.set(requestId, { resolve, reject });
      this.post({ type: 'remove-content-pack', requestId, packId });
    });
  }

  exportWorld(): Promise<SerializedWorld> {
    const requestId = crypto.randomUUID();
    return new Promise((resolve) => {
      this.exportRequests.set(requestId, resolve);
      this.post({ type: 'request-export', requestId });
    });
  }

  onSnapshot(listener: SnapshotListener): () => void {
    this.snapshotListeners.add(listener);
    return () => this.snapshotListeners.delete(listener);
  }

  onError(listener: ErrorListener): () => void {
    this.errorListeners.add(listener);
    return () => this.errorListeners.delete(listener);
  }

  onCalculation(listener: CalculationListener): () => void {
    this.calculationListeners.add(listener);
    return () => this.calculationListeners.delete(listener);
  }

  private post(request: WorkerRequest): void {
    this.worker.postMessage(request);
  }
}

export const simulationClient = new SimulationWorkerClient();
