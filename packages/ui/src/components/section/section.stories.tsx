import { defineStories } from "../../stories/define";
import { Link } from "../link";
import { ListItem } from "../list-item";
import { Section } from "./section";

export const stories = defineStories({
  title: "Section",
  stories: [
    {
      name: "A part of a page",
      render: () => (
        <Section
          title="Your enquiries"
          lead="We speak to the hotels for you."
          trailing={
            <Link href="/portal/requests" variant="standalone">
              See all
            </Link>
          }
        >
          <ListItem tone="plain" title="Raj Niwas Palace" subtitle="Your proposal is ready" />
        </Section>
      ),
    },
  ],
});
