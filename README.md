# 万象天演

一个部署在 GitHub Pages 上的修仙世界数据模拟器。模拟内核运行在 Web Worker 中，界面只通过命令和快照协议观察、推进或干预世界。

## 本地运行

```powershell
npm.cmd install
npm.cmd run dev
```

## 质量检查

```powershell
npm.cmd run test:run
npm.cmd run build
```

## 目录

- `src/simulation`：确定性随机、世界状态、命令结算和事实生成。
- `src/config`：内容 ID、配置层、分布、数量规格、校验、解析和稳定哈希。
- `src/content`：数据包清单、依赖校验、内容注册、核心定义和目录快照。
- `src/worker`：模拟循环及主线程通信协议。
- `src/storage`：IndexedDB 存档。
- `src/components`：地图、表格、编年史和控制面板。
- `.github/workflows`：GitHub Pages 自动部署。

创世配置遵循 `WorldConfigSource -> validate -> resolve -> ResolvedWorldConfig` 管线。模拟生成器只接受已解析且冻结的配置；存档同时保存配置来源、解析快照和配置哈希。

内容目录按 `loadOrder -> pack id` 确定性加载数据包，拒绝缺失依赖、版本不符、完整性哈希错误和全局内容 ID 冲突。世界存档保存目录快照，不会因运行环境中的数据包更新而改变旧世界定义。

构建产物使用 `/CultivationWorldSimulator/` 作为 GitHub Pages 基础路径。仓库改名时需要同步修改 `vite.config.ts` 中的 `base`。
