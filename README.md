# The Wine Hustle

La web de The Wine Hustle. Sin Shopify: páginas estáticas en Netlify y pago con Stripe.

## Publicar en Netlify

1. En Netlify: **Add new project**, **Import an existing project**, GitHub, `website`. Netlify lee la configuración de `netlify.toml`, así que no hay que rellenar nada.
2. En **Project configuration, Environment variables**, añade `STRIPE_SECRET_KEY` y márcala como secreta. Empieza con la clave de prueba de Stripe (`sk_test_…`). No la pongas nunca en un archivo ni en un chat.
3. Opcional: añade `CONTACT_EMAIL` para que la página de contacto muestre un botón de email.
4. Para la página de stock, añade `STOCK_PASSWORD` (secreta, 12 letras o más). Si la cambias, se cierran todas las sesiones abiertas.
5. Vuelve a publicar para que lea las variables.

En Stripe, activa iDEAL | Wero y tarjeta en los métodos de pago, y activa el aviso por email de cada pago.

## Cambiar vinos, precios y stock

Todo está en `data/products.json`. Los precios van en céntimos (`1350` son 13,50 €).

- `stock: 12` permite vender hasta 12 por pedido. `stock: 0` muestra "Sold out". `stock: null` no pone límite de stock.
- `price: 0` no se puede comprar: muestra "Coming soon", o "Sold out" sin precio si además `stock` es `0`.
- Estos números de `stock` solo cuentan mientras la tienda no esté conectada a la página de stock. `units: 3` indica que un formato lleva 3 unidades.

El envío y la oferta del Verdejo están en `lib/pricing.mjs`.  El sumiller recomienda según `data/sommelier.json`: para que conozca un vino nuevo, añádelo ahí. Las bodegas, el blog y los textos legales están en los demás archivos de `data/`. Las fotos van en `static/img/`.

## Página de stock

`/almacen/` es la app de stock, con contraseña. Guarda los datos en Netlify Blobs; en el repositorio y en la web pública no hay costes ni clientes.

- **Conectar:** en la pestaña "Tienda online". Desde entonces la web vende solo lo que hay ahí, y un producto sin unir sale agotado. Desconectar vuelve a los números de `data/products.json`.
- **Ventas online:** al ir a pagar, las botellas se apartan unos 30 minutos. Si se paga, salen del stock como entrega a "Tienda online". Si no, vuelven. Siempre se pregunta a Stripe, así que no hace falta configurar ningún webhook. Si alguien paga y cierra la página, la venta se apunta en la siguiente visita a la tienda o a `/almacen/` que consulte el stock.
- **Devoluciones:** un reembolso en Stripe no devuelve botellas. Apunta una entrada.
- **Pagos de prueba:** con la clave de prueba de Stripe también se restan, con la nota "PRUEBA".
- **Tareas:** pestaña con lo que hay que hacer, ordenado por urgencia. Al marcar una, pasa al historial con la fecha en que se hizo; se puede volver a pendiente. Van en las copias, y traer un archivo sin tareas no borra las que hay.
- **Copias:** antes del primer cambio de cada día se guarda una copia (`copias/AAAA-MM-DD` en Blobs). También se puede descargar una desde la página.
- **Como app:** se puede instalar en el móvil y en el ordenador desde el navegador (`app.webmanifest`).
- **Vista previa:** las versiones de prueba de Netlify usan un stock aparte.

Para traer los datos de la app antigua: `scripts/traspaso.mjs`, que une cada vino con la web según `data/stock-links.json`. El archivo que crea lleva costes y clientes: no lo guardes en el repositorio.

## Probar en local

`node build.mjs` crea la web en `dist/`. `npm test` comprueba precios y pago. Antes, `npm install`.
