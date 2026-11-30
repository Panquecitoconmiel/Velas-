// Calcula la huella SHA-256 de la contraseña del panel de la vitrina (Cloudflare Pages).
// Uso:  pnpm --filter ./client demo:hash
// Pide la contraseña sin mostrarla y escribe la huella para la variable VITE_DEMO_ADMIN_SHA256.
import { createHash } from "node:crypto";
import { stdin, stdout } from "node:process";

stdout.write("Contraseña para el panel de la vitrina: ");
stdin.setRawMode?.(true);
let pass = "";
stdin.on("data", (chunk) => {
  for (const ch of chunk.toString("utf8")) {
    if (ch === "\r" || ch === "\n") {
      stdin.setRawMode?.(false);
      stdout.write("\n");
      if (pass.length < 8) { console.error("Usa al menos 8 caracteres."); process.exit(1); }
      console.log(`\nVITE_DEMO_ADMIN_SHA256=${createHash("sha256").update(pass).digest("hex")}`);
      process.exit(0);
    } else if (ch === "\u0003") process.exit(1);
    else if (ch === "\u007f") pass = pass.slice(0, -1);
    else pass += ch;
  }
});
