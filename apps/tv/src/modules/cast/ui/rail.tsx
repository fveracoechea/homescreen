import { Carousel, CarouselItem } from "../../../components/carousel/carousel";
import { PortraitCard } from "../../../components/portrait-card/portrait-card";
import { Section } from "../../../components/section/section";
import { Text } from "../../../components/typography/typography";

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
        <Text as="p">No cast available.</Text>
      ) : (
        <Carousel size="compact" aria-labelledby="cast-heading">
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
