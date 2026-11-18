import { tv } from "tailwind-variants";
import { Carousel, CarouselItem } from "../../../components/carousel";
import { PortraitCard } from "../../../components/portrait-card";
import { Section } from "../../../components/section";
import { Text } from "../../../components/typography";

const person = tv({ base: "w-[clamp(150px,12vw,220px)]" });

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
        <Text as="p">No cast in this snapshot.</Text>
      ) : (
        <Carousel aria-labelledby="cast-heading">
          {members.map((member) => (
            <CarouselItem key={member.id} class={person()}>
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
