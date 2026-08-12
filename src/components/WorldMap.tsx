import { Minus, Plus, RotateCcw } from 'lucide-react';
import { IconButton, Tooltip } from '@mui/material';
import { Application, Container, Graphics, Text } from 'pixi.js';
import { useEffect, useRef, useState } from 'react';
import type { CombatEncounterState, EnvironmentalEventState, LocationState, OpportunityState, RegionState } from '../simulation/model';

interface WorldMapProps {
  regions: RegionState[];
  locations: LocationState[];
  opportunities: OpportunityState[];
  combats: CombatEncounterState[];
  environmentalEvents: EnvironmentalEventState[];
  selectedRegionId: number | null;
  selectedLocationId: string | null;
  onSelect: (regionId: number) => void;
  onSelectLocation: (locationId: string, regionId: number) => void;
  onSelectCombat: (combatId: string) => void;
}

const TERRAIN_COLORS: Record<string, number> = {
  寒原: 0xcfd8dc,
  山岭: 0xb0bec5,
  湖泽: 0x81d4fa,
  海岸: 0x80deea,
  河谷: 0xc5e1a5,
  沃野: 0xdcedc8,
  荒漠: 0xffe0b2,
  雨林: 0xa5d6a7,
  火山: 0xffccbc,
  群岛: 0xb2ebf2,
};

function destroyStage(stage: Container): void {
  stage.removeChildren().forEach((child) => child.destroy({ children: true }));
}

export function WorldMap({ regions, locations, opportunities, combats, environmentalEvents, selectedRegionId, selectedLocationId, onSelect, onSelectLocation, onSelectCombat }: WorldMapProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [application, setApplication] = useState<Application | null>(null);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let initialized = false;
    const app = new Application();

    void app.init({
      resizeTo: host,
      antialias: true,
      background: '#e3f2fd',
      resolution: Math.min(window.devicePixelRatio, 2),
      autoDensity: true,
    }).then(() => {
      initialized = true;
      if (disposed) {
        app.destroy(true, { children: true });
        return;
      }
      host.prepend(app.canvas);
      setApplication(app);
    });

    return () => {
      disposed = true;
      if (initialized) {
        setApplication(null);
        app.destroy(true, { children: true });
      }
    };
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!application || !host) return;

    const draw = () => {
      destroyStage(application.stage);
      const scene = new Container();
      const baseScale = Math.min(host.clientWidth / 1_000, host.clientHeight / 680);
      scene.scale.set(baseScale * zoom);
      scene.position.set(
        (host.clientWidth - 1_000 * baseScale * zoom) / 2,
        (host.clientHeight - 680 * baseScale * zoom) / 2,
      );

      const ocean = new Graphics()
        .rect(0, 0, 1_000, 680)
        .fill({ color: 0xe3f2fd });
      scene.addChild(ocean);

      const longitudeLines = new Graphics();
      for (let x = 100; x < 1_000; x += 100) {
        longitudeLines.moveTo(x, 0).lineTo(x, 680);
      }
      for (let y = 80; y < 680; y += 80) {
        longitudeLines.moveTo(0, y).lineTo(1_000, y);
      }
      longitudeLines.stroke({ color: 0x90caf9, width: 1, alpha: 0.58 });
      scene.addChild(longitudeLines);

      const routes = new Graphics();
      regions.forEach((region, index) => {
        const next = regions[index + 1];
        if (!next || index === 3 || index === 6) return;
        routes.moveTo(region.x, region.y).lineTo(next.x, next.y);
      });
      routes.stroke({ color: 0x5c6bc0, width: 1.5, alpha: 0.45 });
      scene.addChild(routes);

      regions.forEach((region) => {
        const selected = region.id === selectedRegionId;
        const points = region.polygon.flatMap(([x, y]) => [x, y]);
        const territory = new Graphics()
          .poly(points)
          .fill({ color: TERRAIN_COLORS[region.terrain] ?? 0xcfd8dc, alpha: selected ? 0.98 : 0.88 })
          .stroke({ color: selected ? 0x1976d2 : 0x78909c, width: selected ? 3 : 1.2, alpha: selected ? 1 : 0.72 });
        territory.eventMode = 'static';
        territory.cursor = 'pointer';
        territory.on('pointertap', () => onSelect(region.id));
        scene.addChild(territory);

        const marker = new Graphics()
          .circle(region.x, region.y, selected ? 7 : 5)
          .fill({ color: selected ? 0x1565c0 : 0xffffff })
          .stroke({ color: 0x455a64, width: 2 });
        scene.addChild(marker);

        const label = new Text({
          text: region.name,
          style: {
            fontFamily: 'Microsoft YaHei, sans-serif',
            fontSize: 15,
            fontWeight: selected ? '600' : '500',
            fill: selected ? 0x0d47a1 : 0x263238,
            dropShadow: { color: 0xffffff, alpha: 0.82, blur: 2, distance: 1 },
          },
        });
        label.anchor.set(0.5, 0);
        label.position.set(region.x, region.y + 10);
        scene.addChild(label);
      });

      const markerColors: Record<LocationState['category'], number> = { settlement: 0x455a64, faction: 0x6a1b9a, commerce: 0xef6c00, resource: 0x2e7d32, exploration: 0xc62828 };
      locations.forEach((place) => {
        const selected = place.id === selectedLocationId;
        const marker = new Graphics().circle(place.x, place.y, selected ? 7 : 4).fill({ color: markerColors[place.category], alpha: place.visibility === 'hidden' ? 0.72 : 1 }).stroke({ color: selected ? 0xffffff : 0x263238, width: selected ? 2.5 : 1 });
        marker.eventMode = 'static'; marker.cursor = 'pointer'; marker.on('pointertap', (event) => { event.stopPropagation(); onSelectLocation(place.id, place.regionId); }); scene.addChild(marker);
        if (selected || ['settlement', 'faction', 'commerce'].includes(place.category)) { const label = new Text({ text: place.name, style: { fontFamily: 'Microsoft YaHei, sans-serif', fontSize: selected ? 13 : 11, fontWeight: selected ? '600' : '400', fill: 0x263238, dropShadow: { color: 0xffffff, alpha: 0.9, blur: 2, distance: 1 } } }); label.anchor.set(0.5, 0); label.position.set(place.x, place.y + 6); scene.addChild(label); }
      });

      opportunities.filter((item) => !['resolved', 'expired'].includes(item.status)).forEach((item) => {
        const place = locations.find((value) => value.id === item.locationId); if (!place) return;
        const marker = new Graphics().poly([place.x, place.y - 10, place.x + 6, place.y - 4, place.x, place.y + 2, place.x - 6, place.y - 4]).fill({ color: 0xf9a825, alpha: item.status === 'hidden' ? 0.65 : 1 }).stroke({ color: 0x5d4037, width: 1.5 });
        marker.eventMode = 'static'; marker.cursor = 'pointer'; marker.on('pointertap', (event) => { event.stopPropagation(); onSelectLocation(place.id, place.regionId); }); scene.addChild(marker);
      });
      combats.filter((item) => item.status === 'active').forEach((item) => {
        const place = locations.find((value) => value.id === item.locationId); if (!place) return;
        const marker = new Graphics().circle(place.x + 10, place.y - 10, 8).fill({ color: 0xb71c1c }).stroke({ color: 0xffffff, width: 2 }).moveTo(place.x + 6, place.y - 14).lineTo(place.x + 14, place.y - 6).moveTo(place.x + 14, place.y - 14).lineTo(place.x + 6, place.y - 6).stroke({ color: 0xffffff, width: 2 });
        marker.eventMode = 'static'; marker.cursor = 'pointer'; marker.on('pointertap', (event) => { event.stopPropagation(); onSelectCombat(item.id); }); scene.addChild(marker);
      });
      environmentalEvents.filter((item) => item.status === 'active').forEach((item) => {
        const place = item.locationId ? locations.find((value) => value.id === item.locationId) : undefined; const area = regions.find((value) => value.id === item.regionId); const x = place?.x ?? area?.x; const y = place?.y ?? area?.y; if (x === undefined || y === undefined) return;
        const marker = new Graphics().poly([x, y - 17, x + 9, y - 2, x - 9, y - 2]).fill({ color: item.category === 'disaster' ? 0xef6c00 : 0x6a1b9a, alpha: 0.9 }).stroke({ color: 0xffffff, width: 1.5 }); scene.addChild(marker);
      });

      application.stage.addChild(scene);
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(host);
    return () => observer.disconnect();
  }, [application, combats, environmentalEvents, locations, onSelect, onSelectCombat, onSelectLocation, opportunities, regions, selectedLocationId, selectedRegionId, zoom]);

  return (
    <div className="world-map" ref={hostRef}>
      <div className="map-key">
        <span><i className="key-city" />地点</span>
        <span><i className="key-route" />通行路线</span>
        <span>◆ 机缘</span><span>✕ 战斗</span><span>▲ 灾害/异变</span>
      </div>
      <div className="map-controls">
        <Tooltip title="缩小"><IconButton size="small" onClick={() => setZoom((value) => Math.max(0.85, value - 0.15))} aria-label="缩小地图"><Minus size={17} /></IconButton></Tooltip>
        <Tooltip title="复位"><IconButton size="small" onClick={() => setZoom(1)} aria-label="复位地图"><RotateCcw size={16} /></IconButton></Tooltip>
        <Tooltip title="放大"><IconButton size="small" onClick={() => setZoom((value) => Math.min(1.6, value + 0.15))} aria-label="放大地图"><Plus size={17} /></IconButton></Tooltip>
      </div>
    </div>
  );
}
