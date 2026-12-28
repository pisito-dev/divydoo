# Divydoo

Gastos compartidos entre amigos, en casa o donde sea. PWA con SvelteKit, Dexie y Dexie Cloud.

## Arrancar

Necesita Node 22 o superior.

```sh
npm install
npm run dev
```

Sin configurar nada funciona en **modo local**, sin login ni sincronización. Es solo para desarrollar y probar: los datos se quedan en ese navegador y `npm run backup` no los copia.

## Activar la sincronización

```sh
npx dexie-cloud create          # o: npx dexie-cloud connect <url> si ya tienes base de datos
npx dexie-cloud whitelist http://localhost:5173
cp .env.example .env            # y pega la URL que hay en dexie-cloud.json
```

`dexie-cloud.key` es secreta y está en `.gitignore`. No la subas.

## Publicar en Vercel

- El comando, la carpeta y las rutas están en `vercel.json`. Solo falta la variable `VITE_DEXIE_CLOUD_URL`: sin ella, la compilación en Vercel falla.
- Autoriza el dominio: `npx dexie-cloud whitelist https://tu-dominio`.

El modo offline solo funciona con la versión compilada y con HTTPS (o en localhost).

## Comandos

- `npm test`: reparto, saldos, importes y datos.
- `npm run check`: tipos.
- `npm run backup`: exporta la base de datos a `backups/`. Guarda la copia en otro sitio.

## Decisiones

- **Dinero en enteros** (céntimos). El total de un gasto es la suma de sus partes, así que dos ediciones simultáneas no pueden descuadrarlo.
- **Saldos calculados**, nunca guardados.
- **Borrar es definitivo**, así que todo lo destructivo pide confirmación con `confirmAction`. Para recuperar algo, hay que ir a la copia de `npm run backup`.
- **Compartir**: la primera invitación mueve el grupo a un realm propio. Solo quien creó el grupo añade personas, invita, archiva y elimina. Un grupo archivado es de solo lectura. El resto solo puede apuntar gastos y marcar pagos.
- **Categorías**: se deducen del concepto y de lo elegido antes en el grupo (`src/lib/category.ts`). Cada grupo puede crear las suyas.
- **Icono y color del grupo**: se deducen de su nombre (`src/lib/look.ts`) hasta que el admin elige otros.
- **Personas y usuarios son cosas distintas**: puedes apuntar a alguien que no use la app. Al invitarla se liga su nombre a su email: cuando entra, la app ya sabe quién es y conserva sus gastos y su saldo.
- `src/lib/data.ts` es el único sitio que habla con la base de datos.

## Prueba antes de usarla en serio

Con dos móviles, uno de ellos iPhone, y la app instalada en ambos:

1. Entrad en el mismo grupo.
2. Modo avión, y un gasto en cada uno.
3. Cerrad la app, abridla sin conexión y comprobad que siguen ahí.
4. Recuperad la conexión: los dos gastos deben aparecer en ambos.
