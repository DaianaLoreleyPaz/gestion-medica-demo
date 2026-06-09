import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import Swal from "sweetalert2";
import api from "../lib/axios";

const API = "/api/public";

interface Institucion { id: number; nombre: string; direccion?: string; telefono?: string; logo?: string }
interface Especialidad { id: number; nombre: string }
interface Especialista { id: number; apellido: string; nombre: string; especialidad: { id: number; nombre: string } | null }

export default function AgendarTurno() {
  const { especialistaId } = useParams();
  const [params] = useSearchParams();
  const instIdParam = params.get("institucion") ? Number(params.get("institucion")) : null;

  const [step, setStep] = useState(especialistaId ? 3 : 1);
  const [institucionId, setInstitucionId] = useState<number | null>(instIdParam);
  const [especialidadId, setEspecialidadId] = useState<number | null>(null);
  const [espSel, setEspSel] = useState<Especialista | null>(null);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedSlot, setSelectedSlot] = useState("");
  const [paciente, setPaciente] = useState({ apellido: "", nombre: "", dni: "", telefono: "", email: "" });

  const { data: instituciones } = useQuery({
    queryKey: ["public-instituciones"],
    queryFn: async () => { const r = await api.get(`${API}/instituciones`); return r.data.data as Institucion[]; },
    enabled: !institucionId,
  });

  const { data: especialidades } = useQuery({
    queryKey: ["public-especialidades", institucionId],
    queryFn: async () => { const r = await api.get(`${API}/especialidades`, { params: { institucion_id: institucionId } }); return r.data.data as Especialidad[]; },
    enabled: !!institucionId,
  });

  const { data: especialistas } = useQuery({
    queryKey: ["public-especialistas", institucionId, especialidadId],
    queryFn: async () => { const r = await api.get(`${API}/especialistas`, { params: { institucion_id: institucionId, especialidad_id: especialidadId } }); return r.data.data as Especialista[]; },
    enabled: !!institucionId && !!especialidadId,
  });

  const { data: slots } = useQuery({
    queryKey: ["public-disponibilidad", espSel?.id, especialidadId, selectedDate],
    queryFn: async () => {
      if (!espSel || !especialidadId || !selectedDate) return [];
      const r = await api.get(`${API}/disponibilidad`, { params: { institucion_id: institucionId, especialista_id: espSel.id, especialidad_id: especialidadId, fecha: selectedDate } });
      return r.data.data as string[];
    },
    enabled: !!espSel && !!especialidadId && !!selectedDate,
  });

  const crearMut = useMutation({
    mutationFn: () => api.post(`${API}/turnos`, {
      institucion_id: institucionId,
      especialista_id: espSel!.id,
      especialidad_id: especialidadId,
      fecha_hora: `${selectedDate}T${selectedSlot}`,
      paciente,
    }),
    onSuccess: () => {
      Swal.fire({ icon: "success", title: "Turno confirmado", text: `Te enviamos la confirmación por email a ${paciente.email}`, confirmButtonText: "Listo" });
      setStep(1); setInstitucionId(null); setEspecialidadId(null); setEspSel(null); setSelectedDate(""); setSelectedSlot(""); setPaciente({ apellido: "", nombre: "", dni: "", telefono: "", email: "" });
    },
    onError: (err: { response?: { data?: { message?: string } } }) => Swal.fire({ icon: "error", title: "Error", text: err.response?.data?.message || "Error al crear turno" }),
  });

  const minDate = new Date().toISOString().split("T")[0];
  const pasoLabel = ["", "Institución", "Especialidad", "Especialista", "Fecha y hora", "Tus datos"];

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50 py-8 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-8">
          {instituciones && instituciones.length > 0 && (
            <img src={`${instituciones[0]?.logo ? `${import.meta.env.VITE_API_URL?.replace("/api", "") || ""}/uploads/${instituciones[0].logo}` : ""}`}
              className="h-16 mx-auto mb-2 object-contain" alt="" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
          )}
          <h1 className="text-3xl font-bold text-slate-800">Reservá tu turno</h1>
        </div>

        <div className="flex items-center justify-center gap-2 mb-6 text-sm">
          {pasoLabel.filter(Boolean).map((label, i) => (
            <div key={i} className="flex items-center gap-2">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${i + 1 === step ? "bg-blue-600 text-white" : i + 1 < step ? "bg-green-500 text-white" : "bg-gray-200 text-gray-500"}`}>
                {i + 1 < step ? "✓" : i + 1}
              </div>
              <span className={`hidden sm:inline ${i + 1 === step ? "text-blue-600 font-medium" : "text-gray-500"}`}>{label}</span>
              {i < pasoLabel.length - 2 && <span className="text-gray-300">›</span>}
            </div>
          ))}
        </div>

        <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
          {step === 1 && (
            <div className="space-y-3">
              <h2 className="text-lg font-semibold mb-3">Seleccioná una institución</h2>
              {instituciones?.map((inst) => (
                <button key={inst.id} onClick={() => { setInstitucionId(inst.id); setStep(2); }}
                  className="w-full text-left p-4 border rounded-xl hover:border-blue-300 hover:bg-blue-50 transition cursor-pointer">
                  <div className="font-medium text-slate-800">{inst.nombre}</div>
                  {inst.direccion && <div className="text-sm text-slate-500 mt-1">{inst.direccion}</div>}
                </button>
              ))}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <h2 className="text-lg font-semibold mb-3">Seleccioná una especialidad</h2>
              {especialidades?.map((e) => (
                <button key={e.id} onClick={() => { setEspecialidadId(e.id); setStep(3); }}
                  className="w-full text-left p-4 border rounded-xl hover:border-blue-300 hover:bg-blue-50 transition cursor-pointer font-medium text-slate-700">
                  {e.nombre}
                </button>
              ))}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              <h2 className="text-lg font-semibold mb-3">Seleccioná un profesional</h2>
              {especialistas?.map((esp) => (
                <button key={esp.id} onClick={() => { setEspSel(esp); setStep(4); }}
                  className="w-full text-left p-4 border rounded-xl hover:border-blue-300 hover:bg-blue-50 transition cursor-pointer">
                  <div className="font-medium text-slate-800">Dr/a. {esp.apellido}, {esp.nombre}</div>
                  <div className="text-sm text-slate-500">{esp.especialidad?.nombre}</div>
                </button>
              ))}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold mb-3">Seleccioná fecha y horario</h2>
              <p className="text-sm text-slate-500">Dr/a. {espSel?.apellido}, {espSel?.nombre} — {especialidades?.find((e) => e.id === especialidadId)?.nombre}</p>
              <input type="date" value={selectedDate} min={minDate}
                onChange={(e) => { setSelectedDate(e.target.value); setSelectedSlot(""); }}
                className="w-full border rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 outline-none" />
              {selectedDate && (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 mt-2">
                  {slots?.length === 0 && <p className="col-span-full text-center text-slate-400 py-4">No hay turnos disponibles para esa fecha</p>}
                  {slots?.map((slot) => (
                    <button key={slot} onClick={() => setSelectedSlot(slot)}
                      className={`p-3 rounded-lg border text-sm font-medium transition cursor-pointer ${selectedSlot === slot ? "bg-blue-600 text-white border-blue-600" : "hover:border-blue-300 border-slate-200"}`}>
                      {slot}
                    </button>
                  ))}
                </div>
              )}
              {selectedSlot && (
                <button onClick={() => setStep(5)} className="w-full py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-medium cursor-pointer">
                  Continuar
                </button>
              )}
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold mb-3">Tus datos</h2>
              <div className="bg-blue-50 rounded-lg p-3 text-sm space-y-1 mb-4">
                <p><strong>Profesional:</strong> Dr/a. {espSel?.apellido}, {espSel?.nombre}</p>
                <p><strong>Especialidad:</strong> {especialidades?.find((e) => e.id === especialidadId)?.nombre}</p>
                <p><strong>Fecha:</strong> {new Date(selectedDate + "T" + selectedSlot).toLocaleDateString("es-AR", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</p>
                <p><strong>Horario:</strong> {selectedSlot}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-sm font-medium mb-1">Apellido *</label><input type="text" value={paciente.apellido} onChange={(e) => setPaciente({ ...paciente, apellido: e.target.value })} className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none" required /></div>
                <div><label className="block text-sm font-medium mb-1">Nombre *</label><input type="text" value={paciente.nombre} onChange={(e) => setPaciente({ ...paciente, nombre: e.target.value })} className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none" required /></div>
              </div>
              <div><label className="block text-sm font-medium mb-1">DNI *</label><input type="text" value={paciente.dni} onChange={(e) => setPaciente({ ...paciente, dni: e.target.value })} className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none" required /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-sm font-medium mb-1">Teléfono</label><input type="tel" value={paciente.telefono} onChange={(e) => setPaciente({ ...paciente, telefono: e.target.value })} className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none" /></div>
                <div><label className="block text-sm font-medium mb-1">Email</label><input type="email" value={paciente.email} onChange={(e) => setPaciente({ ...paciente, email: e.target.value })} className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none" /></div>
              </div>
              <button onClick={() => crearMut.mutate()} disabled={crearMut.isPending || !paciente.apellido || !paciente.nombre || !paciente.dni}
                className="w-full py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition font-medium cursor-pointer">
                {crearMut.isPending ? "Reservando..." : "Confirmar turno"}
              </button>
            </div>
          )}

          {step > 1 && step < 5 && (
            <button onClick={() => setStep(step - 1)} className="mt-4 text-sm text-blue-600 hover:text-blue-800 cursor-pointer">
              ← Volver
            </button>
          )}
          {step === 5 && (
            <button onClick={() => setStep(4)} className="mt-4 text-sm text-blue-600 hover:text-blue-800 cursor-pointer">
              ← Cambiar horario
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
