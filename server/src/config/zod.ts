import { z } from "zod";

// Mensajes de validación predeterminados en español (los mensajes propios de cada campo tienen prioridad).
z.config(z.locales.es());
