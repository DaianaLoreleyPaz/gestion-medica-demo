# Gestión Médica — Booking Público

Sistema multi-clínica de turnos médicos con booking público, auto-respuesta de WhatsApp y registro autogestionado de especialistas.

## Stack

- **Frontend:** React, TypeScript, Tailwind CSS
- **Backend:** Node.js, Express, Prisma ORM, MySQL
- **Integraciones:** Meta Cloud API (WhatsApp Business), Nodemailer, Webhooks

## Funcionalidades

- Booking de turnos en 5 pasos (institución → especialidad → especialista → fecha → paciente)
- Disponibilidad en tiempo real con límites por especialidad
- Auto-respuesta de WhatsApp con link personalizado (Meta Cloud API v22.0)
- Confirmación por email al reservar turno
- Registro autogestionado de especialistas con link encriptado y verificación por email
- APIs RESTful públicas para integración con n8n u otros servicios
- Autenticación JWT por roles (Admin, Secretario, Especialista)
- Límites de turnos configurables por especialidad
- Validación de conflictos horarios entre pacientes
- Pantalla TV para sala de espera

## Arquitectura

Módulos con separación clara: **modelo → servicio → controlador → ruta**.

```
apps/
├── frontend/          # React + TypeScript + Tailwind
└── backend/           # Node.js + Express + Prisma ORM
    └── src/
        └── modules/
            ├── publico/        # APIs públicas (booking, registro especialistas)
            ├── turnos/         # Gestión de turnos
            ├── whatsapp/       # Webhook WhatsApp + auto-respuesta
            └── ...
```

## APIs públicas

Todas las rutas públicas disponibles en `/api/public/` sin autenticación:

| Endpoint | Descripción |
|----------|-------------|
| `GET /instituciones` | Lista instituciones activas |
| `GET /especialidades?institucion_id=X` | Especialidades disponibles |
| `GET /especialistas?institucion_id=X&especialidad_id=Y` | Especialistas por institución |
| `GET /disponibilidad?institucion_id=X&especialista_id=Y&especialidad_id=Z&fecha=AAAA-MM-DD` | Slots disponibles |
| `POST /turnos` | Crear turno (busca o crea paciente) |
| `GET /registro-especialista/:token` | Validar token de invitación |
| `POST /registro-especialista/:token` | Completar registro de especialista |

## Capturas

### Booking público
![Selección de especialidad](screenshots/booking-paso1.png)
![Horarios disponibles](screenshots/booking-horarios.png)

### Registro de especialista
![Registro autogestionado](screenshots/registro-especialista.png)

### Schema de base de datos (Prisma ORM)
![Esquema de base de datos](screenshots/schema.png)
