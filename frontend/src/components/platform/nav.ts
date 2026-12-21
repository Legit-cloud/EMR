import {
  Broadcast,
  Buildings,
  ChartBar,
  ClockCounterClockwise,
  type Icon,
  Pulse,
  Receipt,
  UsersThree,
  GearSix,
  Flag,
  Lifebuoy,
  GlobeHemisphereWest,
} from "@phosphor-icons/react";

export type NavItem = {
  label: string;
  href: string;
  icon: Icon;
  /** Roles that see it in the menu. Left out means everyone on the team. */
  roles?: string[];
};
export type NavGroup = { title: string; items: NavItem[] };

export const NAV: NavGroup[] = [
  { title: "", items: [{ label: "Overview", href: "/platform", icon: ChartBar }] },
  {
    title: "Customers",
    items: [
      { label: "Hospitals", href: "/platform/hospitals", icon: Buildings },
      { label: "Regions", href: "/platform/regions", icon: GlobeHemisphereWest },
    ],
  },
  {
    title: "Revenue",
    items: [{ label: "Plans and revenue", href: "/platform/plans", icon: Receipt }],
  },
  {
    title: "Operations",
    items: [
      {
        label: "Announcements",
        href: "/platform/announcements",
        icon: Broadcast,
        roles: ["owner"],
      },
      { label: "Support tickets", href: "/platform/tickets", icon: Lifebuoy },
      { label: "Feature flags", href: "/platform/flags", icon: Flag, roles: ["owner"] },
      { label: "System health", href: "/platform/health", icon: Pulse },
    ],
  },
  {
    title: "Admin",
    items: [
      { label: "Team", href: "/platform/team", icon: UsersThree, roles: ["owner"] },
      { label: "Activity", href: "/platform/activity", icon: ClockCounterClockwise },
      { label: "Settings", href: "/platform/settings", icon: GearSix, roles: ["owner"] },
    ],
  },
];

/** The menu a role sees. Hiding an item is a courtesy; the API refuses what the role cannot do. */
export function navFor(role: string): NavGroup[] {
  return NAV.map((g) => ({
    ...g,
    items: g.items.filter((i) => !i.roles || i.roles.includes(role)),
  })).filter((g) => g.items.length > 0);
}
