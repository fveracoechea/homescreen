import { UsersIcon } from "lucide-preact";
import { Carousel, CarouselItem } from "../../../components/carousel/carousel";
import { PortraitCard } from "../../../components/portrait-card/portrait-card";
import { Section } from "../../../components/section/section";
import { EmptyState } from "../../../components/empty-state/empty-state";

interface CastMember {
  id: number;
  name: string;
  character: string;
  portrait: string | null;
}

interface RailProps {
  members: readonly CastMember[];
  title?: string;
}

export function Rail(props: RailProps) {
  const { members, title = "Cast" } = props;
  return (
    <Section title={title} headingId="cast-heading">
      {members.length === 0 ? (
        <EmptyState
          icon={<UsersIcon strokeWidth={1.5} />}
          title="No cast listed"
          description="Cast and character details aren't available for this title."
        />
      ) : (
        <Carousel size="compact" aria-labelledby="cast-heading" navigationRow="cast">
          {members.map((member) => (
            <CarouselItem key={member.id}>
              <PortraitCard
                name={member.name}
                description={member.character || "Role not listed"}
                image={member.portrait}
                data-nav-id={`cast-${member.id}`}
                data-nav-row="cast"
              />
            </CarouselItem>
          ))}
        </Carousel>
      )}
    </Section>
  );
}
