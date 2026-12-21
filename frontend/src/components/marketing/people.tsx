import type { CSSProperties } from "react";

import { cx } from "@/lib/cx";

/*
 * Flat portraits for the public site. Each is drawn in a 200 x 220 box (head and shoulders),
 * from the brand and accent colours and the skin and hair tokens in tokens.css, so the page feels
 * human without stock photography. They are illustrations, never real patients or customers.
 */

type Skin = "light" | "tan" | "brown" | "deep";
type HairColour = "black" | "brown" | "gray";
type HairStyle = "short" | "bun" | "long" | "afro" | "bald";
type Garment = "coat" | "scrubs" | "blouse" | "jumper" | "shirt" | "suit";

export type Portrait = {
  skin: Skin;
  hair: HairStyle;
  hairColour?: HairColour;
  garment: Garment;
  beard?: boolean;
  glasses?: boolean;
  stethoscope?: boolean;
  /** Tint behind the head when the portrait is shown as an avatar. */
  tint?: string;
};

export const PORTRAITS = {
  doctor: {
    skin: "tan",
    hair: "short",
    hairColour: "black",
    garment: "coat",
    stethoscope: true,
    tint: "var(--sky-tint)",
  },
  nurse: {
    skin: "light",
    hair: "bun",
    hairColour: "brown",
    garment: "scrubs",
    tint: "var(--teal-tint)",
  },
  elder: {
    skin: "light",
    hair: "short",
    hairColour: "gray",
    garment: "jumper",
    beard: true,
    tint: "var(--amber-tint)",
  },
  frontDesk: {
    skin: "deep",
    hair: "afro",
    hairColour: "black",
    garment: "blouse",
    tint: "var(--pink-tint)",
  },
  pharmacist: {
    skin: "brown",
    hair: "long",
    hairColour: "black",
    garment: "coat",
    tint: "var(--green-tint)",
  },
  finance: {
    skin: "tan",
    hair: "short",
    hairColour: "brown",
    garment: "shirt",
    glasses: true,
    tint: "var(--purple-tint)",
  },
  director: {
    skin: "deep",
    hair: "short",
    hairColour: "gray",
    garment: "suit",
    tint: "var(--blue-100)",
  },
  youngMan: {
    skin: "brown",
    hair: "short",
    hairColour: "black",
    garment: "jumper",
    tint: "var(--sky-tint)",
  },
} satisfies Record<string, Portrait>;

export type PortraitName = keyof typeof PORTRAITS;

const SKIN: Record<Skin, string> = {
  light: "var(--skin-light)",
  tan: "var(--skin-tan)",
  brown: "var(--skin-brown)",
  deep: "var(--skin-deep)",
};
const HAIR: Record<HairColour, string> = {
  black: "var(--hair-black)",
  brown: "var(--hair-brown)",
  gray: "var(--hair-gray)",
};

const INK = "var(--ink-900)";
const FRONT_HAIR =
  "M61 98 C58 58 78 46 100 46 C124 46 142 58 139 98 C132 78 120 68 100 68 C80 68 68 78 61 98 Z";

function Garments({
  garment,
  skin,
  stethoscope,
}: {
  garment: Garment;
  skin: string;
  stethoscope?: boolean;
}) {
  const body = "M16 220 C16 172 56 152 100 152 C144 152 184 172 184 220 Z";
  switch (garment) {
    case "coat":
      return (
        <g>
          <path d={body} fill="var(--surface)" stroke="var(--line)" strokeWidth="1.5" />
          <path d="M82 152 L100 192 L118 152 Z" fill="var(--blue-100)" />
          <path
            d="M82 152 L100 194 L70 182 Z"
            fill="var(--surface-muted)"
            stroke="var(--line)"
            strokeWidth="1.5"
          />
          <path
            d="M118 152 L100 194 L130 182 Z"
            fill="var(--surface-muted)"
            stroke="var(--line)"
            strokeWidth="1.5"
          />
          <path d="M86 152 L100 172 L114 152 Z" fill={skin} />
          {stethoscope && (
            <g fill="none" stroke="var(--ink-600)" strokeWidth="3.5" strokeLinecap="round">
              <path d="M76 156 C70 198 130 198 124 156" />
              <circle cx="100" cy="190" r="6" fill="var(--ink-600)" />
            </g>
          )}
        </g>
      );
    case "scrubs":
      return (
        <g>
          <path d={body} fill="var(--teal)" />
          <path d="M80 152 L100 186 L120 152 Z" fill={skin} />
          <path
            d="M80 152 L100 186 L120 152"
            fill="none"
            stroke="var(--teal-text)"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <rect
            x="130"
            y="192"
            width="24"
            height="18"
            rx="4"
            fill="none"
            stroke="var(--surface)"
            strokeOpacity=".6"
            strokeWidth="2"
          />
        </g>
      );
    case "blouse":
      return (
        <g>
          <path d={body} fill="var(--blue-600)" />
          <path d="M84 152 L100 180 L116 152 Z" fill={skin} />
          <path
            d="M84 152 L100 180 L116 152"
            fill="none"
            stroke="var(--blue-700)"
            strokeWidth="3"
            strokeLinejoin="round"
          />
        </g>
      );
    case "jumper":
      return (
        <g>
          <path d={body} fill="var(--sky)" />
          <path d="M80 152 Q100 178 120 152 Z" fill={skin} />
          <path
            d="M80 152 Q100 178 120 152"
            fill="none"
            stroke="var(--sky-text)"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>
      );
    case "shirt":
      return (
        <g>
          <path d={body} fill="var(--surface)" stroke="var(--line)" strokeWidth="1.5" />
          <path d="M84 152 L100 176 L116 152 Z" fill={skin} />
          <path
            d="M80 152 L100 182 L88 152 Z M120 152 L100 182 L112 152 Z"
            fill="var(--blue-100)"
            stroke="var(--line)"
            strokeWidth="1.5"
          />
          <path d="M96 176 L104 176 L107 206 L100 214 L93 206 Z" fill="var(--blue-600)" />
        </g>
      );
    case "suit":
      return (
        <g>
          <path d={body} fill="var(--ink-900)" />
          <path d="M82 152 L100 194 L118 152 Z" fill="var(--surface)" />
          <path d="M86 152 L100 172 L114 152 Z" fill={skin} />
          <path d="M96 172 L104 172 L107 204 L100 212 L93 204 Z" fill="var(--blue-600)" />
        </g>
      );
  }
}

/** The portrait itself, in a 200 x 220 coordinate system, for placing inside any SVG. */
export function PortraitShape({ p }: { p: Portrait }) {
  const skin = SKIN[p.skin];
  const hair = HAIR[p.hairColour ?? "black"];
  return (
    <g>
      {p.hair === "long" && (
        <path
          d="M56 104 C46 56 76 36 100 36 C124 36 154 56 144 104 L150 172 C130 178 70 178 50 172 Z"
          fill={hair}
        />
      )}
      {p.hair === "afro" && <circle cx="100" cy="76" r="56" fill={hair} />}
      {p.hair === "bun" && <circle cx="100" cy="38" r="17" fill={hair} />}
      <Garments garment={p.garment} skin={skin} stethoscope={p.stethoscope} />
      <rect x="86" y="124" width="28" height="36" rx="10" fill={skin} />
      <rect x="86" y="124" width="28" height="36" rx="10" fill={INK} opacity=".1" />
      <circle cx="62" cy="100" r="7" fill={skin} />
      <circle cx="138" cy="100" r="7" fill={skin} />
      <ellipse cx="100" cy="96" rx="38" ry="44" fill={skin} />
      {p.beard && (
        <path
          d="M63 108 C64 142 82 154 100 154 C118 154 136 142 137 108 C128 128 116 130 100 130 C84 130 72 128 63 108 Z"
          fill={hair}
        />
      )}
      {p.hair !== "bald" && <path d={FRONT_HAIR} fill={hair} />}
      <circle cx="86" cy="98" r="3.4" fill={INK} />
      <circle cx="114" cy="98" r="3.4" fill={INK} />
      <circle cx="79" cy="110" r="6" fill="var(--pink)" opacity=".3" />
      <circle cx="121" cy="110" r="6" fill="var(--pink)" opacity=".3" />
      <path
        d="M88 112 Q100 124 112 112"
        fill="none"
        stroke={INK}
        strokeWidth="3"
        strokeLinecap="round"
      />
      {p.glasses && (
        <g fill="none" stroke={INK} strokeWidth="2.4">
          <circle cx="86" cy="98" r="11" />
          <circle cx="114" cy="98" r="11" />
          <path d="M97 98 H103" />
        </g>
      )}
    </g>
  );
}

/** A round avatar: the portrait on a soft tint, cropped to head and shoulders. */
export function PortraitAvatar({
  name,
  size = 56,
  className,
}: {
  name: PortraitName;
  size?: number;
  className?: string;
}) {
  const p: Portrait = PORTRAITS[name];
  const style: CSSProperties = { width: size, height: size, background: p.tint };
  return (
    <span
      aria-hidden
      className={cx("inline-block shrink-0 overflow-hidden rounded-full", className)}
      style={style}
    >
      <svg viewBox="22 34 156 156" width="100%" height="100%" focusable="false">
        <PortraitShape p={p} />
      </svg>
    </span>
  );
}

/** Overlapping avatars, as on a "meet the team" strip. */
export function AvatarStack({ names, size = 44 }: { names: PortraitName[]; size?: number }) {
  return (
    <span aria-hidden className="flex">
      {names.map((n, i) => (
        <PortraitAvatar
          key={n}
          name={n}
          size={size}
          className={cx("ring-surface ring-2", i > 0 && "-ml-3")}
        />
      ))}
    </span>
  );
}

/** A doctor greeting a patient, with a nurse behind: the hero picture. Clipped flat at the bottom. */
export function CareScene({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 460 270"
      role="img"
      aria-label="Illustration of a doctor, a nurse and a patient smiling together"
      className={className}
    >
      <g opacity=".95">
        <g transform="translate(8 72) scale(.9)">
          <PortraitShape p={PORTRAITS.nurse} />
        </g>
        <g transform="translate(272 72) scale(.9)">
          <PortraitShape p={PORTRAITS.elder} />
        </g>
      </g>
      <g transform="translate(125 28) scale(1.1)">
        <PortraitShape p={PORTRAITS.doctor} />
      </g>
    </svg>
  );
}
