# The Wine Hustle

La web de The Wine Hustle. Sin Shopify: páginas estáticas en Netlify y pago con Stripe.

## Publicar en Netlify

1. En Netlify: **Add new project**, **Import an existing project**, GitHub, `website`. Netlify lee la configuración de `netlify.toml`, así que no hay que rellenar nada.
2. En **Project configuration, Environment variables**, añade `STRIPE_SECRET_KEY` y márcala como secreta. Empieza con la clave de prueba de Stripe (`sk_test_…`). No la pongas nunca en un archivo ni en un chat.
3. Opcional: añade `CONTACT_EMAIL` para que la página de contacto muestre un botón de email.
4. Vuelve a publicar para que lea las variables.

En Stripe, activa iDEAL | Wero y tarjeta en los métodos de pago, y activa el aviso por email de cada pago.

## Cambiar vinos, precios y stock

Todo está en `data/products.json`. Los precios van en céntimos (`1350` son 13,50 €).

- `stock: 12` permite vender hasta 12 por pedido. `stock: 0` muestra "Sold out". `stock: null` no pone límite de stock.
- `price: 0` no se puede comprar: muestra "Coming soon", o "Sold out" sin precio si además `stock` es `0`.
- **El stock no baja solo con cada venta.** Hay que actualizarlo en el archivo.

El envío y la oferta del Verdejo están en `lib/pricing.mjs`.  El sumiller recomienda según `data/sommelier.json`: para que conozca un vino nuevo, añádelo ahí. Las bodegas, el blog y los textos legales están en los demás archivos de `data/`. Las fotos van en `static/img/`.

## Probar en local

`node build.mjs` crea la web en `dist/`. `npm test` comprueba precios y pago. No hay dependencias que instalar.
