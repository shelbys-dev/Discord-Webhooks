// Construit le serveur autonome dans Docker (Linux) et le dépose dans deploy/o2switch/.
// Construire sous Linux évite d'embarquer des binaires Windows dans le paquet.
import { execSync } from "node:child_process";
import { existsSync, rmSync, writeFileSync } from "node:fs";

const out = "deploy/o2switch";
if (existsSync(out)) rmSync(out, { recursive: true, force: true });

execSync(`docker build --target o2switch --output type=local,dest=${out} .`, { stdio: "inherit" });

// Point d'entrée lu par Passenger (cPanel « Setup Node.js App »).
writeFileSync(
  `${out}/app.js`,
  `// Démarrage Passenger : Passenger fournit le port, server.js (Next.js) s'y attache.\nprocess.env.NODE_ENV = "production";\nrequire("./server.js");\n`,
);

console.log(`\nPaquet prêt dans ${out}/ : envoie son contenu dans le dossier de l'application sur o2switch.`);
