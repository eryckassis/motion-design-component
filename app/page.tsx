import { GridFlare } from "@/components/grid-flare/GridFlare";
import { gridImages } from "@/content/grid-images";

export default function Home() {
  return (
    <main>
      <GridFlare images={gridImages} />
    </main>
  );
}
