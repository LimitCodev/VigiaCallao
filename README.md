# VigíaCallao

Analítica de video en tiempo real para el Puerto del Callao. Detecta vehículos (autos, buses y camiones) que se
quedan demasiado tiempo en una zona restringida y envía la alerta, con una captura, a una consola de operador.

**Finalista del Reto Callao Tech 2026**, organizado por la Comisión de Ciencia, Innovación y Tecnología del
Congreso de la República del Perú.

> **EN —** Real-time video analytics for the Port of Callao. It detects vehicles that stay too long in a restricted
> zone and sends an alert, with a snapshot, to an operator console. Finalist at Reto Callao Tech 2026
> (Science, Innovation and Technology Committee, Congress of Peru).

## Cómo funciona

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

## Stack

| Parte | Tecnologías |
|---|---|
| Detección | Python, Ultralytics YOLO (YOLO26n, con YOLO11n de respaldo), tracker BoT-SORT, OpenCV |
| Backend | Flask, Flask-SocketIO, SQLite (esquema para Oracle en `schema_oracle.sql`) |
| Consola | Flutter (escritorio), `http`, `socket_io_client` |

## Cómo correrlo en local

Requisitos: Python 3.10+ y Flutter 3.19+ (Dart 3.3+).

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
   python get_test_video.py   # comprueba que exista test_video/demo.mp4
   python calibrate.py        # marca la zona restringida y copia RESTRICTED_ZONE al .env
   python main.py             # pulsa q para salir
   ```

   Para una cámara IP, pon su URL RTSP en `VIDEO_SOURCE`. `rtsp_test.py` sirve para probar la conexión.

4. **Consola**

   ```bash
   cd frontend
   flutter pub get
   flutter run -d linux       # o -d windows / -d macos
   ```

Sin cámara ni modelo, la pestaña **Demo** de la consola llama a `POST /api/demo/start` y genera alertas de prueba.

Los usuarios de la consola están fijos en `backend/routes/auth.py` y son solo para la demo.

## API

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

## Estructura

```
ml/         detector.py · zone_monitor.py · alert_sender.py · calibrate.py · rtsp_test.py · main.py
backend/    app.py · config.py · db.py · models.py · routes/ · schema_oracle.sql
frontend/   lib/ (screens, services, models, widgets, theme)
```

## Licencia

[MIT](LICENSE) © 2026 Alex Josue Ynocencio Callirgos
