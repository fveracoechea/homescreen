import { Text } from "../../../components/typography/typography";

const profile = { name: "Alex", recommendations: ["Arrival", "Dune: Part Two", "The Matrix"] };

export function Details() {
  return (
    <section aria-label="Preview profile">
      <Text as="h2" size="heading">
        {profile.name}'s profile
      </Text>
      <p>Hardcoded local preview. No account connection.</p>
      <h3>Recommended for you</h3>
      <ul>
        {profile.recommendations.map((title) => (
          <li key={title}>{title}</li>
        ))}
      </ul>
    </section>
  );
}
