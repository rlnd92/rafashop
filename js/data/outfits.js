// outfits.js
// Outfits armados con productos del catálogo. Una pieza por parte del cuerpo:
//   torso, piernas y calzado son obligatorias; cabeza y medias son opcionales.
// Cada pieza es el "value" de un producto de catalogo.js. api.js comprueba que el
// producto exista, no esté agotado y sea de la sección correcta; si una pieza
// obligatoria falla, ese outfit no se muestra.

export const outfits = [
  {
    id: "outfit-1", name: "Outfit 1", gender: "unisex", description: "Combinación de ejemplo.",
    pieces: { cabeza: "gorra-ajustable", torso: "franela-basica", piernas: "jean-recto", calzado: "zapato-casual", medias: "medias-pack" }
  },
  {
    id: "outfit-2", name: "Outfit 2", gender: "damas", description: "Combinación de ejemplo.",
    pieces: { torso: "top-basico", piernas: "leggings-basicos", calzado: "zapato-alto" }
  },
  {
    id: "outfit-3", name: "Outfit 3", gender: "ninos", description: "Combinación de ejemplo.",
    pieces: { torso: "franela-ninos", piernas: "pantalon-ninos", calzado: "zapato-ninos" }
  }
]
