# Overlay de rosquillas para Render

Este proyecto publica exclusivamente el overlay. No se conecta por su cuenta a
TikTok: la aplicación de escritorio le enviará los regalos en el siguiente
paso. Así el enlace de Render sirve directamente en TikTok LIVE Studio u OBS.

## Subir a Render y conservar una URL única

1. Sube el contenido de esta carpeta a un repositorio nuevo de GitHub.
2. En Render crea un **Web Service** desde ese repositorio. Node 20 o superior,
   `npm install` como *Build Command* y `npm start` como *Start Command*.
   También puedes dejar que Render lea `render.yaml`.
3. En *Environment*, conserva el valor generado para `OVERLAY_SECRET`. No lo
   compartas ni lo pegues como URL de navegador.
4. Cuando Render termine, la URL que debes pegar en TikTok LIVE Studio es:

   `https://TU-SERVICIO.onrender.com/`

Esa dirección se conserva mientras no cambies el nombre ni elimines el
servicio: no hay que generar un túnel en cada LIVE. La página es transparente
y no muestra controles.

5. En la app de escritorio, abre **Marcador VS con overlay** y, en **URL fija
   de Render**, pega la misma dirección. En **Clave privada de Render**, pega
   el valor de `OVERLAY_SECRET` que aparece en Render. Pulsa **Guardar
   conexión** y luego **Probar conexión**. La clave se queda solo en la app;
   no la pegues en TikTok ni la compartas.

Una vez conectados, cada regalo detectado por la app se envía automáticamente
al servicio. También los botones **PROBAR GALAXY** y **PROBAR SANDÍAS** lo
actualizan, para que puedas comprobar la URL fija sin hacer un LIVE.

Para pruebas manuales, abre
`https://TU-SERVICIO.onrender.com/control?key=TU_SECRETO`.

## Regalos y visuales

- **Doughnut / Dona / Rosquilla / Donut**: reinician; la rosquilla es el
  visual fijo del objetivo de reinicio.
- **Galaxy / Galaxia**: también reinicia. Al aportarla, el overlay cambia a
  Sandías Enamoradas: no muestra la rosquilla ni el capibara durante esa
  ronda.
- **Capybara**: salva; el capibara es el visual fijo del objetivo de
  salvación.
- **Sandías Enamoradas**: también salva. Al aportar este regalo, se muestra
  su imagen con el conteo y el temporizador de salvación.

Puedes añadir nombres sin tocar código mediante las variables `RESTART_GIFTS`
y `SAVE_GIFTS`, con nombres separados por comas. La imagen que se ve siempre
depende del regalo: dona para reinicio normal, capibara para salvación normal
y Sandías Enamoradas cuando llegue Galaxy o ese mismo regalo.

## Ruta para recibir regalos

La app de escritorio hace esta llamada automáticamente. También permite probar
el servicio desde cualquier cliente HTTP:

```text
POST /api/events/gift
Authorization: Bearer TU_SECRETO
Content-Type: application/json

{ "gift": "Sandías Enamoradas", "count": 1, "user": { "name": "Nombre" } }
```

`count` debe ser un entero positivo. La ruta `POST /api/reset`, con la misma
autorización, empieza una ronda nueva. El estado público se consulta en
`GET /api/state`.

El estado queda en memoria; una suspensión o reinicio del servicio gratuito de
Render comienza una ronda nueva. No guardes el secreto en el overlay ni en una
escena de OBS.
