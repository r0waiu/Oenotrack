/* =================================================================================================
   16jq-lots-tires.js — 0.141.0-alpha.1 : à partir du tirage, un lot quitte la Vinification (demande de l'exploitation : « les vins à
   partir du tirage ne doivent plus apparaître dans Vinification et Tirage ») — il se suit en Cave, au Dégorgement, à la Mise en
   bouteille et en Traçabilité. Rien n'est changé dans la base : simple lecture de l'état rejoué.
   ================================================================================================= */

const LOTS_TIRES_TYPES = ['cuvee_tirage', 'mise_bouteille'];
// lot en flacons : tiré (sur lattes, sur pointes, dégorgé), mis en flacons, ou né d'un tirage ou d'une mise
const lotEstTire = (R, l) => !!l && !!((R && R.tir && R.tir[l.id]) || (R && R.mises && R.mises[l.id]) || LOTS_TIRES_TYPES.includes(l.type));
// lot hors de la Vinification : en flacons et sans plus aucun vin en cuve
const lotHorsVinif = (R, l) => lotEstTire(R, l) && !(((R && R.lotVol && R.lotVol[l.id]) || 0) > 0.5);
// lots de la Vinification (état rejoué)
const lotsVinif = (R) => Object.values((R && R.lots) || {}).filter((l) => l && !lotHorsVinif(R, l));
