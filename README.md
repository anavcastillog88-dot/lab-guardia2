# LabGuardia — Laboratorio Central · Policlínico Bancario

Sistema de pase de guardia para bioquímicos de laboratorio clínico.
Desarrollado por **Bioq. Ana Virginia Castillo**.

---

## Deploy en Vercel (paso a paso)

### 1. Subir a GitHub

1. Creá un repositorio nuevo en github.com llamado `lab-guardia`
2. Subí todos estos archivos al repositorio

### 2. Publicar en Vercel

1. Entrá a [vercel.com](https://vercel.com) y creá una cuenta con GitHub
2. Hacé clic en **"Add New Project"**
3. Importá el repositorio `lab-guardia`
4. Antes de hacer deploy, agregá las variables de entorno:
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://mvicmzmwmqyzbycrtzxm.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = `sb_publishable_YzZ7QG0AS-pOIVaMv2z_UA_UtMr_QtI`
5. Hacé clic en **Deploy**

La app quedará disponible en una URL del tipo:
`https://lab-guardia.vercel.app`

---

## Tecnologías
- Next.js 14
- Supabase (base de datos)
- jsPDF (generación de PDFs)
- XLSX (exportación a Excel)
