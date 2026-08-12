/// <reference lib="webworker" />

import { WorldEngine } from '../simulation/engine';
import { buildContentCatalog, ContentCatalog } from '../content/catalog';
import { CORE_DATA_PACK } from '../content/corePack';
import type { SimulationSpeed, WorkerRequest, WorkerResponse } from '../simulation/model';

const workerScope = self as DedicatedWorkerGlobalScope;
let engine = new WorldEngine();
let initialized = false;
let speed: SimulationSpeed = 0;
let accumulator = 0;
let lastFrame = performance.now();
let lastSnapshot = 0;
let calculating = false;

function post(message: WorkerResponse): void {
  workerScope.postMessage(message);
}

function emitSnapshot(): void {
  post({
    type: 'snapshot',
    snapshot: engine.snapshot(speed > 0, speed),
  });
  lastSnapshot = performance.now();
}

workerScope.addEventListener('message', async (event: MessageEvent<WorkerRequest>) => {
  try {
    const request = event.data;
    switch (request.type) {
      case 'initialize':
        if (!initialized) {
          const overrides = request.contentPacks ?? [];
          const coreOverride = overrides.find((pack) => pack.manifest.id === CORE_DATA_PACK.manifest.id);
          const packs = [coreOverride ?? CORE_DATA_PACK, ...overrides.filter((pack) => pack.manifest.id !== CORE_DATA_PACK.manifest.id)];
          engine = new WorldEngine(request.config, undefined, buildContentCatalog(packs));
          initialized = true;
        }
        emitSnapshot();
        break;
      case 'remove-content-pack':
        try {
          engine.removeContentPack(request.packId);
          post({ type: 'content-pack-result', requestId: request.requestId });
          emitSnapshot();
        } catch (error) {
          post({ type: 'content-pack-result', requestId: request.requestId, error: error instanceof Error ? error.message : '删除数据包失败。' });
        }
        break;
      case 'create-world':
        engine = new WorldEngine(request.config, undefined, new ContentCatalog(engine.contentCatalogSnapshot()));
        speed = 0;
        accumulator = 0;
        initialized = true;
        emitSnapshot();
        break;
      case 'set-speed':
        speed = 0;
        accumulator = 0;
        lastFrame = performance.now();
        emitSnapshot();
        break;
      case 'step':
        speed = 0;
        accumulator = 0;
        engine.advanceMonths(1);
        emitSnapshot();
        break;
      case 'advance-months':
        if (calculating) break;
        calculating = true;
        speed = 0;
        post({ type: 'calculation-state', calculating: true, months: request.months, progress: { totalMonths: request.months, completedMonths: 0, percent: 0, module: '准备推演', year: engine.snapshot().summary.year, month: engine.snapshot().summary.month } });
        {
          const reportEvery = request.months <= 12 ? 1 : request.months <= 120 ? 3 : 12;
          let lastCompleted = -1;
          engine.advanceMonths(request.months, (completedMonths, module, year, month) => {
            const shouldReport = completedMonths === request.months || completedMonths !== lastCompleted && (completedMonths % reportEvery === 0 || module === '统计与历史清理');
            if (!shouldReport) return;
            lastCompleted = completedMonths;
            post({ type: 'calculation-state', calculating: true, months: request.months, progress: { totalMonths: request.months, completedMonths, percent: Math.min(100, Math.round(completedMonths / request.months * 100)), module, year, month } });
          });
        }
        calculating = false;
        emitSnapshot();
        post({ type: 'calculation-state', calculating: false });
        break;
      case 'toggle-focus':
        if (calculating) throw new Error('世界正在推演，当前只能查看。');
        engine.toggleFocus(request.cultivatorId);
        emitSnapshot();
        break;
      case 'submit-command':
        if (calculating) throw new Error('世界正在推演，当前只能查看，不能发出指令。');
        if (speed > 0 && ['create-rule', 'update-rule', 'delete-rule', 'toggle-rule'].includes(request.command.kind)) throw new Error('请先暂停世界，再编辑天道规则。');
        engine.submitCommand(request.command);
        emitSnapshot();
        break;
      case 'request-export':
        post({ type: 'export-result', requestId: request.requestId, world: engine.exportWorld() });
        break;
      case 'update-content-pack':
        if (calculating) throw new Error('世界正在推演，当前不能修改内容包。');
        try {
          engine.updateContentPack(request.pack);
          post({ type: 'content-pack-result', requestId: request.requestId });
          emitSnapshot();
        } catch (error) {
          post({
            type: 'content-pack-result',
            requestId: request.requestId,
            error: error instanceof Error ? error.message : '数据包更新失败。',
          });
        }
        break;
      case 'import-world':
        engine = new WorldEngine({}, request.world, new ContentCatalog(engine.contentCatalogSnapshot()));
        speed = 0;
        accumulator = 0;
        initialized = true;
        emitSnapshot();
        break;
    }
  } catch (error) {
    post({ type: 'error', message: error instanceof Error ? error.message : '模拟器发生未知错误。' });
  }
});

export {};
