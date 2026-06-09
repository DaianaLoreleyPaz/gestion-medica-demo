import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useParams } from "react-router-dom";
import Swal from "sweetalert2";
import api from "../lib/axios";

const API = "/api/public";

type Step = "validar" | "formulario" | "verificar" | "cuenta" | "completo";

export default function RegistroEspecialista() {
  const { token } = useParams<{ token: string }>();
  const [step, setStep] = useState<Step>("validar");
  const [institucion, setInstitucion] = useState("");
  const [form, setForm] = useState({ apellido: "", nombre: "", dni: "", matricula: "", telefono: "", email: "" });
  const [codigo, setCodigo] = useState("");
  const [usuario, setUsuario] = useState("");
  const [password, setPassword] = useState("");

  const { isLoading, error } = useQuery({
    queryKey: ["validar-token", token],
    queryFn: async () => {
      if (!token) throw new Error("Token no válido");
      const r = await api.get(`${API}/registro-especialista/${token}`);
      setForm((f) => ({ ...f, apellido: r.data.data.apellido || "", nombre: r.data.data.nombre || "", telefono: r.data.data.telefono || "", email: r.data.data.email || "" }));
      setInstitucion(r.data.data.institucion.nombre);
      setStep("formulario");
      return r.data.data;
    },
    enabled: !!token,
    retry: false,
  });

  const enviarCodigoMut = useMutation({
    mutationFn: () => api.post(`${API}/registro-especialista/${token}/enviar-codigo`),
    onSuccess: () => {
      Swal.fire({ icon: "success", title: "Código enviado", text: "Revisá tu email para obtener el código" });
      setStep("verificar");
    },
    onError: (err: any) => Swal.fire({ icon: "error", title: "Error", text: err.response?.data?.message || err.message }),
  });

  const confirmarMut = useMutation({
    mutationFn: () => api.post(`${API}/registro-especialista/${token}/confirmar-email`, { codigo }),
    onSuccess: () => {
      Swal.fire({ icon: "success", title: "Email verificado", text: "Ahora creá tu usuario y contraseña" });
      setStep("cuenta");
    },
    onError: (err: any) => Swal.fire({ icon: "error", title: "Error", text: err.response?.data?.message || err.message }),
  });

  const registrarMut = useMutation({
    mutationFn: () => api.post(`${API}/registro-especialista/${token}`, { ...form, usuario, password }),
    onSuccess: () => {
      Swal.fire({ icon: "success", title: "¡Registro completo!", text: "Ya podés iniciar sesión en el sistema" });
      setStep("completo");
    },
    onError: (err: any) => Swal.fire({ icon: "error", title: "Error", text: err.response?.data?.message || err.message }),
  });

  if (isLoading) return <div className="min-h-screen flex items-center justify-center text-gray-500">Validando link de invitación...</div>;
  if (error) return <div className="min-h-screen flex items-center justify-center text-red-500">Link inválido o expirado. Contactá al administrador.</div>;

  if (step === "completo") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <div className="bg-white rounded-2xl shadow-lg p-8 max-w-md w-full text-center">
          <div className="text-5xl mb-4">🎉</div>
          <h1 className="text-2xl font-bold mb-2">¡Registro completado!</h1>
          <p className="text-gray-600 mb-1">Tu cuenta ha sido creada exitosamente.</p>
          <p className="text-gray-600 mb-6">Ya podés iniciar sesión con tu usuario y contraseña.</p>
          <a href="/login" className="inline-block bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700">Ir al inicio de sesión</a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <div className="bg-white rounded-2xl shadow-lg p-8 max-w-md w-full">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold">Registro de Especialista</h1>
          {institucion && <p className="text-gray-500 text-sm">{institucion}</p>}
        </div>

        {/* Steps indicator */}
        <div className="flex items-center justify-center gap-2 mb-6 text-sm">
          {["Datos", "Email", "Cuenta"].map((label, i) => {
            const idx = ["formulario", "verificar", "cuenta"].indexOf(step);
            return (
              <div key={label} className="flex items-center gap-2">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${idx >= i ? "bg-blue-600 text-white" : "bg-gray-200 text-gray-500"}`}>{i + 1}</div>
                <span className={idx >= i ? "text-blue-600 font-medium" : "text-gray-400"}>{label}</span>
                {i < 2 && <div className="w-6 h-0.5 bg-gray-200" />}
              </div>
            );
          })}
        </div>

        {step === "formulario" && (
          <div className="space-y-3">
            <h2 className="font-semibold text-lg">Completá tus datos</h2>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="block text-sm font-medium mb-1">Apellido *</label><input type="text" value={form.apellido} onChange={(e) => setForm({ ...form, apellido: e.target.value })} className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none" required /></div>
              <div><label className="block text-sm font-medium mb-1">Nombre *</label><input type="text" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none" required /></div>
            </div>
            <div><label className="block text-sm font-medium mb-1">DNI *</label><input type="text" value={form.dni} onChange={(e) => setForm({ ...form, dni: e.target.value })} className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none" required /></div>
            <div><label className="block text-sm font-medium mb-1">Matrícula *</label><input type="text" value={form.matricula} onChange={(e) => setForm({ ...form, matricula: e.target.value })} className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none" required /></div>
            <div><label className="block text-sm font-medium mb-1">Teléfono *</label><input type="tel" value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none" required placeholder="Ej: 1123456789" /></div>
            <div><label className="block text-sm font-medium mb-1">Email *</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none" required /></div>
            <button onClick={() => enviarCodigoMut.mutate()} disabled={!form.apellido || !form.nombre || !form.dni || !form.matricula || !form.telefono || !form.email || enviarCodigoMut.isPending} className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 mt-2">
              {enviarCodigoMut.isPending ? "Enviando..." : "Verificar email →"}
            </button>
          </div>
        )}

        {step === "verificar" && (
          <div className="space-y-3">
            <h2 className="font-semibold text-lg">Verificá tu email</h2>
            <p className="text-sm text-gray-500">Enviamos un código a <strong>{form.email}</strong></p>
            <div><label className="block text-sm font-medium mb-1">Código de verificación</label><input type="text" value={codigo} onChange={(e) => setCodigo(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-center text-2xl tracking-widest focus:ring-2 focus:ring-blue-500 outline-none" maxLength={6} placeholder="000000" /></div>
            <div className="flex gap-2">
              <button onClick={() => setStep("formulario")} className="flex-1 border border-gray-300 text-gray-700 py-2 rounded-lg hover:bg-gray-50">Atrás</button>
              <button onClick={() => confirmarMut.mutate()} disabled={codigo.length !== 6 || confirmarMut.isPending} className="flex-1 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50">
                {confirmarMut.isPending ? "Verificando..." : "Verificar"}
              </button>
            </div>
            <button onClick={() => enviarCodigoMut.mutate()} disabled={enviarCodigoMut.isPending} className="w-full text-sm text-blue-600 hover:underline mt-1">
              {enviarCodigoMut.isPending ? "Enviando..." : "Reenviar código"}
            </button>
          </div>
        )}

        {step === "cuenta" && (
          <div className="space-y-3">
            <h2 className="font-semibold text-lg">Creá tu cuenta</h2>
            <div><label className="block text-sm font-medium mb-1">Nombre de usuario *</label><input type="text" value={usuario} onChange={(e) => setUsuario(e.target.value)} className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none" required /></div>
            <div><label className="block text-sm font-medium mb-1">Contraseña *</label><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none" required minLength={6} /></div>
            <button onClick={() => registrarMut.mutate()} disabled={!usuario || !password || registrarMut.isPending} className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 mt-2">
              {registrarMut.isPending ? "Registrando..." : "Completar registro"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
