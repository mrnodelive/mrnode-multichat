# MRnode Multichat

Une los chats de **Twitch, YouTube, Kick y TikTok** en una sola pantalla, con un chatbot que los lee en voz alta y un enlace para OBS con fondo, opacidad y contorno ajustables.

## Usar en el PC (desarrollo)
```
npm install
npm start
```
Abre la app en una ventana de Edge o Chrome. YouTube y Kick se leen con ese mismo navegador, en una ventana oculta. Para cerrar todo, cierra la ventana de la app.

## Celular
**La app de Android es independiente:** no necesita el PC. Instálala, agrega tus enlaces, activa el chatbot y listo. Se guardan los enlaces y las preferencias en el teléfono. La pantalla se mantiene encendida mientras la app está abierta, porque Android detiene las conexiones de las apps en segundo plano.

| Plataforma | App de celular | App de PC |
| --- | --- | --- |
| Twitch | Sí | Sí |
| YouTube (incluye Super Chats) | Sí | Sí |
| Kick | Aún no | Sí |
| TikTok (con regalos) | Aún no | Sí |

Kick y TikTok se leen en el PC con métodos que el celular no puede hacer por sí solo. También puedes abrir `http://IP-DEL-PC:3737` en el navegador del móvil para ver el chat completo del PC.

## Voces del chatbot
Usa las voces instaladas en el sistema. Gratis y mejores:
- **Edge (recomendado):** trae voces naturales en línea, como *Salomé* y *Gonzalo* (Colombia), *Dalia* y *Jorge* (México). Aparecen solas en la lista.
- **Windows:** Configuración > Hora e idioma > Voz > Agregar voces.

## Generar los instaladores (GitHub Actions)
1. Sube el proyecto a un repositorio de GitHub.
2. Crea una etiqueta de versión: `git tag v0.3.0 && git push --tags`. También puedes ejecutar el flujo a mano desde la pestaña **Actions**.
3. Al terminar, descarga de **Releases** (o de los *artifacts* del flujo):
   - `MRnode Multichat Setup x.y.z.exe` (instalador) y la versión portable, para PC.
   - `MRnode-Multichat.apk`, para Android.

Para probar la app del celular en el navegador: `npm run web` y abre `http://localhost:3737/?local=1`. El APK es de depuración. Para publicarlo en Google Play hay que firmarlo con tu propia llave. iPhone: usa la página web desde Safari.

## Logos oficiales
Copia `twitch.png`, `youtube.png`, `kick.png` y `tiktok.png` en `public/logos/` y la app los usa.

## Créditos y fuentes
**Autor de la aplicación:** Sebastián Herrera · [mrnode.live](https://mrnode.live/). La interfaz, la unión de los chats, el chatbot y el enlace para OBS son obra propia. Todo lo demás viene de estas fuentes:

| Parte | De dónde viene |
| --- | --- |
| Chat de Twitch | Protocolo público IRC de Twitch, leído por WebSocket |
| Chat de YouTube y Kick | Se lee la página oficial del chat con el navegador del usuario (método no oficial) |
| Chat y regalos de TikTok | [TikTok-Live-Connector](https://github.com/zerodytrash/TikTok-Live-Connector), de zerodytrash (método no oficial) |
| Voces del chatbot | No se incluyen archivos de voz. Se usa la API de voz del navegador (Web Speech), que lee las voces instaladas en el sistema: las de Windows y, en Edge, las voces naturales en línea de Microsoft. Pertenecen a sus dueños y la app no las copia ni las redistribuye |
| Ventana de escritorio | [Electron](https://www.electronjs.org/) y [electron-builder](https://www.electron.build/) |
| Lectura con Chrome/Edge | [puppeteer-core](https://pptr.dev/) |
| Servidor | [ws](https://github.com/websockets/ws) |
| App de Android | [Capacitor](https://capacitorjs.com/) |

Cada librería tiene su propia licencia, que se mantiene. Revisa especialmente la de TikTok-Live-Connector: sus versiones recientes figuran con licencia AGPL-3.0, y eso condiciona con qué licencia se puede publicar este proyecto.

**Marcas:** Twitch, YouTube, Kick, TikTok y las demás plataformas son marcas de sus respectivos dueños. Esta aplicación no está afiliada ni respaldada por ellas. Los iconos incluidos son dibujos simplificados, no los logos oficiales.

## Autor
Creado por **Sebastián Herrera** · [mrnode.live](https://mrnode.live/)

Si te sirve, puedes [apoyarme con una donación](https://www.paypal.com/donate/?hosted_button_id=Z35UG2WYQ8KNC).

## Aviso
TikTok y Kick se leen con métodos no oficiales y pueden dejar de funcionar si esas plataformas cambian algo.
