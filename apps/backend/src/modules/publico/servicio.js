import bcrypt from "bcrypt";
import crypto from "crypto";
import prisma from "../../config/db.js";
import { AppError } from "../../middleware/errorHandler.js";
import { sendTurnoConfirmacion, sendVerificacionEmail } from "../../services/email.js";
import { env } from "../../config/env.js";

function transformEspecialista(esp) {
  const ee = esp.especialista_especialidad?.[0];
  return {
    id: esp.id, nombre: esp.nombre, apellido: esp.apellido, matricula: esp.matricula,
    especialidad: ee ? { id: ee.especialidad.id, nombre: ee.especialidad.nombre } : null,
  };
}

function transformEspecialidad(esp) {
  return { id: esp.id, nombre: esp.nombre };
}

const codigosVerificacion = new Map(); // token -> { codigo, expira }

export const publicoService = {
  validateInvitationToken: async (token) => {
    const esp = await prisma.especialistas.findFirst({
      where: { invitation_token: token },
      include: { institucion: true },
    });
    if (!esp) throw new AppError("Token inválido o expirado", 404);
    if (esp.estado !== "invitado") throw new AppError("Este especialista ya completó su registro", 400);
    return {
      id: esp.id,
      nombre: esp.nombre,
      apellido: esp.apellido,
      telefono: esp.telefono,
      email: esp.email,
      institucion: { id: esp.institucion.id, nombre: esp.institucion.nombre },
    };
  },

  registrarEspecialista: async (token, data) => {
    const esp = await prisma.especialistas.findFirst({
      where: { invitation_token: token },
      include: { institucion: true },
    });
    if (!esp) throw new AppError("Token inválido o expirado", 404);
    if (esp.estado !== "invitado") throw new AppError("Este especialista ya completó su registro", 400);

    const { apellido, nombre, dni, matricula, telefono, email, usuario, password } = data;
    if (!apellido || !nombre || !dni || !matricula || !telefono || !email || !usuario || !password) {
      throw new AppError("Todos los campos son obligatorios: apellido, nombre, dni, matricula, telefono, email, usuario, password", 400);
    }

    // Validate uniqueness
    const existeMatricula = await prisma.especialistas.findFirst({
      where: { matricula, institucion_id: esp.institucion_id, id: { not: esp.id } },
    });
    if (existeMatricula) throw new AppError("La matrícula ya existe en esta institución", 400);

    const existeUser = await prisma.usuarios.findFirst({
      where: { usuario, institucion_id: esp.institucion_id },
    });
    if (existeUser) throw new AppError("El nombre de usuario ya existe", 400);

    const existeEmail = await prisma.especialistas.findFirst({
      where: { email, institucion_id: esp.institucion_id, id: { not: esp.id } },
    });
    if (existeEmail) throw new AppError("El email ya está registrado en esta institución", 400);

    // Create user
    const rol = await prisma.roles.findFirst({ where: { nombre: "ESPECIALISTA" } });
    if (!rol) throw new AppError("Rol ESPECIALISTA no encontrado", 500);

    const hash = await bcrypt.hash(password, 10);
    const newUser = await prisma.usuarios.create({
      data: {
        usuario,
        password: hash,
        nombre,
        apellido,
        rol_id: rol.id,
        institucion_id: esp.institucion_id,
      },
    });

    // Update specialist
    await prisma.especialistas.update({
      where: { id: esp.id },
      data: {
        apellido, nombre, matricula, telefono, email,
        usuario_id: newUser.id,
        estado: "activo",
        invitation_token: null,
        dni,
      },
    });

    return { ok: true, message: "Registro completado exitosamente" };
  },

  enviarCodigoEmail: async (token) => {
    const esp = await prisma.especialistas.findFirst({
      where: { invitation_token: token },
      include: { institucion: true },
    });
    if (!esp) throw new AppError("Token inválido o expirado", 404);
    if (esp.estado !== "invitado") throw new AppError("Este especialista ya completó su registro", 400);
    if (!esp.email) throw new AppError("El especialista no tiene email registrado", 400);

    const codigo = String(Math.floor(100000 + Math.random() * 900000));
    codigosVerificacion.set(token, { codigo, expira: Date.now() + 600000 });

    await sendVerificacionEmail(esp.email, codigo, `${esp.nombre} ${esp.apellido || ""}`.trim());

    return { ok: true, message: "Código enviado al email" };
  },

  confirmarEmail: async (token, codigo) => {
    const entry = codigosVerificacion.get(token);
    if (!entry) throw new AppError("No se solicitó un código de verificación", 400);
    if (Date.now() > entry.expira) {
      codigosVerificacion.delete(token);
      throw new AppError("El código ha expirado", 400);
    }
    if (entry.codigo !== codigo) throw new AppError("Código incorrecto", 400);

    codigosVerificacion.delete(token);
    await prisma.especialistas.update({
      where: { invitation_token: token },
      data: { email_verified: true, phone_verified: true },
    });

    return { ok: true, message: "Email verificado exitosamente" };
  },

  listarInstituciones: async () => {
    return prisma.instituciones.findMany({
      where: { estado: "activa" },
      select: { id: true, nombre: true, direccion: true, telefono: true, logo: true },
      orderBy: { nombre: "asc" },
    });
  },

  obtenerInstitucion: async (id) => {
    return prisma.instituciones.findUnique({
      where: { id },
      select: { id: true, nombre: true, direccion: true, telefono: true, email: true, logo: true },
    });
  },

  listarEspecialidades: async (institucion_id) => {
    if (!institucion_id) throw new AppError("institucion_id es requerido", 400);
    const especialistas = await prisma.especialistas.findMany({
      where: { institucion_id, estado: "activo" },
      include: { especialista_especialidad: { include: { especialidad: true } } },
    });
    const map = new Map();
    for (const esp of especialistas) {
      for (const ee of esp.especialista_especialidad || []) {
        if (!map.has(ee.especialidad.id)) {
          map.set(ee.especialidad.id, ee.especialidad);
        }
      }
    }
    return Array.from(map.values()).map(transformEspecialidad);
  },

  listarEspecialistas: async (institucion_id, especialidad_id) => {
    if (!institucion_id) throw new AppError("institucion_id es requerido", 400);
    const where = { institucion_id, estado: "activo" };
    if (especialidad_id) {
      where.especialista_especialidad = { some: { especialidad_id } };
    }
    const especialistas = await prisma.especialistas.findMany({
      where,
      include: {
        especialista_especialidad: { include: { especialidad: true }, take: 1 },
      },
    });
    return especialistas.map(transformEspecialista);
  },

  disponibilidad: async (institucion_id, especialista_id, especialidad_id, fecha) => {
    const [y, m, d] = fecha.split("T")[0].split("-").map(Number);
    const fechaObj = new Date(y, m - 1, d);
    const dia_semana = fechaObj.getDay();

    // Check daily limit per specialty
    const limite = await prisma.especialista_especialidad.findUnique({
      where: { especialista_id_especialidad_id: { especialista_id, especialidad_id } },
      select: { max_pacientes_por_dia: true },
    });
    if (limite?.max_pacientes_por_dia) {
      const hoyInicio = new Date(y, m - 1, d, 0, 0, 0);
      const hoyFin = new Date(y, m - 1, d + 1, 0, 0, 0);
      const count = await prisma.turnos.count({
        where: {
          especialista_id, especialidad_id, institucion_id,
          fecha_hora: { gte: hoyInicio, lt: hoyFin },
          estado: { notIn: ["cancelado"] },
        },
      });
      if (count >= limite.max_pacientes_por_dia) return [];
    }

    const horarios = await prisma.especialista_horarios.findMany({
      where: { especialista_id, especialidad_id, dia_semana, institucion_id },
      orderBy: { hora_inicio: "asc" },
    });

    if (horarios.length === 0) return [];

    const hoyInicio = new Date(y, m - 1, d, 0, 0, 0);
    const hoyFin = new Date(y, m - 1, d + 1, 0, 0, 0);

    const ocupados = await prisma.turnos.findMany({
      where: {
        especialista_id,
        institucion_id,
        fecha_hora: { gte: hoyInicio, lt: hoyFin },
        estado: { notIn: ["cancelado"] },
      },
      select: { fecha_hora: true },
    });

    const ocupadosSet = new Set(
      ocupados.map((t) => {
        const d2 = new Date(t.fecha_hora);
        return `${String(d2.getHours()).padStart(2, "0")}:${String(d2.getMinutes()).padStart(2, "0")}`;
      })
    );

    const slots = [];
    for (const h of horarios) {
      const [hInicio, mInicio] = h.hora_inicio.split(":").map(Number);
      const [hFin, mFin] = h.hora_fin.split(":").map(Number);
      const inicioMin = hInicio * 60 + mInicio;
      const finMin = hFin * 60 + mFin;

      for (let min = inicioMin; min < finMin; min += h.duracion_turno) {
        const hh = String(Math.floor(min / 60)).padStart(2, "0");
        const mm = String(min % 60).padStart(2, "0");
        const slot = `${hh}:${mm}`;
        if (!ocupadosSet.has(slot)) slots.push(slot);
      }
    }

    return slots;
  },

  crearTurno: async (data) => {
    const { institucion_id, paciente: datosPaciente, especialista_id, especialidad_id, fecha_hora, motivo } = data;

    if (!institucion_id || !datosPaciente || !especialista_id || !fecha_hora) {
      throw new AppError("institucion_id, paciente, especialista_id y fecha_hora son requeridos", 400);
    }

    const { apellido, nombre, dni, telefono, email } = datosPaciente;
    if (!apellido || !nombre || !dni) {
      throw new AppError("apellido, nombre y dni del paciente son requeridos", 400);
    }

    // Find or create patient
    let paciente = await prisma.pacientes.findFirst({
      where: { dni, institucion_id },
    });

    if (paciente) {
      paciente = await prisma.pacientes.update({
        where: { id: paciente.id },
        data: { apellido, nombre, telefono: telefono || paciente.telefono, email: email || paciente.email },
      });
    } else {
      paciente = await prisma.pacientes.create({
        data: { apellido, nombre, dni, telefono, email, institucion_id, estado: "activo" },
      });
    }

    // Validate horario
    const [y, mo, d] = fecha_hora.split("T")[0].split("-").map(Number);
    const [h, mi] = (fecha_hora.split("T")[1] || "00:00").split(":").map(Number);
    const fechaLocal = new Date(y, mo - 1, d, h, mi);
    const dia_semana = fechaLocal.getDay();
    const horaStr = `${String(h).padStart(2, "0")}:${String(mi).padStart(2, "0")}`;

    const horarioValido = await prisma.especialista_horarios.findFirst({
      where: {
        especialista_id, especialidad_id: Number(especialidad_id) || undefined,
        institucion_id, dia_semana,
        hora_inicio: { lte: horaStr },
        hora_fin: { gt: horaStr },
      },
    });
    if (!horarioValido) throw new AppError("El especialista no atiende esa especialidad en ese horario", 400);

    const [hIni, mIni] = horarioValido.hora_inicio.split(":").map(Number);
    const minDesdeInicio = (h * 60 + mi) - (hIni * 60 + mIni);
    if (minDesdeInicio % horarioValido.duracion_turno !== 0) {
      throw new AppError(`Los turnos deben ser cada ${horarioValido.duracion_turno} minutos`, 400);
    }

    // Check specialist conflict
    const conflictoEsp = await prisma.turnos.findFirst({
      where: {
        especialista_id, institucion_id,
        fecha_hora: fechaLocal,
        estado: { notIn: ["cancelado"] },
      },
    });
    if (conflictoEsp) throw new AppError("El especialista ya tiene un turno en ese horario", 409);

    // Check patient time conflict
    const duracion = horarioValido.duracion_turno;
    const ventanaInicio = new Date(fechaLocal.getTime() - duracion * 60000);
    const ventanaFin = new Date(fechaLocal.getTime() + duracion * 60000);
    const pacienteOcupado = await prisma.turnos.findFirst({
      where: {
        paciente_id: paciente.id,
        institucion_id,
        estado: { notIn: ["cancelado"] },
        fecha_hora: { gte: ventanaInicio, lt: ventanaFin },
      },
    });
    if (pacienteOcupado) throw new AppError("El paciente ya tiene un turno en un horario cercano", 409);

    // Check daily limit per specialty
    const limite = await prisma.especialista_especialidad.findUnique({
      where: { especialista_id_especialidad_id: { especialista_id, especialidad_id: Number(especialidad_id) || 0 } },
      select: { max_pacientes_por_dia: true },
    });
    if (limite?.max_pacientes_por_dia) {
      const fechaSolo = new Date(y, mo - 1, d);
      const count = await prisma.turnos.count({
        where: {
          especialista_id, especialidad_id: Number(especialidad_id),
          institucion_id,
          fecha_hora: { gte: fechaSolo, lt: new Date(fechaSolo.getTime() + 86400000) },
          estado: { notIn: ["cancelado"] },
        },
      });
      if (count >= limite.max_pacientes_por_dia) {
        throw new AppError("No hay más turnos disponibles para esa especialidad en esa fecha", 400);
      }
    }

    // Get importe
    let importe = null;
    const precio = await prisma.especialista_especialidad_precios.findFirst({
      where: { especialista_id, especialidad_id: Number(especialidad_id), obra_social_id: null },
    });
    if (precio) importe = precio.importe;

    const turno = await prisma.turnos.create({
      data: {
        paciente_id: paciente.id,
        especialista_id,
        especialidad_id: especialidad_id ? Number(especialidad_id) : null,
        fecha_hora: fechaLocal,
        motivo: motivo || null,
        importe,
        institucion_id,
        origen: "publico",
        estado: "confirmado",
      },
      include: {
        paciente: { select: { id: true, apellido: true, nombre: true, dni: true, telefono: true, email: true } },
        especialista: { select: { id: true, apellido: true, nombre: true, email: true } },
        especialidad: { select: { id: true, nombre: true } },
      },
    });

    // Send email confirmation
    const inst = await prisma.instituciones.findUnique({ where: { id: institucion_id } });
    if (turno.paciente.email) {
      sendTurnoConfirmacion(turno, inst);
    }

    // Notify n8n webhook if configured
    const webhookUrl = process.env.N8N_WEBHOOK_URL;
    if (webhookUrl) {
      fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: "turno_creado",
          institucion_id,
          turno_id: turno.id,
          paciente: { apellido: turno.paciente.apellido, nombre: turno.paciente.nombre, telefono: turno.paciente.telefono },
          especialista: { apellido: turno.especialista.apellido, nombre: turno.especialista.nombre },
          especialidad: turno.especialidad?.nombre,
          fecha_hora: turno.fecha_hora.toISOString(),
        }),
      }).catch(() => {});
    }

    return turno;
  },
};
