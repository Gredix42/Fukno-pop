// Fukno POP · categorías de la biblioteca de piezas
//
// Funko no guarda la sección («Pelo largo», «Sombreros»…) dentro de la pieza, así que se deduce del
// nombre y del código. Las reglas se prueban en orden y gana la primera que encaje; lo que no encaja
// en ninguna va a «Otros». Se comparan en minúsculas, con _ - . / ( ) cambiados por espacios.
//
// Este archivo no depende de nada: lo usa la web (app.js) y también se puede probar con Node.

const norm = (s) => ` ${(s || '').toLowerCase().replace(/[_\-./()&+#,]+/g, ' ').replace(/\s+/g, ' ')} `;

// ---------------------------------------------------------------- tipo de cuerpo
// Los códigos de Funko llevan el tipo de cuerpo: FM (femenino), ML (masculino), GN o Unisex (los dos)
// y BABY (bebé). F y M solo importan en la ropa, que tiene la forma del cuerpo; pelos, gafas,
// accesorios… valen para los dos. Lo de bebé (cabezas y bodis) es exclusivo del cuerpo de bebé.
export const BODY_SLOTS = new Set(['POPTorso', 'POPLegs']);
export const BODIES = { F: 'Femenino', M: 'Masculino', B: 'Bebé', '': 'Cualquiera' };
export const isBaby = (p) => /baby|bebe|infant|toddler/.test(norm(`${p.codigo} ${p.nombre} ${p.hueco || ''}`));

export function genderOf(p) {
  if (isBaby(p)) return 'B';
  const t = norm(`${p.codigo} ${p.nombre}`);
  if (/ (gn|unisex|neutral) /.test(t)) return '';
  if (/ (fm|fl|female|women|womens) |fm sk|fm nsk/.test(t) || / f1? $| f1? (?=[a-z]+ ?$)/.test(norm(p.nombre))) return 'F';
  if (/ (ml|male|men|mens) /.test(t)) return 'M';
  return p.cuerpo || ''; // sin pista en el nombre: el cuerpo que tenía la figura al grabarla
}

// ---------------------------------------------------------------- categorías por paso
// [nombre de la categoría, expresión regular]. Orden = prioridad.
const w = (words) => new RegExp(` (${words}) `);
const p = (parts) => new RegExp(`(${parts})`); // trozos sueltos, también dentro de palabras («tshirt», «sundress»)

export const CATS = {
  hair: [
    ['Sombreros y gorras', p('hat|cap |beanie|hood|helmet|crown|bandana|snapback')],
    ['Recogidos y trenzas', p('bun|ponytail|pigtail|braid|twist|updo|knot')],
    ['Rizado y rastas', p('curly|curls|fro |afro|dread|locs')],
    ['Corto', p('short|buzz|fauxhawk|mohawk|razor|line up|lineup|crew|pixie|bob |bob$|fade|spiky')],
    ['Media melena y largo', p('long|medium|flowy|straight|wavy|bangs|emo|anime|flow|peak|shoulder')],
  ],
  glasses: [
    ['Gafas de sol', p('sun|aviator|shades')],
    ['Gafas graduadas', p('glasses|square|round|circle|frame')],
  ],
  beard: [
    ['Bigote', p('mustache|moustache')],
    ['Perilla', p('goatee')],
    ['Barba', p('beard|stubble|facial')],
  ],
  outfit: [
    ['Base', p('blank')],
    ['Bodas', p('wedding|bridal')],
    ['Pijamas', p('pjs|pajama|pyjama')],
    ['Bodis', p('onesie|romper')],
    ['Túnicas y disfraces', p('robe|costume|trainer|suit|event|cape')],
    ['Uniformes y profesiones', p('scrubs|fire ?fighter|chef|apron|grad|overalls|police|nurse|doctor|work outfit')],
    ['Deporte', p('active|yoga|sweats|sport|gym|track')],
    ['Vestidos', p('dress|gown|dirndl|drindl|feria')],
    ['Conjuntos', p('jeans|skirt|trench|outfit|tee|sweater|scarf|jacket|vest')],
  ],
  torso: [
    ['Boda', p('wedding')],
    ['Chaquetas y abrigos', p('jacket|coat|letterman|blazer|parka|vest')],
    ['Sudaderas y jerséis', p('hoodie|sweater|sweatshirt|crewneck|cardigan|jumper')],
    ['Equipaciones deportivas', p('jersey|soccer|baseball|softball|golf|polo')],
    ['Camisetas y tops', p('tee|shirt|tank|crop|top|v ?neck|button|blouse|smocked')],
    ['Base', p('blank')],
  ],
  legs: [
    ['Boda', p('wedding')],
    ['Faldas', p('skirt')],
    ['Pantalón corto', p('shorts')],
    ['Mallas y chándal', p('legging|sweatpant|jogger|yoga')],
    ['Movilidad', p('wheelchair|crutch')],
    ['Vaqueros y pantalones', p('jeans|pants|trousers|chinos')],
    ['Base', p('blank')],
  ],
  acc: [
    ['Magia y fantasía', p('wand|cauldron|hogwarts|monster ?book|spell|potion|broom')],
    ['Comida y bebida', p('croissant|baguette|bread|curry|gyro|hot ?dog|milk|pretzel|tamale|cake|cupcake|coffee|beer|mug|tumbler|cocktail|boba|donut|champagne|pizza|water ?bottle|popcorn|burger|ice ?cream|lollipop|popsicle|wine|drink|frying|ramen|sushi|cookie|candy|cndy|pinata|bowl|plate')],
    ['Música', p(' mic |microphone|headphones|drum|vinyl|record|instrument|bagpipe|guitar|ukulele|violin')],
    ['Juegos y ocio', p('controller|console|cards|chess|comic|book|camera|laptop|phone|remote|dart|teddy|freddy|horse ?stick|yarn|pop box')],
    ['Joyas, ropa y belleza', p('necklace|cape|mask|lipstick|bracelet')],
    ['Deporte', p('ball|bat |racket|racquet|helmet|stick|club|mitt|skate|skis|snowboard|surf|weight|whistle|birdie|yoga|fishing|lacrosse|foam finger')],
    ['Sombreros y gorros', p('hat|beret|cap ')],
    ['Celebraciones', p('nutcracker|santa|kinara|menorah|stocking|wreath|dreidel|gift|present|birthday|candle|marigold|muertos|sugar skull|trophy|diploma|flag| card | ring |bouquet|roses')],
    ['Bolsos y viaje', p('bag|purse|backpack|suitcase|passport|tote|umbrella| key |binoculars')],
    ['Herramientas y trabajo', p('tool|hammer|paint|brush|palette|tongs|spoon|wisk|whisk|rolling ?pin|cleaver| pot |trowel|watering|lantern|scissors|stethoscope|med ?kit|chalkboard|cane|money')],
    ['Plantas y flores', p('flower|plant')],
  ],
  pets: [
    ['Mágicas y fantásticas', p('mascot|owl|pygmy|mandrake|thestral|unicorn|dragon')],
    ['Perros', p('dog|retriever|shepard|shepherd|pug|bulldog|husky|corgi|terrier|maltese|pitbull|rottweiler|shiba')],
    ['Gatos', p('cat')],
    ['Granja y otros animales', p('horse|goat|chicken|snake|rabbit|lizard|fish|goldie|bird|hamster|turtle')],
    ['Plantas y objetos', p('monstera|plant|cake')],
  ],
};

export const OTHER = 'Otros';

export function categoryOf(stepKey, piece) {
  const rules = CATS[stepKey];
  if (!rules) return '';
  const t = norm(`${piece.nombre} ${piece.codigo}`);
  for (const [name, re] of rules) if (re.test(t)) return name;
  return OTHER;
}
