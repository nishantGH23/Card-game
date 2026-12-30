import { getLocalCharacters } from "@/lib/localDb";
import Arena from "./Arena";

export const metadata = { title: "Ember Pass | Anime Clash" };

export default function PrototypePage() {
  const roster = getLocalCharacters().filter(c => [1, 2, 6, 7].includes(Number(c.id)));
  return <Arena roster={roster} />;
}
