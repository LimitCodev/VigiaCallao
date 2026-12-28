<a href="https://limitcodev.github.io/VigiaCallao/">
<picture>
  <source media="(max-width: 700px)" srcset="docs/readme/portada-angosta.svg">
  <img src="docs/readme/portada.svg" width="100%" alt="Se quedó 30 segundos. Ya tienes la alerta. Patio del puerto visto desde arriba, con un camión marcado en rojo dentro de una zona restringida.">
</picture></a>

# VigíaCallao

**[Probar la zona en la página](https://limitcodev.github.io/VigiaCallao/#probar)** · **[Read this in English](https://limitcodev.github.io/VigiaCallao/en/)**

![Finalista del Reto Callao Tech 2026](https://img.shields.io/badge/Reto_Callao_Tech_2026-finalista-F6BD16?labelColor=23282D)
![Python 3.10 o más nuevo](https://img.shields.io/badge/Python-3.10+-1B3A6B?labelColor=23282D)
![Flutter 3.38 o más nuevo](https://img.shields.io/badge/Flutter-3.38+-1B3A6B?labelColor=23282D)
[![Licencia MIT](https://img.shields.io/badge/licencia-MIT-1B3A6B?labelColor=23282D)](LICENSE)

Analítica de video en tiempo real para el Puerto del Callao. Detecta vehículos (autos, buses y camiones) que se
quedan demasiado tiempo en una zona restringida y envía la alerta, con una captura, a una consola de operador.

**Finalista del Reto Callao Tech 2026**, organizado por la Comisión de Ciencia, Innovación y Tecnología del
Congreso de la República del Perú.

> **EN:** Real-time video analytics for the Port of Callao. It detects vehicles that stay too long in a restricted
> zone and sends an alert, with a snapshot, to an operator console. Finalist at Reto Callao Tech 2026
> (Science, Innovation and Technology Committee, Congress of Peru).

## Cómo funciona

<picture>
  <source media="(max-width: 700px)" srcset="docs/readme/pasos-angosta.svg">
  <img src="docs/readme/pasos.svg" width="100%" alt="Tres pasos: el camión entra y arranca su reloj, se queda y el reloj sigue, a los 30 segundos sale la alerta.">
</picture>

1. **Entra.** El programa le pone un número a cada vehículo y arranca un reloj solo para él.
2. **Se queda.** El reloj sigue mientras esté dentro de la zona, aunque avance un poco. Si sale, vuelve a cero.
3. **Avisa.** A los 30 segundos llega una alerta con captura a la consola. Mientras la alerta siga activa no se repite: el registro suma sus segundos.

Puedes mover los vehículos, la zona y el límite en la [simulación de la página](https://limitcodev.github.io/VigiaCallao/#probar).

## Empezar

### Sin cámara: modo demo

Requisitos: Python 3.10+ y Flutter 3.38.4+ (Dart 3.10.3+). En Windows, activa el entorno con `.venv\Scripts\activate`.

```bash
git clone https://github.com/LimitCodev/VigiaCallao
cd VigiaCallao/backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt opencv-python
python app.py                   # puerto 5000
```

En otra terminal, desde `VigiaCallao/`:

```bash
cd frontend
cp .env.example .env
flutter pub get
flutter run -d linux            # o -d windows
```

Entra con un usuario de prueba y abre la pestaña **Demo**: llama a `POST /api/demo/start` y genera alertas de prueba.

Los usuarios de prueba están fijos en `backend/routes/auth.py` y son solo para la demo.

<details>
<summary><b>Con tu video o tu cámara</b></summary>

1. **Variables de entorno**

   ```bash
   cp .env.example .env            # ML y backend
   cp frontend/.env.example frontend/.env
   ```

   Cambia `ML_API_KEY` por una clave propia. El pipeline y el backend deben usar la misma.

2. **Backend** (puerto 5000)

   ```bash
   cd backend
   python -m venv .venv && source .venv/bin/activate
   pip install -r requirements.txt opencv-python
   python app.py
   ```

   `opencv-python` hace falta para el video del modo demo.

3. **Detección**

   ```bash
   cd ml
   python -m venv .venv && source .venv/bin/activate
   pip install -r requirements.txt
   cp ../backend/static/demo/demo.mp4 test_video/demo.mp4   # o pon ahí tu video
   python calibrate.py        # marca dos esquinas y pega en .env el RESTRICTED_ZONE que imprime
   python main.py             # pulsa q para salir
   ```

   Para una cámara IP, pon su URL RTSP en `VIDEO_SOURCE`. `rtsp_test.py` sirve para probar la conexión.

4. **Consola**

   ```bash
   cd frontend
   flutter pub get
   flutter run -d linux       # o -d windows
   ```

</details>

## Decisiones

- **Una alerta por vehículo, no una por cuadro.** Mientras un vehículo sigue en la zona, el detector avisa en cada
  cuadro que procesa. El backend actualiza la alerta activa en vez de crear otra: así la lista no se llena de repetidas
  (`backend/routes/alerts.py`).
- **Se cuenta la permanencia, no la quietud.** El reloj mira si el centro del vehículo está dentro del rectángulo.
  Avanzar un metro no lo reinicia; salir, sí (`ml/zone_monitor.py`).
- **Perder una alerta es mejor que perder la detección.** Si falla la red, el envío se registra y el video se sigue
  analizando (`ml/alert_sender.py`).

## Límites conocidos

- Analiza un video a la vez, con una sola zona rectangular.
- Si el detector pierde de vista a un vehículo, su reloj empieza de nuevo.
- La captura guarda el cuadro completo: si se ve una placa o una persona, queda en la imagen.
- El acceso a la consola es de demostración y la API no pide clave para leer alertas ni para cambiar su estado. Además escucha en toda la red local con el
  depurador de Flask activo: úsala solo en una red de confianza.
- Si el operador atiende la alerta y el vehículo sigue dentro, se crea otra.
- Al reiniciar el detector, los números de vehículo pueden repetirse: atiende antes las alertas activas.
- La consola recibe la alerta al momento, pero no ve crecer sus segundos en vivo.
- Con un archivo de video, el reloj mide el tiempo de proceso, no el del video.
- Todavía no hay una medición publicada de aciertos y errores.

## Detalle técnico

<details>
<summary><b>Recorrido de una alerta</b></summary>

```
Cámara o video ──► ml/ (YOLO + BoT-SORT) ──POST /api/alerts──► backend/ (Flask + Socket.IO + SQLite)
                                                                        │
                                                         evento "new_alert" (WebSocket)
                                                                        ▼
                                                     frontend/ (consola de operador en Flutter)
```

1. **`ml/`** lee el video cuadro a cuadro, detecta vehículos con YOLO y les asigna un ID con el tracker BoT-SORT.
2. `zone_monitor.py` mide cuánto tiempo lleva cada vehículo dentro de la zona restringida. Si pasa el umbral
   (`PARKING_THRESHOLD_SECONDS`), `alert_sender.py` envía la alerta al backend con el cuadro en base64.
3. **`backend/`** guarda la alerta en SQLite (una por vehículo, que va sumando segundos) y la emite al momento por
   Socket.IO. También expone una API REST para listar, actualizar y exportar alertas a CSV.
4. **`frontend/`** muestra el panel, la lista de alertas con su captura, el historial, las cámaras y un modo demo.

</details>

<details>
<summary><b>Stack</b></summary>

| Parte | Tecnologías |
|---|---|
| Detección | Python, Ultralytics YOLO (YOLO26n, con YOLO11n de respaldo), tracker BoT-SORT, OpenCV |
| Backend | Flask, Flask-SocketIO, SQLite (esquema para Oracle en `schema_oracle.sql`) |
| Consola | Flutter (escritorio), `http`, `socket_io_client` |

</details>

<details>
<summary><b>API</b></summary>

| Método | Ruta | Uso |
|---|---|---|
| `GET` | `/api/health` | Estado del servicio |
| `POST` | `/api/auth/login` | Inicio de sesión (demo) |
| `GET` | `/api/cameras` | Cámaras registradas |
| `GET` | `/api/alerts` | Lista de alertas |
| `GET` | `/api/alerts/<id>` | Detalle de una alerta |
| `PATCH` | `/api/alerts/<id>` | Cambiar el estado (`active`, `resolved`, `escalated`) y las notas |
| `GET` | `/api/alerts/export/csv` | Exportar alertas a CSV |
| `POST` | `/api/alerts` | Ingesta desde `ml/` (cabecera `Authorization: Bearer <ML_API_KEY>`) |
| `POST` | `/api/demo/start` · `/api/demo/trigger` | Simulación de alertas |

Eventos de Socket.IO: `new_alert` y `update_alert`.

</details>

<details>
<summary><b>Estructura</b></summary>

```
docs/       página del proyecto (GitHub Pages) e imágenes de este README
ml/         detector.py · zone_monitor.py · alert_sender.py · calibrate.py · rtsp_test.py · main.py
backend/    app.py · config.py · db.py · models.py · routes/ · schema_oracle.sql
frontend/   lib/ (screens, services, models, widgets, theme)
```

</details>

<details>
<summary><b>La página</b></summary>

Está en `docs/`, sin compilar: HTML, CSS y JavaScript. La simulación usa la misma regla que `ml/zone_monitor.py`, y una
prueba compara las dos:

```bash
node docs/site/monitor.test.mjs   # la regla de la página contra la de ml/
node docs/readme/crear.mjs        # vuelve a dibujar las imágenes de este README
```

La letra es [Overpass](https://github.com/RedHatOfficial/Overpass), con licencia OFL (`docs/site/OFL.txt`).

</details>

## Autor y licencia

Hecho por [Alex Josue Ynocencio Callirgos](https://github.com/LimitCodev).

[MIT](LICENSE) © 2026 Alex Josue Ynocencio Callirgos. El detector, [Ultralytics YOLO](https://github.com/ultralytics/ultralytics),
tiene su propia licencia: AGPL-3.0 o comercial.
