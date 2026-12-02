import { useId } from 'react';
import type { ProjectType } from '../../types';

export interface IslandBuilderChip {
  id: string;
  name: string;
  avatarColor: string;
  doneTasks: number;
}

export function getStageMeta(percent: number) {
  if (percent <= 0) return { stage: 0, label: 'Đất trống & Cọc bản vẽ' };
  if (percent < 25) return { stage: 1, label: 'Đổ nền móng & Tập kết vật liệu' };
  if (percent < 50) return { stage: 2, label: 'Dựng khung & Xây tường' };
  if (percent < 75) return { stage: 3, label: 'Lợp mái & Lắp cửa' };
  if (percent < 100) return { stage: 4, label: 'Hoàn thiện & Cảnh quan' };
  return { stage: 5, label: 'Công trình hoàn thiện rực rỡ' };
}

export interface IslandThemeMeta {
  name: string;
  skyTopSunny: string;
  skyBottomSunny: string;
  skyTopCloudy: string;
  skyBottomCloudy: string;
  seaTop: string;
  seaBottom: string;
  deckTop: string;
  deckTopAccent: string;
  deckLeft: string;
  deckRight: string;
  cliffLeft: string;
  cliffMid: string;
  cliffRight: string;
  cliffDeep: string;
  backdropClass: string;
}

export const ISLAND_THEMES: Record<ProjectType, IslandThemeMeta> = {
  SOFTWARE: {
    name: 'Đảo Công nghệ',
    skyTopSunny: '#0F172A',
    skyBottomSunny: '#1E3A8A',
    skyTopCloudy: '#1E293B',
    skyBottomCloudy: '#475569',
    seaTop: '#0369A1',
    seaBottom: '#0C4A6E',
    deckTop: '#334155',
    deckTopAccent: '#38BDF8',
    deckLeft: '#1E293B',
    deckRight: '#0F172A',
    cliffLeft: '#475569',
    cliffMid: '#334155',
    cliffRight: '#1E293B',
    cliffDeep: '#0F172A',
    backdropClass: 'from-slate-900 to-blue-900',
  },
  RESEARCH: {
    name: 'Đảo Nghiên cứu',
    skyTopSunny: '#0EA5E9',
    skyBottomSunny: '#E0F2FE',
    skyTopCloudy: '#475569',
    skyBottomCloudy: '#CBD5E1',
    seaTop: '#0284C7',
    seaBottom: '#0369A1',
    deckTop: '#34D399',
    deckTopAccent: '#A7F3D0',
    deckLeft: '#10B981',
    deckRight: '#047857',
    cliffLeft: '#D6D3D1',
    cliffMid: '#A8A29E',
    cliffRight: '#78716C',
    cliffDeep: '#57534E',
    backdropClass: 'from-sky-500 to-sky-100',
  },
  PRESENTATION: {
    name: 'Đảo Sáng tạo',
    skyTopSunny: '#38BDF8',
    skyBottomSunny: '#FEF3C7',
    skyTopCloudy: '#64748B',
    skyBottomCloudy: '#E2E8F0',
    seaTop: '#0EA5E9',
    seaBottom: '#0369A1',
    deckTop: '#84CC16',
    deckTopAccent: '#FDE68A',
    deckLeft: '#65A30D',
    deckRight: '#4D7C0F',
    cliffLeft: '#FDBA74',
    cliffMid: '#EA580C',
    cliffRight: '#C2410C',
    cliffDeep: '#9A3412',
    backdropClass: 'from-sky-400 to-amber-100',
  },
  CUSTOM: {
    name: 'Đảo Biệt thự',
    skyTopSunny: '#38BDF8',
    skyBottomSunny: '#E0F2FE',
    skyTopCloudy: '#64748B',
    skyBottomCloudy: '#CBD5E1',
    seaTop: '#0284C7',
    seaBottom: '#075985',
    deckTop: '#4ADE80',
    deckTopAccent: '#FDE68A',
    deckLeft: '#22C55E',
    deckRight: '#15803D',
    cliffLeft: '#D97706',
    cliffMid: '#B45309',
    cliffRight: '#92400E',
    cliffDeep: '#78350F',
    backdropClass: 'from-sky-400 to-sky-100',
  },
};

export function getIslandThemeMeta(projectType: ProjectType): IslandThemeMeta {
  return ISLAND_THEMES[projectType] ?? ISLAND_THEMES.CUSTOM;
}

// 2:1 Isometric projection centered in 560x320 viewport
const CX = 280;
const CY = 172;

function iso(u: number, v: number, z = 0): [number, number] {
  return [CX + (u - v), CY + (u + v) * 0.5 - z];
}

function pts(coords: Array<[number, number]>): string {
  return coords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
}

function IsoBox({
  u,
  v,
  z = 0,
  du,
  dv,
  dz,
  top,
  left,
  right,
  stroke,
  strokeWidth = 0.8,
}: {
  u: number;
  v: number;
  z?: number;
  du: number;
  dv: number;
  dz: number;
  top: string;
  left: string;
  right: string;
  stroke?: string;
  strokeWidth?: number;
}) {
  const topPts = pts([
    iso(u, v, z + dz),
    iso(u + du, v, z + dz),
    iso(u + du, v + dv, z + dz),
    iso(u, v + dv, z + dz),
  ]);
  const leftPts = pts([
    iso(u, v + dv, z + dz),
    iso(u + du, v + dv, z + dz),
    iso(u + du, v + dv, z),
    iso(u, v + dv, z),
  ]);
  const rightPts = pts([
    iso(u + du, v, z + dz),
    iso(u + du, v + dv, z + dz),
    iso(u + du, v + dv, z),
    iso(u + du, v, z),
  ]);
  return (
    <g stroke={stroke} strokeWidth={stroke ? strokeWidth : undefined} strokeLinejoin="round">
      <polygon points={leftPts} fill={left} />
      <polygon points={rightPts} fill={right} />
      <polygon points={topPts} fill={top} />
    </g>
  );
}

function IsoTree({
  u,
  v,
  z = 0,
  scale = 1,
  foliageTop = '#4ADE80',
  foliageLeft = '#22C55E',
  foliageRight = '#15803D',
  trunk = '#78350F',
  style = 'PINE',
}: {
  u: number;
  v: number;
  z?: number;
  scale?: number;
  foliageTop?: string;
  foliageLeft?: string;
  foliageRight?: string;
  trunk?: string;
  style?: 'PINE' | 'ROUND' | 'CYBER';
}) {
  const [x, y] = iso(u, v, z);
  const s = scale;
  if (style === 'CYBER') {
    return (
      <g>
        <ellipse cx={x} cy={y + 2} rx={9 * s} ry={4.5 * s} fill="#0F172A" opacity="0.28" />
        <IsoBox
          u={u - 3 * s}
          v={v - 3 * s}
          z={z}
          du={6 * s}
          dv={6 * s}
          dz={18 * s}
          top="#38BDF8"
          left="#0284C7"
          right="#0369A1"
        />
        <polygon
          points={pts([
            [x, y - 34 * s],
            [x - 10 * s, y - 18 * s],
            [x, y - 13 * s],
          ])}
          fill="#7DD3FC"
        />
        <polygon
          points={pts([
            [x, y - 34 * s],
            [x + 10 * s, y - 18 * s],
            [x, y - 13 * s],
          ])}
          fill="#0EA5E9"
        />
      </g>
    );
  }
  if (style === 'ROUND') {
    return (
      <g>
        <ellipse cx={x} cy={y + 2} rx={11 * s} ry={5.5 * s} fill="#0F172A" opacity="0.2" />
        <rect x={x - 2.5 * s} y={y - 12 * s} width={5 * s} height={13 * s} rx={1.5} fill={trunk} />
        <circle cx={x} cy={y - 20 * s} r={12 * s} fill={foliageRight} />
        <circle cx={x - 3 * s} cy={y - 23 * s} r={9.5 * s} fill={foliageLeft} />
        <circle cx={x - 5 * s} cy={y - 25 * s} r={5.5 * s} fill={foliageTop} opacity="0.8" />
      </g>
    );
  }
  return (
    <g>
      <ellipse cx={x} cy={y + 2} rx={10 * s} ry={5 * s} fill="#0F172A" opacity="0.22" />
      <rect x={x - 2.2 * s} y={y - 10 * s} width={4.4 * s} height={11 * s} rx={1} fill={trunk} />
      {/* Lower cone */}
      <polygon
        points={pts([
          [x, y - 28 * s],
          [x - 12 * s, y - 8 * s],
          [x, y - 4 * s],
        ])}
        fill={foliageLeft}
      />
      <polygon
        points={pts([
          [x, y - 28 * s],
          [x + 12 * s, y - 8 * s],
          [x, y - 4 * s],
        ])}
        fill={foliageRight}
      />
      {/* Upper cone */}
      <polygon
        points={pts([
          [x, y - 38 * s],
          [x - 9 * s, y - 20 * s],
          [x, y - 16 * s],
        ])}
        fill={foliageTop}
      />
      <polygon
        points={pts([
          [x, y - 38 * s],
          [x + 9 * s, y - 20 * s],
          [x, y - 16 * s],
        ])}
        fill={foliageLeft}
      />
    </g>
  );
}

function Stage0Plot({ accent }: { accent: string }) {
  const stakePositions: Array<[number, number]> = [
    [-34, -34],
    [34, -34],
    [34, 34],
    [-34, 34],
  ];
  const [ex, ey] = iso(-4, -4, 0);
  return (
    <g className="animate-build-pop">
      {/* Isometric surveyed ground patch */}
      <polygon
        points={pts([
          iso(-38, -38, 0.5),
          iso(38, -38, 0.5),
          iso(38, 38, 0.5),
          iso(-38, 38, 0.5),
        ])}
        fill="#78350F"
        opacity="0.22"
      />
      {/* Dashed rope perimeter */}
      <polygon
        points={pts([
          iso(-34, -34, 11),
          iso(34, -34, 11),
          iso(34, 34, 11),
          iso(-34, 34, 11),
        ])}
        fill="none"
        stroke="#F59E0B"
        strokeWidth="1.8"
        strokeDasharray="5 3"
      />
      {/* Corner wooden stakes */}
      {stakePositions.map(([su, sv], idx) => {
        const [x1, y1] = iso(su, sv, 0);
        const [x2, y2] = iso(su, sv, 15);
        return (
          <line
            key={idx}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="#78350F"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        );
      })}
      {/* Isometric blueprint easel */}
      <g>
        <line x1={ex - 8} y1={ey + 3} x2={ex - 2} y2={ey - 22} stroke="#78350F" strokeWidth="2.4" />
        <line x1={ex + 10} y1={ey + 3} x2={ex + 4} y2={ey - 22} stroke="#78350F" strokeWidth="2.4" />
        <polygon
          points={pts([
            [ex - 16, ey - 28],
            [ex + 14, ey - 35],
            [ex + 18, ey - 11],
            [ex - 12, ey - 4],
          ])}
          fill={accent}
          stroke="#FFFFFF"
          strokeWidth="1.8"
        />
        <polygon
          points={pts([
            [ex - 9, ey - 13],
            [ex + 1, ey - 26],
            [ex + 11, ey - 17],
          ])}
          fill="none"
          stroke="#E0F2FE"
          strokeWidth="1.6"
        />
      </g>
    </g>
  );
}

/* ============================================================================
 * 1. SOFTWARE — Đảo Công Nghệ (Isometric Tech Hub & Server Tower)
 * ========================================================================== */
function SoftwareArchitecture({ stage }: { stage: number }) {
  const [dishX, dishY] = iso(-18, -18, 86);
  const [spireX, spireY] = iso(0, 0, 114);

  return (
    <g>
      {/* Glowing isometric circuit pathways on deck */}
      <polyline
        points={pts([iso(-72, 0, 0.5), iso(-42, 0, 0.5), iso(-42, 34, 0.5)])}
        fill="none"
        stroke="#38BDF8"
        strokeWidth="2"
        opacity="0.7"
      />
      <polyline
        points={pts([iso(0, 74, 0.5), iso(0, 44, 0.5), iso(36, 44, 0.5)])}
        fill="none"
        stroke="#38BDF8"
        strokeWidth="2"
        opacity="0.7"
      />
      <polyline
        points={pts([iso(72, -16, 0.5), iso(42, -16, 0.5)])}
        fill="none"
        stroke="#818CF8"
        strokeWidth="2"
        opacity="0.65"
      />

      {stage === 0 && <Stage0Plot accent="#0284C7" />}

      {/* Stage >= 1: Brushed steel tech plinth */}
      {stage >= 1 && (
        <g className="animate-build-pop">
          <IsoBox
            u={-44}
            v={-44}
            z={0}
            du={88}
            dv={88}
            dz={10}
            top="#475569"
            left="#334155"
            right="#1E293B"
            stroke="#38BDF8"
            strokeWidth={0.7}
          />
          {stage === 1 && (
            <>
              <IsoBox u={-28} v={10} z={10} du={18} dv={14} dz={14} top="#38BDF8" left="#0284C7" right="#0369A1" />
              <IsoBox u={-6} v={14} z={10} du={16} dv={14} dz={10} top="#818CF8" left="#4F46E5" right="#3730A3" />
            </>
          )}
        </g>
      )}

      {/* Stage >= 2: Main glass-and-steel building core */}
      {stage >= 2 && (
        <g className="animate-build-pop">
          <IsoBox
            u={-36}
            v={-36}
            z={10}
            du={72}
            dv={72}
            dz={48}
            top="#64748B"
            left={stage >= 4 ? '#1E293B' : '#475569'}
            right={stage >= 4 ? '#0F172A' : '#334155'}
            stroke="#38BDF8"
            strokeWidth={0.6}
          />
          {stage === 2 && (
            /* Steel scaffolding struts */
            <g stroke="#38BDF8" strokeWidth="1.6" opacity="0.85">
              <line x1={iso(-36, 36, 10)[0]} y1={iso(-36, 36, 10)[1]} x2={iso(36, 36, 58)[0]} y2={iso(36, 36, 58)[1]} />
              <line x1={iso(36, -36, 10)[0]} y1={iso(36, -36, 10)[1]} x2={iso(36, 36, 58)[0]} y2={iso(36, 36, 58)[1]} />
            </g>
          )}
        </g>
      )}

      {/* Stage >= 3: Upper server penthouse, glowing glass windows & entrance */}
      {stage >= 3 && (
        <g className="animate-build-pop">
          {/* Upper stepped tech tier */}
          <IsoBox
            u={-24}
            v={-24}
            z={58}
            du={48}
            dv={48}
            dz={24}
            top="#94A3B8"
            left="#334155"
            right="#1E293B"
            stroke="#38BDF8"
            strokeWidth={0.7}
          />
          {/* Glowing cyan server/window bands on left face */}
          <polygon
            points={pts([iso(-26, 36.5, 46), iso(26, 36.5, 46), iso(26, 36.5, 38), iso(-26, 36.5, 38)])}
            fill={stage >= 4 ? '#38BDF8' : '#7DD3FC'}
          />
          <polygon
            points={pts([iso(-26, 36.5, 32), iso(-4, 36.5, 32), iso(-4, 36.5, 24), iso(-26, 36.5, 24)])}
            fill="#60A5FA"
          />
          {/* Cyber entrance portal */}
          <polygon
            points={pts([iso(4, 36.5, 30), iso(22, 36.5, 30), iso(22, 36.5, 10), iso(4, 36.5, 10)])}
            fill="#0EA5E9"
            stroke="#BAE6FD"
            strokeWidth="1.2"
          />
          {/* Glowing server LEDs on right face */}
          <polygon
            points={pts([iso(36.5, -24, 46), iso(36.5, 24, 46), iso(36.5, 24, 38), iso(36.5, -24, 38)])}
            fill="#818CF8"
            opacity="0.9"
          />
          <polygon
            points={pts([iso(36.5, -24, 31), iso(36.5, 24, 31), iso(36.5, 24, 24), iso(36.5, -24, 24)])}
            fill="#38BDF8"
            opacity="0.8"
          />
        </g>
      )}

      {/* Stage >= 4: Satellite dish, glowing cyber pylons & trees */}
      {stage >= 4 && (
        <g className="animate-build-pop">
          {/* Rooftop satellite dish */}
          <line x1={dishX} y1={dishY + 4} x2={dishX} y2={dishY - 8} stroke="#CBD5E1" strokeWidth="2.5" />
          <ellipse cx={dishX + 4} cy={dishY - 12} rx="10" ry="6" transform={`rotate(-25 ${dishX + 4} ${dishY - 12})`} fill="#E2E8F0" stroke="#38BDF8" strokeWidth="1.4" />
          <circle cx={dishX + 7} cy={dishY - 15} r="2" fill="#38BDF8" />
          {/* Cyber trees */}
          <IsoTree u={-62} v={22} z={0} scale={0.95} style="CYBER" />
          <IsoTree u={56} v={-54} z={0} scale={0.85} style="CYBER" />
          <IsoTree u={56} v={34} z={0} scale={0.8} style="CYBER" />
        </g>
      )}

      {/* Stage 5: Holographic Energy Spire & Floating Data Sparkles */}
      {stage >= 5 && (
        <g className="animate-build-pop">
          <line x1={spireX} y1={spireY + 32} x2={spireX} y2={spireY} stroke="#E0F2FE" strokeWidth="2.6" />
          <polygon
            points={pts([
              [spireX, spireY - 16],
              [spireX - 9, spireY - 4],
              [spireX, spireY + 6],
              [spireX + 9, spireY - 4],
            ])}
            fill="#38BDF8"
            stroke="#E0F2FE"
            strokeWidth="1.2"
          />
          <circle cx={spireX} cy={spireY - 4} r="15" fill="#38BDF8" opacity="0.22" />
          <circle cx={spireX - 38} cy={spireY + 12} r="3" fill="#7DD3FC" />
          <circle cx={spireX + 40} cy={spireY + 6} r="3.5" fill="#A5B4FC" />
          <circle cx={spireX + 24} cy={spireY - 10} r="2.5" fill="#FDE047" />
        </g>
      )}
    </g>
  );
}

/* ============================================================================
 * 2. RESEARCH — Đảo Nghiên Cứu (Isometric Observatory Dome & Botanical Lab)
 * ========================================================================== */
function ResearchArchitecture({ stage }: { stage: number }) {
  const [domeX, domeY] = iso(0, 0, 56);
  const [flagX, flagY] = iso(0, 0, 102);

  return (
    <g>
      {/* Pale limestone courtyard tiles */}
      <polygon
        points={pts([iso(-58, -58, 0.5), iso(58, -58, 0.5), iso(58, 58, 0.5), iso(-58, 58, 0.5)])}
        fill="#F5F5F4"
        opacity="0.45"
      />

      {stage === 0 && <Stage0Plot accent="#0D9488" />}

      {/* Stage >= 1: Stone terrace foundation */}
      {stage >= 1 && (
        <g className="animate-build-pop">
          <IsoBox
            u={-44}
            v={-44}
            z={0}
            du={88}
            dv={88}
            dz={10}
            top="#E7E5E4"
            left="#D6D3D1"
            right="#A8A29E"
          />
          {stage === 1 && (
            <>
              <IsoBox u={-24} v={12} z={10} du={16} dv={14} dz={11} top="#5EEAD4" left="#14B8A6" right="#0F766E" />
              <IsoBox u={0} v={16} z={10} du={14} dv={12} dz={9} top="#C4B5FD" left="#8B5CF6" right="#6D28D9" />
            </>
          )}
        </g>
      )}

      {/* Stage >= 2: Ivory academic lab building */}
      {stage >= 2 && (
        <g className="animate-build-pop">
          <IsoBox
            u={-34}
            v={-34}
            z={10}
            du={68}
            dv={68}
            dz={44}
            top="#F5F5F4"
            left={stage >= 4 ? '#FFFBEB' : '#E7E5E4'}
            right={stage >= 4 ? '#E7E5E4' : '#D6D3D1'}
            stroke="#A8A29E"
            strokeWidth={0.7}
          />
        </g>
      )}

      {/* Stage >= 3: Iconic Teal Observatory Dome, Telescope & Arched Lab Windows */}
      {stage >= 3 && (
        <g className="animate-build-pop">
          {/* Dome ring base */}
          <ellipse cx={domeX} cy={domeY + 2} rx="34" ry="17" fill="#0F766E" />
          {/* Hemisphere dome */}
          <path
            d={`M ${domeX - 34} ${domeY + 2} A 34 32 0 0 1 ${domeX + 34} ${domeY + 2} Z`}
            fill={stage >= 4 ? '#14B8A6' : '#0D9488'}
            stroke="#134E4A"
            strokeWidth="1.2"
          />
          {/* Dome light highlight */}
          <path
            d={`M ${domeX - 24} ${domeY - 4} A 26 24 0 0 1 ${domeX - 4} ${domeY - 26}`}
            fill="none"
            stroke="#99F6E4"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.65"
          />
          {/* Observatory slit + brass telescope peeking out */}
          <path
            d={`M ${domeX + 6} ${domeY - 28} L ${domeX + 18} ${domeY - 6} L ${domeX + 10} ${domeY - 2} L ${domeX} ${domeY - 26} Z`}
            fill="#134E4A"
          />
          <line
            x1={domeX + 8}
            y1={domeY - 14}
            x2={domeX + 28}
            y2={domeY - 26}
            stroke="#F59E0B"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <circle cx={domeX + 29} cy={domeY - 27} r="3" fill="#FEF08A" />

          {/* Lab front door & windows */}
          <polygon
            points={pts([iso(-8, 34.5, 30), iso(10, 34.5, 30), iso(10, 34.5, 10), iso(-8, 34.5, 10)])}
            fill="#0F766E"
          />
          <polygon
            points={pts([iso(-26, 34.5, 40), iso(-14, 34.5, 40), iso(-14, 34.5, 25), iso(-26, 34.5, 25)])}
            fill={stage >= 4 ? '#FEF08A' : '#BAE6FD'}
            stroke="#57534E"
            strokeWidth="1"
          />
          <polygon
            points={pts([iso(16, 34.5, 40), iso(28, 34.5, 40), iso(28, 34.5, 25), iso(16, 34.5, 25)])}
            fill={stage >= 4 ? '#FEF08A' : '#BAE6FD'}
            stroke="#57534E"
            strokeWidth="1"
          />
          {/* Right side lab windows */}
          <polygon
            points={pts([iso(34.5, -18, 40), iso(34.5, -4, 40), iso(34.5, -4, 25), iso(34.5, -18, 25)])}
            fill={stage >= 4 ? '#FEF08A' : '#BAE6FD'}
            stroke="#57534E"
            strokeWidth="1"
          />
          <polygon
            points={pts([iso(34.5, 6, 40), iso(34.5, 20, 40), iso(34.5, 20, 25), iso(34.5, 6, 25)])}
            fill={stage >= 4 ? '#FEF08A' : '#BAE6FD'}
            stroke="#57534E"
            strokeWidth="1"
          />
        </g>
      )}

      {/* Stage >= 4: Botanical trees & glowing knowledge crystal */}
      {stage >= 4 && (
        <g className="animate-build-pop">
          <IsoTree
            u={-62}
            v={14}
            z={0}
            scale={1}
            style="ROUND"
            foliageTop="#6EE7B7"
            foliageLeft="#10B981"
            foliageRight="#047857"
          />
          <IsoTree
            u={54}
            v={-52}
            z={0}
            scale={0.9}
            style="ROUND"
            foliageTop="#A7F3D0"
            foliageLeft="#34D399"
            foliageRight="#059669"
          />
          {/* Crystal pedestal */}
          <IsoBox u={48} v={28} z={0} du={14} dv={14} dz={10} top="#E7E5E4" left="#D6D3D1" right="#A8A29E" />
          <polygon
            points={pts([
              iso(55, 35, 28),
              iso(50, 35, 16),
              iso(55, 40, 10),
              iso(60, 35, 16),
            ])}
            fill="#A78BFA"
            stroke="#EDE9FE"
            strokeWidth="0.9"
          />
        </g>
      )}

      {/* Stage 5: Starlight Beam & Academic Pennant */}
      {stage >= 5 && (
        <g className="animate-build-pop">
          <line x1={flagX} y1={flagY + 18} x2={flagX} y2={flagY - 10} stroke="#134E4A" strokeWidth="2.5" />
          <polygon
            points={pts([
              [flagX, flagY - 10],
              [flagX + 26, flagY - 3],
              [flagX, flagY + 4],
            ])}
            fill="#8B5CF6"
          />
          <circle cx={flagX - 34} cy={flagY + 6} r="3.5" fill="#FDE047" />
          <circle cx={flagX + 38} cy={flagY - 6} r="4" fill="#FDE047" />
          <circle cx={flagX + 52} cy={flagY + 14} r="2.8" fill="#99F6E4" />
        </g>
      )}
    </g>
  );
}

/* ============================================================================
 * 3. PRESENTATION — Đảo Sáng Tạo (Isometric Stage Pavilion & Big Screen)
 * ========================================================================== */
function PresentationArchitecture({ stage }: { stage: number }) {
  const [topX, topY] = iso(0, 0, 96);

  return (
    <g>
      {/* Warm sandstone plaza */}
      <polygon
        points={pts([iso(-60, -60, 0.5), iso(60, -60, 0.5), iso(60, 60, 0.5), iso(-60, 60, 0.5)])}
        fill="#FEF3C7"
        opacity="0.5"
      />

      {stage === 0 && <Stage0Plot accent="#EA580C" />}

      {/* Stage >= 1: Stepped amphitheater podium */}
      {stage >= 1 && (
        <g className="animate-build-pop">
          <IsoBox u={-46} v={-46} z={0} du={92} dv={92} dz={8} top="#FDE68A" left="#F59E0B" right="#D97706" />
          <IsoBox u={-36} v={-36} z={8} du={72} dv={72} dz={8} top="#FFFBEB" left="#FBBF24" right="#B45309" />
          {stage === 1 && (
            <IsoBox u={-16} v={12} z={16} du={16} dv={12} dz={12} top="#FB7185" left="#E11D48" right="#9F1239" />
          )}
        </g>
      )}

      {/* Stage >= 2: Backstage wall & pavilion pillars */}
      {stage >= 2 && (
        <g className="animate-build-pop">
          {/* Backstage backdrop wall */}
          <IsoBox u={-34} v={-34} z={16} du={68} dv={14} dz={46} top="#FB923C" left="#F97316" right="#C2410C" />
          {/* Front corner stage pillars */}
          <IsoBox u={-34} v={22} z={16} du={8} dv={8} dz={46} top="#FDBA74" left="#F97316" right="#C2410C" />
          <IsoBox u={26} v={22} z={16} du={8} dv={8} dz={46} top="#FDBA74" left="#F97316" right="#C2410C" />
        </g>
      )}

      {/* Stage >= 3: Sleek Pavilion Canopy + Giant Isometric Presentation Screen */}
      {stage >= 3 && (
        <g className="animate-build-pop">
          {/* Angled pavilion roof canopy */}
          <IsoBox
            u={-40}
            v={-38}
            z={62}
            du={80}
            dv={74}
            dz={8}
            top={stage >= 4 ? '#F43F5E' : '#EA580C'}
            left="#E11D48"
            right="#9F1239"
          />
          {/* Presentation Screen mounted on stage */}
          <polygon
            points={pts([
              iso(-24, -18, 54),
              iso(24, -18, 54),
              iso(24, -18, 22),
              iso(-24, -18, 22),
            ])}
            fill="#FFFFFF"
            stroke="#1E293B"
            strokeWidth="1.6"
          />
          {/* Colorful chart bars on screen */}
          <polygon
            points={pts([iso(-16, -17, 36), iso(-8, -17, 36), iso(-8, -17, 25), iso(-16, -17, 25)])}
            fill="#10B981"
          />
          <polygon
            points={pts([iso(-4, -17, 46), iso(4, -17, 46), iso(4, -17, 25), iso(-4, -17, 25)])}
            fill="#4F46E5"
          />
          <polygon
            points={pts([iso(8, -17, 41), iso(16, -17, 41), iso(16, -17, 25), iso(8, -17, 25)])}
            fill="#F59E0B"
          />
          {/* Speaker lectern */}
          <IsoBox u={-6} v={12} z={16} du={12} dv={8} dz={14} top="#FDE68A" left="#D97706" right="#92400E" />
        </g>
      )}

      {/* Stage >= 4: Decorative trees, audience benches & warm spotlights */}
      {stage >= 4 && (
        <g className="animate-build-pop">
          <IsoTree
            u={-62}
            v={16}
            z={0}
            scale={0.95}
            style="ROUND"
            foliageTop="#FDE047"
            foliageLeft="#84CC16"
            foliageRight="#4D7C0F"
          />
          <IsoTree
            u={56}
            v={-48}
            z={0}
            scale={0.9}
            style="ROUND"
            foliageTop="#FDBA74"
            foliageLeft="#FB923C"
            foliageRight="#EA580C"
          />
          {/* Audience benches */}
          <IsoBox u={-24} v={52} z={0} du={48} dv={10} dz={6} top="#FDBA74" left="#EA580C" right="#9A3412" />
        </g>
      )}

      {/* Stage 5: Spotlight Star & Festive Banner */}
      {stage >= 5 && (
        <g className="animate-build-pop">
          <line x1={topX} y1={topY + 26} x2={topX} y2={topY - 6} stroke="#9F1239" strokeWidth="2.6" />
          <polygon
            points={pts([
              [topX, topY - 6],
              [topX + 28, topY + 2],
              [topX, topY + 10],
            ])}
            fill="#F59E0B"
          />
          <circle cx={topX - 36} cy={topY + 12} r="3.5" fill="#FDE047" />
          <circle cx={topX + 42} cy={topY + 4} r="4" fill="#FB7185" />
          <circle cx={topX + 22} cy={topY - 12} r="3" fill="#38BDF8" />
        </g>
      )}
    </g>
  );
}

/* ============================================================================
 * 4. CUSTOM — Đảo Biệt Thự (Isometric Cozy Pitched-Roof Villa & Pine Garden)
 * ========================================================================== */
function CustomArchitecture({ stage }: { stage: number }) {
  const [flagX, flagY] = iso(0, 0, 94);

  return (
    <g>
      {/* Stone garden footpath */}
      <polygon
        points={pts([iso(-10, 36, 0.5), iso(10, 36, 0.5), iso(10, 74, 0.5), iso(-10, 74, 0.5)])}
        fill="#FDE68A"
        opacity="0.7"
      />

      {stage === 0 && <Stage0Plot accent="#1D4ED8" />}

      {/* Stage >= 1: Stone foundation & bricks */}
      {stage >= 1 && (
        <g className="animate-build-pop">
          <IsoBox u={-42} v={-38} z={0} du={84} dv={76} dz={10} top="#94A3B8" left="#64748B" right="#475569" />
          {stage === 1 && (
            <>
              <IsoBox u={-24} v={12} z={10} du={16} dv={10} dz={8} top="#FB923C" left="#EA580C" right="#C2410C" />
              <IsoBox u={-4} v={14} z={10} du={16} dv={10} dz={8} top="#F97316" left="#C2410C" right="#9A3412" />
              <IsoBox u={-14} v={12} z={18} du={16} dv={10} dz={8} top="#FB923C" left="#EA580C" right="#C2410C" />
            </>
          )}
        </g>
      )}

      {/* Stage >= 2: Cozy villa walls */}
      {stage >= 2 && (
        <g className="animate-build-pop">
          <IsoBox
            u={-34}
            v={-30}
            z={10}
            du={68}
            dv={60}
            dz={44}
            top="#F8FAFC"
            left={stage >= 4 ? '#FFFBEB' : '#E2E8F0'}
            right={stage >= 4 ? '#FDE68A' : '#CBD5E1'}
            stroke="#94A3B8"
            strokeWidth={0.7}
          />
        </g>
      )}

      {/* Stage >= 3: Isometric Pitched Roof, Chimney, Door & Glowing Windows */}
      {stage >= 3 && (
        <g className="animate-build-pop">
          {/* Isometric Gable Roof along u-axis (ridge from u=-40..40 at v=0, z=84) */}
          {/* Back-left slope (partially visible) */}
          <polygon
            points={pts([
              iso(-40, 0, 84),
              iso(40, 0, 84),
              iso(40, 36, 52),
              iso(-40, 36, 52),
            ])}
            fill={stage >= 4 ? '#4F46E5' : '#DC2626'}
            stroke="#1E293B"
            strokeWidth="1.2"
          />
          {/* Right gable triangle */}
          <polygon
            points={pts([
              iso(40, -36, 52),
              iso(40, 0, 84),
              iso(40, 36, 52),
            ])}
            fill={stage >= 4 ? '#3730A3' : '#991B1B'}
            stroke="#1E293B"
            strokeWidth="1.2"
          />
          {/* Chimney */}
          <IsoBox u={16} v={-18} z={66} du={10} dv={10} dz={22} top="#94A3B8" left="#64748B" right="#475569" />

          {/* Wooden front door (left face, v=30) */}
          <polygon
            points={pts([iso(-8, 30.5, 34), iso(10, 30.5, 34), iso(10, 30.5, 10), iso(-8, 30.5, 10)])}
            fill="#92400E"
            stroke="#451A03"
            strokeWidth="1"
          />
          {/* Front windows */}
          <polygon
            points={pts([iso(-26, 30.5, 42), iso(-14, 30.5, 42), iso(-14, 30.5, 26), iso(-26, 30.5, 26)])}
            fill={stage >= 4 ? '#FEF08A' : '#BAE6FD'}
            stroke="#475569"
            strokeWidth="1.1"
          />
          <polygon
            points={pts([iso(16, 30.5, 42), iso(28, 30.5, 42), iso(28, 30.5, 26), iso(16, 30.5, 26)])}
            fill={stage >= 4 ? '#FEF08A' : '#BAE6FD'}
            stroke="#475569"
            strokeWidth="1.1"
          />
          {/* Side window (right face, u=34) */}
          <polygon
            points={pts([iso(34.5, -12, 42), iso(34.5, 12, 42), iso(34.5, 12, 26), iso(34.5, -12, 26)])}
            fill={stage >= 4 ? '#FEF08A' : '#BAE6FD'}
            stroke="#475569"
            strokeWidth="1.1"
          />
        </g>
      )}

      {/* Stage >= 4: Pine trees & warm garden lamp */}
      {stage >= 4 && (
        <g className="animate-build-pop">
          <IsoTree u={-60} v={18} z={0} scale={1.0} style="PINE" />
          <IsoTree u={58} v={-46} z={0} scale={0.9} style="PINE" />
          <IsoTree u={54} v={36} z={0} scale={0.78} style="PINE" />
          {/* Garden lamp */}
          <line
            x1={iso(-26, 56, 0)[0]}
            y1={iso(-26, 56, 0)[1]}
            x2={iso(-26, 56, 20)[0]}
            y2={iso(-26, 56, 20)[1]}
            stroke="#334155"
            strokeWidth="2.4"
          />
          <circle cx={iso(-26, 56, 22)[0]} cy={iso(-26, 56, 22)[1]} r="4.5" fill="#FDE047" />
        </g>
      )}

      {/* Stage 5: Celebration Flag & Golden Sparkles */}
      {stage >= 5 && (
        <g className="animate-build-pop">
          <line x1={flagX} y1={flagY + 12} x2={flagX} y2={flagY - 18} stroke="#1E293B" strokeWidth="2.6" />
          <polygon
            points={pts([
              [flagX, flagY - 18],
              [flagX + 26, flagY - 10],
              [flagX, flagY - 2],
            ])}
            fill="#F59E0B"
          />
          <circle cx={flagX - 36} cy={flagY + 2} r="3.5" fill="#FDE047" />
          <circle cx={flagX + 40} cy={flagY - 6} r="4" fill="#FDE047" />
          <circle cx={flagX + 54} cy={flagY + 14} r="2.8" fill="#FDE047" />
        </g>
      )}
    </g>
  );
}

export function IslandSvgScene({
  percent,
  weather,
  overdueCount,
  projectType,
  builders = [],
  compact = false,
  size,
  className = '',
  showThemeBadge = false,
}: {
  percent: number;
  weather: 'SUNNY' | 'CLOUDY';
  overdueCount: number;
  projectType: ProjectType;
  builders?: IslandBuilderChip[];
  compact?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  showThemeBadge?: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  const { stage } = getStageMeta(percent);
  const isSunny = weather === 'SUNNY';
  const theme = getIslandThemeMeta(projectType);

  const resolvedSize: 'sm' | 'md' | 'lg' = size ?? (compact ? 'md' : 'lg');
  const heightClass =
    resolvedSize === 'sm'
      ? 'h-36'
      : resolvedSize === 'md'
        ? 'h-48'
        : 'h-72 sm:h-96';

  const skyGradId = `${uid}-sky`;
  const seaGradId = `${uid}-sea`;

  // Floating 2.5D Isometric Island Base Coordinates
  const deckTop = pts([iso(-88, -88, 0), iso(88, -88, 0), iso(88, 88, 0), iso(-88, 88, 0)]);
  const deckLeft = pts([iso(-88, 88, 0), iso(88, 88, 0), iso(88, 88, -12), iso(-88, 88, -12)]);
  const deckRight = pts([iso(88, -88, 0), iso(88, 88, 0), iso(88, 88, -12), iso(88, -88, -12)]);

  // Faceted rocky cliff underside (tapers smoothly to 3D apex below)
  const cliffLeftOuter = pts([
    iso(-88, 88, -12),
    iso(0, 88, -12),
    iso(-20, 46, -68),
    iso(-54, 54, -52),
  ]);
  const cliffLeftInner = pts([
    iso(0, 88, -12),
    iso(88, 88, -12),
    iso(0, 0, -130),
    iso(-20, 46, -68),
  ]);
  const cliffRightInner = pts([
    iso(88, 88, -12),
    iso(88, 0, -12),
    iso(46, -20, -68),
    iso(0, 0, -130),
  ]);
  const cliffRightOuter = pts([
    iso(88, 0, -12),
    iso(88, -88, -12),
    iso(54, -54, -52),
    iso(46, -20, -68),
  ]);

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-b ${theme.backdropClass} ${
        resolvedSize === 'sm' ? 'rounded-t-2xl' : 'rounded-2xl border border-slate-200'
      } ${heightClass} ${className}`}
    >
      <svg
        viewBox="0 0 560 320"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        role="img"
        aria-label={`${theme.name} - Giai đoạn ${stage} (${percent}%)`}
      >
        <defs>
          <linearGradient id={skyGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={isSunny ? theme.skyTopSunny : theme.skyTopCloudy} />
            <stop offset="100%" stopColor={isSunny ? theme.skyBottomSunny : theme.skyBottomCloudy} />
          </linearGradient>
          <linearGradient id={seaGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={theme.seaTop} />
            <stop offset="100%" stopColor={theme.seaBottom} />
          </linearGradient>
        </defs>

        {/* Full-bleed Sky */}
        <rect x="0" y="0" width="560" height="232" fill={`url(#${skyGradId})`} />

        {/* Subtle Tech Grid / Stars for SOFTWARE sky */}
        {projectType === 'SOFTWARE' && isSunny && (
          <g fill="#E0F2FE" opacity="0.45">
            <circle cx="62" cy="44" r="1.5" />
            <circle cx="118" cy="28" r="1.2" />
            <circle cx="430" cy="36" r="1.6" />
            <circle cx="512" cy="88" r="1.4" />
            <circle cx="84" cy="96" r="1.2" />
          </g>
        )}

        {/* Sun / Moon or Storm Clouds */}
        {isSunny ? (
          <g>
            <circle
              cx="492"
              cy="52"
              r="22"
              fill={projectType === 'SOFTWARE' ? '#E0F2FE' : '#FDE047'}
              opacity="0.95"
            />
            <circle
              cx="492"
              cy="52"
              r="32"
              fill={projectType === 'SOFTWARE' ? '#38BDF8' : '#FEF08A'}
              opacity="0.28"
            />
            <g className="animate-cloud" opacity={projectType === 'SOFTWARE' ? 0.25 : 0.85}>
              <ellipse cx="96" cy="54" rx="28" ry="12" fill="#FFFFFF" />
              <ellipse cx="118" cy="49" rx="20" ry="11" fill="#FFFFFF" />
            </g>
          </g>
        ) : (
          <g>
            <g className="animate-cloud">
              <ellipse cx="445" cy="54" rx="40" ry="16" fill="#94A3B8" />
              <ellipse cx="476" cy="48" rx="30" ry="14" fill="#64748B" />
              <ellipse cx="112" cy="60" rx="32" ry="13" fill="#CBD5E1" />
            </g>
            {/* Subtle slanted rain streaks when overdue / cloudy */}
            <g className="animate-rain" stroke="#E2E8F0" strokeWidth="1.6" strokeLinecap="round">
              <line x1="98" y1="80" x2="92" y2="96" />
              <line x1="126" y1="84" x2="120" y2="100" />
              <line x1="428" y1="78" x2="422" y2="94" />
              <line x1="454" y1="82" x2="448" y2="98" />
              <line x1="480" y1="76" x2="474" y2="92" />
            </g>
          </g>
        )}

        {/* Full-bleed Ocean Horizon */}
        <rect x="0" y="228" width="560" height="92" fill={`url(#${seaGradId})`} />
        <g className="animate-wave" opacity="0.3" stroke="#BAE6FD" strokeWidth="2.4" fill="none">
          <path d="M18 258 Q 48 250, 78 258 T 138 258" />
          <path d="M402 270 Q 432 262, 462 270 T 522 270" />
          <path d="M96 296 Q 126 288, 156 296 T 216 296" />
        </g>

        {/* Water shadow beneath floating 3D island */}
        <ellipse cx="280" cy="296" rx="115" ry="16" fill="#0F172A" opacity="0.26" />

        {/* Floating 2.5D Isometric Island Group */}
        <g className="animate-island-float">
          {/* Rocky Cliff Underside */}
          <polygon points={cliffLeftOuter} fill={theme.cliffLeft} />
          <polygon points={cliffLeftInner} fill={theme.cliffMid} />
          <polygon points={cliffRightInner} fill={theme.cliffRight} />
          <polygon points={cliffRightOuter} fill={theme.cliffDeep} />

          {/* Thick Isometric Grass / Tech Deck Slab */}
          <polygon points={deckLeft} fill={theme.deckLeft} />
          <polygon points={deckRight} fill={theme.deckRight} />
          <polygon points={deckTop} fill={theme.deckTop} />

          {/* Subtle isometric rim highlight */}
          <polyline
            points={pts([iso(-88, 88, 0), iso(-88, -88, 0), iso(88, -88, 0)])}
            fill="none"
            stroke={theme.deckTopAccent}
            strokeWidth="1.6"
            opacity="0.55"
          />

          {/* Distinct 2.5D Architecture per ProjectType */}
          {projectType === 'SOFTWARE' && <SoftwareArchitecture stage={stage} />}
          {projectType === 'RESEARCH' && <ResearchArchitecture stage={stage} />}
          {projectType === 'PRESENTATION' && <PresentationArchitecture stage={stage} />}
          {projectType === 'CUSTOM' && <CustomArchitecture stage={stage} />}
        </g>
      </svg>

      {/* Top-left Status Pills */}
      <div
        className={`absolute flex flex-wrap items-center gap-1.5 ${
          resolvedSize === 'sm' ? 'top-2 left-2' : 'top-3 left-3'
        }`}
      >
        <span
          className={`rounded-full bg-white/90 backdrop-blur font-bold text-slate-900 shadow-sm ${
            resolvedSize === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-3 py-1 text-xs'
          }`}
        >
          {resolvedSize === 'sm' ? `GĐ ${stage}/5 • ${percent}%` : `Giai đoạn ${stage}/5 • ${percent}%`}
        </span>
        {!isSunny && overdueCount > 0 && (
          <span
            className={`rounded-full bg-rose-600/95 text-white font-semibold shadow-sm ${
              resolvedSize === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'
            }`}
          >
            {overdueCount} quá hạn
          </span>
        )}
      </div>

      {/* Top-right Island Theme Pill */}
      {showThemeBadge && (
        <div
          className={`absolute ${
            resolvedSize === 'sm' ? 'top-2 right-2' : 'top-3 right-3'
          }`}
        >
          <span
            className={`rounded-full bg-slate-900/65 text-white backdrop-blur font-semibold shadow-sm ${
              resolvedSize === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'
            }`}
          >
            {theme.name}
          </span>
        </div>
      )}

      {/* Bottom Builders Strip (only on full IslandPage) */}
      {resolvedSize === 'lg' && builders.length > 0 && (
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
          <div className="flex items-center gap-1.5 bg-white/90 backdrop-blur px-3 py-1.5 rounded-full shadow-sm">
            {builders.map((b) => (
              <div
                key={b.id}
                className="flex items-center gap-1 pr-2 last:pr-0"
                title={`${b.name}: ${b.doneTasks} task Done`}
              >
                <span
                  className="w-6 h-6 rounded-full text-white text-[10px] font-bold flex items-center justify-center"
                  style={{ backgroundColor: b.avatarColor }}
                >
                  {b.name.slice(0, 1)}
                </span>
                <span className="text-[11px] font-semibold text-slate-700 hidden sm:inline">
                  {b.doneTasks}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
