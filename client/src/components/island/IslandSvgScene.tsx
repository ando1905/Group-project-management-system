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
  if (percent < 100) return { stage: 4, label: 'Sơn hoàn thiện & Vườn cây' };
  return { stage: 5, label: 'Ngôi nhà hoàn thiện rực rỡ' };
}

export function IslandSvgScene({
  percent,
  weather,
  overdueCount,
  projectType,
  builders = [],
  compact = false,
}: {
  percent: number;
  weather: 'SUNNY' | 'CLOUDY';
  overdueCount: number;
  projectType: ProjectType;
  builders?: IslandBuilderChip[];
  compact?: boolean;
}) {
  const { stage } = getStageMeta(percent);
  const isSunny = weather === 'SUNNY';

  return (
    <div
      className={`relative rounded-2xl overflow-hidden border border-slate-200 ${
        compact ? 'h-48' : 'h-80 sm:h-96'
      }`}
    >
      <svg
        viewBox="0 0 640 340"
        className="w-full h-full object-cover"
        role="img"
        aria-label={`Đảo Tiến Độ - Giai đoạn ${stage} (${percent}%)`}
      >
        <defs>
          <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={isSunny ? '#38BDF8' : '#64748B'} />
            <stop offset="100%" stopColor={isSunny ? '#E0F2FE' : '#CBD5E1'} />
          </linearGradient>
          <linearGradient id="seaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0284C7" />
            <stop offset="100%" stopColor="#0369A1" />
          </linearGradient>
          <linearGradient id="grassGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4ADE80" />
            <stop offset="100%" stopColor="#16A34A" />
          </linearGradient>
        </defs>

        {/* Sky */}
        <rect x="0" y="0" width="640" height="250" fill="url(#skyGrad)" />

        {/* Sun or Warning Cloud */}
        {isSunny ? (
          <g>
            <circle cx="555" cy="60" r="28" fill="#FDE047" opacity="0.95" />
            <circle cx="555" cy="60" r="38" fill="#FEF08A" opacity="0.35" />
            <g className="animate-cloud" opacity="0.85">
              <ellipse cx="140" cy="62" rx="34" ry="15" fill="#FFFFFF" />
              <ellipse cx="165" cy="56" rx="24" ry="14" fill="#FFFFFF" />
            </g>
          </g>
        ) : (
          <g className="animate-cloud">
            <ellipse cx="485" cy="64" rx="46" ry="19" fill="#94A3B8" />
            <ellipse cx="520" cy="56" rx="34" ry="17" fill="#64748B" />
            <ellipse cx="155" cy="70" rx="36" ry="15" fill="#CBD5E1" />
          </g>
        )}

        {/* Ocean */}
        <rect x="0" y="242" width="640" height="98" fill="url(#seaGrad)" />
        <g className="animate-wave" opacity="0.35" stroke="#BAE6FD" strokeWidth="3" fill="none">
          <path d="M20 278 Q 55 268, 90 278 T 160 278 T 230 278" />
          <path d="M390 296 Q 425 286, 460 296 T 530 296 T 600 296" />
          <path d="M120 315 Q 155 305, 190 315 T 260 315" />
        </g>

        {/* Island Sand & Grass */}
        <ellipse cx="320" cy="256" rx="235" ry="44" fill="#FDE68A" />
        <ellipse cx="320" cy="246" rx="215" ry="38" fill="url(#grassGrad)" />

        {/* STAGE 0: Empty plot, blueprint & wooden stakes */}
        {stage === 0 && (
          <g className="animate-build-pop">
            <rect x="235" y="216" width="170" height="10" rx="4" fill="#A16207" opacity="0.45" />
            <line x1="240" y1="196" x2="240" y2="224" stroke="#78350F" strokeWidth="4" />
            <line x1="400" y1="196" x2="400" y2="224" stroke="#78350F" strokeWidth="4" />
            <line x1="240" y1="204" x2="400" y2="204" stroke="#F59E0B" strokeWidth="2" strokeDasharray="6 4" />
            {/* Blueprint easel */}
            <rect x="295" y="170" width="52" height="36" rx="4" fill="#1D4ED8" stroke="#FFFFFF" strokeWidth="2" />
            <path d="M304 196 L321 178 L338 196 Z" fill="none" stroke="#93C5FD" strokeWidth="2" />
            <line x1="310" y1="206" x2="304" y2="222" stroke="#78350F" strokeWidth="3" />
            <line x1="332" y1="206" x2="338" y2="222" stroke="#78350F" strokeWidth="3" />
          </g>
        )}

        {/* STAGE >= 1: Concrete Foundation */}
        {stage >= 1 && (
          <g className="animate-build-pop">
            <rect x="224" y="212" width="192" height="18" rx="4" fill="#64748B" />
            <rect x="230" y="208" width="180" height="8" rx="2" fill="#94A3B8" />
            {stage === 1 && (
              <g>
                {/* Stacked bricks */}
                <rect x="248" y="196" width="26" height="12" rx="2" fill="#EA580C" />
                <rect x="278" y="196" width="26" height="12" rx="2" fill="#F97316" />
                <rect x="262" y="184" width="26" height="12" rx="2" fill="#EA580C" />
              </g>
            )}
          </g>
        )}

        {/* STAGE >= 2: Walls & Frame */}
        {stage >= 2 && (
          <g className="animate-build-pop">
            <rect
              x="238"
              y="138"
              width="164"
              height="74"
              rx="3"
              fill={stage >= 4 ? '#FFFBEB' : '#E2E8F0'}
              stroke="#94A3B8"
              strokeWidth="2"
            />
            {stage === 2 && (
              <g stroke="#B45309" strokeWidth="4">
                <line x1="238" y1="138" x2="238" y2="212" />
                <line x1="402" y1="138" x2="402" y2="212" />
                <line x1="238" y1="138" x2="402" y2="138" />
              </g>
            )}
          </g>
        )}

        {/* STAGE >= 3: Roof, Door & Windows */}
        {stage >= 3 && (
          <g className="animate-build-pop">
            {/* Roof */}
            <polygon
              points="216,142 320,76 424,142"
              fill={stage >= 4 ? '#4F46E5' : '#DC2626'}
              stroke="#1E293B"
              strokeWidth="2"
            />
            {/* Chimney */}
            <rect x="366" y="88" width="18" height="32" fill="#64748B" />
            {/* Front Door */}
            <rect x="304" y="168" width="32" height="44" rx="4" fill="#92400E" />
            <circle cx="330" cy="192" r="2.5" fill="#FDE047" />
            {/* Windows */}
            <rect
              x="256"
              y="158"
              width="32"
              height="28"
              rx="3"
              fill={stage >= 4 ? '#FEF08A' : '#BAE6FD'}
              stroke="#475569"
              strokeWidth="2"
            />
            <rect
              x="352"
              y="158"
              width="32"
              height="28"
              rx="3"
              fill={stage >= 4 ? '#FEF08A' : '#BAE6FD'}
              stroke="#475569"
              strokeWidth="2"
            />
          </g>
        )}

        {/* STAGE >= 4: Trees & Garden Lamp */}
        {stage >= 4 && (
          <g className="animate-build-pop">
            {/* Left tree */}
            <rect x="174" y="198" width="10" height="30" fill="#78350F" />
            <circle cx="179" cy="186" r="22" fill="#15803D" />
            <circle cx="192" cy="192" r="15" fill="#22C55E" />
            {/* Right tree */}
            <rect x="456" y="198" width="10" height="30" fill="#78350F" />
            <circle cx="461" cy="186" r="22" fill="#15803D" />
            {/* Garden lamp */}
            <line x1="212" y1="184" x2="212" y2="226" stroke="#334155" strokeWidth="3" />
            <circle cx="212" cy="182" r="6" fill="#FDE047" />
          </g>
        )}

        {/* STAGE 5: Completed Celebration Flag & Sparkles */}
        {stage >= 5 && (
          <g className="animate-build-pop">
            <line x1="320" y1="42" x2="320" y2="76" stroke="#1E293B" strokeWidth="3" />
            <polygon points="320,42 356,52 320,62" fill="#F59E0B" />
            <circle cx="264" cy="64" r="4" fill="#FDE047" />
            <circle cx="384" cy="56" r="5" fill="#FDE047" />
            <circle cx="412" cy="84" r="3.5" fill="#FDE047" />
          </g>
        )}

        {/* Preset Accent Prop (subtle domain identity) */}
        {projectType === 'SOFTWARE' && (
          <g transform="translate(486, 200)">
            <rect x="0" y="12" width="26" height="18" rx="3" fill="#1E293B" />
            <text x="5" y="25" fill="#38BDF8" fontSize="10" fontWeight="bold">
              {'</>'}
            </text>
          </g>
        )}
        {projectType === 'RESEARCH' && (
          <g transform="translate(486, 200)">
            <line x1="4" y1="28" x2="14" y2="12" stroke="#334155" strokeWidth="3" />
            <line x1="22" y1="28" x2="14" y2="12" stroke="#334155" strokeWidth="3" />
            <rect x="6" y="4" width="22" height="8" rx="3" fill="#4F46E5" transform="rotate(-20 14 10)" />
          </g>
        )}
        {projectType === 'PRESENTATION' && (
          <g transform="translate(486, 198)">
            <rect x="0" y="0" width="28" height="20" rx="2" fill="#FFFFFF" stroke="#4F46E5" strokeWidth="2" />
            <rect x="5" y="10" width="5" height="6" fill="#10B981" />
            <rect x="12" y="6" width="5" height="10" fill="#4F46E5" />
            <rect x="19" y="12" width="5" height="4" fill="#F59E0B" />
          </g>
        )}
      </svg>

      {/* Top-left Status Pill */}
      <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
        <span className="px-3 py-1 rounded-full bg-white/90 backdrop-blur text-xs font-bold text-slate-900 shadow-sm">
          Giai đoạn {stage}/5 • {percent}%
        </span>
        {!isSunny && overdueCount > 0 && (
          <span className="px-2.5 py-1 rounded-full bg-rose-600/95 text-white text-xs font-semibold shadow-sm">
            {overdueCount} task quá hạn
          </span>
        )}
      </div>

      {/* Bottom Builders Strip */}
      {!compact && builders.length > 0 && (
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
