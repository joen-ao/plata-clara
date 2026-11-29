/**
 * 512 palabras cortas (3–8 letras), sin tildes ni ñ y sin dobles sentidos regionales ni términos
 * de plata o cuentas. Pendiente: revisión de Adriana (F4 §12). El ORDEN es parte de la derivación:
 * cambiarlo no altera avisos ya guardados (el código se guarda), solo los futuros.
 */
export const WORDLIST_ES: readonly string[] = `
  mango limon uva fresa pera manzana naranja cereza ciruela durazno coco guayaba lulo kiwi toronja granada
  higo tomate papa trigo avena arroz cebada quinua frijol lenteja garbanzo arveja cebolla perejil cilantro
  albahaca tomillo romero menta canela vainilla cacao jengibre laurel girasol lavanda rosa clavel lirio
  violeta dalia azucena camelia begonia gardenia amapola petunia iris nardo trebol helecho musgo palma pino
  roble cedro ceiba sauce olmo abeto nogal acacia caoba teca encina olivo almendro sol luna cielo nube lluvia
  viento brisa trueno nieve hielo niebla aurora eclipse cometa planeta estrella galaxia saturno marte venus
  neptuno urano mercurio cosmos mar lago laguna playa arena ola costa isla puerto faro barco velero ancla remo
  canoa balsa muelle marea coral perla caracol monte cerro valle selva bosque prado campo colina cumbre sierra
  sendero cascada arroyo fuente oasis duna cueva piedra roca cuarzo jade zafiro topacio amatista diamante
  cristal granito azul verde amarillo morado gris dorado plateado celeste turquesa marron beige crema lila
  fucsia ocre tortuga canario jilguero gaviota flamenco cisne garza koala panda jirafa cebra venado alce reno
  nutria castor ardilla liebre mapache lince puma tigre jaguar bisonte camello alpaca erizo mesa silla puerta
  ventana terraza patio cocina sala techo pared escalera cortina alfombra almohada manta espejo reloj florero
  canasta jarra taza plato cuchara vaso olla horno tetera botella bandeja libro cuaderno pluma papel mapa
  globo linterna mochila maleta paraguas sombrero bufanda guante zapato sandalia camisa vestido falda chaqueta
  hilo lana seda lino piano guitarra flauta trompeta tambor arpa maraca marimba tiple oboe banjo ukelele
  timbal platillo ritmo verso poema cuento novela teatro danza salsa cumbia joropo bolero vals tango merengue
  bachata samba polca pan queso miel leche yogur caldo flan galleta bizcocho helado jalea caramelo turron jugo
  limonada agua cafe nata tren bus taxi bici moto patineta cohete puente camino avenida plaza parque kiosco
  museo escuela taller oficina estadio torre castillo molino granja huerta establo enero febrero marzo abril
  mayo junio julio agosto otono verano invierno lunes martes jueves viernes domingo norte sur oeste centro
  cuadrado esfera cubo prisma cono linea punto curva espiral rombo mosaico pintura dibujo color pincel lienzo
  acuarela arcilla barro cera madera vidrio metal bronce cobre hierro acero tenis ajedrez ciclismo voleibol
  softbol surf yoga trompo yoyo bolos dardo raqueta pelota calma amistad abrazo sonrisa idea magia fiesta
  viaje aventura saludo hoja rama semilla flor fruto tallo polen corteza espiga cosecha surco abeja mariposa
  oruga hormiga grillo cigarra pez trucha sardina medusa pulpo cangrejo ostra pasto neiva tunja andes caribe
  orinoco guajira amazonas llanura sabana meseta cinta lazo campana cuerda polea rueda motor tuerca tornillo
  martillo pinza lupa cable puzle bloque ladrillo teja viga columna arco mural fachada gorra corbata pijama
  delantal pulsera collar anillo arete broche nido pecera corral sombra luz fogata panal sirope sal pimienta
  comino curry paprika vinagre aceite tapete hamaca cama estante cofre repisa tinta regla tijera borrador
  libreta agenda diario revista folleto gamuza encaje bordado tejido tela lona fieltro grava caliza tierra
  loma ladera vereda hacienda finca choza carpa escoba balde esponja toalla cepillo peine radio pantalla
  teclado antena disco video foto avellana zapallo cacerola trineo
`.trim().split(/\s+/);
