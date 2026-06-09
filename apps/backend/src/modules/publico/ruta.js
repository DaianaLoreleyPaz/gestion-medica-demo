import { Router } from "express";
import { publicoController } from "./controlador.js";

const router = Router();

router.get("/instituciones", publicoController.listarInstituciones);
router.get("/instituciones/:id", publicoController.obtenerInstitucion);
router.get("/especialidades", publicoController.listarEspecialidades);
router.get("/especialistas", publicoController.listarEspecialistas);
router.get("/disponibilidad", publicoController.disponibilidad);
router.post("/turnos", publicoController.crearTurno);

// Specialist self-registration (public)
router.get("/registro-especialista/:token", publicoController.validateInvitationToken);
router.post("/registro-especialista/:token", publicoController.registrarEspecialista);
router.post("/registro-especialista/:token/enviar-codigo", publicoController.enviarCodigoEmail);
router.post("/registro-especialista/:token/confirmar-email", publicoController.confirmarEmail);

export default router;
