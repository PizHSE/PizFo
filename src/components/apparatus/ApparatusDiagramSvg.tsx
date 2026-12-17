import type { ApparatusType, CustomCompartmentZone } from '../../types/models';

interface ApparatusDiagramSvgProps {
  apparatusType: ApparatusType;
  zones: CustomCompartmentZone[];
  selectedZoneId: string;
  onSelectZone: (zoneId: string) => void;
  getZoneState?: (zoneId: string) => 'DEFICIENT' | 'VERIFIED' | 'PENDING';
}

export function ApparatusDiagramSvg({
  apparatusType,
  zones,
  selectedZoneId,
  onSelectZone,
  getZoneState,
}: ApparatusDiagramSvgProps) {
  const getFill = (zoneId: string, isSelected: boolean) => {
    const state = getZoneState ? getZoneState(zoneId) : 'PENDING';
    if (state === 'DEFICIENT') return isSelected ? '#e11d48' : '#be123c';
    if (state === 'VERIFIED') return isSelected ? '#10b981' : '#059669';
    return isSelected ? '#f59e0b' : '#334e61';
  };

  const isBrush =
    apparatusType === 'BRUSH' || apparatusType === 'COMMAND' || apparatusType === 'UTILITY';
  const isLadder = apparatusType === 'LADDER';
  const isRescue = apparatusType === 'RESCUE' || apparatusType === 'MEDIC';

  return (
    <svg
      viewBox="0 0 460 220"
      className="h-auto w-full max-w-md select-none"
      role="img"
      aria-label={`${apparatusType} Interactive Compartment Schematic`}
    >
      {/* Distinct Apparatus-Type Chassis Silhouette */}
      {isBrush ? (
        <>
          {/* 4x4 Brush Pickup Hood & Brush Guard */}
          <rect x="16" y="64" width="12" height="92" rx="4" fill="#991b1b" stroke="#f59e0b" strokeWidth="1.5" />
          <path
            d="M28 56 L78 48 L424 48 Q434 48 434 58 L434 162 Q434 172 424 172 L78 172 L28 164 Z"
            fill="#121d27"
            stroke="#64748b"
            strokeWidth="2.5"
          />
          {/* Pickup Front Hood Accent */}
          <rect x="34" y="64" width="38" height="92" rx="6" fill="#1e2f3d" stroke="#475569" strokeWidth="1.5" />
          <text x="53" y="113" textAnchor="middle" fill="#94a3b8" fontSize="8" fontWeight="700" transform="rotate(-90 53 113)">
            4x4 HOOD
          </text>
          {/* Pickup Tires */}
          <rect x="52" y="36" width="40" height="12" rx="4" fill="#1e293b" />
          <rect x="52" y="172" width="40" height="12" rx="4" fill="#1e293b" />
          <rect x="312" y="36" width="44" height="12" rx="4" fill="#1e293b" />
          <rect x="312" y="172" width="44" height="12" rx="4" fill="#1e293b" />
        </>
      ) : isLadder ? (
        <>
          {/* Tandem Aerial Ladder Chassis + Outrigger Jacks */}
          <rect x="12" y="34" width="436" height="152" rx="14" fill="#121d27" stroke="#64748b" strokeWidth="2.5" />
          {/* Outrigger Stabilizer Beams */}
          <rect x="150" y="12" width="24" height="22" rx="3" fill="#d97706" />
          <rect x="150" y="186" width="24" height="22" rx="3" fill="#d97706" />
          {/* Front Steer + Tandem Rear Axles */}
          <rect x="64" y="22" width="40" height="12" rx="4" fill="#1e293b" />
          <rect x="64" y="186" width="40" height="12" rx="4" fill="#1e293b" />
          <rect x="284" y="22" width="38" height="12" rx="4" fill="#1e293b" />
          <rect x="284" y="186" width="38" height="12" rx="4" fill="#1e293b" />
          <rect x="332" y="22" width="38" height="12" rx="4" fill="#1e293b" />
          <rect x="332" y="186" width="38" height="12" rx="4" fill="#1e293b" />
        </>
      ) : isRescue ? (
        <>
          {/* Heavy Walk-Around Rescue Box Chassis */}
          <rect x="16" y="34" width="428" height="152" rx="12" fill="#121d27" stroke="#dc2626" strokeWidth="2.5" />
          {/* Front Bumper Tool Tray */}
          <rect x="8" y="64" width="10" height="92" rx="3" fill="#334e61" />
          {/* Heavy Duty Tires */}
          <rect x="74" y="22" width="44" height="12" rx="4" fill="#1e293b" />
          <rect x="74" y="186" width="44" height="12" rx="4" fill="#1e293b" />
          <rect x="306" y="22" width="56" height="12" rx="4" fill="#1e293b" />
          <rect x="306" y="186" width="56" height="12" rx="4" fill="#1e293b" />
        </>
      ) : (
        <>
          {/* Standard Engine / Pumper Chassis */}
          <rect x="16" y="34" width="428" height="152" rx="18" fill="#121d27" stroke="#64748b" strokeWidth="2.5" />
          <rect x="78" y="22" width="44" height="12" rx="4" fill="#1e293b" />
          <rect x="78" y="186" width="44" height="12" rx="4" fill="#1e293b" />
          <rect x="310" y="22" width="54" height="12" rx="4" fill="#1e293b" />
          <rect x="310" y="186" width="54" height="12" rx="4" fill="#1e293b" />
        </>
      )}

      {/* Interactive Compartment Zones */}
      {zones.map((z) => {
        const isSelected = z.id === selectedZoneId;
        const verticalText = z.height > z.width * 1.4;
        const cx = z.x + z.width / 2;
        const cy = z.y + z.height / 2;
        return (
          <g
            key={z.id}
            onClick={() => onSelectZone(z.id)}
            className="cursor-pointer"
          >
            <rect
              x={z.x}
              y={z.y}
              width={z.width}
              height={z.height}
              rx="7"
              fill={getFill(z.id, isSelected)}
              stroke={isSelected ? '#FEF08A' : '#cbd5e1'}
              strokeWidth={isSelected ? 2.5 : 1}
              opacity="0.93"
            />
            <text
              x={cx}
              y={cy + 3}
              textAnchor="middle"
              fill="#ffffff"
              fontSize={z.width < 70 && !verticalText ? '8.5' : '10.5'}
              fontWeight="800"
              transform={verticalText ? `rotate(-90 ${cx} ${cy})` : undefined}
            >
              {z.short}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
