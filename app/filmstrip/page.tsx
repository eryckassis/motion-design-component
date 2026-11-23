import type { Metadata } from "next";
import { Filmstrip } from "@/components/filmstrip/Filmstrip";
import { gridImages } from "@/content/grid-images";

export const metadata: Metadata = {
  title: "Filmstrip — Motion Studies",
  description: "Galeria animada com seleção por miniaturas.",
};

export default function FilmstripPage() {
  return (
    <main>
      <Filmstrip images={gridImages} />
    </main>
  );
}
