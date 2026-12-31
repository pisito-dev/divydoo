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

Se entra sin contraseña, con un código que llega por correo.

## Publicar en Vercel

- El comando, la carpeta y las rutas están en `vercel.json`. Solo falta la variable `VITE_DEXIE_CLOUD_URL`: sin ella, la compilación en Vercel falla.
- Autoriza el dominio: `npx dexie-cloud whitelist https://tu-dominio`, sin barra al final.

Para **invitar con un enlace** y para que cada cual pueda **eliminar su cuenta** hacen falta dos variables más, `DEXIE_CLOUD_CLIENT_ID` y `DEXIE_CLOUD_CLIENT_SECRET`, que están en `dexie-cloud.key`. Dan acceso a toda la base de datos: solo las usan las funciones de `api/`, en el servidor. Sin ellas, la app funciona igual y solo se invita por email.

Para que los **gastos que se repiten** se apunten solos hace falta otra más, `CRON_SECRET`: un texto largo al azar (`openssl rand -hex 32`). Vercel llama con él a `api/repeat.js` cada hora, según `schedules` en `vercel.json`. Sin las tres, la opción no sale. Las variables se leen al publicar: después de añadirla, hay que volver a hacerlo.

Para los **gastos en otra moneda** hace falta `OPENEXCHANGERATES_APP_ID`, el App ID de una cuenta gratuita de [openexchangerates.org](https://openexchangerates.org/signup/free), además de las tres de arriba. `api/rates.js` pide los cambios una vez por hora y los guarda donde los leen todos los móviles. Su plan gratis da 1000 consultas al mes: a una por hora no pasan de 744. Sin ella, hay que escribir a mano cuánto es en la moneda del grupo.

Para los **avisos** en el móvil y el escritorio:

1. `npx web-push generate-vapid-keys` da dos claves: van en `VITE_VAPID_PUBLIC_KEY` y `VAPID_PRIVATE_KEY`. Si se cambian, cada cual tiene que volver a activarlos.
2. En el panel de Dexie Cloud, **Web Hooks**, uno a `https://tu-dominio/api/notify`, con las tablas `expenses`, `payments` y `members` y la operación `upsert`. Su clave va en `DEXIE_WEBHOOK_SECRET`.

Sin la clave pública, la opción no sale. En el iPhone solo funcionan con la app en la pantalla de inicio.

Para recibir un **correo si algo falla** en el servidor, o si una de las tareas de cada hora se para: `ALERT_EMAIL`, a quién; `SMTP_USER`, tu usuario de Fastmail, y `SMTP_PASSWORD`, una contraseña de aplicación con permiso para SMTP. También si en un día salen más de 30 invitaciones por email. Como mucho llega uno al día por cada cosa. Con las tres en `.env`, `npm run alert` manda uno de prueba.

Si al entrar sale "No se ha podido conectar" y la consola del navegador habla de CORS, casi siempre es que falta autorizar esa dirección. Cada una cuenta por separado: `localhost`, el dominio de producción y cada preview.

## Idiomas

Los textos están en `messages/`, un archivo por idioma, y en el código se usan como `m.clave()` ([Paraglide](https://paraglidejs.com)). Si falta una clave en un idioma, sale en inglés. Para añadir otro: su archivo, su código en `project.inlang/settings.json` y su nombre y formato en `src/lib/locale.svelte.ts`. Al arrancar o compilar se generan solos en `src/lib/paraglide`; también con `npm run messages`.

El idioma es el del sistema, o el elegido en «Tu cuenta». Las partes en `**negrita**` las pinta `Rich.svelte`.

## Emails

El de invitación y el del código para entrar están en `dexie-cloud/email-templates`. Publicarlos pide un plan de pago de Dexie Cloud y un servidor SMTP propio, que se configura en su panel. Van a la base de datos de `dexie-cloud.json`, así que hay que hacerlo en cada una:

```bash
npx dexie-cloud templates test-send invite --to tu@email   # o: otp
npx dexie-cloud templates push
```

El botón de la invitación abre `/invitation` en la dirección escrita en `invite-body-html` y `invite-body-txt`: si cambia el dominio, hay que cambiarla ahí y volver a publicarlos.

La invitación va en el idioma de quien invita. El código, en inglés: al pedirlo aún no se sabe cuál es.

A propósito, no llevan el nombre del grupo ni de quien invita: los escribe cualquiera, y servirían para mandar spam.

## Instalar en el móvil

Desde la versión publicada:

- **iPhone:** en Safari, Compartir → Añadir a pantalla de inicio. Inicia sesión dentro de la app instalada: no suele compartirla con Safari.
- **Android:** en Chrome, menú → Instalar aplicación.

La pantalla **Tu cuenta** la instala con un toque donde el navegador lo permite, y si no, enseña los pasos.

El modo sin conexión solo funciona con la versión compilada y con HTTPS (o en localhost).

Al publicar, las apps abiertas descargan la versión nueva y muestran **Actualizar**.

## Comandos

- `npm test`: reparto, saldos, importes y datos. Van sin servidor, aunque haya una URL en `.env`.
- `npm run check`: tipos.
- `npm run repeat`: apunta en la base de datos de `.env` los gastos que se repiten y ya tocan, como la tarea de cada hora. Con una fecha (`npm run repeat 2027-02-01`) hace como si fuera ese día.
- `npm run rates`: guarda en la base de datos de `.env` los cambios de moneda, como la tarea de cada hora. `npm run dev` ya lo hace al arrancar. Gasta de las mismas consultas que la app publicada, así que tiene un tope de 100 al mes, y nunca más de una por hora.
- `npm run backup`: copia la base de datos de `BACKUP_URL`, en `.env`, que es la publicada, en `backups/` y se queda con las últimas 8. Con `-- --install`, el Mac lo hace solo cada semana, y con `-- --uninstall` deja de hacerlo. Para recuperar una, `npx dexie-cloud import copia.zip` escribe en la base de datos de `dexie-cloud.json`: vuelve lo borrado y se deshace lo cambiado, sin tocar lo que sea más nuevo que la copia. Antes, desactiva el Web Hook en el panel de Dexie Cloud, o a la gente le llegará un aviso por cada gasto.

## Decisiones

- **Dinero en enteros** (céntimos). El total de un gasto es la suma de sus partes, así que dos ediciones simultáneas no pueden descuadrarlo.
- **Saldos calculados**, nunca guardados.
- **Borrar es definitivo**, así que todo lo destructivo pide confirmación con `confirmAction`. Para recuperar algo, hay que ir a la copia de `npm run backup`.
- **Compartir**: la primera invitación mueve el grupo a un realm propio. Quien creó el grupo puede nombrar admins. Los admins añaden y quitan gente, invitan y archivan; solo quien lo creó lo elimina. Un grupo archivado es de solo lectura. El resto solo puede apuntar gastos, marcar pagos y salir del grupo.
- **Categorías**: se deducen del concepto y de lo elegido antes en el grupo (`src/lib/category.ts`). Cada grupo puede crear las suyas, y se le ofrecen las de tus otros grupos: al usar una se copia, así que lo que se haga con ella en un grupo no afecta a los demás.
- **Gastos que se repiten**: la repetición la lleva el último de la serie. Una tarea que se lanza cada hora (`api/repeat.js`) apunta una copia y se la pasa. Al cambiar el importe, quién paga o el reparto del último, se pregunta si es para ese, para los siguientes o para los dos: lo que solo es de los siguientes va en `repeat.then`. Si ese cambio se hace sin conexión y llega cuando ya se ha apuntado alguno, la tarea se lo pasa a los que nadie haya tocado (`forNext`). Si entra alguien, se pregunta en cuáles incluirle a partir del siguiente. Si alguien deja el grupo, sigue entre los que quedan. Si era quien pagaba, espera a que se elija quién paga los siguientes, y si no queda nadie más con quien compartirlo, se queda parado. En los dos casos la app avisa en la lista. En un grupo archivado se salta las fechas. El día empieza en la zona horaria de quien puso la repetición (`repeat.zone`).
- **Monedas**: las de curso legal, con sus países para buscarlas (`src/lib/currencies.ts`). Los nombres los pone el navegador, pero los decimales van fijos en `src/lib/money.ts` porque no todos los navegadores usan los mismos.
- **Gastos en otra moneda**: las partes se guardan siempre en la del grupo, así que los saldos no cambian. Lo que se pagó va aparte, en `original`, con el cambio de ese día (`src/lib/rates.ts`): al editarlo no se vuelve a calcular. El cambio se puede corregir a mano. Los que se repiten solo van en la moneda del grupo.
- **Buscar**: la lupa sale en los grupos con 10 gastos o más. Busca al escribir en el concepto, la nota, la categoría y quién pagó (`src/lib/search.ts`). La pantalla se abre con `?search`.
- **Fotos**: si el email de alguien tiene Gravatar, se usa esa foto en vez de sus iniciales (`src/lib/gravatar.ts`). A Gravatar le llega la huella del email.
- **Enlace de invitación**: `/join#grupo.código`. Quien lo abre elige su nombre, entra con su email y `api/invite.js` le da acceso. También se puede enseñar como QR, que se dibuja en el móvil. Se anula desde la pantalla de añadir gente, y también al quitar el acceso a alguien.
- **Icono y color del grupo**: se deducen de su nombre (`src/lib/look.ts`) hasta que el admin elige otros.
- **Personas y usuarios son cosas distintas**: puedes apuntar a alguien que no use la app. Al invitarla se liga su nombre a su email: cuando entra, la app ya sabe quién es y conserva sus gastos y su saldo. Al admin se le recuerda en el grupo si falta gente por invitar.
- **Portada y login** (`Login.svelte`): el grupo de ejemplo usa los mismos componentes que uno de verdad, así que cambia con ellos. Los mensajes de Dexie Cloud llegan en inglés y se traducen ahí por su código.
- **Tu cuenta** (`/account`: tu nombre por defecto, notificaciones, tema, idioma, instalar y cerrar sesión): en el botón de arriba a la derecha de la pantalla de grupos. Eliminarla está en `/account/delete`, y hay que escribir su email. Con un grupo compartido pasa lo mismo en `/groups/[id]/delete`, con su nombre (`TypeToConfirm.svelte`).
- **Privacidad** (`/privacy`): qué se guarda, quién lo ve y con qué servicios. Enlazada desde «Tu cuenta» y al entrar. Si cambia en el código, hay que cambiarla.
- **Visitas**: se cuentan en un Umami propio, sin cookies (`src/lib/visits.ts`). Solo se manda el tipo de pantalla, nunca la dirección. Hacen falta `VITE_UMAMI_URL` y `VITE_UMAMI_WEBSITE_ID` en Vercel; sin ellas no cuenta nada. Con `VITE_UMAMI_SKIP` no cuentan las de algunas cuentas (`.env.example` dice cómo).
- **Eventos**: los pocos que ni Dexie ni las visitas pueden decir (`src/lib/events.ts`). El nombre y una opción, nada más.
- **Fallos**: van al mismo Umami (`src/lib/failures.ts`): el tipo, las líneas de nuestro código, el tipo de pantalla y el commit. El mensaje solo si es del navegador, y limpio. Un «no» que se le explica a la gente es un `Refusal` y no se avisa. Los del servidor los manda `api/_failures.js`, con el entorno `server`.
- `src/lib/data.ts`, con lo que hay en `src/lib/data/`, es el único sitio que habla con la base de datos; las pantallas solo usan `db.cloud` para la sesión y las invitaciones.

## Prueba antes de usarla en serio

Con dos móviles, uno de ellos iPhone, y la app instalada en ambos:

1. Invitad al otro y entrad en el mismo grupo.
2. Modo avión, y un gasto en cada uno.
3. Cerrad la app, abridla sin conexión y comprobad que siguen ahí.
4. Recuperad la conexión: los dos gastos deben aparecer en ambos.
