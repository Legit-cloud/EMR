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
  GlobeHemisphereWest,
} from "@phosphor-icons/react";

export type NavItem = { label: string; href: string; icon: Icon };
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
      { label: "Announcements", href: "/platform/announcements", icon: Broadcast },
      { label: "System health", href: "/platform/health", icon: Pulse },
    ],
  },
  {
    title: "Admin",
    items: [
      { label: "Team", href: "/platform/team", icon: UsersThree },
      { label: "Activity", href: "/platform/activity", icon: ClockCounterClockwise },
      { label: "Settings", href: "/platform/settings", icon: GearSix },
    ],
  },
];
