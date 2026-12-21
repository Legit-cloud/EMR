import { cx } from "@/lib/cx";

/*
 * Licensed photographs for the public site. The files live in frontend/public/images and their
 * sources and licence are recorded in docs/photo-credits.md. The people shown are models and
 * must never be presented as real staff, patients or customers.
 */

export const PHOTOS = {
  hero: {
    src: "/images/hero.jpg",
    width: 1400,
    height: 933,
    alt: "A doctor greeting a smiling patient in a bright consultation room",
  },
  frontDesk: {
    src: "/images/team-front-desk.jpg",
    width: 800,
    height: 600,
    alt: "A receptionist smiling at a visitor at a clinic front desk",
  },
  doctor: {
    src: "/images/team-doctor.jpg",
    width: 800,
    height: 600,
    alt: "A smiling doctor in a white coat with a stethoscope",
  },
  pharmacy: {
    src: "/images/team-pharmacy.jpg",
    width: 800,
    height: 600,
    alt: "A smiling woman in a white coat holding boxes of medicine",
  },
  finance: {
    src: "/images/team-finance.jpg",
    width: 800,
    height: 600,
    alt: "A smiling woman working with a calculator at her desk",
  },
  leader: {
    src: "/images/team-leader.jpg",
    width: 800,
    height: 600,
    alt: "A smiling senior clinician in a white coat with her arms folded",
  },
} as const;

export const AVATARS = {
  nurse: "/images/av-nurse.jpg",
  doctor: "/images/av-doctor.jpg",
  pharmacist: "/images/av-pharmacist.jpg",
  leader: "/images/av-leader.jpg",
  finance: "/images/av-finance.jpg",
  desk: "/images/av-desk.jpg",
} as const;

export type AvatarName = keyof typeof AVATARS;

/** A photo with its real size, so the page does not jump while it loads. */
export function Photo({
  photo,
  className,
  eager = false,
}: {
  photo: (typeof PHOTOS)[keyof typeof PHOTOS];
  className?: string;
  eager?: boolean;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={photo.src}
      width={photo.width}
      height={photo.height}
      alt={photo.alt}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      className={className}
    />
  );
}

/** Overlapping round faces, as on a "meet the team" strip. Decorative. */
export function AvatarStack({ names, size = 44 }: { names: AvatarName[]; size?: number }) {
  return (
    <span aria-hidden className="flex">
      {names.map((n, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={n}
          src={AVATARS[n]}
          alt=""
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          style={{ width: size, height: size }}
          className={cx("ring-surface rounded-full object-cover ring-2", i > 0 && "-ml-3")}
        />
      ))}
    </span>
  );
}
