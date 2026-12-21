import { LinkButton } from "@/components/ui/link-button";

import { Reveal } from "./motion";
import { AvatarStack } from "./people";
import { CONTAINER } from "./site-header";

/** The closing call to action, shown above the footer on every public page. */
export function CtaBand({
  title = "See what a connected hospital feels like.",
  body = "Open an account for your hospital or clinic, invite your staff and register your first patient today.",
}: {
  title?: string;
  body?: string;
}) {
  return (
    <section className={`${CONTAINER} py-16 lg:py-24`}>
      <Reveal>
        <div className="rounded-modal flex flex-col items-start gap-6 bg-linear-to-br from-blue-600 to-blue-700 px-8 py-14 md:flex-row md:items-center md:justify-between md:px-14">
          <div className="flex max-w-[560px] flex-col items-start gap-5">
            <AvatarStack
              names={["doctor", "nurse", "pharmacist", "frontDesk", "elder"]}
              size={48}
            />
            <h2 className="text-display text-surface md:text-[36px] md:leading-[44px]">{title}</h2>
            <p className="text-body-regular text-surface">{body}</p>
          </div>
          <LinkButton href="/signup" variant="neutral">
            Get started
          </LinkButton>
        </div>
      </Reveal>
    </section>
  );
}
