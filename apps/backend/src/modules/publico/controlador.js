import { publicoService } from "./servicio.js";

export const publicoController = {
  validateInvitationToken: async (req, res, next) => {
    try {
      const data = await publicoService.validateInvitationToken(req.params.token);
      res.json({ ok: true, data });
    } catch (error) { next(error); }
  },

  registrarEspecialista: async (req, res, next) => {
    try {
      const data = await publicoService.registrarEspecialista(req.params.token, req.body);
      res.status(201).json(data);
    } catch (error) { next(error); }
  },

  enviarCodigoEmail: async (req, res, next) => {
    try {
      const data = await publicoService.enviarCodigoEmail(req.params.token);
      res.json(data);
    } catch (error) { next(error); }
  },

  confirmarEmail: async (req, res, next) => {
    try {
      const data = await publicoService.confirmarEmail(req.params.token, req.body.codigo);
      res.json(data);
    } catch (error) { next(error); }
  },

  listarInstituciones: async (req, res, next) => {
    try {
      const data = await publicoService.listarInstituciones();
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  },

  obtenerInstitucion: async (req, res, next) => {
    try {
      const data = await publicoService.obtenerInstitucion(Number(req.params.id));
      if (!data) return res.status(404).json({ ok: false, message: "Institución no encontrada" });
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  },

  listarEspecialidades: async (req, res, next) => {
    try {
      const data = await publicoService.listarEspecialidades(Number(req.query.institucion_id));
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  },

  listarEspecialistas: async (req, res, next) => {
    try {
      const data = await publicoService.listarEspecialistas(Number(req.query.institucion_id), req.query.especialidad_id ? Number(req.query.especialidad_id) : undefined);
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  },

  disponibilidad: async (req, res, next) => {
    try {
      const { institucion_id, especialista_id, especialidad_id, fecha } = req.query;
      if (!institucion_id || !especialista_id || !especialidad_id || !fecha) {
        return res.status(400).json({ ok: false, message: "institucion_id, especialista_id, especialidad_id y fecha son requeridos" });
      }
      const data = await publicoService.disponibilidad(Number(institucion_id), Number(especialista_id), Number(especialidad_id), fecha);
      res.json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  },

  crearTurno: async (req, res, next) => {
    try {
      const data = await publicoService.crearTurno(req.body);
      res.status(201).json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  },
};
