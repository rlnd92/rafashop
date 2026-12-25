// outfits.js
// Outfits armados con productos del catálogo. Una pieza por parte del cuerpo:
//   torso, piernas y calzado son obligatorias; cabeza y medias son opcionales.
// Cada pieza es el "value" de un producto de catalogo.js. api.js comprueba que el
// producto exista, no esté agotado y sea de la sección correcta; si una pieza
// obligatoria falla, ese outfit no se muestra.

export const outfits = [
  {
    id: "domingo-de-estadio", name: "Domingo de estadio", gender: "unisex", description: "Para gritar jonrón desde la primera entrada.",
    pieces: { cabeza: "gorra-nueve-entradas", torso: "franela-aguila", piernas: "jean-recto-valencia", calzado: "gomas-vuelo-58", medias: "medias-pack-tricolor" }
  },
  {
    id: "seis-de-la-manana", name: "Seis de la mañana", gender: "damas", description: "Entrenar antes de que pegue el sol.",
    pieces: { torso: "top-deportivo-orquidea", piernas: "leggings-tiro-alto-canaima", calzado: "gomas-running-guaire", medias: "medias-pack-tricolor" }
  },
  {
    id: "hora-del-recreo", name: "Hora del recreo", gender: "ninos", description: "Cómodo para correr y fácil de lavar.",
    pieces: { torso: "franela-aguilita", piernas: "mono-recreo", calzado: "gomas-recreo" }
  }
]
